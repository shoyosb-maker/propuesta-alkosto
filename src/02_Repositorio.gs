/**
 * Capa de persistencia sobre Google Sheets.
 * Todas las fechas se guardan como texto ISO (YYYY-MM-DD o YYYY-MM-DDTHH:mm:ss)
 * para evitar ambigüedades de zona horaria entre el navegador y el servidor.
 */

var _cacheLibro = null;
var _cacheHojas = {};

function libro() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Proyecto sin instalar. Ejecuta la función setup() desde el editor de Apps Script.');
  if (!_cacheLibro || _cacheLibro.getId() !== id) {
    _cacheLibro = SpreadsheetApp.openById(id);
    _cacheHojas = {};
  }
  return _cacheLibro;
}

function hoja(nombre) {
  var clave = texto(nombre);
  if (!_cacheHojas[clave]) {
    var h = libro().getSheetByName(clave);
    if (!h) throw new Error('Falta la hoja "' + clave + '". Ejecuta setup() de nuevo.');
    _cacheHojas[clave] = h;
  }
  return _cacheHojas[clave];
}

function leerTabla(nombre) {
  var valores = hoja(nombre).getDataRange().getValues();
  if (!valores.length) return { cabeceras: [], filas: [] };
  var cabeceras = valores[0].map(function (c) { return texto(c); });
  var filas = [];
  for (var i = 1; i < valores.length; i++) {
    var fila = valores[i];
    if (!texto(fila[0])) continue;
    var obj = {};
    for (var j = 0; j < cabeceras.length; j++) obj[cabeceras[j]] = fila[j];
    filas.push(obj);
  }
  return { cabeceras: cabeceras, filas: filas };
}

function agregarFilas(nombre, objetos) {
  var lista = objetos || [];
  if (!lista.length) return 0;
  var cabeceras = leerTabla(nombre).cabeceras;
  if (!cabeceras.length) cabeceras = CABECERAS[nombre];
  var valores = lista.map(function (obj) {
    return cabeceras.map(function (c) {
      var v = obj[c];
      return v === null || v === undefined ? '' : v;
    });
  });
  var h = hoja(nombre);
  h.getRange(h.getLastRow() + 1, 1, valores.length, cabeceras.length).setValues(valores);
  return valores.length;
}

function agregarFila(nombre, objeto) {
  agregarFilas(nombre, [objeto]);
  return objeto;
}

function buscarPorId(nombre, id) {
  var filas = leerTabla(nombre).filas;
  for (var i = 0; i < filas.length; i++) {
    if (texto(filas[i].id) === texto(id)) return filas[i];
  }
  return null;
}

function actualizarFila(nombre, id, cambios) {
  var tabla = leerTabla(nombre);
  var indice = -1;
  for (var i = 0; i < tabla.filas.length; i++) {
    if (texto(tabla.filas[i].id) === texto(id)) { indice = i; break; }
  }
  if (indice === -1) throw new Error('No se encontró el registro ' + id + ' en ' + nombre);

  var actual = tabla.filas[indice];
  Object.keys(cambios || {}).forEach(function (k) {
    actual[k] = cambios[k];
  });
  var fila = tabla.cabeceras.map(function (c) {
    var v = actual[c];
    return v === null || v === undefined ? '' : v;
  });
  hoja(nombre).getRange(indice + 2, 1, 1, tabla.cabeceras.length).setValues([fila]);
  return actual;
}

function siguienteId(nombre, prefijo) {
  var filas = leerTabla(nombre).filas;
  var mayor = 0;
  var patron = new RegExp('^' + prefijo + '-(\\d+)$');
  filas.forEach(function (f) {
    var m = patron.exec(texto(f.id));
    if (m) mayor = Math.max(mayor, Number(m[1]));
  });
  var n = String(mayor + 1);
  while (n.length < 4) n = '0' + n;
  return prefijo + '-' + n;
}

function obtenerConfig() {
  var config = {};
  Object.keys(CONFIG_DEFECTO).forEach(function (k) { config[k] = CONFIG_DEFECTO[k]; });
  leerTabla(HOJAS.config).filas.forEach(function (f) {
    if (texto(f.clave)) config[texto(f.clave)] = f.valor;
  });
  return config;
}

function establecerConfig(cambios) {
  var tabla = leerTabla(HOJAS.config);
  var filas = tabla.filas;
  var mapa = {};
  filas.forEach(function (f, i) { mapa[texto(f.clave)] = i; });
  var pendientes = [];
  Object.keys(cambios || {}).forEach(function (clave) {
    var valor = cambios[clave];
    if (mapa[clave] !== undefined) {
      hoja(HOJAS.config).getRange(mapa[clave] + 2, 2).setValue(valor === null || valor === undefined ? '' : valor);
    } else {
      pendientes.push({ clave: clave, valor: valor });
    }
  });
  if (pendientes.length) agregarFilas(HOJAS.config, pendientes);
  return obtenerConfig();
}
