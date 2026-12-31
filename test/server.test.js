'use strict';
/* Betrieb auf dem eigenen Server: Besucher-Adresse hinter dem Proxy */
const test = require('node:test'), assert = require('node:assert'), A = require('../src/auth');
const req = xff => ({ headers: xff ? { 'x-forwarded-for': xff } : {}, socket: { remoteAddress: '10.0.0.1' } });

test('Proxy-Adresse zählt nur, wenn eingeschaltet, und lässt sich nicht fälschen', () => {
  delete process.env.PROXY_AN; assert.equal(A.ip(req('1.1.1.1')), '10.0.0.1');
  process.env.PROXY_AN = '1'; assert.equal(A.ip(req('9.9.9.9, 1.1.1.1')), '1.1.1.1'); assert.equal(A.ip(req()), '10.0.0.1');
  delete process.env.PROXY_AN;
});
