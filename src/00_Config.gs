/**
 * HMI FUNDASERINCO x ALKOSTO 2027
 * Configuración global, catálogos e identificadores.
 */

const APP = {
  nombre: 'HMI FUNDASERINCO',
  version: '1.0.0',
  zonaHoraria: 'America/Bogota',
  hojaPrincipal: 'Panel'
};

const HOJAS = {
  sedes: 'Sedes',
  usuarios: 'Usuarios',
  activos: 'Activos',
  proveedores: 'Proveedores',
  documentos: 'Documentos',
  procesos: 'Procesos',
  alarmas: 'Alarmas',
  lecturas: 'Lecturas',
  eventos: 'Eventos',
  config: 'Config',
  cctvCamaras: 'CCTV Cámaras',
  cctvNodos: 'CCTV Nodos',
  cctvEventos: 'CCTV Eventos',
  cctvAccesos: 'CCTV Accesos'
};

const CABECERAS = {
  Sedes: ['id', 'nombre', 'ciudad', 'direccion', 'activa'],
  Usuarios: ['id', 'nombre', 'rol', 'sedeId', 'email', 'activo'],
  Activos: ['id', 'sedeId', 'nombre', 'tipo', 'criticidad', 'estado', 'disponibilidad', 'ultimoMantenimiento', 'proximoMantenimiento', 'notas'],
  Proveedores: ['id', 'nombre', 'nit', 'contacto', 'email', 'estado', 'score', 'creadoEn'],
  Documentos: ['id', 'proveedorId', 'sedeId', 'tipo', 'nombre', 'archivoId', 'archivoUrl', 'tamanoBytes', 'fechaEmision', 'fechaVencimiento', 'estado', 'version', 'notas', 'textoExtraido', 'subidoPor', 'creadoEn', 'actualizadoEn'],
  Procesos: ['id', 'tipo', 'referenciaId', 'sedeId', 'titulo', 'descripcion', 'estado', 'prioridad', 'asignadoA', 'creadoEn', 'actualizadoEn', 'slaHoras', 'cerradoEn', 'comentario'],
  Alarmas: ['id', 'sedeId', 'activoId', 'categoria', 'severidad', 'mensaje', 'estado', 'creadoEn', 'reconocidaEn', 'reconocidaPor', 'resueltaEn', 'resueltaPor'],
  Lecturas: ['id', 'timestamp', 'sedeId', 'activoId', 'variable', 'valor'],
  Eventos: ['id', 'timestamp', 'usuarioId', 'accion', 'entidad', 'entidadId', 'detalle'],
  Config: ['clave', 'valor'],
  'CCTV Cámaras': ['id', 'sedeId', 'canal', 'codigo', 'nombre', 'zona', 'modelo', 'resolucion', 'ip', 'estado', 'grabando', 'uptime', 'bitrateMbps', 'ultimaSenal'],
  'CCTV Nodos': ['id', 'sedeId', 'nombre', 'tipo', 'estado', 'detalle', 'metrica', 'valor', 'actualizadoEn'],
  'CCTV Eventos': ['id', 'timestamp', 'sedeId', 'camaraId', 'tipo', 'severidad', 'mensaje', 'estado', 'reconocidaEn', 'reconocidaPor', 'resueltaEn', 'resueltaPor'],
  'CCTV Accesos': ['id', 'timestamp', 'sedeId', 'punto', 'tipo', 'identificacion', 'nombre', 'empresa', 'sentido', 'resultado', 'detalle']
};

const CONFIG_DEFECTO = {
  gestor_nombre: 'Smart Documents',
  gestor_estrategia: 'opensource',
  gestor_modulos: '["captura","ocr","metadatos","repositorio","bpm","busqueda","firma","seguridad","integraciones","multisede"]',
  gestor_custom: 'false',
  gestor_carpetaId: '',
  dias_por_vencer: '30',
  umbral_energia_factor: '1.35',
  ocr_activo: 'false',
  ultima_sincronizacion: ''
};

const TIPOS_DOCUMENTO = [
  { id: 'contrato', nombre: 'Contrato' },
  { id: 'poliza', nombre: 'Póliza' },
  { id: 'sst', nombre: 'Seguridad y salud en el trabajo' },
  { id: 'fiscal', nombre: 'Documento fiscal' },
  { id: 'camara', nombre: 'Cámara de comercio' },
  { id: 'otro', nombre: 'Otro' }
];

const TIPOS_ACTIVO = [
  { id: 'electrico', nombre: 'Infraestructura eléctrica' },
  { id: 'red', nombre: 'Red y comunicaciones' },
  { id: 'seguridad', nombre: 'Seguridad electrónica' },
  { id: 'climatizacion', nombre: 'Climatización' },
  { id: 'mantenimiento', nombre: 'Equipos de mantenimiento' }
];

const CATEGORIAS_ALARMA = [
  { id: 'energia', nombre: 'Energía' },
  { id: 'activos', nombre: 'Activos' },
  { id: 'documentos', nombre: 'Documentos' },
  { id: 'seguridad', nombre: 'Seguridad' },
  { id: 'red', nombre: 'Red y comunicaciones' }
];

const SEVERIDADES = ['critica', 'alta', 'media', 'baja'];

const ESTRATEGIAS_GESTOR = [
  { id: 'opensource', nombre: 'Open source + capa propia' },
  { id: 'scratch', nombre: 'Desarrollo desde cero' },
  { id: 'oem', nombre: 'OEM / white-label' }
];

const MODULOS_GESTOR = [
  { id: 'captura', nombre: 'Captura (escáner, correo, API)', carpeta: '01 Captura' },
  { id: 'ocr', nombre: 'OCR / IDP con IA', carpeta: '02 OCR e IDP' },
  { id: 'metadatos', nombre: 'Metadatos y modelo documental', carpeta: '03 Metadatos' },
  { id: 'repositorio', nombre: 'Repositorio y versionado', carpeta: '04 Repositorio' },
  { id: 'bpm', nombre: 'Motor de flujos BPM', carpeta: '05 Flujos' },
  { id: 'busqueda', nombre: 'Búsqueda full-text y semántica', carpeta: '06 Búsqueda' },
  { id: 'firma', nombre: 'Firma electrónica', carpeta: '07 Firma' },
  { id: 'seguridad', nombre: 'Seguridad y auditoría', carpeta: '08 Seguridad' },
  { id: 'integraciones', nombre: 'Integraciones (ERP, Teams, HMI)', carpeta: '09 Integraciones' },
  { id: 'multisede', nombre: 'Multi-sede y plantillas', carpeta: '10 Multi-sede' }
];

const ESTADOS_DOCUMENTO = ['vigente', 'por_vencer', 'vencido', 'archivado'];

const PREFIJOS = {
  sede: 'SED',
  usuario: 'USR',
  activo: 'ACT',
  proveedor: 'PRV',
  documento: 'DOC',
  proceso: 'PRC',
  alarma: 'ALM',
  lectura: 'LEC',
  evento: 'EVT',
  camara: 'CAM',
  nodoCctv: 'NOD',
  eventoCctv: 'CEV',
  accesoCctv: 'ACE'
};

/* ------------------------------------------------------------------ */
/* CCTV                                                                */
/* ------------------------------------------------------------------ */

// Sede adicional del centro de monitoreo (no participa en documentos ni KPIs).
const SITIO_CCTV_BODEGA = 'SIT-GIR';

const ESTADOS_CAMARA_CCTV = ['online', 'degradada', 'offline'];

const ESTADOS_EVENTO_CCTV = ['nueva', 'en_revision', 'resuelta'];

const TIPOS_EVENTO_CCTV = [
  { id: 'acceso_denegado', nombre: 'Acceso denegado', severidad: 'critica' },
  { id: 'merodeo', nombre: 'Merodeo prolongado', severidad: 'media' },
  { id: 'zona_restringida', nombre: 'Movimiento en zona restringida', severidad: 'critica' },
  { id: 'velocidad_anomala', nombre: 'Velocidad anómala en pasillo', severidad: 'media' },
  { id: 'perdida_video', nombre: 'Pérdida de video', severidad: 'critica' },
  { id: 'cruce_linea', nombre: 'Cruce de línea perimetral', severidad: 'media' },
  { id: 'sabotaje', nombre: 'Sabotaje o tapado de cámara', severidad: 'critica' }
];

const TIPOS_NODO_CCTV = [
  { id: 'dss', nombre: 'Servidor DSS Pro' },
  { id: 'nvr', nombre: 'NVR' },
  { id: 'switch', nombre: 'Switch PoE' },
  { id: 'radar', nombre: 'Radar perimetral' },
  { id: 'bd', nombre: 'Base de datos' }
];
