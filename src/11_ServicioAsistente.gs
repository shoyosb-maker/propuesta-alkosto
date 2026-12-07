/**
 * Asistente IA del HMI.
 * Responde con datos reales agregados. Si se configura un endpoint compatible
 * con OpenAI en Config (llm_endpoint) y el secreto LLM_API_KEY, enriquece la
 * respuesta con un modelo; si no, usa el motor determinista.
 */

function apiPreguntarAsistente(args) {
  var datos = args || {};
  var pregunta = texto(datos.texto);
  if (!pregunta) return fallo('Escribe una pregunta');

  var sedeId = texto(datos.sedeId);
  var panel = apiDashboard({ sedeId: sedeId });
  var intent = detectarIntencion_(pregunta);
  var respuesta = responderIntencion_(intent, panel, sedeId);
  var tipo = 'deterministico';

  var config = obtenerConfig();
  var enriquecida = consultarLLM_(pregunta, respuesta, panel, config, sedeId);
  if (enriquecida) {
    respuesta = enriquecida;
    tipo = 'llm';
  }

  return ok({
    tipo: tipo,
    intencion: intent,
    respuesta: respuesta,
    fuentes: fuentesIntencion_(intent),
    sugerencias: sugerenciasAsistente_()
  });
}

function detectarIntencion_(pregunta) {
  var p = pregunta.toLowerCase();
  function tiene(palabras) {
    return palabras.some(function (w) { return p.indexOf(w) !== -1; });
  }
  if (tiene(['contrato', 'póliza', 'poliza', 'venc', 'vencimiento', 'documento'])) return 'documentos';
  if (tiene(['energ', 'consumo', 'kwh', 'eléctric', 'electric'])) return 'energia';
  if (tiene(['alarma', 'alerta', 'crític', 'critic'])) return 'alarmas';
  if (tiene(['proceso', 'represad', 'aprobaci', 'cola', 'tarea', 'sla'])) return 'procesos';
  if (tiene(['activo', 'equipo', 'mantenimiento', 'disponibilidad'])) return 'activos';
  if (tiene(['proveedor', 'expediente', 'habilitad'])) return 'proveedores';
  if (tiene(['gestor', 'documental', 'smartdocs', 'smart documents'])) return 'gestor';
  if (tiene(['seguridad', 'cctv', 'cámara', 'camara', 'acceso'])) return 'seguridad';
  if (tiene(['ayuda', 'puedes', 'funciones', 'qué haces', 'que haces'])) return 'ayuda';
  return 'general';
}

function responderIntencion_(intent, panel, sedeId) {
  var k = panel.kpis;
  var s = panel.semaforo;
  var alcance = sedeId && sedeId !== 'todas' ? ' en esta sede' : ' en todas las sedes';

  if (intent === 'documentos') {
    var lineas = [
      'Expediente documental' + alcance + ':',
      '• Vigentes: ' + s.vigentes,
      '• Por vencer (≤ ' + numero(obtenerConfig().dias_por_vencer, 30) + ' días): ' + s.porVencer,
      '• Vencidos: ' + s.vencidos,
      '• Proveedores con expediente completo: ' + panel.expedientes.completos + '/' + panel.expedientes.total
    ];
    if (panel.proximosVencimientos.length) {
      lineas.push('', 'Próximos vencimientos:');
      panel.proximosVencimientos.slice(0, 3).forEach(function (d) {
        lineas.push('• ' + d.nombre + ' — ' + d.proveedor + (d.diasRestantes < 0
          ? ' (vencido hace ' + Math.abs(d.diasRestantes) + ' días)'
          : ' (vence en ' + d.diasRestantes + ' días)'));
      });
    }
    return lineas.join('\n');
  }

  if (intent === 'energia') {
    var variacion = panel.kpis.variacion24h;
    return [
      'Consumo eléctrico de las últimas 24 h' + alcance + ': ' + panel.kpis.energia24h + ' kWh',
      'Las 24 h previas: ' + panel.kpis.energia24hPrevia + ' kWh (' + (variacion >= 0 ? '+' : '') + variacion + '%)',
      panel.alarmas.some(function (a) { return a.categoria === 'energia'; })
        ? 'Hay una alarma de energía activa: revisa la pestaña Energía.'
        : 'Sin alarmas de energía activas.'
    ].join('\n');
  }

  if (intent === 'alarmas') {
    if (!panel.alarmas.length) return 'No hay alarmas activas' + alcance + '. Todo en orden.';
    return ['Alarmas activas' + alcance + ' (' + k.alarmasActivas + '):']
      .concat(panel.alarmas.slice(0, 5).map(function (a) {
        return '• [' + a.severidad.toUpperCase() + '] ' + a.mensaje + (a.activo ? ' · ' + a.activo : '');
      })).join('\n');
  }

  if (intent === 'procesos') {
    return [
      'Cola de procesos' + alcance + ':',
      '• Pendientes: ' + panel.procesos.pendiente,
      '• En curso: ' + panel.procesos.en_curso,
      '• Represados: ' + panel.procesos.represado,
      '• SLA vencido: ' + panel.procesos.vencidosSla + ' (de ' + k.procesosPendientes + ' abiertos)'
    ].join('\n');
  }

  if (intent === 'activos') {
    return [
      'Infraestructura' + alcance + ':',
      '• Disponibilidad promedio: ' + k.disponibilidad + '%',
      '• Alarmas de activos: ' + panel.alarmas.filter(function (a) { return a.categoria === 'activos'; }).length,
      '• Estado de red: ' + panel.estadoTecnico.red + ' · seguridad: ' + panel.estadoTecnico.seguridad,
      '• Energía: ' + panel.estadoTecnico.electrica
    ].join('\n');
  }

  if (intent === 'proveedores') {
    var lineasP = ['Expedientes de proveedores' + alcance + ':', '• Completos: ' + panel.expedientes.completos + ' de ' + panel.expedientes.total + ' (' + panel.expedientes.porcentaje + '%)'];
    if (panel.proveedoresCriticos.length) {
      lineasP.push('', 'Proveedores con documentación pendiente:');
      panel.proveedoresCriticos.forEach(function (p) {
        lineasP.push('• ' + p.nombre + ': falta ' + p.faltantes.join(', '));
      });
    }
    return lineasP.join('\n');
  }

  if (intent === 'gestor') {
    return 'Gestor documental en uso: ' + obtenerConfig().gestor_nombre + '. ' +
      'Puedes crear o ajustar el tuyo en la pestaña "Gestor documental"; allí se configuran módulos, ' +
      'estrategia y la estructura de carpetas en Drive que alimenta todo el HMI.';
  }

  if (intent === 'seguridad') {
    return 'Seguridad electrónica' + alcance + ': estado ' + panel.estadoTecnico.seguridad + '. ' +
      (k.alarmasCriticas
        ? 'Hay ' + k.alarmasCriticas + ' alarmas críticas activas que requieren revisión inmediata.'
        : 'Sin alarmas críticas activas.');
  }

  if (intent === 'ayuda') {
    return [
      'Puedo responder sobre:',
      '• Contratos y vencimientos documentales',
      '• Consumo eléctrico y alarmas',
      '• Cola de procesos y SLA',
      '• Activos, disponibilidad y mantenimiento',
      '• Proveedores y expedientes',
      '• Gestor documental y seguridad'
    ].join('\n');
  }

  return [
    'Resumen operativo' + alcance + ':',
    '• Energía últimas 24 h: ' + k.energia24h + ' kWh (' + (k.variacion24h >= 0 ? '+' : '') + k.variacion24h + '% vs 24 h previas)',
    '• Documentos vigentes: ' + s.vigentes + ' · por vencer: ' + s.porVencer + ' · vencidos: ' + s.vencidos,
    '• Procesos abiertos: ' + k.procesosPendientes + ' (' + k.procesosRepresados + ' represados)',
    '• Disponibilidad de activos: ' + k.disponibilidad + '%',
    '• Alarmas activas: ' + k.alarmasActivas + ' (' + k.alarmasCriticas + ' críticas)'
  ].join('\n');
}

function fuentesIntencion_(intent) {
  var mapa = {
    documentos: ['Documentos', 'Proveedores'],
    energia: ['Lecturas', 'Alarmas'],
    alarmas: ['Alarmas'],
    procesos: ['Procesos'],
    activos: ['Activos', 'Alarmas'],
    proveedores: ['Proveedores', 'Documentos'],
    gestor: ['Config', 'Drive'],
    seguridad: ['Activos', 'Alarmas'],
    ayuda: ['HMI']
  };
  return mapa[intent] || ['HMI'];
}

function sugerenciasAsistente_() {
  return [
    '¿Qué contratos vencen este mes?',
    '¿Cómo va el consumo energético?',
    'Resumen de alarmas activas',
    '¿Qué está represado?',
    '¿Qué gestor documental usamos?'
  ];
}

function consultarLLM_(pregunta, respuestaBase, panel, config, sedeId) {
  var endpoint = texto(config.llm_endpoint);
  if (!endpoint) return null;
  var clave = PropertiesService.getScriptProperties().getProperty('LLM_API_KEY');
  if (!clave) return null;

  var contexto = {
    sede: sedeId || 'todas',
    kpis: panel.kpis,
    semaforo: panel.semaforo,
    alarmas: panel.alarmas,
    procesos: panel.procesos,
    estadoTecnico: panel.estadoTecnico
  };

  try {
    var respuestaHttp = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + clave },
      muteHttpExceptions: true,
      payload: JSON.stringify({
        model: texto(config.llm_model) || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'Eres el asistente operativo del HMI de FUNDASERINCO. Responde en español, ' +
              'en máximo 6 líneas, usando solo los datos entregados. No inventes cifras.'
          },
          {
            role: 'user',
            content: 'Pregunta: ' + pregunta + '\nDatos: ' + JSON.stringify(contexto) +
              '\nBorrador: ' + respuestaBase
          }
        ]
      })
    });
    if (respuestaHttp.getResponseCode() !== 200) return null;
    var json = JSON.parse(respuestaHttp.getContentText());
    var contenido = json.choices && json.choices[0] && json.choices[0].message
      ? json.choices[0].message.content : '';
    return texto(contenido) || null;
  } catch (e) {
    return null;
  }
}
