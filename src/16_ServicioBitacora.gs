/**
 * Bitácora de auditoría expuesta al HMI.
 */

function apiListarBitacora(args) {
  var opciones = args || {};
  var limite = Math.min(500, Math.max(10, numero(opciones.limite, 120)));
  var mapas = mapas_();
  var entidad = texto(opciones.entidad);

  var items = leerTabla(HOJAS.eventos).filas
    .filter(function (e) { return !entidad || e.entidad === entidad; })
    .sort(function (a, b) { return texto(b.timestamp).localeCompare(texto(a.timestamp)); })
    .slice(0, limite)
    .map(function (e) {
      var usuario = mapas.usuarios[e.usuarioId];
      return {
        id: e.id,
        timestamp: e.timestamp,
        usuarioId: e.usuarioId,
        usuario: usuario ? usuario.nombre : (e.usuarioId === 'dispositivo' ? 'Dispositivo IoT' : 'Sistema'),
        accion: e.accion,
        entidad: e.entidad,
        entidadId: e.entidadId,
        detalle: e.detalle
      };
    });

  return ok({ items: items, total: items.length });
}
