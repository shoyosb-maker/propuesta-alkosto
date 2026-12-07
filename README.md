# HMI FUNDASERINCO × ALKOSTO 2027

HMI unificado para operar documentos, procesos, activos, energía y seguridad de las sedes
en una sola consola. Este repositorio contiene la **primera versión funcional** del producto
sobre Google Apps Script: backend propio, base de datos en Google Sheets, archivos en Drive,
simulación de telemetría y una interfaz web servida por el propio Web App.

No es un mockup: los documentos se cargan de verdad, los procesos se aprueban y cambian el
estado del negocio, las alarmas se reconocen y resuelven, y el gestor documental configura
carpetas reales en Drive y alimenta todas las vistas del HMI.

---

## 1. Estado actual

| Capacidad | Estado |
|---|---|
| Panel consolidado (KPIs, semáforo, alarmas, SLA, estado técnico) | ✅ |
| Documentos: carga a Drive, metadatos, vencimientos, archivo y auditoría | ✅ |
| Procesos: aprobación/rechazo con efectos sobre documentos, proveedores y activos | ✅ |
| Activos: disponibilidad, criticidad y órdenes de mantenimiento | ✅ |
| Energía: telemetría, línea base y detección de anomalías | ✅ |
| Centro de monitoreo CCTV: cámaras, nodos, alertas, accesos y mapa territorial | ✅ |
| Asistente IA determinista sobre datos reales (LLM opcional) | ✅ |
| Gestor documental propio: configuración persistente + estructura en Drive | ✅ |
| Ingesta REST de dispositivos + simulador cada 5 minutos | ✅ |
| Autenticación de usuarios | ⏳ pendiente (fase 2, ver `docs/escalamiento.md`) |
| OCR de archivos | ⚙️ opcional (`ocr_activo=true` + servicio avanzado Drive) |

Datos de arranque: 4 sedes, 12 proveedores, 16 activos, 35 documentos, 7 procesos,
5 alarmas, 72 h de telemetría y el inventario CCTV (120 cámaras, 15 nodos, 11 eventos y
485 accesos de las últimas 24 h, incluida la bodega de Girardota). Se generan una sola vez
en la instalación.

---

## 2. Arquitectura

```
┌──────────────────────────────────────────────────────────────┐
│ HMI Web App (HtmlService)                                    │
│ Panel · Documentos · Procesos · Activos · Energía ·          │
│ CCTV · Asistente · Gestor documental · Bitácora              │
└───────────────▲──────────────────────────────────────────────┘
                │ google.script.run (JSON)
┌───────────────┴──────────────────────────────────────────────┐
│ Servicios (src/*.gs)                                         │
│ 06 Panel · 07 Documentos · 08 Procesos · 09 Activos          │
│ 10 Alarmas · 11 Asistente · 12 Gestor · 16 Bitácora          │
│ 17 CCTV (cámaras, nodos, eventos, accesos)                   │
└───────┬───────────────┬───────────────────┬──────────────────┘
        │               │                   │
┌───────▼──────┐ ┌──────▼───────┐ ┌─────────▼─────────────┐
│ Google Sheets│ │ Drive (files)│ │ Triggers / Ingesta     │
│ 14 hojas     │ │ Documentos   │ │ 5 min · diario · POST  │
└──────────────┘ └──────────────┘ └───────────────────────┘
```

Detalle completo en [docs/arquitectura.md](docs/arquitectura.md).

---

## 3. Estructura del repositorio

```
propuesta Alkosto/
├── src/                        # Código que se sube a Apps Script
│   ├── appsscript.json         # Manifiesto (scopes, web app, zona horaria)
│   ├── 00_Config.gs            # Constantes, catálogos, hojas
│   ├── 01_Utilidades.gs        # Fechas, bloqueos, auditoría
│   ├── 02_Repositorio.gs       # Acceso a Sheets (CRUD + config)
│   ├── 03_Core.gs              # Lógica pura (testeable)
│   ├── 04_Seed.gs              # Datos semilla y telemetría histórica
│   ├── 05_Instalador.gs        # setup(), carpetas y triggers
│   ├── 06..12,16_Servicio*.gs  # API de negocio
│   ├── 13_Simulador.gs         # Simulación y recálculo diario
│   ├── 14_Api.gs               # doGet/doPost + API JSON
│   ├── 15_WebApp.gs            # Render de la interfaz
│   ├── 17_ServicioCCTV.gs      # Centro de monitoreo CCTV
│   ├── index.html              # Shell de la aplicación
│   ├── styles.html             # Hoja de estilos
│   ├── views1..3.html          # Markup de las 9 vistas y modales
│   ├── mapacctv.html           # Capas del mapa (Colombia/Antioquia/Girardota)
│   ├── vendor-three.html       # three.js + addons empaquetados (generado)
│   ├── plant3d.html            # Gemelo digital: planta, muelle y perímetro
│   ├── interior3d.html         # Gemelo digital: interior de dos plantas
│   └── jscore.html, js1..4.html # Cliente: API, router, vistas, CCTV
├── dev/
│   ├── runtime.js              # Emulación local de Apps Script
│   ├── preview.js              # Servidor de previsualización
│   ├── build-demo.js           # Genera el index.html autónomo
│   ├── build-three.js          # Empaqueta three.js en src/vendor-three.html
│   └── three-entry.js          # Entrada del paquete de three.js
├── index.html                  # Demo autónomo (generado, no editar)
├── tests/hmi.test.js           # Pruebas de backend sobre el runtime
├── scripts/check.js            # Verificación estática
└── docs/                       # Arquitectura, modelo de datos, roadmap y escalamiento
```

---

## 4. Requisitos

- Node.js 18+
- Una cuenta de Google (para desplegar)
- `clasp` (CLI de Apps Script): `npm install -g @google/clasp`

---

## 5. Instalación en Google Apps Script

### 5.1 Crear el proyecto

1. Habilita la API de Apps Script en <https://script.google.com/home/usersettings>.
2. Inicia sesión en la CLI:

```powershell
clasp login
```

3. Crea el proyecto remoto (desde la raíz del repositorio):

```powershell
clasp create --type webapp --title "HMI FUNDASERINCO" --rootDir src
```

Esto escribe el `scriptId` real en `.clasp.json` (reemplaza el valor de ejemplo).

4. Sube el código:

```powershell
clasp push
```

### 5.2 Instalar la base operativa

1. Abre el proyecto: `clasp open` (o desde <https://script.google.com>).
2. Ejecuta la función **`setup()`** una vez y autoriza los permisos.
   - Crea la hoja de cálculo `HMI FUNDASERINCO · Base de datos`.
   - Crea las 10 pestañas y carga los datos semilla.
   - Crea las carpetas en Drive: `HMI FUNDASERINCO/Documentos/<Sede>` y `.../Gestor documental`.
   - Genera el token de ingesta y registra los disparadores (5 min y diario).
   - Devuelve el `spreadsheetId`, la URL y el `ingestaToken`.

`setup()` es idempotente: si vuelves a ejecutarlo no duplica datos ni disparadores.

### 5.3 Publicar el Web App

```powershell
clasp deploy -d "HMI FUNDASERINCO v1"
```

O desde la interfaz: **Implementar → Nueva implementación → Aplicación web**, con:

- Ejecutar como: **Yo**
- Quién tiene acceso: **Cualquier persona** (o "Cualquier persona con cuenta de Google"
  si prefieres restringir; ver notas de seguridad)

La URL `/exec` es el HMI.

### 5.4 Token de ingesta

El token queda en las propiedades del script (`INGEST_TOKEN`). Puedes verlo desde
**Configuración del proyecto → Propiedades del script** o ejecutando `obtenerTokenIngesta()`.
Los dispositivos lo usan en cada `POST` (ver sección 6).

---

## 6. Integración de datos

El HMI soporta tres caminos, todos apuntando a la misma capa de datos:

### 6.1 Simulador (activo por defecto)

`simularTelemetria()` corre cada 5 minutos y:

- agrega una lectura de energía por sede,
- compara contra la línea base de la misma franja horaria,
- crea/cierra alarmas por desviación,
- varía la disponibilidad de los activos y crea alarmas cuando cae por debajo del umbral,
- actualiza `ultima_sincronizacion`.

`recalcularDocumentos()` corre a las 06:00 y actualiza estados (`vigente`, `por_vencer`,
`vencido`), genera alarmas al cruzar el vencimiento y poda lecturas de más de 45 días.

### 6.2 Ingesta REST (dispositivos o gateway propio)

```http
POST https://script.google.com/macros/s/<ID>/exec
Content-Type: application/json

{
  "token": "<INGEST_TOKEN>",
  "lecturas": [
    { "sedeId": "SED-001", "activoId": "ACT-0001", "variable": "energia_kwh", "valor": 28.4 },
    { "sedeId": "SED-002", "variable": "energia_kwh", "valor": 51.0, "timestamp": "2026-12-04T10:30:00" }
  ]
}
```

Respuesta: `{ "ok": true, "insertadas": 2, "fecha": "..." }`.
Máximo 500 lecturas por solicitud; el `token` es obligatorio.

### 6.3 MQTT / OPC-UA (fase 2)

Apps Script no mantiene conexiones persistentes. Para MQTT/OPC-UA se usa un puente
(por ejemplo un contenedor Node o una Cloud Function) que se suscribe al broker y hace
`POST` al endpoint anterior. El contrato de datos es el mismo, por lo que no hay que tocar
el backend ni la interfaz. Ver `docs/escalamiento.md`.

### 6.4 API de solo lectura

| Recurso | URL |
|---|---|
| Salud | `/exec?recurso=ping` |
| Resumen | `/exec?recurso=api&datos=resumen&sedeId=SED-001` |
| Documentos | `/exec?recurso=api&datos=documentos` |
| Procesos | `/exec?recurso=api&datos=procesos` |
| Activos | `/exec?recurso=api&datos=activos` |
| Alarmas | `/exec?recurso=api&datos=alarmas` |
| Serie de energía | `/exec?recurso=api&datos=serie&horas=72` |

### 6.5 CCTV (DSS Pro)

La vista **Seguridad** es un centro de monitoreo CCTV con cinco pestañas:

- **Resumen**: estado del parque de cámaras (online / degradadas / offline), uptime 30 días,
  salud de nodos (DSS Pro, NVR, switch PoE, radar perimetral, base de datos), histograma de
  eventos por franja, accesos del turno y registro de acciones.
- **Cámaras**: muro de seis canales en vivo (simulados) e inventario completo con filtros.
- **Mapa**: capas Colombia → Antioquia → Girardota con el sitio activo resaltado.
- **Planta 3D**: gemelo digital de la bodega (planta, muelle y perímetro, con flota de
  vehículos) y del interior (dos plantas, personal en recorrido y anomalías). Órbita con el
  ratón, zoom con la rueda y encuadres rápidos (planta/muelle/perímetro, radar/bodega/muelle,
  piso 1 / piso 2). three.js viaja empaquetado en el repositorio, sin CDN.
- **Accesos**: personas y vehículos del turno con sentido y resultado.
- **Alertas**: eventos CCTV (`nueva` → `en_revision` → `resuelta`) con Revisar/Resolver
  registrados en la bitácora, más las alarmas de seguridad del HMI.

Cubre las cuatro sedes y la bodega de Girardota (`SIT-GIR`), que existe solo para CCTV y
no altera documentos ni KPIs del resto del HMI.

Los datos viven en las hojas `CCTV Cámaras`, `CCTV Nodos`, `CCTV Eventos` y `CCTV Accesos`
(ver `docs/modelo-datos.md`). En producción esta capa se alimenta del DSS Pro por
WebSocket/API: se reemplaza la lectura de hojas por el conector y se conserva la forma de
`apiCentroCCTV`, de modo que la interfaz no cambia.

La pestaña **Planta 3D** reutiliza los gemelos digitales del modelo CCTV: `plant3d.html`
(planta, muelles, perímetro y flota) e `interior3d.html` (dos plantas, recorridos y anomalías).
Ambos se portaron sin CDN: `src/vendor-three.html` contiene three.js r169 + OrbitControls +
EffectComposer + UnrealBloomPass empaquetados con `node dev/build-three.js` (MIT). Las escenas
se inicializan al abrir la pestaña y se pausan al salir, para no gastar GPU.

---

## 7. Configuración avanzada

La hoja `Config` centraliza los parámetros (se puede editar directamente):

| Clave | Descripción | Defecto |
|---|---|---|
| `gestor_nombre` | Nombre del gestor documental activo | `Smart Documents` |
| `gestor_estrategia` | `opensource` / `scratch` / `oem` | `opensource` |
| `gestor_modulos` | JSON con los módulos activos | 10 módulos |
| `gestor_custom` | Indica si el gestor fue construido en el HMI | `false` |
| `dias_por_vencer` | Días para considerar "por vencer" | `30` |
| `umbral_energia_factor` | Factor sobre la línea base para alertar | `1.35` |
| `ocr_activo` | Activa OCR (requiere servicio avanzado Drive) | `false` |

### OCR (opcional)

1. En el editor: **Servicios → Drive API** (servicio avanzado).
2. Pon `ocr_activo` en `true`.
3. Los documentos nuevos intentarán extraer texto (conversión a Google Docs).
   Si falla, el documento se guarda igual sin texto.

### Asistente con LLM (opcional)

1. Agrega en `Config`: `llm_endpoint` (compatible con OpenAI Chat Completions) y `llm_model`.
2. Crea el secreto `LLM_API_KEY` en **Propiedades del script**.
3. El asistente seguirá respondiendo de forma determinista si el modelo falla.

---

## 8. Demo y desarrollo local (sin cuenta de Google)

El proyecto incluye un runtime que emula SpreadsheetApp, DriveApp, PropertiesService,
LockService, Utilities, ContentService, HtmlService y ScriptApp. Ejecuta **el mismo código
`.gs`** que se despliega.

### 8.1 Demo sin servidor (recomendado para presentar)

El `index.html` de la raíz es un **demo autónomo**: lleva dentro la interfaz real, el backend
`.gs` y el runtime emulado en un único archivo. Se abre con doble clic (`file://`) o se publica
tal cual en GitHub Pages; no necesita Node, ni cuenta de Google, ni conexión a internet.

- No hay nada que instalar ni iniciar: se puede enviar el archivo y abrirlo.
- Los datos viven en memoria: recargar la página reinicia el demo a los datos semilla.
- Las acciones reales funcionan igual (cargar documentos, aprobar procesos, resolver alarmas,
  construir el gestor documental, preguntar al asistente).

```powershell
npm run build:demo  # regenera index.html desde src/ y dev/runtime.js
```

`index.html` es un artefacto generado: se edita `src/` y se vuelve a compilar. `npm run verify`
falla si quedó desactualizado.

### 8.2 Previsualización con servidor (desarrollo)

```powershell
npm run preview     # http://localhost:5173
```

Útil mientras se itera: sirve la misma interfaz y refresca la telemetría cada 3 minutos.
La previsualización guarda los datos en memoria y reinicia al detener el proceso.

> No abras `src/index.html` directamente en el navegador: es una plantilla de Apps Script
> con `<?!= include(...) ?>`, que solo resuelve HtmlService o `npm run preview`.

### 8.3 Verificación

```powershell
npm run check       # sintaxis .gs, <script>, includes y manifiesto
npm test            # pruebas de backend (17 casos)
npm run verify      # check + demo al día + test
```

Cobertura de pruebas: instalación idempotente, KPIs, clasificación documental y expedientes,
carga a Drive, archivo y poda, decisiones con efectos, mantenimiento, máquina de estados de alarmas,
ingesta con token, simulador sin duplicados, gestor documental y asistente.

Estado detallado, matriz de trazabilidad requisito → código → prueba y backlog priorizado:
[docs/roadmap.md](docs/roadmap.md).

---

## 9. Operación

- **Backup:** la hoja de cálculo es la base de datos; usa versiones de Drive
  (`Archivo → Historial de versiones`) o exporta a Excel periódicamente.
- **Usuarios:** se eligen en la barra superior y quedan registrados en la bitácora.
  No hay login todavía: el control de acceso real llega en la fase 2.
- **Límites de Apps Script:** 6 minutos por ejecución, 30 s por llamada desde la interfaz,
  cuotas diarias de UrlFetch y de disparadores. El diseño (lotes, poda de lecturas,
  agregados por rango) está pensado para operar dentro de esos límites.
- **Bitácora:** todas las acciones quedan en la hoja `Eventos`.

---

## 10. Seguridad

- La ingesta exige `token`; sin él devuelve `ok:false`.
- Si publicas el Web App como **Cualquier persona**, cualquiera con la URL puede leer el HMI
  (no puede escribir sin el token de ingesta, pero sí puede aprobar procesos porque el HMI
  no tiene login). Para uso real, restringe el acceso a usuarios del dominio o implementa
  login antes de salir a producción.
- No hay credenciales en el repositorio: el token y las claves viven en las propiedades
  del script.

---

## 11. Siguientes pasos

1. Login y roles reales (OIDC/Entra ID o Google Workspace).
2. Migración a Node + PostgreSQL cuando el volumen o la concurrencia superen a Sheets.
3. Puente MQTT/OPC-UA para integrar el mundo OT.
4. OCR y firma electrónica integradas al flujo de aprobación.
5. Despliegue en Azure con observabilidad y respaldo automatizado.

Detalle y mapeo técnico en [docs/escalamiento.md](docs/escalamiento.md).

---

**FUNDASERINCO** · Fundación para el Desarrollo de Servicios Integrales en Colombia
Documento base de inteligencia comercial y planeación estratégica · ALKOSTO 2027
