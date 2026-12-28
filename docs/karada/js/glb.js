// Kleiner Schreiber fuer glTF-Binaerdateien (GLB) und ZIP-Archive.
const FLOAT = 5126, U16 = 5123, U32 = 5125, U8 = 5121, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export class Glb {
  constructor() { this.j = { asset: { version: '2.0', generator: 'Karada' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }, { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }, { magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }], skins: [], animations: [] }; this.bits = []; this.len = 0; this.seen = new Map(); }
  push(k, o) { return this.j[k].push(o) - 1; }
  view(a, target) { const b = a instanceof Uint8Array ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length & 3)) & 3, i = this.push('bufferViews', { buffer: 0, byteOffset: this.len, byteLength: b.length, ...(target ? { target } : {}) }); this.bits.push(b); if (pad) this.bits.push(new Uint8Array(pad)); this.len += b.length + pad; return i; }
  /** Zahlenfeld ablegen; dasselbe Feld wird nur einmal gespeichert */
  acc(a, type, o = {}) {
    if (this.seen.has(a)) return this.seen.get(a); const n = SIZE[type], c = a instanceof Float32Array ? FLOAT : a instanceof Uint32Array ? U32 : a instanceof Uint16Array ? U16 : U8, q = { bufferView: this.view(a, o.target), componentType: c, count: a.length / n, type }; if (o.norm) q.normalized = true;
    if (o.range) { const lo = Array(n).fill(Infinity), hi = Array(n).fill(-Infinity); for (let i = 0; i < a.length; i++) { const k = i % n; if (a[i] < lo[k]) lo[k] = a[i]; if (a[i] > hi[k]) hi[k] = a[i]; } q.min = lo; q.max = hi; } const i = this.push('accessors', q); this.seen.set(a, i); return i;
  }
  async image(c, type = 'image/png', name = '') { const b = await new Promise((r) => c.toBlob(r, type, .93)); c.width = c.height = 0; /* gleich freigeben, jedes Bild wird genau einmal verpackt */ return this.push('images', { name, mimeType: b.type, bufferView: this.view(new Uint8Array(await b.arrayBuffer())) }); }
  async texture(c, o = {}) { return this.push('textures', { source: await this.image(c, o.type, o.name), sampler: o.sampler || 0 }); }
  blob() {
    const j = this.j; j.buffers[0].byteLength = this.len; for (const k of ['meshes', 'materials', 'textures', 'images', 'skins', 'animations']) if (!j[k].length) delete j[k]; let t = new TextEncoder().encode(JSON.stringify(j)); const pad = (4 - (t.length & 3)) & 3; if (pad) { const q = new Uint8Array(t.length + pad).fill(32); q.set(t); t = q; }
    const h = new DataView(new ArrayBuffer(20)), b = new DataView(new ArrayBuffer(8)); h.setUint32(0, 0x46546c67, true); h.setUint32(4, 2, true); h.setUint32(8, 28 + t.length + this.len, true); h.setUint32(12, t.length, true); h.setUint32(16, 0x4e4f534a, true); b.setUint32(0, this.len, true); b.setUint32(4, 0x004e4942, true); return new Blob([h.buffer, t, b.buffer, ...this.bits], { type: 'model/gltf-binary' });
  }
}

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc = (a) => { let c = ~0; for (let i = 0; i < a.length; i++) c = CRC[(c ^ a[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const pressed = async (a) => { try { const s = new Blob([a]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); } catch { return null; } };
/** files: [[Name, Blob | Text]] */
export async function zip(files) {
  const out = [], dir = []; let at = 0; const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  for (const [name, data] of files) {
    const n = new TextEncoder().encode(name), raw = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(await data.arrayBuffer()), c = crc(raw), z = await pressed(raw), use = z && z.length < raw.length ? z : raw, m = use === raw ? 0 : 8;
    const head = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const p2 = (x) => { v.setUint16(o, x, true); o += 2; }, p4 = (x) => { v.setUint32(o, x, true); o += 4; }; p4(sig); if (extra) p2(20); p2(20); p2(0x0800); p2(m); p2(time); p2(date); p4(c); p4(use.length); p4(raw.length); p2(n.length); p2(0); if (extra) { p2(0); p2(0); p2(0); p4(0); p4(at); } return new Uint8Array(v.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); out.push(h, n, use); at += h.length + n.length + use.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
}
