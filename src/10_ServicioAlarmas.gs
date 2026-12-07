/**
 * Alarmas operativas: listado, reconocimiento, resolución y deduplicación.
 */

function apiListarAlarmas(args) {
  var opciones = args || {};
  var alarmas = filtrarPorSede_(leerTabla(HOJAS.alarmas).filas, texto(opciones.sedeId));
  var mapas = mapas_();

  var items = alarmas.filter(function (a) {
    if (opciones.estado && a.estado !== opciones.estado) return false;
    if (opciones.severidad && a.severidad !== opciones.severidad) return false;
    if (opciones.categoria && a.categoria !== opciones.categoria) return false;
    return true;
  }).sort(function (a, b) {
    var orden = { critica: 0, alta: 1, media: 2, baja: 3 };
    var pa = orden[a.severidad] === undefined ? 9 : orden[a.severidad];
    var pb = orden[b.severidad] === undefined ? 9 : orden[b.severidad];
    if (pa !== pb) return pa - pb;
    return texto(b.creadoEn).localeCompare(texto(a.creadoEn));
  }).map(function (a) {
    return {
      id: a.id,
      sedeId: a.sedeId,
      sede: (mapas.sedes[a.sedeId] || {}).nombre || '',
      activoId: a.activoId,
      activo: (mapas.activos[a.activoId] || {}).nombre || '',
      categoria: a.categoria,
      categoriaNombre: nombreCategoria_(a.categoria),
      severidad: a.severidad,
      mensaje: a.mensaje,
      estado: a.estado,
      creadoEn: a.creadoEn,
      reconocidaEn: a.reconocidaEn,
      reconocidaPor: a.reconocidaPor,
      resueltaEn: a.resueltaEn,
      resueltaPor: a.resueltaPor
    };
  });

  var resumen = { total: items.length, activas: 0, reconocidas: 0, resueltas: 0, criticas: 0, porCategoria: {} };
  items.forEach(function (a) {
    if (a.estado === 'activa') resumen.activas++;
    if (a.estado === 'reconocida') resumen.reconocidas++;
    if (a.estado === 'resuelta') resumen.resueltas++;
    if (a.severidad === 'critica' && a.estado !== 'resuelta') resumen.criticas++;
    resumen.porCategoria[a.categoria] = (resumen.porCategoria[a.categoria] || 0) + 1;
  });

  return ok({ items: items, resumen: resumen });
}

function apiReconocerAlarma(args) {
  var datos = args || {};
  var alarma = buscarPorId(HOJAS.alarmas, datos.id);
  if (!alarma) return fallo('La alarma no existe');
  if (alarma.estado !== 'activa') return fallo('Solo se pueden reconocer alarmas activas');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  return conBloqueo(function () {
    actualizarFila(HOJAS.alarmas, alarma.id, {
      estado: 'reconocida',
      reconocidaEn: ahoraISO(),
      reconocidaPor: usuarioId
    });
    registrarEvento_(usuarioId, 'alarma_reconocida', 'alarma', alarma.id, alarma.mensaje);
    return ok({ id: alarma.id, estado: 'reconocida' });
  });
}

function apiResolverAlarma(args) {
  var datos = args || {};
  var alarma = buscarPorId(HOJAS.alarmas, datos.id);
  if (!alarma) return fallo('La alarma no existe');
  if (alarma.estado === 'resuelta') return fallo('La alarma ya está resuelta');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  return conBloqueo(function () {
    var cambios = { estado: 'resuelta', resueltaEn: ahoraISO(), resueltaPor: usuarioId };
    if (!alarma.reconocidaEn) {
      cambios.reconocidaEn = ahoraISO();
      cambios.reconocidaPor = usuarioId;
    }
    actualizarFila(HOJAS.alarmas, alarma.id, cambios);
    registrarEvento_(usuarioId, 'alarma_resuelta', 'alarma', alarma.id, alarma.mensaje);
    return ok({ id: alarma.id, estado: 'resuelta' });
  });
}

/**
 * Crea una alarma evitando duplicados: si ya hay una activa o reconocida
 * para la misma combinación categoría + sede + activo, no crea otra.
 */
function crearAlarma_(datos) {
  var existentes = leerTabla(HOJAS.alarmas).filas.filter(function (a) {
    return a.estado !== 'resuelta' &&
      a.categoria === datos.categoria &&
      a.sedeId === datos.sedeId &&
      texto(a.activoId) === texto(datos.activoId || '');
  });
  if (existentes.length) return existentes[0].id;

  var alarma = {
    id: siguienteId(HOJAS.alarmas, PREFIJOS.alarma),
    sedeId: datos.sedeId,
    activoId: datos.activoId || '',
    categoria: datos.categoria,
    severidad: datos.severidad || 'media',
    mensaje: datos.mensaje,
    estado: 'activa',
    creadoEn: ahoraISO(),
    reconocidaEn: '',
    reconocidaPor: '',
    resueltaEn: '',
    resueltaPor: ''
  };
  agregarFila(HOJAS.alarmas, alarma);
  return alarma.id;
}

function nombreCategoria_(categoria) {
  var encontrada = CATEGORIAS_ALARMA.filter(function (c) { return c.id === categoria; })[0];
  return encontrada ? encontrada.nombre : texto(categoria);
}
