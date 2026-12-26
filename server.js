'use strict';
/* Lokal starten: node server.js, dann http://localhost:8099 (Admin: /admin) */
const http = require('http'), fs = require('fs'), path = require('path');
const { handle } = require('./src/app');
const PUB = path.join(__dirname, 'public'), DATEIEN = new Set(fs.readdirSync(PUB)), PORT = Number(process.env.PORT) || 8099;
const ART = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const n = req.url.split('?')[0].slice(1);
  if (req.method === 'GET' && DATEIEN.has(n)) { res.writeHead(200, { 'Content-Type': ART[path.extname(n)] || 'text/plain', 'X-Content-Type-Options': 'nosniff' }); return fs.createReadStream(path.join(PUB, n)).pipe(res); }
  handle(req, res);
}).listen(PORT, () => console.log(`Ayvo Marketplace: http://localhost:${PORT}`));
