// Kleiner GIF-Schreiber: gemeinsame Farbtabelle (Median-Cut), nur geaenderte Bildpunkte, LZW.
export class Gif {
  constructor(w, h, delay) { this.w = w; this.h = h; this.delay = delay; this.hist = new Uint32Array(32768); this.out = []; this.prev = null; }
  static key(d, i) { return ((d[i] & 248) << 7) | ((d[i + 1] & 248) << 2) | (d[i + 2] >> 3); }
  /** Farben eines Bildes fuer die Tabelle zaehlen */
  learn(d) { const H = this.hist; for (let i = 0; i < d.length; i += 12) H[Gif.key(d, i)]++; }
  palette() {
    const c = []; for (let k = 0; k < 32768; k++) if (this.hist[k]) c.push([(k >> 10) << 3 | 4, ((k >> 5) & 31) << 3 | 4, (k & 31) << 3 | 4, Math.sqrt(this.hist[k]), k]);
    let boxes = [c]; const range = (b) => { let best = 0, ax = 0; for (let a = 0; a < 3; a++) { let lo = 255, hi = 0; for (const q of b) { if (q[a] < lo) lo = q[a]; if (q[a] > hi) hi = q[a]; } const r = (hi - lo) * [1, 1.2, .8][a]; if (r > best) { best = r; ax = a; } } return [best, ax]; }, info = (b) => { const [r, a] = range(b); return { b, a, s: b.length > 1 ? r * Math.sqrt(b.reduce((s, q) => s + q[3], 0)) : 0 }; };
    boxes = [info(c)]; while (boxes.length < 255) { let i = 0; boxes.forEach((q, k) => { if (q.s > boxes[i].s) i = k; }); const q = boxes[i]; if (!q.s) break; q.b.sort((x, y) => x[q.a] - y[q.a]); const tot = q.b.reduce((s, x) => s + x[3], 0); let n = 0, k = 0; while (k < q.b.length - 1 && n < tot / 2) n += q.b[k++][3]; k = Math.max(1, k); boxes.splice(i, 1, info(q.b.slice(0, k)), info(q.b.slice(k))); }
    this.pal = new Uint8Array(768); this.lut = new Uint8Array(32768); this.n = boxes.length; boxes.forEach(({ b }, i) => { let r = 0, g = 0, u = 0, w = 0; for (const q of b) { r += q[0] * q[3]; g += q[1] * q[3]; u += q[2] * q[3]; w += q[3]; } this.pal.set([r / w, g / w, u / w].map(Math.round), i * 3); }); this.known = new Uint8Array(32768); for (const q of c) this.lut[q[4]] = this.near(q[0], q[1], q[2]), (this.known[q[4]] = 1);
    this.head();
  }
  near(r, g, b) { let m = 1e9, k = 0; const P = this.pal; for (let i = 0; i < this.n; i++) { const x = P[i * 3] - r, y = P[i * 3 + 1] - g, z = P[i * 3 + 2] - b, d = x * x * .9 + y * y * 1.3 + z * z * .8; if (d < m) { m = d; k = i; } } return k; }
  head() { const s = (n) => [n & 255, n >> 8]; this.out.push(new Uint8Array([71, 73, 70, 56, 57, 97, ...s(this.w), ...s(this.h), 0xf7, 0, 0, ...this.pal, 33, 255, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0])); }
  frame(d) {
    const n = this.w * this.h, ix = new Uint8Array(n), out = new Uint8Array(n), P = this.prev; for (let i = 0, j = 0; i < n; i++, j += 4) { const k = Gif.key(d, j); if (!this.known[k]) { this.lut[k] = this.near(d[j] & 248 | 4, d[j + 1] & 248 | 4, d[j + 2] & 248 | 4); this.known[k] = 1; } ix[i] = this.lut[k]; out[i] = P && P[i] === ix[i] ? 255 : ix[i]; } this.prev = ix;
    const s = (v) => [v & 255, v >> 8]; this.out.push(new Uint8Array([33, 249, 4, 5, ...s(this.delay), 255, 0, 44, 0, 0, 0, 0, ...s(this.w), ...s(this.h), 0, 8]), this.lzw(out));
  }
  lzw(p) {
    const buf = []; let block = new Uint8Array(255), bn = 0, acc = 0, bits = 0; const put = (b) => { block[bn++] = b; if (bn === 255) { buf.push(255, block); block = new Uint8Array(255); bn = 0; } }, code = (c, s) => { acc |= c << bits; bits += s; while (bits >= 8) { put(acc & 255); acc >>>= 8; bits -= 8; } };
    const HS = 8191, hk = (this.hk ??= new Int32Array(8192)), hv = (this.hv ??= new Int32Array(8192)); let next = 258, size = 9; hk.fill(-1); code(256, size); let cur = p[0];
    for (let i = 1; i < p.length; i++) { const c = p[i], key = cur << 8 | c; let h = (c << 5 ^ cur) & HS; while (hk[h] !== -1 && hk[h] !== key) h = (h + 1) & HS; if (hk[h] === key) { cur = hv[h]; continue; } code(cur, size); if (next < 4096) { if (next === 1 << size) size++; hk[h] = key; hv[h] = next++; } else { code(256, size); hk.fill(-1); next = 258; size = 9; } cur = c; }
    code(cur, size); code(257, size); if (bits) put(acc & 255); const L = buf.reduce((s, b) => s + (typeof b === 'number' ? 1 : b.length), 0) + (bn ? bn + 1 : 0) + 1, o = new Uint8Array(L); let q = 0; for (const b of buf) { if (typeof b === 'number') o[q++] = b; else { o.set(b, q); q += b.length; } } if (bn) { o[q++] = bn; o.set(block.subarray(0, bn), q); q += bn; } o[q] = 0; return o;
  }
  blob() { this.out.push(new Uint8Array([59])); return new Blob(this.out, { type: 'image/gif' }); }
}
