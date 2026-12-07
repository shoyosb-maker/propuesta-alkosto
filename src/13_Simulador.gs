/**
 * Simulación y recálculo automático.
 * - simularTelemetria(): disparador cada 5 minutos (y ejecutable a mano).
 * - recalcularDocumentos(): disparador diario, actualiza estados y alertas.
 */

function simularTelemetria() {
  return conBloqueo(function () {
    var config = obtenerConfig();
    var sedes = leerTabla(HOJAS.sedes).filas;
    var activos = leerTabla(HOJAS.activos).filas;
    var lecturas = leerTabla(HOJAS.lecturas).filas;
    var nuevas = [];
    var creadas = 0;
    var resueltas = 0;
    var hoy = hoyISO();
    var factor = numero(config.umbral_energia_factor, 1.35);

    sedes.forEach(function (sede) {
      var delSede = lecturas.filter(function (l) { return l.sedeId === sede.id; }).slice(-96);
      var lineaBase = lineaBaseEnergia_(delSede);
      var valor = siguienteLectura_(lineaBase);
      nuevas.push({
        id: 'LEC-' + ('000000' + (lecturas.length + nuevas.length + 1)).slice(-6),
        timestamp: ahoraISO(),
        sedeId: sede.id,
        activoId: '',
        variable: 'energia_kwh',
        valor: valor
      });

      var evaluacion = evaluarConsumo(valor, lineaBase, factor);
      var activoPrincipal = activos.filter(function (a) {
        return a.sedeId === sede.id && a.tipo === 'electrico';
      })[0];
      if (evaluacion.alerta) {
        var creada = crearAlarma_({
          sedeId: sede.id,
          activoId: activoPrincipal ? activoPrincipal.id : '',
          categoria: 'energia',
          severidad: evaluacion.ratio >= factor * 1.2 ? 'critica' : 'alta',
          mensaje: 'Consumo eléctrico ' + Math.round((evaluacion.ratio - 1) * 100) +
            '% por encima de la línea base en ' + sede.nombre
        });
        creadas++;
        if (activoPrincipal) {
          actualizarFila(HOJAS.activos, activoPrincipal.id, { estado: 'alerta' });
        }
      } else if (evaluacion.ratio < 1.05) {
        if (resolverAlarmas_(sede.id, 'energia')) resueltas++;
      }
    });

    agregarFilas(HOJAS.lecturas, nuevas);

    activos.forEach(function (activo) {
      var variacion = Math.random() * 3 - 1.5;
      var disponibilidad = Math.min(100, Math.max(45, numero(activo.disponibilidad, 95) + variacion));
      disponibilidad = redondear(disponibilidad, 1);
      if (disponibilidad === numero(activo.disponibilidad, 95)) return;

      var estado = activo.estado;
      if (estado !== 'mantenimiento') {
        if (disponibilidad < 75) estado = 'critico';
        else if (disponibilidad < 85) estado = 'alerta';
        else estado = 'operativo';
      }
      actualizarFila(HOJAS.activos, activo.id, { disponibilidad: disponibilidad, estado: estado });

      if (disponibilidad < 70) {
        crearAlarma_({
          sedeId: activo.sedeId,
          activoId: activo.id,
          categoria: activo.tipo === 'seguridad' ? 'seguridad' : (activo.tipo === 'red' ? 'red' : 'activos'),
          severidad: disponibilidad < 60 ? 'critica' : 'alta',
          mensaje: activo.nombre + ' con disponibilidad de ' + disponibilidad + '%'
        });
      }
    });

    establecerConfig({ ultima_sincronizacion: ahoraISO() });

    return {
      ok: true,
      lecturas: nuevas.length,
      alarmasCreadas: creadas,
      alarmasResueltas: resueltas,
      fecha: hoy
    };
  });
}

function recalcularDocumentos() {
  return conBloqueo(function () {
    var config = obtenerConfig();
    var dias = numero(config.dias_por_vencer, 30);
    var hoy = hoyISO();
    var documentos = leerTabla(HOJAS.documentos).filas;
    var actualizados = 0;
    var alarmas = 0;

    documentos.forEach(function (d) {
      if (texto(d.estado) === 'archivado') return;
      var clasificacion = clasificarVencimiento(d.fechaVencimiento, hoy, dias);
      var anterior = texto(d.estado);
      if (anterior === clasificacion.estado) return;

      actualizarFila(HOJAS.documentos, d.id, {
        estado: clasificacion.estado,
        actualizadoEn: ahoraISO()
      });
      actualizados++;

      var cruzoVencimiento = clasificacion.estado === 'vencido' &&
        (anterior === 'vigente' || anterior === 'por_vencer');
      if (cruzoVencimiento) {
        crearAlarma_({
          sedeId: d.sedeId,
          activoId: d.id,
          categoria: 'documentos',
          severidad: 'alta',
          mensaje: 'Documento vencido: ' + d.nombre
        });
        alarmas++;
      }
    });

    podarLecturas_(45);
    return { ok: true, actualizados: actualizados, alarmasCreadas: alarmas, fecha: hoy };
  });
}

function lineaBaseEnergia_(lecturas) {
  if (!lecturas.length) return 30;
  // Línea base = consumo esperado para la hora actual, promediando los
  // últimos días en la misma franja horaria.
  var horaActual = Utilities.formatDate(new Date(), APP.zonaHoraria, 'H');
  var mismaHora = lecturas.filter(function (l) {
    return texto(l.timestamp).slice(11, 13) === horaActual;
  });
  var muestra = mismaHora.length ? mismaHora : lecturas.slice(0, Math.max(1, lecturas.length - 1));
  var promedio = muestra.reduce(function (a, l) { return a + numero(l.valor); }, 0) / muestra.length;
  return promedio > 0 ? promedio : 30;
}

function siguienteLectura_(lineaBase) {
  var ruido = 0.9 + Math.random() * 0.2;
  var pico = Math.random() < 0.07 ? 1.45 + Math.random() * 0.25 : 1;
  return redondear(lineaBase * ruido * pico, 1);
}

function resolverAlarmas_(sedeId, categoria) {
  var pendientes = leerTabla(HOJAS.alarmas).filas.filter(function (a) {
    return a.sedeId === sedeId && a.categoria === categoria && a.estado !== 'resuelta';
  });
  pendientes.forEach(function (a) {
    actualizarFila(HOJAS.alarmas, a.id, {
      estado: 'resuelta',
      resueltaEn: ahoraISO(),
      resueltaPor: 'sistema'
    });
  });
  return pendientes.length > 0;
}

function podarLecturas_(diasRetencion) {
  var corte = fechaAISO(new Date(Date.now() - diasRetencion * 86400000));
  var hojaLecturas = hoja(HOJAS.lecturas);
  var valores = hojaLecturas.getDataRange().getValues();
  var aBorrar = [];
  for (var i = valores.length - 1; i >= 1; i--) {
    if (texto(valores[i][1]) < corte) aBorrar.push(i + 1);
  }
  if (!aBorrar.length) return 0;

  var bloques = [];
  var inicio = aBorrar[0];
  var anterior = aBorrar[0];
  for (var j = 1; j < aBorrar.length; j++) {
    if (aBorrar[j] === anterior - 1) { anterior = aBorrar[j]; continue; }
    bloques.push([anterior, inicio - anterior + 1]);
    inicio = aBorrar[j];
    anterior = aBorrar[j];
  }
  bloques.push([anterior, inicio - anterior + 1]);
  bloques.forEach(function (b) { hojaLecturas.deleteRows(b[0], b[1]); });
  return aBorrar.length;
}
