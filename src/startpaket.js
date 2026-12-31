'use strict';
/* Add-ons, die der Marketplace selbst mitbringt (pakete/, gebaut mit scripts/pakete-bauen.js).
   Sie werden beim ersten Aufruf eingetragen und hier unterschrieben, also mit dem Schlüssel dieses Servers.
   Vorsicht mit dem, was das Team von Hand gemacht hat:
   - ein Add-on, das im Admin gelöscht wurde, kommt nicht wieder
   - eigene Texte, Bilder und höhere Versionen bleiben, nur Leeres wird gefüllt
   Die Dateien bleiben im Ordner und heißen nach ihrer Prüfsumme, darum wird nichts in den Speicher kopiert. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const A = require('./auth'), X = require('./addons'), Z = require('./zip'), LISTE = require('../pakete/pakete.json'), ORT = path.join(__dirname, '..', 'pakete');
const summe = b => crypto.createHash('sha256').update(b).digest('hex'), name = (art, hex) => `${art}/${Buffer.from(hex, 'hex').toString('base64url').slice(0, 22)}`;
const DATEIEN = new Map(), STAND = summe(JSON.stringify(LISTE)).slice(0, 16);
for (const a of LISTE) { DATEIEN.set(name('paket', a.sha256), [a.datei, a.sha256]); for (const b of [a.icon, ...a.bilder].filter(Boolean)) DATEIEN.set(name('bild', b.sha256), ['bilder/' + b.datei, b.sha256]); }

const gehoert = n => DATEIEN.has(n);
/* Nur Namen aus pakete.json, und nur wenn der Inhalt noch zur Prüfsumme passt */
async function lies(n) { const x = DATEIEN.get(n); if (!x) return null; const b = await fs.promises.readFile(path.join(ORT, x[0])).catch(() => null); return b && summe(b) === x[1] ? b : null; }

const offen = d => d.startpaket?.stand !== STAND;
async function trageEin(d) {
  if (!offen(d)) return; const war = d.startpaket?.slugs || [], t = new Date().toISOString(); let neu = 0, frisch = 0;
  d.addons = d.addons.filter(a => !(a.beispiel && !a.versionen.length && /^beispiel\d$/.test(a.id) && a.erstellt === a.geaendert));
  for (const p of LISTE) {
    let a = d.addons.find(x => x.slug === p.slug); if (!a && war.includes(p.slug)) continue;
    const b = await lies(name('paket', p.sha256)); if (!b) { console.error('[startpaket] beschädigt:', p.datei); continue; }
    if (!a) { a = { ...X.neu({ name: p.name, kurz: p.kurz, text: p.text, kategorie: p.kategorie, farbe: p.farbe, symbol: p.symbol, rechte: p.rechte, status: 'live' }, d.addons), slug: p.slug }; d.addons.push(a); neu++; }
    /* Die Datei einer älteren mitgelieferten Version gibt es nach einem Update nicht mehr */
    a.versionen = a.versionen.filter(v => !v.mitgeliefert || gehoert(v.datei));
    if (!a.versionen[0] || X.hoeher(p.version, a.versionen[0].version)) {
      const g = Z.pruefeZip(b), v = { version: p.version, neu: p.neu, groesse: b.length, sha256: p.sha256, am: t, anzahl: g.anzahl, hinweise: g.hinweise, datei: name('paket', p.sha256), mitgeliefert: true }; v.unterschrift = A.unterschreibe(a.slug, v);
      a.versionen.unshift(v); a.versionen.length = Math.min(a.versionen.length, 5); a.beispiel = false; a.geaendert = t; a.rechte = Object.keys(X.RECHTE).filter(r => a.rechte.includes(r) || p.rechte.includes(r)); frisch++;
    }
    /* Mitgelieferte Bilder gehen mit der Zeit, eigene bleiben */
    const eigen = n => n && (!(a.mitBild || []).includes(n) || gehoert(n)), icon = p.icon && name('bild', p.icon.sha256), bilder = p.bilder.map(x => name('bild', x.sha256));
    if (!eigen(a.icon)) a.icon = icon || null; a.bilder = a.bilder.filter(eigen); if (!a.bilder.length) a.bilder = bilder; a.mitBild = [icon, ...bilder].filter(Boolean);
    if (!a.kurz) a.kurz = p.kurz; if (!a.text) a.text = p.text;
  }
  if (!d.addons.some(a => a.empfohlen)) { const e = d.addons.find(a => a.slug === LISTE.find(p => p.empfohlen)?.slug); if (e) e.empfohlen = true; }
  d.startpaket = { stand: STAND, slugs: [...new Set([...war, ...LISTE.map(p => p.slug)])] };
  if (neu || frisch) d.log.push({ am: t, wer: 'system', was: `Mitgelieferte Add-ons: ${neu} neu, ${frisch - neu} aktualisiert` });
}
module.exports = { gehoert, lies, offen, trageEin, LISTE };
