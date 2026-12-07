# Modelo de datos

Base de datos: una hoja de cálculo con 14 pestañas. La primera fila es el encabezado y
cada fila es un registro. Las fechas se guardan como texto ISO.

## Sedes

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `SED-001` |
| `nombre` | texto | Pereira, Bogotá, Medellín, Cali |
| `ciudad` | texto | Ciudad |
| `direccion` | texto | Dirección de la bodega |
| `activa` | bool | `true` / `false` |

## Usuarios

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `USR-001` |
| `nombre` | texto | Nombre visible |
| `rol` | texto | `administrador`, `gerente_sede`, `operador` |
| `sedeId` | texto | Sede de adscripción |
| `email` | texto | Correo |
| `activo` | bool | `true` / `false` |

> En esta fase el usuario se selecciona en el HMI (sin contraseña); todas las acciones quedan
> en la bitácora con ese `usuarioId`.

## Activos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `ACT-0001` |
| `sedeId` | texto | Sede |
| `nombre` | texto | Equipo |
| `tipo` | catálogo | `electrico`, `red`, `seguridad`, `climatizacion`, `mantenimiento` |
| `criticidad` | catálogo | `critica`, `alta`, `media`, `baja` |
| `estado` | catálogo | `operativo`, `alerta`, `critico`, `mantenimiento` |
| `disponibilidad` | número | Porcentaje 0–100 |
| `ultimoMantenimiento` | fecha | `YYYY-MM-DD` |
| `proximoMantenimiento` | fecha | `YYYY-MM-DD` |
| `notas` | texto | Observaciones |

## Proveedores

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `PRV-0001` |
| `nombre` | texto | Razón social |
| `nit` | texto | NIT |
| `contacto` | texto | Persona de contacto |
| `email` | texto | Correo |
| `estado` | catálogo | `activo`, `bloqueado`, `inactivo` |
| `score` | número | Calificación interna |
| `creadoEn` | datetime | ISO |

## Documentos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `DOC-0001` |
| `proveedorId` | texto | FK Proveedores |
| `sedeId` | texto | FK Sedes |
| `tipo` | catálogo | `contrato`, `poliza`, `sst`, `fiscal`, `camara`, `otro` |
| `nombre` | texto | Nombre del documento |
| `archivoId` | texto | ID de Drive |
| `archivoUrl` | texto | URL de descarga |
| `tamanoBytes` | número | Tamaño |
| `fechaEmision` | fecha | `YYYY-MM-DD` |
| `fechaVencimiento` | fecha | `YYYY-MM-DD` |
| `estado` | catálogo | Caché del estado calculado (`vigente`, `por_vencer`, `vencido`, `archivado`) |
| `version` | número | Versión del archivo |
| `notas` | texto | Observaciones |
| `textoExtraido` | texto | OCR (opcional) |
| `subidoPor` | texto | FK Usuarios |
| `creadoEn` | datetime | ISO |
| `actualizadoEn` | datetime | ISO |

### Estado documental

El estado se **calcula en lectura** con `clasificarVencimiento(fechaVencimiento, hoy, dias)`:

| Condición | Estado |
|---|---|
| `diasRestantes < 0` | `vencido` |
| `0 ≤ diasRestantes ≤ dias_por_vencer` | `por_vencer` |
| `diasRestantes > dias_por_vencer` | `vigente` |
| Sin fecha | `sin_fecha` |
| Marcado como archivado | `archivado` |

### Expediente completo

Un proveedor activo tiene expediente completo cuando existen documentos no archivados y no
vencidos de tipo `contrato`, `sst` y `fiscal`.

## Procesos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `PRC-0001` |
| `tipo` | catálogo | `aprobacion_documento`, `validacion_proveedor`, `orden_mantenimiento` |
| `referenciaId` | texto | FK al documento, proveedor o activo |
| `sedeId` | texto | Sede |
| `titulo` | texto | Resumen |
| `descripcion` | texto | Detalle |
| `estado` | catálogo | `pendiente`, `en_curso`, `aprobado`, `rechazado`, `represado` |
| `prioridad` | catálogo | `critica`, `alta`, `media`, `baja` |
| `asignadoA` | texto | FK Usuarios |
| `creadoEn` / `actualizadoEn` | datetime | ISO |
| `slaHoras` | número | Horas objetivo |
| `cerradoEn` | datetime | ISO |
| `comentario` | texto | Comentario de la decisión |

## Alarmas

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `ALM-0001` |
| `sedeId` | texto | Sede |
| `activoId` | texto | Activo asociado (o id de documento en alarmas documentales) |
| `categoria` | catálogo | `energia`, `activos`, `documentos`, `seguridad`, `red` |
| `severidad` | catálogo | `critica`, `alta`, `media`, `baja` |
| `mensaje` | texto | Descripción |
| `estado` | catálogo | `activa`, `reconocida`, `resuelta` |
| `creadoEn` | datetime | ISO |
| `reconocidaEn` / `reconocidaPor` | datetime / texto | Trazabilidad |
| `resueltaEn` / `resueltaPor` | datetime / texto | Trazabilidad |

Deduplicación: no se crea otra alarma si ya existe una no resuelta con la misma
`categoria + sedeId + activoId`.

## CCTV Cámaras

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `CAM-0001` |
| `sedeId` | texto | Sede o `SIT-GIR` (bodega de Girardota, solo CCTV) |
| `canal` | número | Canal dentro del NVR |
| `codigo` | texto | Etiqueta de pantalla (`CAM-014`, `ACC-MUELLE-03`) |
| `nombre` | texto | Ubicación de la cámara |
| `zona` | texto | Zona operativa (muelle, bodega, perímetro…) |
| `modelo` | texto | Referencia del equipo |
| `resolucion` | texto | `1080p`, `4 MP` |
| `ip` | texto | Dirección en la red de videovigilancia |
| `estado` | catálogo | `online`, `degradada`, `offline` |
| `grabando` | bool | Grabación activa en el NVR |
| `uptime` | número | Disponibilidad de los últimos 30 días (%) |
| `bitrateMbps` | número | Bitrate actual del canal |
| `ultimaSenal` | datetime | Última señal recibida |

## CCTV Nodos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `NOD-0001` |
| `sedeId` | texto | Sede o `SIT-GIR` |
| `nombre` | texto | Nombre del nodo |
| `tipo` | catálogo | `dss`, `nvr`, `switch`, `radar`, `bd` |
| `estado` | catálogo | `ok`, `alerta`, `critico` |
| `detalle` | texto | Lectura legible (`Disco 78% · quedan 2 días`) |
| `metrica` / `valor` | texto / número | Métrica y valor asociados |
| `actualizadoEn` | datetime | ISO |

## CCTV Eventos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `CEV-0001` |
| `timestamp` | datetime | ISO local |
| `sedeId` | texto | Sede o `SIT-GIR` |
| `camaraId` | texto | Cámara que originó el evento |
| `tipo` | catálogo | `acceso_denegado`, `merodeo`, `zona_restringida`, `velocidad_anomala`, `perdida_video`, `cruce_linea`, `sabotaje` |
| `severidad` | catálogo | `critica`, `media` |
| `mensaje` | texto | Descripción |
| `estado` | catálogo | `nueva` → `en_revision` → `resuelta` |
| `reconocidaEn` / `reconocidaPor` | datetime / texto | Trazabilidad de la revisión |
| `resueltaEn` / `resueltaPor` | datetime / texto | Trazabilidad del cierre |

## CCTV Accesos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `ACE-0001` |
| `timestamp` | datetime | ISO local |
| `sedeId` | texto | Sede o `SIT-GIR` |
| `punto` | texto | Muelle, portería, parqueadero… |
| `tipo` | catálogo | `persona`, `vehiculo` |
| `identificacion` | texto | Documento o placa |
| `nombre` | texto | Persona o empresa |
| `empresa` | texto | Empresa asociada |
| `sentido` | catálogo | `ingreso`, `salida` |
| `resultado` | catálogo | `permitido`, `denegado` |
| `detalle` | texto | Cargo o tipo de vehículo |

## Lecturas

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `LEC-000001` |
| `timestamp` | datetime | ISO local (`America/Bogota`) |
| `sedeId` | texto | Sede |
| `activoId` | texto | Activo (opcional) |
| `variable` | texto | `energia_kwh` por defecto |
| `valor` | número | Delta de energía del intervalo |

Retención: 45 días (`podarLecturas_`). La serie del HMI agrega por hora (≤ 48 h) o por día.

## Eventos (bitácora)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | `EVT-0001` |
| `timestamp` | datetime | ISO |
| `usuarioId` | texto | Usuario o `dispositivo` |
| `accion` | texto | `documento_creado`, `proceso_aprobado`, `alarma_resuelta`, etc. |
| `entidad` | texto | `documento`, `proceso`, `alarma`, `activo`, `config` |
| `entidadId` | texto | ID afectado |
| `detalle` | texto | Descripción legible |

## Config

| Clave | Valor |
|---|---|
| `gestor_nombre` | Nombre del gestor documental |
| `gestor_estrategia` | `opensource` / `scratch` / `oem` |
| `gestor_modulos` | JSON array |
| `gestor_custom` | `true` / `false` |
| `gestor_carpetaId` | ID de la carpeta en Drive |
| `dias_por_vencer` | `30` |
| `umbral_energia_factor` | `1.35` |
| `ocr_activo` | `false` |
| `ultima_sincronizacion` | ISO |

## Fórmulas clave

| Métrica | Fórmula |
|---|---|
| Energía del día | `Σ valor` de lecturas `energia_kwh` del día |
| Variación | `(hoy - ayer) / ayer × 100` |
| Línea base | Promedio de lecturas de la misma franja horaria |
| Alerta de energía | `valor / líneaBase ≥ umbral_energia_factor` |
| SLA restante | `slaHoras - horasTranscurridas` |
| Disponibilidad | Promedio de `Activos.disponibilidad` |
| Uptime CCTV | Promedio de `CCTV Cámaras.uptime` del sitio |
| Personal en sitio | `Σ ingresos permitidos − Σ salidas permitidas` (personas, 24 h) |
| Expediente completo | Proveedores con contrato + SST + fiscal vigentes / total activos |
