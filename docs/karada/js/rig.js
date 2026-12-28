// Skelett-Steuerung: Posen, Bewegungen, eigene Animationen, Arm- und Bein-IK, Bodenkontakt.
import * as THREE from './three.module.min.js';
import { ss, clamp } from './shape.js';
import { poseBy, poseQuats, BONES, handOf, quat, euler, fingerRot, isFinger, blank } from './pose.js';
import { move, Clip, MOVES } from './motion.js';
import { Auflage } from './auflage.js';

const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
const LIMB = { arm: ['UpperArm', 'LowerArm', 'Hand'], leg: ['UpperLeg', 'LowerLeg', 'Foot'] };
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), b1 = Q(), b2 = Q(), b3 = Q();

const ARMIERT = { gehen: [0, .35], joggen: [0, .45], boxen: [.45, .15], tritt: [0, .5], reden: [0, .25], schreck: [.55, .25], tanzen: [0, .5], lachen: [0, .2] }, WEIT = [['rightShoulder', [0, 0, 0]], ['rightUpperArm', [-6, 0, 16]], ['rightLowerArm', [0, 10, 0]], ['rightHand', [0, 0, 0]]], WEGE = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) WEGE.push([x, y, z]);
const WAFFE = { katana: [-.115, .82, .020], gross: [-.20, 1.02, .045], stab: [-.52, .74, .016] }; // laengs der Faust: von, bis, halbe Dicke (gear.js)
export class Rig {
  constructor(fig) { this.f = fig; this.auf = new Auflage(fig); this.pose = 'stand'; this.play = null; this.fade = 1; this.fadeT = .5; this.y = 0; this.lift = 0; this.m = [0, 0]; this.yaw = 0; this.up = 0; this.air = 0; this.free = 0; this.cl = [0, 0]; this.speed = 1; this.amp = 1; }
  /** nach einem Wechsel der Grundfigur */
  bind() { this.gq = null; const n = this.f.bones.length; this.g = Array.from({ length: n }, Q); this.snap = null; this.tmp = Array.from({ length: n }, Q); this.base = null; this.fade = 1; this.setPose(this.pose, true); if (this.play?.clip) this.play.clip = new Clip(this.f.d.bones, this.play.clip.c); this.solX = null; }
  bone(n) { return this.f.bones[this.f.pre.B[n]]; }

  // ---------- Wechsel
  keep(T) { this.snap = this.f.bones.map((b) => b.quaternion.clone()); this.snapS = { y: this.y, free: this.free, m: this.m.slice(), yaw: ((this.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, lift: this.lift }; this.fade = 0; this.fadeT = T; }
  /** x: Name einer Vorgabe oder eigenes Posenobjekt */
  setPose(x, instant) { if (!this.f.bones) return; this.wa = null; this.ruh = 0; this.pose = x; this.base = poseQuats(this.f.d.bones, x); if (instant) { this.fade = 1; this.cl = [0, 0]; this.nach = 0; this.hb = this.wq = this.wz = null; this.rutsch = 0; } else this.keep(.5); }
  /** Bewegung (Name), eigene Animation (Objekt) oder null */
  setMove(x, o = {}) {
    this.wa = null; this.ruh = 0;
    if (typeof x === 'string' && !MOVES[x]) x = null; if (!o.instant) this.keep(.32); else this.fade = 1;
    this.play = x ? (typeof x === 'string' ? { name: x, t: 0, loop: !MOVES[x].once || !!o.loop } : { clip: new Clip(this.f.d.bones, x), t: o.t || 0, loop: x.loop }) : null; if (this.play) this.play.run = o.run !== false;
  }

  // ---------- Zustand berechnen
  sample(dt) {
    const p = this.play, G = this.g, P = poseBy(this.pose); let r = { y: P.y || 0, m: P.m || [0, 0], free: 0, yaw: this.turn || 0, w: 0 }; if (p?.run) p.t += dt * this.speed; // erst die Uhr, dann die Pose: ein Bild ohne Zeitschritt (Foto) zeigt genau das letzte
    if (p?.clip) { const s = p.clip.sample(p.t, G); r = { ...r, ...s, w: 1, own: 1 }; if (s.end && p.run) { p.run = false; this.onend?.(); } } else {
      this.base.forEach((q, i) => G[i].copy(q));
      if (p) {
        let mv = move(p.name, p.t, p.loop); const B = this.f.pre.B; if (p.sitzt) { /* im Sitzen spielt nur der Oberkoerper: Beine und Sitzhaltung bleiben, die freie Hand liegt weiter auf */ const q = {}; for (const n in mv.q) if (!/hips|Leg|Foot|Toes/.test(n) && !(/Arm|Hand/.test(n) && !mv.reach?.[n[0]])) q[n] = mv.q[n]; mv = { ...mv, q, steh: null, y: 0, m: null, free: 0, pitch: 0, roll: 0, sitzt: 1 }; } const w = mv.w, k = this.amp, bs = this.f.d.bones;
        for (const n in mv.q) if (B[n] !== undefined) { const e = mv.q[n]; quat(k === 1 ? e : e.map((v, i) => { const s = this.stand(n, i); return s + (v - s) * k; }), b1); G[B[n]].slerp(b1, w); }
        if (this.f.grip) { // mit Waffe: Schwertarm weiter vom Koerper weg, beim Chibi (grosser Kopf) noch etwas mehr
          const a = ARMIERT[p.name], k = mv.arm ?? (a ? (a[0] + a[1] * this.f.p.chibi / 100) * w : 0); if (k > 0) for (const [n, e] of WEIT) G[B[n]].slerp(quat(e, b1), k);
        }
        if (mv.hl) for (let i = 0; i < bs.length; i++) if (isFinger(bs[i])) G[i].slerp(quat(fingerRot(bs[i], mv.hl, mv.hr), b1), w);
        const h = this.f.height / 1.72; r = { ...r, ...mv, y: (P.y || 0) * (1 - w) + (mv.y || 0) * h * (mv.once ? 1 : 1), free: (mv.free || 0), m: mv.m ? (P.m || [0, 0]).map((v, i) => v + mv.m[i] * h * w) : P.m || [0, 0], yaw: mv.yaw || 0 };
        if (mv.end) { this.setMove(null); this.onend?.(); }
      }
    }
    return r;
  }
  stand(n, i) { const k = (this.st ??= {}); return (k[n] ??= euler(quat(this.rest(n))))[i]; }
  rest(n) { const p = poseBy('stand'); if (n.startsWith('left')) return p.l[n.slice(4)] || [0, 0, 0]; if (n.startsWith('right')) { const r = p.l[n.slice(5)] || [0, 0, 0]; return [r[0], -r[1], -r[2]]; } return [0, 0, 0]; }

  /** Ein Bild rechnen. idle: Atmen und kleine Gewichtsverlagerung */
  step(dt, idle, rot) {
    const f = this.f, bones = f.bones, r = this.sample(dt), B = f.pre.B; this.r = r; if (this.sturz && this.sturz()) { this.stumm = false; this.wq = this.wz = this.wa = null; this.fade = 1; this.y = 0; this.lift = 0; return; } if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / this.fadeT); const w = this.fade < 1 ? ss(0, 1, this.fade) : 1;
    bones.forEach((b, i) => { if (w < 1 && this.snap) b.quaternion.copy(this.snap[i]).slerp(this.g[i], w); else b.quaternion.copy(this.g[i]); }); if (f.grip) { this.gq ??= f.d.bones.map((n) => (n.startsWith('right') && isFinger(n) ? quat(fingerRot(n, 'faust', 'faust')) : null)); bones.forEach((b, i) => this.gq[i] && b.quaternion.copy(this.gq[i])); }
    const S0 = this.snapS, mixS = (k, v) => (w < 1 && S0 ? S0[k] + (v - S0[k]) * w : v); this.y = mixS('y', r.y || 0); this.free = mixS('free', r.free || 0); const m = r.m || [0, 0]; this.m = w < 1 && S0 ? m.map((v, i) => S0.m[i] + (v - S0.m[i]) * w) : m; this.yaw = mixS('yaw', r.yaw || 0); this.up += ((r.up || 0) - this.up) * Math.min(1, dt * 5); this.air += ((r.air || 0) - this.air) * Math.min(1, dt * 4);
    if (r.pitch || r.roll) { const h = bones[0].quaternion; b1.setFromAxisAngle(AX, (r.pitch || 0) * D); b2.setFromAxisAngle(AZ, (r.roll || 0) * D); h.premultiply(b2).premultiply(b1); }
    if (idle && !this.play && rot) { const t = f.t, br = Math.sin(t * 1.55); rot('upperChest', -.012 * br, 0, 0); rot('chest', -.008 * br, 0, .004 * Math.sin(t * .6)); rot('leftShoulder', 0, 0, .014 * br); rot('rightShoulder', 0, 0, -.014 * br); rot('spine', 0, .008 * Math.sin(t * .47), .006 * Math.sin(t * .53)); rot('head', .010 * Math.sin(t * .9 + 1), .022 * Math.sin(t * .37), .012 * Math.sin(t * .43)); rot('leftLowerArm', 0, .015 * Math.sin(t * 1.1), 0); rot('rightLowerArm', 0, .015 * Math.sin(t * 1.1 + 1), 0); }
    const po = (f.p?.posture || 0) / 100; if (po && rot) { const k = po > 0 ? -.10 * po : -.30 * po; rot('spine', k * .25, 0, 0); rot('chest', k * .45, 0, 0); rot('upperChest', k * .45, 0, 0); rot('neck', po < 0 ? k * .55 : -k * .35, 0, 0); rot('head', po < 0 ? -k * 1.25 : -k * .5, 0, 0); for (const [n, s] of [['leftShoulder', 1], ['rightShoulder', -1]]) rot(n, 0, (po > 0 ? .13 : .26) * po * s, 0); }
    this.place(); this.reach(r, w, idle); this.ruhig(dt); if (rot && idle !== null) f.phys.sway(dt, rot);
    f.root.rotation.y = -(f.th || 0) + this.yaw; this.stumm = idle === null; this.settle(dt); if (f.grip && !(this.free > .5 && !this.play)) this.weich(dt); else this.wq = this.wz = this.wa = null;
  }
  place() { const f = this.f, h = f.bones[0], s = f.scale || 1; h.position.set(f.J[0] + this.m[0] / s, f.J[1] + this.lift, f.J[2] + this.m[1] / s); f.root.updateMatrixWorld(true); }
  /** auf den Boden stellen */
  settle(dt = 0) { const f = this.f; this.lift = 0; this.place(); const g = -this.ground(), st = -(f.p.shoes ? f.sole : f.lo0); this.lift = g + (st - g) * this.free + this.y / f.scale + this.flug(g, dt); this.place(); f.lift = this.lift; }
  /** Laufen hat eine Flugphase: zwischen Abdruck und Landung haelt der Koerper einen flachen Bogen, statt auf den gerade tiefsten Punkt abzusacken. Landehoehe wird aus dem letzten Schritt gelernt */
  flug(g, dt) {
    if (this.stumm) return 0; const f = this.f, F = this.r?.fl, A = F?.A || 0, H = f.height / 1.72 / f.scale, Z = (this.fz ??= { a: g, d: -.09 * H, e: 0, u: -1, g, A: 0, o: 0, w: 0 }); let e = 0; if (A !== Z.A) { Z.e = 0; Z.u = -1; }
    if (F && F.u >= 0) { if (Z.u < 0 || F.u < Z.u) Z.a = Z.g; e = Math.max(0, Z.a + Z.d * F.u + 4 * A * H * F.u * (1 - F.u) - g); } else if (F) { if (Z.u >= 0) Z.d += (g - Z.a - Z.d) * .5; e = Z.e * Math.exp(-dt * 30); }
    Z.w = A === Z.A ? Z.w * Math.exp(-dt * 9) : Z.o - e; Z.A = A; /* Wechsel mitten im Flug: der Unterschied klingt weich ab */
    Z.u = F ? F.u : -1; Z.g = g; Z.e = e; return Z.o = Math.max(0, e + Z.w);
  }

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
    const f = this.f, P = poseBy(this.pose), own = r.own || P.b; this.trag = 0; this.beid = 0; if (!f.phys.caps?.length) return; if (!own) this.clear(idle === null); const list = [];
    if (!r.own && P.step) for (const [i, s] of ['left', 'right'].entries()) { const zu = f.base === 'f' && this.pose === 'hocke', d0 = P.step[i ? 'r' : 'l'], d = zu && d0 ? [d0[0], d0[1] * .46, ...d0.slice(2)] : d0, pl = zu ? [.05, P.step.pl[1], P.step.pl[2]] : P.step.pl; if (d) this.limb('leg', s, this.spot([...d, 1], V()), V(i ? -pl[0] : pl[0], pl[1], pl[2]).applyQuaternion(f.bones[0].getWorldQuaternion(b3)), w * (1 - (r.w || 0))); }
    if (!r.own && this.play && r.steh) this.steh(r.steh, w * (r.w ?? 1));
    if (!own) this.apart(); // erst die Beine, dann die Haende: sie liegen darauf
    const from = (R, hip, k) => { if (k < .002) return; for (const [i, s] of ['left', 'right'].entries()) { const key = i ? 'r' : 'l', d = R?.[key] || (hip?.[i] ? ['huefte', i ? -1 : 1] : null); if (!d) continue; const pl = R?.[i ? 'pr' : 'pl'] || (R?.pl ? [-R.pl[0], R.pl[1], R.pl[2]] : null) || [i ? -1 : 1, .05, -.42]; list.push({ s, i, d, pl: i && !R?.pr && R?.pl ? [-R.pl[0], R.pl[1], R.pl[2]] : pl, k, R: R || {} }); if (R) list[list.length - 1].k *= (i ? R.wr : R.wl) ?? 1; } };
    if (!r.own) { if (r.sitzt && P.reach) from({ ...P.reach, wl: r.reach?.l ? 1 - r.w * (r.reach.wl ?? 1) : 1, wr: r.reach?.r ? 1 - r.w * (r.reach.wr ?? 1) : 1 }, null, w); else from(P.reach, P.hip, w * (1 - (r.w || 0))); if (this.play) from(r.reach, r.hip, w * (r.reach?.w ?? r.w ?? 1)); }
    // Mit Schwert oder Stab: statt auf Bein, Huefte oder Kopf zu greifen, liegt die Waffe laessig ueber der Schulter
    if (f.grip) for (const e of list) { const herz = e.R.tip; if (herz && !e.i) Object.assign(e, { d: ['huefte', 1], R: {}, pl: [1, .05, -.42] }); else if (e.i && (herz || /UpperLeg$|^huefte$/.test(e.d[0]))) e.waffe = 1; }
    if (f.grip && !r.own && P.waffe) list.push({ s: 'right', i: 1, d: ['huefte', -1], pl: [-1, .05, -.42], R: {}, k: w * (1 - (r.w || 0)), waffe: 1 }); // Bizeps: links zeigen, rechts die Waffe
    // Was die Hand beruehrt: Oberschenkel, Huefte, Rumpf oder den anderen Arm. or: Richtung der Finger und der Handflaeche am Zielknochen
    const A = this.auf, rq = f.root.getWorldQuaternion(Q()), hs = f.sc[f.pre.B.leftHand * 3 + 1], bq = (b) => this.bone(b).getWorldQuaternion(Q()), mir = (v, i) => V(i ? -v[0] : v[0], v[1], v[2]);
    for (const e of list) {
      if (e.waffe) { this.schulter(e, bq); continue; }
      if (f.grip && e.i && e.R.vor) { this.trag = Math.max(this.trag, e.k * 1.35); this.beid = e.k > .5; } // vor dem Koerper gehalten: kurzes Ende nach hinten
      const { s, i, d, R, k } = e, b = typeof d[0] === 'string' ? d[0] : '', a = R.auf?.[i ? 'r' : 'l']; e.t = this.spot(d, V()); e.p = V(...e.pl).applyQuaternion(rq);
      if (/UpperLeg$/.test(b)) { const l = b.startsWith('left'); e.on = [['bein', l ? 'left' : 'right']]; e.h = .031; if (R.fd) e.fw = V(l ? -R.fd[1] : R.fd[1], -R.fd[0], 0).applyQuaternion(bq(b)); }
      else if (b === 'huefte') { e.on = [['rumpf', ''], ['bein', s]]; const g = f.p.waistw !== 'ohne', r = f.p.waistw === 'rock'; e.h = .029 + (r ? .013 : g ? .007 : 0); e.fw = mir([-.30, r ? -.30 : -.62, .72], i).applyQuaternion(bq('hips')); if (r) e.t.addScaledVector(V(0, 1, 0).applyQuaternion(bq('hips')), .030 * f.scale); } // ueber dem Rockbund
      else if (a === 'arm') { e.on = [['arm', i ? 'left' : 'right']]; e.late = 1; }
      else if (a) { e.on = [['rumpf', '']]; e.h = .030; e.fw = V(...a).applyQuaternion(bq(b)); }
      else if (R.or || R.orl && !i || R.orr && i) this.frei(e, b, mir, bq, hs);
      if (e.h) { A.on(...e.on); A.lift(e.t, e.h * hs); }
      this.limb('arm', s, e.t, e.p, k); if (a && R.raus) this.bauch(e); if (f.grip && s === 'right') e.on = e.pn = null;
      if (e.pn) { if (R.orl || R.orr || R.dreh) this.elle(s, k, e.fw, e.pn); A.turn(s, k, e.fw, e.pn); if (e.z && k > .5) this.kuppe(e); } else if (e.on && !e.late) A.hand(s, k, e.fw);
    }
    for (const { s, k, on, late } of list) if (on && late) { A.on(...on); A.hand(s, k); } // erst wenn beide Arme stehen
  }
  /** Arme, Haende und Finger drehen hoechstens so schnell wie ein Mensch: kein Zucken beim Posenwechsel, und beim Atmen wandern aufliegende Finger nur sacht nach */
  ruhig(dt) {
    const f = this.f, bs = f.bones; if (this.hb?.b !== bs) this.hb = { b: bs, i: f.d.bones.map((n, i) => (/Arm$|Hand$/.test(n) || isFinger(n) ? i : -1)).filter((i) => i >= 0), q: null };
    const H = this.hb; this.nach = this.fade < 1 ? .6 : Math.max(0, (this.nach || 0) - dt); if (!H.q || !dt || this.play || H.s !== f.stamp) { if (this.play) this.nach = 0; H.s = f.stamp; H.q = H.i.map((i) => bs[i].quaternion.clone()); return; }
    H.i.forEach((i, k) => { const q = bs[i].quaternion, v = H.q[k], a = v.angleTo(q), fi = isFinger(f.d.bones[i]), m = dt * (fi ? 9 : 12); if (!this.nach) { if (fi) q.copy(v.slerp(q, 1 - Math.exp(-dt / 2.5))); else v.copy(q); } else if (a > m) q.copy(v.slerp(q, m / a)); else v.copy(q); });
    for (const n of ['leftUpperArm', 'rightUpperArm']) this.bone(n).updateMatrixWorld(true);
  }
  /** Unterarm vor dem Koerper: liegt er im Bauch, ruecken Ziel und Ellbogen nach aussen */
  bauch({ s, t, p, k }) {
    const f = this.f, A = this.auf, el = this.bone(s + 'LowerArm'), ha = this.bone(s + 'Hand'), n = V(), m = V(), e = V(), h = V(), r = .034 * f.sc[f.pre.B[s + 'LowerArm'] * 3 + 1]; A.on(['rumpf', '']);
    for (let j = 0; j < 4; j++) { el.getWorldPosition(e); ha.getWorldPosition(h); let tief = .002, uu = 0; for (const u of [.15, .4, .65, .9]) { const d = r - A.dist(m.copy(e).lerp(h, u)).d; if (d > tief) { tief = d; uu = u; } } if (!uu) return; A.norm(m.copy(e).lerp(h, uu), n); t.addScaledVector(n, tief * f.scale * (.4 + .8 * uu)); p.normalize().addScaledVector(n, tief * 14 * (1.2 - uu)); this.limb('arm', s, t, p, k); }
  }
  /** Waffe in der Faust: das Handgelenk weicht aus, sobald Klinge oder Stab Beine, Rumpf, Kopf, linken Arm oder Boden beruehren wuerde */
  weich(dt) {
    const f = this.f, L = WAFFE[f.p.gw]; if (!L) return; const H = this.bone('rightHand'), B = f.pre.B, s = f.scale, k = f.sc[B.rightHand * 3] ** .4 * s, stab = f.p.gw === 'stab', c = (this.wq ??= Q()), base = H.quaternion.clone(); f.root.updateMatrixWorld(true);
    const pw = H.parent.getWorldQuaternion(Q()), pi = pw.clone().invert(), W = H.getWorldPosition(V()), lim = c.clone(), caps = [], own = [B.rightLowerArm, B.rightHand], li = [B.leftUpperArm, B.leftLowerArm];
    for (const e of f.phys.caps) if (!own.includes(e.a) && !(this.beid && li.includes(e.a))) { const m = f.bones[e.a].matrixWorld, n = f.d.bones[e.a], x = /UpperLeg/.test(n) ? .021 : /LowerLeg/.test(n) ? (/jogger|anzug/.test(f.p.bottom) ? .016 : .002) : /Arm/.test(n) ? .006 : n === 'upperChest' ? .012 : .019; /* so weit steht der Stoff ueber */ caps.push([e.A.clone().applyMatrix4(m), e.E.clone().applyMatrix4(m), (e.ra + x) * s, (e.rb + x) * s]); } { const u = f.sc[B.head * 3] * s; caps.push([f.boneWorld('head', 0, .098, .008), f.boneWorld('head', 0, .004, .045), .118 * u, .080 * u]); /* Schaedel und Kinn */ if (!this.beid) { const r = .040 * f.sc[B.leftHand * 3] * s; caps.push([f.boneWorld('leftHand', .03, 0, 0), f.boneWorld('leftHand', .09, -.01, 0), r, r]); } }
    let sl = stab ? .33 * Math.max(this.trag, this.rutsch || 0) : 0, hin = 0, soll = 0; const g = V(), d = V(), p = V(), n = V(), m = V(), ab = V(), P = V(), N = V(); const ak = this.wa || b1.identity(); c.slerp(ak, 1 - Math.exp(-dt * 4)); let bt; const bc = Q();
    const loese = () => { bt = 9; for (let j = 0; j < 8; j++) {
      const q = b2.copy(pw).multiply(c).multiply(base); d.set(-.497, .087, .864).applyQuaternion(q); g.set(-.072, -.022, .004).multiplyScalar(k).applyQuaternion(q).add(W); let tief = 0, zt = 0;
      for (let z = L[0] + sl; z < L[1] + sl + .02; z += .04) { if (Math.abs(z) < .10) continue; p.copy(g).addScaledVector(d, z * k); const r = L[2] * s; if (r - p.y > tief) { tief = r - p.y; zt = z; P.copy(p); N.set(0, 1, 0); }
        for (const [a, b, ra, rb] of caps) { ab.copy(b).sub(a); const t = clamp(m.copy(p).sub(a).dot(ab) / (ab.lengthSq() || 1), 0, 1); n.copy(p).sub(a).addScaledVector(ab, -t); const l = n.length(), e = ra + (rb - ra) * t + r - l; if (e > tief) { tief = e; zt = z; P.copy(p); N.copy(n).multiplyScalar(1 / (l || 1)); } } }
      if (tief < bt - .001) { bt = tief; bc.copy(c); } if (tief < .0002) break; if (j === 7) break; if (stab && zt < 0) hin = 1; P.sub(g); const l = P.length(); n.crossVectors(P, N); if (n.lengthSq() < 1e-8) n.set(0, 1, 0); n.normalize(); b3.setFromAxisAngle(n, Math.min(.5, tief / l)); c.premultiply(b3.premultiply(pi).multiply(pw));
      const an = 2 * Math.acos(Math.min(1, Math.abs(c.w))); if (an > 1.4) c.slerp(b1.identity(), 1 - 1.4 / an);
    } };
    loese(); const neu = !this.wz; if (neu && stab && hin && !this.rutsch) { this.rutsch = 1.25; this.wq = null; return this.weich(dt); }
    // steckt sie fest, andere Handhaltungen versuchen und bei der besten bleiben
    this.not = bt > .004 && !this.play && this.fade >= 1 ? (this.not || 0) + dt : 0; if (bt > .004 && !this.play && (neu || this.not > .3)) { this.not = -2; let w = bt; const tiefe = W.y < f.boneWorld('chest', 0, 0, 0).y, e = c.clone(), eb = bc.clone(), fest = V(); for (const x of WEGE) for (const a of [.6, 1.1]) { c.setFromAxisAngle(fest.fromArray(x).normalize(), a); loese(); const auf = tiefe ? Math.max(0, d.set(-.497, .087, .864).applyQuaternion(b2.copy(pw).multiply(bc).multiply(base)).y + .1) : 0, r = bt < .004 ? -1 + bc.angleTo(b1.identity()) * .1 + auf * .8 : bt + auf * .05; /* Hand unten: Spitze nicht nach oben */ if (r < w - .003) { w = r; e.copy(c); eb.copy(bc); (this.wa ??= Q()).copy(bc); } } c.copy(e); bc.copy(eb); bt = Math.max(0, w); }
    if (this.nach > 0 || this.play) { const an = lim.angleTo(c), mx = dt * 14; if (an > mx) c.copy(lim.slerp(c, mx / an)); }
    if (stab) { const u = this.rutsch || 0; if (hin) this.ruh = this.play ? .8 : 1e9; else this.ruh = Math.max(0, (this.ruh || 0) - dt); soll = hin || this.ruh > 0 ? 1.25 : 0; this.rutsch = u + clamp(soll - u, -dt * 1.2, dt * 6); } else this.rutsch = 0;
    const eng = bt > .004; if (eng) c.copy(bc); // keine freie Lage: die beste nehmen und ruhig halten
    const z = this.wz; if (!z) this.wz = c.clone(); else { const an = z.angleTo(c); { const u = 1 - Math.exp(-dt * (eng ? (this.play ? 14 : 2) : 6 + 70 * an)); z.slerp(c, this.play || an < 1e-4 ? u : Math.min(u, dt * 3 / an)); } if (eng) c.copy(z); } // kleine Aenderungen ganz weich, grosse sofort
    H.quaternion.copy(this.wz).multiply(base); H.updateMatrixWorld(true);
  }
  /** rechte Hand vor der Schulter, Klinge nach hinten oben; sie wird angehoben, bis sie Schulter und Ruecken nicht beruehrt */
  schulter({ s, k }, bq) {
    this.trag = Math.max(this.trag, k); const f = this.f, A = this.auf, q = bq('upperChest'), c = f.p.chibi / 100, S = this.bone('rightUpperArm').getWorldPosition(V()), up = V(0, 1, 0).applyQuaternion(q), B = V(-.22 - .75 * c, .66, -.70 + .36 * c).normalize().applyQuaternion(q), fw = V(.10, .75, .62).applyQuaternion(q); fw.addScaledVector(B, -fw.dot(B)).normalize();
    const pn = V().crossVectors(B, fw); fw.multiplyScalar(.868).addScaledVector(B, .497); // B: Klinge; sie steht 30 Grad schraeg in der Faust (gear.js)
    const hs = f.sc[f.pre.B.rightHand * 3 + 1], t = S.clone().add(V(-.015 - .05 * c, -.050, .165).applyQuaternion(q).multiplyScalar(f.scale)), p = V(-.55, -1, -.10).applyQuaternion(q), g = V(), m = V(), r = f.p.gw === 'gross' ? .034 : .022;
    for (let j = 0; j < 3; j++) {
      this.limb('arm', s, t, p, k); this.auf.turn(s, k, fw, pn); if (j === 2 || k < .01) return; A.on(['rumpf', ''], ['arm', 'right']); g.copy(t).addScaledVector(fw, .085 * hs * f.scale).addScaledVector(pn, .030 * hs * f.scale); let z = 0;
      for (let u = .12; u < .52; u += .05) z = Math.max(z, r - A.dist(m.copy(g).addScaledVector(B, u * f.scale)).d); if (z < .001) return; t.addScaledVector(up, z * 1.15 * f.scale);
    }
  }
  /** Hand mit fester Richtung. tip: Ziel ist die Fingerkuppe ueber der Frisur; zu kurze Arme (Chibi) nehmen das Ersatzziel alt */
  frei(e, b, mir, bq, hs) {
    const f = this.f, { s, i, R, t } = e, o = (i ? R.orr : R.orl) || R.or, A = this.auf; A.on(); const dir = (q) => { e.fw = mir(o, i).normalize().applyQuaternion(q); e.pn = mir(o.slice(3), i).normalize().applyQuaternion(q); }; dir(bq(R.an || b || 'upperChest'));
    if (R.vor && !i) t.addScaledVector(e.pn, -R.vor * hs * f.scale);
    if (R.kuppe?.[i]) { e.z = t.clone(); t.addScaledVector(e.fw, -A.len(s) * f.scale * .97); return; } /* Ziel ist die Fingerspitze */
    if (!R.tip) return; t.addScaledVector(V(0, 1, 0).applyQuaternion(bq(b)), this.krone() * f.scale); const L = -A.len(s) * f.scale * .97, [U, F, H] = LIMB.arm.map((n) => f.pre.B[s + n] * 3), J = f.J, ln = (x, y) => Math.hypot(J[x] - J[y], J[x + 1] - J[y + 1], J[x + 2] - J[y + 2]);
    if (R.alt && this.bone(s + 'UpperArm').getWorldPosition(V()).distanceTo(V().copy(t).addScaledVector(e.fw, L)) > (ln(U, F) + ln(F, H)) * f.scale * .97) { const [n, x, y, z] = R.alt; this.spot([n, i ? -x : x, y, z], t); dir(bq(n)); e.p.set(i ? -1 : 1, -.5, .1).applyQuaternion(f.root.getWorldQuaternion(b3)); }
    e.z = t.clone(); t.addScaledVector(e.fw, L);
  }
  /** Unterarm dreht mit: die Haelfte der Handdrehung kommt aus Elle und Speiche, sonst wuerde nur das Handgelenk verdreht */
  elle(s, k, fw, pn) {
    const f = this.f, ha = this.bone(s + 'Hand'), el = this.bone(s + 'LowerArm'), vor = ha.quaternion.clone(); this.auf.turn(s, 1, fw, pn); const h = ha.quaternion.clone(); ha.quaternion.copy(vor); const ax = a1.copy(ha.position).normalize(), p = h.x * ax.x + h.y * ax.y + h.z * ax.z; let a = 2 * Math.atan2(p, h.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; a = clamp(a, -2.6, 2.6) * .5 * k; if (Math.abs(a) < .05) { ha.updateMatrixWorld(true); return; } el.quaternion.multiply(b1.setFromAxisAngle(ax, a)); el.updateMatrixWorld(true); void f;
  }
  /** Die Fuesse bleiben am Boden, wo die Grundhaltung sie hinstellt; der Koerper bewegt sich darueber. tief: Becken sinkt (Meter bei 1,72 m), l und r: Schritt [seitlich, hoch, vor], fl und fr: Fuss gedreht (Grad Neigung, Grad Ausdrehung) */
  steh(S, w) {
    if (w < .002) return; const f = this.f, J = f.J, B = f.pre.B, s = f.scale, H = f.height / 1.72 / s, P = poseBy(this.pose), m = P.m || [0, 0], at = (n) => { const o = B[n] * 3; return V(J[o], J[o + 1], J[o + 2]); }, rq = f.root.getWorldQuaternion(Q()), rp = f.root.getWorldPosition(V()); f.bones[0].updateMatrixWorld(true);
    for (const [i, n] of ['left', 'right'].entries()) {
      const q = this.base[B.hips].clone(), h = at('hips'), p = h.clone(); p.x += m[0] / s; p.z += m[1] / s; p.y += this.lift; let a = h; for (const g of ['UpperLeg', 'LowerLeg', 'Foot']) { const b = at(n + g); p.add(b.clone().sub(a).applyQuaternion(q)); q.multiply(this.base[B[n + g]]); a = b; }
      const d = S[i ? 'r' : 'l'] || [0, 0, 0], F = S[i ? 'fr' : 'fl'] || [0, 0]; p.x += d[0] * H; p.y += (d[1] + (S.tief || 0)) * H; p.z += d[2] * H; p.multiplyScalar(s).applyQuaternion(rq).add(rp); const pol = V((i ? -1 : 1) * (S.knie ?? .16), 0, 1).applyQuaternion(rq); this.limb('leg', n, p, pol, w);
      const fu = this.bone(n + 'Foot'), qw = rq.clone().multiply(q.premultiply(b1.setFromAxisAngle(AY, (i ? -1 : 1) * (F[1] || 0) * D))).multiply(b2.setFromAxisAngle(AX, (F[0] || 0) * D)); fu.quaternion.slerp(fu.parent.getWorldQuaternion(b3).invert().multiply(qw), w); fu.updateMatrixWorld(true);
    }
  }
  /** nachstellen, bis die Mittelfingerkuppe das Ziel trifft */
  kuppe({ s, k, t, z, p, fw, pn }) { const D3 = this.bone(s + 'MiddleDistal'), m = V(); for (let j = 0; j < 2; j++) { D3.updateWorldMatrix(true, false); m.copy(this.auf.tip[s + 'Middle']).applyMatrix4(D3.matrixWorld); t.add(z).sub(m); this.limb('arm', s, t, p, k); this.auf.turn(s, k, fw, pn); } }
  /** Oberkante der Frisur ueber dem Kopfgelenk (Meter der Figur) */
  krone() { const f = this.f, k = f.stamp + f.hairName; if (this.kk !== k) { this.kk = k; const h = f.pre.B.head * 3 + 1; let m = .2 * f.sc[h]; const P = f.hair?.P; if (P) for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .03 && Math.abs(P[i + 2] - .01) < .05 && P[i + 1] * f.sc[h] > m) m = P[i + 1] * f.sc[h]; this.kr = m; } return this.kr; }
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
    const f = this.f, c = f.phys.caps, p = f.p, rq = f.root.getWorldQuaternion(Q()), wd = Math.max(c[0].E.x + c[0].ra, c[1].E.x + c[1].ra, c[2].E.x + c[2].ra - .02), more = .040 + (p.waistw === 'rock' ? .085 : p.waistw === 'stift' ? .030 : p.waistw === 'mantel' ? .045 : 0) + (p.bottom === 'shorts' ? .018 : 0), hy = f.J[1] + this.lift;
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
