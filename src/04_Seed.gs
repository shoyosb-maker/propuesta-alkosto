/**
 * Datos semilla ficticios pero coherentes: sedes, usuarios, proveedores,
 * activos, documentos, procesos, alarmas y 72 h de telemetría.
 * Solo se cargan cuando la hoja Sedes está vacía (setup idempotente).
 */

function datosSemilla() {
  var hoy = hoyISO();

  var sedes = [
    { id: 'SED-001', nombre: 'Pereira', ciudad: 'Pereira', direccion: 'Km 3 vía Cerritos, bodega 12', activa: 'true' },
    { id: 'SED-002', nombre: 'Bogotá', ciudad: 'Bogotá D.C.', direccion: 'Calle 80 # 68-45, zona industrial', activa: 'true' },
    { id: 'SED-003', nombre: 'Medellín', ciudad: 'Medellín', direccion: 'Carrera 48 # 20-114, Itagüí', activa: 'true' },
    { id: 'SED-004', nombre: 'Cali', ciudad: 'Cali', direccion: 'Calle 15 # 29-70, Acopi', activa: 'true' }
  ];

  var usuarios = [
    { id: 'USR-001', nombre: 'Laura Restrepo', rol: 'gerente_sede', sedeId: 'SED-001', email: 'laura.restrepo@fundaserinco.co', activo: 'true' },
    { id: 'USR-002', nombre: 'Camilo Ospina', rol: 'gerente_sede', sedeId: 'SED-002', email: 'camilo.ospina@fundaserinco.co', activo: 'true' },
    { id: 'USR-003', nombre: 'Daniela Zapata', rol: 'operador', sedeId: 'SED-003', email: 'daniela.zapata@fundaserinco.co', activo: 'true' },
    { id: 'USR-004', nombre: 'Andrés Cárdenas', rol: 'administrador', sedeId: 'SED-001', email: 'andres.cardenas@fundaserinco.co', activo: 'true' },
    { id: 'USR-005', nombre: 'Julián Morales', rol: 'operador', sedeId: 'SED-004', email: 'julian.morales@fundaserinco.co', activo: 'true' }
  ];

  var proveedores = [
    ['PRV-0001', 'Servicios Generales del Eje S.A.S', '900.123.456-7', 'Marta Quintero', 'compras@servicios-eje.co', 'activo', 92],
    ['PRV-0002', 'Logística Nacional Ltda', '860.554.221-3', 'Jorge Peña', 'operaciones@logisticanacional.co', 'activo', 81],
    ['PRV-0003', 'Seguridad Andina S.A.S', '901.220.114-8', 'Sandra Gil', 'contratos@seguridadandina.co', 'activo', 64],
    ['PRV-0004', 'Ferretería Central Bogotá', '830.101.998-2', 'Luis Rojas', 'ventas@ferreteriacentral.co', 'activo', 88],
    ['PRV-0005', 'Suministros Industriales del Valle', '890.330.771-5', 'Paola Mosquera', 'comercial@suministrosvalle.co', 'activo', 75],
    ['PRV-0006', 'Transportes del Norte S.A.S', '811.442.005-9', 'Ricardo Lozano', 'logistica@transnorte.co', 'activo', 90],
    ['PRV-0007', 'Aseo Total Colombia', '900.881.443-1', 'Claudia Benítez', 'servicios@aseototal.co', 'activo', 58],
    ['PRV-0008', 'Mantenimiento Electromecánico JYC', '901.005.882-4', 'Óscar Jiménez', 'proyectos@jyc-mantenimiento.co', 'activo', 95],
    ['PRV-0009', 'Dotaciones y EPP Colombia', '900.442.117-6', 'Natalia Vargas', 'pedidos@dotacionesepp.co', 'activo', 84],
    ['PRV-0010', 'Tecnología y Redes del Café', '890.775.223-0', 'Felipe Castaño', 'soporte@redescafe.co', 'activo', 79],
    ['PRV-0011', 'Alimentos y Cafetería Express', '901.663.140-2', 'Diana Salazar', 'administracion@cafeteriaexpress.co', 'activo', 71],
    ['PRV-0012', 'Servicios Temporales Antioquia', '811.220.664-7', 'Mauricio Arango', 'talento@stanti.co', 'bloqueado', 42]
  ].map(function (p) {
    return {
      id: p[0], nombre: p[1], nit: p[2], contacto: p[3], email: p[4],
      estado: p[5], score: p[6], creadoEn: sumarDias(hoy, -400) + 'T08:00:00'
    };
  });

  var activos = [
    ['ACT-0001', 'SED-001', 'Subestación eléctrica', 'electrico', 'alta', 'operativo', 99, -40, 140],
    ['ACT-0002', 'SED-001', 'Planta eléctrica 250 kVA', 'electrico', 'critica', 'operativo', 98, -120, 60],
    ['ACT-0003', 'SED-001', 'Switch core de red', 'red', 'alta', 'operativo', 99, -60, 120],
    ['ACT-0004', 'SED-001', 'CCTV bodega principal', 'seguridad', 'media', 'operativo', 96, -30, 150],
    ['ACT-0005', 'SED-002', 'Tablero principal piso 3', 'electrico', 'critica', 'alerta', 88, -95, 15],
    ['ACT-0006', 'SED-002', 'Switch de distribución', 'red', 'alta', 'critico', 61, -150, -5],
    ['ACT-0007', 'SED-002', 'Control de acceso muelle', 'seguridad', 'media', 'operativo', 97, -45, 135],
    ['ACT-0008', 'SED-002', 'Chiller de climatización', 'climatizacion', 'media', 'mantenimiento', 74, -20, 5],
    ['ACT-0009', 'SED-003', 'Planta eléctrica 180 kVA', 'electrico', 'critica', 'operativo', 99, -70, 110],
    ['ACT-0010', 'SED-003', 'Router de borde', 'red', 'alta', 'operativo', 98, -35, 145],
    ['ACT-0011', 'SED-003', 'CCTV parqueadero', 'seguridad', 'baja', 'operativo', 95, -50, 130],
    ['ACT-0012', 'SED-003', 'Montacargas eléctrico', 'mantenimiento', 'media', 'alerta', 82, -25, 9],
    ['ACT-0013', 'SED-004', 'Tablero de carga', 'electrico', 'alta', 'operativo', 96, -80, 100],
    ['ACT-0014', 'SED-004', 'Switch bodega', 'red', 'alta', 'operativo', 97, -42, 138],
    ['ACT-0015', 'SED-004', 'CCTV sector bodega', 'seguridad', 'alta', 'critico', 55, -160, -12],
    ['ACT-0016', 'SED-004', 'Banda transportadora', 'mantenimiento', 'media', 'operativo', 91, -55, 95]
  ].map(function (a) {
    return {
      id: a[0], sedeId: a[1], nombre: a[2], tipo: a[3], criticidad: a[4], estado: a[5],
      disponibilidad: a[6],
      ultimoMantenimiento: sumarDias(hoy, a[7]),
      proximoMantenimiento: sumarDias(hoy, a[8]),
      notas: ''
    };
  });

  var documentos = [];
  function doc(proveedorId, sedeId, tipo, nombre, venceDias, emisionDias, notas) {
    var id = 'DOC-' + ('0000' + (documentos.length + 1)).slice(-4);
    documentos.push({
      id: id, proveedorId: proveedorId, sedeId: sedeId, tipo: tipo, nombre: nombre,
      archivoId: '', archivoUrl: '', tamanoBytes: 0,
      fechaEmision: sumarDias(hoy, emisionDias),
      fechaVencimiento: sumarDias(hoy, venceDias),
      estado: '', version: 1, notas: notas || '', textoExtraido: '',
      subidoPor: 'USR-004', creadoEn: sumarDias(hoy, emisionDias) + 'T09:15:00',
      actualizadoEn: sumarDias(hoy, emisionDias) + 'T09:15:00'
    });
    return id;
  }

  doc('PRV-0001', 'SED-001', 'contrato', 'Contrato marco de servicios generales 2026-2027', 210, -155, 'Renovación automática anual');
  doc('PRV-0001', 'SED-001', 'sst', 'Certificado SST y copasst', 45, -320);
  doc('PRV-0001', 'SED-001', 'fiscal', 'RUT y certificación bancaria', 120, -245);
  doc('PRV-0002', 'SED-002', 'contrato', 'Contrato de transporte nacional de mercancía', 12, -353, 'Renegociación de tarifas en curso');
  doc('PRV-0002', 'SED-002', 'sst', 'Planilla de seguridad social y ARL', 8, -22);
  doc('PRV-0002', 'SED-002', 'fiscal', 'Declaración de renta 2025', 90, -275);
  doc('PRV-0003', 'SED-004', 'contrato', 'Contrato de vigilancia y monitoreo', 150, -215);
  doc('PRV-0003', 'SED-004', 'sst', 'Programa de riesgo psicosocial', -5, -370, 'Pendiente actualización anual');
  doc('PRV-0004', 'SED-002', 'contrato', 'Contrato de suministro de ferretería', 300, -65);
  doc('PRV-0004', 'SED-002', 'sst', 'Certificación de afiliación ARL', 200, -165);
  doc('PRV-0004', 'SED-002', 'fiscal', 'Certificado de cámara de comercio', 60, -305);
  doc('PRV-0004', 'SED-002', 'camara', 'Cámara de comercio renovada', 400, -30);
  doc('PRV-0005', 'SED-004', 'contrato', 'Contrato de suministros industriales', 25, -340);
  doc('PRV-0005', 'SED-004', 'fiscal', 'RUT actualizado', 180, -185);
  doc('PRV-0006', 'SED-003', 'contrato', 'Contrato de distribución regional', 90, -275);
  doc('PRV-0006', 'SED-003', 'sst', 'Matriz de riesgos y plan de emergencias', 30, -335);
  doc('PRV-0006', 'SED-003', 'fiscal', 'Estados financieros auditados', 150, -215);
  doc('PRV-0007', 'SED-001', 'contrato', 'Contrato de aseo y cafetería', -2, -367, 'Contrato vencido, requiere renovación');
  doc('PRV-0007', 'SED-001', 'sst', 'Certificado de trabajo en alturas', 100, -265);
  doc('PRV-0007', 'SED-001', 'fiscal', 'Certificación de pagos parafiscales', 100, -265);
  doc('PRV-0008', 'SED-002', 'contrato', 'Contrato de mantenimiento electromecánico', 400, -330);
  doc('PRV-0008', 'SED-002', 'sst', 'Licencia de salud ocupacional', 250, -115);
  doc('PRV-0008', 'SED-002', 'fiscal', 'RUT y certificado de existencia', 220, -145);
  doc('PRV-0008', 'SED-002', 'poliza', 'Póliza de responsabilidad civil', 20, -345, 'Renovar antes del cierre de mes');
  doc('PRV-0009', 'SED-003', 'contrato', 'Contrato de dotaciones y EPP', 60, -305);
  doc('PRV-0009', 'SED-003', 'sst', 'Fichas de seguridad de insumos', 10, -355);
  doc('PRV-0009', 'SED-003', 'fiscal', 'Certificación bancaria', 300, -65);
  doc('PRV-0010', 'SED-002', 'contrato', 'Contrato de soporte de red', 180, -185);
  doc('PRV-0010', 'SED-002', 'sst', 'Certificado de trabajo seguro en alturas', 90, -275);
  doc('PRV-0011', 'SED-001', 'contrato', 'Contrato de alimentación y cafetería', 35, -330);
  doc('PRV-0011', 'SED-001', 'fiscal', 'RUT y cámara de comercio', 40, -325);
  doc('PRV-0011', 'SED-001', 'sst', 'Concepto sanitario favorable', 15, -350);
  doc('PRV-0012', 'SED-003', 'contrato', 'Contrato de servicios temporales', 500, -230);
  doc('PRV-0012', 'SED-003', 'sst', 'Afiliaciones de personal en misión', 180, -185);
  doc('PRV-0012', 'SED-003', 'fiscal', 'Certificación de obligaciones laborales', 365, -25);

  var procesos = [
    {
      id: 'PRC-0001', tipo: 'aprobacion_documento', referenciaId: 'DOC-0005', sedeId: 'SED-002',
      titulo: 'Renovar SST de Logística Nacional', descripcion: 'La planilla de seguridad social vence en 8 días y el proveedor está en la ruta crítica de despachos.',
      estado: 'pendiente', prioridad: 'alta', asignadoA: 'USR-002',
      creadoEn: sumarDias(hoy, -1) + 'T08:40:00', actualizadoEn: sumarDias(hoy, -1) + 'T08:40:00',
      slaHoras: 48, cerradoEn: '', comentario: ''
    },
    {
      id: 'PRC-0002', tipo: 'aprobacion_documento', referenciaId: 'DOC-0013', sedeId: 'SED-004',
      titulo: 'Validar contrato de Suministros del Valle', descripcion: 'Contrato marco vence en 25 días. Compras solicita renovación anticipada.',
      estado: 'pendiente', prioridad: 'media', asignadoA: 'USR-002',
      creadoEn: sumarDias(hoy, -2) + 'T15:05:00', actualizadoEn: sumarDias(hoy, -2) + 'T15:05:00',
      slaHoras: 72, cerradoEn: '', comentario: ''
    },
    {
      id: 'PRC-0003', tipo: 'validacion_proveedor', referenciaId: 'PRV-0003', sedeId: 'SED-004',
      titulo: 'Actualizar expediente de Seguridad Andina', descripcion: 'Documento SST vencido bloquea la renovación del contrato de vigilancia.',
      estado: 'en_curso', prioridad: 'alta', asignadoA: 'USR-004',
      creadoEn: sumarDias(hoy, -3) + 'T10:20:00', actualizadoEn: sumarDias(hoy, -2) + 'T09:00:00',
      slaHoras: 24, cerradoEn: '', comentario: 'Solicitado al proveedor'
    },
    {
      id: 'PRC-0004', tipo: 'orden_mantenimiento', referenciaId: 'ACT-0006', sedeId: 'SED-002',
      titulo: 'Reemplazar switch de distribución piso 3', descripcion: 'Equipo sin respuesta desde hace 3 días, afecta 12 puestos de trabajo.',
      estado: 'represado', prioridad: 'critica', asignadoA: 'USR-002',
      creadoEn: sumarDias(hoy, -4) + 'T07:30:00', actualizadoEn: sumarDias(hoy, -4) + 'T07:30:00',
      slaHoras: 24, cerradoEn: '', comentario: 'Repuesto en tránsito'
    },
    {
      id: 'PRC-0005', tipo: 'aprobacion_documento', referenciaId: 'DOC-0024', sedeId: 'SED-002',
      titulo: 'Aprobar póliza de responsabilidad civil JYC', descripcion: 'La póliza vence en 20 días; el área jurídica ya revisó las condiciones.',
      estado: 'en_curso', prioridad: 'media', asignadoA: 'USR-004',
      creadoEn: sumarDias(hoy, -6) + 'T11:45:00', actualizadoEn: sumarDias(hoy, -1) + 'T16:10:00',
      slaHoras: 96, cerradoEn: '', comentario: 'En revisión jurídica'
    },
    {
      id: 'PRC-0006', tipo: 'orden_mantenimiento', referenciaId: 'ACT-0012', sedeId: 'SED-003',
      titulo: 'Mantenimiento preventivo montacargas', descripcion: 'Mantenimiento programado de 500 horas.',
      estado: 'pendiente', prioridad: 'baja', asignadoA: 'USR-003',
      creadoEn: sumarDias(hoy, -5) + 'T14:00:00', actualizadoEn: sumarDias(hoy, -5) + 'T14:00:00',
      slaHoras: 168, cerradoEn: '', comentario: ''
    },
    {
      id: 'PRC-0007', tipo: 'aprobacion_documento', referenciaId: 'DOC-0018', sedeId: 'SED-001',
      titulo: 'Renovar contrato de Aseo Total', descripcion: 'Contrato vencido hace 2 días. Se requiere decisión de continuidad.',
      estado: 'pendiente', prioridad: 'critica', asignadoA: 'USR-001',
      creadoEn: sumarDias(hoy, -1) + 'T09:10:00', actualizadoEn: sumarDias(hoy, -1) + 'T09:10:00',
      slaHoras: 12, cerradoEn: '', comentario: ''
    }
  ];

  var alarmas = [
    {
      id: 'ALM-0001', sedeId: 'SED-001', activoId: 'ACT-0001', categoria: 'energia', severidad: 'alta',
      mensaje: 'Consumo eléctrico fuera de umbral en Subestación eléctrica',
      estado: 'activa', creadoEn: ahoraISO(), reconocidaEn: '', reconocidaPor: '', resueltaEn: '', resueltaPor: ''
    },
    {
      id: 'ALM-0002', sedeId: 'SED-002', activoId: 'ACT-0006', categoria: 'red', severidad: 'critica',
      mensaje: 'Switch de distribución sin respuesta (piso 3)',
      estado: 'activa', creadoEn: sumarDias(hoy, -3) + 'T07:32:00', reconocidaEn: '', reconocidaPor: '', resueltaEn: '', resueltaPor: ''
    },
    {
      id: 'ALM-0003', sedeId: 'SED-004', activoId: 'ACT-0015', categoria: 'seguridad', severidad: 'critica',
      mensaje: 'CCTV sector bodega sin señal desde hace 5 días',
      estado: 'activa', creadoEn: sumarDias(hoy, -5) + 'T18:20:00', reconocidaEn: '', reconocidaPor: '', resueltaEn: '', resueltaPor: ''
    },
    {
      id: 'ALM-0004', sedeId: 'SED-001', activoId: '', categoria: 'documentos', severidad: 'media',
      mensaje: 'Contrato de Aseo Total Colombia vencido hace 2 días',
      estado: 'reconocida', creadoEn: sumarDias(hoy, -1) + 'T06:00:00', reconocidaEn: sumarDias(hoy, -1) + 'T08:15:00',
      reconocidaPor: 'USR-001', resueltaEn: '', resueltaPor: ''
    },
    {
      id: 'ALM-0005', sedeId: 'SED-003', activoId: 'ACT-0012', categoria: 'activos', severidad: 'baja',
      mensaje: 'Disponibilidad del montacargas por debajo del 85%',
      estado: 'resuelta', creadoEn: sumarDias(hoy, -6) + 'T10:00:00', reconocidaEn: sumarDias(hoy, -6) + 'T10:30:00',
      reconocidaPor: 'USR-003', resueltaEn: sumarDias(hoy, -4) + 'T16:00:00', resueltaPor: 'USR-003'
    }
  ];

  return {
    sedes: sedes,
    usuarios: usuarios,
    proveedores: proveedores,
    activos: activos,
    documentos: documentos,
    procesos: procesos,
    alarmas: alarmas,
    lecturas: generarLecturasHistoricas(sedes),
    cctv: datosCCTV()
  };
}

/**
 * 72 horas de telemetría cada 30 minutos, con curva diurna y ruido determinista.
 * Los valores son deltas de energía en kWh por intervalo.
 */
function generarLecturasHistoricas(sedes) {
  var bases = { 'SED-001': 26, 'SED-002': 52, 'SED-003': 35, 'SED-004': 41 };
  var ahora = new Date();
  var filas = [];
  var total = 144;
  sedes.forEach(function (sede) {
    var base = bases[sede.id] || 30;
    for (var i = 0; i < total; i++) {
      var momento = new Date(ahora.getTime() - (total - i) * 30 * 60000);
      var hora = Number(Utilities.formatDate(momento, APP.zonaHoraria, 'H'));
      var fraccion = momento.getMinutes() / 60;
      var horaDecimal = hora + fraccion;
      var curva = 0.45 + 0.55 * Math.max(0, Math.sin(((horaDecimal - 6) / 12) * Math.PI));
      var ruido = 1 + 0.09 * Math.sin((i * 37 + base) % 17 / 17 * Math.PI);
      var valor = redondear(base * curva * ruido, 1);
      filas.push({
        id: 'LEC-' + ('000000' + (filas.length + 1)).slice(-6),
        timestamp: fechaAISO(momento),
        sedeId: sede.id,
        activoId: '',
        variable: 'energia_kwh',
        valor: valor
      });
    }
  });
  return filas;
}

/* ------------------------------------------------------------------ */
/* CCTV: cámaras, nodos, eventos y accesos                             */
/* ------------------------------------------------------------------ */

/**
 * Inventario CCTV de las cuatro sedes más la bodega de Girardota
 * (centro de monitoreo), con salud de nodos, eventos del turno y
 * accesos de las últimas 24 horas.
 */
function datosCCTV() {
  var ahora = new Date();
  var camaras = [];
  var nodos = [];
  var eventos = [];
  var accesos = [];

  function hace(minutos) {
    return fechaAISO(new Date(ahora.getTime() - Number(minutos) * 60000));
  }

  var plan = [
    { sedeId: 'SED-001', prefijo: 'P', total: 16, degradadas: 1, offline: 1,
      zonas: ['Muelle', 'Bodega', 'Oficinas', 'Parqueadero', 'Perímetro'] },
    { sedeId: 'SED-002', prefijo: 'B', total: 22, degradadas: 1, offline: 2,
      zonas: ['Muelle', 'Bodega', 'Oficinas', 'Parqueadero', 'Perímetro', 'Portería'] },
    { sedeId: 'SED-003', prefijo: 'M', total: 14, degradadas: 1, offline: 1,
      zonas: ['Bodega', 'Oficinas', 'Parqueadero', 'Perímetro'] },
    { sedeId: 'SED-004', prefijo: 'C', total: 18, degradadas: 2, offline: 1,
      zonas: ['Muelle', 'Oficinas', 'Bodega', 'Perímetro'] },
    { sedeId: SITIO_CCTV_BODEGA, prefijo: '', total: 50, degradadas: 1, offline: 1,
      zonas: ['Oficinas', 'Bodega A', 'Muelle', 'Portería', 'Perímetro', 'Pasillo', 'Administración', 'Vía'] }
  ];

  var etiquetas = {
    'Muelle': ['Muelle 1', 'Muelle 2', 'Muelle 3'],
    'Bodega': ['Bodega A', 'Bodega B', 'Pasillo central'],
    'Bodega A': ['Bodega A norte', 'Bodega A sur', 'Estantería 12'],
    'Oficinas': ['Oficinas administración', 'Recepción', 'Sala de juntas'],
    'Parqueadero': ['Parqueadero visitantes', 'Patio de maniobras', 'Zona de carga'],
    'Perímetro': ['Cerco perimetral norte', 'Cerco perimetral sur', 'Malla oriental'],
    'Portería': ['Portón vehicular', 'Portería peatonal', 'Garita'],
    'Pasillo': ['Pasillo bodega A', 'Pasillo despachos'],
    'Administración': ['Administración', 'Coordinación HSE'],
    'Vía': ['Vía de acceso', 'Salida a la vía']
  };

  var modelos = ['Hikvision DS-2CD2143G2', 'Hikvision DS-2DE4425IW', 'Dahua IPC-HFW3241E', 'Dahua SD49425XB'];
  var resoluciones = ['1080p', '4 MP', '4 MP', '1080p'];

  // Códigos especiales del modelo de Girardota (coinciden con las alertas del tablero).
  var codigosGirardota = {
    3: ['ACC-MUELLE-03', 'Control acceso muelle 3', 'Muelle'],
    9: ['CAM-009', 'Cerco perimetral norte', 'Perímetro'],
    12: ['CAM-PAS-A12', 'Pasillo bodega A', 'Bodega A'],
    14: ['CAM-014', 'Portón', 'Portería'],
    27: ['CAM-027', 'Patio', 'Parqueadero'],
    33: ['CAM-ADM-03', 'Administración', 'Administración'],
    41: ['CAM-041', 'Vía', 'Vía']
  };

  plan.forEach(function (sitio, indiceSitio) {
    var desdeOffline = sitio.total - sitio.offline + 1;
    var desdeDegradada = desdeOffline - sitio.degradadas;

    for (var canal = 1; canal <= sitio.total; canal++) {
      var estado = canal >= desdeOffline ? 'offline' : (canal >= desdeDegradada ? 'degradada' : 'online');
      var especial = sitio.sedeId === SITIO_CCTV_BODEGA ? codigosGirardota[canal] : null;
      var zona = especial ? especial[2] : sitio.zonas[canal % sitio.zonas.length];
      var opciones = etiquetas[zona] || [zona];
      var nombre = especial ? especial[1] : opciones[canal % opciones.length];
      var numeroCanal = sitio.prefijo ? ('0' + canal).slice(-2) : ('00' + canal).slice(-3);
      var codigo = especial ? especial[0] : 'CAM-' + sitio.prefijo + numeroCanal;

      camaras.push({
        id: PREFIJOS.camara + '-' + ('0000' + (camaras.length + 1)).slice(-4),
        sedeId: sitio.sedeId,
        canal: canal,
        codigo: codigo,
        nombre: nombre,
        zona: zona,
        modelo: modelos[canal % modelos.length],
        resolucion: resoluciones[canal % resoluciones.length],
        ip: '10.' + (40 + indiceSitio) + '.' + (10 + (canal % 20)) + '.' + (20 + canal),
        estado: estado,
        grabando: estado === 'offline' ? 'false' : 'true',
        uptime: estado === 'online' ? redondear(99.99 - (canal % 5) * 0.02, 2)
          : (estado === 'degradada' ? 96.4 : 87.9),
        bitrateMbps: estado === 'online' ? redondear(4.2 + (canal % 7) * 0.35, 1)
          : (estado === 'degradada' ? 1.6 : 0),
        ultimaSenal: estado === 'online' ? hace(canal % 3)
          : (estado === 'degradada' ? hace(3 + canal % 9) : hace(1440 * 5))
      });
    }
  });

  var nodosPlan = [
    ['SED-001', 'NVR principal', 'nvr', 'ok', 'Disco 41% · 7 días de grabación', 'disco', 41],
    ['SED-001', 'Switch PoE bodega', 'switch', 'ok', '24 puertos · 16 activos', 'puertos', 16],
    ['SED-002', 'Servidor DSS Pro', 'dss', 'ok', 'Latencia 11 ms · CPU 38%', 'latencia', 11],
    ['SED-002', 'NVR principal', 'nvr', 'alerta', 'Disco 78% · quedan 2 días', 'disco', 78],
    ['SED-002', 'Switch PoE bodega', 'switch', 'ok', '48 puertos · 34 activos', 'puertos', 34],
    ['SED-003', 'NVR principal', 'nvr', 'alerta', 'Disco 76% · quedan 3 días', 'disco', 76],
    ['SED-003', 'Switch PoE bodega', 'switch', 'ok', '24 puertos · 14 activos', 'puertos', 14],
    ['SED-004', 'NVR principal', 'nvr', 'alerta', 'Disco 71% · quedan 4 días', 'disco', 71],
    ['SED-004', 'Radar perimetral', 'radar', 'alerta', 'Señal débil en el cerco sur', 'señal', 62],
    ['SED-004', 'Switch PoE bodega', 'switch', 'ok', '24 puertos · 18 activos', 'puertos', 18],
    [SITIO_CCTV_BODEGA, 'Servidor DSS Pro', 'dss', 'ok', 'Latencia 12 ms · CPU 34%', 'latencia', 12],
    [SITIO_CCTV_BODEGA, 'NVR principal', 'nvr', 'ok', 'Disco 42% · 9 días de grabación', 'disco', 42],
    [SITIO_CCTV_BODEGA, 'Switch PoE muelle', 'switch', 'ok', '24 puertos · 21 activos', 'puertos', 21],
    [SITIO_CCTV_BODEGA, 'Radar perimetral', 'radar', 'alerta', 'Señal débil en el cerco oriental', 'señal', 58],
    [SITIO_CCTV_BODEGA, 'Base de datos', 'bd', 'ok', 'Última copia hace 22 min', 'copia', 22]
  ];

  nodosPlan.forEach(function (n) {
    nodos.push({
      id: PREFIJOS.nodoCctv + '-' + ('0000' + (nodos.length + 1)).slice(-4),
      sedeId: n[0],
      nombre: n[1],
      tipo: n[2],
      estado: n[3],
      detalle: n[4],
      metrica: n[5],
      valor: n[6],
      actualizadoEn: hace(nodos.length % 7)
    });
  });

  var camaraPorCodigo = {};
  camaras.forEach(function (c) {
    camaraPorCodigo[c.sedeId + '|' + c.codigo] = c;
  });

  function evento(sedeId, codigo, tipo, severidad, mensaje, estado, minutosAtras) {
    var camara = camaraPorCodigo[sedeId + '|' + codigo];
    var reconocida = estado === 'nueva' ? '' : hace(Math.max(0, minutosAtras - 6));
    eventos.push({
      id: PREFIJOS.eventoCctv + '-' + ('0000' + (eventos.length + 1)).slice(-4),
      timestamp: hace(minutosAtras),
      sedeId: sedeId,
      camaraId: camara ? camara.id : '',
      tipo: tipo,
      severidad: severidad,
      mensaje: mensaje,
      estado: estado,
      reconocidaEn: reconocida,
      reconocidaPor: reconocida ? 'USR-004' : '',
      resueltaEn: estado === 'resuelta' ? hace(Math.max(0, minutosAtras - 24)) : '',
      resueltaPor: estado === 'resuelta' ? 'USR-004' : ''
    });
  }

  evento(SITIO_CCTV_BODEGA, 'ACC-MUELLE-03', 'acceso_denegado', 'critica',
    'Acceso denegado en puerta muelle 3 · carné vencido', 'nueva', 12);
  evento(SITIO_CCTV_BODEGA, 'CAM-PAS-A12', 'merodeo', 'media',
    'Merodeo prolongado en pasillo bodega A', 'en_revision', 25);
  evento(SITIO_CCTV_BODEGA, 'CAM-ADM-03', 'velocidad_anomala', 'media',
    'Velocidad anómala en pasillo de administración', 'nueva', 38);
  evento(SITIO_CCTV_BODEGA, 'CAM-041', 'perdida_video', 'critica',
    'Pérdida de video en cámara de la vía de acceso', 'en_revision', 132);
  evento(SITIO_CCTV_BODEGA, 'CAM-009', 'cruce_linea', 'media',
    'Cruce de línea en el cerco perimetral norte', 'resuelta', 320);
  evento('SED-004', 'CAM-C18', 'perdida_video', 'critica',
    'CCTV sector bodega sin señal desde hace 5 días', 'nueva', 1440 * 5);
  evento('SED-002', 'CAM-B18', 'zona_restringida', 'critica',
    'Movimiento en zona restringida del muelle de despacho', 'nueva', 190);
  evento('SED-001', 'CAM-P13', 'merodeo', 'media',
    'Merodeo en el parqueadero de visitantes', 'en_revision', 410);
  evento('SED-003', 'CAM-M11', 'cruce_linea', 'media',
    'Cruce de línea en el perímetro sur', 'resuelta', 1500);
  evento('SED-002', 'CAM-B13', 'sabotaje', 'critica',
    'Cámara tapada en bodega B', 'resuelta', 2600);
  evento(SITIO_CCTV_BODEGA, 'CAM-014', 'acceso_denegado', 'media',
    'Intento de acceso vehicular con autorización de otra sede', 'resuelta', 2400);

  var personas = [
    ['Laura Ríos', 'Operaria de despacho', 'C.C. 1.036.552.118'],
    ['Marta Ruiz', 'Auditora de inventario', 'C.C. 43.822.119'],
    ['Julián Mora', 'Coordinador HSE', 'C.C. 1.020.884.553'],
    ['Andrés Peña', 'Montacarguista', 'C.C. 1.017.223.904'],
    ['Diana Salazar', 'Auxiliar administrativa', 'C.C. 52.998.140'],
    ['Felipe Castaño', 'Técnico de red', 'C.C. 80.221.447'],
    ['Natalia Vargas', 'Supervisora de calidad', 'C.C. 1.039.774.221'],
    ['Óscar Jiménez', 'Mantenimiento electromecánico', 'C.C. 79.554.301']
  ];

  var vehiculos = [
    ['JKL-236', 'Camión C2', 'Servientrega'],
    ['TXL-771', 'Furgón', 'Mercacentro S.A.S.'],
    ['NHR-905', 'Camión NHR', 'Distribuciones Fundaserinco'],
    ['WQP-137', 'Camión C3', 'Logística del Norte'],
    ['SKD-482', 'Tractomula', 'Transportes Andina'],
    ['GHT-318', 'Camioneta', 'Suministros del Valle'],
    ['PQR-620', 'Turbo', 'Ferretería Central Bogotá']
  ];

  var puntos = ['Muelle 1', 'Muelle 3', 'Portería vehicular', 'Portería peatonal', 'Parqueadero'];

  // Accesos distribuidos en las últimas 24 horas (curva de turno).
  plan.forEach(function (sitio, indiceSitio) {
    for (var slot = 0; slot < 24; slot++) {
      var cantidad = 3 + ((slot + indiceSitio) % 3);
      for (var k = 0; k < cantidad; k++) {
        var indice = slot * 5 + k + indiceSitio;
        var esVehiculo = indice % 3 === 0;
        var persona = personas[indice % personas.length];
        var vehiculo = vehiculos[indice % vehiculos.length];
        var denegado = indice % 17 === 0;
        var sentido = esVehiculo
          ? (indice % 2 === 0 ? 'ingreso' : 'salida')
          : (indice % 5 === 0 ? 'salida' : 'ingreso');
        accesos.push({
          id: PREFIJOS.accesoCctv + '-' + ('0000' + (accesos.length + 1)).slice(-4),
          timestamp: hace(slot * 60 + (indice % 47)),
          sedeId: sitio.sedeId,
          punto: puntos[indice % puntos.length],
          tipo: esVehiculo ? 'vehiculo' : 'persona',
          identificacion: esVehiculo ? vehiculo[0] : persona[2],
          nombre: esVehiculo ? vehiculo[2] : persona[0],
          empresa: esVehiculo ? vehiculo[2] : 'Fundaserinco',
          sentido: sentido,
          resultado: denegado ? 'denegado' : 'permitido',
          detalle: esVehiculo ? vehiculo[1] : persona[1]
        });
      }
    }
  });

  // Vehículos históricos del turno de Girardota (coinciden con el tablero CCTV).
  var vehiculosGirardota = [
    ['JKL-236', 'Camión C2', 'Servientrega', 'ingreso', 'permitido', 8, 'Muelle 1'],
    ['TXL-771', 'Furgón', 'Mercacentro S.A.S.', 'ingreso', 'denegado', 12, 'Portería vehicular'],
    ['NHR-905', 'Camión NHR', 'Distribuciones Fundaserinco', 'ingreso', 'permitido', 16, 'Muelle 3'],
    ['WQP-137', 'Camión C3', 'Logística del Norte', 'salida', 'permitido', 21, 'Portería vehicular'],
    ['SKD-482', 'Tractomula', 'Transportes Andina', 'ingreso', 'permitido', 28, 'Muelle 1']
  ];

  vehiculosGirardota.forEach(function (v) {
    accesos.push({
      id: PREFIJOS.accesoCctv + '-' + ('0000' + (accesos.length + 1)).slice(-4),
      timestamp: hace(v[5]),
      sedeId: SITIO_CCTV_BODEGA,
      punto: v[6],
      tipo: 'vehiculo',
      identificacion: v[0],
      nombre: v[2],
      empresa: v[2],
      sentido: v[3],
      resultado: v[4],
      detalle: v[1]
    });
  });

  return { camaras: camaras, nodos: nodos, eventos: eventos, accesos: accesos };
}
