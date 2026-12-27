// Laedt die kompakten Binaerdateien (quantisierte Meshes) und Texturen.
import * as THREE from './three.module.min.js';
const TYPES = { uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array };
const here = new URL('../data/', import.meta.url).href;
let manifest = null;

export async function loadManifest() {
  manifest ??= await (await fetch(here + 'manifest.json')).json();
  return manifest;
}

// Fortschritt ueber alle laufenden Downloads
export const progress = { done: 0, total: 0, cb: null };
async function fetchBin(name) {
  const r = await fetch(here + name + '.json');
  if (!r.ok) throw new Error(name + ' fehlt (' + r.status + ')');
  const s = atob((await r.json()).d), a = new Uint8Array(s.length); // Base64 -> Bytes
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  const b = a.buffer;
  progress.done += b.byteLength;
  progress.cb?.(progress.done);
  return b;
}

function reader(buffer, heads) {
  return (key, scale = true) => {
    const h = heads[key];
    if (!h) return null;
    const raw = new TYPES[h.t](buffer, h.o, h.n);
    if (h.lo) {
      const out = new Float32Array(h.n);
      for (let i = 0; i < h.n; i++) out[i] = raw[i] * h.sc[i % 3] + h.lo[i % 3];
      return out;
    }
    if (h.q && scale) {
      const out = new Float32Array(h.n);
      for (let i = 0; i < h.n; i++) out[i] = raw[i] * h.q;
      return out;
    }
    return raw;
  };
}
const uvs = (u) => {
  const o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) o[i] = (u[i] - 8192) / 8192;
  return o;
};

/** Naeht offene Raender zusammen, die dicht beieinander liegen (Handgelenke von 'm'): der Rand mit
 *  weniger Punkten bekommt die fehlenden dazu, danach haben beide Seiten dieselben Punkte und Gewichte. */
function sew(b, near = .002) {
  const { P, I } = b, n = P.length / 3, ids = new Map(), id = new Int32Array(n), same = [];
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 2e4)).join(); let v = ids.get(k); if (v === undefined) { ids.set(k, (v = same.length)); same.push([]); } id[i] = v; same[v].push(i); }
  const E = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[I[t + k]], c = id[I[t + (k + 1) % 3]], key = Math.min(a, c) + '_' + Math.max(a, c), e = E.get(key); if (e) e.n++; else E.set(key, { n: 1, a, c, t, k }); }
  const next = new Map(), loops = [], seen = new Set(); for (const e of E.values()) if (e.n === 1) next.set(e.a, e);
  for (const s of next.keys()) { const l = []; let i = s; while (next.has(i) && !seen.has(i)) { seen.add(i); const e = next.get(i); l.push(e); i = e.c; } if (i === s && l.length > 8) loops.push(l); }
  const at = (v) => { const o = same[v][0] * 3; return [P[o], P[o + 1], P[o + 2]]; }, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), add = { P: [], U: [], J: [], W: [], H: [], A: [] }, I2 = Array.from(I); let m = n;
  for (const K of loops) for (const F of loops) {
    if (F.length !== K.length * 2) continue;
    const hit = K.map((e) => { let j = -1, d = near; F.forEach((f, i) => { const q = dist(at(e.a), at(f.a)); if (q < d) { d = q; j = i; } }); return j; }); if (hit.some((j) => j < 0) || new Set(hit).size !== K.length) continue;
    const copy = (to, from) => { for (const v of same[to]) { for (let c = 0; c < 3; c++) P[v * 3 + c] = P[from * 3 + c]; for (let c = 0; c < 4; c++) { b.J[v * 4 + c] = b.J[from * 4 + c]; b.W[v * 4 + c] = b.W[from * 4 + c]; } b.H[v] = b.H[from]; b.A[v] = b.A[from]; } };
    K.forEach((e, i) => { // Kante teilen: Mittelpunkt liegt genau auf dem Zwischenpunkt des feinen Randes
      const L = F.length, x = hit[i], y = hit[(i + 1) % K.length], mid = (x + 1) % L === (y + L - 1) % L ? (x + 1) % L : (x + L - 1) % L, f = same[F[mid].a][0], v0 = I[e.t + e.k], v1 = I[e.t + (e.k + 1) % 3], v2 = I[e.t + (e.k + 2) % 3];
      for (let c = 0; c < 3; c++) add.P.push(P[f * 3 + c]); for (let c = 0; c < 2; c++) add.U.push((b.U[v0 * 2 + c] + b.U[v1 * 2 + c]) / 2); for (let c = 0; c < 4; c++) { add.J.push(b.J[f * 4 + c]); add.W.push(b.W[f * 4 + c]); } add.H.push(b.H[f]); add.A.push(b.A[f]);
      I2[e.t] = v0; I2[e.t + 1] = m; I2[e.t + 2] = v2; I2.push(m, v1, v2); m++; });
    K.forEach((e, i) => copy(e.a, same[F[hit[i]].a][0]));
  }
  if (m === n) return b;
  const grow = (a, x) => { const o = new a.constructor(a.length + x.length); o.set(a); o.set(x, a.length); return o; };
  return { P: grow(P, add.P), U: grow(b.U, add.U), J: grow(b.J, add.J), W: grow(b.W, add.W), H: grow(b.H, add.H), A: grow(b.A, add.A), I: new I.constructor(I2) };
}

const cache = new Map();
const once = (key, fn) => {
  if (!cache.has(key)) cache.set(key, fn().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
};

/** Grundfigur 'f' oder 'm': Koerper, Schuhe, Gesicht */
export const loadBase = (b) => once('base' + b, async () => {
  const man = await loadManifest();
  const [bb, hb] = await Promise.all([fetchBin(b), fetchBin(b + '_head')]);
  const g = reader(bb, man[b].buf), h = reader(hb, man[b + 'h'].buf), hm = man[b + 'h'];
  const mesh = (k) => ({ P: g(k + 'P'), U: uvs(g(k + 'U')), J: g(k + 'J'), W: g(k + 'W'), I: g(k + 'I') });
  return {
    id: b, bones: man[b].bones, parent: man[b].parent, joint: man[b].joint,
    body: sew({ ...mesh('body'), H: g('bodyH'), A: g('bodyA') }),
    head: {
      P: h('P'), U: uvs(h('U')), J: h('J'), W: h('W'), I: h('I'), G: h('G'), groups: hm.groups, eye: hm.eye,
      presets: hm.presets.map((_, i) => ({ d: h('S' + i), eye: hm.peye[i] })),
      expr: Object.fromEntries(hm.expr.map((e) => [e, h('E_' + e)])), RB: h('RB'), RF: h('RF'),
    },
  };
});

export const loadHair = (n) => once('hair' + n, async () => {
  const man = await loadManifest(), m = man.hair[n], g = reader(await fetchBin('hair_' + n), m.buf);
  return { ...m, P: g('P'), U: uvs(g('U')), J: g('J'), W: g('W'), M: g('M'), I: g('I') };
});

export function loadTex(name, repeat = false) {
  const key = 'tex' + name;
  if (cache.has(key)) return cache.get(key);
  let ok; const ready = new Promise((r) => (ok = r)), t = new THREE.TextureLoader().load(here + name + '.webp', () => { ok(); progress.cb?.(progress.done); }, undefined, () => { cache.delete(key); ok(); }); t.userData.ready = ready;
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
/** wartet, bis diese Bilder da sind (hoechstens zehn Sekunden) */
export const texReady = (names) => Promise.race([Promise.all(names.map((n) => loadTex(n).userData.ready)), new Promise((r) => setTimeout(r, 10000))]);
