'use strict';
/* Admin-Login (Passwort nur als scrypt-Hash in ADMIN_PASSWORD_HASH), zweiter Faktor, Sitzung, Bremse
   und Unterschrift für die Pakete. */
const crypto = require('crypto'), { promisify } = require('util');
const { key } = require('./speicher'), scrypt = promisify(crypto.scrypt), DAUER = 8 * 3600;
const gleich = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const HASH = () => String(process.env.ADMIN_PASSWORD_HASH || '');

async function passwortStimmt(pw) {
  const [art, salz, soll] = HASH().split('$'); if (art !== 'scrypt' || !salz || !soll || typeof pw !== 'string') return false;
  const s = Buffer.from(soll, 'hex'); return gleich(s, await scrypt(pw.slice(0, 200), Buffer.from(salz, 'hex'), s.length));
}

/* ---------- Sitzung: unterschriebenes Cookie, 8 Stunden ---------- */
const sicher = () => !!process.env.VERCEL || process.env.HTTPS_AN === '1';
const NAME = () => (sicher() ? '__Host-' : '') + 'ayvo_markt';
const siegel = s => crypto.createHmac('sha256', key('sitzung')).update(s + HASH()).digest();
const cookie = (wert, alter) => `${NAME()}=${wert}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${alter}${sicher() ? '; Secure' : ''}`;
function sitzung(dauer = DAUER) { const p = [Date.now(), Date.now() + dauer * 1000, crypto.randomBytes(12).toString('base64url')].join('.'); return cookie(p + '.' + siegel(p).toString('base64url'), dauer); }
const abmelden = () => cookie('', 0);
function istAdmin(req, ab) {
  const c = String(req.headers.cookie || '').split(/;\s*/).find(x => x.startsWith(NAME() + '=')); if (!c || !HASH()) return false;
  const [seit, bis, z, s] = c.slice(NAME().length + 1).split('.'); if (!s || !(Number(bis) > Date.now()) || !(Number(seit) >= ab)) return false;
  return gleich(siegel([seit, bis, z].join('.')), Buffer.from(s, 'base64url'));
}

/* ---------- Zweiter Faktor (TOTP, RFC 6238, jede Authenticator-App) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(b) { let bits = '', o = ''; for (const x of b) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) o += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return o; }
function code(geheimHex, schritt) {
  const z = Buffer.alloc(8); z.writeBigUInt64BE(BigInt(schritt));
  const h = crypto.createHmac('sha1', Buffer.from(geheimHex, 'hex')).update(z).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const benutzt = new Map();
function codeStimmt(geheimHex, eingabe) {
  const e = String(eingabe || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(e)) return false;
  const t = Math.floor(Date.now() / 30e3);
  for (const s of [t, t - 1, t + 1]) if (gleich(Buffer.from(code(geheimHex, s)), Buffer.from(e))) { if ((benutzt.get(geheimHex) || 0) >= s) return false; benutzt.set(geheimHex, s); return true; }
  return false;
}
const neuesGeheimnis = () => crypto.randomBytes(20).toString('hex');

/* ---------- Bremse: höchstens n Mal je Zeitfenster (je Server-Instanz) ---------- */
const topf = new Map();
function zuViel(wer, n, ms) {
  const t = Date.now(); let e = topf.get(wer); if (!e || t > e.bis) topf.set(wer, e = { n: 0, bis: t + ms });
  if (topf.size > 20000) for (const [k, v] of topf) if (t > v.bis) topf.delete(k);
  return ++e.n > n;
}
/* Hinter einem eigenen Proxy (PROXY_AN=1) zählt der letzte Eintrag: den setzt der Proxy selbst, die davor kann jeder erfinden */
const vomProxy = req => process.env.PROXY_AN === '1' && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
const ip = req => (process.env.VERCEL && req.headers['x-real-ip']) || vomProxy(req) || req.socket?.remoteAddress || '?';

/* ---------- Unterschrift (Ed25519): damit kann das Ayvo-Gerät prüfen, dass ein Paket wirklich von hier kommt ---------- */
let paar = null;
function schluessel() {
  if (!paar) { const p = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), key('unterschrift')]), format: 'der', type: 'pkcs8' }); paar = { p, o: crypto.createPublicKey(p) }; }
  return paar;
}
const signText = (slug, v) => ['ayvo-addon', slug, v.version, v.sha256, v.groesse].join('\n');
const unterschreibe = (slug, v) => crypto.sign(null, Buffer.from(signText(slug, v)), schluessel().p).toString('base64');
const oeffentlich = () => schluessel().o.export({ type: 'spki', format: 'pem' });

module.exports = { passwortStimmt, sitzung, abmelden, istAdmin, base32, code, codeStimmt, neuesGeheimnis, zuViel, ip, unterschreibe, oeffentlich, signText, sha, eingerichtet: () => !!HASH() };
