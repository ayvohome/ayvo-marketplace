'use strict';
/* Kleiner ZIP-Bauer nur für die Tests, kann absichtlich kaputte Pakete machen */
const zlib = require('zlib');
module.exports = function zip(dateien, { hinten = Buffer.alloc(0), vorne = Buffer.alloc(0) } = {}) {
  const teile = [vorne], verz = []; let pos = vorne.length;
  for (const x of dateien) {
    const n = Buffer.from(x.name), i = Buffer.from(x.inhalt ?? 'hallo'), z = x.roh ? i : zlib.deflateRawSync(i), art = x.roh ? 0 : 8, crc = x.crc ?? zlib.crc32(i), gross = x.gross ?? i.length, ln = Buffer.from(x.kopfname ?? x.name);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(20, 4); l.writeUInt16LE(x.flags || 0, 6); l.writeUInt16LE(art, 8); l.writeUInt32LE(crc, 14); l.writeUInt32LE(z.length, 18); l.writeUInt32LE(gross, 22); l.writeUInt16LE(ln.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(0x0314, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(x.flags || 0, 8); c.writeUInt16LE(art, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(gross, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(((x.modus ?? 0o100644) << 16) >>> 0, 38); c.writeUInt32LE(x.ort ?? pos, 42);
    teile.push(l, ln, z); pos += 30 + ln.length + z.length; if (x.luecke) { teile.push(Buffer.alloc(x.luecke, 65)); pos += x.luecke; } verz.push(c, n);
  }
  const v = Buffer.concat(verz), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(dateien.length, 8); e.writeUInt16LE(dateien.length, 10); e.writeUInt32LE(v.length, 12); e.writeUInt32LE(pos, 16);
  return Buffer.concat([...teile, v, e, hinten]);
};
