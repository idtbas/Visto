// Frisur mit Haarknochen und Federphysik (Verlet, wie im VRM-Standard)
import * as THREE from './three.module.min.js';
import { weld, normals } from './shape.js';
const Y0 = .055; // ab hier abwaerts wirkt der Laengenregler
export function hairShape(P, L, V, out, F = 0, B = 0) { // F: Pony, B: Breite unten
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2]; const r = Math.hypot(x, (y - .11), z);
    const k = 1 + V * .16 * Math.min(1, r / .1); x *= k; z = z * k; if (y > .11) y = .11 + (y - .11) * (1 + V * .22);
    if (F) { const w = Math.min(1, Math.max(0, (z - .028) / .034)) * Math.min(1, Math.max(0, (.074 - Math.abs(x)) / .022)); if (w > 0 && y < .150) y = .150 + (y - .150) * (1 + F * (F > 0 ? .42 : .55) * w); }
    if (B) { const w = Math.min(1, Math.max(0, (.10 - y) / .16)); x *= 1 + B * .55 * w; z *= 1 + B * .30 * w * (z < 0 ? 1 : 0); }
    if (y < Y0) y = Y0 + (y - Y0) * L; out[i] = x; out[i + 1] = y; out[i + 2] = z;
  }
  return out;
}
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), s1 = new THREE.Vector3();
// Welche Materialgruppe Schmuck ist und welche ausgeblendet wird
export const HAIRX = { bob: { acc: 1 }, flauschig: { acc: 2 }, seitlich: { acc: 2 }, zoepfe: { acc: 1 }, stufen: { file: 'wolf', hide: 2 } };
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
    const add = (i, s) => { if (!kids[i].length) return; this.js.push({ i, c: kids[i][0], s: s.s, g: s.g, d: s.d, r: s.h, cur: new THREE.Vector3(), prev: new THREE.Vector3(), axis: new THREE.Vector3(), len: 0 }); kids[i].forEach((k) => add(k, s)); };
    h.springs.forEach((s) => s.r.forEach((r) => add(r, s))); this.fresh = true;
  }
  /** Material je Vertex, dazu im Nachkomma eine Zufallszahl je Strähne (fuer gefaerbte Straehnen) */
  strands(h) {
    const n = h.M.length, w = this.w, p = Int32Array.from({ length: w.n }, (_, i) => i), top = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (let t = 0; t < h.I.length; t += 3) { const a = top(w.id[h.I[t]]); p[top(w.id[h.I[t + 1]])] = a; p[top(w.id[h.I[t + 2]])] = a; }
    const o = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sin(top(w.id[i]) * 12.9898) * 43758.5453; o[i] = h.M[i] + (r - Math.floor(r)) * .08; } return o;
  }
  shape(L, V, F = 0, W = 0) {
    const { h } = this; hairShape(h.P, L, V, this.P, F, W); hairShape(this.pos0, L, V, this.pos, F, W); normals(this.P, h.I, this.w, this.N); let lo = 9;
    for (let i = 1; i < this.P.length; i += 3) lo = Math.min(lo, this.P[i]); this.low = lo;
    this.bones.forEach((b, i) => { const p = h.par[i], o = i * 3; b.position.set(this.pos[o] - (p < 0 ? 0 : this.pos[p * 3]), this.pos[o + 1] - (p < 0 ? 0 : this.pos[p * 3 + 1]), this.pos[o + 2] - (p < 0 ? 0 : this.pos[p * 3 + 2])); this.skeleton.boneInverses[i].makeTranslation(-this.pos[o], -this.pos[o + 1], -this.pos[o + 2]); });
    for (const j of this.js) { j.axis.copy(this.bones[j.c].position); j.len = j.axis.length(); j.axis.normalize(); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; this.geo.computeBoundingSphere(); this.fresh = true;
  }
  kick(at, dir, r, s) { for (const j of this.js) { const w = Math.max(0, 1 - j.cur.distanceTo(at) / r) * s + s * .1; j.prev.addScaledVector(dir, -w); } }
  /** spheres: [{c:Vector3 (Welt), r}]; o: Schwung 0..1, Schwerkraft */
  step(dt, spheres, wind, o = { sw: .5, g: 1 }) {
    dt = Math.min(dt, 1 / 30); this.group.updateWorldMatrix(true, false);
    this.bones[0].updateMatrixWorld(true);
    const kS = o.sw < .5 ? 2.6 - o.sw * 3.2 : 1.45 - o.sw * .9, kD = 1.25 - o.sw * .7, kG = o.g;
    for (const j of this.js) {
      const b = this.bones[j.i]; b.quaternion.identity(); b.updateMatrixWorld(); b.matrixWorld.decompose(v1, q1, s1); const len = j.len * s1.x;
      v2.copy(j.axis).applyQuaternion(q1); // Ruherichtung in der Welt
      if (this.fresh) { j.cur.copy(v2).multiplyScalar(len).add(v1); j.prev.copy(j.cur); continue; }
      v3.copy(j.cur).sub(j.prev).multiplyScalar(1 - Math.min(.8, j.d * .55 * kD)).add(j.cur); const k = dt * s1.x;
      v3.addScaledVector(v2, (j.s * 1.15 + .10) * kS * k); v3.y -= ((j.g + .16) * kG + (kG - 1) * .25) * k; v3.x += wind.x * k; v3.y += (wind.y || 0) * k; v3.z += wind.z * k;
      v3.sub(v1).setLength(len).add(v1);
      for (const s of spheres) { const r = s.r + j.r * s1.x * .4; v4.copy(v3).sub(s.c); const l = v4.length(); if (l < r) { v3.copy(s.c).addScaledVector(v4, r / (l || 1)).sub(v1).setLength(len).add(v1); } }
      j.prev.copy(j.cur); j.cur.copy(v3);
      v4.copy(v3).sub(v1).normalize(); q2.setFromUnitVectors(v2, v4); // Weltdrehung → lokal
      q3.copy(q1).invert().multiply(q2).multiply(q1); b.quaternion.copy(q3); b.updateMatrixWorld();
    }
    this.fresh = false;
  }
  dispose() { this.geo.dispose(); this.skeleton.dispose(); this.group.removeFromParent(); }
}
