'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { crearEntorno } = require('../dev/runtime');

function nuevo() {
  return crearEntorno();
}

test('la instalación crea las hojas y los datos semilla', () => {
  const env = nuevo();
  const libro = env.libroPorId(env.propiedades.get('SPREADSHEET_ID'));
  const nombres = libro.getSheets().map((h) => h.getName());

  ['Sedes', 'Usuarios', 'Activos', 'Proveedores', 'Documentos', 'Procesos', 'Alarmas', 'Lecturas', 'Eventos', 'Config',
    'CCTV Cámaras', 'CCTV Nodos', 'CCTV Eventos', 'CCTV Accesos']
    .forEach((nombre) => assert.ok(nombres.includes(nombre), 'falta la hoja ' + nombre));

  assert.strictEqual(env.hoja('Sedes').length - 1, 4, 'cuatro sedes');
  assert.strictEqual(env.hoja('Documentos').length - 1, 35, '35 documentos semilla');
  assert.strictEqual(env.hoja('Activos').length - 1, 16, '16 activos');
  assert.ok(env.hoja('Lecturas').length - 1 >= 500, 'histórico de telemetría');

  const config = env.ejecutar('obtenerConfig');
  assert.strictEqual(config.gestor_nombre, 'Smart Documents');
  assert.ok(env.propiedades.get('INGEST_TOKEN').length >= 20, 'token de ingesta generado');
  assert.strictEqual(env.triggers.length, 2, 'dos disparadores creados');
});

test('setup es idempotente', () => {
  const env = nuevo();
  const antes = env.hoja('Documentos').length;
  env.ejecutar('setup');
  assert.strictEqual(env.hoja('Documentos').length, antes, 'no duplica datos');
  assert.strictEqual(env.triggers.length, 2, 'no duplica disparadores');
});

test('el bootstrap expone catálogos, sedes y usuarios', () => {
  const env = nuevo();
  const boot = env.ejecutar('apiBootstrap');
  assert.strictEqual(boot.ok, true);
  assert.strictEqual(boot.sedes.length, 4);
  assert.strictEqual(boot.usuarios.length, 5);
  assert.strictEqual(boot.catalogos.modulos.length, 10);
  assert.strictEqual(boot.catalogos.estrategias.length, 3);
  assert.ok(boot.hoy.match(/^\d{4}-\d{2}-\d{2}$/));
});

test('el panel consolida KPIs con datos reales', () => {
  const env = nuevo();
  const panel = env.ejecutar('apiDashboard', {});

  assert.ok(panel.kpis.energiaHoy >= 0, 'consumo del día');
  assert.ok(panel.kpis.energia24h > 0, 'consumo de las últimas 24 horas');
  assert.ok(panel.kpis.energia24hPrevia > 0, 'consumo de las 24 horas previas');
  assert.strictEqual(panel.series.energia.etiquetas.length, 24);
  assert.strictEqual(panel.series.energia.hoy.length, 24);
  assert.strictEqual(panel.series.energia.ayer.length, 24);
  assert.ok(panel.kpis.disponibilidad > 40 && panel.kpis.disponibilidad <= 100);
  assert.strictEqual(
    panel.semaforo.vigentes + panel.semaforo.porVencer + panel.semaforo.vencidos,
    panel.semaforo.total
  );
  assert.ok(panel.alarmas.length > 0, 'alarmas activas');
  assert.ok(panel.proximosVencimientos.length > 0);
  assert.strictEqual(panel.expedientes.total, 12);

  const soloPereira = env.ejecutar('apiDashboard', { sedeId: 'SED-001' });
  assert.ok(soloPereira.semaforo.total < panel.semaforo.total, 'el filtro por sede reduce el alcance');
  assert.strictEqual(soloPereira.sedeId, 'SED-001');
});

test('clasificación de vencimientos y expedientes', () => {
  const env = nuevo();
  const clasificar = (fecha) => env.ejecutar('clasificarVencimiento', fecha, '2026-06-15', 30);

  assert.strictEqual(clasificar('2026-06-01').estado, 'vencido');
  assert.strictEqual(clasificar('2026-06-20').estado, 'por_vencer');
  assert.strictEqual(clasificar('2026-12-01').estado, 'vigente');
  assert.strictEqual(clasificar('').estado, 'sin_fecha');
  assert.strictEqual(clasificar('2026-07-15').diasRestantes, 30);

  const documentos = [
    { proveedorId: 'P1', tipo: 'contrato', fechaVencimiento: '2027-01-01', estado: '' },
    { proveedorId: 'P1', tipo: 'sst', fechaVencimiento: '2027-01-01', estado: '' },
    { proveedorId: 'P1', tipo: 'fiscal', fechaVencimiento: '2026-01-01', estado: '' }
  ];
  const resultado = env.ejecutar('calcularExpedientes', [{ id: 'P1', nombre: 'Uno', estado: 'activo' }], documentos, '2026-06-15', 30);
  assert.strictEqual(resultado.completos, 0, 'el documento fiscal vencido rompe el expediente');
  assert.strictEqual(resultado.detalle[0].faltantes.join(','), 'fiscal');
});

test('cargar un documento crea archivo en Drive y proceso de aprobación', () => {
  const env = nuevo();
  const base64 = Buffer.from('%PDF-1.4 contrato de prueba').toString('base64');
  const creadosAntes = env.hoja('Documentos').length;
  const archivosAntes = env.archivos.size;

  const respuesta = env.ejecutar('apiGuardarDocumento', {
    nombre: 'Contrato de suministro 2027',
    proveedorId: 'PRV-0004',
    sedeId: 'SED-002',
    tipo: 'contrato',
    fechaEmision: '2026-01-10',
    fechaVencimiento: '2027-01-10',
    notas: 'Carga automatizada',
    archivo: { nombre: 'contrato.pdf', mimeType: 'application/pdf', base64 },
    usuarioId: 'USR-002'
  });

  assert.strictEqual(respuesta.ok, true);
  assert.ok(respuesta.id.startsWith('DOC-'));
  assert.ok(respuesta.procesoId.startsWith('PRC-'), 'se crea el proceso de aprobación');
  assert.strictEqual(env.hoja('Documentos').length - 1, creadosAntes, 'una fila nueva');
  assert.strictEqual(env.archivos.size, archivosAntes + 1, 'el archivo queda en Drive');

  const detalle = env.ejecutar('apiDetalleDocumento', { id: respuesta.id });
  assert.ok(detalle.documento.archivoUrl.includes('drive.google.com'));
  assert.strictEqual(detalle.documento.tamanoBytes, Math.round(base64.length * 0.75));
  assert.strictEqual(detalle.procesos.length, 1);
});

test('un documento inválido no se guarda', () => {
  const env = nuevo();
  const respuesta = env.ejecutar('apiGuardarDocumento', {
    nombre: '', proveedorId: '', sedeId: 'SED-001', tipo: 'contrato',
    fechaEmision: '2026-05-01', fechaVencimiento: '2026-01-01'
  });
  assert.strictEqual(respuesta.ok, false);
  assert.ok(respuesta.error.length > 10);
  assert.strictEqual(env.hoja('Documentos').length - 1, 35);
});

test('aprobar un proceso habilita el documento y deja auditoría', () => {
  const env = nuevo();
  const crear = env.ejecutar('apiGuardarDocumento', {
    nombre: 'Póliza de prueba', proveedorId: 'PRV-0008', sedeId: 'SED-002', tipo: 'poliza',
    fechaEmision: '2026-01-01', fechaVencimiento: '2027-06-01', usuarioId: 'USR-004'
  });
  assert.strictEqual(crear.ok, true);

  const decision = env.ejecutar('apiDecidirProceso', {
    id: crear.procesoId, decision: 'aprobar', comentario: 'Conforme', usuarioId: 'USR-004'
  });
  assert.strictEqual(decision.ok, true);
  assert.strictEqual(decision.proceso.estado, 'aprobado');
  assert.strictEqual(decision.proceso.comentario, 'Conforme');
  assert.ok(decision.proceso.cerradoEn, 'queda fecha de cierre');

  const detalle = env.ejecutar('apiDetalleDocumento', { id: crear.id });
  assert.notStrictEqual(detalle.documento.estado, 'archivado');

  const segunda = env.ejecutar('apiDecidirProceso', { id: crear.procesoId, decision: 'aprobar' });
  assert.strictEqual(segunda.ok, false, 'no se puede decidir dos veces');

  const bitacora = env.ejecutar('apiListarBitacora', { limite: 50 });
  assert.ok(bitacora.items.some((e) => e.accion === 'proceso_aprobado'));
});

test('rechazar una validación de proveedor lo bloquea', () => {
  const env = nuevo();
  const proceso = env.ejecutar('apiListarProcesos', { estado: 'abiertos' })
    .items.find((p) => p.tipo === 'validacion_proveedor');

  const decision = env.ejecutar('apiDecidirProceso', {
    id: proceso.id, decision: 'rechazar', comentario: 'Documentación incompleta'
  });
  assert.strictEqual(decision.ok, true);

  const proveedores = env.ejecutar('apiListarDocumentos', {}).proveedores;
  assert.strictEqual(proveedores.find((p) => p.id === 'PRV-0003').estado, 'bloqueado');
});

test('programar mantenimiento crea orden y actualiza el activo', () => {
  const env = nuevo();
  const respuesta = env.ejecutar('apiProgramarMantenimiento', {
    activoId: 'ACT-0003', fecha: '2026-12-20', notas: 'Revisión de puertos', usuarioId: 'USR-001'
  });
  assert.strictEqual(respuesta.ok, true);
  assert.ok(respuesta.procesoId.startsWith('PRC-'));

  const activos = env.ejecutar('apiListarActivos', {}).items;
  assert.strictEqual(activos.find((a) => a.id === 'ACT-0003').proximoMantenimiento, '2026-12-20');

  const pasada = env.ejecutar('apiProgramarMantenimiento', {
    activoId: 'ACT-0003', fecha: '2020-01-01'
  });
  assert.strictEqual(pasada.ok, false, 'rechaza fechas pasadas');
});

test('alarmas: reconocer y resolver respetan la máquina de estados', () => {
  const env = nuevo();
  const alarma = env.ejecutar('apiListarAlarmas', { estado: 'activa' }).items[0];

  const reconocer = env.ejecutar('apiReconocerAlarma', { id: alarma.id, usuarioId: 'USR-001' });
  assert.strictEqual(reconocer.ok, true);
  assert.strictEqual(reconocer.estado, 'reconocida');

  assert.strictEqual(env.ejecutar('apiReconocerAlarma', { id: alarma.id }).ok, false);

  const resolver = env.ejecutar('apiResolverAlarma', { id: alarma.id, usuarioId: 'USR-001' });
  assert.strictEqual(resolver.ok, true);
  assert.strictEqual(env.ejecutar('apiResolverAlarma', { id: alarma.id }).ok, false);
});

test('la ingesta REST exige token y registra lecturas', () => {
  const env = nuevo();
  const token = env.propiedades.get('INGEST_TOKEN');
  const antes = env.hoja('Lecturas').length;

  const sinToken = env.ejecutar('doPost', {
    postData: { contents: JSON.stringify({ sedeId: 'SED-001', valor: 12 }) }
  });
  assert.strictEqual(JSON.parse(sinToken.contenido).ok, false);

  const invalida = env.ejecutar('doPost', {
    postData: { contents: JSON.stringify({ token, sedeId: 'SED-999', valor: 12 }) }
  });
  assert.strictEqual(JSON.parse(invalida.contenido).ok, false);

  const lote = env.ejecutar('doPost', {
    postData: {
      contents: JSON.stringify({
        token,
        lecturas: [
          { sedeId: 'SED-001', valor: 15.5 },
          { sedeId: 'SED-002', valor: 30, variable: 'energia_kwh' }
        ]
      })
    }
  });
  const cuerpo = JSON.parse(lote.contenido);
  assert.strictEqual(cuerpo.ok, true);
  assert.strictEqual(cuerpo.insertadas, 2);
  assert.strictEqual(env.hoja('Lecturas').length, antes + 2);

  const ping = JSON.parse(env.ejecutar('doGet', { parameter: { recurso: 'ping' } }).contenido);
  assert.strictEqual(ping.ok, true);
  assert.strictEqual(ping.ingestaHabilitada, true);

  const api = JSON.parse(env.ejecutar('doGet', { parameter: { recurso: 'api', datos: 'resumen' } }).contenido);
  assert.strictEqual(api.ok, true);
  assert.ok(api.kpis.energiaHoy >= 45.5, 'incluye las lecturas recién ingeridas del día');
});

test('el simulador agrega lecturas sin duplicar alarmas activas', () => {
  const env = nuevo();
  const antesLecturas = env.hoja('Lecturas').length;
  const antesAlarmas = env.hoja('Alarmas').length;

  env.ejecutar('simularTelemetria');
  env.ejecutar('simularTelemetria');

  assert.strictEqual(env.hoja('Lecturas').length, antesLecturas + 8, 'dos corridas × cuatro sedes');
  assert.ok(env.hoja('Alarmas').length >= antesAlarmas);

  const activas = env.hoja('Alarmas').slice(1)
    .filter((f) => f[6] !== 'resuelta')
    .map((f) => f[2] + '|' + f[3] + '|' + f[4]);
  assert.strictEqual(new Set(activas).size, activas.length, 'sin duplicados activos por categoría/sede/activo');

  assert.ok(env.ejecutar('obtenerConfig').ultima_sincronizacion, 'marca la sincronización');
});

test('el gestor documental se construye en Drive y se restaura', () => {
  const env = nuevo();
  const antesCarpetas = env.carpetas.size;

  const construido = env.ejecutar('apiConstruirGestor', {
    nombre: 'SmartDocs FUNDASERINCO',
    estrategia: 'opensource',
    modulos: ['captura', 'metadatos', 'bpm'],
    usuarioId: 'USR-004'
  });
  assert.strictEqual(construido.ok, true);
  assert.strictEqual(construido.gestor.gestorCustom, true);
  assert.strictEqual(construido.gestor.gestorNombre, 'SmartDocs FUNDASERINCO');
  assert.strictEqual(construido.creadas.length, 3);
  assert.strictEqual(construido.gestor.gestorModulos.join(','), 'captura,metadatos,bpm');
  assert.strictEqual(env.carpetas.size, antesCarpetas + 1 + 3, 'carpeta raíz + tres módulos');

  const sinModulos = env.ejecutar('apiConstruirGestor', { nombre: 'X', modulos: [] });
  assert.strictEqual(sinModulos.ok, false);

  const restaurado = env.ejecutar('apiRestaurarGestor', { usuarioId: 'USR-004' });
  assert.strictEqual(restaurado.gestor.gestorCustom, false);
  assert.strictEqual(restaurado.gestor.gestorNombre, 'Smart Documents');
});

test('archivar un documento lo saca del semáforo y envía el archivo a la papelera', () => {
  const env = nuevo();
  const base64 = Buffer.from('contenido').toString('base64');
  const creado = env.ejecutar('apiGuardarDocumento', {
    nombre: 'Documento a archivar', proveedorId: 'PRV-0005', sedeId: 'SED-004',
    tipo: 'fiscal', fechaEmision: '2026-01-01', fechaVencimiento: '2027-01-01',
    archivo: { nombre: 'doc.pdf', mimeType: 'application/pdf', base64 },
    usuarioId: 'USR-004'
  });
  const archivo = Array.from(env.archivos.values()).pop();

  const respuesta = env.ejecutar('apiArchivarDocumento', { id: creado.id, usuarioId: 'USR-004' });
  assert.strictEqual(respuesta.ok, true);

  const detalle = env.ejecutar('apiDetalleDocumento', { id: creado.id });
  assert.strictEqual(detalle.documento.estado, 'archivado');
  assert.strictEqual(archivo.eliminado, true, 'el archivo va a la papelera');

  const listado = env.ejecutar('apiListarDocumentos', { estado: 'archivado' });
  assert.ok(listado.items.some((d) => d.id === creado.id));
});

test('el recálculo diario poda lecturas antiguas y conserva las recientes', () => {
  const env = nuevo();
  env.ejecutar('agregarFila', 'Lecturas', {
    id: 'LEC-999998', timestamp: '2025-01-01T00:00:00', sedeId: 'SED-001',
    activoId: '', variable: 'energia_kwh', valor: 10
  });
  env.ejecutar('agregarFila', 'Lecturas', {
    id: 'LEC-999999', timestamp: env.ejecutar('ahoraISO'), sedeId: 'SED-001',
    activoId: '', variable: 'energia_kwh', valor: 10
  });
  const antes = env.hoja('Lecturas').length;

  env.ejecutar('recalcularDocumentos');

  const filas = env.hoja('Lecturas').map((f) => String(f[0]));
  assert.ok(!filas.includes('LEC-999998'), 'la lectura de hace un año se poda');
  assert.ok(filas.includes('LEC-999999'), 'la lectura reciente se conserva');
  assert.strictEqual(env.hoja('Lecturas').length, antes - 1);
});

test('el asistente responde con datos reales por intención', () => {
  const env = nuevo();

  const contratos = env.ejecutar('apiPreguntarAsistente', { texto: '¿qué contratos vencen este mes?' });
  assert.strictEqual(contratos.ok, true);
  assert.strictEqual(contratos.intencion, 'documentos');
  assert.ok(contratos.respuesta.includes('Vigentes'));
  assert.strictEqual(contratos.fuentes.join(','), 'Documentos,Proveedores');

  const energia = env.ejecutar('apiPreguntarAsistente', { texto: 'cómo va el consumo energético' });
  assert.strictEqual(energia.intencion, 'energia');
  assert.ok(energia.respuesta.includes('kWh'));

  const procesos = env.ejecutar('apiPreguntarAsistente', { texto: 'qué está represado' });
  assert.ok(procesos.respuesta.includes('Represados'));

  const vacio = env.ejecutar('apiPreguntarAsistente', { texto: '' });
  assert.strictEqual(vacio.ok, false);
});

test('el centro CCTV consolida cámaras, nodos, alertas y accesos', () => {
  const env = nuevo();
  const todo = env.ejecutar('apiCentroCCTV', {});

  assert.strictEqual(todo.sitios.length, 5, 'cuatro sedes + bodega de Girardota');
  assert.strictEqual(todo.resumen.camaras, 120);
  assert.strictEqual(todo.franjas.length, 24, 'histograma de 24 franjas');
  assert.ok(todo.resumen.denegados > 0, 'hay accesos denegados');
  assert.ok(todo.resumen.personasEnSitio >= 0);

  const girardota = todo.sitios.filter((s) => s.id === 'SIT-GIR')[0];
  assert.strictEqual(girardota.camaras, 50);
  assert.strictEqual(girardota.online, 48);

  const centro = env.ejecutar('apiCentroCCTV', { sedeId: 'SIT-GIR' });
  assert.strictEqual(centro.resumen.camaras, 50);
  assert.strictEqual(centro.resumen.degradadas, 1);
  assert.strictEqual(centro.resumen.offline, 1);
  assert.ok(centro.resumen.uptime > 99, 'uptime del parque de cámaras');
  assert.strictEqual(centro.muro.length, 6, 'muro de seis canales');
  assert.ok(centro.muro.every((c) => c.estado !== 'offline'), 'el muro prioriza canales con señal');
  assert.ok(centro.camaras.some((c) => c.codigo === 'ACC-MUELLE-03'), 'cámara del modelo original');
  assert.ok(centro.nodos.some((n) => n.nombre === 'Servidor DSS Pro' && n.estado === 'ok'));
  assert.ok(centro.nodos.some((n) => n.nombre === 'Radar perimetral' && n.estado === 'alerta'));
  assert.ok(centro.alertas.some((a) => a.camara === 'ACC-MUELLE-03' && a.tipo === 'acceso_denegado'));
  assert.ok(centro.accesos.some((a) => a.identificacion === 'JKL-236'), 'accesos vehiculares del turno');

  const pereira = env.ejecutar('apiCentroCCTV', { sedeId: 'SED-001' });
  assert.ok(pereira.camaras.every((c) => c.sedeId === 'SED-001'));
  assert.ok(pereira.accesos.every((a) => a.sedeId === 'SED-001'));
  assert.strictEqual(pereira.camaras.length, 16);
});

test('las alertas CCTV se revisan y resuelven con auditoría', () => {
  const env = nuevo();
  const centro = env.ejecutar('apiCentroCCTV', { sedeId: 'SIT-GIR' });
  const pendiente = centro.alertas.filter((a) => a.estado === 'nueva')[0];
  assert.ok(pendiente, 'hay alertas nuevas');

  const revisada = env.ejecutar('apiRevisarEventoCCTV', { id: pendiente.id, usuarioId: 'USR-002' });
  assert.strictEqual(revisada.ok, true);
  assert.strictEqual(revisada.estado, 'en_revision');

  const resuelta = env.ejecutar('apiResolverEventoCCTV', { id: pendiente.id, usuarioId: 'USR-002' });
  assert.strictEqual(resuelta.ok, true);
  assert.strictEqual(resuelta.estado, 'resuelta');

  const repetida = env.ejecutar('apiResolverEventoCCTV', { id: pendiente.id });
  assert.strictEqual(repetida.ok, false, 'un evento resuelto no se vuelve a resolver');

  const inexistente = env.ejecutar('apiRevisarEventoCCTV', { id: 'CEV-9999' });
  assert.strictEqual(inexistente.ok, false);

  const despues = env.ejecutar('apiCentroCCTV', { sedeId: 'SIT-GIR' });
  assert.strictEqual(despues.resumen.alertasAbiertas, centro.resumen.alertasAbiertas - 1);
  assert.ok(despues.logTurno.length >= 2, 'la bitácora registra las acciones');
  assert.ok(despues.logTurno.some((l) => l.accion === 'cctv_evento_resuelto'));
});
