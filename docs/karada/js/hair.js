// Frisur mit Haarknochen und Federphysik (Verlet, wie im VRM-Standard)
import * as THREE from './three.module.min.js';
import { weld, normals } from './shape.js';
import { GUETE } from './pro/guete.js';
const PRO = !!globalThis.EIGA_PRO;
const Y0 = .055; // ab hier abwaerts wirkt der Laengenregler
export function hairShape(P, L, V, out, F = 0, B = 0, map = null, wide = 0, front = null, W = 0, ph = null) { // F: Pony, B: Breite unten, map: Schaedelkarte, wide: Kopfbreite, front: 1 = Ponystraehne, 0 = lange Seitenstraehne
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2]; const r = Math.hypot(x, (y - .11), z);
    const k = 1 + V * .16 * Math.min(1, r / .1); x *= k; z = z * k; if (y > .11) y = .11 + (y - .11) * (1 + V * .22);
    if (F) { const w = Math.min(1, Math.max(0, (z - .028) / .034)) * Math.min(1, Math.max(0, (.074 - Math.abs(x)) / .022)) * (front ? front[i / 3] : 1); if (w > 0 && y < .150) y = .150 + (y - .150) * (1 + F * (F > 0 ? .42 : .55) * w); }
    if (B) { const w = Math.min(1, Math.max(0, (.10 - y) / .16)); x *= 1 + B * .55 * w; z *= 1 + B * .30 * w * (z < 0 ? 1 : 0); }
    if (wide) x *= 1 + wide * .09 * Math.min(1, Math.max(0, (z + .06) / .05)); if (map) { // nie tiefer als die Kopfhaut: Abstand der Grundfrisur bleibt mindestens teilweise erhalten
      const w = Math.min(1, Math.max(0, (P[i + 1] - .035) / .03)), c = map.c; if (w > 0) { const X = P[i], Y = P[i + 1] - c[1], Z = P[i + 2] - c[2], gap = Math.hypot(X, Y, Z) - map.was(X, Y, Z), x1 = x - c[0], y1 = y - c[1], z1 = z - c[2], r1 = Math.hypot(x1, y1, z1) || 1, need = map.now(x1, y1, z1) + Math.max(-.004, Math.min(gap, .0045 + .3 * Math.max(0, gap))); if (r1 < need && gap > -.012) { const k = 1 + (need / r1 - 1) * w; x = c[0] + x1 * k; y = c[1] + y1 * k; z = c[2] + z1 * k; } } }
    if (y < Y0) y = Y0 + (y - Y0) * L;
    if (W) { /* Wellen: jede Straehne schwingt fuer sich, nach unten immer weiter; der Pony biegt sich nur leicht */ const s = ph ? ph[i / 3] : 0, vorn = front ? front[i / 3] : 0, t = Math.min(1, Math.max(0, (.125 - y) / .20)), a = W * t * t * (3 - 2 * t) * .021 * (1 - vorn * .75), w = (y - .1) * 50 / (1 + .35 * Math.max(0, .1 - y) * 4) + s, n = Math.hypot(x, z) || 1, r = Math.sin(w) * a, q = Math.cos(w) * a * .75; x += x / n * (r + a * .55) - z / n * q; z += z / n * (r * .8 + (z < 0 ? a * .35 : 0)) + x / n * q; }
    out[i] = x; out[i + 1] = y; out[i + 2] = z;
  }
  return out;
}
/** Viele Straehnen, ein Licht: die Normalen neigen sich zur runden Kopfform, damit Licht und Schatten als grosse Flaechen liegen */
function ruhig(P, N, k = .85) { for (let i = 0; i < P.length; i += 3) { const y = P[i + 1], h = Math.min(1, Math.max(0, (y - .02) / .10)); let x = P[i], v = (y - .10) * h, z = P[i + 2] + .012; const l = Math.hypot(x, v, z) || 1, a = N[i] * x + N[i + 1] * v + N[i + 2] * z, w = k * Math.min(1, Math.max(0, a / l * 1.6 + .25)); x = N[i] + x / l * w; v = N[i + 1] + v / l * w; z = N[i + 2] + z / l * w; const m = Math.hypot(x, v, z) || 1; N[i] = x / m; N[i + 1] = v / m; N[i + 2] = z / m; } }
const n1 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), s1 = new THREE.Vector3();
// Welche Materialgruppe Schmuck ist und welche ausgeblendet wird
export const HAIRX = globalThis.EIGA_PRO ? { pferde: { acc: 1 }, zoepfe: { acc: 1 } } /* neue Modelle: jede Frisur ist ein eigenes Netz */ : { bob: { acc: 1 }, flauschig: { acc: 2 }, seitlich: { acc: 2 }, zoepfe: { acc: 1 }, stufen: { file: 'wolf', hide: 2 },
  // Aus Straehnen zweier Frisuren zusammengesetzt: file = Laengen, dazu = Pony. welle und lang: Grundform
  seide: { file: 'hime', dazu: 'wolf', acc: 9, lang: .18 }, wellen: { file: 'hime', dazu: 'zoepfe', acc: 9, welle: .8, lang: .12 }, romantik: { file: 'hime', dazu: 'kurz', acc: 9, welle: .45, lang: .3 }, scheitel: { file: 'hime', dazu: 'zoepfe', acc: 9, welle: 1, lang: .1, scheitel: .80 }, mitte: { file: 'hime', dazu: 'wolf', acc: 9, lang: .18, scheitel: .85, ansatz: .18 }, pferde: { file: 'zoepfe', dazu: 'zoepfe', schweif: 1, acc: 9, welle: .35, lang: 0 } };
/** Zusammenhaengende Straehnen: je Vertex die Nummer, je Straehne Ausdehnung und Material */
function teile(h) {
  const w = weld(h.P), n = h.M.length, p = Int32Array.from({ length: w.n }, (_, i) => i), top = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (let t = 0; t < h.I.length; t += 3) { const a = top(w.id[h.I[t]]); p[top(w.id[h.I[t + 1]])] = a; p[top(w.id[h.I[t + 2]])] = a; }
  const id = Int32Array.from({ length: n }, (_, i) => top(w.id[i])), C = new Map(); for (let i = 0; i < n; i++) { let c = C.get(id[i]); if (!c) C.set(id[i], (c = { m: h.M[i], lo: [9, 9, 9], hi: [-9, -9, -9] })); for (let k = 0; k < 3; k++) { const v = h.P[i * 3 + k]; if (v < c.lo[k]) c.lo[k] = v; if (v > c.hi[k]) c.hi[k] = v; } } return { id, C };
}
const PONY = (c) => c.hi[2] > .068 && c.lo[1] > .025 && c.lo[2] > -.02, SEITE = (c) => c.hi[2] > .055 && c.lo[2] > .012 && c.lo[1] > -.045 && c.lo[1] <= .025, SCHWEIF = (c) => c.lo[1] < -.045 && c.hi[1] < .185;
/** Neue Frisur aus zwei vorhandenen */
export function mische(X, a, b) {
  const teil = (h, wahl, dreh) => { const T = teile(h), ja = new Set([...T.C].filter(([, c]) => wahl(c)).map(([k]) => k)), V = [], neu = new Int32Array(h.M.length).fill(-1); for (let i = 0; i < neu.length; i++) if (ja.has(T.id[i])) { neu[i] = V.length; V.push(i); } const I = []; for (let t = 0; t < h.I.length; t += 3) if (neu[h.I[t]] >= 0) I.push(neu[h.I[t]], neu[h.I[t + 1]], neu[h.I[t + 2]]); return { h, V, I, dreh, C: T.C, id: T.id }; };
  const L = X.schweif ? [teil(a, (c) => c.m === 0 && !SCHWEIF(c) && c.hi[1] < .242), teil(a, (c) => c.m === 0 && SCHWEIF(c), 1)] : [teil(a, (c) => !PONY(c) && c.m !== 1), teil(b, (c) => c.m < 2 && (PONY(c) || SEITE(c)))]; if (X.scheitel) L[1].auf = X.scheitel;
  /* Mittelscheitel: der Pony schwingt um den Kopf herum zu den Schlaefen, unten am staerksten */ const auf = (P, s, A) => { const t = Math.min(1, Math.max(0, ((X.ansatz || .200) - P[1]) / .135)), w = s * A * t * t * (3 - 2 * t) * Math.max(0, Math.min(1, (P[2] + .01) / .05)), zc = -.012, c = Math.cos(w), d = Math.sin(w), x = P[0] + s * .004 * t, z = P[2] - zc; return [x * c + z * d, P[1], z * c - x * d + zc]; };
  const n = L.reduce((s, q) => s + q.V.length, 0), o = { P: new Float32Array(n * 3), U: new Float32Array(n * 2), J: new Uint8Array(n * 4), W: new Uint8Array(n * 4), M: new Uint8Array(n), I: new Uint32Array(L.reduce((s, q) => s + q.I.length, 0)), par: [], pos: [], springs: [], mats: a.mats.map((m) => [m[0], ...m.slice(1)]) }; let v = 0, t = 0;
  /* hoher Pferdeschwanz: beide Zoepfe wandern an den Hinterkopf und werden zu einem */ const um = (x, y, z, s) => { const dx = (x * s - .078), dy = y - .165, dz = z + .02; return [s * (dz * -.62) * 1.05, .205 + dy * (1.05 + .8 * Math.min(1, Math.max(0, -dy / .12))), -.098 - dx * 1.2]; };
  for (const q of L) { const B0 = o.par.length, h = q.h, benutzt = new Set(); for (const i of q.V) for (let k = 0; k < 4; k++) if (h.W[i * 4 + k]) for (let j = h.J[i * 4 + k]; j >= 0; j = h.par[j]) benutzt.add(j); h.par.forEach((p, i) => { o.par.push(p < 0 ? -1 : p + B0); const P = h.pos[i]; o.pos.push(q.dreh && i > 0 && P[1] < .2 && Math.abs(P[0]) > .05 ? um(...P, P[0] < 0 ? -1 : 1) : q.auf && i > 0 && P[2] > 0 && Math.abs(P[0]) > 1e-4 ? auf(P, Math.sign(P[0]), q.auf) : [...P]); });
    for (const s of h.springs) { const r = s.r.filter((i) => benutzt.has(i)); if (r.length) o.springs.push({ ...s, r: r.map((i) => i + B0) }); }
    for (const i of q.V) { const P = [h.P[i * 3], h.P[i * 3 + 1], h.P[i * 3 + 2]]; if (q.dreh) { const c = q.C.get(q.id[i]); P.splice(0, 3, ...um(...P, c.lo[0] < 0 ? -1 : 1)); } else if (q.auf) { const c = q.C.get(q.id[i]), m = (c.lo[0] + c.hi[0]) / 2; P.splice(0, 3, ...auf(P, m < 0 ? -1 : 1, q.auf)); } o.P.set(P, v * 3); o.U[v * 2] = h.U[i * 2]; o.U[v * 2 + 1] = h.U[i * 2 + 1]; for (let k = 0; k < 4; k++) { o.J[v * 4 + k] = h.J[i * 4 + k] + B0; o.W[v * 4 + k] = h.W[i * 4 + k]; } o.M[v] = q.dreh ? 5 : h === a ? h.M[i] : 0; v++; }
    const d = v - q.V.length; for (const i of q.I) o.I[t++] = i + d; }
  return o;
}
export class Hair {
  constructor(h) {
    this.h = h; this.group = new THREE.Object3D(); this.w = weld(h.P); const n = h.par.length;
    this.pos0 = new Float32Array(n * 3); h.pos.forEach((p, i) => this.pos0.set(p, i * 3)); this.pos = this.pos0.slice();
    this.bones = h.par.map(() => new THREE.Bone()); this.bones.forEach((b, i) => (h.par[i] < 0 ? this.group : this.bones[h.par[i]]).add(b));
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    const g = (this.geo = new THREE.BufferGeometry()); this.P = new Float32Array(h.P.length); this.N = new Float32Array(h.P.length);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(h.U, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(h.J, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(h.W, 4, true));
    g.setAttribute('mat', new THREE.BufferAttribute(this.strands(h), 1)); g.setIndex(new THREE.BufferAttribute(h.I, 1));
    const kids = h.par.map(() => []); h.par.forEach((p, i) => p >= 0 && kids[p].push(i)); this.js = [];
    const add = (i, s, n = 0) => { if (!kids[i].length) return; this.js.push({ qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), i, lim: Math.cos([.95, .7, .5, .42][Math.min(3, n)]), c: kids[i][0], s: s.s, g: s.g, d: s.d, r: s.h, cur: new THREE.Vector3(), prev: new THREE.Vector3(), axis: new THREE.Vector3(), len: 0 }); kids[i].forEach((k) => add(k, s, n + 1)); };
    h.springs.forEach((s) => s.r.forEach((r) => add(r, s))); this.fresh = true;
  }
  /** Material je Vertex, dazu im Nachkomma eine Zufallszahl je Strähne (fuer gefaerbte Straehnen) */
  strands(h) {
    const n = h.M.length, w = this.w, p = Int32Array.from({ length: w.n }, (_, i) => i), top = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (let t = 0; t < h.I.length; t += 3) { const a = top(w.id[h.I[t]]); p[top(w.id[h.I[t + 1]])] = a; p[top(w.id[h.I[t + 2]])] = a; }
    const low = new Float32Array(w.n).fill(9), q = (y) => { const t = Math.min(1, Math.max(0, (y + .005) / .04)); return t * t * (3 - 2 * t); }; for (let i = 0; i < n; i++) { const c = top(w.id[i]); low[c] = Math.min(low[c], h.P[i * 3 + 1]); } this.frontP = Float32Array.from({ length: n }, (_, i) => q(low[top(w.id[i])]));
    { const m = h.pos.map((p) => p[1]); for (let i = h.par.length - 1; i >= 0; i--) for (let j = i; h.par[j] >= 0; j = h.par[j]) if (h.par[h.par[j]] >= 0 || h.pos[h.par[j]][1] < .16) m[h.par[j]] = Math.min(m[h.par[j]], m[i]); this.frontB = Float32Array.from(m, q); }
    const frei = new Float32Array(w.n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) if (h.par[h.J[i * 4 + k]] >= 0) s += h.W[i * 4 + k]; const c = top(w.id[i]); frei[c] = Math.max(frei[c], s / 255); } // was am Kopf anliegt, schwingt nicht und bekommt keine Straehnenfarbe
    const F = new Float32Array(w.n); let all = 0; for (let t = 0; t < h.I.length; t += 3) { const [a, b, c] = [h.I[t] * 3, h.I[t + 1] * 3, h.I[t + 2] * 3], q = (k) => [h.P[b + k] - h.P[a + k], h.P[c + k] - h.P[a + k]], [x, X] = q(0), [y, Y] = q(1), [z, Z] = q(2), s = Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X); F[top(w.id[h.I[t]])] += s; all += s; } for (let i = 0; i < w.n; i++) if (F[i] > .08 * all) frei[i] = 0; // ganze Kopfhaelften auch nicht
    this.phase = Float32Array.from({ length: n }, (_, i) => { const r = Math.sin(top(w.id[i]) * 78.233) * 43758.5453; return (r - Math.floor(r)) * 2.6; }); const o = new Float32Array(n); for (let i = 0; i < n; i++) { const c = top(w.id[i]), r = Math.sin(c * 12.9898) * 43758.5453; o[i] = h.M[i] + (frei[c] > .5 ? r - Math.floor(r) : .999) * .08; } return o;
  }
  shape(L, V, F = 0, W = 0, map = null, wide = 0, C = 0) { this.form_ = (this.form_ || 0) + 1;
    const { h } = this; hairShape(h.P, L, V, this.P, F, W, map, wide, this.frontP, C, this.phase); hairShape(this.pos0, L, V, this.pos, F, W, map, wide, this.frontB); normals(this.P, h.I, this.w, this.N); if (globalThis.EIGA_PRO) ruhig(this.P, this.N); let lo = 9;
    for (let i = 1; i < this.P.length; i += 3) lo = Math.min(lo, this.P[i]); this.low = lo;
    this.bones.forEach((b, i) => { const p = h.par[i], o = i * 3; b.position.set(this.pos[o] - (p < 0 ? 0 : this.pos[p * 3]), this.pos[o + 1] - (p < 0 ? 0 : this.pos[p * 3 + 1]), this.pos[o + 2] - (p < 0 ? 0 : this.pos[p * 3 + 2])); this.skeleton.boneInverses[i].makeTranslation(-this.pos[o], -this.pos[o + 1], -this.pos[o + 2]); });
    for (const j of this.js) { j.axis.copy(this.bones[j.c].position); j.len = j.axis.length(); j.axis.normalize(); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; this.geo.computeBoundingSphere(); /* Schwung bleibt: neue Laengen und Formen uebernimmt die Physik im naechsten Schritt */
  }
  kick(at, dir, r, s) { for (const j of this.js) { const w = Math.max(0, 1 - j.cur.distanceTo(at) / r) * s + s * .1; j.prev.addScaledVector(dir, -w); } }
  /** spheres: [{c:Vector3 (Welt), r}]; o: Schwung 0..1, Schwerkraft */
  step(dt, spheres, wind, o) { // immer in Schritten um 1/60 s: so schwingt Haar bei 30 (Stromsparmodus), 60 und 120 Bildern je Sekunde gleich
    if (this.fresh || dt <= 0) { const neu = this.fresh; this.schritt(dt, spheres, wind, o); if (neu && PRO && this.still) { this.still = false; for (const j of this.js) j.prev.copy(j.cur); } else if (neu && PRO) { /* Windows: frisch gekaemmtes Haar faellt erst zur Ruhe, bevor man es sieht */ this.zaeh = .80; for (let i = 0; i < 110; i++) { if (i === 80) this.zaeh = .93; this.schritt(1 / 60, spheres, wind, o); } this.zaeh = 0; for (const j of this.js) j.prev.copy(j.cur); } for (const j of this.js) { j.qb.copy(this.bones[j.i].quaternion); j.qa.copy(j.qb); } return; } this.rest = (this.rest || 0) + dt; if (this.rest < 1 / 75) return this.zeige(1);
    const z = Math.min(this.rest, 1 / 30), n = Math.max(1, Math.round(z * 60)); this.rest = 0; const fein = dt < 1 / 75; if (fein) this.js.forEach((j) => j.qa.copy(j.qb)); for (let i = 0; i < n; i++) this.schritt(z / n, spheres, wind, o); this.js.forEach((j) => j.qb.copy(this.bones[j.i].quaternion)); if (fein) this.zeige(.5);
  }
  /** ueber 75 Bildern je Sekunde: Zwischenbild zwischen den letzten zwei Rechenschritten */
  zeige(t) { for (const j of this.js) this.bones[j.i].quaternion.slerpQuaternions(j.qa, j.qb, t); this.group.updateWorldMatrix(true, false); this.bones[0].updateMatrixWorld(true); }
  /** Windows: Straehnen halten Abstand zu ihren Nachbarn, die Frisur behaelt ihre Fuelle. In Ruhe Nachbar ist, wer beim Kaemmen nah lag */
  fuelle(s) {
    const J = this.js; if (this.fresh) { this.nachbar = null; return; } if (!this.nachbar) { const L = (this.nachbar = []); for (let a = 0; a < J.length; a++) for (let b = a + 1; b < J.length; b++) { const p = J[a], q = J[b], pa = this.bones[p.i], pb = this.bones[q.i]; if (pa.parent === pb || pb.parent === pa || pa.parent === pb.parent) continue; const d = p.cur.distanceTo(q.cur) / s; if (d < .055 && d > .004) L.push(p, q, d * .74); } for (const j of J) j.druck = new THREE.Vector3(); }
    for (const j of J) j.druck.set(0, 0, 0); const L = this.nachbar; for (let i = 0; i < L.length; i += 3) { const p = L[i], q = L[i + 1], r = L[i + 2] * s; v4.copy(q.cur).sub(p.cur); const d = v4.lengthSq(); if (d >= r * r || d < 1e-9) continue; v4.multiplyScalar((r / Math.sqrt(d) - 1) * .22); q.druck.add(v4); p.druck.sub(v4); } for (const j of J) j.druck.clampLength(0, .006 * s);
  }
  schritt(dt, spheres, wind, o = { sw: .5, g: 1 }) {
    dt = Math.min(dt, 1 / 30); this.group.updateWorldMatrix(true, false);
    this.bones[0].updateMatrixWorld(true);
    const kS = o.sw < .5 ? 2.6 - o.sw * 3.2 : 1.45 - o.sw * .9, kD = 1.25 - o.sw * .7, kG = o.g, hz = dt * 60, f = this.dt0 && dt > 0 ? Math.min(2, Math.max(.5, dt / this.dt0)) : 1, was = (this.at ??= new THREE.Vector3()), go = (this.go ??= new THREE.Vector3()), root = v1.setFromMatrixPosition(this.bones[0].matrixWorld); // Traegheit: Rumms und Huepfer des Kopfes kommen nur gedaempft im Haar an
    go.copy(root).sub(was).multiplyScalar(.74); was.copy(root); if (PRO && GUETE.haar) this.fuelle(s1.setFromMatrixScale(this.bones[0].matrixWorld).x);
    if (PRO) (this.zumKopf ??= new THREE.Matrix4()).copy(this.bones[0].matrixWorld).invert();
    for (const j of this.js) {
      const b = this.bones[j.i]; b.quaternion.identity(); b.updateMatrixWorld(); b.matrixWorld.decompose(v1, q1, s1); const len = j.len * s1.x;
      v2.copy(j.axis).applyQuaternion(q1); // Ruherichtung in der Welt
      let nah = 0; if (this.fresh) { j.cur.copy(v2).multiplyScalar(len).add(v1); j.prev.copy(j.cur); continue; }
      j.cur.add(go); j.prev.add(go); v3.copy(j.cur).sub(j.prev).multiplyScalar(dt > 0 ? Math.pow(1 - Math.min(.8, j.d * .55 * kD), hz) * f * (this.zaeh || 1) : 0).add(j.cur); const k = dt * hz * s1.x;
      v3.addScaledVector(v2, (j.s * 1.15 + .10) * kS * k); v3.y -= ((j.g + .16) * kG + (kG - 1) * .25) * k; v3.x += wind.x * k; v3.y += (wind.y || 0) * k; v3.z += wind.z * k; if (j.druck) v3.add(j.druck); if (PRO && j.nah && !this.zaeh) v3.lerp(j.cur, .72); /* aufliegendes Haar reibt */
      v3.sub(v1).setLength(len).add(v1);
      for (const s of spheres) { const r = s.r + j.r * s1.x * .4; if (s.e) { v5.copy(s.e).sub(s.c); const q = v4.copy(v3).sub(s.c).dot(v5) / (v5.lengthSq() || 1); v5.multiplyScalar(q < 0 ? 0 : q > 1 ? 1 : q).add(s.c); } else v5.copy(s.c); v4.copy(v3).sub(v5); const l = v4.length(); if (l < r) { if (PRO) { nah++; n1.copy(v4).multiplyScalar(1 / (l || 1)); } v3.copy(v5).addScaledVector(v4, r / (l || 1)).sub(v1).setLength(len).add(v1); } }
      v4.copy(v3).sub(v1).normalize(); const c = v4.dot(v2), lim = j.lim; if (c < lim) { v4.addScaledVector(v2, -c); if (v4.lengthSq() < 1e-6) v4.set(0, 0, 1); v4.normalize().multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(v2, lim); v3.copy(v1).addScaledVector(v4, len); if (PRO && nah) nah = 9; } // Haar knickt nicht um
      if (PRO && nah && !this.zaeh) { /* Koerper und Frisur wollen Verschiedenes: dann wandert die Straehne langsam, statt die Seite zu wechseln */ v5.copy(v3).sub(j.cur); const l = v5.length(), m = (nah === 9 ? .0022 : .012) * s1.x * hz; if (l > m) { v3.copy(j.cur).addScaledVector(v5, m / l).sub(v1).setLength(len).add(v1); v4.copy(v3).sub(v1).normalize(); } }
      if (PRO && !this.zaeh) { /* Das Gesicht bleibt frei: beugt sich der Kopf, faellt das Haar zur Seite und nach vorn, aber nicht als Vorhang vor Augen und Mund */ const c = j.c * 3, x0 = this.pos[c], y0 = this.pos[c + 1], z0 = this.pos[c + 2]; v5.copy(v3).applyMatrix4(this.zumKopf); const tief = Math.max(0, -.055 - v5.y), zm = (z0 > -.03 ? z0 + .016 : Math.min(z0 + .09, .02)) + tief * .55; if (v5.z > zm && Math.abs(v5.x) < .16) { const seite = (v5.x || x0) < 0 ? -1 : 1, d = v5.z - zm; v5.z = zm + d * .06; if (z0 < .075) v5.x += seite * d * .22; v5.applyMatrix4(this.bones[0].matrixWorld); v3.copy(v5).sub(v1).setLength(len).add(v1); v4.copy(v3).sub(v1).normalize(); } }
      const yF = .008 + j.r * s1.x * .5; if (v3.y < yF) { // Boden: lange Haare legen sich hin, die Straehne behaelt ihre Laenge
        const dy = Math.min(0, Math.max(-len, yF - v1.y)); let x = v3.x - v1.x, z = v3.z - v1.z, l = Math.hypot(x, z); if (l < len * .06) { x = v1.x - root.x; z = v1.z - root.z; l = Math.hypot(x, z) || 1; } const h = Math.sqrt(Math.max(0, len * len - dy * dy)) / l; v3.set(v1.x + x * h, v1.y + dy, v1.z + z * h); v4.copy(v3).sub(v1).normalize(); }
      if (dt > 0 && PRO) { /* wer anstoesst, prallt nicht ab, sondern gleitet und wird langsamer */ v5.copy(v3).sub(j.cur); if (j.druck) v5.sub(j.druck); if (nah) { const a = v5.dot(n1); v5.addScaledVector(n1, -a).multiplyScalar(nah > 1 ? .55 : .8); } v5.clampLength(0, .055 * s1.x * hz); j.prev.copy(v3).sub(v5); j.nah = nah > 0; } else if (dt > 0) j.prev.copy(j.cur); else j.prev.add(v3).sub(j.cur); j.cur.copy(v3); q2.setFromUnitVectors(v2, v4); // Weltdrehung → lokal
      q3.copy(q1).invert().multiply(q2).multiply(q1); b.quaternion.copy(q3); b.updateMatrixWorld();
    }
    this.fresh = false; if (dt > 0) this.dt0 = dt;
  }
  dispose() { this.geo.dispose(); this.skeleton.dispose(); this.group.removeFromParent(); }
}
