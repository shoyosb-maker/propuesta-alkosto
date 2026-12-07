/**
 * Verificación estática del proyecto:
 *  - sintaxis de todos los archivos .gs
 *  - sintaxis de los bloques <script> de la interfaz
 *  - includes de plantillas y manifiesto válidos
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const SRC = path.join(RAIZ, 'src');
const errores = [];
let revisados = 0;

function compilar(codigo, etiqueta) {
  try {
    new vm.Script(codigo, { filename: etiqueta });
    revisados++;
  } catch (error) {
    errores.push(etiqueta + ': ' + error.message);
  }
}

/* 1. archivos .gs */
fs.readdirSync(SRC)
  .filter((f) => f.endsWith('.gs'))
  .forEach((f) => compilar(fs.readFileSync(path.join(SRC, f), 'utf8'), f));

/* 2. scripts de la interfaz */
function archivosHtml(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) return archivosHtml(ruta);
    return entrada.name.endsWith('.html') ? [ruta] : [];
  });
}

const PATRON_SCRIPT = /<script>([\s\S]*?)<\/script>/g;
archivosHtml(SRC).forEach((ruta) => {
  const contenido = fs.readFileSync(ruta, 'utf8');
  let coincidencia;
  while ((coincidencia = PATRON_SCRIPT.exec(contenido)) !== null) {
    compilar(coincidencia[1], path.relative(RAIZ, ruta) + ' <script>');
  }
});

/* 3. includes de plantillas */
const PATRON_INCLUDE = /<\?!=?\s*include\(\s*'([^']+)'\s*\)\s*\?>/g;
archivosHtml(SRC).forEach((ruta) => {
  const contenido = fs.readFileSync(ruta, 'utf8');
  let coincidencia;
  while ((coincidencia = PATRON_INCLUDE.exec(contenido)) !== null) {
    const objetivo = path.join(SRC, coincidencia[1] + '.html');
    if (!fs.existsSync(objetivo)) {
      errores.push(path.relative(RAIZ, ruta) + ': include inexistente "' + coincidencia[1] + '"');
    }
  }
});

/* 4. manifiesto */
try {
  JSON.parse(fs.readFileSync(path.join(SRC, 'appsscript.json'), 'utf8'));
  revisados++;
} catch (error) {
  errores.push('appsscript.json: ' + error.message);
}

/* 5. index declara todas las vistas del router */
const htmlCompleto = archivosHtml(SRC).map((r) => fs.readFileSync(r, 'utf8')).join('\n');
const idsVistas = [];
const PATRON_VISTA = /id="view-([a-z]+)"/g;
let m;
while ((m = PATRON_VISTA.exec(htmlCompleto)) !== null) {
  idsVistas.push(m[1]);
}
const router = fs.readFileSync(path.join(SRC, 'js3.html'), 'utf8');
const vistasRouter = [...router.matchAll(/VISTAS\.([a-z]+)\s*=/g)].map((x) => x[1]);
vistasRouter.forEach((vista) => {
  if (idsVistas.indexOf(vista) === -1) {
    errores.push('La vista "' + vista + '" está en el router pero no tiene sección #view-' + vista);
  }
});

if (errores.length) {
  console.error('\n✖ Verificación con errores:\n');
  errores.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
console.log('✔ Verificación OK · ' + revisados + ' bloques compilados · ' + vistasRouter.length + ' vistas conectadas');
