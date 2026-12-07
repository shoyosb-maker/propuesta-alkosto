/**
 * Puntos de entrada HTTP del Web App.
 * - GET sin parámetros  -> interfaz del HMI (HtmlService).
 * - GET ?recurso=api    -> API de solo lectura en JSON.
 * - GET ?recurso=ping   -> verificación de salud.
 * - POST               -> ingesta de telemetría con token de dispositivo.
 */

function doGet(e) {
  var parametros = (e && e.parameter) || {};
  var recurso = texto(parametros.recurso);

  if (recurso === 'ping') {
    return respuestaJSON(ok({
      app: APP.nombre,
      version: APP.version,
      hora: ahoraISO(),
      ingestaHabilitada: !!obtenerTokenIngesta()
    }));
  }
  if (recurso === 'api') {
    return respuestaJSON(apiPublica_(parametros));
  }
  return renderizarUI_();
}

function doPost(e) {
  try {
    var cuerpo = {};
    if (e && e.postData && e.postData.contents) {
      cuerpo = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      cuerpo = e.parameter;
    }

    var token = texto(cuerpo.token) || texto(((e && e.parameter) || {}).token);
    if (!tokenValido_(token)) {
      return respuestaJSON(fallo('Token de ingesta inválido o ausente'));
    }

    var lecturas = cuerpo.lecturas || [cuerpo];
    if (!lecturas.length) return respuestaJSON(fallo('No se recibieron lecturas'));
    if (lecturas.length > 500) return respuestaJSON(fallo('Máximo 500 lecturas por solicitud'));

    var sedes = {};
    leerTabla(HOJAS.sedes).filas.forEach(function (s) { sedes[s.id] = s; });

    var filas = [];
    var hoy = hoyISO();
    for (var i = 0; i < lecturas.length; i++) {
      var item = lecturas[i] || {};
      var sedeId = texto(item.sedeId);
      if (!sedes[sedeId]) return respuestaJSON(fallo('Sede no válida: ' + sedeId));
      if (item.valor === undefined || isNaN(Number(item.valor))) {
        return respuestaJSON(fallo('Valor no numérico en la lectura ' + (i + 1)));
      }
      var timestamp = texto(item.timestamp);
      if (!timestamp || !partesFecha(timestamp)) timestamp = ahoraISO();
      filas.push({
        id: '',
        timestamp: timestamp,
        sedeId: sedeId,
        activoId: texto(item.activoId),
        variable: texto(item.variable) || 'energia_kwh',
        valor: Number(item.valor)
      });
    }

    return conBloqueo(function () {
      var base = leerTabla(HOJAS.lecturas).filas.length;
      filas.forEach(function (f, indice) {
        f.id = 'LEC-' + ('000000' + (base + indice + 1)).slice(-6);
      });
      agregarFilas(HOJAS.lecturas, filas);
      establecerConfig({ ultima_sincronizacion: ahoraISO() });
      registrarEvento_('dispositivo', 'ingesta_telemetria', 'lectura', sedes[filas[0].sedeId].id,
        filas.length + ' lecturas recibidas');
      return respuestaJSON(ok({ insertadas: filas.length, fecha: hoy }));
    });
  } catch (error) {
    return respuestaJSON(fallo('Ingesta rechazada: ' + error.message));
  }
}

function apiPublica_(parametros) {
  var datos = texto(parametros.datos) || 'resumen';
  var sedeId = texto(parametros.sedeId);
  try {
    if (datos === 'resumen') return apiDashboard({ sedeId: sedeId });
    if (datos === 'documentos') return apiListarDocumentos({ sedeId: sedeId });
    if (datos === 'procesos') return apiListarProcesos({ sedeId: sedeId });
    if (datos === 'activos') return apiListarActivos({ sedeId: sedeId });
    if (datos === 'alarmas') return apiListarAlarmas({ sedeId: sedeId });
    if (datos === 'serie') return apiSerieEnergia({ sedeId: sedeId, horas: numero(parametros.horas, 24) });
    return fallo('Recurso no reconocido: ' + datos);
  } catch (error) {
    return fallo(error.message);
  }
}

function tokenValido_(token) {
  var esperado = obtenerTokenIngesta();
  if (!esperado) return false;
  return texto(token) === esperado;
}
