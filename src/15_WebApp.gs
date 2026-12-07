/**
 * Render del Web App: plantilla index.html + parciales de estilos, vistas y JS.
 */

function renderizarUI_() {
  var plantilla = HtmlService.createTemplateFromFile('index');
  plantilla.version = APP.version;
  return plantilla.evaluate()
    .setTitle(APP.nombre + ' · ALKOSTO 2027')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(nombre) {
  return HtmlService.createHtmlOutputFromFile(nombre).getContent();
}
