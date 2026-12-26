'use strict';
/* Mehrere Panels: Schlüssel aus AYVO_PANEL_KEY und panel-schluessel.json gelten zusammen */
const test = require('node:test'), assert = require('node:assert'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const U = require('./unterschrift'), [eins, zwei, repo, fremd] = [1, 2, 3, 4].map(() => U.neuesPaar());
const DATEI = require.resolve('../panel-schluessel.json'), ECHT = require(DATEI).oeffentlich;
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'markt-panel-')); process.env.AYVO_PANEL_KEY = `${eins.oeffentlich}, ${zwei.oeffentlich}`;
require.cache[DATEI].exports = { oeffentlich: repo.oeffentlich };
const { handle } = require('../src/app');

test('Schlüssel im Repo ist ein gültiger öffentlicher Ed25519-Schlüssel', () => {
  assert.match(ECHT, /^[A-Za-z0-9_-]{43}$/); assert.equal(crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: ECHT }, format: 'jwk' }).asymmetricKeyType, 'ed25519');
  assert.deepStrictEqual(Object.keys(JSON.parse(fs.readFileSync(DATEI, 'utf8'))).sort(), ['hinweis', 'oeffentlich']);
});
test('Alle eingetragenen Panels kommen rein, fremde nicht', async () => {
  const srv = http.createServer(handle); await new Promise(r => srv.listen(0, r)); const B = 'http://127.0.0.1:' + srv.address().port, pfad = '/api/panel/uebersicht';
  const kopf = p => U.kopfzeilen({ geheim: p.geheim, ziel: 'marketplace', methode: 'GET', pfad, nutzer: 'david', body: Buffer.alloc(0) }), geht = async h => (await fetch(B + pfad, { headers: h })).status;
  try {
    for (const p of [eins, zwei, repo]) { const h = kopf(p); assert.equal(await geht(h), 200); assert.equal(await geht(h), 401, 'gilt nur einmal'); }
    assert.equal(await geht(kopf(fremd)), 401); assert.equal(await geht({}), 401);
  } finally { srv.close(); srv.closeAllConnections(); fs.rmSync(process.env.DATA_DIR, { recursive: true }); }
});
