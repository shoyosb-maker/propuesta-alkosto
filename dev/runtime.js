/**
 * Runtime local que emula las APIs de Apps Script usadas por el HMI
 * (SpreadsheetApp, DriveApp, PropertiesService, LockService, Utilities, etc.)
 * para poder ejecutar el backend real sin una cuenta de Google.
 *
 * Uso:
 *   const entorno = crearEntorno();
 *   const resultado = entorno.ejecutar('apiBootstrap');
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const DIR_SRC = path.join(__dirname, '..', 'src');
const ZONA = 'America/Bogota';

/* ------------------------------------------------------------------ */
/* utilidades de fecha                                                 */
/* ------------------------------------------------------------------ */

function partesFechaTz(fecha, tz) {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(fecha);
  const salida = {};
  partes.forEach((p) => { salida[p.type] = p.value; });
  if (salida.hour === '24') salida.hour = '00';
  return {
    yyyy: salida.year, MM: salida.month, dd: salida.day,
    HH: salida.hour, mm: salida.minute, ss: salida.second
  };
}

function formatearFecha(fecha, tz, patron) {
  const p = partesFechaTz(fecha, tz || ZONA);
  return String(patron)
    .replace(/'/g, '')
    .replace(/yyyy/g, p.yyyy)
    .replace(/MM/g, p.MM)
    .replace(/dd/g, p.dd)
    .replace(/HH/g, p.HH)
    .replace(/mm/g, p.mm)
    .replace(/ss/g, p.ss)
    .replace(/H/g, String(Number(p.HH)));
}

/* ------------------------------------------------------------------ */
/* hoja de cálculo                                                     */
/* ------------------------------------------------------------------ */

let contadorId = 1;
function nuevoId(prefijo) {
  contadorId += 1;
  return prefijo + contadorId;
}

class Rango {
  constructor(hoja, fila, columna, filas, columnas) {
    this.hoja = hoja;
    this.fila = fila;
    this.columna = columna;
    this.filas = filas;
    this.columnas = columnas;
  }
  getValues() {
    const salida = [];
    for (let f = 0; f < this.filas; f++) {
      const fila = [];
      for (let c = 0; c < this.columnas; c++) {
        const valor = this.hoja.valor(this.fila + f, this.columna + c);
        fila.push(valor === undefined || valor === null ? '' : valor);
      }
      salida.push(fila);
    }
    return salida;
  }
  setValues(valores) {
    if (!Array.isArray(valores) || valores.length !== this.filas) {
      throw new Error('setValues: número de filas incorrecto');
    }
    valores.forEach((fila, f) => {
      if (!Array.isArray(fila) || fila.length !== this.columnas) {
        throw new Error('setValues: número de columnas incorrecto');
      }
      fila.forEach((valor, c) => {
        this.hoja.escribir(this.fila + f, this.columna + c, valor);
      });
    });
    return this;
  }
  setValue(valor) {
    this.hoja.escribir(this.fila, this.columna, valor);
    return this;
  }
  getValue() {
    return this.hoja.valor(this.fila, this.columna);
  }
  getRow() { return this.fila; }
  getNumRows() { return this.filas; }
  getNumColumns() { return this.columnas; }
  setFontWeight() { return this; }
  setBackground() { return this; }
  setFontColor() { return this; }
  setNumberFormat() { return this; }
}

class Hoja {
  constructor(nombre) {
    this.nombre = nombre;
    this.datos = [];
  }
  getName() { return this.nombre; }
  valor(fila, columna) {
    const f = this.datos[fila - 1];
    if (!f) return '';
    const v = f[columna - 1];
    return v === undefined || v === null ? '' : v;
  }
  escribir(fila, columna, valor) {
    while (this.datos.length < fila) this.datos.push([]);
    const f = this.datos[fila - 1];
    while (f.length < columna) f.push('');
    f[columna - 1] = valor;
  }
  getLastRow() {
    for (let i = this.datos.length - 1; i >= 0; i--) {
      if (this.datos[i].some((v) => v !== '' && v !== null && v !== undefined)) return i + 1;
    }
    return 0;
  }
  getLastColumn() {
    let max = 0;
    this.datos.forEach((fila) => {
      fila.forEach((v, i) => {
        if (v !== '' && v !== null && v !== undefined) max = Math.max(max, i + 1);
      });
    });
    return max;
  }
  getRange(fila, columna, filas, columnas) {
    if (typeof fila === 'string') {
      const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(fila.trim());
      if (!m) throw new Error('Rango A1 inválido: ' + fila);
      const col = (letras) => letras.split('').reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0);
      const c1 = col(m[1]);
      const f1 = Number(m[2]);
      const c2 = m[3] ? col(m[3]) : c1;
      const f2 = m[4] ? Number(m[4]) : f1;
      return new Rango(this, f1, c1, f2 - f1 + 1, c2 - c1 + 1);
    }
    return new Rango(this, fila, columna, filas || 1, columnas || 1);
  }
  getDataRange() {
    const filas = Math.max(1, this.getLastRow());
    const columnas = Math.max(1, this.getLastColumn());
    return new Rango(this, 1, 1, filas, columnas);
  }
  appendRow(fila) {
    this.datos.push(fila.slice());
  }
  clear() { this.datos = []; }
  setFrozenRows() { return this; }
  deleteRows(inicio, cantidad) {
    this.datos.splice(inicio - 1, cantidad);
  }
}

class Libro {
  constructor(nombre) {
    this.id = nuevoId('HOJA-');
    this.nombre = nombre;
    this.hojas = [];
  }
  getId() { return this.id; }
  getName() { return this.nombre; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; }
  getSheetByName(nombre) {
    return this.hojas.find((h) => h.nombre === nombre) || null;
  }
  insertSheet(nombre) {
    const hoja = new Hoja(nombre);
    this.hojas.push(hoja);
    return hoja;
  }
  getSheets() { return this.hojas.slice(); }
  deleteSheet(hoja) {
    this.hojas = this.hojas.filter((h) => h !== hoja);
  }
}

/* ------------------------------------------------------------------ */
/* Drive                                                               */
/* ------------------------------------------------------------------ */

class CarpetaDrive {
  constructor(nombre, padre, registro) {
    this.id = nuevoId('CARPETA-');
    this.nombre = nombre;
    this.padre = padre || null;
    this.registro = registro;
    this.carpetas = [];
    this.archivos = [];
  }
  getId() { return this.id; }
  getName() { return this.nombre; }
  getUrl() { return 'https://drive.google.com/drive/folders/' + this.id; }
  createFolder(nombre) {
    const carpeta = new CarpetaDrive(nombre, this.id, this.registro);
    this.carpetas.push(carpeta);
    return this.registro.carpeta(carpeta);
  }
  getFolders() {
    const lista = this.carpetas.slice();
    let i = 0;
    return { hasNext: () => i < lista.length, next: () => lista[i++] };
  }
  getFoldersByName(nombre) {
    const lista = this.carpetas.filter((c) => c.nombre === nombre);
    let i = 0;
    return { hasNext: () => i < lista.length, next: () => lista[i++] };
  }
  createFile(blob) {
    const archivo = new ArchivoDrive(blob.nombre || blob.getName(), blob);
    this.archivos.push(archivo);
    return this.registro.archivo(archivo);
  }
}


class ArchivoDrive {
  constructor(nombre, blob) {
    this.id = nuevoId('ARCHIVO-');
    this.nombre = nombre;
    this.blob = blob;
    this.eliminado = false;
  }
  getId() { return this.id; }
  getName() { return this.nombre; }
  getUrl() { return 'https://drive.google.com/file/d/' + this.id + '/view'; }
  getSize() { return this.blob && this.blob.bytes ? this.blob.bytes.length : 0; }
  setTrashed() { this.eliminado = true; return this; }
}

/* ------------------------------------------------------------------ */
/* entorno                                                             */
/* ------------------------------------------------------------------ */

function crearEntorno(opciones) {
  const opcionesEntorno = opciones || {};
  const libros = new Map();
  const carpetas = new Map();
  const archivos = new Map();
  const propiedades = new Map();
  const triggers = [];

  const registro = {
    carpeta(carpeta) { carpetas.set(carpeta.id, carpeta); return carpeta; },
    archivo(archivo) { archivos.set(archivo.id, archivo); return archivo; }
  };
  const raiz = new CarpetaDrive('Mi unidad', null, registro);
  carpetas.set(raiz.id, raiz);

  const SpreadsheetApp = {
    create(nombre) {
      const libro = new Libro(nombre);
      libros.set(libro.id, libro);
      return libro;
    },
    openById(id) {
      const libro = libros.get(id);
      if (!libro) throw new Error('No existe la hoja de cálculo ' + id);
      return libro;
    },
    getActiveSpreadsheet() {
      const primero = libros.values().next();
      return primero.done ? null : primero.value;
    }
  };

  const DriveApp = {
    createFolder(nombre) {
      return raiz.createFolder(nombre);
    },
    getFolderById(id) {
      const carpeta = carpetas.get(id);
      if (!carpeta) throw new Error('No existe la carpeta ' + id);
      return carpeta;
    },
    getFileById(id) {
      const archivo = archivos.get(id);
      if (!archivo) throw new Error('No existe el archivo ' + id);
      return archivo;
    },
    getFoldersByName(nombre) {
      const lista = raiz.carpetas.filter((c) => c.nombre === nombre);
      let i = 0;
      return { hasNext: () => i < lista.length, next: () => lista[i++] };
    },
    getFolders() {
      return raiz.getFolders();
    }
  };

  const PropertiesService = {
    getScriptProperties() {
      return {
        getProperty: (clave) => (propiedades.has(clave) ? propiedades.get(clave) : null),
        setProperty: (clave, valor) => { propiedades.set(clave, String(valor)); },
        getProperties: () => Object.fromEntries(propiedades),
        deleteProperty: (clave) => { propiedades.delete(clave); }
      };
    }
  };

  const LockService = {
    getScriptLock() {
      return { tryLock: () => true, releaseLock: () => {} };
    }
  };

  const Utilities = {
    formatDate: formatearFecha,
    getUuid: () => crypto.randomUUID(),
    base64Decode: (texto) => Buffer.from(String(texto), 'base64'),
    base64Encode: (datos) => Buffer.from(datos).toString('base64'),
    newBlob(datos, tipo, nombre) {
      const bytes = datos ? Buffer.from(datos) : Buffer.alloc(0);
      return {
        bytes,
        nombre: nombre || 'archivo',
        getBytes: () => bytes,
        getContentType: () => tipo || 'application/octet-stream',
        getName: () => nombre || 'archivo'
      };
    }
  };

  const ContentService = {
    MimeType: { JSON: 'application/json', TEXT: 'text/plain' },
    createTextOutput(contenido) {
      const salida = {
        contenido,
        mimeType: 'text/plain',
        setMimeType(tipo) { this.mimeType = tipo; return this; },
        getContent() { return this.contenido; },
        getMimeType() { return this.mimeType; }
      };
      return salida;
    }
  };

  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createTemplateFromFile() {
      return {
        evaluate() {
          return {
            setTitle() { return this; },
            addMetaTag() { return this; },
            setXFrameOptionsMode() { return this; },
            getContent() { return '<html></html>'; }
          };
        }
      };
    },
    createHtmlOutputFromFile() {
      return { getContent: () => '' };
    }
  };

  const ScriptApp = {
    getProjectTriggers: () => triggers.slice(),
    deleteTrigger(trigger) {
      const i = triggers.indexOf(trigger);
      if (i !== -1) triggers.splice(i, 1);
    },
    newTrigger(handler) {
      const crear = () => {
        const trigger = { getHandlerFunction: () => handler };
        triggers.push(trigger);
        return trigger;
      };
      return {
        timeBased() {
          return {
            everyMinutes() { return { create: crear }; },
            everyHours() { return { create: crear }; },
            everyDays() { return { atHour() { return { create: crear }; } }; }
          };
        }
      };
    }
  };

  const UrlFetchApp = {
    fetch() {
      return { getResponseCode: () => 500, getContentText: () => '' };
    }
  };

  const DocumentApp = {
    openById() {
      throw new Error('DocumentApp no está emulado en el runtime local');
    }
  };

  const sandbox = {
    console,
    SpreadsheetApp,
    DriveApp,
    PropertiesService,
    LockService,
    Utilities,
    ContentService,
    HtmlService,
    ScriptApp,
    UrlFetchApp,
    DocumentApp,
    Drive: { Files: { copy() { throw new Error('Drive API no emulada'); } } },
    Date,
    Math,
    JSON,
    Intl,
    Buffer,
    setTimeout,
    clearTimeout,
    __registrarCarpeta: (c) => registro.carpeta(c),
    __registrarLibro: (libro) => libros.set(libro.id, libro),
    __libros: libros,
    __carpetas: carpetas,
    __archivos: archivos,
    __propiedades: propiedades,
    __triggers: triggers,
    __raiz: raiz
  };

  const contexto = vm.createContext(sandbox);

  const archivosGs = fs.readdirSync(DIR_SRC)
    .filter((f) => f.endsWith('.gs'))
    .sort();
  const codigo = archivosGs
    .map((f) => fs.readFileSync(path.join(DIR_SRC, f), 'utf8'))
    .join('\n\n');

  vm.runInContext(codigo, contexto, { filename: 'apps-script-bundle.gs' });

  function ejecutar(nombre, ...args) {
    const fn = contexto[nombre];
    if (typeof fn !== 'function') throw new Error('Función no encontrada: ' + nombre);
    return fn.apply(null, args);
  }

  if (opcionesEntorno.instalar !== false) {
    ejecutar('setup');
  }

  return {
    contexto,
    ejecutar,
    libroPorId: (id) => libros.get(id),
    libros,
    carpetas,
    archivos,
    propiedades,
    triggers,
    hoja(nombre) {
      const id = propiedades.get('SPREADSHEET_ID');
      const libro = libros.get(id);
      const hoja = libro.getSheetByName(nombre);
      if (!hoja) throw new Error('No existe la hoja ' + nombre);
      return hoja.datos;
    },
    celda(nombreHoja, fila, columna) {
      return this.hoja(nombreHoja)[fila - 1][columna - 1];
    }
  };
}

module.exports = { crearEntorno, formatearFecha, partesFechaTz };
