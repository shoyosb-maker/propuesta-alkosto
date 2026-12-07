/**
 * Instalador idempotente: crea la hoja de cálculo, las pestañas, los datos
 * semilla, las carpetas de Drive y los disparadores de simulación.
 *
 * Uso: abrir el editor de Apps Script y ejecutar setup() una sola vez.
 */

function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  var ss = null;

  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('HMI FUNDASERINCO · Base de datos');
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }

  _cacheLibro = ss;
  _cacheHojas = {};

  crearHojas_(ss);
  var filasSembradas = sembrarDatos_();
  filasSembradas += sembrarCCTV_();
  var carpetas = asegurarCarpetas_();
  asegurarConfig_();

  if (!props.getProperty('INGEST_TOKEN')) {
    props.setProperty('INGEST_TOKEN', uuid());
  }

  var triggers = {};
  try {
    triggers = configurarTriggers_();
  } catch (e) {
    triggers = { error: 'No se pudieron crear los disparadores: ' + e.message };
  }
  establecerConfig({ ultima_sincronizacion: ahoraISO() });

  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    ingestaToken: props.getProperty('INGEST_TOKEN'),
    filasSembradas: filasSembradas,
    carpetas: carpetas,
    triggers: triggers
  };
}

function crearHojas_(ss) {
  Object.keys(HOJAS).forEach(function (clave) {
    var nombre = HOJAS[clave];
    var hojaActual = ss.getSheetByName(nombre);
    if (!hojaActual) hojaActual = ss.insertSheet(nombre);
    var cabeceras = CABECERAS[nombre];
    hojaActual.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
    try {
      hojaActual.getRange(1, 1, 1, cabeceras.length)
        .setFontWeight('bold')
        .setBackground('#0f172a')
        .setFontColor('#e8eefc');
      hojaActual.setFrozenRows(1);
    } catch (e) { /* formato opcional */ }
  });
  var sobrante = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (sobrante && ss.getSheets().length > Object.keys(HOJAS).length) {
    try { ss.deleteSheet(sobrante); } catch (e) { /* opcional */ }
  }
}

function sembrarDatos_() {
  if (leerTabla(HOJAS.sedes).filas.length > 0) return 0;
  var datos = datosSemilla();
  var total = 0;
  total += agregarFilas(HOJAS.sedes, datos.sedes);
  total += agregarFilas(HOJAS.usuarios, datos.usuarios);
  total += agregarFilas(HOJAS.proveedores, datos.proveedores);
  total += agregarFilas(HOJAS.activos, datos.activos);
  total += agregarFilas(HOJAS.documentos, datos.documentos);
  total += agregarFilas(HOJAS.procesos, datos.procesos);
  total += agregarFilas(HOJAS.alarmas, datos.alarmas);
  total += agregarFilas(HOJAS.lecturas, datos.lecturas);
  agregarFilas(HOJAS.eventos, [{
    id: 'EVT-0001', timestamp: ahoraISO(), usuarioId: 'USR-004', accion: 'instalacion',
    entidad: 'sistema', entidadId: 'setup', detalle: 'Carga inicial de datos semilla'
  }]);
  recalcularDocumentos();
  return total;
}

/**
 * Carga el inventario CCTV en instalaciones nuevas o cuando las hojas CCTV
 * están vacías (setup idempotente).
 */
function sembrarCCTV_() {
  if (leerTabla(HOJAS.cctvCamaras).filas.length > 0) return 0;
  var datos = datosCCTV();
  var total = 0;
  total += agregarFilas(HOJAS.cctvCamaras, datos.camaras);
  total += agregarFilas(HOJAS.cctvNodos, datos.nodos);
  total += agregarFilas(HOJAS.cctvEventos, datos.eventos);
  total += agregarFilas(HOJAS.cctvAccesos, datos.accesos);
  return total;
}

function asegurarConfig_() {
  var actuales = leerTabla(HOJAS.config).filas.map(function (f) { return texto(f.clave); });
  var faltantes = [];
  Object.keys(CONFIG_DEFECTO).forEach(function (clave) {
    if (actuales.indexOf(clave) === -1) faltantes.push({ clave: clave, valor: CONFIG_DEFECTO[clave] });
  });
  if (faltantes.length) agregarFilas(HOJAS.config, faltantes);
}

function asegurarCarpetas_() {
  var config = obtenerConfig();
  var raiz = null;

  if (config.carpeta_raiz) {
    try { raiz = DriveApp.getFolderById(config.carpeta_raiz); } catch (e) { raiz = null; }
  }
  if (!raiz) {
    var existentes = DriveApp.getFoldersByName('HMI FUNDASERINCO');
    raiz = existentes.hasNext() ? existentes.next() : DriveApp.createFolder('HMI FUNDASERINCO');
  }

  var documentos = obtenerOCrearCarpeta_(raiz, 'Documentos');
  var gestor = obtenerOCrearCarpeta_(raiz, 'Gestor documental');

  var sedes = leerTabla(HOJAS.sedes).filas;
  sedes.forEach(function (s) {
    obtenerOCrearCarpeta_(documentos, s.nombre);
  });

  var cambios = {
    carpeta_raiz: raiz.getId(),
    carpeta_documentos: documentos.getId(),
    carpeta_gestor: gestor.getId()
  };
  if (config.gestor_carpetaId) {
    try { DriveApp.getFolderById(config.gestor_carpetaId); } catch (e) { cambios.gestor_carpetaId = ''; }
  }
  establecerConfig(cambios);

  return { raiz: raiz.getId(), documentos: documentos.getId(), gestor: gestor.getId() };
}

function obtenerOCrearCarpeta_(padre, nombre) {
  var hijos = padre.getFoldersByName(nombre);
  return hijos.hasNext() ? hijos.next() : padre.createFolder(nombre);
}

function configurarTriggers_() {
  var funciones = ['simularTelemetria', 'recalcularDocumentos'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (funciones.indexOf(t.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(t);
  });

  ScriptApp.newTrigger('simularTelemetria').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('recalcularDocumentos').timeBased().everyDays(1).atHour(6).create();

  return { simulacion: 'cada 5 minutos', recalculo: 'diario a las 06:00' };
}

function obtenerTokenIngesta() {
  return PropertiesService.getScriptProperties().getProperty('INGEST_TOKEN') || '';
}
