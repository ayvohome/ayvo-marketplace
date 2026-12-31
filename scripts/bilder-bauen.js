'use strict';
/* Macht aus den Zeichen der Add-ons die Symbole für den Store (PNG, 256 Punkte, durchsichtig).
   Braucht Playwright (nicht Teil des Projekts): NODE_PATH=$(npm root -g) node scripts/bilder-bauen.js, danach scripts/pakete-bauen.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), AN = path.join(__dirname, '..', 'addons'), ZIEL = path.join(__dirname, '..', 'pakete', 'bilder');
const W = '<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#f1f3f8"/><stop offset="1" stop-color="#d5dbe7"/></linearGradient></defs>';
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 256, height: 256 } }); fs.mkdirSync(ZIEL, { recursive: true });
  for (const a of require('../addons/katalog')) {
    const o = path.join(AN, a.slug), eigen = a.bild === null && fs.readFileSync(path.join(o, fs.readdirSync(o).find(n => n.endsWith('.svg'))), 'utf8');
    await p.setContent(`<body style="margin:0">${(eigen || `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${W}${a.bild}</svg>`).replace('<svg ', '<svg width="256" height="256" ')}`);
    await p.screenshot({ path: path.join(ZIEL, a.slug + '.png'), omitBackground: true });
  }
  await b.close();
})();
