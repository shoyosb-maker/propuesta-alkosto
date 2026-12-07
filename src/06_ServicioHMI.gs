/**
 * Servicio del panel: bootstrap de la aplicación, KPIs, semáforo y series.
 */

function apiBootstrap() {
  var config = obtenerConfig();
  var sedes = leerTabla(HOJAS.sedes).filas
    .filter(function (s) { return texto(s.activa).toLowerCase() !== 'false'; })
    .map(function (s) { return { id: s.id, nombre: s.nombre, ciudad: s.ciudad }; });
  var usuarios = leerTabla(HOJAS.usuarios).filas
    .filter(function (u) { return texto(u.activo).toLowerCase() !== 'false'; })
    .map(function (u) { return { id: u.id, nombre: u.nombre, rol: u.rol, sedeId: u.sedeId }; });

  return ok({
    config: configPublica_(config),
    sedes: sedes,
    usuarios: usuarios,
    usuarioPorDefecto: 'USR-004',
    catalogos: {
      tiposDocumento: TIPOS_DOCUMENTO,
      tiposActivo: TIPOS_ACTIVO,
      categoriasAlarma: CATEGORIAS_ALARMA,
      severidades: SEVERIDADES,
      estrategias: ESTRATEGIAS_GESTOR,
      modulos: MODULOS_GESTOR,
      estadosDocumento: ESTADOS_DOCUMENTO,
      tiposProceso: [
        { id: 'aprobacion_documento', nombre: 'Aprobación documental' },
        { id: 'validacion_proveedor', nombre: 'Validación de proveedor' },
        { id: 'orden_mantenimiento', nombre: 'Orden de mantenimiento' }
      ]
    },
    hoy: hoyISO(),
    ahora: ahoraISO(),
    ingestaHabilitada: !!obtenerTokenIngesta()
  });
}

function configPublica_(config) {
  var modulos = [];
  try { modulos = JSON.parse(config.gestor_modulos || '[]'); } catch (e) { modulos = []; }
  return {
    gestorNombre: config.gestor_nombre,
    gestorEstrategia: config.gestor_estrategia,
    gestorModulos: normalizarModulos(modulos),
    gestorCustom: booleano(config.gestor_custom),
    diasPorVencer: numero(config.dias_por_vencer, 30),
    umbralEnergia: numero(config.umbral_energia_factor, 1.35),
    ocrActivo: booleano(config.ocr_activo),
    ultimaSincronizacion: config.ultima_sincronizacion || ''
  };
}

function apiDashboard(args) {
  var sedeId = texto(args && args.sedeId);
  var config = obtenerConfig();
  var hoy = hoyISO();
  var ahora = ahoraISO();
  var dias = numero(config.dias_por_vencer, 30);

  var documentos = filtrarPorSede_(_documentosConEstado(config, hoy), sedeId);
  var proveedores = leerTabla(HOJAS.proveedores).filas;
  var procesos = filtrarPorSede_(leerTabla(HOJAS.procesos).filas, sedeId);
  var alarmas = filtrarPorSede_(leerTabla(HOJAS.alarmas).filas, sedeId);
  var activos = filtrarPorSede_(leerTabla(HOJAS.activos).filas, sedeId);
  var lecturas = filtrarPorSede_(_lecturasRecientes_(72), sedeId);

  var energiaHoy = sumaEnRango_(lecturas, hoy + 'T00:00:00', ahora);
  var energiaAyer = sumaEnRango_(lecturas, sumarDias(hoy, -1) + 'T00:00:00', hoy + 'T00:00:00');
  var desde24 = fechaAISO(new Date(Date.now() - 24 * 3600000));
  var desde48 = fechaAISO(new Date(Date.now() - 48 * 3600000));
  var energia24h = sumaEnRango_(lecturas, desde24, ahora);
  var energia24hPrevia = sumaEnRango_(lecturas, desde48, desde24);

  var semaforo = resumirDocumentos(documentos, hoy, dias);
  var expedientes = calcularExpedientes(proveedores, documentos, hoy, dias);
  var disponibilidad = promedio_(activos.map(function (a) { return a.disponibilidad; }));

  var procesosRepresados = procesos.filter(function (p) {
    if (p.estado === 'represado') return true;
    if (p.estado !== 'pendiente' && p.estado !== 'en_curso') return false;
    return slaRestante(p.creadoEn, p.slaHoras, ahora).vencido;
  });

  var alarmasActivas = alarmas.filter(function (a) { return a.estado !== 'resuelta'; });
  var mapas = mapas_();
  var alarmasVista = alarmasActivas
    .sort(function (a, b) {
      var ra = SEVERIDADES.indexOf(a.severidad);
      var rb = SEVERIDADES.indexOf(b.severidad);
      if (ra !== rb) return ra - rb;
      return texto(b.creadoEn).localeCompare(texto(a.creadoEn));
    })
    .slice(0, 8)
    .map(function (a) {
      return {
        id: a.id,
        severidad: a.severidad,
        categoria: a.categoria,
        mensaje: a.mensaje,
        estado: a.estado,
        creadoEn: a.creadoEn,
        sede: (mapas.sedes[a.sedeId] || {}).nombre || '',
        activo: (mapas.activos[a.activoId] || {}).nombre || ''
      };
    });

  var proximos = documentos
    .filter(function (d) { return d.estadoCalculado === 'por_vencer' || d.estadoCalculado === 'vencido'; })
    .sort(function (a, b) { return a.diasRestantes - b.diasRestantes; })
    .slice(0, 5)
    .map(function (d) {
      return {
        id: d.id, nombre: d.nombre, tipo: d.tipo,
        proveedor: d.proveedorNombre, sede: d.sedeNombre,
        diasRestantes: d.diasRestantes, estado: d.estadoCalculado
      };
    });

  return ok({
    generadoEn: ahora,
    sedeId: sedeId || 'todas',
    kpis: {
      energiaHoy: redondear(energiaHoy, 1),
      energiaAyer: redondear(energiaAyer, 1),
      energiaVariacion: calcularVariacion(energiaHoy, energiaAyer),
      energia24h: redondear(energia24h, 1),
      energia24hPrevia: redondear(energia24hPrevia, 1),
      variacion24h: calcularVariacion(energia24h, energia24hPrevia),
      expedienteCompleto: expedientes.porcentaje,
      documentosTotal: semaforo.total,
      procesosPendientes: procesos.filter(function (p) { return p.estado === 'pendiente' || p.estado === 'en_curso'; }).length,
      procesosRepresados: procesosRepresados.length,
      disponibilidad: redondear(disponibilidad, 1),
      alarmasActivas: alarmasActivas.length,
      alarmasCriticas: alarmasActivas.filter(function (a) { return a.severidad === 'critica'; }).length
    },
    semaforo: semaforo,
    expedientes: { total: expedientes.total, completos: expedientes.completos, porcentaje: expedientes.porcentaje },
    series: {
      energia: serieRolling24_(lecturas)
    },
    alarmas: alarmasVista,
    proximosVencimientos: proximos,
    proveedoresCriticos: expedientes.detalle
      .filter(function (p) { return !p.completo; })
      .slice(0, 4)
      .map(function (p) { return { nombre: p.nombre, faltantes: p.faltantes }; }),
    procesos: resumenProcesos_(procesos, ahora),
    estadoTecnico: estadoTecnico_(alarmasActivas, activos),
    ultimaSincronizacion: config.ultima_sincronizacion || ''
  });
}

function apiSerieEnergia(args) {
  var sedeId = texto(args && args.sedeId);
  var horas = numero(args && args.horas, 24);
  var lecturas = filtrarPorSede_(_lecturasRecientes_(horas + 72), sedeId);
  var desde = fechaAISO(new Date(Date.now() - horas * 3600000));
  var actuales = lecturas.filter(function (l) { return l.timestamp >= desde; });
  var previos = lecturas.filter(function (l) { return l.timestamp < desde; });
  var granularidad = horas > 48 ? 'dia' : 'hora';
  var puntos = agruparSerie(actuales, granularidad);

  return ok({
    sedeId: sedeId || 'todas',
    desde: desde,
    hasta: ahoraISO(),
    granularidad: granularidad,
    sedesConsideradas: sedeId ? 1 : leerTabla(HOJAS.sedes).filas.length,
    puntos: puntos,
    estadisticas: estadisticas(puntos.map(function (p) { return p.valor; })),
    lineaBase: estadisticas(previos.map(function (l) { return l.valor; })).promedio,
    umbralFactor: numero(obtenerConfig().umbral_energia_factor, 1.35)
  });
}

/* ------------------------- helpers compartidos ------------------------- */

function mapas_() {
  function mapa(nombre) {
    var m = {};
    leerTabla(nombre).filas.forEach(function (f) { m[f.id] = f; });
    return m;
  }
  return {
    sedes: mapa(HOJAS.sedes),
    activos: mapa(HOJAS.activos),
    proveedores: mapa(HOJAS.proveedores),
    usuarios: mapa(HOJAS.usuarios),
    documentos: mapa(HOJAS.documentos)
  };
}

function filtrarPorSede_(lista, sedeId) {
  if (!sedeId || sedeId === 'todas') return lista || [];
  return (lista || []).filter(function (x) { return x.sedeId === sedeId; });
}

function _documentosConEstado(config, hoy) {
  var dias = numero((config || {}).dias_por_vencer, 30);
  var mapas = mapas_();
  return leerTabla(HOJAS.documentos).filas.map(function (d) {
    var clasificacion = clasificarVencimiento(d.fechaVencimiento, hoy, dias);
    var copia = {};
    Object.keys(d).forEach(function (k) { copia[k] = d[k]; });
    copia.estadoCalculado = texto(d.estado) === 'archivado' ? 'archivado' : clasificacion.estado;
    copia.diasRestantes = clasificacion.diasRestantes;
    copia.proveedorNombre = (mapas.proveedores[d.proveedorId] || {}).nombre || 'Sin proveedor';
    copia.sedeNombre = (mapas.sedes[d.sedeId] || {}).nombre || 'Sin sede';
    copia.proveedorEstado = (mapas.proveedores[d.proveedorId] || {}).estado || '';
    return copia;
  });
}

function _lecturasRecientes_(horas) {
  var corte = fechaAISO(new Date(Date.now() - horas * 3600000));
  return leerTabla(HOJAS.lecturas).filas.filter(function (l) {
    return texto(l.timestamp) >= corte && l.variable === 'energia_kwh';
  });
}

function sumaEnRango_(lecturas, desdeISO, hastaISO) {
  return lecturas.reduce(function (total, l) {
    var t = texto(l.timestamp);
    if (t >= desdeISO && t <= hastaISO) return total + numero(l.valor);
    return total;
  }, 0);
}

function promedio_(valores) {
  var lista = (valores || []).map(function (v) { return numero(v); }).filter(function (v, i, arr) {
    return arr[i] !== null;
  });
  if (!lista.length) return 0;
  return lista.reduce(function (a, b) { return a + b; }, 0) / lista.length;
}

/**
 * Serie móvil de 24 horas contra las 24 horas anteriores, alineada por hora.
 * Funciona igual a cualquier hora del día (incluida la medianoche).
 */
function serieRolling24_(lecturas) {
  var buckets = agruparSerie(lecturas, 'hora');
  var actuales = buckets.slice(-24);
  var previos = buckets.slice(-48, -24);
  var etiquetas = actuales.map(function (b) { return b.clave.slice(11, 16); });
  var hoy = actuales.map(function (b) { return b.valor; });
  var ayer = previos.map(function (b) { return b.valor; });

  while (hoy.length < 24) { hoy.unshift(0); etiquetas.unshift('—'); }
  while (ayer.length < 24) ayer.unshift(0);
  return { etiquetas: etiquetas, hoy: hoy, ayer: ayer };
}

function resumenProcesos_(procesos, ahora) {
  var resumen = { pendiente: 0, en_curso: 0, aprobado: 0, rechazado: 0, represado: 0, vencidosSla: 0 };
  (procesos || []).forEach(function (p) {
    if (resumen[p.estado] !== undefined) resumen[p.estado]++;
    if ((p.estado === 'pendiente' || p.estado === 'en_curso') &&
        slaRestante(p.creadoEn, p.slaHoras, ahora).vencido) {
      resumen.vencidosSla++;
    }
  });
  return resumen;
}

function estadoTecnico_(alarmas, activos) {
  function evaluar(categoriaAlarma, tipoActivo) {
    var alertas = (alarmas || []).filter(function (a) { return a.categoria === categoriaAlarma; });
    if (alertas.some(function (a) { return a.severidad === 'critica'; })) return 'critico';
    var activosTipo = (activos || []).filter(function (a) { return a.tipo === tipoActivo; });
    if (activosTipo.some(function (a) { return a.estado === 'critico'; })) return 'critico';
    if (alertas.length || activosTipo.some(function (a) { return a.estado === 'alerta' || a.estado === 'mantenimiento'; })) {
      return 'alerta';
    }
    return 'operativo';
  }
  return {
    red: evaluar('red', 'red'),
    seguridad: evaluar('seguridad', 'seguridad'),
    electrica: evaluar('energia', 'electrico')
  };
}
