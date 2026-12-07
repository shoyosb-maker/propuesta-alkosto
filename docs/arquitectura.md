# Arquitectura del HMI

## 1. Decisión de plataforma

La primera versión corre sobre **Google Apps Script** porque el cliente ya trabaja con
Google Workspace, no requiere infraestructura propia y permite tener el producto completo
en producción en días: backend, base de datos, archivos, disparadores y web app.

La arquitectura está separada en capas para que la migración a Node/PostgreSQL no obligue
a reescribir la interfaz ni la lógica de negocio.

## 2. Capas

| Capa | Implementación | Archivos |
|---|---|---|
| Presentación | HTML/CSS/JS servido por HtmlService | `index.html`, `styles.html`, `views*.html`, `js*.html` |
| Contrato | `google.script.run` con funciones `api*` | `jscore.html` |
| Servicios | Un archivo por dominio | `06` a `12`, `16` |
| Dominio puro | Funciones sin dependencias de Apps Script | `03_Core.gs` |
| Persistencia | Repositorio genérico sobre Sheets | `02_Repositorio.gs` |
| Infraestructura | Instalador, triggers, simulación, ingesta | `05`, `13`, `14`, `15` |

### Regla de dependencia

- `03_Core.gs` no conoce Sheets, Drive ni HtmlService: se ejecuta igual en Apps Script,
  en Node o en un Worker.
- Los servicios (`06`–`12`) no construyen HTML: devuelven objetos JSON.
- El cliente no calcula reglas de negocio: solo presenta y envía comandos.

## 3. Módulos funcionales

### 3.1 Panel (`06_ServicioHMI.gs`)

`apiDashboard` consolida en una sola llamada:

- Consumo de hoy y ayer, variación porcentual.
- Semáforo documental (`resumirDocumentos`).
- Expedientes completos por proveedor (`calcularExpedientes`).
- Procesos abiertos, represados y SLA vencido.
- Disponibilidad promedio de activos.
- Alarmas activas ordenadas por severidad.
- Serie horaria de las últimas 24 h (hoy vs ayer).
- Estado técnico por dominio (red, seguridad, eléctrica).

Una sola llamada evita 8–10 round-trips por refresco.

### 3.2 Documentos (`07_ServicioDocumentos.gs`)

- Carga de archivos por `base64` desde el navegador (límite 10 MB), guardado en
  `Documentos/<Sede>` dentro de la carpeta raíz de Drive.
- Validación de metadatos (`validarDocumento`): nombre, proveedor, sede, tipo, fechas.
- Estado calculado en lectura (`clasificarVencimiento`), nunca escrito a mano.
- Al cargar un contrato o póliza se crea automáticamente un proceso de aprobación
  con prioridad derivada de los días restantes.
- Archivar hace *soft delete* en la hoja y envía el archivo a la papelera de Drive.
- OCR opcional vía conversión a Google Docs (servicio avanzado Drive).

### 3.3 Procesos (`08_ServicioProcesos.gs`)

Máquina de estados: `pendiente → en_curso → aprobado | rechazado`.
Los procesos `represado` son órdenes abiertas con SLA vencido.

La decisión aplica un efecto de negocio transaccional:

| Tipo de proceso | Aprobar | Rechazar |
|---|---|---|
| `aprobacion_documento` | Documento habilitado (estado recalculado) | Documento archivado |
| `validacion_proveedor` | Proveedor `activo` | Proveedor `bloqueado` |
| `orden_mantenimiento` | Activo operativo, disponibilidad ≥ 95 %, mantenimiento registrado | Activo en alerta |

Todo bajo `LockService` para evitar dobles aprobaciones.

### 3.4 Activos (`09_ServicioActivos.gs`)

Disponibilidad por activo, mantenimientos vencidos y próximos (≤ 15 días).
Programar mantenimiento actualiza el activo y crea una orden de trabajo con SLA
proporcional a los días de anticipación.

### 3.5 Alarmas (`10_ServicioAlarmas.gs`)

`activa → reconocida → resuelta`. La deduplicación usa la clave
`categoría + sede + activo` (para documentos, el activo es el id del documento),
de modo que un evento persistente no genera decenas de alarmas.

### 3.6 Asistente (`11_ServicioAsistente.gs`)

Motor de intenciones determinista sobre los agregados del panel. Devuelve además las
fuentes consultadas. Si existe `llm_endpoint` + `LLM_API_KEY`, envía un borrador
verificado al modelo y usa la respuesta final.

### 3.7 Gestor documental (`12_ServicioGestor.gs`)

Configura el producto documental: nombre, estrategia (open source, desde cero, OEM) y
módulos. Al construir:

1. Crea la carpeta `<nombre>` y una subcarpeta por módulo en Drive.
2. Persiste la configuración en `Config`.
3. Registra el evento en la bitácora.
4. El HMI completo (topbar, KPIs, semáforo, arquitectura visible) pasa a usar ese nombre.

Restaurar vuelve a `Smart Documents` sin borrar carpetas (se conserva el histórico).

### 3.8 CCTV (`17_ServicioCCTV.gs`)

Centro de monitoreo de videovigilancia. `apiCentroCCTV` entrega, para el sitio elegido o
el consolidado, el resumen del parque de cámaras (online/degradadas/offline, uptime),
los nodos de infraestructura (DSS Pro, NVR, switch PoE, radar, base de datos), los
eventos con su severidad y estado, los accesos de personas y vehículos de las últimas
24 h y el histograma por franja. `apiRevisarEventoCCTV` y `apiResolverEventoCCTV`
implementan `nueva → en_revision → resuelta` con registro en la bitácora.

Datos en las hojas `CCTV Cámaras`, `CCTV Nodos`, `CCTV Eventos` y `CCTV Accesos`. La
bodega de Girardota (`SIT-GIR`) es un sitio exclusivo de CCTV que no interviene en
documentos, procesos ni KPIs. En producción, el servicio se conecta al DSS Pro
(WebSocket/API) manteniendo la misma forma de respuesta: la interfaz no cambia.

La pestaña **Planta 3D** reutiliza los gemelos digitales del modelo CCTV (`plant3d.html` e
`interior3d.html`): escenas procedurales con WebGL que muestran la planta, los muelles, el
perímetro, la flota de vehículos, las dos plantas del interior y el personal en recorrido con
sus anomalías. three.js y los addons (OrbitControls, EffectComposer, RenderPass,
UnrealBloomPass) se empaquetan en `src/vendor-three.html` con `dev/build-three.js`, de modo
que el HMI no depende de un CDN. Las escenas se inicializan al abrir la pestaña y se pausan
al salir.

## 4. Flujo de un evento

```
Sensor / gateway
      │ POST (token)
      ▼
doPost → Lecturas (Sheets)
      │
      ▼
simularTelemetria / evaluación
      │ compara contra línea base de la franja horaria
      ▼
crearAlarma_ (deduplicada) → Alarmas
      │
      ▼
apiDashboard → Panel → usuario reconoce/resuelve
      │
      ▼
Eventos (auditoría)
```

## 5. Persistencia y concurrencia

- Todas las fechas se guardan como texto ISO (`YYYY-MM-DD` o `YYYY-MM-DDTHH:mm:ss`)
  para evitar corrimientos de zona horaria entre servidor y navegador.
- Las escrituras críticas pasan por `conBloqueo(fn)` (`LockService`, 30 s).
- Las lecturas de tablas se cachean por ejecución (`_cacheHojas`).
- Los IDs se generan con `siguienteId()` a partir del máximo existente (formato `DOC-0001`).

## 6. Límites asumidos

| Límite de Apps Script | Mitigación implementada |
|---|---|
| 6 min por ejecución | Simulación por lotes pequeños; sin recorridos O(n²) |
| 30 s por llamada de UI | APIs consolidadas, filtrado en servidor |
| Crecimiento de `Lecturas` | Poda automática a 45 días y agregación por hora/día |
| 10 MB por archivo | Validación explícita en cliente y servidor |
| Escrituras concurrentes | `LockService` en cargas, decisiones y alarmas |

## 7. Por qué esto escala a Node sin rehacer nada

- La interfaz consume JSON; cambiar `api()` por `fetch` es un cambio de 10 líneas.
- Los servicios son funciones puras de entrada/salida sobre un repositorio.
- La lógica pura ya está aislada y probada.
- El contrato de ingesta (`POST` con token y lote de lecturas) es idéntico al que usaría
  un API Gateway o un puente MQTT.

Ver [escalamiento.md](escalamiento.md).
