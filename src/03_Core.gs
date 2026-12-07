/**
 * Lógica de negocio pura: no toca Sheets, Drive ni servicios de Apps Script.
 * Se ejecuta igual en Apps Script y en el runtime local de pruebas.
 */

var DIAS_POR_VENCER_DEFECTO = 30;

function clasificarVencimiento(fechaVencimiento, hoy, diasPorVencer) {
  var dias = diasEntre(hoy, fechaVencimiento);
  if (dias === null) return { estado: 'sin_fecha', diasRestantes: null };
  if (dias < 0) return { estado: 'vencido', diasRestantes: dias };
  if (dias <= numero(diasPorVencer, DIAS_POR_VENCER_DEFECTO)) {
    return { estado: 'por_vencer', diasRestantes: dias };
  }
  return { estado: 'vigente', diasRestantes: dias };
}

function resumirDocumentos(documentos, hoy, diasPorVencer) {
  var r = {
    total: 0, vigentes: 0, porVencer: 0, vencidos: 0, archivados: 0, sinFecha: 0,
    polizas: { total: 0, vigentes: 0, porVencer: 0, vencidos: 0 }
  };
  (documentos || []).forEach(function (d) {
    if (texto(d.estado) === 'archivado') {
      r.archivados++;
      return;
    }
    var c = clasificarVencimiento(d.fechaVencimiento, hoy, diasPorVencer);
    r.total++;
    if (c.estado === 'vigente') r.vigentes++;
    else if (c.estado === 'por_vencer') r.porVencer++;
    else if (c.estado === 'vencido') r.vencidos++;
    else r.sinFecha++;

    if (d.tipo === 'poliza' || d.tipo === 'sst') {
      r.polizas.total++;
      if (c.estado === 'vigente') r.polizas.vigentes++;
      if (c.estado === 'por_vencer') r.polizas.porVencer++;
      if (c.estado === 'vencido') r.polizas.vencidos++;
    }
  });
  return r;
}

var TIPOS_EXPEDIENTE_OBLIGATORIOS = ['contrato', 'sst', 'fiscal'];

/**
 * Un proveedor tiene expediente completo cuando sus documentos obligatorios
 * existen y ninguno está vencido.
 */
function calcularExpedientes(proveedores, documentos, hoy, diasPorVencer) {
  var activos = (proveedores || []).filter(function (p) {
    return texto(p.estado) !== 'inactivo';
  });
  var completos = 0;
  var detalle = [];
  activos.forEach(function (p) {
    var propios = (documentos || []).filter(function (d) {
      return d.proveedorId === p.id && texto(d.estado) !== 'archivado';
    });
    var faltantes = [];
    TIPOS_EXPEDIENTE_OBLIGATORIOS.forEach(function (tipo) {
      var doc = propios.filter(function (d) {
        return d.tipo === tipo && clasificarVencimiento(d.fechaVencimiento, hoy, diasPorVencer).estado !== 'vencido';
      })[0];
      if (!doc) faltantes.push(tipo);
    });
    var completo = faltantes.length === 0;
    if (completo) completos++;
    detalle.push({ proveedorId: p.id, nombre: p.nombre, completo: completo, faltantes: faltantes });
  });
  var pct = activos.length ? Math.round((completos / activos.length) * 100) : 0;
  return { total: activos.length, completos: completos, porcentaje: pct, detalle: detalle };
}

function evaluarConsumo(valor, lineaBase, factor) {
  var base = numero(lineaBase);
  if (base <= 0) return { alerta: false, ratio: 0 };
  var ratio = numero(valor) / base;
  return { alerta: ratio >= numero(factor, 1.35), ratio: redondear(ratio, 2) };
}

/**
 * Agrupa lecturas [{timestamp, valor}] por hora (`YYYY-MM-DDTHH`) o por día.
 */
function agruparSerie(lecturas, granularidad) {
  var tamano = granularidad === 'dia' ? 10 : 13;
  var mapa = {};
  (lecturas || []).forEach(function (l) {
    var clave = texto(l.timestamp).slice(0, tamano);
    if (clave.length < tamano) return;
    mapa[clave] = (mapa[clave] || 0) + numero(l.valor);
  });
  return Object.keys(mapa).sort().map(function (clave) {
    return { clave: clave, valor: redondear(mapa[clave], 2) };
  });
}

function estadisticas(valores) {
  var lista = (valores || []).map(function (v) { return numero(v); });
  if (!lista.length) return { suma: 0, promedio: 0, maximo: 0, minimo: 0 };
  var suma = lista.reduce(function (a, b) { return a + b; }, 0);
  return {
    suma: redondear(suma, 2),
    promedio: redondear(suma / lista.length, 2),
    maximo: Math.max.apply(null, lista),
    minimo: Math.min.apply(null, lista)
  };
}

function calcularVariacion(actual, anterior) {
  var a = numero(anterior);
  var b = numero(actual);
  if (a === 0) return b === 0 ? 0 : 100;
  return redondear(((b - a) / a) * 100, 1);
}

function slaRestante(creadoISO, slaHoras, ahora) {
  var inicio = Date.parse(texto(creadoISO));
  var fin = Date.parse(texto(ahora));
  if (isNaN(inicio) || isNaN(fin)) return { horasRestantes: null, vencido: false };
  var horas = (fin - inicio) / 3600000;
  var restantes = numero(slaHoras, 72) - horas;
  return { horasRestantes: redondear(restantes, 1), vencido: restantes < 0 };
}

function prioridadPorDias(diasRestantes) {
  if (diasRestantes === null || diasRestantes === undefined) return 'baja';
  if (diasRestantes < 0) return 'critica';
  if (diasRestantes <= 7) return 'alta';
  if (diasRestantes <= 30) return 'media';
  return 'baja';
}

function validarDocumento(doc, hoy) {
  var errores = [];
  if (!texto(doc.nombre)) errores.push('El nombre del documento es obligatorio');
  if (!texto(doc.proveedorId)) errores.push('Selecciona un proveedor');
  if (!texto(doc.sedeId)) errores.push('Selecciona una sede');
  if (TIPOS_DOCUMENTO.map(function (t) { return t.id; }).indexOf(texto(doc.tipo)) === -1) {
    errores.push('Tipo de documento no válido');
  }
  if (texto(doc.fechaVencimiento) && partesFecha(doc.fechaVencimiento) === null) {
    errores.push('La fecha de vencimiento no es válida');
  }
  if (texto(doc.fechaEmision) && texto(doc.fechaVencimiento) &&
      diasEntre(doc.fechaEmision, doc.fechaVencimiento) < 0) {
    errores.push('La fecha de vencimiento debe ser posterior a la emisión');
  }
  if (texto(doc.fechaVencimiento) && diasEntre(hoy, doc.fechaVencimiento) > 3650) {
    errores.push('La fecha de vencimiento excede el rango permitido');
  }
  return errores;
}

function normalizarModulos(lista) {
  var ids = {};
  (lista || []).forEach(function (m) { ids[texto(m)] = true; });
  return MODULOS_GESTOR.filter(function (m) { return ids[m.id]; })
    .map(function (m) { return m.id; });
}

function etiquetaEstado(estado) {
  var mapa = {
    vigente: 'Vigente', por_vencer: 'Por vencer', vencido: 'Vencido', archivado: 'Archivado',
    pendiente: 'Pendiente', en_curso: 'En curso', aprobado: 'Aprobado', rechazado: 'Rechazado',
    represado: 'Represado', activa: 'Activa', reconocida: 'Reconocida', resuelta: 'Resuelta',
    operativo: 'Operativo', alerta: 'Alerta', critico: 'Crítico', mantenimiento: 'En mantenimiento'
  };
  return mapa[texto(estado)] || texto(estado);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    clasificarVencimiento: clasificarVencimiento,
    resumirDocumentos: resumirDocumentos,
    calcularExpedientes: calcularExpedientes,
    evaluarConsumo: evaluarConsumo,
    agruparSerie: agruparSerie,
    estadisticas: estadisticas,
    calcularVariacion: calcularVariacion,
    slaRestante: slaRestante,
    prioridadPorDias: prioridadPorDias,
    validarDocumento: validarDocumento,
    normalizarModulos: normalizarModulos,
    etiquetaEstado: etiquetaEstado
  };
}
