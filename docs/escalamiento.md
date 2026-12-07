# Escalamiento: de Apps Script a una plataforma operativa

La versión actual es un producto funcional con datos simulados. Esta guía fija cómo crece
sin rehacer la interfaz ni la lógica de negocio.

## 1. Cuándo migrar

Señales medibles (no percepciones):

| Señal | Umbral | Acción |
|---|---|---|
| Lecturas por día | > 20 000 | Mover telemetría a PostgreSQL + Timescale |
| Usuarios concurrentes | > 15 | Backend dedicado |
| Documentos | > 5 000 | Almacenamiento de objetos (GCS/Blob) |
| Necesidad de login/roles | cualquiera | Fase 2 inmediata |
| Integración MQTT/OPC-UA | cualquiera | Puente + backend |

Mientras no se crucen, Apps Script es más barato y suficiente.

## 2. Arquitectura objetivo

```
┌──────────────┐   ┌──────────────────────────────┐
│  Web (React) │──▶│ API (NestJS / Fastify)       │
│  o Next.js   │   │ Auth JWT · RBAC · OpenAPI    │
└──────────────┘   └──────┬──────────┬────────────┘
                          │          │
              ┌───────────▼──┐  ┌────▼─────────────┐
              │ PostgreSQL   │  │ Redis (cache/    │
              │ + Timescale  │  │ colas BullMQ)    │
              └──────────────┘  └────┬─────────────┘
                                     │
        ┌────────────────────────────▼─────────────────┐
        │ Bus de eventos (Service Bus / Kafka / MQTT)  │
        └───────▲───────────────────────▲──────────────┘
                │                       │
        ┌───────┴──────┐        ┌───────┴──────────┐
        │ Puente MQTT  │        │ Ingesta REST      │
        │ OPC-UA       │        │ (dispositivos)    │
        └──────────────┘        └──────────────────┘
```

## 3. Mapeo de piezas actuales

| Hoy (Apps Script) | Destino | Notas |
|---|---|---|
| `00_Config.gs` | Config tipada + variables de entorno | Catálogos a tablas maestras |
| `02_Repositorio.gs` | Repositorios TypeORM/Prisma | Misma interfaz (`leerTabla`, `actualizarFila`) |
| `03_Core.gs` | `packages/domain` | Se copia tal cual (ya es puro) |
| `06..12_Servicio*.gs` | Servicios NestJS | Mismos nombres `api*` en los controladores |
| `13_Simulador.gs` | Job programado (BullMQ/cron) | Misma lógica de línea base |
| `14_Api.gs` | Controladores REST + API key | Contrato de ingesta idéntico |
| `Lecturas` (Sheets) | `readings` (Timescale) | Índice por `(sede_id, timestamp)` |
| `Documentos` + Drive | Tabla + Blob Storage | URL firmada |
| `Eventos` | `audit_log` (append-only) | Retención configurable |
| Web App (HtmlService) | SPA React o Next.js | Ya consume JSON |
| `google.script.run` | `fetch('/api/...')` | Cambio localizado en `api()` |

## 4. Modelo relacional mínimo

```sql
CREATE TABLE sedes (id text PRIMARY KEY, nombre text, ciudad text, activa boolean);
CREATE TABLE usuarios (id text PRIMARY KEY, nombre text, rol text, sede_id text, activo boolean);
CREATE TABLE proveedores (id text PRIMARY KEY, nombre text, nit text, estado text, score int);
CREATE TABLE activos (
  id text PRIMARY KEY, sede_id text REFERENCES sedes(id), nombre text,
  tipo text, criticidad text, estado text, disponibilidad numeric,
  ultimo_mantenimiento date, proximo_mantenimiento date
);
CREATE TABLE documentos (
  id text PRIMARY KEY, proveedor_id text REFERENCES proveedores(id),
  sede_id text REFERENCES sedes(id), tipo text, nombre text,
  archivo_url text, tamano_bytes bigint,
  fecha_emision date, fecha_vencimiento date,
  archivo_estado text DEFAULT 'vigente', version int,
  subido_por text, creado_en timestamptz, actualizado_en timestamptz
);
CREATE TABLE procesos (
  id text PRIMARY KEY, tipo text, referencia_id text, sede_id text,
  titulo text, descripcion text, estado text, prioridad text,
  asignado_a text, sla_horas int, creado_en timestamptz, cerrado_en timestamptz,
  comentario text
);
CREATE TABLE alarmas (
  id text PRIMARY KEY, sede_id text, activo_id text, categoria text,
  severidad text, mensaje text, estado text,
  creado_en timestamptz, reconocida_en timestamptz, reconocida_por text,
  resuelta_en timestamptz, resuelta_por text
);
CREATE TABLE readings (
  id bigserial PRIMARY KEY, sede_id text, activo_id text,
  variable text, valor numeric, ts timestamptz
);
CREATE TABLE audit_log (
  id bigserial PRIMARY KEY, ts timestamptz, usuario_id text,
  accion text, entidad text, entidad_id text, detalle text
);
```

## 5. Fases

### Fase 0 · ahora (Apps Script, datos simulados)
- Producto completo en un solo despliegue.
- Datos ficticios, sin login, uso interno de validación.

### Fase 1 · piloto en una sede
- Usuarios reales del dominio de Google restringido.
- Datos reales de documentos y activos.
- Ingesta desde un gateway (REST) o simulador.

### Fase 2 · productizar
- Login, roles y permisos por sede (OIDC/Entra ID).
- Migración a PostgreSQL cuando se cruce el umbral de volumen.
- OCR real (Document AI) y firma electrónica.
- Notificaciones (correo/Teams) para alarmas y SLA.

### Fase 3 · operación continua
- Mantenimiento predictivo (modelos sobre `readings`).
- Eficiencia energética con analítica por franja.
- Multi-tenant (varias empresas con aislamiento de datos).
- Despliegue en Azure: Container Apps + PostgreSQL Flexible + Service Bus + Blob.

## 6. Puente MQTT / OPC-UA

Apps Script no mantiene sockets. El puente es el único componente nuevo y es pequeño:

```js
// node bridge (ejemplo)
const mqtt = require('mqtt');
const fetch = require('node-fetch');
const cliente = mqtt.connect(process.env.MQTT_URL);
cliente.on('connect', () => cliente.subscribe('plantas/+/energia'));
cliente.on('message', async (tema, payload) => {
  const sedeId = tema.split('/')[1];
  const valor = Number(JSON.parse(payload.toString()).kwh);
  await fetch(process.env.HMI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: process.env.HMI_TOKEN, lecturas: [{ sedeId, valor }] })
  });
});
```

El HMI ya acepta ese contrato; no hay que cambiar backend ni interfaz.

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Cuota de Apps Script | Agregación y poda; migrar a Node al cruzar umbrales |
| Sheets como base transaccional | `LockService` y operaciones idempotentes; migración a Postgres |
| Web App público | Restringir dominio ahora; login en fase 2 |
| Sin respaldo automatizado | Versionado de Drive; export programado |
| Dependencia de Google | Dominio puro y contrato JSON desacoplados |

## 8. Lo que no hay que rehacer

- Reglas de vencimiento y expedientes.
- Máquina de estados de procesos y sus efectos.
- Deduplicación de alarmas.
- Contrato de ingesta y de la API de lectura.
- Diseño de la interfaz y navegación.
