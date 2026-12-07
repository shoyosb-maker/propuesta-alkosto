/**
 * Smart AI & Processes: cola de aprobaciones, SLA y efectos sobre el negocio.
 */

function apiListarProcesos(args) {
  var opciones = args || {};
  var ahora = ahoraISO();
  var procesos = filtrarPorSede_(leerTabla(HOJAS.procesos).filas, texto(opciones.sedeId));
  var mapas = mapas_();

  var items = procesos.map(function (p) {
    var sla = slaRestante(p.creadoEn, p.slaHoras, ahora);
    return {
      id: p.id,
      tipo: p.tipo,
      tipoNombre: nombreTipoProceso_(p.tipo),
      titulo: p.titulo,
      descripcion: p.descripcion,
      estado: p.estado,
      prioridad: p.prioridad,
      asignadoA: p.asignadoA,
      asignado: (mapas.usuarios[p.asignadoA] || {}).nombre || 'Sin asignar',
      sedeId: p.sedeId,
      sede: (mapas.sedes[p.sedeId] || {}).nombre || '',
      creadoEn: p.creadoEn,
      actualizadoEn: p.actualizadoEn,
      slaHoras: numero(p.slaHoras, 72),
      horasRestantes: sla.horasRestantes,
      slaVencido: sla.vencido,
      comentario: p.comentario || '',
      referencia: referenciaProceso_(p, mapas)
    };
  }).filter(function (p) {
    if (opciones.estado === 'abiertos') return p.estado === 'pendiente' || p.estado === 'en_curso' || p.estado === 'represado';
    if (opciones.estado) return p.estado === opciones.estado;
    return true;
  }).sort(function (a, b) {
    var orden = { critica: 0, alta: 1, media: 2, baja: 3 };
    var pa = orden[a.prioridad] === undefined ? 9 : orden[a.prioridad];
    var pb = orden[b.prioridad] === undefined ? 9 : orden[b.prioridad];
    if (pa !== pb) return pa - pb;
    return texto(a.creadoEn).localeCompare(texto(b.creadoEn));
  });

  return ok({
    items: items,
    resumen: resumenProcesos_(procesos, ahora)
  });
}

function apiDecidirProceso(args) {
  var datos = args || {};
  var proceso = buscarPorId(HOJAS.procesos, datos.id);
  if (!proceso) return fallo('El proceso no existe');
  if (['pendiente', 'en_curso', 'represado'].indexOf(proceso.estado) === -1) {
    return fallo('Este proceso ya fue cerrado');
  }
  var decision = texto(datos.decision);
  if (decision !== 'aprobar' && decision !== 'rechazar') return fallo('Decisión no válida');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  var comentario = texto(datos.comentario);

  return conBloqueo(function () {
    var nuevoEstado = decision === 'aprobar' ? 'aprobado' : 'rechazado';
    actualizarFila(HOJAS.procesos, proceso.id, {
      estado: nuevoEstado,
      comentario: comentario,
      actualizadoEn: ahoraISO(),
      cerradoEn: ahoraISO()
    });
    var efecto = aplicarEfectoProceso_(proceso, decision, usuarioId);
    registrarEvento_(usuarioId, 'proceso_' + nuevoEstado, 'proceso', proceso.id,
      proceso.titulo + (comentario ? ' · ' + comentario : '') + ' · ' + efecto);

    var actualizado = buscarPorId(HOJAS.procesos, proceso.id);
    return ok({ proceso: actualizado, efecto: efecto });
  });
}

function aplicarEfectoProceso_(proceso, decision, usuarioId) {
  if (proceso.tipo === 'aprobacion_documento') {
    var documento = buscarPorId(HOJAS.documentos, proceso.referenciaId);
    if (!documento) return 'Documento no encontrado';
    if (decision === 'aprobar') {
      actualizarFila(HOJAS.documentos, documento.id, { estado: '', actualizadoEn: ahoraISO() });
      return 'Documento aprobado y habilitado';
    }
    actualizarFila(HOJAS.documentos, documento.id, { estado: 'archivado', actualizadoEn: ahoraISO() });
    return 'Documento archivado';
  }

  if (proceso.tipo === 'validacion_proveedor') {
    var proveedor = buscarPorId(HOJAS.proveedores, proceso.referenciaId);
    if (!proveedor) return 'Proveedor no encontrado';
    actualizarFila(HOJAS.proveedores, proveedor.id, {
      estado: decision === 'aprobar' ? 'activo' : 'bloqueado'
    });
    return 'Proveedor ' + (decision === 'aprobar' ? 'habilitado' : 'bloqueado');
  }

  if (proceso.tipo === 'orden_mantenimiento') {
    var activo = buscarPorId(HOJAS.activos, proceso.referenciaId);
    if (!activo) return 'Activo no encontrado';
    var hoy = hoyISO();
    if (decision === 'aprobar') {
      actualizarFila(HOJAS.activos, activo.id, {
        estado: 'operativo',
        disponibilidad: Math.max(numero(activo.disponibilidad, 0), 95),
        ultimoMantenimiento: hoy,
        proximoMantenimiento: sumarDias(hoy, 180)
      });
      return 'Mantenimiento registrado y activo operativo';
    }
    actualizarFila(HOJAS.activos, activo.id, { estado: 'alerta' });
    return 'Orden rechazada, activo marcado en alerta';
  }

  return 'Proceso cerrado sin efectos adicionales';
}

function crearProceso_(datos) {
  var proceso = {
    id: siguienteId(HOJAS.procesos, PREFIJOS.proceso),
    tipo: datos.tipo,
    referenciaId: datos.referenciaId,
    sedeId: datos.sedeId,
    titulo: datos.titulo,
    descripcion: datos.descripcion || '',
    estado: 'pendiente',
    prioridad: datos.prioridad || 'media',
    asignadoA: datos.asignadoA || 'USR-004',
    creadoEn: ahoraISO(),
    actualizadoEn: ahoraISO(),
    slaHoras: numero(datos.slaHoras, 72),
    cerradoEn: '',
    comentario: ''
  };
  agregarFila(HOJAS.procesos, proceso);
  registrarEvento_(datos.usuarioId || 'USR-004', 'proceso_creado', 'proceso', proceso.id, proceso.titulo);
  return proceso.id;
}

function referenciaProceso_(proceso, mapas) {
  if (proceso.tipo === 'aprobacion_documento') {
    var documento = mapas.documentos[proceso.referenciaId];
    return {
      tipo: 'documento',
      id: proceso.referenciaId,
      nombre: documento ? documento.nombre : proceso.referenciaId,
      detalle: documento ? documento.fechaVencimiento : ''
    };
  }
  if (proceso.tipo === 'orden_mantenimiento') {
    var activo = mapas.activos[proceso.referenciaId];
    return {
      tipo: 'activo',
      id: proceso.referenciaId,
      nombre: activo ? activo.nombre : proceso.referenciaId,
      detalle: activo ? activo.estado : ''
    };
  }
  var proveedor = mapas.proveedores[proceso.referenciaId];
  return {
    tipo: 'proveedor',
    id: proceso.referenciaId,
    nombre: proveedor ? proveedor.nombre : proceso.referenciaId,
    detalle: proveedor ? proveedor.estado : ''
  };
}

function nombreTipoProceso_(tipo) {
  var mapa = {
    aprobacion_documento: 'Aprobación documental',
    validacion_proveedor: 'Validación de proveedor',
    orden_mantenimiento: 'Orden de mantenimiento'
  };
  return mapa[texto(tipo)] || texto(tipo);
}
