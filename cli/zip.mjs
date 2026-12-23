// minimal zip (store + deflate via node:zlib), enough for .kartmod files
import { deflateRawSync, inflateRawSync, crc32 } from "node:zlib";
export function zipSync(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, data] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.from(data), c = deflateRawSync(raw), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    parts.push(h, n, c);
    const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt16LE(0x800, 8); e.writeUInt16LE(8, 10); e.writeUInt32LE(crc, 16); e.writeUInt32LE(c.length, 20); e.writeUInt32LE(raw.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(off, 42);
    cen.push(e, n); off += 30 + n.length + c.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(cen.length / 2, 8); end.writeUInt16LE(cen.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
export function unzipSync(buf) {
  const files = {}; let e = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (e < 0) throw new Error("not a zip");
  const count = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16), total = 0;
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl); p += 46 + nl + el + cl;
    if (name.endsWith("/")) continue;
    if ((total += usize) > 512 * 1024 * 1024) throw new Error("archive too large");
    const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28), data = buf.subarray(start, start + csize);
    files[name] = method === 0 ? data : inflateRawSync(data);
  }
  return files;
}
