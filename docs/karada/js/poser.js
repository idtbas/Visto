// Posen-Editor: Griffe direkt auf der Figur. Haende und Fuesse per IK, Ellbogen und Knie schwenken,
// Kopf und Brust neigen, Huefte verschieben (die Fuesse bleiben stehen).
import * as THREE from './three.module.min.js';
import { symmetric, euler, BONES } from './pose.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), NS = 'http://www.w3.org/2000/svg';
const mk = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };

/** Griffe: Lage am Knochen, Art und die Knochen, die von Hand gedreht werden */
export const GRIPS = {
  head: { label: 'Kopf', at: ['head', 0, .17, .02], kind: 'swing', piv: 'neck', chain: [['neck', .4], ['head', .6]], bones: ['head'], cam: 'head' },
  chest: { label: 'Oberkörper', at: ['upperChest', 0, .03, .03], kind: 'swing', piv: 'spine', chain: [['spine', .4], ['chest', .32], ['upperChest', .28]], bones: ['spine', 'chest'] },
  hips: { label: 'Hüfte', at: ['hips', 0, -.01, .05], kind: 'hips', bones: ['hips'] },
  leftHand: { label: 'Linke Hand', at: ['leftHand', .03, 0, 0], kind: 'arm', side: 'left', bones: ['leftHand'] },
  rightHand: { label: 'Rechte Hand', at: ['rightHand', -.03, 0, 0], kind: 'arm', side: 'right', bones: ['rightHand'] },
  leftLowerArm: { label: 'Linker Ellbogen', at: ['leftLowerArm', 0, 0, 0], kind: 'pole', limb: 'arm', side: 'left', bones: ['leftUpperArm'] },
  rightLowerArm: { label: 'Rechter Ellbogen', at: ['rightLowerArm', 0, 0, 0], kind: 'pole', limb: 'arm', side: 'right', bones: ['rightUpperArm'] },
  leftShoulder: { label: 'Linke Schulter', at: ['leftUpperArm', 0, .02, 0], kind: 'shoulder', side: 'left', bones: ['leftShoulder'], small: 1 },
  rightShoulder: { label: 'Rechte Schulter', at: ['rightUpperArm', 0, .02, 0], kind: 'shoulder', side: 'right', bones: ['rightShoulder'], small: 1 },
  leftFoot: { label: 'Linker Fuß', at: ['leftFoot', 0, -.01, .02], kind: 'leg', side: 'left', bones: ['leftFoot'] },
  rightFoot: { label: 'Rechter Fuß', at: ['rightFoot', 0, -.01, .02], kind: 'leg', side: 'right', bones: ['rightFoot'] },
  leftLowerLeg: { label: 'Linkes Knie', at: ['leftLowerLeg', 0, 0, .03], kind: 'pole', limb: 'leg', side: 'left', bones: ['leftUpperLeg'] },
  rightLowerLeg: { label: 'Rechtes Knie', at: ['rightLowerLeg', 0, 0, .03], kind: 'pole', limb: 'leg', side: 'right', bones: ['rightUpperLeg'] },
};
const LINKS = [['head', 'chest'], ['chest', 'hips'], ['chest', 'leftShoulder'], ['leftShoulder', 'leftLowerArm'], ['leftLowerArm', 'leftHand'], ['chest', 'rightShoulder'], ['rightShoulder', 'rightLowerArm'], ['rightLowerArm', 'rightHand'], ['hips', 'leftLowerLeg'], ['leftLowerLeg', 'leftFoot'], ['hips', 'rightLowerLeg'], ['rightLowerLeg', 'rightFoot']];

export class Poser {
  /** api: { begin() -> Pose zum Bearbeiten, change(pose), end(), select(id) } */
  constructor(stage, box, api) {
    this.s = stage; this.api = api; this.sel = 'leftHand'; this.sym = false; this.on = false; const svg = (this.svg = mk('svg', { id: 'grips', 'aria-hidden': 'true' })); box.append(svg); this.l = LINKS.map(() => svg.appendChild(mk('path'))); this.c = {};
    for (const k in GRIPS) { const g = svg.appendChild(mk('g', { class: GRIPS[k].small ? 'grip small' : 'grip' })); g.append(mk('circle', { r: GRIPS[k].small ? 5 : 8, class: 'dot' }), mk('circle', { r: 19, class: 'halo' })); this.c[k] = g; }
  }
  show(v) { this.on = v; this.svg.classList.toggle('show', v); if (!v) this.drag = null; }
  at(k, out = V()) { return this.s.fig.boneWorld(...GRIPS[k].at, out); }
  /** Griffe jede Zeichnung nachfuehren */
  draw() { if (!this.on || !this.s.fig.ready) return; const P = (this.P ??= {}); for (const k in GRIPS) { const q = this.s.project(this.at(k)); P[k] = q; this.c[k].setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`); this.c[k].classList.toggle('sel', k === this.sel); this.c[k].classList.toggle('drag', this.drag?.k === k); } LINKS.forEach(([a, b], i) => this.l[i].setAttribute('d', `M${P[a].x.toFixed(1)} ${P[a].y.toFixed(1)}L${P[b].x.toFixed(1)} ${P[b].y.toFixed(1)}`)); }
  pick(x, y) { if (!this.on || !this.P) return null; let b = null, d = 30; for (const k in GRIPS) { const q = this.P[k], e = Math.hypot(q.x - x, q.y - y) * (GRIPS[k].small ? 1.35 : 1) * (k === this.sel ? .85 : 1); if (e < d) { d = e; b = k; } } return b; }
  select(k) { this.sel = k; this.api.select?.(k); }

  start(k, x, y) {
    this.select(k); const pose = this.api.begin(), g = GRIPS[k], f = this.s.fig, r = f.rig; r.setPose(pose, true); r.step(0, null, null); const p = this.at(k), c = this.s.cam, n = V().setFromMatrixColumn(c.matrixWorld, 2);
    this.drag = { k, g, p0: p.clone(), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, p), base: pose, off: this.ray(x, y, new THREE.Plane().setFromNormalAndCoplanarPoint(n, p)).sub(p), yaw: r.yaw, m: pose.m.slice() };
    if (g.kind === 'hips') this.drag.feet = ['left', 'right'].map((s) => r.bone(s + 'Foot').getWorldPosition(V())); this.drag.footQ = ['left', 'right'].map((s) => r.bone(s + 'Foot').getWorldQuaternion(Q())); this.drag.lift = r.lift;
  }
  ray(x, y, plane) { const s = this.s, o = s.cam.position, d = V((x / s.w) * 2 - 1, -(y / s.h) * 2 + 1, .5).unproject(s.cam).sub(o).normalize(), out = V(); return new THREE.Ray(o.clone(), d).intersectPlane(plane, out) || out.copy(plane.normal).multiplyScalar(-plane.constant); }
  move(x, y) {
    const D = this.drag; if (!D) return; const f = this.s.fig, r = f.rig, g = D.g, to = this.ray(x, y, D.plane).sub(D.off); r.setPose(D.base, true); r.step(0, null, null);
    if (g.kind === 'arm') { const w = to.clone().sub(this.at(D.k)).add(r.bone(g.side + 'Hand').getWorldPosition(V())); r.limb('arm', g.side, w); }
    else if (g.kind === 'leg') { const w = to.clone().sub(this.at(D.k)).add(r.bone(g.side + 'Foot').getWorldPosition(V())); w.y = Math.max(w.y, .03); r.limb('leg', g.side, w, null, 1, true); }
    else if (g.kind === 'pole') { const [A, , E] = (g.limb === 'arm' ? ['UpperArm', 'LowerArm', 'Hand'] : ['UpperLeg', 'LowerLeg', 'Foot']).map((n) => r.bone(g.side + n).getWorldPosition(V())); const ax = E.clone().sub(A).normalize(), pole = to.clone().sub(A); pole.addScaledVector(ax, -pole.dot(ax)); if (pole.lengthSq() > 1e-6) r.limb(g.limb, g.side, E, pole, 1, g.limb === 'leg'); }
    else if (g.kind === 'shoulder') { const b = r.bone(g.side + 'Shoulder'); r.aim(b, r.bone(g.side + 'UpperArm'), to); this.limit(b, .55); }
    else if (g.kind === 'swing') { const piv = r.bone(g.piv).getWorldPosition(V()), a = this.at(D.k).sub(piv).normalize(), b = to.clone().sub(piv).normalize(), full = Q().setFromUnitVectors(a, b), an = 2 * Math.acos(Math.min(1, Math.abs(full.w))), max = g.kind === 'swing' && D.k === 'head' ? 1.1 : 1.5; if (an > max) full.slerp(Q(), 1 - max / an); for (const [n, w] of g.chain) { const bo = r.bone(n), q = Q().slerp(full, w), wq = bo.getWorldQuaternion(Q()).premultiply(q), pq = bo.parent.getWorldQuaternion(Q()).invert(); bo.quaternion.copy(pq.multiply(wq)); bo.updateMatrixWorld(true); } }
    else if (g.kind === 'hips') { // Huefte bewegen, Fuesse bleiben am Platz
      const d = to.clone().sub(D.p0), s = f.scale, h = r.bone('hips'), inv = f.root.quaternion.clone().invert(), l = d.clone().applyQuaternion(inv).divideScalar(s); const lim = (v, a) => Math.max(-a, Math.min(a, v)); h.position.x += lim(l.x, .5); h.position.y += lim(l.y, .75); h.position.z += lim(l.z, .5); f.root.updateMatrixWorld(true); r.m = [D.m[0] + lim(l.x, .5) * s, D.m[1] + lim(l.z, .5) * s]; ['left', 'right'].forEach((n, i) => { r.limb('leg', n, D.feet[i], null, 1); const b = r.bone(n + 'Foot'), pq = b.parent.getWorldQuaternion(Q()).invert(); b.quaternion.copy(pq.multiply(D.footQ[i])); b.updateMatrixWorld(true); }); }
    let o = this.read(D.base, r); if (this.sym && g.side) o = symmetric(o, g.side); if (g.kind === 'hips') o.m = r.m.map((v) => Math.round(Math.max(-.6, Math.min(.6, v)) * 1000) / 1000); this.api.change(o);
  }
  limit(b, max) { const q = b.quaternion, an = 2 * Math.acos(Math.min(1, Math.abs(q.w))); if (an > max) q.slerp(Q(), 1 - max / an); b.updateMatrixWorld(true); }
  read(base, r) { const o = { ...base, b: {}, m: base.m.slice() }, B = this.s.fig.pre.B; const wz = this.s.fig.rig.wz; for (const n of BONES) { let q = this.s.fig.bones[B[n]].quaternion; if (wz && n === 'rightHand') q = wz.clone().invert().multiply(q); /* ohne das Ausweichen der Waffe */ const e = euler(q); if (e.some((v) => Math.abs(v) > .05)) o.b[n] = e; } void r; return o; }
  end() { if (!this.drag) return; this.drag = null; this.api.end(); }
}
