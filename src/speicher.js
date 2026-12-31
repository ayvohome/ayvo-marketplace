'use strict';
/* Speicher. Alle Angaben liegen in einer verschlüsselten Datei (AES-256-GCM), Pakete und Bilder einzeln daneben.
   Auf Vercel im privaten Blob-Speicher, sonst unter data/. APP_SECRET nie ändern, sonst sind die Daten weg. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data'), WURZEL = 'ayvo-marketplace/', DB = 'daten.enc';
const imBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN, blob = () => global.__blobTest || require('@vercel/blob');

let geheim = null;
function secret() {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;
  if (process.env.VERCEL) throw new Error('APP_SECRET fehlt');
  if (geheim) return geheim;
  const f = path.join(DIR, 'secret.key');
  try { return (geheim = fs.readFileSync(f, 'utf8').trim()); } catch { }
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); geheim = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, geheim, { mode: 0o600 }); return geheim;
}
const key = zweck => Buffer.from(crypto.hkdfSync('sha256', secret(), 'ayvo-marketplace', zweck, 32));
function zu(o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key('daten'), iv), d = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); }
function auf(b) { const d = crypto.createDecipheriv('aes-256-gcm', key('daten'), b.subarray(0, 12), { authTagLength: 16 }); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); }

/* Ungepackt laden: bei gepackten Antworten beginnt die Kennung (ETag) mit W/, damit lehnt der Blob-Speicher das Schreiben ab */
async function liesRoh(name) {
  if (!imBlob()) { try { return { b: fs.readFileSync(path.join(DIR, name)) }; } catch (e) { if (e.code === 'ENOENT') return { b: null }; throw e; } }
  const r = await blob().get(WURZEL + name, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
  if (!r || r.statusCode !== 200) return { b: null };
  return { b: Buffer.from(await new Response(r.stream).arrayBuffer()), etag: String(r.blob.etag || '').replace(/^W\//, '') };
}
async function schreibRoh(name, b, wahl = {}) {
  if (imBlob()) return void await blob().put(WURZEL + name, b, { access: 'private', addRandomSuffix: false, contentType: 'application/octet-stream', allowOverwrite: false, ...wahl });
  const f = path.join(DIR, name); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f + '.neu', b, { mode: 0o600 }); fs.renameSync(f + '.neu', f);
}

const start = () => ({ addons: [], einstellungen: {}, zweifaktor: null, sitzungAb: 0, log: [] });
let cache = null, zeit = 0;
async function lies() { const { b, etag } = await liesRoh(DB); cache = { ...start(), ...(b ? auf(b) : {}) }; zeit = Date.now(); return { d: cache, etag }; }
const hole = frisch => !frisch && cache && Date.now() - zeit < 30e3 ? Promise.resolve(cache) : lies().then(x => x.d);

/* Ändern: frisch lesen, ändern, nur schreiben wenn inzwischen niemand anders geschrieben hat (sonst noch mal) */
let reihe = Promise.resolve();
function aendere(fn) {
  const lauf = reihe.then(async () => {
    for (let i = 0; ; i++) {
      const s = await lies(), d = structuredClone(s.d), erg = await fn(d);
      d.log = d.log.slice(-300);
      try { await schreibRoh(DB, zu(d), { cacheControlMaxAge: 60, ...(s.etag ? { allowOverwrite: true, ifMatch: s.etag } : {}) }); cache = d; zeit = Date.now(); return erg; }
      catch (e) { if (i > 4 || !/precondition|etag|already exists/i.test(e.name + e.message)) throw e; await new Promise(f => setTimeout(f, 100 + Math.random() * 400 * i)); }
    }
  });
  reihe = lauf.catch(() => { }); return lauf;
}

/* Pakete und Bilder: Namen vergibt nur der Server (Zufall), nie der Hochladende */
const DATEI = /^(paket|bild)\/[A-Za-z0-9_-]{22}$/;
const pruefe = n => { if (!DATEI.test(n)) throw new Error('Dateiname'); return n; };
async function legeAb(art, b) { const n = pruefe(art + '/' + crypto.randomBytes(16).toString('base64url')); await schreibRoh(n, b); return n; }
/* Mitgelieferte Dateien liegen fest im Ordner pakete/ und werden nie gelöscht */
const fest = () => require('./startpaket');
const holeDatei = async n => fest().gehoert(pruefe(n)) ? fest().lies(n) : (await liesRoh(n)).b;
async function loesche(namen) {
  for (const n of namen.filter(n => n && !fest().gehoert(n))) try { pruefe(n); imBlob() ? await blob().del(WURZEL + n) : fs.rmSync(path.join(DIR, n), { force: true }); } catch (e) { console.error('[loeschen]', e.message); }
}
module.exports = { hole, aendere, key, legeAb, holeDatei, loesche };
