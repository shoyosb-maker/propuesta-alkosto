/**
 * Smart Infrastructure 360: activos, disponibilidad y mantenimiento.
 */

function apiListarActivos(args) {
  var opciones = args || {};
  var activos = filtrarPorSede_(leerTabla(HOJAS.activos).filas, texto(opciones.sedeId));
  var mapas = mapas_();
  var hoy = hoyISO();

  var items = activos.map(function (a) {
    var proximo = diasEntre(hoy, a.proximoMantenimiento);
    return {
      id: a.id,
      nombre: a.nombre,
      tipo: a.tipo,
      tipoNombre: nombreTipoActivo_(a.tipo),
      sedeId: a.sedeId,
      sede: (mapas.sedes[a.sedeId] || {}).nombre || '',
      criticidad: a.criticidad,
      estado: a.estado,
      disponibilidad: numero(a.disponibilidad, 0),
      ultimoMantenimiento: a.ultimoMantenimiento,
      proximoMantenimiento: a.proximoMantenimiento,
      diasProximoMantenimiento: proximo,
      vencido: proximo !== null && proximo < 0
    };
  }).filter(function (a) {
    if (opciones.tipo && a.tipo !== opciones.tipo) return false;
    if (opciones.estado && a.estado !== opciones.estado) return false;
    return true;
  });

  var resumen = {
    total: items.length,
    operativos: 0, alertas: 0, criticos: 0, mantenimiento: 0,
    disponibilidadPromedio: redondear(promedio_(items.map(function (a) { return a.disponibilidad; })), 1),
    porTipo: {},
    mantenimientosVencidos: 0,
    proximos: []
  };
  items.forEach(function (a) {
    if (a.estado === 'operativo') resumen.operativos++;
    if (a.estado === 'alerta') resumen.alertas++;
    if (a.estado === 'critico') resumen.criticos++;
    if (a.estado === 'mantenimiento') resumen.mantenimiento++;
    resumen.porTipo[a.tipo] = (resumen.porTipo[a.tipo] || 0) + 1;
    if (a.vencido) resumen.mantenimientosVencidos++;
    if (a.diasProximoMantenimiento !== null && a.diasProximoMantenimiento <= 15) {
      resumen.proximos.push({
        id: a.id, nombre: a.nombre, sede: a.sede,
        dias: a.diasProximoMantenimiento, estado: a.estado
      });
    }
  });
  resumen.proximos.sort(function (a, b) { return a.dias - b.dias; });

  return ok({ items: items, resumen: resumen });
}

function apiProgramarMantenimiento(args) {
  var datos = args || {};
  var activo = buscarPorId(HOJAS.activos, datos.activoId);
  if (!activo) return fallo('El activo no existe');

  var fecha = texto(datos.fecha);
  if (!partesFecha(fecha)) return fallo('Selecciona una fecha de mantenimiento válida');
  if (diasEntre(hoyISO(), fecha) < 0) return fallo('La fecha de mantenimiento no puede ser anterior a hoy');

  var usuarioId = texto(datos.usuarioId) || 'USR-004';
  var dias = diasEntre(hoyISO(), fecha);

  return conBloqueo(function () {
    actualizarFila(HOJAS.activos, activo.id, {
      proximoMantenimiento: fecha,
      estado: activo.estado === 'critico' ? 'mantenimiento' : activo.estado
    });
    var procesoId = crearProceso_({
      tipo: 'orden_mantenimiento',
      referenciaId: activo.id,
      sedeId: activo.sedeId,
      titulo: 'Mantenimiento de ' + activo.nombre,
      descripcion: texto(datos.notas) || 'Orden generada desde el HMI',
      prioridad: dias <= 2 ? 'alta' : (dias <= 10 ? 'media' : 'baja'),
      asignadoA: usuarioId,
      slaHoras: Math.max(24, dias * 24),
      usuarioId: usuarioId
    });
    registrarEvento_(usuarioId, 'mantenimiento_programado', 'activo', activo.id,
      activo.nombre + ' · ' + fecha);
    return ok({ procesoId: procesoId, activoId: activo.id });
  });
}

function nombreTipoActivo_(tipo) {
  var encontrado = TIPOS_ACTIVO.filter(function (t) { return t.id === tipo; })[0];
  return encontrado ? encontrado.nombre : texto(tipo);
}
