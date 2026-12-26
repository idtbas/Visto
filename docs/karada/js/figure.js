// Setzt die Figur zusammen: Koerper, Kopf, Haare, Kleidung, Skelett – und haelt alles beim Verformen passend.
import * as THREE from './three.module.min.js';
import { loadBase, loadHair, loadTex } from './data.js';
import * as S from './shape.js';
import { U, toon, outline, eyeMat, hex, shades } from './look.js';
import { TOPS, BOTTOMS, BELT, cutTop, cutBot, offset, sway } from './wear.js';
import { poseQuats, POSES } from './pose.js';
import { move, MOVES } from './motion.js';
import { Physics } from './physics.js';
import { Loft, footSize, shoe, belt, scarf, collar } from './forms.js';
import { Hair, HAIRX } from './hair.js';
import { EyeTex } from './eyes.js';
const dyn = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage), set3 = (u, c) => u.value.set(...c);
const EXPR = { neutral: {}, laecheln: { MTH_Fun: .8, BRW_Joy: .4 }, froh: { ALL_Joy: 1 }, ernst: { BRW_Angry: .55, MTH_Down: .35 }, wut: { ALL_Angry: 1 }, traurig: { ALL_Sorrow: .9 }, staunen: { ALL_Surprised: .9 }, ruf: { BRW_Angry: .9, EYE_Angry: .6, MTH_A: .85 }, zwinkern: { EYE_Close_L: 1, MTH_Fun: .9 }, fang: { MTH_Joy: .75, HA_Fung1: 1, BRW_Angry: .35 } };
export const EXPRESSIONS = { neutral: 'Neutral', laecheln: 'Lächeln', froh: 'Froh', zwinkern: 'Zwinkern', ernst: 'Ernst', wut: 'Wütend', ruf: 'Kampfruf', traurig: 'Traurig', staunen: 'Staunen', fang: 'Frech' };

export class Figure {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.eyeTex = new EyeTex(); this.expr = {}; this.blink = 0; this.nextBlink = 2; this.t = 0; this.faceW = null; this.measure = {}; this.meshes = []; this.height = 1.72; this.ready = false; this.phys = new Physics(this, scene); this.yaw = 0; this.mv = null; this.fade = 1;
    const sk = { uMap: null, uMus: null, uGloss: .3, uLines: .5 };
    this.m = { skin: toon('SKIN', sk), face: toon('FACE', { uMap: null, uGloss: .3, uBlush: .3, uBlushCol: new THREE.Vector3(1, .6, .58), uLip: new THREE.Vector3() }), hair: toon('HAIR', { uMap: loadTex('strand', true), uCap: loadTex('cap'), uTip: new THREE.Vector3(), uTipSh: new THREE.Vector3(), uTipA: 0, uGloss: .6, uCapId: 9, uAccN: 9, uHide: 9, uAcc: new THREE.Vector3(), uAccS: new THREE.Vector3(), uHR: new THREE.Vector2(-.2, .1) }, { side: THREE.DoubleSide }),
      ...Object.fromEntries([['top', 1], ['bottom', 12], ['belt', 25], ['scarf', 20], ['collar', 21]].map(([k, i]) => [k, toon('CLOTH', { uKind: i, uFold: 0, uCol2: new THREE.Vector3(), uCol2S: new THREE.Vector3(), uSheet: new THREE.Vector4(), uNA: new THREE.Vector4() }, { side: THREE.DoubleSide, defines: i === 25 || i === 20 || k === 'collar' ? { FORM: 1 } : {} })])), shoe: toon('SHOE', { uCol2: new THREE.Vector3(), uCol2S: new THREE.Vector3() }, { side: THREE.DoubleSide }) };
    this.o = { skin: outline('SKIN', this.m.skin), face: outline('FACE', this.m.face), hair: outline('HAIR', this.m.hair, .85), top: outline('CLOTH', this.m.top), bottom: outline('CLOTH', this.m.bottom), belt: outline('CLOTH', this.m.belt, 1, { FORM: 1 }), scarf: outline('CLOTH', this.m.scarf, 1, { FORM: 1 }), collar: outline('CLOTH', this.m.collar, 1, { FORM: 1 }), shoe: outline('SHOE', this.m.shoe) };
    const e = this.eyeTex; this.em = { mouth: eyeMat(loadTex('mouth'), 4), white: eyeMat(loadTex('white'), 1), line: eyeMat(loadTex('line'), 2, { uPush: 2 }), lash: eyeMat(loadTex('f_lash'), 2, { uPush: 3 }), brow: eyeMat(loadTex('brow'), 2, { uPush: 2 }), iris: eyeMat(e.iris, 3, { uPush: .6 }), spark: eyeMat(e.spark, 3, { uPush: 1.2 }) };
    this.ghost = { brow: eyeMat(loadTex('brow'), 2, { uAlpha: .55, uPush: 170 }), line: eyeMat(loadTex('line'), 2, { uAlpha: .28, uPush: 150 }) }; // Brauen und Lidstrich schimmern durch den Pony
  }
  add(geo, mat, order, sk, opt = {}) { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.bind(sk, new THREE.Matrix4()); m.layers.set(opt.layer ?? 0); m.userData = opt; this.root.add(m); this.meshes.push(m); return m; }

  async setBase(id) {
    const d = await loadBase(id); if (this.base === id && this.ready) return; const pre = (this.pres ??= {})[id] ??= S.prepare(d);
    for (const m of this.meshes) if (!m.userData.hair) { m.removeFromParent(); m.geometry.dispose(); } this.meshes = this.meshes.filter((m) => m.userData.hair); const oldHead = this.bones?.[this.pre.B.head]; this.bones?.[0].removeFromParent();
    this.base = id; this.d = d; this.pre = pre; const nb = d.bones.length; this.bones = d.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }); d.parent.forEach((p, i) => p >= 0 && this.bones[p].add(this.bones[i])); this.root.add(this.bones[0]);
    this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())); this.q0 = this.q1 = null; this.poseT = 1;
    if (this.hair) this.bones[pre.B.head].add(this.hair.group);
    const b = d.body, n = pre.n; this.v = new Float32Array(n * 3); this.bp = new Float32Array(n * 3); this.bn = new Float32Array(n * 3); this.def = new Float32Array(n);
    const zone = new Float32Array(n * 4), j = (k) => d.joint[pre.B[k]], sh = j('leftUpperArm'), el = j('leftLowerArm'), ha = j('leftHand'), ul = j('leftUpperLeg'), kn = j('leftLowerLeg'), an = j('leftFoot');
    for (let i = 0; i < n; i++) { const ax = Math.abs(b.P[i * 3]), y = b.P[i * 3 + 1], a = pre.R.arm[i]; zone[i * 4] = pre.R.head[i] > .5 ? 5 : pre.R.u[i]; zone[i * 4 + 1] = a < .02 ? Math.min(0, (ax - sh[0]) / (el[0] - sh[0])) : ax < el[0] ? (ax - sh[0]) / (el[0] - sh[0]) : 1 + (ax - el[0]) / (ha[0] - el[0]); zone[i * 4 + 2] = a > .5 ? -1 : y > kn[1] ? (ul[1] - y) / (ul[1] - kn[1]) : 1 + (kn[1] - y) / (kn[1] - an[1]); zone[i * 4 + 3] = ax / pre.L.sx; }
    this.zone = zone; const at = { uv: new THREE.BufferAttribute(b.U, 2), skinIndex: new THREE.Uint8BufferAttribute(b.J, 4), skinWeight: new THREE.Uint8BufferAttribute(b.W, 4, true), zone: new THREE.BufferAttribute(zone, 4), soft: new THREE.BufferAttribute((pre.soft ??= this.phys.weights(pre, d)), 3) };
    const mk = (pos, nor, idx, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(pos, 3)); g.setAttribute('normal', dyn(nor, 3)); for (const k in extra) g.setAttribute(k, extra[k]); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
    this.bg = mk(this.bp, this.bn, b.I, { ...at, def: dyn(this.def, 1) }); this.add(this.bg, this.m.skin, 0, this.skel); this.add(this.bg, this.o.skin, 0, this.skel, { layer: 1, line: 1 });
    this.shell = {}; for (const k of ['top', 'bottom']) { const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), hem = new Float32Array(n * 3), g = mk(p, nn, new Uint16Array(3), { ...at, hem: dyn(hem, 3) }); this.shell[k] = { p, n: nn, hem, g, kind: null, d: new Float32Array(n * 3) }; this.shell[k].m = [this.add(g, this.m[k], 1, this.skel), this.add(g, this.o[k], 1, this.skel, { layer: 1, line: 1 })]; }
    // Konstruierte Teile: Sneaker, Guertel, Schal
    this.loft = { shoeL: new Loft(30, 24, {}), shoeR: new Loft(30, 24, { flip: 1 }), belt: new Loft(6, 48, { flip: 1 }), scarf: new Loft(17, 56, { flip: 1 }), collar: new Loft(9, 48, { flip: 1 }) }; this.loftM = {}; for (const [k, m] of [['shoeL', 'shoe'], ['shoeR', 'shoe'], ['belt', 'belt'], ['scarf', 'scarf'], ['collar', 'collar']]) this.loftM[k] = [this.add(this.loft[k].geo, this.m[m], 1, this.skel), this.add(this.loft[k].geo, this.o[m], 1, this.skel, { layer: 1, line: 1 })];
    // Kopf
    const h = d.head, hn = pre.hn; this.hv = new Float32Array(hn * 3); this.hp = new Float32Array(hn * 3); this.hN = new Float32Array(hn * 3); this.sph = new Float32Array(hn * 3); const hz = new Float32Array(hn * 4);
    for (let i = 0; i < hn; i++) { const x = Math.abs(h.P[i * 3]), y = h.P[i * 3 + 1], z = h.P[i * 3 + 2], r = Math.hypot((x - pre.eye[0]) / 1.3, y - pre.eye[1]); hz[i * 4 + 1] = y; hz[i * 4 + 2] = z > .02 ? S.ss(.022, .045, r) * S.ss(.010, .024, Math.hypot(x / 1.6, y - pre.mouth[1])) : 1; hz[i * 4 + 3] = h.G[i] === 0 ? 1 : 0; }
    const ha_ = { uv: new THREE.BufferAttribute(h.U, 2), skinIndex: new THREE.Uint8BufferAttribute(h.J, 4), skinWeight: new THREE.Uint8BufferAttribute(h.W, 4, true), zone: new THREE.BufferAttribute(hz, 4), sph: dyn(this.sph, 3) };
    this.hg = mk(this.hp, this.hN, h.I, ha_); const sub = (k) => { const g = new THREE.BufferGeometry(); for (const a in this.hg.attributes) g.setAttribute(a, this.hg.attributes[a]); g.setIndex(this.hg.index); g.setDrawRange(...h.groups[k]); return g; };
    const F = sub(0); this.add(F, this.m.face, 0, this.skel); this.add(F, this.o.face, 0, this.skel, { layer: 1, line: 1 });
    [['mouth', 1, .1], ['white', 2, .2], ['iris', 6, .3], ['spark', 7, .4], ['line', 3, .5], ['lash', 4, .6], ['brow', 5, .7]].forEach(([k, g, o]) => this.add(sub(g), this.em[k], 2 + o, this.skel, { noShadow: 1 }));
    this.add(sub(3), this.ghost.line, 5, this.skel, { noShadow: 1, ghost: 1 }); this.add(sub(5), this.ghost.brow, 5.1, this.skel, { noShadow: 1, ghost: 1 });
    this.m.skin.uniforms.uMap.value = loadTex(id + '_skin'); this.m.skin.uniforms.uMus.value = loadTex(id + '_mus'); this.m.face.uniforms.uMap.value = loadTex(id + '_face'); this.em.lash.uniforms.uMap.value = loadTex(id + '_lash');
    // Proben fuer Bodenkontakt
    this.solB = []; this.solS = null; const pick = (P, out, lim) => { for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1] < lim) out.push(i); }; pick(b.P, this.solB, .055); this.solB = this.solB.filter((_, i) => i % 5 === 0);
    this.pre = pre; this.ready = true; this.faceW = null; this.p && this.apply(this.p, true);
  }
  async setHair(name) {
    this.hairName = name; const X = HAIRX[name] || {}, h = await loadHair(X.file || name); if (this.hairName !== name) return; const old = this.hair; const H = new Hair(h);
    for (const m of this.meshes) if (m.userData.hair) m.removeFromParent(); this.meshes = this.meshes.filter((m) => !m.userData.hair); old?.dispose(); this.hair = H; this.bones[this.pre.B.head].add(H.group);
    this.add(H.geo, this.m.hair, 3, H.skeleton, { hair: 1 }); this.add(H.geo, this.o.hair, 3, H.skeleton, { hair: 1, layer: 1, line: 1 });
    const cap = h.mats.findIndex((m) => /HairBack/.test(m[0])); this.m.hair.uniforms.uCapId.value = cap < 0 ? 9 : cap; this.m.hair.uniforms.uAccN.value = X.acc ?? 9; this.m.hair.uniforms.uHide.value = X.hide ?? 9;
    if (this.p) { this.hairKey = ''; this.shapeHair(this.p); this.colors(this.p); }
  }
  colors(p) {
    const f = (m, c, kind) => { const s = shades(hex(c), kind), u = m.uniforms; set3(u.uColor, hex(c)); set3(u.uShade, s[0]); set3(u.uShade2, s[1]); set3(u.uLine, s[2]); return s; };
    f(this.m.skin, p.cSkin, 'skin'); f(this.m.face, p.cSkin, 'skin'); const h = f(this.m.hair, p.cHair, 'hair'), t = shades(hex(p.cTip), 'hair'); set3(this.m.hair.uniforms.uTip, hex(p.cTip)); set3(this.m.hair.uniforms.uTipSh, t[0]); set3(this.m.hair.uniforms.uAcc, hex(p.cAcc)); set3(this.m.hair.uniforms.uAccS, shades(hex(p.cAcc), 'cloth')[0]);
    for (const [k, a, b] of [['top', p.cTop, p.cTop2], ['bottom', p.cBottom, p.cBottom2], ['scarf', p.cOver, p.cOver2], ['collar', p.cOver, p.cOver2], ['belt', p.cWaist2, p.cWaist]]) { f(this.m[k], a, 'cloth'); set3(this.m[k].uniforms.uCol2, hex(b)); set3(this.m[k].uniforms.uCol2S, shades(hex(b), 'cloth')[0]); }
    f(this.m.shoe, p.cShoe, 'cloth'); set3(this.m.shoe.uniforms.uCol2, hex(p.cTop2)); set3(this.m.shoe.uniforms.uCol2S, shades(hex(p.cTop2), 'cloth')[0]); const hc = hex(p.cHair), dark = hc.map((v, i) => Math.min(h[2][i] * 1.25 + .02, .30)); for (const m of [this.em.line, this.em.lash, this.ghost.line]) set3(m.uniforms.uColor, dark.map((v) => Math.min(1, v * 1.2))); for (const m of [this.em.brow, this.ghost.brow]) set3(m.uniforms.uColor, h[1].map((v) => v * .82));
    const sk = hex(p.cSkin), lum = sk[0] * .3 + sk[1] * .59 + sk[2] * .11; this.m.face.uniforms.uBlushCol.value.set(1.0, .60 + .12 * (1 - lum), .58 + .1 * (1 - lum));
    const u = this.m.skin.uniforms, v = this.m.face.uniforms; u.uGloss.value = v.uGloss.value = p.gloss / 100 * (lum < .6 ? 1.25 : 1) * .5; u.uLines.value = p.lines / 100; v.uBlush.value = p.blush / 100; this.m.hair.uniforms.uGloss.value = p.hairG / 100; this.m.hair.uniforms.uTipA.value = p.hairTip / 100;
    this.phys.colors(p); this.eyeTex.draw(p.irisType, p.cEye, p.cEye2, p.pupil / 100);
  }
  setFace(i, instant) { const n = this.d.head.presets.length + 1; this.faceT = Array.from({ length: n }, (_, k) => (k === Math.min(i, n - 1) ? 1 : 0)); if (!this.faceW || instant || this.faceW.length !== n) this.faceW = this.faceT.slice(); }
  setPose(name, instant) { const q = poseQuats(this.d.bones, name); this.poseName = name; if (instant || !this.q1) { this.q0 = this.q1 = q; this.poseT = 1; } else { this.q0 = this.cur().map((x) => x.clone()); this.q1 = q; this.poseT = 0; } }
  /** Bewegung starten (Name) oder beenden (null) */
  setMove(name) { if (name && !MOVES[name]) return; this.snapQ = this.bones.map((b) => b.quaternion.clone()); this.fade = 0; this.yaw0 = this.yaw % (Math.PI * 2); this.mv = name ? { name, t: 0 } : null; }
  cur() { const t = S.ss(0, 1, this.poseT); return this.q0.map((a, i) => a.clone().slerp(this.q1[i], t)); }

  /** Regler anwenden */
  apply(p, instant) {
    this.p = p; if (!this.ready) return; const { pre, d } = this; this.setFace(p.face, instant); if (p.pose !== this.poseName || !this.q1) this.setPose(p.pose, instant || !this.q1);
    S.sculptBody(pre, p, this.v, this.def); const sc = S.boneScales(pre, p); this.sc = sc; this.eyeShift = S.sculptHead(pre, p, this.faceW, {}, this.hv); const J = (this.J = S.joints(pre, sc, this.eyeShift));
    S.applyBones(this.v, d.body.J, d.body.W, sc, d.joint, J, this.bp); this.head(true); this.snap(); S.normals(this.bp, d.body.I, pre.w, this.bn);
    // Hals- und Gesichtsnormalen an der Naht angleichen
    const { RB, RF } = d.head; for (let i = 0; i < RB.length; i++) { const a = RB[i] * 3, b = RF[i] * 3; let x = this.bn[a] + this.hN[b], y = this.bn[a + 1] + this.hN[b + 1], z = this.bn[a + 2] + this.hN[b + 2]; const l = Math.hypot(x, y, z) || 1; this.bn[a] = this.hN[b] = x / l; this.bn[a + 1] = this.hN[b + 1] = y / l; this.bn[a + 2] = this.hN[b + 2] = z / l; }
    for (const k of ['position', 'normal', 'def']) this.bg.attributes[k].needsUpdate = true; this.hg.attributes.normal.needsUpdate = true;
    this.shoes(p); this.cloth(p); this.extras(p); this.shapeHair(p);
    this.bones.forEach((b, i) => { const q = d.parent[i], o = i * 3; b.position.set(J[o] - (q < 0 ? 0 : J[q * 3]), J[o + 1] - (q < 0 ? 0 : J[q * 3 + 1]), J[o + 2] - (q < 0 ? 0 : J[q * 3 + 2])); this.skel.boneInverses[i].makeTranslation(-J[o], -J[o + 1], -J[o + 2]); });
    // Groesse in echten Zentimetern: Scheitel bis Sohle
    let top = -9, lo = 9; for (let i = 0; i < pre.n; i++) { const y = this.bp[i * 3 + 1]; if (y > top) top = y; if (y < lo) lo = y; } if (p.shoes) lo = this.sole; this.top0 = top; this.lo0 = lo; this.scale = p.height / 100 / (top - lo); this.root.scale.setScalar(this.scale); this.height = p.height / 100;
    this.measureAll(); this.colors(p); const pk = p.over + p.waistw; this.phys.build(p); if (instant || pk !== this.pk) { this.pk = pk; } if (instant) this.phys.reset();
  }
  head(norm) {
    const { pre, d } = this, h = d.head, J = this.J; const off = [d.joint[pre.B.head][0], d.joint[pre.B.head][1], d.joint[pre.B.head][2]]; S.applyBones(this.hv, h.J, h.W, this.sc, d.joint, J, this.hp, off);
    if (norm) { S.normals(this.hp, h.I, pre.hw, this.hN); const k = pre.B.head * 3, s = this.sc[k]; for (let i = 0; i < pre.hn; i++) { const o = i * 3; let x = this.hp[o] - J[k], y = (this.hp[o + 1] - J[k + 1] - .075 * s) * .55, z = this.hp[o + 2] - J[k + 2] + .02 * s; const l = Math.hypot(x, y, z) || 1; this.sph[o] = x / l; this.sph[o + 1] = y / l; this.sph[o + 2] = z / l; } this.hg.attributes.sph.needsUpdate = true; }
    this.hg.attributes.position.needsUpdate = true;
  }
  snap() { const { RB, RF } = this.d.head; for (let i = 0; i < RB.length; i++) { const a = RB[i] * 3, b = RF[i] * 3; this.bp[a] = this.hp[b]; this.bp[a + 1] = this.hp[b + 1]; this.bp[a + 2] = this.hp[b + 2]; } }
  shapeHair(p) { if (!this.hair || !this.sc) return; const k = p.hairL + ',' + p.hairV; if (k !== this.hairKey) { this.hairKey = k; const L = p.hairL / 100; this.hair.shape(L > 0 ? 1 + L * 1.1 : 1 + L * .65, p.hairV / 100); this.m.hair.uniforms.uHR.value.set(this.hair.low, Math.max(.10, this.hair.low * .35 + .10)); } this.hair.group.scale.setScalar(this.sc[this.pre.B.head * 3] * (this.d.id === 'm' ? 1.02 : 1)); this.hair.fresh = true; }
  shoes(p) { const on = !!p.shoes; for (const k of ['shoeL', 'shoeR']) for (const m of this.loftM[k]) m.visible = on; U.uShoe.value = on ? 1.88 : 0; this.foot = footSize(this); if (!on) return; shoe(this.loft.shoeL, this, 1); shoe(this.loft.shoeR, this, -1); this.sole = 9; const P = this.loft.shoeL.P; for (let i = 1; i < P.length; i += 3) this.sole = Math.min(this.sole, P[i]); }
  /** Stoffhuellen neu berechnen */
  cloth(p) {
    const { pre, d } = this, { R } = pre, P = d.body.P, I = d.body.I, N0 = pre.N0, n = pre.n; let tk = p.top; if (d.id === 'f' && (tk === 'ohne' || !TOPS[tk])) tk = 'sport'; if (!TOPS[tk]) tk = 'tank'; const bk = BOTTOMS[p.bottom] ? p.bottom : 'leggings', belt = p.waistw !== 'ohne'; let td = TOPS[tk]; const bare = !td.k; if (belt && td.k && td.A[0] < 1.4) td = { ...td, A: [.78, ...td.A.slice(1)], tuck: 1 }; // Oberteil steckt im Bund
    for (const [k, def, key] of [['top', td, tk + belt], ['bottom', BOTTOMS[bk], bk + bare + belt]]) {
      const s = this.shell[k], on = def.k > 0, top = k === 'top'; s.m.forEach((m) => (m.visible = on)); U[top ? 'uTopOn' : 'uBotOn'].value = on ? 1 : 0; if (!on) { s.kind = null; continue; }
      const u = this.m[k].uniforms; u.uKind.value = def.k; u.uFold.value = def.fold; if (top) { U.uTA.value.set(...def.A); U.uTB.value.set(...def.B); } else { U.uBA.value.set(def.A[0], def.A[1], bare && !belt ? 1 : 0, 0); }
      if (s.kind !== key || s.base !== d.id) { // Dreiecke im Schnitt auswaehlen, Glaettung und Saumgewichte festlegen
        s.kind = key; s.base = d.id; const c = new Float32Array(n), act = new Float32Array(n);
        for (let i = 0; i < n; i++) { const z = i * 4, ax = Math.abs(P[i * 3]), u0 = this.zone[z], ar = this.zone[z + 1], lg = this.zone[z + 2]; c[i] = R.head[i] > .5 ? -1 : top ? cutTop(def, u0, ar, this.zone[z + 3], P[i * 3 + 2]) : cutBot(def, u0, lg); if (R.hand[i] > .6 && !top) c[i] = -1;
          let a = 0; if (c[i] > -.004 && R.arm[i] < .6 && (top || lg < .4) && !(top && u0 < .3)) a = 1; if (!top && a && ax < .034 && u0 < .34) a = 2; if (top && a && u0 > 1.55 && u0 < 2.0 && P[i * 3 + 2] > .02) a = 2; act[i] = a; const w = sway(def, top, u0, ar, lg); if (def.tuck) w[0] = 0; s.hem.set(w, i * 3); }
        const ix = []; for (let t = 0; t < I.length; t += 3) if (c[I[t]] > 0 || c[I[t + 1]] > 0 || c[I[t + 2]] > 0) ix.push(I[t], I[t + 1], I[t + 2]); s.I = new Uint16Array(ix); s.use = Uint32Array.from(new Set(ix)); s.g.setIndex(new THREE.BufferAttribute(s.I, 1)); s.c = c; s.set = S.drapeSet(pre, act); s.g.attributes.hem.needsUpdate = true; }
      s.d.fill(0); S.drape(pre, this.bp, this.bn, s.set, def.it, s.d); const o = s.p, N = s.n; for (const i of s.use) { const q = i * 3; o[q] = this.bp[q] + s.d[q]; o[q + 1] = this.bp[q + 1] + s.d[q + 1]; o[q + 2] = this.bp[q + 2] + s.d[q + 2]; } S.normals(o, s.I, pre.w, N);
      for (const i of s.use) { const q = i * 3, z = i * 4, u0 = this.zone[z], c = s.c[i]; let f = offset(def, top, u0, this.zone[z + 1], this.zone[z + 2], this.zone[z + 3], N0[q], P[q] < 0 ? -1 : 1); if (def.tuck) f = def.off + (f - def.off) * S.ss(.75, 1.7, u0); f *= .35 + .65 * S.ss(-.002, .010, c) + (def.loose ? .65 * (1 - S.ss(-.002, .010, c)) : 0); if (top && !def.tuck && def.A[0] < 1.4 && this.zone[z + 1] <= 0) { const h = S.ss(def.A[0] + .75, def.A[0] + .3, u0); f = Math.max(f, .0092 * h + f * (1 - h) * .999); } for (let a = 0; a < 3; a++) o[q + a] += N[q + a] * f; }
      S.normals(o, s.I, pre.w, N); s.g.attributes.position.needsUpdate = s.g.attributes.normal.needsUpdate = true;
    }
  }
  /** Guertel und Schalring */
  extras(p) { const b = p.waistw !== 'ohne', s = p.over === 'schal'; for (const m of this.loftM.belt) m.visible = b; for (const m of this.loftM.scarf) m.visible = s; if (b) { belt(this.loft.belt, this, ...BELT.A, BELT.off); this.m.belt.uniforms.uNA.value.set(BELT.A[0], BELT.A[1], 9, 0); } if (s) scarf(this.loft.scarf, this); const c = p.over === 'umhang'; for (const m of this.loftM.collar) m.visible = c; if (c) collar(this.loft.collar, this, this.pre.L); }
  measureAll() {
    const { pre, d, J } = this, k = this.scale * 100, B = pre.B, use = (this.use ??= {})[d.id] ??= pre.R.arm.map((a, i) => (a < .3 && pre.R.head[i] < .5 ? 1 : 0)); const useL = (this.useL ??= {})[d.id] ??= pre.R.arm.map((a, i) => (a < .3 && d.body.P[i * 3] > .002 ? 1 : 0));
    // Hoehe eines Punkts der Grundform nach der Verformung
    const at = (y0) => { let b = 9, r = 0; for (let i = 0; i < pre.n; i++) if (pre.R.arm[i] < .1) { const q = Math.abs(d.body.P[i * 3 + 1] - y0) + Math.abs(d.body.P[i * 3]) * .3; if (q < b) { b = q; r = this.bp[i * 3 + 1]; } } return r; }; const L = pre.L, u = (a, b, t) => a + (b - a) * t, g = (y) => S.girth(this.bp, d.body.I, use, at(y)) * k;
    let waist = 1e9; for (const t of [1.2, 1.38, 1.56]) waist = Math.min(waist, g(u(L.na, L.ni, t - 1))); const chin = this.hp, hs = this.sc[B.head * 3]; let cy = 9; for (let i = 0; i < pre.hn; i++) if (Math.abs(d.head.P[i * 3]) < .006 && d.head.P[i * 3 + 2] > .055 && d.head.G[i] === 0) cy = Math.min(cy, chin[i * 3 + 1]);
    const armY = J[B.leftUpperArm * 3]; this.headH = this.top0 - cy; this.measure = { chest: g(L.ni), waist, hip: g(u(L.cr, L.na, .15)), thigh: S.girth(this.bp, d.body.I, useL, at(L.cr - .06)) * k, shoulders: (armY * 2 + .07) * k, leg: (J[B.leftUpperLeg * 3 + 1] - this.lo0) * k, heads: (this.top0 - this.lo0) / this.headH, chinY: (cy - this.lo0) * this.scale };
  }
  /** Haende auf die Huefte legen (Zwei-Knochen-IK), passt sich jeder Koerperform an. w: Staerke */
  hands(w) {
    this.clear();
    const want = POSES[this.poseName]?.hip; this.ikW ??= [0, 0]; const { B } = this.pre, X = (this.ikv ??= Array.from({ length: 8 }, () => new THREE.Vector3())), [s, e, h, t, d, pole, el, ax] = X, q = (this.ikq ??= new THREE.Quaternion()), pq = (this.ikp ??= new THREE.Quaternion()), wq = (this.ikr ??= new THREE.Quaternion());
    ['left', 'right'].forEach((n, i) => {
      const goal = want?.[i] ? w : 0; this.ikW[i] = goal; const k = goal; if (k < .001) return; const sg = i ? -1 : 1, up = this.bones[B[n + 'UpperArm']], lo = this.bones[B[n + 'LowerArm']], ha = this.bones[B[n + 'Hand']]; this.root.updateMatrixWorld(true); up.getWorldPosition(s); lo.getWorldPosition(e); ha.getWorldPosition(h); const a = s.distanceTo(e), b = e.distanceTo(h);
      const c = this.phys.caps[1], hx = Math.abs(c.E.x) + c.ra, hip = this.bones[0]; t.set(sg * (hx + .030 + (this.p.waistw !== 'ohne' ? .008 : 0)), c.E.y + .035, c.E.z + .012).applyMatrix4(hip.matrixWorld); d.copy(t).sub(s); let l = d.length(); const m = (a + b) * .985; if (l > m) { t.copy(s).addScaledVector(d, m / l); l = m; } if (l < Math.abs(a - b) * 1.05) return; d.divideScalar(d.length());
      pole.set(sg, .05, -.42).applyQuaternion(this.root.getWorldQuaternion(q)); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = S.clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1); el.copy(s).addScaledVector(d, a * ca).addScaledVector(pole, a * Math.sqrt(1 - ca * ca));
      for (const [bone, from, cur, to] of [[up, s, e, el], [lo, el, h, t]]) { bone.updateWorldMatrix(true, true); if (bone === lo) { lo.getWorldPosition(from); ha.getWorldPosition(cur); } ax.copy(cur).sub(from).normalize(); d.copy(to).sub(from).normalize(); q.setFromUnitVectors(ax, d); bone.getWorldQuaternion(wq).premultiply(q); bone.parent.getWorldQuaternion(pq).invert(); wq.premultiply(pq); bone.quaternion.slerp(wq, k); bone.updateMatrixWorld(true); }
    });
  }
  /** haengende Arme weichen Huefte, Bauch und Rock aus */
  clear() {
    const { B } = this.pre, c = this.phys.caps, v = (this.cv ??= new THREE.Vector3()), u = (this.cu ??= new THREE.Vector3()), q = (this.cq ??= new THREE.Quaternion()), pq = (this.cp ??= new THREE.Quaternion()), rq = (this.cr ??= new THREE.Quaternion()), Z = (this.cz ??= new THREE.Vector3(0, 0, 1)); if (!c.length) return; this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(rq); const wd = Math.max(c[0].E.x + c[0].ra, c[1].E.x + c[1].ra, c[2].E.x + c[2].ra - .02), more = .040 + (this.p.waistw === 'rock' ? .085 : this.p.waistw === 'mantel' ? .045 : 0) + (this.p.bottom === 'shorts' ? .018 : 0), hy = this.J[1]; this.cl ??= [0, 0];
    ['left', 'right'].forEach((n, i) => { const sg = i ? -1 : 1, up = this.bones[B[n + 'UpperArm']], ha = this.bones[B[n + 'Hand']]; this.root.worldToLocal(up.getWorldPosition(u)); this.root.worldToLocal(ha.getWorldPosition(v)); const L = u.y - v.y, low = S.ss(.10, -.02, v.y - hy) * S.ss(.24, .10, Math.abs(v.z)) * S.ss(.2, .35, L), need = Math.max(0, wd + more - v.x * sg) * low, a = Math.min(.6, Math.atan2(need, Math.max(.2, L))); this.cl[i] += (a - this.cl[i]) * .35; if (this.cl[i] < .002) return; q.setFromAxisAngle(Z, sg * this.cl[i]); up.parent.getWorldQuaternion(pq); q.premultiply(rq).multiply(rq.clone().invert()); up.quaternion.premultiply(q.premultiply(pq.clone().invert()).multiply(pq)); });
  }
  /** tiefster Punkt der Sohlen in der aktuellen Pose (Gruppenkoordinaten) */
  ground() {
    const sh = this.p.shoes, inv = (this.gi ??= new THREE.Matrix4()).copy(this.root.matrixWorld).invert(), v = (this.gv ??= new THREE.Vector3()), a = (this.ga ??= new THREE.Vector3()), mats = {}; let lo = 9; const run = (P, J, W, idx, q) => { for (const i of idx) { a.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W[i * 4 + k] * q; if (!w) continue; const j = J[i * 4 + k]; mats[j] ??= new THREE.Matrix4().multiplyMatrices(inv, this.bones[j].matrixWorld).multiply(this.skel.boneInverses[j]); a.addScaledVector(v.fromArray(P, i * 3).applyMatrix4(mats[j]), w); } if (a.y < lo) lo = a.y; } };
    if (sh) { for (const k of ['shoeL', 'shoeR']) { const l = this.loft[k]; this.solS ??= Array.from({ length: l.n }, (_, i) => i).filter((i) => l.R[i * 3 + 1] < .004 && i % 2 === 0); run(l.P, l.J, l.W, this.solS, 1); } } else run(this.bp, this.d.body.J, this.d.body.W, this.solB, 1 / 255); return lo;
  }
  update(dt, cam, idle = true) {
    if (!this.ready || !this.q1) return; this.t += dt; const t = this.t, B = this.pre.B; if (this.poseT < 1) this.poseT = Math.min(1, this.poseT + dt / .55);
    const q = this.poseT < 1 ? this.cur() : this.q1, e = (this.eu ??= new THREE.Euler()), dq = (this.dq ??= new THREE.Quaternion()); this.bones.forEach((b, i) => b.quaternion.copy(q[i])); const D = Math.PI / 180;
    const rot = (n, x, y, z) => this.bones[B[n]].quaternion.multiply(dq.setFromEuler(e.set(x, y, z)));
    let my = 0; this.yaw = 0; this.air = 0; if (this.mv) { const m = move(this.mv.name, this.mv.t); this.mv.t += dt * (this.speed ?? 1); for (const k in m.q) if (B[k] !== undefined) { const r = m.q[k]; dq.setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ')); this.bones[B[k]].quaternion.slerp(dq, m.w); } if (m.q.fist) { const fq = (this.fistQ ??= {})[this.d.id] ??= poseQuats(this.d.bones, 'kampf'); this.d.bones.forEach((n, i) => { if (/Thumb|Index|Middle|Ring|Little/.test(n)) this.bones[i].quaternion.copy(fq[i]); }); } my = m.y * this.height / 1.72 / this.scale; this.air = m.ground ? 0 : m.y * this.height / 1.72; this.yaw = m.yaw; if (m.end) this.setMove(null); }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / .32); const w = S.ss(0, 1, this.fade); this.bones.forEach((b, i) => { dq.copy(this.snapQ[i]).slerp(b.quaternion, w); b.quaternion.copy(dq); }); }
    if (idle && this.mv === null) { const br = Math.sin(t * 1.55); rot('upperChest', -.012 * br, 0, 0); rot('chest', -.008 * br, 0, .004 * Math.sin(t * .6)); rot('leftShoulder', 0, 0, .014 * br); rot('rightShoulder', 0, 0, -.014 * br); rot('spine', 0, .008 * Math.sin(t * .47), .006 * Math.sin(t * .53)); rot('head', .010 * Math.sin(t * .9 + 1), .022 * Math.sin(t * .37), .012 * Math.sin(t * .43)); rot('leftLowerArm', 0, .015 * Math.sin(t * 1.1), 0); rot('rightLowerArm', 0, .015 * Math.sin(t * 1.1 + 1), 0); }
    this.hands(this.mv ? 0 : (this.poseT < 1 ? S.ss(.2, 1, this.poseT) : 1) * (this.fade < 1 ? S.ss(.3, 1, this.fade) : 1)); this.phys.sway(dt, rot); this.root.rotation.y = -(this.th || 0) + this.yaw;
    this.bones[0].position.y = this.J[1]; this.root.updateMatrixWorld(true); const lift = -this.ground() + my; this.bones[0].position.y += lift; this.lift = lift; this.root.updateMatrixWorld(true);
    // Blick zur Kamera (Augen und ein wenig Kopf)
    if (cam) { const hb = this.bones[B.head], v = (this.lv ??= new THREE.Vector3()), qh = (this.lq ??= new THREE.Quaternion()); hb.getWorldQuaternion(qh).invert(); v.copy(cam).sub(hb.getWorldPosition(this.lw ??= new THREE.Vector3())).applyQuaternion(qh).normalize(); const front = S.ss(.1, .55, v.z), yaw = S.clamp(Math.atan2(v.x, v.z), -.6, .6) * front, pit = S.clamp(Math.asin(S.clamp(v.y, -1, 1)), -.4, .4) * front; const s = 1 - Math.exp(-dt * 7); this.gy = (this.gy || 0) + (yaw - (this.gy || 0)) * s; this.gp = (this.gp || 0) + (pit - (this.gp || 0)) * s; if (this.look !== false) { rot('head', -this.gp * .22, this.gy * .30, 0); for (const k of ['leftEye', 'rightEye']) rot(k, -this.gp * .16, this.gy * .24, 0); hb.updateMatrixWorld(true); } }
    // Mimik, Blinzeln, Gesichtstyp
    const want = EXPR[this.p.expr] || {}; let ch = false; for (const k of new Set([...Object.keys(want), ...Object.keys(this.expr)])) { const a = this.expr[k] || 0, b = want[k] || 0; if (Math.abs(a - b) > .002) { this.expr[k] = a + (b - a) * (1 - Math.exp(-dt * 11)); ch = true; } else if (b) this.expr[k] = b; else if (a) { delete this.expr[k]; ch = true; } }
    if (this.faceT) for (let i = 0; i < this.faceT.length; i++) { const a = this.faceW[i], b = this.faceT[i]; if (Math.abs(a - b) > .002) { this.faceW[i] = a + (b - a) * (1 - Math.exp(-dt * 9)); ch = true; this.faceMoved = true; } else if (a !== b) { this.faceW[i] = b; ch = true; } }
    this.nextBlink -= dt; if (this.nextBlink < 0 && idle && this.noBlink !== true) { this.blinkT = 0; this.nextBlink = 1.8 + Math.random() * 3.6; } let bl = 0; if (this.blinkT !== undefined) { this.blinkT += dt; const x = this.blinkT / .17; bl = x < 1 ? Math.sin(Math.min(1, x) * Math.PI) ** .7 : 0; if (x >= 1) this.blinkT = undefined; }
    const eyesShut = (this.expr.ALL_Joy || 0) + (this.expr.EYE_Joy || 0) + (this.expr.EYE_Close_L || 0); bl *= 1 - Math.min(1, eyesShut); if (bl !== this.blink) { this.blink = bl; ch = true; }
    if (ch) { const x = { ...this.expr }; if (bl) x.EYE_Close = bl; const c = this.pre; S.sculptHead(c, this.p, this.faceW, x, this.hv); this.head(this.faceMoved || Object.keys(this.expr).length > 0); this.faceMoved = false; if (this.d.head.RB) { this.snap(); this.bg.attributes.position.needsUpdate = true; } }
    // Haare mit Kollisionskugeln am Koerper
    if (this.hair) { const s = this.root.scale.x, sp = (this.spheres ??= Array.from({ length: 9 }, () => ({ c: new THREE.Vector3(), r: 0 }))), sc = this.sc; const S_ = (i, b, x, y, z, r) => { const o = B[b] * 3; sp[i].c.set(x * sc[o], y * sc[o + 1], z * sc[o + 2]).applyMatrix4(this.bones[B[b]].matrixWorld); sp[i].r = r * s; };
      const hs = sc[B.head * 3], cd = (sc[B.upperChest * 3 + 2] + sc[B.upperChest * 3]) / 2; S_(0, 'head', 0, .085, .0, .088 * hs); S_(1, 'neck', 0, .03, 0, .040); S_(2, 'upperChest', 0, .045, .0, .070 * cd); S_(3, 'upperChest', .05, -.02, .02, .078 * cd); S_(4, 'upperChest', -.05, -.02, .02, .078 * cd); S_(5, 'chest', 0, .02, .03, .085 * cd); S_(6, 'leftUpperArm', .01, 0, 0, .048 * cd); S_(7, 'rightUpperArm', -.01, 0, 0, .048 * cd); S_(8, 'spine', 0, .02, .02, .09);
      { const W = this.phys.wind(dt), sw = this.p.hairS / 100; this.hair.step(dt, sp, { x: W.x * 1.15 + .03 * Math.sin(t * .8), z: W.z * 1.15 + .02 * Math.sin(t * .63) }, { sw, g: this.p.grav / 100 }); } }
    this.phys.step(dt);
  }
  boneWorld(name, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { const i = this.pre.B[name], o = i * 3; return out.set(x * this.sc[o], y * this.sc[o + 1], z * this.sc[o + 2]).applyMatrix4(this.bones[i].matrixWorld); }
}
