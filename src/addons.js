'use strict';
/* Felder eines Add-ons, erlaubte Werte und die sechs Beispiele zum Start */
const crypto = require('crypto');
const KATEGORIEN = { licht: 'Licht', klima: 'Klima', energie: 'Energie', sicherheit: 'Sicherheit', medien: 'Medien', design: 'Designs', alltag: 'Alltag', werkzeug: 'Werkzeuge' };
const RECHTE = { geraete_lesen: 'Geräte und Räume sehen', geraete_steuern: 'Geräte steuern', automationen: 'Automationen anlegen und ändern', internet: 'Ins Internet gehen', mitteilungen: 'Mitteilungen anzeigen', mikrofon: 'Mikrofon benutzen', kamera: 'Kamerabilder sehen', anzeige: 'Aussehen der Oberfläche ändern' };
const FARBEN = ['blau', 'gruen', 'lila', 'rosa', 'orange', 'tuerkis', 'grau'], SYMBOLE = ['puzzle', 'licht', 'klima', 'energie', 'schild', 'musik', 'uhr', 'kalender', 'wolke', 'design', 'werkzeug'];
const STATUS = ['entwurf', 'live', 'versteckt'];
class Halt extends Error { constructor(status, text) { super(text); this.status = status; } }

const zeile = (s, n) => String(s ?? '').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, n);
const absatz = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const PRUEF = {
  name: v => zeile(v, 40) || wirf('Bitte einen Namen eingeben.'),
  kurz: v => zeile(v, 80), text: v => absatz(v, 5000), entwickler: v => zeile(v, 40) || 'Ayvo',
  kategorie: v => typeof v === 'string' && Object.hasOwn(KATEGORIEN, v) ? v : wirf('Diese Kategorie gibt es nicht.'),
  farbe: v => FARBEN.includes(v) ? v : wirf('Diese Farbe gibt es nicht.'), symbol: v => SYMBOLE.includes(v) ? v : wirf('Dieses Symbol gibt es nicht.'),
  rechte: v => Array.isArray(v) ? Object.keys(RECHTE).filter(r => v.includes(r)) : wirf('Rechte müssen eine Liste sein.'),
  status: v => STATUS.includes(v) ? v : wirf('Diesen Status gibt es nicht.'), empfohlen: v => v === true,
};
function wirf(t) { throw new Halt(400, t); }
function felder(o) { const r = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) wirf('Ungültige Anfrage.'); for (const k of Object.keys(PRUEF)) if (Object.hasOwn(o, k)) r[k] = PRUEF[k](o[k]); return r; }
const neueId = () => crypto.randomBytes(9).toString('hex');
function slug(name, liste) {
  const b = name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-$/, '') || 'addon';
  let s = b; for (let i = 2; liste.some(a => a.slug === s); i++) s = b + '-' + i; return s;
}
const leer = () => ({ kurz: '', text: '', kategorie: 'werkzeug', entwickler: 'Ayvo', farbe: 'blau', symbol: 'puzzle', rechte: [], status: 'entwurf', empfohlen: false, beispiel: false, icon: null, bilder: [], versionen: [], downloads: 0 });
function neu(o, liste) { const f = felder({ name: '', ...o }), t = new Date().toISOString(); return { id: neueId(), slug: slug(f.name, liste), ...leer(), ...f, erstellt: t, geaendert: t }; }

const VERSION = /^\d{1,4}\.\d{1,4}(\.\d{1,4})?$/;
const hoeher = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

/* So sieht ein Add-on nach außen aus: keine internen Dateinamen, nur Live-Einträge */
function nachAussen(a, basis = '') {
  const v = a.versionen[0];
  return { slug: a.slug, name: a.name, kurz: a.kurz, text: a.text, kategorie: a.kategorie, entwickler: a.entwickler, rechte: a.rechte, beispiel: a.beispiel, empfohlen: a.empfohlen, downloads: a.downloads,
    icon: a.icon ? `${basis}/bild/${a.icon.slice(5)}` : null, bilder: a.bilder.map(b => `${basis}/bild/${b.slice(5)}`),
    version: v ? { version: v.version, neu: v.neu, groesse: v.groesse, sha256: v.sha256, unterschrift: v.unterschrift, am: v.am, download: `${basis}/api/v1/addons/${a.slug}/download` } : null };
}

const BEISPIELE = [
  ['Lichtwecker', 'Weckt dich mit langsam heller werdendem Licht.', 'licht', 'orange', 'licht', ['geraete_lesen', 'geraete_steuern', 'automationen'], true],
  ['Stromblick', 'Zeigt, was gerade wie viel Strom braucht.', 'energie', 'gruen', 'energie', ['geraete_lesen']],
  ['Klimaplan', 'Heizt nur die Räume, in denen jemand ist.', 'klima', 'blau', 'klima', ['geraete_lesen', 'geraete_steuern', 'automationen']],
  ['Urlaubsmodus', 'Schaltet Lichter so, als wäre jemand zu Hause.', 'sicherheit', 'lila', 'schild', ['geraete_lesen', 'geraete_steuern', 'automationen']],
  ['Nachtblau', 'Ein ruhiges, dunkles Design für die Oberfläche.', 'design', 'tuerkis', 'design', ['anzeige']],
  ['Müllkalender', 'Erinnert abends, welche Tonne raus muss.', 'alltag', 'rosa', 'kalender', ['mitteilungen']],
];
const beispiele = () => BEISPIELE.map(([name, kurz, kategorie, farbe, symbol, rechte, empfohlen], i) => ({ id: 'beispiel' + (i + 1), slug: slug(name, []), ...leer(), name, kurz, kategorie, farbe, symbol, rechte, empfohlen: !!empfohlen, beispiel: true, status: 'live',
  text: kurz + '\n\nDas ist ein Beispiel, damit du siehst, wie ein Add-on im Marketplace aussieht. Es gibt dazu noch kein Paket.', erstellt: '2026-12-26T09:00:00.000Z', geaendert: '2026-12-26T09:00:00.000Z' }));
module.exports = { KATEGORIEN, RECHTE, FARBEN, SYMBOLE, STATUS, VERSION, Halt, felder, zeile, absatz, neu, hoeher, nachAussen, beispiele };
