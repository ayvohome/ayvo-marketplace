'use strict';
/* Prüft ein hochgeladenes Add-on-Paket (ZIP), bevor es gespeichert wird. Es wird nichts ausgeführt und nichts auf die Platte entpackt.
   Jede Datei wird im Speicher ausgepackt und mit Größe und Prüfsumme verglichen. */
const zlib = require('zlib');
const MAX = 4 * 1024 * 1024, MAX_OFFEN = 40 * 1024 * 1024, MAX_DATEIEN = 500;
const TEXT = new Set('js mjs cjs ts jsx tsx vue json html htm css md txt yaml yml toml ini xml svg py csv map lang po'.split(' ')), BINAER = new Set('png jpg jpeg webp gif ico woff woff2 ttf otf mp3 ogg wav glb'.split(' '));
const OHNE = new Set(['license', 'licence', 'readme', 'changelog', 'notice']);
const VERBOTEN = [['4d5a', 'Windows-Programm'], ['7f454c46', 'Linux-Programm'], ['feedface', 'Mac-Programm'], ['feedfacf', 'Mac-Programm'], ['cefaedfe', 'Mac-Programm'], ['cffaedfe', 'Mac-Programm'], ['cafebabe', 'Java- oder Mac-Programm'], ['504b0304', 'verschachteltes Archiv'], ['52617221', 'verschachteltes Archiv'], ['377abcaf', 'verschachteltes Archiv'], ['1f8b', 'verschachteltes Archiv'], ['0061736d', 'WebAssembly-Programm']];
const HINWEISE = [[/\beval\s*\(|new Function\s*\(/, 'baut Code zur Laufzeit (eval)'], [/child_process|subprocess|os\.system|\bspawn\s*\(/, 'startet andere Programme'], [/\bhttps?:\/\/(?!(www\.)?w3\.org|localhost|127\.)/, 'enthält Internet-Adressen'], [/document\.cookie|localStorage/, 'liest gespeicherte Browser-Daten']];
class PaketFehler extends Error { }
const nein = t => { throw new PaketFehler(t); };

function pruefeZip(b) {
  if (b.length > MAX) nein('Das Paket ist größer als 4 MB.');
  if (b.length < 22 || b.readUInt32LE(0) !== 0x04034b50) nein('Das ist keine gültige ZIP-Datei.');
  /* Ende-Eintrag muss genau am Schluss stehen, davor und dahinter darf nichts versteckt sein */
  let e = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (b.readUInt32LE(i) === 0x06054b50 && i + 22 + b.readUInt16LE(i + 20) === b.length) { e = i; break; }
  if (e < 0) nein('Die ZIP-Datei ist beschädigt oder hat angehängte Daten.');
  const n = b.readUInt16LE(e + 10), groesse = b.readUInt32LE(e + 12), start = b.readUInt32LE(e + 16);
  if (b.readUInt16LE(e + 4) || b.readUInt16LE(e + 6) || b.readUInt16LE(e + 8) !== n || n === 0xffff || start === 0xffffffff) nein('Diese ZIP-Art wird nicht unterstützt.');
  if (!n) nein('Die ZIP-Datei ist leer.');
  if (n > MAX_DATEIEN) nein(`Zu viele Dateien im Paket (höchstens ${MAX_DATEIEN}).`);
  if (start + groesse !== e) nein('Die ZIP-Datei ist beschädigt.');

  const namen = new Set(), bereiche = [], hinweise = new Set(), dateien = []; let p = start, offen = 0, manifest = null;
  for (let i = 0; i < n; i++) {
    if (p + 46 > e || b.readUInt32LE(p) !== 0x02014b50) nein('Die ZIP-Datei ist beschädigt.');
    const flags = b.readUInt16LE(p + 8), art = b.readUInt16LE(p + 10), crc = b.readUInt32LE(p + 16), zu = b.readUInt32LE(p + 20), auf = b.readUInt32LE(p + 24), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), kl = b.readUInt16LE(p + 32), modus = b.readUInt32LE(p + 38) >>> 16, lo = b.readUInt32LE(p + 42);
    if (p + 46 + nl + xl + kl > e) nein('Die ZIP-Datei ist beschädigt.');
    const roh = b.subarray(p + 46, p + 46 + nl); let name; try { name = new TextDecoder('utf-8', { fatal: true }).decode(roh); } catch { nein('Ein Dateiname im Paket enthält ungültige Zeichen.'); }
    p += 46 + nl + xl + kl;
    const zeig = name.replace(/[^\x20-\x7eäöüÄÖÜß]/g, '?').slice(0, 80);
    if (flags & 0x2041) nein('Verschlüsselte ZIP-Dateien sind nicht erlaubt.');
    const ordner = name.endsWith('/'), teile = (ordner ? name.slice(0, -1) : name).split('/');
    if (!name || name.length > 200 || /[\x00-\x1f\x7f\\:*?"<>|\u202a-\u202e\u2066-\u2069]/.test(name) || teile.some(t => !t || t === '.' || t === '..' || /[. ]$/.test(t))) nein(`Unerlaubter Dateiname: ${zeig}`);
    const klein = name.normalize('NFC').toLowerCase(); if (namen.has(klein)) nein(`Datei doppelt im Paket: ${zeig}`); namen.add(klein);
    const typ = modus & 0xf000; if (typ && typ !== 0x8000 && typ !== 0x4000) nein(`Verknüpfungen sind nicht erlaubt: ${zeig}`);

    /* Kopf vor den Daten muss zum Verzeichnis passen, sonst zeigen zwei Programme zwei verschiedene Inhalte */
    if (lo + 30 > start || b.readUInt32LE(lo) !== 0x04034b50) nein('Die ZIP-Datei ist beschädigt.');
    const lnl = b.readUInt16LE(lo + 26), ab = lo + 30 + lnl + b.readUInt16LE(lo + 28);
    if (!b.subarray(lo + 30, lo + 30 + lnl).equals(roh) || b.readUInt16LE(lo + 8) !== art || ab + zu > start) nein(`Widersprüchliche Angaben im Paket: ${zeig}`);
    bereiche.push([lo, ab + zu, flags & 8 ? 24 : 0]);
    if (ordner) { if (zu > 2 || auf) nein(`Ordner mit Inhalt: ${zeig}`); continue; }

    offen += auf; if (offen > MAX_OFFEN) nein('Das Paket ist entpackt größer als 40 MB.');
    const daten = b.subarray(ab, ab + zu); let inhalt;
    if (art === 0) inhalt = daten; else if (art === 8) try { inhalt = zlib.inflateRawSync(daten, { maxOutputLength: Math.max(1, auf) }); } catch { nein(`Datei lässt sich nicht entpacken: ${zeig}`); } else nein('Diese ZIP-Art wird nicht unterstützt.');
    if (inhalt.length !== auf || zlib.crc32(inhalt) !== crc) nein(`Prüfsumme stimmt nicht: ${zeig}`);

    /* Beifang vom Mac: harmlos, wird ignoriert */
    if ((teile[0] === '__MACOSX' || teile.at(-1) === '.DS_Store') && auf < 65536) continue;
    const letzter = teile.at(-1).toLowerCase(), end = letzter.includes('.') ? letzter.split('.').pop() : '';
    if (letzter.startsWith('.') || teile.some(t => t === 'node_modules' || t === '.git')) nein(`Versteckte Dateien, .git und node_modules bitte weglassen: ${zeig}`);
    if (!TEXT.has(end) && !BINAER.has(end) && !OHNE.has(letzter)) nein(`Dateityp nicht erlaubt: ${zeig}`);
    const hex = inhalt.subarray(0, 4).toString('hex'), boese = VERBOTEN.find(([m]) => hex.startsWith(m)); if (boese && !(boese[0] === '4d5a' && TEXT.has(end) && !inhalt.includes(0))) nein(`${boese[1]} gefunden: ${zeig}`);
    if (!BINAER.has(end)) {
      let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(inhalt); } catch { nein(`Keine echte Textdatei: ${zeig}`); }
      if (text.includes('\0')) nein(`Keine echte Textdatei: ${zeig}`);
      if (!OHNE.has(letzter) && !['md', 'txt'].includes(end)) for (const [r, t] of HINWEISE) if (r.test(text)) hinweise.add(t);
      if (name === 'ayvo-addon.json') { try { manifest = JSON.parse(text); } catch { nein('ayvo-addon.json ist kein gültiges JSON.'); } if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) nein('ayvo-addon.json muss ein Objekt sein.'); }
    }
    dateien.push({ name, groesse: auf });
  }
  if (p !== e) nein('Die ZIP-Datei ist beschädigt.');
  /* Lückenlos und ohne Überlappung: verhindert ZIP-Bomben und versteckte Daten */
  bereiche.sort((x, y) => x[0] - y[0]); let bis = 0, luft = 0;
  for (const [von, ende, extra] of bereiche) { if (von < bis || von > bis + luft) nein('Im Paket sind versteckte oder überlappende Daten.'); bis = ende; luft = extra; }
  if (start > bis + luft) nein('Im Paket sind versteckte Daten.');
  if (!dateien.length) nein('Im Paket sind keine Dateien.');
  return { anzahl: dateien.length, offen, manifest, hinweise: [...hinweise] };
}

/* Bilder: nur echte PNG, JPG und WebP, erkannt am Inhalt und nicht am Namen. SVG nie, das kann Code enthalten. */
function bildArt(b) {
  if (b.length > 24 && b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (b.length > 24 && b.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (b.length > 24 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
module.exports = { pruefeZip, bildArt, PaketFehler, MAX };
