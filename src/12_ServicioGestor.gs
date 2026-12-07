/**
 * Constructor del gestor documental propio.
 * Persiste la configuración y crea la estructura real de carpetas en Drive.
 */

function apiObtenerGestor() {
  var config = obtenerConfig();
  var raiz = null;
  var actual = null;
  try { if (config.carpeta_gestor) raiz = DriveApp.getFolderById(config.carpeta_gestor); } catch (e) { raiz = null; }
  try { if (config.gestor_carpetaId) actual = DriveApp.getFolderById(config.gestor_carpetaId); } catch (e) { actual = null; }

  return ok({
    gestor: configPublica_(config),
    estrategias: ESTRATEGIAS_GESTOR,
    modulos: MODULOS_GESTOR,
    raiz: raiz ? { id: raiz.getId(), nombre: raiz.getName(), url: raiz.getUrl() } : null,
    carpetaActual: actual ? { id: actual.getId(), nombre: actual.getName(), url: actual.getUrl() } : null,
    carpetas: actual ? listarCarpetas_(actual) : [],
    registros: {
      documentos: leerTabla(HOJAS.documentos).filas.length,
      procesos: leerTabla(HOJAS.procesos).filas.length,
      alarmas: leerTabla(HOJAS.alarmas).filas.length
    }
  });
}

function apiConstruirGestor(args) {
  var datos = args || {};
  var nombre = limpiarNombreCarpeta_(texto(datos.nombre));
  if (nombre.length < 3) return fallo('El nombre del gestor debe tener al menos 3 caracteres');

  var estrategia = texto(datos.estrategia) || 'opensource';
  if (!ESTRATEGIAS_GESTOR.some(function (e) { return e.id === estrategia; })) {
    return fallo('Estrategia técnica no válida');
  }

  var modulos = normalizarModulos(datos.modulos);
  if (!modulos.length) return fallo('Selecciona al menos un módulo');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';

  return conBloqueo(function () {
    var config = obtenerConfig();
    var raiz = carpetaGestor_(config);
    var carpeta = obtenerOCrearCarpeta_(raiz, nombre);
    var creadas = [];

    modulos.forEach(function (id) {
      var modulo = MODULOS_GESTOR.filter(function (m) { return m.id === id; })[0];
      if (!modulo) return;
      obtenerOCrearCarpeta_(carpeta, modulo.carpeta);
      creadas.push(modulo.carpeta);
    });

    establecerConfig({
      gestor_nombre: nombre,
      gestor_estrategia: estrategia,
      gestor_modulos: JSON.stringify(modulos),
      gestor_custom: 'true',
      gestor_carpetaId: carpeta.getId()
    });

    registrarEvento_(usuarioId, 'gestor_construido', 'config', carpeta.getId(),
      nombre + ' · ' + modulos.length + ' módulos · ' + estrategia);

    return ok({
      gestor: configPublica_(obtenerConfig()),
      carpeta: { id: carpeta.getId(), nombre: carpeta.getName(), url: carpeta.getUrl() },
      creadas: creadas,
      reemplazaA: 'Smart Documents'
    });
  });
}

function apiRestaurarGestor(args) {
  var usuarioId = texto((args || {}).usuarioId) || 'USR-004';
  return conBloqueo(function () {
    establecerConfig({
      gestor_nombre: CONFIG_DEFECTO.gestor_nombre,
      gestor_estrategia: CONFIG_DEFECTO.gestor_estrategia,
      gestor_modulos: CONFIG_DEFECTO.gestor_modulos,
      gestor_custom: 'false',
      gestor_carpetaId: ''
    });
    registrarEvento_(usuarioId, 'gestor_restaurado', 'config', 'gestor', 'Configuración por defecto');
    return ok({ gestor: configPublica_(obtenerConfig()) });
  });
}

function carpetaGestor_(config) {
  if (config.carpeta_gestor) {
    try { return DriveApp.getFolderById(config.carpeta_gestor); } catch (e) { /* recrear */ }
  }
  var raizConfig = config.carpeta_raiz ? (function () {
    try { return DriveApp.getFolderById(config.carpeta_raiz); } catch (e) { return null; }
  })() : null;
  var carpeta = raizConfig
    ? obtenerOCrearCarpeta_(raizConfig, 'Gestor documental')
    : DriveApp.createFolder('Gestor documental');
  establecerConfig({ carpeta_gestor: carpeta.getId() });
  return carpeta;
}

function listarCarpetas_(carpeta) {
  var salida = [];
  var hijos = carpeta.getFolders();
  while (hijos.hasNext()) {
    var h = hijos.next();
    salida.push({ id: h.getId(), nombre: h.getName() });
  }
  return salida;
}

function limpiarNombreCarpeta_(nombre) {
  return texto(nombre).replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
}
