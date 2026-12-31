'use strict';
/* =====================================================================
   Ayvo Marketplace, Server-Logik (lokal über server.js, auf Vercel über api/index.js)
   Öffentlich:  /  /addon/<slug>  /bild/<name>  /api/v1/addons  /api/v1/schluessel
   Admin:       /admin mit /api/admin/...   (Passwort, auf Wunsch zweiter Faktor)
   Zentrale:    /api/panel/...              (vom zentralen Panel unterschrieben)
   Admin und Zentrale benutzen dieselbe Verwaltung, darum ist alles immer gleich.
   ===================================================================== */
const S = require('./speicher'), A = require('./auth'), X = require('./addons'), Z = require('./zip'), H = require('./seiten'), P = require('./startpaket');
const { createZentrale } = require('./zentrale'), { P: ICONS } = require('./icons'), VERSION = require('../package.json').version;
const { Halt } = X, PANEL = [process.env.AYVO_PANEL_KEY, require('../panel-schluessel.json').oeffentlich].filter(Boolean).join(','), ZENTRALE = createZentrale({ ziel: 'marketplace', schluessel: PANEL });
const MAX_VERSIONEN = 5, MAX_ADDONS = 300, MAX_SPEICHER = 600e6;

const KOPF = {
  'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
};
function sende(res, status, body, extra = {}) { res.statusCode = status; for (const [k, v] of Object.entries({ ...KOPF, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...extra })) res.setHeader(k, v); res.end(body); }
const json = (res, status, o, extra) => sende(res, status, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8', ...extra });
const KURZ = { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' };

async function rohBody(req, grenze) {
  if (Number(req.headers['content-length']) > grenze) throw new Halt(413, 'Die Datei ist zu groß.');
  let v; try { v = req.body; } catch { throw new Halt(400, 'Ungültige Anfrage.'); }
  if (v !== undefined && v !== null) { const b = Buffer.isBuffer(v) ? v : Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)); if (b.length > grenze) throw new Halt(413, 'Die Datei ist zu groß.'); return b; }
  const teile = []; let n = 0; for await (const c of req) { n += c.length; if (n > grenze) throw new Halt(413, 'Die Datei ist zu groß.'); teile.push(c); } return Buffer.concat(teile);
}
const alsJson = b => { try { const o = JSON.parse(b.toString('utf8') || '{}'); if (o && typeof o === 'object') return o; } catch { } throw new Halt(400, 'Kein gültiges JSON.'); };
const jetzt = () => new Date().toISOString();

/* ---------- Downloads zählen: gesammelt, damit nicht jeder Klick den Speicher beschreibt ---------- */
const zaehler = new Map(), gesehen = new Set(); let letzteSpuelung = Date.now();
const einrechnen = (d, z) => { for (const [id, n] of z) { const a = d.addons.find(x => x.id === id); if (a) a.downloads += n; } };
async function zaehle(a, ip) {
  const k = A.sha(ip + a.id + jetzt().slice(0, 10)); if (gesehen.has(k)) return; if (gesehen.size > 20000) gesehen.clear(); gesehen.add(k);
  zaehler.set(a.id, (zaehler.get(a.id) || 0) + 1);
  if (Date.now() - letzteSpuelung > 3600e3) { letzteSpuelung = Date.now(); await aendere(() => { }).catch(e => console.error('[zaehlen]', e.message)); }
}
async function aendere(fn) { const vorher = new Map(zaehler), r = await S.aendere(async d => { const e = await fn(d); einrechnen(d, vorher); return e; }); for (const [k, n] of vorher) { const rest = zaehler.get(k) - n; rest > 0 ? zaehler.set(k, rest) : zaehler.delete(k); } return r; }

/* Mitgelieferte Add-ons eintragen: einmal je Start prüfen, nur bei neuem Stand schreiben. Klappt es nicht, läuft der Store trotzdem. */
let fertigAb = 0, laeuft = null;
function mitgeliefert() {
  if (Date.now() < fertigAb) return; return laeuft ||= (async () => {
    try { if (P.offen(await S.hole(true))) await aendere(P.trageEin); fertigAb = Infinity; } catch (e) { fertigAb = Date.now() + 60e3; console.error('[startpaket]', e.message); } finally { laeuft = null; }
  })();
}

function paketAntwort(res, a, v, b) {
  if (!b || A.sha(b) !== v.sha256) throw new Halt(502, 'Das Paket ist beschädigt und wird nicht ausgeliefert.');
  sende(res, 200, b, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${a.slug}-${v.version}.zip"`, 'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Ayvo-SHA256': v.sha256, 'X-Ayvo-Unterschrift': v.unterschrift });
}
async function bildAntwort(res, d, name, alle) {
  const n = 'bild/' + name, a = d.addons.find(x => x.icon === n || x.bilder.includes(n)); if (!a || !alle && a.status !== 'live') throw new Halt(404, 'Nicht gefunden.');
  const b = await S.holeDatei(n), art = b && Z.bildArt(b); if (!art) throw new Halt(404, 'Nicht gefunden.');
  sende(res, 200, b, { 'Content-Type': art, 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': alle ? 'private, max-age=600' : 'public, max-age=86400, s-maxage=86400' });
}

/* ---------- Verwaltung: gleich für Admin und Zentrale ---------- */
async function verwaltung(req, res, url, weg, body, wer) {
  const M = req.method, notiere = (d, was) => d.log.push({ am: jetzt(), wer, was }), finde = (d, id) => d.addons.find(a => a.id === id) || (() => { throw new Halt(404, 'Dieses Add-on gibt es nicht.'); })();
  const aus = d => ({ addons: d.addons, kategorien: X.KATEGORIEN, rechte: X.RECHTE, farben: X.FARBEN, symbole: X.SYMBOLE, status: X.STATUS });
  if (M === 'GET' && weg === 'addons') return json(res, 200, { ok: true, ...aus(await S.hole(true)) });
  if (M === 'GET' && weg === 'uebersicht') { const d = await S.hole(true), z = s => d.addons.filter(a => a.status === s).length; return json(res, 200, { ok: true, version: VERSION, live: z('live'), entwurf: z('entwurf'), versteckt: z('versteckt'), downloads: d.addons.reduce((n, a) => n + a.downloads, 0), wartung: !!d.einstellungen.wartung }); }
  if (M === 'GET' && weg === 'einstellungen') return json(res, 200, { ok: true, einstellungen: { titel: '', text: '', hinweis: '', wartung: false, ...(await S.hole(true)).einstellungen } });
  if (M === 'PUT' && weg === 'einstellungen') {
    const o = alsJson(body), e = { titel: X.zeile(o.titel, 60), text: X.zeile(o.text, 200), hinweis: X.zeile(o.hinweis, 160), wartung: o.wartung === true };
    await aendere(d => { d.einstellungen = e; notiere(d, 'Einstellungen geändert' + (e.wartung ? ', Wartung an' : '')); }); return json(res, 200, { ok: true, einstellungen: e });
  }
  if (M === 'POST' && weg === 'addons') {
    const o = alsJson(body), a = await aendere(d => { if (d.addons.length >= MAX_ADDONS) throw new Halt(400, 'Es sind schon sehr viele Add-ons da. Bitte erst alte löschen.'); const n = X.neu({ ...o, status: 'entwurf' }, d.addons); d.addons.unshift(n); notiere(d, `Angelegt: ${n.name}`); return n; });
    return json(res, 200, { ok: true, addon: a });
  }
  if (M === 'DELETE' && weg === 'beispiele') { await aendere(d => { d.addons = d.addons.filter(a => !(a.beispiel && !a.versionen.length)); notiere(d, 'Beispiele gelöscht'); }); return json(res, 200, { ok: true }); }
  const bild = /^bild\/([\w-]{22})$/.exec(weg); if (M === 'GET' && bild) return bildAntwort(res, await S.hole(true), bild[1], true);

  const m = /^addons\/([a-z0-9]{8,20})(?:\/(datei|icon|bilder)(?:\/([\w.-]{1,40}))?)?$/.exec(weg); if (!m) throw new Halt(404, 'Unbekannt.');
  const [, id, teil, extra] = m, fertig = a => json(res, 200, { ok: true, addon: a });
  if (!teil && M === 'PATCH') {
    const f = X.felder(alsJson(body));
    return fertig(await aendere(d => { const a = finde(d, id), alt = a.status; Object.assign(a, f, { geaendert: jetzt() }); if (f.empfohlen) for (const b of d.addons) if (b !== a) b.empfohlen = false; notiere(d, `Geändert: ${a.name}` + (alt !== a.status ? `, Status ${a.status}` : '')); return a; }));
  }
  if (!teil && M === 'DELETE') { const a = await aendere(d => { const x = finde(d, id); d.addons = d.addons.filter(y => y !== x); notiere(d, `Gelöscht: ${x.name}`); return x; }); await S.loesche([a.icon, ...a.bilder, ...a.versionen.map(v => v.datei)]); return json(res, 200, { ok: true }); }

  if (teil === 'datei' && M === 'POST' && !extra) {
    const version = String(url.searchParams.get('version') || ''), neu = X.absatz(url.searchParams.get('neu'), 1000); if (!X.VERSION.test(version)) throw new Halt(400, 'Bitte eine Version wie 1.0 oder 1.2.3 angeben.');
    const passt = d => { const a = finde(d, id); if (a.versionen[0] && !X.hoeher(version, a.versionen[0].version)) throw new Halt(400, `Die Version muss höher sein als ${a.versionen[0].version}.`); if (d.addons.reduce((n, x) => n + x.versionen.reduce((s, v) => s + v.groesse, 0), 0) + body.length > MAX_SPEICHER) throw new Halt(507, 'Der Speicher ist voll. Bitte alte Versionen löschen.'); return a; };
    passt(await S.hole(true));
    let p; try { p = Z.pruefeZip(body); } catch (e) { if (e instanceof Z.PaketFehler) throw new Halt(400, e.message); console.error('[zip]', e); throw new Halt(400, 'Die ZIP-Datei ist beschädigt.'); }
    if (p.manifest?.version !== undefined && p.manifest.version !== version) throw new Halt(400, `In ayvo-addon.json steht eine andere Version als ${version}.`);
    const datei = await S.legeAb('paket', body); let weg2 = [], a;
    try {
      a = await aendere(d => {
        const x = passt(d), v = { version, neu, groesse: body.length, sha256: A.sha(body), am: jetzt(), anzahl: p.anzahl, hinweise: p.hinweise, datei }; v.unterschrift = A.unterschreibe(x.slug, v);
        x.versionen.unshift(v); weg2 = x.versionen.splice(MAX_VERSIONEN).map(y => y.datei); x.beispiel = false; x.geaendert = jetzt();
        if (Array.isArray(p.manifest?.rechte)) x.rechte = Object.keys(X.RECHTE).filter(r => x.rechte.includes(r) || p.manifest.rechte.includes(r));
        notiere(d, `Hochgeladen: ${x.name} ${version}`); return x;
      });
    } catch (e) { await S.loesche([datei]); throw e; }
    await S.loesche(weg2); return json(res, 200, { ok: true, addon: a, hinweise: p.hinweise });
  }
  if (teil === 'datei' && extra && (M === 'GET' || M === 'DELETE')) {
    const a = finde(await S.hole(true), id), v = a.versionen.find(x => x.version === extra); if (!v) throw new Halt(404, 'Diese Version gibt es nicht.');
    if (M === 'GET') return paketAntwort(res, a, v, await S.holeDatei(v.datei));
    const neu = await aendere(d => { const x = finde(d, id); x.versionen = x.versionen.filter(y => y.version !== extra); notiere(d, `Version gelöscht: ${x.name} ${extra}`); return x; }); await S.loesche([v.datei]); return fertig(neu);
  }
  if (teil === 'icon' && M === 'DELETE') { let alt; const a = await aendere(d => { const x = finde(d, id); alt = x.icon; x.icon = null; return x; }); await S.loesche([alt]); return fertig(a); }
  if (teil === 'icon' && M === 'PUT' || teil === 'bilder' && M === 'POST') {
    const icon = teil === 'icon', vorher = finde(await S.hole(true), id); if (!Z.bildArt(body)) throw new Halt(400, 'Bitte ein PNG-, JPG- oder WebP-Bild nehmen.');
    if (body.length > (icon ? 300e3 : 1.5e6)) throw new Halt(413, `Das Bild ist zu groß (höchstens ${icon ? '300 KB' : '1,5 MB'}).`); if (!icon && vorher.bilder.length >= 6) throw new Halt(400, 'Höchstens 6 Bilder.');
    const n = await S.legeAb('bild', body); let alt = null, a;
    try { a = await aendere(d => { const x = finde(d, id); if (icon) { alt = x.icon; x.icon = n; } else { if (x.bilder.length >= 6) throw new Halt(400, 'Höchstens 6 Bilder.'); x.bilder.push(n); } x.geaendert = jetzt(); notiere(d, `Bild neu: ${x.name}`); return x; }); } catch (e) { await S.loesche([n]); throw e; }
    await S.loesche([alt]); return fertig(a);
  }
  if (teil === 'bilder' && M === 'DELETE' && extra) { const n = 'bild/' + extra; let da = false; const a = await aendere(d => { const x = finde(d, id); da = x.bilder.includes(n); x.bilder = x.bilder.filter(b => b !== n); return x; }); if (da) await S.loesche([n]); return fertig(a); }
  throw new Halt(405, 'Das geht hier nicht.');
}

/* ---------- Admin: Anmeldung, zweiter Faktor, dann Verwaltung ---------- */
async function admin(req, res, url, weg) {
  const M = req.method, ip = A.ip(req);
  if (M !== 'GET') { let h = ''; try { h = new URL(req.headers.origin).host; } catch { } if (h !== req.headers.host || req.headers['x-ayvo'] !== '1') throw new Halt(403, 'Fremde Seite.'); }
  if (weg === 'login' && M === 'POST') {
    if (!A.eingerichtet()) throw new Halt(503, 'Es ist noch kein Passwort eingerichtet.');
    if (A.zuViel('login' + ip, 8, 900e3) || A.zuViel('login', 100, 900e3)) throw new Halt(429, 'Zu viele Versuche. Bitte warte 15 Minuten.');
    const o = alsJson(await rohBody(req, 4e3)); if (!await A.passwortStimmt(o.passwort)) throw new Halt(401, 'Das Passwort stimmt nicht.');
    const d = await S.hole(true);
    if (d.zweifaktor && process.env.ZWEIFAKTOR_AUS !== '1') { if (!o.code) return json(res, 200, { ok: true, code: true }); if (!A.codeStimmt(d.zweifaktor, o.code)) throw new Halt(401, 'Der Code stimmt nicht.'); }
    await aendere(x => { x.log.push({ am: jetzt(), wer: 'admin', was: 'Angemeldet' }); }); return json(res, 200, { ok: true }, { 'Set-Cookie': A.sitzung() });
  }
  if (weg === 'logout' && M === 'POST') return json(res, 200, { ok: true }, { 'Set-Cookie': A.abmelden() });
  if (!A.istAdmin(req, (await S.hole()).sitzungAb) || !A.istAdmin(req, (await S.hole(true)).sitzungAb)) throw new Halt(401, 'Bitte anmelden.');
  if (M !== 'GET' && A.zuViel('schreiben' + ip, 300, 600e3)) throw new Halt(429, 'Zu viele Änderungen auf einmal. Bitte kurz warten.');
  const body = M === 'GET' ? Buffer.alloc(0) : await rohBody(req, Z.MAX);
  if (weg === 'daten' && M === 'GET') { const d = await S.hole(true); return json(res, 200, { ok: true, version: VERSION, addons: d.addons, einstellungen: d.einstellungen, log: d.log.slice(-80).reverse(), zweifaktor: !!d.zweifaktor, zentrale: ZENTRALE.an(), kategorien: X.KATEGORIEN, rechte: X.RECHTE, farben: X.FARBEN, symbole: X.SYMBOLE, icons: ICONS }); }
  if (weg === 'alle-abmelden' && M === 'POST') { await aendere(d => { d.sitzungAb = Date.now() + 1; d.log.push({ am: jetzt(), wer: 'admin', was: 'Alle Geräte abgemeldet' }); }); return json(res, 200, { ok: true }, { 'Set-Cookie': A.abmelden() }); }
  if (weg === 'zweifaktor/neu' && M === 'POST') { const g = A.neuesGeheimnis(); return json(res, 200, { ok: true, geheim: g, schluessel: A.base32(Buffer.from(g, 'hex')) }); }
  if (weg === 'zweifaktor' && (M === 'POST' || M === 'DELETE')) {
    if (A.zuViel('zwei' + ip, 8, 900e3)) throw new Halt(429, 'Zu viele Versuche. Bitte warte 15 Minuten.');
    const o = alsJson(body), d0 = await S.hole(true); if (!await A.passwortStimmt(o.passwort)) throw new Halt(403, 'Das Passwort stimmt nicht.');
    if (M === 'POST' && (d0.zweifaktor || !/^[0-9a-f]{40}$/.test(o.geheim))) throw new Halt(400, 'Bitte noch mal von vorne anfangen.');
    if (!A.codeStimmt(M === 'POST' ? o.geheim : d0.zweifaktor || '', o.code)) throw new Halt(403, 'Der Code stimmt nicht.');
    await aendere(d => { d.zweifaktor = M === 'POST' ? o.geheim : null; d.sitzungAb = Date.now(); d.log.push({ am: jetzt(), wer: 'admin', was: M === 'POST' ? 'Zweiter Faktor an' : 'Zweiter Faktor aus' }); }); return json(res, 200, { ok: true }, { 'Set-Cookie': A.sitzung() });
  }
  return verwaltung(req, res, url, weg, body, 'admin');
}

async function handle(req, res) {
  let p = '/';
  try {
    const url = new URL(req.url, 'http://x'), GET = req.method === 'GET'; p = url.pathname;
    await mitgeliefert();
    if (p === '/admin' && GET) return sende(res, 200, H.admin());
    if (p === '/admin/zentrale' && req.method === 'POST') {
      if (A.zuViel('ticket' + A.ip(req), 20, 900e3)) throw new Halt(429, 'Zu viele Versuche.');
      const o = await rohBody(req, 4e3), roh = o.toString(), t = ZENTRALE.pruefeTicket(roh.startsWith('{') ? alsJson(o).ticket : new URLSearchParams(roh).get('ticket')); if (!t) throw new Halt(403, 'Dieser Zugang ist abgelaufen. Bitte im zentralen Panel noch mal auf Öffnen drücken.');
      await aendere(d => { d.log.push({ am: jetzt(), wer: 'zentrale:' + t.nutzer, was: 'Angemeldet' }); }); return sende(res, 200, H.weiter(), { 'Set-Cookie': A.sitzung(3600) });
    }
    if (p.startsWith('/api/admin/')) return await admin(req, res, url, p.slice(11));
    if (p.startsWith('/api/panel/')) {
      if (!ZENTRALE.an() || !ZENTRALE.gemeint(req)) throw new Halt(401, 'Nicht erlaubt.'); if (A.zuViel('panel' + A.ip(req), 600, 600e3)) throw new Halt(429, 'Zu viele Anfragen.');
      const body = GET ? Buffer.alloc(0) : await rohBody(req, Z.MAX), w = ZENTRALE.pruefe(req, body); if (!w) throw new Halt(401, 'Nicht erlaubt.');
      return await verwaltung(req, res, url, p.slice(11), body, 'zentrale:' + w.nutzer);
    }
    if (!GET && req.method !== 'HEAD') throw new Halt(405, 'Das geht hier nicht.');
    if (A.zuViel('lesen' + A.ip(req), 600, 300e3)) throw new Halt(429, 'Zu viele Anfragen. Bitte kurz warten.');
    if (p === '/api/v1/schluessel') return sende(res, 200, A.oeffentlich(), { 'Content-Type': 'text/plain; charset=utf-8', ...KURZ });
    const d = await S.hole(), api = p.startsWith('/api/');
    const b = /^\/bild\/([\w-]{22})$/.exec(p); if (b) return await bildAntwort(res, d, b[1], false);
    if (d.einstellungen.wartung) return api ? json(res, 503, { ok: false, error: 'Der Marketplace wird gerade gewartet.' }) : sende(res, 503, H.meldung('Gleich wieder da', 'Der Marketplace wird gerade gewartet.', false));
    const live = d.addons.filter(a => a.status === 'live'), basis = 'https://' + (process.env.DOMAIN || process.env.VERCEL_PROJECT_PRODUCTION_URL || 'marketplace.ayvo-home.eu');
    if (p === '/') return sende(res, 200, H.start(d), KURZ);
    if (p === '/api/v1/addons') return json(res, 200, { ok: true, kategorien: X.KATEGORIEN, rechte: X.RECHTE, addons: live.map(a => X.nachAussen(a, basis)) }, KURZ);
    const m = /^\/(addon|api\/v1\/addons)\/([a-z0-9-]{1,50})(\/download)?$/.exec(p), a = m && live.find(x => x.slug === m[2]);
    if (a && !m[3]) return m[1] === 'addon' ? sende(res, 200, H.addon(a), KURZ) : json(res, 200, { ok: true, addon: X.nachAussen(a, basis) }, KURZ);
    if (a && m[1] !== 'addon' && a.versionen[0] && GET) {
      if (A.zuViel('laden' + A.ip(req), 40, 600e3)) throw new Halt(429, 'Zu viele Downloads. Bitte warte ein paar Minuten.');
      const v = a.versionen[0], datei = await S.holeDatei(v.datei); await zaehle(a, A.ip(req)); return paketAntwort(res, a, v, datei);
    }
    throw new Halt(404, 'Diese Seite gibt es nicht.');
  } catch (e) {
    const status = e.status || 500, text = e.status ? e.message : 'Da ist etwas schiefgelaufen. Bitte gleich noch mal versuchen.'; if (!e.status) console.error('[fehler]', e);
    if (res.headersSent) return res.end();
    if (p.startsWith('/api/')) return json(res, status, { ok: false, error: text }); sende(res, status, H.meldung(status === 404 ? 'Nicht gefunden' : 'Das hat nicht geklappt', text));
  }
}
module.exports = { handle };
