'use strict';
const test = require('node:test'), assert = require('assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const U = require('./unterschrift'), zip = require('./zipbau'), salz = crypto.randomBytes(16), PW = 'test-passwort', paar = U.neuesPaar();
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'markt-')); process.env.ADMIN_PASSWORD_HASH = `scrypt$${salz.toString('hex')}$${crypto.scryptSync(PW, salz, 32).toString('hex')}`; process.env.AYVO_PANEL_KEY = paar.oeffentlich;
const { handle } = require('../src/app'), { pruefeZip } = require('../src/zip'), A = require('../src/auth'), X = require('../src/addons');
let srv, B, cookie = '';
test.before(async () => { srv = http.createServer(handle); await new Promise(r => srv.listen(0, r)); B = 'http://127.0.0.1:' + srv.address().port; });
test.after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(process.env.DATA_DIR, { recursive: true }); });
const hol = (p, o = {}) => fetch(B + p, { redirect: 'manual', ...o });
const admin = async (m, p, body, mehr = {}) => { const r = await hol('/api/admin/' + p, { method: m, headers: { cookie, ...(m === 'GET' ? {} : { origin: B, 'x-ayvo': '1' }), ...mehr }, body: m === 'GET' ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body || {}) }); return { r, s: r.status, o: await r.json() }; };
const panel = async (m, p, body = '', { nutzer = 'david', kopf = {}, geheim = paar.geheim, sendeBody } = {}) => { const b = Buffer.isBuffer(body) ? body : Buffer.from(body && JSON.stringify(body)), h = { ...U.kopfzeilen({ geheim, ziel: 'marketplace', methode: m, pfad: '/api/panel/' + p, nutzer, body: b }), ...kopf }; const r = await hol('/api/panel/' + p, { method: m, headers: h, body: m === 'GET' ? undefined : sendeBody || b }); return { s: r.status, o: await r.json(), h }; };
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(60)]), GUT = zip([{ name: 'ayvo-addon.json', inhalt: '{"rechte":["internet"]}' }, { name: 'index.js', inhalt: 'fetch("https://x.de")' }]);

test('ZIP: gute Pakete gehen durch, auch mit Ordnern und Mac-Beifang', () => {
  assert.deepStrictEqual(pruefeZip(GUT).hinweise, ['enthält Internet-Adressen']);
  assert.equal(pruefeZip(zip([{ name: 'a/', inhalt: '', roh: true, modus: 0o040755 }, { name: 'a/b.js' }, { name: '__MACOSX/a/._b.js', inhalt: Buffer.from([0, 5, 22, 7]) }])).anzahl, 1);
});
test('ZIP: böse Pakete werden abgelehnt', () => {
  const F = { pfad: [{ name: '../x.js' }], absolut: [{ name: '/etc/x.js' }], rueck: [{ name: 'a\\..\\x.js' }], laufwerk: [{ name: 'C:x.js' }], punkt: [{ name: '.env' }], exe: [{ name: 'a.exe' }], sh: [{ name: 'a.sh' }], getarnt: [{ name: 'a.png', inhalt: Buffer.from('MZ\0\0abc') }], elf: [{ name: 'a.js', inhalt: Buffer.from('7f454c4602', 'hex') }], zipinzip: [{ name: 'a.png', inhalt: GUT }],
    link: [{ name: 'a.js', modus: 0o120777, inhalt: '/etc/passwd' }], crc: [{ name: 'a.js', crc: 5 }], bombe: [{ name: 'a.js', inhalt: Buffer.alloc(9e6, 32), gross: 100 }], riesig: Array.from({ length: 5 }, (_, i) => ({ name: i + '.js', inhalt: Buffer.alloc(9e6, 32) })), doppelt: [{ name: 'a.js' }, { name: 'A.js' }], kopf: [{ name: 'a.js', kopfname: 'b.js' }], schloss: [{ name: 'a.js', flags: 1 }],
    ueberlappt: [{ name: 'a.js' }, { name: 'a.js'.replace('a', 'b'), ort: 0, kopfname: 'b.js' }], luecke: [{ name: 'a.js', luecke: 40 }, { name: 'b.js' }], binaer: [{ name: 'a.js', inhalt: Buffer.from([65, 0, 66]) }], rtl: [{ name: 'a\u202egnp.js' }], modul: [{ name: 'node_modules/a.js' }], json: [{ name: 'ayvo-addon.json', inhalt: '[1]' }], leer: [] };
  for (const [n, d] of Object.entries(F)) assert.throws(() => pruefeZip(zip(d)), e => e.constructor.name === 'PaketFehler', n);
  assert.throws(() => pruefeZip(zip([{ name: 'a.js' }], { hinten: Buffer.from('xx') }))); assert.throws(() => pruefeZip(zip([{ name: 'a.js' }], { vorne: Buffer.from('MZ') }))); assert.throws(() => pruefeZip(Buffer.alloc(100)));
  for (let i = 0; i < 3000; i++) { const b = Buffer.from(GUT); b[crypto.randomInt(b.length)] = crypto.randomInt(256); try { pruefeZip(b); } catch (e) { assert.equal(e.constructor.name, 'PaketFehler', e.stack); } }
});
test('Öffentlich: Seiten, Kopfzeilen, 404', async () => {
  const r = await hol('/'), t = await r.text(); assert.equal(r.status, 200); assert.match(t, /Farbstudio/); assert.doesNotMatch(t, /Lichtwecker/); assert.match(r.headers.get('content-security-policy'), /default-src 'none'/); for (const k of ['strict-transport-security', 'permissions-policy', 'cross-origin-opener-policy', 'cross-origin-embedder-policy', 'cross-origin-resource-policy']) assert.ok(r.headers.get(k), k);
  assert.equal((await hol('/addon/farbstudio')).status, 200); assert.equal((await hol('/addon/gibtsnicht')).status, 404); assert.equal((await hol('/api/v1/addons/gibtsnicht/download')).status, 404); assert.equal((await hol('/', { method: 'POST' })).status, 405); assert.equal((await hol('/%E0%A4%A')).status, 404);
});
test('Ohne Anmeldung geht nichts', async () => {
  for (const [m, p] of [['GET', 'daten'], ['GET', 'addons'], ['POST', 'addons'], ['PATCH', 'addons/beispiel1'], ['PUT', 'einstellungen'], ['POST', 'zweifaktor/neu'], ['POST', 'alle-abmelden']]) assert.equal((await admin(m, p)).s, 401, p);
  assert.equal((await admin('POST', 'login', { passwort: PW }, { origin: 'https://boese.de' })).s, 403); assert.equal((await admin('POST', 'login', { passwort: PW }, { 'x-ayvo': '' })).s, 403); assert.equal((await admin('POST', 'login', { passwort: 'falsch' })).s, 401); assert.equal((await admin('POST', 'login', { passwort: { a: 1 } })).s, 401);
});
let ID;
test('Admin: anlegen, hochladen, live schalten, laden, Unterschrift stimmt', async () => {
  const l = await admin('POST', 'login', { passwort: PW }); assert.equal(l.s, 200); const c = l.r.headers.get('set-cookie'); assert.match(c, /HttpOnly; SameSite=Strict/); cookie = c.split(';')[0];
  const a = (await admin('POST', 'addons', { name: '<b>Böse & Gut</b>', status: 'live', id: 'x', downloads: 9 })).o.addon; ID = a.id; assert.equal(a.status, 'entwurf'); assert.equal(a.downloads, 0); assert.equal(a.slug, 'b-boese-gut-b');
  assert.equal((await hol('/addon/' + a.slug)).status, 404);
  assert.equal((await admin('POST', `addons/${ID}/datei?version=1.0`, zip([{ name: 'a.exe' }]))).s, 400); assert.equal((await admin('POST', `addons/${ID}/datei?version=../1`, GUT)).s, 400);
  const u = await admin('POST', `addons/${ID}/datei?version=1.0&neu=Erste`, GUT); assert.equal(u.s, 200, u.o.error); assert.deepStrictEqual(u.o.addon.rechte, ['internet']); assert.equal((await admin('POST', `addons/${ID}/datei?version=0.9`, GUT)).s, 400);
  assert.equal((await admin('PATCH', 'addons/' + ID, { status: 'live', kategorie: ['licht'] })).s, 400); assert.equal((await admin('PATCH', 'addons/' + ID, { kategorie: '__proto__' })).s, 400); assert.equal((await admin('PATCH', 'addons/' + ID, { status: 'live' })).s, 200);
  const h = await (await hol('/addon/' + a.slug)).text(); assert.ok(!h.includes('<b>Böse')); assert.ok(h.includes('&lt;b&gt;Böse'));
  const oe = (await (await hol('/api/v1/addons')).json()).addons.find(x => x.slug === a.slug); assert.ok(!JSON.stringify(oe).includes('paket/')); assert.equal(oe.id, undefined);
  const d = await hol(`/api/v1/addons/${a.slug}/download`), b = Buffer.from(await d.arrayBuffer()); assert.ok(b.equals(GUT)); assert.match(d.headers.get('content-disposition'), /attachment/); assert.match(d.headers.get('content-security-policy'), /sandbox/);
  const pub = await (await hol('/api/v1/schluessel')).text(); assert.ok(crypto.verify(null, Buffer.from(A.signText(a.slug, oe.version)), pub, Buffer.from(oe.version.unterschrift, 'base64'))); assert.equal(oe.version.sha256, A.sha(b));
});
test('Bilder: nur echte Bilder, Entwürfe bleiben privat', async () => {
  assert.equal((await admin('PUT', `addons/${ID}/icon`, Buffer.from('<svg onload=alert(1)>'.padEnd(60)))).s, 400); assert.equal((await admin('PUT', `addons/${ID}/icon`, Buffer.concat([PNG, Buffer.alloc(4e5)]))).s, 413);
  const n = (await admin('PUT', `addons/${ID}/icon`, PNG)).o.addon.icon.slice(5); assert.equal((await hol('/bild/' + n)).headers.get('content-type'), 'image/png');
  await admin('PATCH', 'addons/' + ID, { status: 'versteckt' }); assert.equal((await hol('/bild/' + n)).status, 404); assert.equal((await hol('/api/admin/bild/' + n, { headers: { cookie } })).status, 200); assert.equal((await hol('/api/v1/addons/b-boese-gut-b/download')).status, 404);
});
test('Zentrale: Unterschrift Pflicht, einmalig, an Inhalt gebunden, gleicher Stand', async () => {
  const r = await panel('GET', 'addons'); assert.equal(r.s, 200); assert.ok(r.o.addons.some(a => a.id === ID)); assert.equal((await panel('GET', 'addons', '', { kopf: r.h })).s, 401);
  assert.equal((await panel('GET', 'addons', '', { geheim: U.neuesPaar().geheim })).s, 401); assert.equal((await hol('/api/panel/addons')).status, 401); assert.equal((await panel('POST', 'addons', { name: 'a' }, { sendeBody: Buffer.from('{"name":"b"}') })).s, 401); assert.equal((await panel('GET', 'addons', '', { kopf: { 'x-ayvo-zeit': '1000000000000' } })).s, 401);
  assert.equal((await panel('PATCH', 'addons/' + ID, { kurz: 'aus der Zentrale' })).s, 200); assert.equal((await panel('POST', `addons/${ID}/datei?version=1.1&neu=%C3%9Cber`, GUT)).s, 200);
  const d = (await admin('GET', 'daten')).o; assert.equal(d.addons.find(a => a.id === ID).kurz, 'aus der Zentrale'); assert.equal(d.log[0].wer, 'zentrale:david'); assert.equal((await panel('GET', 'uebersicht')).o.versteckt, 1); assert.equal((await panel('GET', 'daten')).s, 404); assert.equal((await panel('POST', 'login', {})).s, 404);
});
test('Ticket: meldet einmal an', async () => {
  const t = U.ticket({ geheim: paar.geheim, ziel: 'marketplace', nutzer: 'david' }), los = x => hol('/admin/zentrale', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://panel.de' }, body: 'ticket=' + encodeURIComponent(x) });
  const r = await los(t); assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /Max-Age=3600/); assert.equal((await hol('/api/admin/daten', { headers: { cookie: r.headers.get('set-cookie').split(';')[0] } })).status, 200); assert.equal((await los(t)).status, 403); assert.equal((await los(U.ticket({ geheim: paar.geheim, ziel: 'shop', nutzer: 'david' }))).status, 403);
});
test('Zweiter Faktor (RFC-Prüfwert) und alle abmelden', async () => {
  assert.equal(A.code(Buffer.from('12345678901234567890').toString('hex'), 1), '287082');
  const g = (await admin('POST', 'zweifaktor/neu')).o.geheim, t = Math.floor(Date.now() / 30e3); assert.equal((await admin('POST', 'zweifaktor', { passwort: 'x', geheim: g, code: A.code(g, t) })).s, 403);
  const e = await admin('POST', 'zweifaktor', { passwort: PW, geheim: g, code: A.code(g, t) }); assert.equal(e.s, 200); const alt = cookie; cookie = e.r.headers.get('set-cookie').split(';')[0]; assert.equal((await admin('GET', 'daten')).s, 200); assert.equal((await hol('/api/admin/daten', { headers: { cookie: alt } })).status, 401);
  const l = await admin('POST', 'login', { passwort: PW }); assert.equal(l.o.code, true); assert.equal(l.r.headers.get('set-cookie'), null); assert.equal((await admin('POST', 'login', { passwort: PW, code: A.code(g, t) })).s, 401, 'Code gilt nur einmal'); assert.equal((await admin('POST', 'login', { passwort: PW, code: A.code(g, t + 1) })).s, 200);
  await admin('POST', 'alle-abmelden'); assert.equal((await admin('GET', 'daten')).s, 401);
});
test('Gefälschtes Cookie und Passwort-Raten', async () => {
  cookie = `ayvo_markt=${Date.now()}.${Date.now() + 1e9}.abc.${crypto.randomBytes(32).toString('base64url')}`; assert.equal((await admin('GET', 'daten')).s, 401); let s; for (let i = 0; i < 9; i++) s = (await admin('POST', 'login', { passwort: 'x' })).s; assert.equal(s, 429);
});
test('Daten liegen verschlüsselt, Namen sauber', () => {
  assert.ok(!fs.readFileSync(path.join(process.env.DATA_DIR, 'daten.enc')).includes('Farbstudio')); assert.equal(X.zeile('a\n\u202eb', 9), 'a b'); assert.ok(X.hoeher('1.10', '1.9')); assert.ok(!X.hoeher('1.0.0', '1.0'));
});
