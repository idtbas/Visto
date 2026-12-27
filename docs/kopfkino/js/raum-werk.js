// Läuft im Audio-Faden des Browsers: füttert die Klangmaschine (klang/raum.wasm) Block für Block, führt Bahnen, Zeitplan und Kopfhaltung.
const B = 128, STUFEN = [[0, 0, 0, 0], [.12, .27, -.228, .053], [.2, .428, -.405, .096], [.28, .508, -.509, .12]]; // Vorausrechnung, gelernt an 15 Personen aus EarSet, geprüft an 15 anderen
const mal = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const dreh = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1], b = z * v[0] - x * v[2], c = x * v[1] - y * v[0]; return [v[0] + 2 * (w * a + y * c - z * b), v[1] + 2 * (w * b + z * a - x * c), v[2] + 2 * (w * c + x * b - y * a)]; };
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
class Werk extends AudioWorkletProcessor {
  constructor(o) {
    super(); const { modul, kopf, ohren } = o.processorOptions, e = (this.e = new WebAssembly.Instance(new WebAssembly.Module(modul), {}).exports), I = new Int16Array(ohren);
    for (const [n, p] of [['richtung', e.p_ri()], ['rest', e.p_re()], ['nah', e.p_nah()], ['dec', e.p_dec()], ['de1', e.p_de1()]]) { const [a, l, s] = kopf.teile[n], f = new Float32Array(e.memory.buffer, p, l); for (let i = 0; i < l; i++) f[i] = I[a + i] * s; } new Float32Array(e.memory.buffer, e.p_rho(), 10).set(kopf.rho); new Float32Array(e.memory.buffer, e.p_ohr(), 3).set(kopf.ohr); e.start();
    this.grund = (e.__heap_base.value + 63) & ~63; this.bloecke = []; globalThis.kopfkinoWerk = this; this.Q = Array.from({ length: 32 }, () => ({ p: [0, 1, 0], mit: 0, weg: null, wackel: 0, da: false })); this.plan = []; this.g = 0; this.gz = 1; this.q = [0, 0, 0, 1]; this.h = { q: [0, 0, 0, 1], w: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], p: [0, 0, 0], t: 0, vor: .03 }; this.hp = [0, 0, 0]; this.lz = 0; this.n = 0; this.port.onmessage = ({ data }) => this.post(data); this.puffer();
  }
  puffer() { const e = this.e, b = e.memory.buffer; if (this.mb === b) return; this.mb = b; this.ein = Array.from({ length: 12 }, (_, i) => new Float32Array(b, e.p_ein(i), B)); this.aus = new Float32Array(b, e.p_aus(), 2 * B); this.send = new Float32Array(b, e.p_send(), B); this.ortE = [0, 1, 2, 3].map((c) => new Float32Array(b, e.p_ort(c), B)); this.dazu = new Float32Array(b, e.p_dazu(), 2 * B); }
  /** Platz für ein ganzes Paket: die erste Lücke, die reicht */
  platz(n, k) { const L = this.bloecke, e = this.e; let p = this.grund, i = 0; while (i < L.length && L[i].p - p < n) { p = L[i].p + L[i].n; i++; } L.splice(i, 0, { p, n, k }); const mehr = p + n - e.memory.buffer.byteLength; if (mehr > 0) e.memory.grow(Math.ceil(mehr / 65536) + 1); return p; }
  post(m) {
    if (m.clips) { const e = this.e, n = m.clips.reduce((a, [, x]) => a + ((x.byteLength + 127) & ~63), 0); let p = this.platz(n, m.k); this.puffer(); for (const [nr, pcm] of m.clips) { new Int16Array(e.memory.buffer, p, pcm.length).set(pcm); e.clip(nr, p, pcm.length); p += (pcm.byteLength + 127) & ~63; } this.port.postMessage({ geladen: m.k }); return; }
    if (m.weg) { for (const n of m.nr) this.e.clip(n, 0, 0); this.bloecke = this.bloecke.filter((b) => b.k !== m.weg); return; }
    if (m.ohr) { const e = this.e; new Float32Array(e.memory.buffer, e.p_ri(), m.ohr.length).set(m.ohr); new Float32Array(e.memory.buffer, e.p_re(), m.rest.length).set(m.rest); return; } if (m.radius) { this.e.radius(m.radius); return; }
    if (m.kopf) { this.h = m.kopf; this.h.t = currentTime - Math.min(.1, m.kopf.alt); return; } if (m.leer) { this.plan = this.plan.filter((p) => p.k !== m.leer); return; }
    for (const c of m.tu) { if (c.t > currentTime + .003) { let i = this.plan.length; while (i && this.plan[i - 1].t > c.t) i--; this.plan.splice(i, 0, c); } else this.tu(c); }
  }
  tu({ a, i, v }) {
    const e = this.e, Q = this.Q[i]; switch (a) {
      case 'quelle': e.quelle(i, v[0], v[1]); e.hall(i, v[2]); e.nahkraft(i, v[3]); e.dumpf(i, 20000); e.pegel(i, 1, 0); Q.mit = v[4] || 0; Q.wackel = v[5] || 0; Q.weg = null; Q.neu = true; Q.gk = 1; break;
      case 'weg': { const last = this.ort(Q), K = v.keys; if (v.ab) K.unshift([0, ...last]); Q.weg = { K, t: currentTime, loop: v.loop, k: 0 }; Q.neu = !!v.neu || !Q.weg; break; }
      case 'ort': Q.weg = null; Q.ziel = v.slice(0, 3); Q.neu = true; break;
      case 'spiel': e.spiel(i, ...v); break; case 'pegel': e.pegel(i, ...v); break; case 'tempo': e.tempo(i, v[0]); break; case 'stopp': e.stopp(i, v[0]); break; case 'hall': e.hall(i, v[0]); break; case 'dumpf': e.dumpf(i, v[0]); break; case 'mit': Q.mit = v[0]; break;
      case 'raum': e.raumform(...v.slice(0, 6)); e.raumklang(...v.slice(6)); break; case 'gesamt': this.gz = v[0]; this.gt = v[1]; break; case 'offen': e.offen(v[0]); break; case 'aus': for (let k = v[0]; k < v[1]; k++) e.stopp(k, v[2]); break;
    }
  }
  /** Ort einer Quelle jetzt: [az, el, r] in Grad und Metern */
  ort(Q) {
    const W = Q.weg; if (!W) return Q.ziel || [0, 0, 1]; const K = W.K, L = K[K.length - 1][0]; let t = currentTime - W.t; if (W.loop) t %= L; if (t >= L) { const k = K[K.length - 1]; Q.ziel = [k[1], k[2], k[3]]; Q.extra = k; if (!W.loop) Q.weg = null; return Q.ziel; }
    let j = W.k; if (j >= K.length - 1 || K[j][0] > t) j = 0; while (j < K.length - 2 && K[j + 1][0] <= t) j++; W.k = j; const n = K.length, b = K[j], c = K[j + 1], a = K[j - 1] || (W.loop ? K[n - 2] : b), d = K[j + 2] || (W.loop ? K[1] : c), u = (t - b[0]) / Math.max(1e-4, c[0] - b[0]), dreh2 = W.loop ? K[n - 1][1] - K[0][1] : 0, aw = !K[j - 1] && W.loop ? a[1] - dreh2 : a[1], dw = !K[j + 2] && W.loop ? d[1] + dreh2 : d[1]; const o = [cr(aw, b[1], c[1], dw, u), cr(a[2], b[2], c[2], d[2], u), Math.max(.1, cr(a[3], b[3], c[3], d[3], u))]; Q.extra = b.length > 4 || c.length > 4 ? [0, 0, 0, 0, (b[4] ?? 1) + ((c[4] ?? 1) - (b[4] ?? 1)) * u, (b[5] ?? 1) + ((c[5] ?? 1) - (b[5] ?? 1)) * u] : null; return o;
  }
  kopf() { // Haltung zu der Zeit, zu der man diesen Block wirklich hört
    const h = this.h, v = Math.min(.28, currentTime - h.t + h.vor); let k = 1; while (k < 3 && STUFEN[k][0] < v) k++; const a = STUFEN[k - 1], b = STUFEN[k], u = (v - a[0]) / (b[0] - a[0]), g = [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * u), al = Math.max(0, 1 - Math.max(0, currentTime - h.t - .15) * 4), r = [0, 1, 2].map((i) => (h.w[0][i] * g[0] + h.w[1][i] * g[1] + h.w[2][i] * g[2]) * al), w = Math.hypot(...r), m = Math.min(w, .6), s = w > 1e-6 ? Math.sin(m / 2) / w : 0, z = mal(h.q, [r[0] * s, r[1] * s, r[2] * s, Math.cos(m / 2)]);
    const q = this.q, vz = q[0] * z[0] + q[1] * z[1] + q[2] * z[2] + q[3] * z[3] < 0 ? -1 : 1, e = 1 - Math.exp(-B / sampleRate / .014); let l = 0; for (let i = 0; i < 4; i++) { q[i] += (z[i] * vz - q[i]) * e; l += q[i] * q[i]; } l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) q[i] *= l; for (let i = 0; i < 3; i++) this.hp[i] += (h.p[i] - this.hp[i]) * e * .4;
    const f = dreh(q, [0, 1, 0]), y = Math.atan2(f[0], f[1]); let d = y - this.lz; d = Math.atan2(Math.sin(d), Math.cos(d)); this.lz += d * (1 - Math.exp(-B / sampleRate / .3)); const n = dreh(q, [0, .035, .105]); // die Ohren sitzen etwas vor und über dem Nackengelenk
    this.e.kopf(q[0], q[1], q[2], q[3], n[0] + this.hp[0], n[1] - .035 + this.hp[1], n[2] - .105 + this.hp[2]);
  }
  process(ein, aus) {
    const e = this.e, T = currentTime; while (this.plan.length && this.plan[0].t <= T + B / sampleRate / 2) this.tu(this.plan.shift()); this.kopf();
    for (let i = 0; i < 32; i++) { const Q = this.Q[i]; let [a, l, r] = this.ort(Q); if (Q.extra) { if (Q.extra[4] !== undefined && Q.weg) e.pegel(i, Q.extra[4], .01); if (Q.extra[5] !== undefined && Q.weg) e.tempo(i, Q.extra[5]); Q.extra = null; } if (Q.wackel) { const t = T + i * 7; a += Q.wackel * (Math.sin(t * 1.3) + .6 * Math.sin(t * 2.9)) / Math.max(.2, r); l += Q.wackel * .5 * Math.sin(t * 1.9 + 2) / Math.max(.2, r); } Q.jetzt = [a, l, r]; a = a * Math.PI / 180 + this.lz * Q.mit; l *= Math.PI / 180; const c = Math.cos(l) * r; e.ort(i, Math.sin(a) * c, Math.cos(a) * c, Math.sin(l) * r, Q.neu ? 1 : 0); Q.neu = false; }
    this.puffer(); for (let i = 0; i < 12; i++) { const x = ein[i]?.[0]; x ? this.ein[i].set(x) : this.ein[i].fill(0); } this.g += (this.gz - this.g) * (1 - Math.exp(-B / sampleRate / (this.gt || .08))); e.block(this.g); const o = aus[0]; o[0].set(this.aus.subarray(0, B)); o[1]?.set(this.aus.subarray(B)); aus[1]?.[0]?.set(this.send);
    if (++this.n % 12 === 0) this.port.postMessage({ da: this.Q.map((Q, i) => { const p = e.lautheit(i); return p > 1e-4 ? [i, Q.jetzt[0] + this.lz * Q.mit * 180 / Math.PI, Q.jetzt[1], Q.jetzt[2], p] : null; }).filter(Boolean) }); return true;
  }
}
registerProcessor('kopfkino-raum', Werk);
/** Echte Orte und echter Nachhall (vier Kanäle Ambisonics) drehen sich gegen den Kopf, dazu kommt die Klangmaschine. Teilt sich deren Speicher und Kopfhaltung. */
class Bett extends AudioWorkletProcessor {
  constructor() { super(); this.leer = 9; }
  process([ort, dazu], [aus]) {
    const w = globalThis.kopfkinoWerk; if (!w) return true; w.puffer(); const da = ort.length > 3; this.leer = da ? 0 : this.leer + 1; for (let c = 0; c < 4; c++) da ? w.ortE[c].set(ort[c]) : w.ortE[c].fill(0); for (let c = 0; c < 2; c++) dazu[c] ? w.dazu.set(dazu[c], c * B) : w.dazu.fill(0, c * B, (c + 1) * B);
    w.e.bett(this.leer > 2 ? 1 : 0); aus[0].set(w.dazu.subarray(0, B)); aus[1].set(w.dazu.subarray(B)); return true;
  }
}
registerProcessor('kopfkino-bett', Bett);
