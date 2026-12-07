/**
 * Genera un demo autónomo: un único index.html que funciona sin servidor.
 *
 *   npm run build:demo
 *
 * El archivo resultante incluye la interfaz real (src/*.html resueltos como
 * los resuelve HtmlService), el backend real (src/*.gs) y el runtime emulado
 * (dev/runtime.js) compilado para navegador. Se puede abrir con doble clic
 * (file://) o publicar tal cual en GitHub Pages.
 *
 * Uso:
 *   node dev/build-demo.js           -> escribe index.html en la raíz
 *   node dev/build-demo.js --check   -> solo verifica que esté actualizado
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SRC = path.join(RAIZ, 'src');
const SALIDA = path.join(RAIZ, 'index.html');
const paquete = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));

const PATRON_INCLUDE = /<\?!=?\s*include\(\s*'([^']+)'\s*\)\s*\?>/g;
const MARCA = '<!-- Generado por dev/build-demo.js: edita src/ y vuelve a compilar. -->';

/* ------------------------------ interfaz ------------------------------ */

function renderParcial(nombre, pila) {
  const pilaActual = pila || [];
  if (pilaActual.indexOf(nombre) !== -1) {
    throw new Error('Include circular detectado: ' + pilaActual.concat(nombre).join(' -> '));
  }
  const contenido = fs.readFileSync(path.join(SRC, nombre + '.html'), 'utf8');
  return contenido.replace(PATRON_INCLUDE, (m, incluido) =>
    renderParcial(incluido, pilaActual.concat(nombre)));
}

function leerInterfaz() {
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  html = html.replace(PATRON_INCLUDE, (m, incluido) => renderParcial(incluido, ['index']));
  return html.replace(/<\?=\s*version\s*\?>/g, paquete.version);
}

/* ------------------------------- backend ------------------------------ */

function leerBackend() {
  return fs.readdirSync(SRC)
    .filter((f) => f.endsWith('.gs'))
    .sort()
    .map((f) => fs.readFileSync(path.join(SRC, f), 'utf8'))
    .join('\n\n');
}

function leerRuntime() {
  const fuente = fs.readFileSync(path.join(__dirname, 'runtime.js'), 'utf8');
  if (/<\/script/i.test(fuente)) {
    throw new Error('dev/runtime.js contiene "</script" y no se puede incrustar tal cual');
  }
  return fuente;
}

/* ------------------------------- armado ------------------------------- */

function comoLiteral(texto) {
  return JSON.stringify(texto)
    .replace(/<\//g, '<\\/')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function construirShim(backend) {
  return `<script>
(function () {
  'use strict';

  var CODIGO_BACKEND = ${comoLiteral(backend)};
  var entorno = null;
  var errorInicial = null;

  try {
    entorno = window.HmiRuntime.crearEntorno({ codigo: CODIGO_BACKEND });
  } catch (error) {
    errorInicial = error;
    console.error('[HMI] No se pudo iniciar la base operativa local:', error);
  }

  function ejecutarLocal(nombre, args, manejadorOk, manejadorError) {
    if (!entorno) {
      var mensaje = 'La base local no arrancó: ' + (errorInicial ? errorInicial.message : 'error desconocido');
      if (manejadorError) manejadorError({ message: mensaje });
      else console.error('[HMI] ' + mensaje);
      return;
    }
    try {
      var datos = entorno.ejecutar(nombre, args || {});
      if (manejadorOk) manejadorOk(datos === undefined ? null : datos);
    } catch (error) {
      if (manejadorError) manejadorError({ message: error.message });
      else console.error('[HMI] ' + nombre + ': ' + error.message);
    }
  }

  function crear(manejadorOk, manejadorError) {
    var api = {
      withSuccessHandler: function (fn) { return crear(fn, manejadorError); },
      withFailureHandler: function (fn) { return crear(manejadorOk, fn); }
    };
    return new Proxy(api, {
      get: function (objetivo, propiedad) {
        if (propiedad in objetivo) return objetivo[propiedad];
        return function (args) { ejecutarLocal(propiedad, args, manejadorOk, manejadorError); };
      }
    });
  }

  window.google = {
    script: {
      run: crear(null, null),
      host: { close: function () {}, setHeight: function () {} }
    }
  };
  window.__hmiEntorno = entorno;

  if (errorInicial) {
    document.addEventListener('DOMContentLoaded', function () {
      var boot = document.getElementById('boot');
      if (boot) {
        boot.innerHTML = '<div class="caja" style="max-width:520px">' +
          '<b>No se pudo iniciar el demo</b>' + errorInicial.message + '</div>';
      }
    });
  }

  if (entorno) {
    setInterval(function () {
      try { entorno.ejecutar('simularTelemetria'); } catch (error) { /* silencioso */ }
    }, 180000);
  }
})();
</script>`;
}

function construirDemo() {
  const html = leerInterfaz();
  const scripts = '<script>\n' + leerRuntime() + '\n</script>\n' + construirShim(leerBackend());
  const salida = html.replace('</head>', () => scripts + '\n</head>');
  return salida.replace(/^(\s*<!DOCTYPE html>)/i, (m) => m + '\n' + MARCA);
}

/* ------------------------------- salida ------------------------------- */

const demo = construirDemo();
const actual = fs.existsSync(SALIDA) ? fs.readFileSync(SALIDA, 'utf8') : null;

// El demo se compara sin importar el fin de línea que haya aplicado Git.
const normalizar = (texto) => (texto === null ? null : texto.replace(/\r\n/g, '\n'));

if (process.argv.indexOf('--check') !== -1) {
  if (normalizar(actual) !== normalizar(demo)) {
    console.error('✖ index.html está desactualizado: ejecuta "npm run build:demo"');
    process.exit(1);
  }
  console.log('✔ Demo al día · ' + Math.round(Buffer.byteLength(demo) / 1024) + ' KB');
} else if (normalizar(actual) === normalizar(demo)) {
  console.log('· Demo sin cambios · ' + Math.round(Buffer.byteLength(demo) / 1024) + ' KB');
} else {
  fs.writeFileSync(SALIDA, demo, 'utf8');
  console.log('✔ Demo generado en index.html · ' + Math.round(Buffer.byteLength(demo) / 1024) + ' KB');
}
