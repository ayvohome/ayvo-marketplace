'use strict';
/* Gegenstück im Panel: Anfragen und Tickets unterschreiben (siehe zentrale.js). */
const crypto = require('crypto');
const nonce = () => crypto.randomBytes(18).toString('base64url');
function neuesPaar() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return { oeffentlich: publicKey.export({ format: 'jwk' }).x, geheim: privateKey.export({ format: 'pem', type: 'pkcs8' }) };
}
function kopfzeilen({ geheim, ziel, methode, pfad, nutzer, body = Buffer.alloc(0), zeit = Date.now(), n = nonce() }) {
  const text = ['ayvo-panel-v1', ziel, methode, pfad, zeit, n, nutzer, crypto.createHash('sha256').update(body).digest('hex')].join('\n');
  return { 'x-ayvo-zeit': String(zeit), 'x-ayvo-nonce': n, 'x-ayvo-nutzer': nutzer, 'x-ayvo-signatur': crypto.sign(null, Buffer.from(text), geheim).toString('base64url') };
}
function ticket({ geheim, ziel, nutzer, bis = Date.now() + 30e3 }) {
  const teil = Buffer.from(JSON.stringify({ ziel, nutzer, bis, nonce: nonce() })).toString('base64url');
  return teil + '.' + crypto.sign(null, Buffer.from('ayvo-ticket-v1\n' + teil), geheim).toString('base64url');
}
module.exports = { neuesPaar, kopfzeilen, ticket };
