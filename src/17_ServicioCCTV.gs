/**
 * Centro de monitoreo CCTV: cámaras, salud de nodos, eventos y accesos.
 *
 * Los datos viven en las hojas CCTV Cámaras, CCTV Nodos, CCTV Eventos y
 * CCTV Accesos. En producción esta capa se alimentaria del DSS Pro por
 * WebSocket/API; aquí se sirve desde la hoja de cálculo con la misma forma.
 */

function sitiosCCTV_() {
  var sitios = leerTabla(HOJAS.sedes).filas.map(function (s) {
    return {
      id: s.id,
      nombre: s.nombre,
      ciudad: s.ciudad,
      detalle: 'Sede operativa',
      enHmi: true
    };
  });
  sitios.push({
    id: SITIO_CCTV_BODEGA,
    nombre: 'Bodega Fundaserinco',
    ciudad: 'Girardota',
    detalle: 'Centro de monitoreo',
    enHmi: false
  });
  return sitios;
}

function turnoActual_() {
  var hora = Number(Utilities.formatDate(new Date(), APP.zonaHoraria, 'H'));
  return hora < 6 || hora >= 18 ? 'noche' : 'dia';
}

function tipoEventoCCTV_(tipo) {
  var encontrado = TIPOS_EVENTO_CCTV.filter(function (t) { return t.id === texto(tipo); })[0];
  return encontrado || { id: texto(tipo), nombre: texto(tipo), severidad: 'media' };
}

function tipoNodoCCTV_(tipo) {
  var encontrado = TIPOS_NODO_CCTV.filter(function (t) { return t.id === texto(tipo); })[0];
  return encontrado ? encontrado.nombre : texto(tipo);
}

function apiCentroCCTV(args) {
  var opciones = args || {};
  var sedeId = texto(opciones.sedeId);
  if (sedeId === 'todas') sedeId = '';

  var sitios = sitiosCCTV_();
  var porSitio = {};
  sitios.forEach(function (s) { porSitio[s.id] = s; });

  var camarasTodas = leerTabla(HOJAS.cctvCamaras).filas;
  var camaraPorId = {};
  camarasTodas.forEach(function (c) { camaraPorId[c.id] = c; });

  var camaras = filtrarPorSede_(camarasTodas, sedeId);
  var nodos = filtrarPorSede_(leerTabla(HOJAS.cctvNodos).filas, sedeId);
  var eventos = filtrarPorSede_(leerTabla(HOJAS.cctvEventos).filas, sedeId);
  var accesos = filtrarPorSede_(leerTabla(HOJAS.cctvAccesos).filas, sedeId);

  var eventosTodos = leerTabla(HOJAS.cctvEventos).filas;
  sitios.forEach(function (s) {
    var suyas = camarasTodas.filter(function (c) { return c.sedeId === s.id; });
    s.camaras = suyas.length;
    s.online = suyas.filter(function (c) { return c.estado === 'online'; }).length;
    s.alertas = eventosTodos.filter(function (e) {
      return e.sedeId === s.id && e.estado !== 'resuelta';
    }).length;
  });

  /* ------------------------------ resumen ------------------------------ */

  var online = camaras.filter(function (c) { return c.estado === 'online'; }).length;
  var degradadas = camaras.filter(function (c) { return c.estado === 'degradada'; }).length;
  var offline = camaras.filter(function (c) { return c.estado === 'offline'; }).length;
  var grabando = camaras.filter(function (c) { return booleano(c.grabando); }).length;
  var uptime = camaras.length
    ? promedio_(camaras.map(function (c) { return numero(c.uptime); }))
    : 0;

  var abiertas = eventos.filter(function (e) { return e.estado !== 'resuelta'; });

  var personasEnSitio = 0;
  var vehiculosDentro = 0;
  var denegados = 0;
  accesos.forEach(function (a) {
    var ingreso = texto(a.sentido) === 'ingreso';
    var permitido = texto(a.resultado) === 'permitido';
    if (texto(a.resultado) === 'denegado') denegados++;
    if (!permitido) return;
    var delta = ingreso ? 1 : -1;
    if (texto(a.tipo) === 'vehiculo') vehiculosDentro += delta;
    else personasEnSitio += delta;
  });
  personasEnSitio = Math.max(0, personasEnSitio);
  vehiculosDentro = Math.max(0, vehiculosDentro);

  /* ------------------------------ franjas ------------------------------ */

  var horas = {};
  var ahora = new Date();
  var franjas = [];
  for (var i = 23; i >= 0; i--) {
    var momento = new Date(ahora.getTime() - i * 3600000);
    var clave = Utilities.formatDate(momento, APP.zonaHoraria, 'HH');
    horas[clave] = franjas.length;
    franjas.push({ hora: clave, accesos: 0, alertas: 0 });
  }
  accesos.forEach(function (a) {
    var clave = texto(a.timestamp).slice(11, 13);
    if (horas[clave] !== undefined) franjas[horas[clave]].accesos++;
  });
  eventos.forEach(function (e) {
    var clave = texto(e.timestamp).slice(11, 13);
    if (horas[clave] !== undefined) franjas[horas[clave]].alertas++;
  });

  /* ------------------------------ listados ----------------------------- */

  var camarasVista = camaras
    .slice()
    .sort(function (a, b) {
      var peso = { offline: 0, degradada: 1, online: 2 };
      var pa = peso[a.estado] === undefined ? 3 : peso[a.estado];
      var pb = peso[b.estado] === undefined ? 3 : peso[b.estado];
      if (pa !== pb) return pa - pb;
      return numero(a.canal) - numero(b.canal);
    })
    .map(function (c) {
      return {
        id: c.id,
        sedeId: c.sedeId,
        sede: (porSitio[c.sedeId] || {}).nombre || '',
        canal: numero(c.canal),
        codigo: texto(c.codigo),
        nombre: texto(c.nombre),
        zona: texto(c.zona),
        modelo: texto(c.modelo),
        resolucion: texto(c.resolucion),
        ip: texto(c.ip),
        estado: texto(c.estado),
        grabando: booleano(c.grabando),
        uptime: numero(c.uptime),
        bitrate: numero(c.bitrateMbps),
        ultimaSenal: texto(c.ultimaSenal)
      };
    });

  var muro = camarasVista
    .filter(function (c) { return c.estado === 'online'; })
    .slice(0, 6)
    .map(function (c) {
      return { id: c.id, codigo: c.codigo, nombre: c.nombre, zona: c.zona, sede: c.sede, estado: c.estado, grabando: c.grabando, bitrate: c.bitrate };
    });
  if (muro.length < 6) {
    camarasVista.filter(function (c) { return c.estado === 'degradada'; })
      .slice(0, 6 - muro.length)
      .forEach(function (c) {
        muro.push({ id: c.id, codigo: c.codigo, nombre: c.nombre, zona: c.zona, sede: c.sede, estado: c.estado, grabando: true, bitrate: c.bitrate });
      });
  }
  if (muro.length < 6) {
    camarasVista.filter(function (c) { return c.estado === 'offline'; })
      .slice(0, 6 - muro.length)
      .forEach(function (c) {
        muro.push({ id: c.id, codigo: c.codigo, nombre: c.nombre, zona: c.zona, sede: c.sede, estado: c.estado, grabando: false, bitrate: 0 });
      });
  }

  var nodosVista = nodos.map(function (n) {
    return {
      id: n.id,
      sedeId: n.sedeId,
      sede: (porSitio[n.sedeId] || {}).nombre || '',
      nombre: texto(n.nombre),
      tipo: texto(n.tipo),
      tipoNombre: tipoNodoCCTV_(n.tipo),
      estado: texto(n.estado),
      detalle: texto(n.detalle),
      metrica: texto(n.metrica),
      valor: numero(n.valor),
      actualizadoEn: texto(n.actualizadoEn)
    };
  }).sort(function (a, b) {
    var peso = { critico: 0, alerta: 1, ok: 2 };
    var pa = peso[a.estado] === undefined ? 3 : peso[a.estado];
    var pb = peso[b.estado] === undefined ? 3 : peso[b.estado];
    return pa - pb || a.nombre.localeCompare(b.nombre);
  });

  var ordenSeveridad = { critica: 0, alta: 1, media: 2, baja: 3 };

  var alertasVista = eventos.map(function (e) {
    var camara = camaraPorId[e.camaraId] || {};
    var tipo = tipoEventoCCTV_(e.tipo);
    return {
      id: e.id,
      timestamp: texto(e.timestamp),
      sedeId: e.sedeId,
      sede: (porSitio[e.sedeId] || {}).nombre || '',
      camaraId: texto(e.camaraId),
      camara: texto(camara.codigo),
      camaraNombre: texto(camara.nombre),
      zona: texto(camara.zona),
      tipo: tipo.id,
      tipoNombre: tipo.nombre,
      severidad: texto(e.severidad) || tipo.severidad,
      mensaje: texto(e.mensaje),
      estado: texto(e.estado),
      reconocidaEn: texto(e.reconocidaEn),
      reconocidaPor: texto(e.reconocidaPor),
      resueltaEn: texto(e.resueltaEn),
      resueltaPor: texto(e.resueltaPor)
    };
  }).sort(function (a, b) {
    var abiertaA = a.estado !== 'resuelta';
    var abiertaB = b.estado !== 'resuelta';
    if (abiertaA !== abiertaB) return abiertaA ? -1 : 1;
    var pa = ordenSeveridad[a.severidad] === undefined ? 9 : ordenSeveridad[a.severidad];
    var pb = ordenSeveridad[b.severidad] === undefined ? 9 : ordenSeveridad[b.severidad];
    if (pa !== pb) return pa - pb;
    return b.timestamp.localeCompare(a.timestamp);
  });

  var accesosVista = accesos
    .slice()
    .sort(function (a, b) { return texto(b.timestamp).localeCompare(texto(a.timestamp)); })
    .slice(0, 80)
    .map(function (a) {
      return {
        id: a.id,
        timestamp: texto(a.timestamp),
        sedeId: a.sedeId,
        sede: (porSitio[a.sedeId] || {}).nombre || '',
        punto: texto(a.punto),
        tipo: texto(a.tipo),
        identificacion: texto(a.identificacion),
        nombre: texto(a.nombre),
        empresa: texto(a.empresa),
        sentido: texto(a.sentido),
        resultado: texto(a.resultado),
        detalle: texto(a.detalle)
      };
    });

  var logTurno = leerTabla(HOJAS.eventos).filas
    .filter(function (e) { return texto(e.entidad) === 'cctv'; })
    .sort(function (a, b) { return texto(b.timestamp).localeCompare(texto(a.timestamp)); })
    .slice(0, 12)
    .map(function (e) {
      return {
        id: e.id,
        timestamp: texto(e.timestamp),
        accion: texto(e.accion),
        detalle: texto(e.detalle),
        usuario: texto(e.usuarioId)
      };
    });

  return ok({
    sitios: sitios,
    sedeId: sedeId,
    resumen: {
      camaras: camaras.length,
      online: online,
      degradadas: degradadas,
      offline: offline,
      grabando: grabando,
      uptime: redondear(uptime, 2),
      alertasAbiertas: abiertas.length,
      criticas: abiertas.filter(function (e) { return e.severidad === 'critica'; }).length,
      nuevas: abiertas.filter(function (e) { return e.estado === 'nueva'; }).length,
      enRevision: abiertas.filter(function (e) { return e.estado === 'en_revision'; }).length,
      personasEnSitio: personasEnSitio,
      vehiculosDentro: vehiculosDentro,
      accesosTurno: accesos.length,
      denegados: denegados,
      eventos24h: franjas.reduce(function (n, f) { return n + f.accesos; }, 0)
    },
    camaras: camarasVista,
    muro: muro,
    nodos: nodosVista,
    alertas: alertasVista,
    accesos: accesosVista,
    franjas: franjas,
    logTurno: logTurno,
    turno: turnoActual_(),
    actualizado: ahoraISO()
  });
}

function apiRevisarEventoCCTV(args) {
  var datos = args || {};
  var evento = buscarPorId(HOJAS.cctvEventos, datos.id);
  if (!evento) return fallo('El evento CCTV no existe');
  if (evento.estado === 'resuelta') return fallo('El evento ya está resuelto');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  return conBloqueo(function () {
    actualizarFila(HOJAS.cctvEventos, evento.id, {
      estado: 'en_revision',
      reconocidaEn: texto(evento.reconocidaEn) || ahoraISO(),
      reconocidaPor: texto(evento.reconocidaPor) || usuarioId
    });
    registrarEvento_(usuarioId, 'cctv_evento_revisado', 'cctv', evento.id, evento.mensaje);
    return ok({ id: evento.id, estado: 'en_revision' });
  });
}

function apiResolverEventoCCTV(args) {
  var datos = args || {};
  var evento = buscarPorId(HOJAS.cctvEventos, datos.id);
  if (!evento) return fallo('El evento CCTV no existe');
  if (evento.estado === 'resuelta') return fallo('El evento ya está resuelto');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  return conBloqueo(function () {
    var cambios = { estado: 'resuelta', resueltaEn: ahoraISO(), resueltaPor: usuarioId };
    if (!texto(evento.reconocidaEn)) {
      cambios.reconocidaEn = ahoraISO();
      cambios.reconocidaPor = usuarioId;
    }
    actualizarFila(HOJAS.cctvEventos, evento.id, cambios);
    registrarEvento_(usuarioId, 'cctv_evento_resuelto', 'cctv', evento.id, evento.mensaje);
    return ok({ id: evento.id, estado: 'resuelta' });
  });
}
