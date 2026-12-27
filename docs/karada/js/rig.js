// Skelett-Steuerung: Posen, Bewegungen, eigene Animationen, Arm- und Bein-IK, Bodenkontakt.
import * as THREE from './three.module.min.js';
import { ss, clamp } from './shape.js';
import { poseBy, poseQuats, BONES, handOf, quat, euler, fingerRot, isFinger, blank } from './pose.js';
import { move, Clip, MOVES } from './motion.js';

const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
const LIMB = { arm: ['UpperArm', 'LowerArm', 'Hand'], leg: ['UpperLeg', 'LowerLeg', 'Foot'] };
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), b1 = Q(), b2 = Q(), b3 = Q();

export class Rig {
  constructor(fig) { this.f = fig; this.pose = 'stand'; this.play = null; this.fade = 1; this.fadeT = .5; this.y = 0; this.lift = 0; this.m = [0, 0]; this.yaw = 0; this.up = 0; this.air = 0; this.free = 0; this.cl = [0, 0]; this.speed = 1; this.amp = 1; }
  /** nach einem Wechsel der Grundfigur */
  bind() { this.gq = null; const n = this.f.bones.length; this.g = Array.from({ length: n }, Q); this.snap = null; this.tmp = Array.from({ length: n }, Q); this.base = null; this.fade = 1; this.setPose(this.pose, true); if (this.play?.clip) this.play.clip = new Clip(this.f.d.bones, this.play.clip.c); this.solX = null; }
  bone(n) { return this.f.bones[this.f.pre.B[n]]; }

  // ---------- Wechsel
  keep(T) { this.snap = this.f.bones.map((b) => b.quaternion.clone()); this.snapS = { y: this.y, free: this.free, m: this.m.slice(), yaw: ((this.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, lift: this.lift }; this.fade = 0; this.fadeT = T; }
  /** x: Name einer Vorgabe oder eigenes Posenobjekt */
  setPose(x, instant) { if (!this.f.bones) return; this.pose = x; this.base = poseQuats(this.f.d.bones, x); if (instant) { this.fade = 1; this.cl = [0, 0]; } else this.keep(.5); }
  /** Bewegung (Name), eigene Animation (Objekt) oder null */
  setMove(x, o = {}) {
    if (typeof x === 'string' && !MOVES[x]) x = null; if (!o.instant) this.keep(.32); else this.fade = 1;
    this.play = x ? (typeof x === 'string' ? { name: x, t: 0, loop: !MOVES[x].once || !!o.loop } : { clip: new Clip(this.f.d.bones, x), t: o.t || 0, loop: x.loop }) : null; if (this.play) this.play.run = o.run !== false;
  }

  // ---------- Zustand berechnen
  sample(dt) {
    const p = this.play, G = this.g, P = poseBy(this.pose); let r = { y: P.y || 0, m: P.m || [0, 0], free: 0, yaw: this.turn || 0, w: 0 }; if (p?.run) p.t += dt * this.speed; // erst die Uhr, dann die Pose: ein Bild ohne Zeitschritt (Foto) zeigt genau das letzte
    if (p?.clip) { const s = p.clip.sample(p.t, G); r = { ...r, ...s, w: 1, own: 1 }; if (s.end && p.run) { p.run = false; this.onend?.(); } } else {
      this.base.forEach((q, i) => G[i].copy(q));
      if (p) {
        const mv = move(p.name, p.t, p.loop), B = this.f.pre.B; const w = mv.w, k = this.amp, bs = this.f.d.bones;
        for (const n in mv.q) if (B[n] !== undefined) { const e = mv.q[n]; quat(k === 1 ? e : e.map((v, i) => { const s = this.stand(n, i); return s + (v - s) * k; }), b1); G[B[n]].slerp(b1, w); }
        if (mv.hl) for (let i = 0; i < bs.length; i++) if (isFinger(bs[i])) G[i].slerp(quat(fingerRot(bs[i], mv.hl, mv.hr), b1), w);
        const h = this.f.height / 1.72; r = { ...r, ...mv, y: (P.y || 0) * (1 - w) + (mv.y || 0) * h * (mv.once ? 1 : 1), free: (mv.free || 0), m: P.m || [0, 0], yaw: mv.yaw || 0 };
        if (mv.end) { this.setMove(null); this.onend?.(); }
      }
    }
    return r;
  }
  stand(n, i) { const k = (this.st ??= {}); return (k[n] ??= euler(quat(this.rest(n))))[i]; }
  rest(n) { const p = poseBy('stand'); if (n.startsWith('left')) return p.l[n.slice(4)] || [0, 0, 0]; if (n.startsWith('right')) { const r = p.l[n.slice(5)] || [0, 0, 0]; return [r[0], -r[1], -r[2]]; } return [0, 0, 0]; }

  /** Ein Bild rechnen. idle: Atmen und kleine Gewichtsverlagerung */
  step(dt, idle, rot) {
    const f = this.f, bones = f.bones, r = this.sample(dt), B = f.pre.B; this.r = r; if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / this.fadeT); const w = this.fade < 1 ? ss(0, 1, this.fade) : 1;
    bones.forEach((b, i) => { if (w < 1 && this.snap) b.quaternion.copy(this.snap[i]).slerp(this.g[i], w); else b.quaternion.copy(this.g[i]); }); if (f.grip) { this.gq ??= f.d.bones.map((n) => (n.startsWith('right') && isFinger(n) ? quat(fingerRot(n, 'faust', 'faust')) : null)); bones.forEach((b, i) => this.gq[i] && b.quaternion.copy(this.gq[i])); }
    const S0 = this.snapS, mixS = (k, v) => (w < 1 && S0 ? S0[k] + (v - S0[k]) * w : v); this.y = mixS('y', r.y || 0); this.free = mixS('free', r.free || 0); const m = r.m || [0, 0]; this.m = w < 1 && S0 ? m.map((v, i) => S0.m[i] + (v - S0.m[i]) * w) : m; this.yaw = mixS('yaw', r.yaw || 0); this.up += ((r.up || 0) - this.up) * Math.min(1, dt * 5); this.air += ((r.air || 0) - this.air) * Math.min(1, dt * 4);
    if (r.pitch || r.roll) { const h = bones[0].quaternion; b1.setFromAxisAngle(AX, (r.pitch || 0) * D); b2.setFromAxisAngle(AZ, (r.roll || 0) * D); h.premultiply(b2).premultiply(b1); }
    if (idle && !this.play) { const t = f.t, br = Math.sin(t * 1.55); rot('upperChest', -.012 * br, 0, 0); rot('chest', -.008 * br, 0, .004 * Math.sin(t * .6)); rot('leftShoulder', 0, 0, .014 * br); rot('rightShoulder', 0, 0, -.014 * br); rot('spine', 0, .008 * Math.sin(t * .47), .006 * Math.sin(t * .53)); rot('head', .010 * Math.sin(t * .9 + 1), .022 * Math.sin(t * .37), .012 * Math.sin(t * .43)); rot('leftLowerArm', 0, .015 * Math.sin(t * 1.1), 0); rot('rightLowerArm', 0, .015 * Math.sin(t * 1.1 + 1), 0); }
    const po = (f.p?.posture || 0) / 100; if (po && rot) { const k = po > 0 ? -.10 * po : -.30 * po; rot('spine', k * .25, 0, 0); rot('chest', k * .45, 0, 0); rot('upperChest', k * .45, 0, 0); rot('neck', po < 0 ? k * .55 : -k * .35, 0, 0); rot('head', po < 0 ? -k * 1.25 : -k * .5, 0, 0); for (const [n, s] of [['leftShoulder', 1], ['rightShoulder', -1]]) rot(n, 0, (po > 0 ? .13 : .26) * po * s, 0); }
    this.place(); this.reach(r, w, idle); if (!r.own && !poseBy(this.pose).b) this.apart(); if (rot && idle !== null) f.phys.sway(dt, rot);
    f.root.rotation.y = -(f.th || 0) + this.yaw; this.settle();
  }
  place() { const f = this.f, h = f.bones[0], s = f.scale || 1; h.position.set(f.J[0] + this.m[0] / s, f.J[1] + this.lift, f.J[2] + this.m[1] / s); f.root.updateMatrixWorld(true); }
  /** auf den Boden stellen */
  settle() { const f = this.f; this.lift = 0; this.place(); const g = -this.ground(), st = -(f.p.shoes ? f.sole : f.lo0); this.lift = g + (st - g) * this.free + this.y / f.scale; this.place(); f.lift = this.lift; }

  // ---------- Zwei-Knochen-IK
  /** Hand oder Fuss zu einem Weltpunkt fuehren. pole: Richtung (Welt), in die Ellbogen oder Knie zeigt */
  limb(kind, side, target, pole, w = 1, hold) {
    const [A, C, E] = LIMB[kind].map((n) => this.bone(side + n)); A.updateWorldMatrix(true, true); const s = A.getWorldPosition(a1), e = C.getWorldPosition(a2), h = E.getWorldPosition(a3), a = s.distanceTo(e), b = e.distanceTo(h); const wr = hold && E.getWorldQuaternion(Q());
    const d = a4.copy(target).sub(s); let l = d.length(); if (l < 1e-5) return; const max = (a + b) * .9985, min = Math.abs(a - b) * 1.02 + .02 * a; const L = clamp(l, min, max); d.divideScalar(l);
    const p = a5; if (pole) p.copy(pole); else p.copy(e).sub(s); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-8) { p.set(0, 0, kind === 'leg' ? 1 : -1).applyQuaternion(this.f.root.quaternion); p.addScaledVector(d, -p.dot(d)); } p.normalize();
    const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), el = s.clone().addScaledVector(d, a * ca).addScaledVector(p, a * Math.sqrt(1 - ca * ca)), to = s.clone().addScaledVector(d, L);
    this.aim(A, C, el, w); this.aim(C, E, to, w); if (hold) { E.parent.getWorldQuaternion(b2).invert(); E.quaternion.copy(b2.multiply(wr)); E.updateMatrixWorld(true); }
  }
  /** Knochen so drehen, dass sein Kind auf den Weltpunkt zeigt */
  aim(bone, child, to, w = 1) { const s = bone.getWorldPosition(V()), c = child.getWorldPosition(a6).sub(s).normalize(), d = to.clone().sub(s).normalize(); b1.setFromUnitVectors(c, d); bone.getWorldQuaternion(b2).premultiply(b1); bone.parent.getWorldQuaternion(b3).invert(); b2.premultiply(b3); if (w < 1) bone.quaternion.slerp(b2, w); else bone.quaternion.copy(b2); bone.updateMatrixWorld(true); }

  /** Weltpunkt zu einer Angabe [Knochen, x, y, z] */
  spot(d, out) {
    const f = this.f; if (Array.isArray(d[0])) { const p = this.spot(d[0], V()), q = this.spot(d[1], V()); return out.copy(p).lerp(q, d[2]); }
    if (d[0] === 'floor') { out.set(d[1] * f.scale * 1.0, d[2], d[3] * f.scale).applyAxisAngle(AY, f.root.rotation.y); return out; }
    if (d[0] === 'huefte') { const c = f.phys.caps[1], x = Math.abs(c.E.x) + c.ra + .030 + (f.p.waistw !== 'ohne' ? .008 : 0); return out.set(d[1] * x, c.E.y + .035, c.E.z + .012).applyMatrix4(f.bones[0].matrixWorld); }
    f.boneWorld(d[0], d[1], d[2], d[3], out);
    if (/hips|spine|hest/.test(d[0]) && !d[4] && f.phys.capW?.length) for (let i = 0; i < 6; i++) { const c = f.phys.caps[i], M = f.bones[c.a].matrixWorld, A = a1.copy(c.A).applyMatrix4(M), E = a2.copy(c.E).applyMatrix4(M).sub(A), t = clamp(a3.copy(out).sub(A).dot(E) / (E.lengthSq() || 1), 0, 1), p = A.addScaledVector(E, t), n = a3.copy(out).sub(p), l = n.length(), R = (c.ra + (c.rb - c.ra) * t + .040) * f.scale; if (l < R && l > 1e-4) out.addScaledVector(n, (R - l) / l); }
    return out;
  }
  reach(r, w, idle) {
    const f = this.f, P = poseBy(this.pose), own = r.own || P.b; if (!f.phys.caps?.length) return; if (!own) this.clear(idle === null); const list = [];
    if (!r.own && P.step) for (const [i, s] of ['left', 'right'].entries()) { const d = P.step[i ? 'r' : 'l'], pl = P.step.pl; if (d) this.limb('leg', s, this.spot([...d, 1], V()), V(i ? -pl[0] : pl[0], pl[1], pl[2]).applyQuaternion(f.bones[0].getWorldQuaternion(b3)), w * (1 - (r.w || 0))); }
    const from = (R, hip, k) => { if (k < .002) return; for (const [i, s] of ['left', 'right'].entries()) { const key = i ? 'r' : 'l', d = R?.[key] || (hip?.[i] ? ['huefte', i ? -1 : 1] : null); if (!d) continue; const pl = R?.[i ? 'pr' : 'pl'] || (R?.pl ? [-R.pl[0], R.pl[1], R.pl[2]] : null) || [i ? -1 : 1, .05, -.42]; list.push([s, d, i && !R?.pr && R?.pl ? [-R.pl[0], R.pl[1], R.pl[2]] : pl, k]); } };
    if (!r.own) { from(P.reach, P.hip, w * (1 - (r.w || 0))); if (this.play) from(r.reach, r.hip, w * (r.reach?.w ?? r.w ?? 1)); }
    for (const [s, d, pl, k] of list) { const t = this.spot(d, V()), p = V(...pl).applyQuaternion(f.root.getWorldQuaternion(b3)); this.limb('arm', s, t, p, k); }
  }
  /** Beine weichen einander aus: Schenkel, Waden und Fuesse beruehren sich, durchdringen sich aber nicht */
  apart() {
    const f = this.f, C = f.phys.caps, s = f.scale, bs = f.d.bones; if (!C?.length) return; const lc = (this.legC?.c === C ? this.legC : (this.legC = { c: C, l: C.filter((c) => /Leg/.test(c.limb || '')) })).l, fr = (f.p.shoes ? .046 : .036) * f.sc[f.pre.B.leftFoot * 3] * s;
    const HL = this.bone('leftUpperLeg'), HR = this.bone('rightUpperLeg'), side = { left: [], right: [] }, lat = V();
    const read = () => { side.left.length = side.right.length = 0; for (const c of lc) { const M = f.bones[c.a].matrixWorld; side[bs[c.a].startsWith('left') ? 'left' : 'right'].push({ k: c.limb === 'UpperLeg' ? 0 : 1, a: V().copy(c.A).applyMatrix4(M), b: V().copy(c.E).applyMatrix4(M), ra: c.ra * s, rb: c.rb * s }); } for (const n of ['left', 'right']) side[n].push({ k: 2, a: f.boneWorld(n + 'Foot', 0, -.055, -.03, V()), b: f.boneWorld(n + 'Toes', 0, -.012, .045, V()), ra: fr * .86, rb: fr }); };
    for (let it = 0; it < 3; it++) {
      read(); HL.getWorldPosition(a1); HR.getWorldPosition(a2); lat.copy(a1).sub(a2).normalize(); const hl = a1.clone(), hr = a2.clone(); let best = 0, P = null;
      for (const A of side.left) for (const B of side.right) { if (Math.abs(A.k - B.k) > 1) continue; // naechste Punkte beider Kapseln
        for (let i = A.k + B.k === 0 ? 4 : 0; i <= 8; i++) { const u = i / 8, p = a3.copy(A.a).lerp(A.b, u), e = a4.copy(B.b).sub(B.a), t = clamp(a5.copy(p).sub(B.a).dot(e) / (e.lengthSq() || 1), 0, 1), q = a5.copy(B.a).addScaledVector(e, t), R = A.ra + (A.rb - A.ra) * u + B.ra + (B.rb - B.ra) * t - (A.k + B.k === 0 ? .016 : A.k + B.k < 3 ? .006 : .002) * s, d = a6.copy(p).sub(q), l = d.length(); if (l >= R) continue;
          const h = d.dot(lat), x = (-h + Math.sqrt(Math.max(0, h * h + R * R - l * l))) * ss(-1, -.35, h / R); const L = Math.max(.22 * s, Math.min(p.distanceTo(hl), q.distanceTo(hr))); if (x / L > best) { best = x / L; P = [p.clone(), q.clone()]; } } }
      if (best < .002) return; best = Math.min(best, .34); const fl = this.bone('leftFoot').getWorldPosition(V()).y, fr_ = this.bone('rightFoot').getWorldPosition(V()).y, w = clamp(.5 + (fl - fr_) / (.28 * s), 0, 1); // das angehobene Bein weicht aus, das Standbein bleibt
      for (const [n, h, p, sg, k] of [['left', hl, P[0], 1, w], ['right', hr, P[1], -1, 1 - w]]) { if (k < .01) continue; const up = this.bone(n + 'UpperLeg'), ft = this.bone(n + 'Foot'), ax = V().copy(p).sub(h).cross(lat).normalize(); if (!(ax.lengthSq() > .5)) continue; const keep = ft.getWorldQuaternion(Q()); b1.setFromAxisAngle(ax, sg * best * k * 1.0); up.getWorldQuaternion(b2).premultiply(b1); b2.premultiply(up.parent.getWorldQuaternion(b3).invert()); up.quaternion.copy(b2); up.updateMatrixWorld(true); ft.quaternion.copy(ft.parent.getWorldQuaternion(b2).invert().multiply(keep)); ft.updateMatrixWorld(true); }
    }
  }
  /** haengende Arme weichen Huefte, Bauch und Rock aus */
  clear(now) {
    const f = this.f, c = f.phys.caps, p = f.p, rq = f.root.getWorldQuaternion(Q()), wd = Math.max(c[0].E.x + c[0].ra, c[1].E.x + c[1].ra, c[2].E.x + c[2].ra - .02), more = .040 + (p.waistw === 'rock' ? .085 : p.waistw === 'mantel' ? .045 : 0) + (p.bottom === 'shorts' ? .018 : 0), hy = f.J[1] + this.lift;
    ['left', 'right'].forEach((n, i) => { const sg = i ? -1 : 1, up = this.bone(n + 'UpperArm'), u = f.root.worldToLocal(up.getWorldPosition(a1)), v = f.root.worldToLocal(this.bone(n + 'Hand').getWorldPosition(a2)), L = u.y - v.y, low = ss(.10, -.02, v.y - hy) * ss(.24, .10, Math.abs(v.z)) * ss(.2, .35, L), need = Math.max(0, wd + more - v.x * sg) * low, a = Math.min(.6, Math.atan2(need, Math.max(.2, L))); this.cl[i] += (a - this.cl[i]) * (now ? 1 : .35); if (this.cl[i] < .002) return; b1.setFromAxisAngle(AZ, sg * this.cl[i]).premultiply(rq).multiply(b2.copy(rq).invert()); up.parent.getWorldQuaternion(b2); b1.premultiply(b3.copy(b2).invert()).multiply(b2); up.quaternion.premultiply(b1); up.updateMatrixWorld(true); });
  }
  /** tiefster Punkt von Sohlen und Koerper (Gruppenkoordinaten) */
  ground() {
    const f = this.f, sh = f.p.shoes, inv = (this.gi ??= new THREE.Matrix4()).copy(f.root.matrixWorld).invert(), mats = {}; let lo = 9;
    const run = (P, J, W, idx, q, off = 0) => { for (const i of idx) { a1.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W[i * 4 + k] * q; if (!w) continue; const j = J[i * 4 + k]; mats[j] ??= new THREE.Matrix4().multiplyMatrices(inv, f.bones[j].matrixWorld).multiply(f.skel.boneInverses[j]); a1.addScaledVector(a2.fromArray(P, i * 3).applyMatrix4(mats[j]), w); } if (a1.y - off < lo) lo = a1.y - off; } };
    if (sh) for (const k of ['shoeL', 'shoeR']) { const l = f.loft[k]; this.solS ??= Array.from({ length: l.n }, (_, i) => i).filter((i) => l.R[i * 3 + 1] < .004 && i % 2 === 0); this.solT ??= Array.from({ length: l.n }, (_, i) => i).filter((i) => l.R[i * 3 + 1] >= .004 && i % 23 === 0); run(l.P, l.J, l.W, this.solS, 1); run(l.P, l.J, l.W, this.solT, 1); } else run(f.bp, f.d.body.J, f.d.body.W, f.solB, 1 / 255);
    this.solX ??= (() => { const o = [], R = f.pre.R, st = Math.max(1, Math.round(f.pre.n / 260)); for (let i = 0; i < f.pre.n; i += st) if (R.foot[i] < .5) o.push(i); return o; })(); run(f.bp, f.d.body.J, f.d.body.W, this.solX, 1 / 255, .005); return lo;
  }
  /** Stellung kurz einnehmen, ohne die sichtbare Figur zu stoeren. Liefert die Koerperkapseln fuer Piktogramme */
  peek(set, th = -.5) {
    const f = this.f, keys = ['pose', 'base', 'play', 'fade', 'snap', 'snapS', 'y', 'free', 'm', 'yaw', 'up', 'lift', 'r'], old = Object.fromEntries(keys.map((k) => [k, this[k]])), cl = this.cl.slice(), q = f.bones.map((b) => b.quaternion.clone()), t0 = f.th, px = f.bones[0].position.clone(), ry = f.root.rotation.y;
    f.th = th; this.lift = 0; set(this); this.fade = 1; this.step(0, null, null); this.step(0, null, null); const s = f.scale, out = [];
    f.phys.caps.forEach((c, i) => { const M = f.bones[c.a].matrixWorld, A = a1.copy(c.A).applyMatrix4(M), E = a2.copy(c.E).applyMatrix4(M); if (i < f.phys.caps.length - 1) out.push({ p: [A.x, A.y, A.z, E.x, E.y, E.z], r: [c.ra * s, c.rb * s], k: c.limb || 'trunk', i }); });
    for (const n of ['left', 'right']) { const h = f.boneWorld(n + 'Hand', 0, 0, 0, V()), g = f.boneWorld(n + 'Hand', n === 'left' ? .085 : -.085, 0, 0, V()); out.push({ p: [h.x, h.y, h.z, g.x, g.y, g.z], r: [.026 * s, .022 * s], k: 'Hand' }); const o = f.boneWorld(n + 'Foot', 0, -.05, 0, V()), e = f.boneWorld(n + 'Toes', 0, -.02, .03, V()); out.push({ p: [o.x, o.y, o.z, e.x, e.y, e.z], r: [.050 * s, .040 * s], k: 'Foot' }); }
    const hs = f.sc[f.pre.B.head * 3], c = f.boneWorld('head', 0, .085, 0, V()), t = f.boneWorld('head', 0, .085, .1, V()), u = f.boneWorld('head', 0, .2, 0, V()), nk = f.boneWorld('neck', 0, 0, 0, V()); const head = { c: [c.x, c.y, c.z], f: [(t.x - c.x) / .1, (t.y - c.y) / .1, (t.z - c.z) / .1], u: [u.x - c.x, u.y - c.y], r: .112 * s * hs }; out.push({ p: [nk.x, nk.y, nk.z, c.x, c.y, c.z], r: [.034 * s, .034 * s], k: 'neck' });
    Object.assign(this, old); this.cl = cl; f.th = t0; f.bones.forEach((b, i) => b.quaternion.copy(q[i])); f.bones[0].position.copy(px); f.root.rotation.y = ry; f.root.updateMatrixWorld(true); return { caps: out, head, H: f.height };
  }
  /** Ausdehnung der Figur im Bild (fuer die Kamera) */
  extent() { const f = this.f, o = { y0: 9, y1: 0, x: 0 }; for (const n of ['hips', 'chest', 'head', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot', 'leftLowerLeg', 'rightLowerLeg', 'leftLowerArm', 'rightLowerArm']) { const p = f.boneWorld(n, 0, n === 'head' ? .105 : 0, 0, a1), r = (n === 'head' ? .125 * f.sc[f.pre.B.head * 3] : /Hand/.test(n) ? .15 : .10) * f.scale; o.y0 = Math.min(o.y0, p.y - r); o.y1 = Math.max(o.y1, p.y + r); o.x = Math.max(o.x, Math.abs(p.x) + r); } o.y0 = Math.max(0, o.y0); return o; }

  // ---------- Aufzeichnen
  /** aktuelle Stellung als eigene Pose (ohne Atmen und Blick) */
  bake() {
    const f = this.f, sp = this.speed, run = this.play?.run; if (this.play) this.play.run = false; this.step(0, null, null); if (this.play) this.play.run = run; this.speed = sp; return this.read();
  }
  read() { const f = this.f, o = blank(), B = f.pre.B; for (const b of BONES) { const e = euler(f.bones[B[b]].quaternion); if (e.some((v) => Math.abs(v) > .05)) o.b[b] = e; } const P = poseBy(this.pose), k = this.play?.clip && this.play.clip.keys[this.r?.i]; const r = this.r || {}; o.l = this.play ? (k ? k.p.l : r.hl || handOf(P, 0)) : handOf(P, 0); o.r = this.play ? (k ? k.p.r : r.hr || handOf(P, 1)) : handOf(P, 1); const s = f.scale; o.y = Math.round(Math.max(0, (this.ground()) * s + 0) * 1000) / 1000; if (o.y < .006) o.y = 0; o.m = this.m.map((v) => Math.round(v * 1000) / 1000); return o; }
}
