'use strict';
/* Vor dem Hochladen: Syntax, kein Inline-CSS/JS, keine Emojis, keine Geheimnisse */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), R = path.join(__dirname, '..'); let schlecht = 0;
const sag = (t, f) => { console.error(t, path.relative(R, f)); schlecht++; };
(function geh(d) { for (const n of fs.readdirSync(d)) { if (['node_modules', 'data', '.git', '.vercel'].includes(n)) continue; const f = path.join(d, n); if (fs.statSync(f).isDirectory()) { geh(f); continue; } if (!/\.(js|css|md|json)$/.test(n)) continue;
  const s = fs.readFileSync(f, 'utf8'); if (n.endsWith('.js')) try { execFileSync(process.execPath, ['--check', f]); } catch { sag('Syntax:', f); }
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s)) sag('Emoji:', f); if (/\sstyle="|\son\w+="/.test(s) && !f.includes('scripts') && n !== 'qrcode.js') sag('Inline:', f); // qrcode.js ist eine fremde Bibliothek (MIT), unverändert
  if (/scrypt\$[0-9a-f]{16,}|vercel_blob_rw_[A-Za-z0-9]|BEGIN PRIVATE KEY/.test(s) && !f.includes('scripts')) sag('Geheimnis:', f); } })(R);
console.log(schlecht ? schlecht + ' Problem(e)' : 'Alles gut'); process.exit(schlecht ? 1 : 0);
