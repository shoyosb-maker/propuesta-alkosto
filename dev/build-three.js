/**
 * Empaqueta three.js + addons (OrbitControls, EffectComposer, RenderPass,
 * UnrealBloomPass) en src/vendor-three.html para que el HMI funcione sin CDN.
 *
 *   node dev/build-three.js
 *
 * Requiere una instalación de `three` y `esbuild` accesible:
 *   - node_modules/ del proyecto, o
 *   - la ruta indicada en THREE_DIR (carpeta que contiene node_modules/three
 *     y node_modules/esbuild).
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SALIDA = path.join(RAIZ, 'src', 'vendor-three.html');
const ENTRADA = path.join(__dirname, 'three-entry.js');

function resolverDependencias() {
  const candidatos = [
    RAIZ,
    process.env.THREE_DIR || ''
  ].filter(Boolean);

  for (const base of candidatos) {
    const moduloThree = path.join(base, 'node_modules', 'three', 'package.json');
    const moduloEsbuild = path.join(base, 'node_modules', 'esbuild', 'package.json');
    if (fs.existsSync(moduloThree) && fs.existsSync(moduloEsbuild)) {
      return {
        esbuild: require(path.join(base, 'node_modules', 'esbuild')),
        nodePaths: [path.join(base, 'node_modules'), path.join(base, 'node_modules', 'three', 'examples', 'jsm')],
        version: JSON.parse(fs.readFileSync(moduloThree, 'utf8')).version
      };
    }
  }
  throw new Error('No se encontró three + esbuild. Instálalos con npm o define THREE_DIR.');
}

const { esbuild, nodePaths, version } = resolverDependencias();

const resultado = esbuild.buildSync({
  entryPoints: [ENTRADA],
  bundle: true,
  format: 'iife',
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
  write: false,
  nodePaths,
  absWorkingDir: RAIZ,
  loader: { '.js': 'jsx' },
  logLevel: 'silent'
});

const codigo = resultado.outputFiles[0].text;
if (/<\/script/i.test(codigo)) {
  throw new Error('El paquete de three.js contiene "</script" y no se puede incrustar');
}

const cabecera = [
  '<script>',
  '/* three.js r' + version + ' + addons (OrbitControls, EffectComposer, RenderPass,',
  '   UnrealBloomPass) empaquetado con esbuild. Licencia MIT:',
  '   https://github.com/mrdoob/three.js/blob/dev/LICENSE',
  '   Generado por dev/build-three.js · no editar a mano. */'
].join('\n');

fs.writeFileSync(SALIDA, cabecera + '\n' + codigo + '\n</script>\n', 'utf8');
console.log('✔ src/vendor-three.html · three r' + version + ' · ' +
  Math.round(Buffer.byteLength(codigo) / 1024) + ' KB');
