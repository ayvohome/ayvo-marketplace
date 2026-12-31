'use strict';
/* Baut aus addons/ die fertigen Pakete: node scripts/pakete-bauen.js [--pruefen]
   Ergebnis unter pakete/: je Add-on ein ZIP, dazu pakete.json mit allen Angaben und Prüfsummen. Gleicher Code ergibt immer dasselbe ZIP.
   --pruefen baut nur im Speicher und meldet, wenn pakete/ nicht zum Code passt. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), Z = require('../src/zip'), X = require('../src/addons'), KATALOG = require('../addons/katalog');
const R = path.join(__dirname, '..'), AN = path.join(R, 'addons'), ZIEL = path.join(R, 'pakete'), PRUEFEN = process.argv.includes('--pruefen'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/* Diese drei sind schon ausgeliefert und bleiben, wie sie sind: eigene Dateien, keine gemeinsamen Teile */
const EIGEN = a => a.bild === null;
const HTML = (name, extra) => `<!DOCTYPE html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(name)}</title>\n<link rel="stylesheet" href="ayvo.css">\n<link rel="stylesheet" href="gemeinsam.css">\n<link rel="stylesheet" href="stil.css">\n</head>\n<body>\n<main id="app"></main>\n<script src="ayvo.js"></script>\n<script src="gemeinsam.js"></script>\n${extra.map(e => `<script src="${e}"></script>\n`).join('')}<script src="app.js"></script>\n</body>\n</html>\n`;
const svg = b => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#f1f3f8"/><stop offset="1" stop-color="#d5dbe7"/></linearGradient></defs>${b}</svg>\n`;

function zip(dateien) {
  const teile = [], verz = []; let pos = 0;
  for (const [name, inhalt] of dateien) {
    const n = Buffer.from(name), z = zlib.deflateRawSync(inhalt, { level: 9 }), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x800, 6); l.writeUInt16LE(8, 8); l.writeUInt16LE(0x21, 12); l.writeUInt32LE(zlib.crc32(inhalt), 14); l.writeUInt32LE(z.length, 18); l.writeUInt32LE(inhalt.length, 22); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(0x0314, 4); l.copy(c, 6, 4, 30); c.writeUInt32LE((0o100644 << 16) >>> 0, 38); c.writeUInt32LE(pos, 42); teile.push(l, n, z); verz.push(c, n); pos += 30 + n.length + z.length;
  }
  const v = Buffer.concat(verz), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(dateien.length, 8); e.writeUInt16LE(dateien.length, 10); e.writeUInt32LE(v.length, 12); e.writeUInt32LE(pos, 16); return Buffer.concat([...teile, v, e]);
}
function dateien(a) {
  const o = path.join(AN, a.slug), l = new Map(fs.readdirSync(o).map(n => [n, fs.readFileSync(path.join(o, n))]));
  if (!EIGEN(a)) {
    const extra = [...l.keys()].filter(n => n.endsWith('.js') && n !== 'app.js'); if (!l.has('stil.css')) l.set('stil.css', Buffer.from('/* Nur gemeinsamer Stil */\n'));
    for (const n of ['gemeinsam.js', 'gemeinsam.css']) l.set(n, fs.readFileSync(path.join(AN, '_teile', n)));
    l.set('index.html', Buffer.from(HTML(a.name, extra))); l.set('bild.svg', Buffer.from(svg(a.bild)));
    l.set('ayvo-addon.json', Buffer.from(JSON.stringify({ version: a.version, start: 'index.html', bild: 'bild.svg', rechte: a.rechte }) + '\n'));
  }
  return [...l].sort((x, y) => x[0] < y[0] ? -1 : 1);
}
const aus = [], gesehen = new Set(); let schlecht = 0; const meckere = t => { console.error(t); schlecht++; };
if (!PRUEFEN) fs.mkdirSync(path.join(ZIEL, 'bilder'), { recursive: true });
for (const a of KATALOG) {
  if (gesehen.has(a.slug)) meckere('Doppelt: ' + a.slug); gesehen.add(a.slug);
  const { name, kurz, text, kategorie, farbe, symbol, rechte, version, neu, slug } = a, f = X.felder({ name, kurz, text, kategorie, farbe, symbol, rechte });
  if (f.name !== name || f.kurz !== kurz || f.text !== text || f.rechte.join() !== Object.keys(X.RECHTE).filter(r => rechte.includes(r)).join()) meckere('Angaben zu lang oder falsch: ' + slug);
  const datei = `${slug}-${version}.zip`, b = zip(dateien(a)), p = Z.pruefeZip(b), hinweise = p.hinweise; if (p.manifest?.version !== version || [...(p.manifest.rechte || [])].sort().join() !== [...rechte].sort().join()) meckere('Paket passt nicht zum Katalog: ' + slug);
  const alt = path.join(ZIEL, datei); if (PRUEFEN) { if (!fs.existsSync(alt) || sha(fs.readFileSync(alt)) !== sha(b)) meckere('Veraltet, bitte neu bauen: ' + datei); } else fs.writeFileSync(alt, b);
  const bild = n => fs.existsSync(path.join(ZIEL, 'bilder', n)) ? { datei: n, sha256: sha(fs.readFileSync(path.join(ZIEL, 'bilder', n))) } : null;
  aus.push({ slug, name, kurz, text, kategorie, farbe, symbol, rechte: f.rechte, empfohlen: !!a.empfohlen, version, neu, datei, groesse: b.length, sha256: sha(b), icon: bild(slug + '.png'), bilder: [bild(slug + '-1.webp')].filter(Boolean) });
}
const j = JSON.stringify(aus, null, 1) + '\n', J = path.join(ZIEL, 'pakete.json');
if (PRUEFEN) { if (fs.readFileSync(J, 'utf8') !== j) meckere('pakete.json ist veraltet'); } else { fs.writeFileSync(J, j); for (const n of fs.readdirSync(ZIEL)) if (n.endsWith('.zip') && !aus.some(a => a.datei === n)) fs.rmSync(path.join(ZIEL, n)); }
console.log(schlecht ? schlecht + ' Problem(e)' : `${aus.length} Pakete, ${Math.round(aus.reduce((n, a) => n + a.groesse, 0) / 1024)} KB`); process.exit(schlecht ? 1 : 0);
