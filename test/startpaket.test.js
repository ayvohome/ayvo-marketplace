'use strict';
/* Mitgelieferte Add-ons: kommen von allein rein, sind richtig unterschrieben und überschreiben nichts vom Team */
const test = require('node:test'), assert = require('node:assert'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'markt-start-')); delete process.env.DOMAIN;
const S = require('../src/speicher'), P = require('../src/startpaket'), A = require('../src/auth'), X = require('../src/addons'), { handle } = require('../src/app'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
let srv, B; test.before(async () => { srv = http.createServer(handle); await new Promise(r => srv.listen(0, r)); B = 'http://127.0.0.1:' + srv.address().port; }); test.after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(process.env.DATA_DIR, { recursive: true }); });

test('Pakete passen zum Quellcode', () => { execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'pakete-bauen.js'), '--pruefen']); });
test('Alle Add-ons sind da, mit Paket, Bildern und gültiger Unterschrift', async () => {
  const { addons } = await (await fetch(B + '/api/v1/addons')).json(), key = await (await fetch(B + '/api/v1/schluessel')).text(); assert.equal(addons.length, 30); assert.deepStrictEqual([...new Set(addons.map(a => a.kategorie))].sort(), Object.keys(X.KATEGORIEN).sort());
  for (const a of addons) {
    const v = a.version; assert.ok(v.download.startsWith('https://marketplace.ayvo-home.eu/'), v.download); const b = Buffer.from(await (await fetch(B + new URL(v.download).pathname)).arrayBuffer());
    assert.equal(sha(b), v.sha256, a.slug); assert.ok(crypto.verify(null, Buffer.from(['ayvo-addon', a.slug, v.version, v.sha256, v.groesse].join('\n')), key, Buffer.from(v.unterschrift, 'base64')), a.slug);
    for (const u of [a.icon, ...a.bilder]) { const r = await fetch(B + new URL(u).pathname); assert.equal(r.status, 200, a.slug); assert.match(r.headers.get('content-type'), /^image\//); } assert.equal(a.bilder.length, 1);
  }
});
test('Vom Team geändert oder gelöscht: bleibt so', async () => {
  const eigen = { ...X.neu({ name: 'Klavier', kurz: 'Mein Text', status: 'live' }, []), versionen: [{ version: '2.0.0', datei: 'paket/' + 'x'.repeat(22), groesse: 1, sha256: '0'.repeat(64) }] }, alt = { ...X.neu({ name: 'Lichtwecker', status: 'live' }, []), id: 'beispiel1', beispiel: true };
  const d = { addons: [eigen, alt], log: [] }; await P.trageEin(d); const k = d.addons.filter(a => a.slug === 'klavier'); assert.equal(k.length, 1); assert.equal(k[0].kurz, 'Mein Text'); assert.equal(k[0].versionen[0].version, '2.0.0'); assert.ok(k[0].icon); assert.ok(!d.addons.some(a => a.beispiel)); assert.equal(d.addons.filter(a => a.empfohlen).length, 1);
  d.addons = d.addons.filter(a => a.slug !== 'lavalampe'); const t = d.addons.find(a => a.slug === 'farbstudio'); t.icon = 'bild/' + 'e'.repeat(22); t.versionen[0].version = '0.9.0'; t.versionen[0].datei = 'paket/' + 'a'.repeat(22); d.startpaket.stand = 'alt'; await P.trageEin(d);
  assert.ok(!d.addons.some(a => a.slug === 'lavalampe')); assert.deepStrictEqual(t.versionen.map(v => v.version), ['1.0.0']); assert.equal(t.icon, 'bild/' + 'e'.repeat(22)); const n = d.log.length; await P.trageEin(d); assert.equal(d.log.length, n);
});
test('Nur bekannte Dateien, und Löschen lässt sie stehen', async () => {
  const d = await S.hole(true), v = d.addons.find(a => a.slug === 'klavier').versionen[0]; await S.loesche([v.datei]); assert.ok(await S.holeDatei(v.datei)); assert.equal(await P.lies('paket/../package.json'), null); await assert.rejects(S.holeDatei('paket/../../package.json'));
});
