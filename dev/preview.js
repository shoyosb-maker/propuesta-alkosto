/**
 * Servidor de previsualización local.
 *
 * Ejecuta el backend real de Apps Script (src/*.gs) sobre el runtime emulado
 * y sirve la interfaz resolviendo include() como lo hace HtmlService.
 *
 *   npm run preview     ->  http://localhost:5173
 *
 * No requiere cuenta de Google ni clasp. Los datos viven en memoria y se
 * reinician al detener el proceso.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { crearEntorno } = require('./runtime');

const RAIZ = path.join(__dirname, '..');
const SRC = path.join(RAIZ, 'src');
const PUERTO = Number(process.env.PORT || 5173);

const paquete = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const entorno = crearEntorno();

/* ------------------------- plantillas ------------------------- */

const PATRON_INCLUDE = /<\?!=?\s*include\(\s*'([^']+)'\s*\)\s*\?>/g;

function renderParcial(nombre, pila) {
  const pilaActual = pila || [];
  if (pilaActual.indexOf(nombre) !== -1) {
    throw new Error('Include circular detectado: ' + pilaActual.concat(nombre).join(' -> '));
  }
  const archivo = path.join(SRC, nombre + '.html');
  const contenido = fs.readFileSync(archivo, 'utf8');
  return contenido.replace(PATRON_INCLUDE, (m, incluido) =>
    renderParcial(incluido, pilaActual.concat(nombre)));
}

const SHIM = `
<script>
(function () {
  function ejecutarRemoto(nombre, args, manejadorOk, manejadorError) {
    fetch('/ejecutar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: String(nombre), args: args || {} })
    })
      .then(function (r) { return r.json(); })
      .then(function (respuesta) {
        if (respuesta.ok) {
          if (manejadorOk) manejadorOk(respuesta.datos);
        } else if (manejadorError) {
          manejadorError({ message: respuesta.error });
        } else {
          console.error('[HMI] Error del servidor:', respuesta.error);
        }
      })
      .catch(function (error) {
        if (manejadorError) manejadorError({ message: error.message });
      });
  }

  function crear(manejadorOk, manejadorError) {
    var api = {
      withSuccessHandler: function (fn) { return crear(fn, manejadorError); },
      withFailureHandler: function (fn) { return crear(manejadorOk, fn); }
    };
    return new Proxy(api, {
      get: function (objetivo, propiedad) {
        if (propiedad in objetivo) return objetivo[propiedad];
        return function (args) { ejecutarRemoto(propiedad, args, manejadorOk, manejadorError); };
      }
    });
  }

  window.google = { script: { run: crear(null, null), host: { close: function () {} } } };
})();
</script>
`;

function renderIndex() {
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  html = html.replace(PATRON_INCLUDE, (m, incluido) => renderParcial(incluido, ['index']));
  html = html.replace(/<\?=\s*version\s*\?>/g, paquete.version);
  return html.replace('</head>', SHIM + '</head>');
}

/* ------------------------- servidor ------------------------- */

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let datos = '';
    req.on('data', (trozo) => {
      datos += trozo;
      if (datos.length > 12 * 1024 * 1024) reject(new Error('Solicitud demasiado grande'));
    });
    req.on('end', () => resolve(datos));
    req.on('error', reject);
  });
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const servidor = http.createServer(async (req, res) => {
  try {
    Object.keys(CORS).forEach((cabecera) => res.setHeader(cabecera, CORS[cabecera]));

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'POST' && req.url === '/ejecutar') {
      const cuerpo = JSON.parse((await leerCuerpo(req)) || '{}');
      const nombre = String(cuerpo.nombre || '');
      let respuesta;
      try {
        const resultado = entorno.ejecutar(nombre, cuerpo.args || {});
        respuesta = { ok: true, datos: resultado === undefined ? null : resultado };
      } catch (error) {
        respuesta = { ok: false, error: error.message };
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(respuesta));
      return;
    }

    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderIndex());
      return;
    }

    if (req.url === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Error: ' + error.message);
  }
});

servidor.listen(PUERTO, () => {
  const hojaId = entorno.propiedades.get('SPREADSHEET_ID');
  console.log('');
  console.log('  HMI FUNDASERINCO · previsualización local');
  console.log('  http://localhost:' + PUERTO);
  console.log('  Hoja de cálculo emulada: ' + hojaId);
  console.log('  Documentos/Drive emulados en memoria');
  console.log('  Ctrl+C para detener');
  console.log('');
});

// Telemetría viva mientras se navega la previsualización.
setInterval(() => {
  try { entorno.ejecutar('simularTelemetria'); } catch (e) { /* silencioso */ }
}, 180000);
