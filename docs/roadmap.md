# Roadmap y trazabilidad — HMI FUNDASERINCO × ALKOSTO

| Campo | Valor |
|---|---|
| Producto | HMI unificado (documentos + procesos + activos + energía + seguridad) |
| Versión | 1.0.0 |
| Fecha de corte | 2026-12-05 |
| Plataforma | Google Apps Script (Web App + Sheets + Drive) |
| Alcance de esta entrega | Producto funcional interno con datos simulados |
| Repositorio | `C:\Users\User1\Desktop\propuesta Alkosto` |

**Leyenda de estados**

| Símbolo | Significado |
|---|---|
| ✅ | Implementado y cubierto por prueba automatizada |
| 🟢 | Implementado y verificado manualmente en navegador |
| 🟡 | Implementado parcialmente (falta un caso o validación) |
| ⏳ | Pendiente |
| ⚪ | Opcional / requiere configuración |

---

## 1. Estado general por módulo

| Módulo | Estado | Evidencia principal |
|---|---|---|
| Instalación y datos semilla | ✅ | [05_Instalador.gs](../src/05_Instalador.gs), [04_Seed.gs](../src/04_Seed.gs) |
| Panel de control | ✅ | [06_ServicioHMI.gs](../src/06_ServicioHMI.gs), [js1.html](../src/js1.html) |
| Documentos | ✅ | [07_ServicioDocumentos.gs](../src/07_ServicioDocumentos.gs) |
| Procesos y SLA | ✅ | [08_ServicioProcesos.gs](../src/08_ServicioProcesos.gs) |
| Activos y mantenimiento | ✅ | [09_ServicioActivos.gs](../src/09_ServicioActivos.gs) |
| Alarmas | ✅ | [10_ServicioAlarmas.gs](../src/10_ServicioAlarmas.gs) |
| Asistente IA | ✅ | [11_ServicioAsistente.gs](../src/11_ServicioAsistente.gs) |
| Gestor documental propio | ✅ | [12_ServicioGestor.gs](../src/12_ServicioGestor.gs) |
| Simulación y recálculo | ✅ | [13_Simulador.gs](../src/13_Simulador.gs) |
| Ingesta REST + API JSON | ✅ | [14_Api.gs](../src/14_Api.gs) |
| Bitácora de auditoría | ✅ | [16_ServicioBitacora.gs](../src/16_ServicioBitacora.gs) |
| Interfaz (9 vistas) | 🟢 | [index.html](../src/index.html), `views*.html`, `js*.html` |
| Autenticación y roles | ⏳ | Decisión del cliente: sin login en esta fase |
| OCR de documentos | ⚪ | `ocr_activo` + servicio avanzado Drive |
| Asistente con LLM | ⚪ | `llm_endpoint` + `LLM_API_KEY` |

---

## 2. Matriz de trazabilidad

Cada requisito tiene su implementación y su evidencia. Las pruebas se ejecutan con
`npm test` sobre el runtime local que corre **el mismo código** desplegable.

### 2.1 Funcionales

| ID | Requisito | Implementación | Evidencia / prueba | Estado |
|---|---|---|---|---|
| RF-01 | Instalación en un solo paso y re-ejecutable | `setup()` en [05_Instalador.gs](../src/05_Instalador.gs) | `la instalación crea las hojas y los datos semilla`, `setup es idempotente` | ✅ |
| RF-02 | Base con 14 hojas y encabezados | `crearHojas_`, `CABECERAS` en [00_Config.gs](../src/00_Config.gs) | `la instalación crea...` | ✅ |
| RF-03 | Datos ficticios coherentes (4 sedes, 12 proveedores, 16 activos, 35 documentos, 72 h, 120 cámaras CCTV) | `datosSemilla`, `generarLecturasHistoricas`, `datosCCTV` | `la instalación crea...`, `el centro CCTV consolida...` | ✅ |
| RF-04 | Catálogos, sedes y usuarios al cliente | `apiBootstrap` | `el bootstrap expone catálogos, sedes y usuarios` | ✅ |
| RF-05 | Panel consolidado (KPIs, semáforo, SLA, alarmas, estado técnico) | `apiDashboard` | `el panel consolida KPIs con datos reales` | ✅ |
| RF-06 | Serie móvil 24 h vs 24 h previas (correcta a medianoche) | `serieRolling24_` | `el panel consolida...` (longitudes y valores > 0) | ✅ |
| RF-07 | Semáforo documental por estado | `resumirDocumentos` en [03_Core.gs](../src/03_Core.gs) | `el panel consolida...`, `clasificación de vencimientos...` | ✅ |
| RF-08 | Expediente completo por proveedor (contrato + SST + fiscal) | `calcularExpedientes` | `clasificación de vencimientos...` | ✅ |
| RF-09 | Listado de documentos con filtros (sede, tipo, estado, texto) | `apiListarDocumentos` | Verificado en navegador (vista Documentos) | 🟢 |
| RF-10 | Carga de archivo real a Drive por sede | `apiGuardarDocumento` → `subirArchivo_` | `cargar un documento crea archivo en Drive...` | ✅ |
| RF-11 | Validación de metadatos antes de guardar | `validarDocumento` | `un documento inválido no se guarda` | ✅ |
| RF-12 | Proceso de aprobación automático al cargar contrato/póliza | `apiGuardarDocumento` → `crearProceso_` | `cargar un documento crea...` (assert `procesoId`) | ✅ |
| RF-13 | Detalle de documento con archivo, OCR y procesos asociados | `apiDetalleDocumento` | `cargar un documento crea...` | ✅ |
| RF-14 | Archivar documento (soft delete + papelera de Drive) | `apiArchivarDocumento` | `archivar un documento lo saca del semáforo...` | ✅ |
| RF-15 | Cola de procesos con prioridad, SLA y represados | `apiListarProcesos`, `resumenProcesos_` | Verificado en navegador (vista Procesos) | 🟢 |
| RF-16 | Aprobar/rechazar con efecto transaccional | `apiDecidirProceso` → `aplicarEfectoProceso_` | `aprobar un proceso habilita el documento...`, `rechazar una validación...` | ✅ |
| RF-17 | No permitir doble decisión | `apiDecidirProceso` (guardia de estado) | `aprobar un proceso...` (segunda decisión falla) | ✅ |
| RF-18 | Programar mantenimiento y crear orden | `apiProgramarMantenimiento` | `programar mantenimiento crea orden...` | ✅ |
| RF-19 | Activos con disponibilidad, criticidad y próximos mantenimientos | `apiListarActivos` | `programar mantenimiento...` + navegador | ✅ |
| RF-20 | Alarmas: listar, reconocer, resolver | `apiListarAlarmas`, `apiReconocerAlarma`, `apiResolverAlarma` | `alarmas: reconocer y resolver...` | ✅ |
| RF-21 | Deduplicación de alarmas por categoría/sede/activo | `crearAlarma_` | `el simulador... sin duplicar alarmas activas` | ✅ |
| RF-22 | Simulación de telemetría y detección de anomalías | `simularTelemetria`, `evaluarConsumo` | `el simulador agrega lecturas...` | ✅ |
| RF-23 | Recálculo documental diario y poda de lecturas (45 días) | `recalcularDocumentos`, `podarLecturas_` | `el recálculo diario poda lecturas antiguas...` | ✅ |
| RF-24 | Ingesta REST con token y lotes | `doPost` | `la ingesta REST exige token...` | ✅ |
| RF-25 | API JSON de solo lectura (resumen y módulos) | `apiPublica_` | `la ingesta REST...` (ping + resumen) | ✅ |
| RF-26 | Asistente sobre datos reales con fuentes | `apiPreguntarAsistente` | `el asistente responde con datos reales...` | ✅ |
| RF-27 | Gestor documental configurable + carpetas reales en Drive | `apiConstruirGestor`, `apiObtenerGestor`, `apiRestaurarGestor` | `el gestor documental se construye...` | ✅ |
| RF-28 | Bitácora de todas las acciones | `registrarEvento_`, `apiListarBitacora` | `aprobar un proceso... deja auditoría` | ✅ |
| RF-29 | Triggers automáticos (5 min y diario 06:00) | `configurarTriggers_` | `la instalación crea...` (2 triggers) | ✅ |
| RF-30 | Interfaz completa con 9 vistas, modales y gráficos | [index.html](../src/index.html) + `js*.html` | Barrido automatizado en navegador: 9/9 vistas, 0 errores JS | 🟢 |
| RF-31 | Responsive (escritorio, tablet, móvil) | [styles.html](../src/styles.html) | Revisión visual en escritorio; móvil no validado a fondo | 🟡 |
| RF-32 | Centro CCTV: cámaras, nodos y resumen por sitio | `apiCentroCCTV` en [17_ServicioCCTV.gs](../src/17_ServicioCCTV.gs) | `el centro CCTV consolida cámaras, nodos, alertas y accesos` | ✅ |
| RF-33 | Eventos CCTV con revisión y resolución auditadas | `apiRevisarEventoCCTV`, `apiResolverEventoCCTV` | `las alertas CCTV se revisan y resuelven con auditoría` | ✅ |
| RF-34 | Accesos de personas y vehículos del turno | Hoja `CCTV Accesos` + `apiCentroCCTV` | `el centro CCTV consolida cámaras...` | ✅ |
| RF-35 | Mapa territorial Colombia / Antioquia / Girardota | [mapacctv.html](../src/mapacctv.html), `js4.html` | Revisión visual en navegador (vista Mapa) | 🟢 |
| RF-36 | Gemelo digital 3D (planta e interior) sin CDN | [plant3d.html](../src/plant3d.html), [interior3d.html](../src/interior3d.html), [vendor-three.html](../src/vendor-three.html) | Revisión visual en navegador (pestaña Planta 3D) | 🟢 |

### 2.2 No funcionales y de control

| ID | Requisito | Implementación | Evidencia | Estado |
|---|---|---|---|---|
| RNF-01 | Fechas sin corrimiento de zona horaria | Texto ISO + `Utilities.formatDate` (`01_Utilidades`) | Toda la suite opera sobre fechas ISO | ✅ |
| RNF-02 | Concurrencia segura en escrituras | `conBloqueo` (`LockService`) | Implementado; el runtime local no simula contención | 🟡 |
| RNF-03 | Límite de archivo de 10 MB | Validación cliente + `apiGuardarDocumento` | Probado en código; caso >10 MB no automatizado | 🟡 |
| RNF-04 | Auditoría de cada operación | `registrarEvento_` en todos los servicios | `aprobar un proceso... deja auditoría` | ✅ |
| RNF-05 | Idempotencia de la instalación | `setup` + guardas `sembrarDatos_` | `setup es idempotente` | ✅ |
| RNF-06 | Ingesta autenticada por token | `tokenValido_` + `INGEST_TOKEN` | `la ingesta REST exige token...` | ✅ |
| RNF-07 | Errores controlados hacia la UI | `fallo()`, try/catch en `doPost`, toasts | Verificado en navegador | 🟢 |
| RNF-08 | Rendimiento dentro de límites de Apps Script | Agregados por rango, poda, caché por ejecución | Diseño documentado; sin prueba de carga | 🟡 |

---

## 3. Bitácora de esta entrega (trazabilidad del trabajo)

### 2026-12-04 · Definición
- Se acuerda construir el producto real (no demo) sobre Apps Script, con datos simulados,
  sin login y ejecución local.
- Se descarta conservar el mockup HTML inicial.

### 2026-12-04 · Construcción
| Entregable | Archivos |
|---|---|
| Núcleo de datos y dominio | `00`–`04` |
| Servicios de negocio | `06`–`12`, `16` |
| Simulación, ingesta y render | `13`–`15` |
| Interfaz (9 vistas) | `index.html`, `styles.html`, `views1..3.html`, `jscore.html`, `js1..3.html` |
| Runtime local + preview | `dev/runtime.js`, `dev/preview.js` |
| Verificación | `scripts/check.js`, `tests/hmi.test.js` |
| Documentación | `README.md`, `docs/arquitectura.md`, `docs/modelo-datos.md`, `docs/escalamiento.md` |

### 2026-12-05 · Defectos encontrados y corregidos durante la verificación
| Defecto | Causa | Corrección | Evidencia |
|---|---|---|---|
| Vistas con datos no cargaban (Energía, Seguridad) | El shim de `google.script.run` compartía handlers entre llamadas concurrentes | Runner inmutable por llamada en `dev/preview.js` | Navegación 9/9 sin errores |
| `energiaHoy` excluía lecturas recién ingeridas | Rango con `< hasta` y timestamps al mismo segundo | Rango cerrado en `sumaEnRango_` | `la ingesta REST...` |
| KPI de energía mostraba 0 % al iniciar el día | Ventana por día calendario | Serie y KPI móviles de 24 h | `el panel consolida...` |
| Línea base de energía desalineada con el gráfico | Promedio por lectura vs bucket horario | `sedesConsideradas` + estadísticas por bucket | Verificación en navegador |
| Resumen de activos mostraba disponibilidad 0 % | `fmtNum` aplicado a `"89.1%"` | Formateo condicional en `sumItem_` | Verificación en navegador |
| Acentos y emojis corruptos en el shell | Reescritura de `index.html` con codificación ANSI | Archivo regenerado en UTF-8 sin BOM | Navegador + `check` |
| `include('partials/...')` incompatible con clasp | Apps Script no soporta subcarpetas | Archivos planos en `src/` | `npm run check` |
| Simulador no podía generar picos | Línea base incluía todas las horas | Línea base por franja horaria + 7 % de picos | `el simulador agrega lecturas...` |

### 2026-12-05 · Verificación final
- `npm run check`: 26 bloques compilados, 9 vistas conectadas, includes y manifiesto válidos.
- `npm test`: **17/17 pruebas** en verde.
- Navegador (preview local): 9 vistas recorridas, 0 errores de JavaScript, 0 contenedores vacíos.
- Flujos ejecutados manualmente: alta de documento, aprobación de proceso, construcción de
  gestor documental, resolución de alarma, ingesta REST.

---

## 4. Backlog priorizado

### P0 · Bloqueantes para producción real

| # | Tema | Por qué | Criterio de aceptación |
|---|---|---|---|
| P0-1 | Login y roles (admin, gerente de sede, operador) | Hoy el Web App no identifica al usuario | Ninguna acción se ejecuta sin sesión válida; permisos por sede |
| P0-2 | Restringir acceso al Web App | Publicado como "cualquiera" para operar sin login | Solo dominio autorizado o SSO |
| P0-3 | Respaldos automáticos de la hoja | Sheets como base transaccional | Copia diaria a Drive + retención 30 días |
| P0-4 | Notificaciones de SLA y vencimientos | Hoy solo se ven al abrir el HMI | Correo/Teams al cruzar umbral y al vencer SLA |
| P0-5 | Prueba de concurrencia real | `LockService` no probado bajo carga | 2 sesiones aprobando a la vez sin doble efecto |

### P1 · Siguiente iteración funcional

| # | Tema | Criterio de aceptación |
|---|---|---|
| P1-1 | Puente MQTT/OPC-UA | Gateway publica al endpoint de ingesta; datos en el panel |
| P1-2 | OCR real (Document AI o Drive API) | Texto extraído y buscable en documentos cargados |
| P1-3 | Búsqueda full-text y semántica | Buscar por contenido del archivo, no solo por nombre |
| P1-4 | Versionado de documentos | Re-cargar crea v2 con historial visible y descarga por versión |
| P1-5 | CRUD de proveedores y activos desde el HMI | Alta/edición con validación y auditoría |
| P1-6 | Reportes exportables (PDF/Excel) | Semáforo, SLA y energía descargables por sede y periodo |

### P2 · Escalamiento

| # | Tema | Criterio de aceptación |
|---|---|---|
| P2-1 | Migración a Node/PostgreSQL | Lecturas > 20 000/día o > 15 usuarios concurrentes |
| P2-2 | Firma electrónica en el flujo de aprobación | Documento aprobado con firma válida |
| P2-3 | Multi-tenant | Aislamiento de datos por empresa |
| P2-4 | Mantenimiento predictivo | Modelo sobre `Lecturas` con alerta anticipada |
| P2-5 | PWA / móvil | Operación de campo con la misma API |

### P3 · Opcionales / decisiones del cliente

| # | Tema | Nota |
|---|---|---|
| P3-1 | OCR y LLM | Ya parametrizados; requieren cuentas y claves |
| P3-2 | Notificaciones WhatsApp | Requiere proveedor externo |
| P3-3 | Integración ERP | Definir sistema y contrato de intercambio |

---

## 5. Roadmap por fases

| Fase | Duración | Entregables | Salida |
|---|---|---|---|
| **0 · Ahora** | Completada | Producto con datos simulados, 9 vistas, backend y pruebas | Demo operativa interna |
| **1 · Piloto** | 4–6 semanas | Login/roles, acceso restringido, respaldos, notificaciones, datos reales de una sede | Piloto medible |
| **2 · Producto** | 8–12 semanas | MQTT, OCR, versionado, reportes, CRUD, plantillas multi-sede | Operación en 2+ sedes |
| **3 · Escala** | Continuo | Node/PostgreSQL, multi-tenant, predictivo, Azure | Operación nacional |

Hitos verificables al cierre de cada fase: suite de pruebas en verde, checklist de
producción aprobado y acta de aceptación con el usuario líder.

---

## 6. Riesgos y deuda técnica

| Riesgo / deuda | Impacto | Mitigación actual | Acción pendiente |
|---|---|---|---|
| Sheets como base transaccional | Medio | `LockService`, operaciones idempotentes | Migrar a PostgreSQL (P2) |
| Web App sin login | Alto | Token solo para ingesta | P0-1 y P0-2 |
| Límite 6 min / 30 s de Apps Script | Medio | Agregados y poda | Medir con datos reales |
| Sin pruebas de UI en el repo | Medio | Barrido manual documentado | Añadir Playwright en CI |
| Sin respaldo automatizado | Alto | Versionado de Drive manual | P0-3 |
| Sin notificaciones | Alto (SLA) | Vista pasiva en el HMI | P0-4 |
| OCR desactivado | Bajo | Carga y metadatos funcionan sin OCR | P1-2 |
| Búsqueda por nombre/proveedor | Bajo | Filtros en servidor | P1-3 |
| Efectos de proceso no reversibles | Bajo | Bitácora permite reconstruir | Evaluar “deshacer” auditado |

---

## 7. Checklist para salir a producción

- [ ] Login y roles implementados y probados (P0-1).
- [ ] Acceso restringido al dominio o SSO (P0-2).
- [ ] Respaldo diario verificado con restauración de prueba (P0-3).
- [ ] Notificaciones de SLA y vencimientos activas (P0-4).
- [ ] Prueba de concurrencia y carga con datos reales (P0-5).
- [ ] Usuarios y sedes reales cargados.
- [ ] `dias_por_vencer` y `umbral_energia_factor` calibrados.
- [ ] Token de ingesta rotado y entregado al proveedor del gateway.
- [ ] Procedimiento de soporte y responsables definidos.
- [ ] Suite de pruebas y verificación estática en verde.

---

## 8. Cómo verificar el estado hoy

```powershell
cd "C:\Users\User1\Desktop\propuesta Alkosto"
npm run verify     # compilación + includes + 17 pruebas
npm run preview    # http://localhost:5173 para revisión funcional
```

Resultado esperado: `Verificación OK`, `tests 17 / pass 17 / fail 0` y las 9 vistas
navegables sin errores en consola.

---

## 9. Registro de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0.0 | 2026-12-05 | Primera versión funcional: panel, documentos, procesos, activos, energía, seguridad, asistente, gestor documental, bitácora, simulación, ingesta REST y pruebas |
