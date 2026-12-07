/**
 * Smart Documents: expedientes de proveedores, carga de archivos a Drive,
 * validación de metadatos y automatización de procesos de aprobación.
 */

function apiListarDocumentos(args) {
  var opciones = args || {};
  var config = obtenerConfig();
  var hoy = hoyISO();
  var todos = _documentosConEstado(config, hoy);
  var porSede = filtrarPorSede_(todos, texto(opciones.sedeId));

  var filtrados = porSede.filter(function (d) {
    if (opciones.estado && d.estadoCalculado !== opciones.estado) return false;
    if (opciones.tipo && d.tipo !== opciones.tipo) return false;
    if (opciones.q) {
      var q = texto(opciones.q).toLowerCase();
      var textoBusqueda = (d.nombre + ' ' + d.proveedorNombre + ' ' + (d.notas || '')).toLowerCase();
      if (textoBusqueda.indexOf(q) === -1) return false;
    }
    return true;
  });

  var items = filtrados
    .sort(function (a, b) {
      var da = a.diasRestantes === null ? 9999 : a.diasRestantes;
      var db = b.diasRestantes === null ? 9999 : b.diasRestantes;
      if (da !== db) return da - db;
      return texto(a.nombre).localeCompare(texto(b.nombre));
    })
    .map(function (d) { return documentoVista_(d); });

  return ok({
    items: items,
    resumen: resumirDocumentos(porSede, hoy, numero(config.dias_por_vencer, 30)),
    proveedores: leerTabla(HOJAS.proveedores).filas.map(function (p) {
      return { id: p.id, nombre: p.nombre, estado: p.estado };
    })
  });
}

function apiGuardarDocumento(args) {
  var datos = args || {};
  var hoy = hoyISO();
  var config = obtenerConfig();
  var usuarioId = texto(datos.usuarioId) || 'USR-004';

  var existente = texto(datos.id) ? buscarPorId(HOJAS.documentos, datos.id) : null;
  var documento = {
    nombre: texto(datos.nombre),
    proveedorId: texto(datos.proveedorId),
    sedeId: texto(datos.sedeId),
    tipo: texto(datos.tipo),
    fechaEmision: texto(datos.fechaEmision),
    fechaVencimiento: texto(datos.fechaVencimiento),
    notas: texto(datos.notas)
  };
  if (existente) {
    documento.fechaEmision = documento.fechaEmision || existente.fechaEmision;
    documento.fechaVencimiento = documento.fechaVencimiento || existente.fechaVencimiento;
  }

  var errores = validarDocumento(documento, hoy);
  if (errores.length) return fallo(errores.join('. '));

  var archivo = datos.archivo || null;
  if (archivo && archivo.base64) {
    var tamano = Math.round((archivo.base64.length * 3) / 4);
    if (tamano > 10 * 1024 * 1024) return fallo('El archivo supera el límite de 10 MB');
  }

  return conBloqueo(function () {
    var id = existente ? existente.id : siguienteId(HOJAS.documentos, PREFIJOS.documento);
    var cambios = {
      nombre: documento.nombre,
      proveedorId: documento.proveedorId,
      sedeId: documento.sedeId,
      tipo: documento.tipo,
      fechaEmision: documento.fechaEmision,
      fechaVencimiento: documento.fechaVencimiento,
      notas: documento.notas,
      actualizadoEn: ahoraISO()
    };

    if (archivo && archivo.base64) {
      var subido = subirArchivo_(archivo, documento.sedeId);
      cambios.archivoId = subido.id;
      cambios.archivoUrl = subido.url;
      cambios.tamanoBytes = subido.tamano;
      cambios.textoExtraido = subido.texto;
      cambios.version = existente ? numero(existente.version, 1) + 1 : 1;
    }

    if (existente) {
      actualizarFila(HOJAS.documentos, id, cambios);
    } else {
      cambios.id = id;
      cambios.estado = '';
      cambios.version = cambios.version || 1;
      cambios.subidoPor = usuarioId;
      cambios.creadoEn = ahoraISO();
      agregarFila(HOJAS.documentos, cambios);
    }

    var procesoCreado = '';
    if (!existente && (documento.tipo === 'contrato' || documento.tipo === 'poliza')) {
      procesoCreado = crearProceso_({
        tipo: 'aprobacion_documento',
        referenciaId: id,
        sedeId: documento.sedeId,
        titulo: 'Aprobar ' + documento.nombre,
        descripcion: 'Documento cargado por ' + nombreUsuario_(usuarioId) + ' y pendiente de revisión.',
        prioridad: prioridadPorDias(diasEntre(hoy, documento.fechaVencimiento)),
        asignadoA: 'USR-004',
        slaHoras: 72,
        usuarioId: usuarioId
      });
    }

    registrarEvento_(usuarioId, existente ? 'documento_actualizado' : 'documento_creado',
      'documento', id, documento.nombre + (procesoCreado ? ' · proceso ' + procesoCreado : ''));

    return ok({
      id: id,
      procesoId: procesoCreado,
      documento: documentoVista_(_documentosConEstado(obtenerConfig(), hoy).filter(function (d) { return d.id === id; })[0])
    });
  });
}

function apiArchivarDocumento(args) {
  var datos = args || {};
  var documento = buscarPorId(HOJAS.documentos, datos.id);
  if (!documento) return fallo('Documento no encontrado');

  return conBloqueo(function () {
    actualizarFila(HOJAS.documentos, documento.id, { estado: 'archivado', actualizadoEn: ahoraISO() });
    if (documento.archivoId) {
      try { DriveApp.getFileById(documento.archivoId).setTrashed(true); } catch (e) { /* archivo ya no existe */ }
    }
    registrarEvento_(texto(datos.usuarioId) || 'USR-004', 'documento_archivado', 'documento', documento.id, documento.nombre);
    return ok({ id: documento.id });
  });
}

function apiDetalleDocumento(args) {
  var config = obtenerConfig();
  var documento = _documentosConEstado(config, hoyISO()).filter(function (d) {
    return d.id === texto((args || {}).id);
  })[0];
  if (!documento) return fallo('Documento no encontrado');

  var procesos = leerTabla(HOJAS.procesos).filas.filter(function (p) { return p.referenciaId === documento.id; });
  return ok({ documento: documentoVista_(documento), procesos: procesos });
}

function documentoVista_(d) {
  if (!d) return null;
  var tipo = TIPOS_DOCUMENTO.filter(function (t) { return t.id === d.tipo; })[0];
  return {
    id: d.id,
    nombre: d.nombre,
    tipo: d.tipo,
    tipoNombre: tipo ? tipo.nombre : d.tipo,
    proveedorId: d.proveedorId,
    proveedor: d.proveedorNombre,
    proveedorEstado: d.proveedorEstado,
    sedeId: d.sedeId,
    sede: d.sedeNombre,
    fechaEmision: d.fechaEmision,
    fechaVencimiento: d.fechaVencimiento,
    diasRestantes: d.diasRestantes,
    estado: d.estadoCalculado,
    archivoUrl: d.archivoUrl || '',
    tamanoBytes: numero(d.tamanoBytes, 0),
    version: numero(d.version, 1),
    notas: d.notas || '',
    tieneTexto: !!texto(d.textoExtraido),
    actualizadoEn: d.actualizadoEn || d.creadoEn || ''
  };
}

function subirArchivo_(archivo, sedeId) {
  var config = obtenerConfig();
  if (!config.carpeta_documentos) {
    throw new Error('Carpetas de Drive no configuradas. Ejecuta setup() de nuevo.');
  }
  var raiz = DriveApp.getFolderById(config.carpeta_documentos);
  var sede = mapas_().sedes[sedeId];
  var carpeta = sede ? obtenerOCrearCarpeta_(raiz, sede.nombre) : raiz;

  var nombre = texto(archivo.nombre) || ('documento-' + Date.now());
  var blob = Utilities.newBlob(
    Utilities.base64Decode(archivo.base64),
    texto(archivo.mimeType) || 'application/octet-stream',
    nombre
  );
  var file = carpeta.createFile(blob);

  var extraido = '';
  if (booleano(config.ocr_activo)) extraido = extraerTextoArchivo_(file.getId());

  return {
    id: file.getId(),
    url: file.getUrl(),
    tamano: Math.round(numero(archivo.base64.length) * 0.75),
    texto: extraido
  };
}

/**
 * OCR opcional vía Drive API (conversión a Google Docs).
 * Requiere habilitar el servicio avanzado "Drive" y poner ocr_activo=true.
 */
function extraerTextoArchivo_(fileId) {
  try {
    var copia = Drive.Files.copy(
      { title: 'ocr-' + fileId, mimeType: 'application/vnd.google-apps.document' },
      fileId,
      { convert: true }
    );
    var contenido = DocumentApp.openById(copia.id).getBody().getText();
    DriveApp.getFileById(copia.id).setTrashed(true);
    return texto(contenido).slice(0, 4000);
  } catch (e) {
    return '';
  }
}

function nombreUsuario_(id) {
  var u = buscarPorId(HOJAS.usuarios, id);
  return u ? u.nombre : 'Usuario';
}
