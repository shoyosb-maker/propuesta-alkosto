/**
 * Utilidades transversales: fechas, bloqueos, eventos y respuestas.
 */

function ahoraISO() {
  return Utilities.formatDate(new Date(), APP.zonaHoraria, "yyyy-MM-dd'T'HH:mm:ss");
}

function hoyISO() {
  return Utilities.formatDate(new Date(), APP.zonaHoraria, 'yyyy-MM-dd');
}

function fechaAISO(fecha) {
  return Utilities.formatDate(fecha, APP.zonaHoraria, "yyyy-MM-dd'T'HH:mm:ss");
}

function partesFecha(valor) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto(valor));
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function sumarDias(fechaISO, dias) {
  var p = partesFecha(fechaISO);
  if (!p) return '';
  var d = new Date(Date.UTC(p.y, p.m - 1, p.d));
  d.setUTCDate(d.getUTCDate() + Number(dias || 0));
  return d.toISOString().slice(0, 10);
}

function diasEntre(desdeISO, hastaISO) {
  var a = partesFecha(desdeISO);
  var b = partesFecha(hastaISO);
  if (!a || !b) return null;
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);
}

function numero(valor, defecto) {
  var n = Number(String(valor === null || valor === undefined ? '' : valor).replace(',', '.'));
  return isNaN(n) ? (defecto === undefined ? 0 : defecto) : n;
}

function texto(valor) {
  return valor === null || valor === undefined ? '' : String(valor).trim();
}

function booleano(valor) {
  return texto(valor).toLowerCase() === 'true';
}

function redondear(valor, decimales) {
  var f = Math.pow(10, decimales === undefined ? 1 : decimales);
  return Math.round(numero(valor) * f) / f;
}

function uuid() {
  return Utilities.getUuid().replace(/-/g, '');
}

/**
 * Ejecuta `fn` bajo un bloqueo de escritura. Evita condiciones de carrera
 * cuando dos personas aprueban o cargan documentos al mismo tiempo.
 */
function conBloqueo(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('El sistema está procesando otra operación. Intenta de nuevo en unos segundos.');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Bitácora de auditoría. Nunca interrumpe la operación principal.
 */
function registrarEvento_(usuarioId, accion, entidad, entidadId, detalle) {
  try {
    agregarFila(HOJAS.eventos, {
      id: siguienteId(HOJAS.eventos, PREFIJOS.evento),
      timestamp: ahoraISO(),
      usuarioId: usuarioId || 'sistema',
      accion: accion,
      entidad: entidad,
      entidadId: entidadId,
      detalle: detalle || ''
    });
  } catch (e) {
    /* la auditoría no debe romper la transacción de negocio */
  }
}

function respuestaJSON(objeto) {
  return ContentService
    .createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

function ok(datos) {
  var salida = datos && typeof datos === 'object' ? datos : { datos: datos };
  salida.ok = true;
  return salida;
}

function fallo(mensaje) {
  return { ok: false, error: texto(mensaje) || 'Error inesperado' };
}
