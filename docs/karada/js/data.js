// Laedt die kompakten Binaerdateien (quantisierte Meshes) und Texturen.
import * as THREE from './three.module.min.js';
const TYPES = { uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array, int16: Int16Array, uint32: Uint32Array };
const here = new URL('../data/', import.meta.url).href;
let manifest = null;
/** Windows-Programm: eigene, neue Modelle unter denselben Namen (f -> f2) */
const PRO = globalThis.EIGA_PRO ? 'data2' : '', NEU = (n) => (!PRO ? n : /^[fm](_|$)/.test(n) ? n[0] + '2' + n.slice(1) : n.replace(/^hair_/, 'hair2_'));

export async function loadManifest() {
  manifest ??= await (await fetch(here + 'manifest.json')).json();
  if (PRO && !manifest.neu) { const q = await (await fetch(here + 'manifest2.json')).json(); manifest = { ...manifest, ...q, hair: { ...manifest.hair, ...q.hair }, neu: 1 }; }
  return manifest;
}

// Fortschritt ueber alle laufenden Downloads
export const progress = { done: 0, total: 0, cb: null };
async function fetchBin(name) {
  const r = await fetch(here + NEU(name) + '.json');
  if (!r.ok) throw new Error(name + ' fehlt (' + r.status + ')');
  let j; if (r.body?.getReader && !window.KARADA) { const R = r.body.getReader(), T = []; let n = 0; for (;;) { const { done, value } = await R.read(); if (done) break; T.push(value); n += value.length; progress.done += value.length; progress.cb?.(progress.done); } const u = new Uint8Array(n); let p = 0; for (const t of T) { u.set(t, p); p += t.length; } j = JSON.parse(new TextDecoder().decode(u)); } else { const t = await r.text(); progress.done += t.length; j = JSON.parse(t); }
  const s = atob(j.d), a = new Uint8Array(s.length); // Base64 -> Bytes
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  const b = a.buffer;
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
    id: b, lm: man[b].lm, bones: man[b].bones, parent: man[b].parent, joint: man[b].joint,
    body: { ...mesh('body'), H: g('bodyH'), A: g('bodyA') },
    head: {
      P: h('P'), U: uvs(h('U')), J: h('J'), W: h('W'), I: h('I'), G: h('G'), groups: hm.groups, eye: hm.eye,
      presets: hm.presets.map((_, i) => ({ d: h('S' + i), eye: hm.peye[i] })),
      expr: Object.fromEntries(hm.expr.map((e) => [e, h('E_' + e)])), RB: h('RB'), RF: h('RF'), ...(man[b].lm ? { fein: { 1: h('D1'), 2: h('D2') } } : {}),
    },
  };
});

export const loadHair = (n) => once('hair' + n, async () => {
  const man = await loadManifest(), m = man.hair[n], g = reader(await fetchBin('hair_' + n), m.buf);
  return { ...m, P: g('P'), U: uvs(g('U')), J: g('J'), W: g('W'), M: g('M'), I: g('I') };
});

/** genaehtes Kleidungsstueck (nur Windows-Programm) */
export const ladeStueck = (b, n, m) => once('kleid' + b + n, async () => { const g = reader(await fetchBin(b + '_k_' + n), m.buf); return Object.fromEntries('PJWBGSNIDAF'.split('').map((k) => [k, g(k)])); });

/** Zuordnung der Punkte zwischen Frau und Mann (nur Windows-Programm) */
export const ladePaar = () => once('paar', async () => { const j = await (await fetch(here + 'paar2.json')).json(); return Object.fromEntries(Object.entries(j).map(([k, v]) => { const s = atob(v), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return [k, new Uint16Array(a.buffer)]; })); });

export function loadTex(name, repeat = false) {
  const key = 'tex' + name;
  if (cache.has(key)) { const t = cache.get(key); if (repeat && t.wrapS !== THREE.RepeatWrapping) { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (t.image) t.needsUpdate = true; } return t; }
  let ok; const ready = new Promise((r) => (ok = r)), t = new THREE.TextureLoader().load(here + NEU(name) + '.webp', () => { ok(); progress.cb?.(progress.done); }, undefined, () => { cache.delete(key); ok(); }); t.userData.ready = ready;
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
/** wartet, bis diese Bilder da sind (hoechstens zehn Sekunden) */
export const texReady = (names) => Promise.race([Promise.all(names.map((n) => loadTex(n).userData.ready)), new Promise((r) => setTimeout(r, 10000))]);
