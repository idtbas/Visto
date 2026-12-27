// Physik der Figur: weiches Gewebe, Saeume, freie Stoffe, Koerperkollision, Wind und Anstupsen.
import * as THREE from './three.module.min.js';
import { Sheet, Spring } from './cloth.js';
import { U, toon, outline, hex, shades } from './look.js';
import { ss, gs, clamp, lerp } from './shape.js';
import { BOTTOMS } from './wear.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V(), t3 = V();

export class Physics {
  constructor(fig, scene) {
    this.f = fig; this.scene = scene; this.t = 0; this.sheets = {}; this.gust = 0; this.spr = Array.from({ length: 7 }, () => new Spring()); this.hem = Array.from({ length: 5 }, () => new Spring()); this.wob = { x: 0, z: 0, vx: 0, vz: 0, hx: 0, hz: 0, hvx: 0, hvz: 0 }; this.windV = V(); this.caps = []; this.pok = [];
  }
  // ---------- Vorbereitung je Grundfigur: wie weich ist welche Stelle?
  weights(pre, d) {
    const n = pre.n, P = d.body.P, N = pre.N0, R = pre.R, L = pre.L, f = d.id === 'f', out = new Float32Array(n * 3), bx = .056 * (f ? 1 : 1.1), by = L.ni - .004;
    for (let i = 0; i < n; i++) { const o = i * 3, x = Math.abs(P[o]), y = P[o + 1], z = P[o + 2], u = R.u[i], a = R.arm[i], bd = (1 - a) * (1 - R.head[i]);
      const r = Math.hypot((x - bx) / 1.05, y - by); out[o] = f ? Math.pow(ss(.082, .010, r), 1.2) * ss(.02, .07, z) * bd * ss(.0, .022, x) : ss(.07, .01, r) * ss(.04, .09, z) * bd * .25;
      const nz = N[o + 2]; out[o + 1] = gs(u - .75, .55) * gs(x, .09) * ss(0, .06, z) * bd * ss(0, .5, nz);
      const t = pre.d.joint ? (d.joint[pre.B.leftUpperLeg][1] - y) / (d.joint[pre.B.leftUpperLeg][1] - d.joint[pre.B.leftLowerLeg][1]) : 0; const leg = R.leg[i] * gs(t - .35, .32) * .8 + (z < -.02 ? gs(x - .07, .06) * gs(u - .1, .5) * ss(-.02, -.06, z) * .7 * bd : 0);
      const ta = (x - d.joint[pre.B.leftUpperArm][0]) / (d.joint[pre.B.leftLowerArm][0] - d.joint[pre.B.leftUpperArm][0]); out[o + 2] = a > .5 ? gs(ta - .5, .30) * ss(.2, -.6, N[o + 1]) * .8 : leg; }
    return out;
  }
  // ---------- Punkte, die am Koerper haften (mit gemischten Knochengewichten)
  pin(list, off) { const { bp, bn, d } = this.f, p = V(), jw = new Map(); for (const [i, w] of list) { const o = i * 3; p.x += w * (bp[o] + bn[o] * off); p.y += w * (bp[o + 1] + bn[o + 1] * off); p.z += w * (bp[o + 2] + bn[o + 2] * off); for (let k = 0; k < 4; k++) { const q = d.body.W[i * 4 + k] / 255 * w; if (q) jw.set(d.body.J[i * 4 + k], (jw.get(d.body.J[i * 4 + k]) || 0) + q); } } let s = 0; for (const q of jw.values()) s += q; return { p, w: [...jw].map(([j, q]) => [j, q / s]), x: V() }; }
  /** Ring auf Hoehe u, gleichmaessig nach Winkel verteilt */
  ring(u0, nx, a0, a1, off, closed) {
    const { d, zone, bp, pre } = this.f, I = d.body.I, pts = [], seen = new Set(); let cx = 0, cz = 0;
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { let a = I[t + k], b = I[t + (k + 1) % 3]; if (pre.R.arm[a] > .3 || pre.R.arm[b] > .3) continue; const fa = zone[a * 4] - u0, fb = zone[b * 4] - u0; if (fa * fb >= 0) continue; if (a > b) [a, b] = [b, a]; const key = a * 70000 + b; if (seen.has(key)) continue; seen.add(key); const q = (zone[a * 4] - u0) / (zone[a * 4] - zone[b * 4]); pts.push({ a, b, q, x: bp[a * 3] * (1 - q) + bp[b * 3] * q, z: bp[a * 3 + 2] * (1 - q) + bp[b * 3 + 2] * q }); }
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; const asp = (z1 - z0) / (x1 - x0); for (const p of pts) p.an = Math.atan2(p.x - cx, (p.z - cz) / asp); pts.sort((a, b) => a.an - b.an); const out = [], TAU = Math.PI * 2;
    for (let i = 0; i < nx; i++) { let a = a0 + (a1 - a0) * (closed ? i / nx : i / (nx - 1)); a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; let k = pts.findIndex((p) => p.an >= a); if (k < 0) k = 0; const p1 = pts[k], p0 = pts[(k - 1 + pts.length) % pts.length]; const span = ((p1.an - p0.an) % TAU + TAU) % TAU || 1, f = clamp((((a - p0.an) % TAU + TAU) % TAU) / span); out.push(this.pin([[p0.a, (1 - p0.q) * (1 - f)], [p0.b, p0.q * (1 - f)], [p1.a, (1 - p1.q) * f], [p1.b, p1.q * f]].filter((e) => e[1] > 1e-4), off)); }
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return { pins: out, len };
  }
  /** naechste Hautstelle zu einem Punkt der Grundform */
  spot(x, y, z, off, ok) { const { d, pre } = this.f, P = d.body.P, best = [], C = (this.near ??= new Map()), key = d.id + x.toFixed(4) + y.toFixed(4) + z.toFixed(4), got = C.get(key); if (got) return this.pin(got, off); for (let i = 0; i < pre.n; i++) { if (ok && !ok(i)) continue; const o = i * 3, q = (P[o] - x) ** 2 + (P[o + 1] - y) ** 2 + (P[o + 2] - z) ** 2; if (best.length < 6 || q < best[5][1]) { best.push([i, q]); best.sort((a, b) => a[1] - b[1]); if (best.length > 6) best.pop(); } } let s = 0; const l = best.map(([i, q]) => { const w = 1 / (q + 2e-5); s += w; return [i, w]; }); const r = l.map(([i, w]) => [i, w / s]); C.set(key, r); return this.pin(r, off); }
  // ---------- Kollisionskapseln, am echten Koerper vermessen
  measure() {
    const { bp, d, pre, J } = this.f, B = pre.B, R = pre.R, n = pre.n, caps = []; const at = (j) => [J[B[j] * 3], J[B[j] * 3 + 1], J[B[j] * 3 + 2]];
    const trunk = (u0, tol) => { let x1 = 0, z0 = 9, z1 = -9, y = 0, c = 0; const z = this.f.zone; for (let i = 0; i < n; i++) { if (R.arm[i] > .25 || R.head[i] > .3 || Math.abs(z[i * 4] - u0) > tol) continue; const o = i * 3; x1 = Math.max(x1, Math.abs(bp[o])); z0 = Math.min(z0, bp[o + 2]); z1 = Math.max(z1, bp[o + 2]); y += bp[o + 1]; c++; } const r = (z1 - z0) / 2; return { y: y / (c || 1), z: (z0 + z1) / 2, r, x: Math.max(.005, x1 - r) }; };
    const wide = (bone, u0, tol) => { const q = trunk(u0, tol), o = at(bone); caps.push({ a: B[bone], b: B[bone], A: V(-q.x - o[0], q.y - o[1], q.z - o[2]), E: V(q.x - o[0], q.y - o[1], q.z - o[2]), ra: q.r, rb: q.r }); };
    wide('hips', .18, .10); wide('hips', .62, .08); wide('spine', 1.1, .08); wide('chest', 1.6, .08); wide('upperChest', 2.1, .08); wide('upperChest', 2.6, .08);
    const limb = (j, k, axis, sel, ends) => { for (const s of ['left', 'right']) { const a = at(s + j), b = at(s + k), sg = s === 'left' ? 1 : -1; const cr = (t) => { const c = a.map((v, i) => v + (b[i] - v) * t); let m = [0, 0, 0], q = 0; const list = []; for (let i = 0; i < n; i++) { const o = i * 3; if (bp[o] * sg < 0 || !sel(i) || Math.abs(bp[o + axis] - c[axis]) > .022) continue; list.push(o); m[0] += bp[o]; m[1] += bp[o + 1]; m[2] += bp[o + 2]; q++; } if (!q) return { c: V(...c), r: .03 }; m = m.map((v) => v / q); m[axis] = c[axis]; let r = 0; for (const o of list) { const e = [bp[o] - m[0], bp[o + 1] - m[1], bp[o + 2] - m[2]]; e[axis] = 0; r += Math.hypot(...e); } return { c: V(...m), r: r / q * 1.04 }; }; const p = cr(ends[0]), q = cr(ends[1]), o = V(...a), i = B[s + j]; caps.push({ a: i, b: i, A: p.c.sub(o), E: q.c.sub(o), ra: p.r, rb: q.r, limb: j }); } };
    const isL = (i) => R.leg[i] > .5 && R.foot[i] < .5, isA = (i) => R.arm[i] > .6 && R.hand[i] < .5; limb('UpperLeg', 'LowerLeg', 1, isL, [.18, .97]); limb('LowerLeg', 'Foot', 1, isL, [.05, .92]); limb('UpperArm', 'LowerArm', 0, isA, [.12, .95]); limb('LowerArm', 'Hand', 0, isA, [.05, .95]);
    const sh = trunk(2.86, .1), l = at('leftUpperArm'), o = at('upperChest'); caps.push({ a: B.upperChest, b: B.upperChest, A: V(-l[0] * .8 - o[0], l[1] - .012 - o[1], l[2] - .008 - o[2]), E: V(l[0] * .8 - o[0], l[1] - .012 - o[1], l[2] - .008 - o[2]), ra: Math.min(.05, sh.r * .8), rb: Math.min(.05, sh.r * .8) }); this.caps = caps; this.capW = caps.map(() => new Float32Array(8)); this.capX = caps.map(() => new Float32Array(8));
  }
  // ---------- Stoffteile anlegen
  build(p) {
    const f = this.f, { d, pre } = f, B = pre.B, k = f.scale, want = {}, L = pre.L; this.measure(); const hipY = f.J[B.leftUpperLeg * 3 + 1], ank = f.J[B.leftFoot * 3 + 1], legs = hipY - ank, back = d.id + (p.chibi > 40);
    if (p.over === 'umhang') { const nx = 13, pins = []; for (let i = 0; i < nx; i++) { const a = (i / (nx - 1) * 2 - 1) * 1.75, sx = L.sx; pins.push(this.spot(-Math.sin(a) * .120 * sx, L.no + .004 + .030 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0), -.028 - .052 * Math.cos(a), .012, (v) => pre.R.arm[v] < .7 && pre.R.head[v] < .3)); } const top = f.J[B.neck * 3 + 1]; want.umhang = { pins, o: { nx, ny: 13, drop: (top - ank) * .86, width: (j) => lerp(.40, 1.18, Math.pow(j, .8)) * lerp(1, .8, p.chibi / 100) * (f.sc[B.upperChest * 3]) }, kind: 21, col: 'over', dir: [0, 0, -1] }; }
    if (p.over === 'schal') for (const s of [0, 1]) { const nx = 4, x0 = s ? .030 : -.012, pins = []; for (let i = 0; i < nx; i++) pins.push(this.spot(x0 - (i / (nx - 1) - .5) * .06, L.no + .048 - s * .006, -.075, .016 + s * .006, (v) => pre.R.arm[v] < .3)); want['schal' + s] = { pins, o: { nx, ny: 13, drop: (s ? .50 : .62) * lerp(1, .6, p.chibi / 100), width: (j) => lerp(.075, .125, ss(0, .35, j)), bend: .12 }, kind: 24, col: 'over', dir: [s ? .25 : -.1, 0, -1] }; }
    if (p.waistw === 'rock') { const nx = 26, r = this.ring(.80, nx, 0, Math.PI * 2, .006, true); want.rock = { pins: r.pins, o: { nx, ny: 7, closed: true, drop: legs * .33 + .05, width: (j) => r.len * lerp(1.03, 1.95, j), pleats: 26, bend: .5 }, kind: 22, col: 'waist' }; }
    if (p.waistw === 'mantel') { const nx = 21, g = .62, r = this.ring(.80, nx, g, Math.PI * 2 - g, .008, false); want.mantel = { pins: r.pins, o: { nx, ny: 12, drop: legs * .86, width: (j) => r.len * lerp(.80, 1.32, j), bend: .35 }, kind: 23, col: 'waist' }; }
    for (const id in this.sheets) if (!want[id] || this.sheets[id].back !== back) this.drop(id);
    for (const id in want) { const w = want[id]; let s = this.sheets[id]; const sig = [w.o.drop, w.o.width(0), w.o.width(1)]; if (!s) { const sh = new Sheet(w.o), mat = toon('CLOTH', { uKind: w.kind, uFold: 0, uCol2: V(), uCol2S: V(), uSheet: new THREE.Vector4(w.o.width(1) / w.o.drop, w.o.drop, w.o.pleats || 0, w.o.closed ? 1 : 0) }, { defines: { SHEET: 1 } }), ol = outline('CLOTH', mat, 1, { SHEET: 1 }); const m = new THREE.Mesh(sh.geo, mat), q = new THREE.Mesh(sh.geo, ol); q.layers.set(1); q.userData = { line: 1 }; for (const x of [m, q]) { x.frustumCulled = false; x.renderOrder = 1; this.scene.add(x); } s = this.sheets[id] = { sh, mat, m: [m, q], back, sig, col: w.col }; f.p && this.colors(f.p); } else if (sig.some((v, i) => Math.abs(v - s.sig[i]) > 1e-4)) { s.sh.retune(w.o); s.sig = sig; s.mat.uniforms.uSheet.value.set(w.o.width(1) / w.o.drop, w.o.drop, w.o.pleats || 0, w.o.closed ? 1 : 0); } s.pins = w.pins; s.wide = id !== 'rock' && id !== 'mantel' && p.waistw !== 'ohne'; s.m0 = id === 'umhang' ? .020 : (id === 'rock' ? .027 : .016) + (p.waistw !== 'ohne' && BOTTOMS[p.bottom]?.loose ? .016 : 0); s.dir = w.dir && V(...w.dir); s.legs = id === 'rock'; }
  }
  drop(id) { const s = this.sheets[id]; s.m.forEach((m) => { m.removeFromParent(); m.material.dispose(); }); s.sh.dispose(); delete this.sheets[id]; }
  colors(p) { for (const s of Object.values(this.sheets)) { const [a, b] = s.col === 'over' ? [p.cOver, p.cOver2] : [p.cWaist, p.cWaist2], x = shades(hex(a), 'cloth'), u = s.mat.uniforms; u.uColor.value.set(...hex(a)); u.uShade.value.set(...x[0]); u.uShade2.value.set(...x[1]); u.uLine.value.set(...x[2]); u.uCol2.value.set(...hex(b)); u.uCol2S.value.set(...shades(hex(b), 'cloth')[0]); } }
  reset() { this.f.gear?.reset(); for (const s of [...this.spr, ...this.hem]) s.fresh = true; for (const s of Object.values(this.sheets)) s.sh.fresh = true; if (this.f.hair) this.f.hair.fresh = true; }
  // ---------- Impulse von aussen
  blow(s = 1) { this.gust = Math.max(this.gust, s); }
  /** Stups: Punkt und Richtung in der Welt */
  poke(at, dir, s = 1) {
    const q = t1.copy(dir).applyAxisAngle(t2.set(0, 1, 0), -this.f.root.rotation.y), h = clamp(at.y / this.f.height, .1, 1); this.wob.vx += q.z * 2.4 * s * h; this.wob.vz -= q.x * 2.4 * s * h; this.wob.hvx += q.z * 4.5 * s * (h > .8 ? 1.6 : .5); this.wob.hvz -= q.x * 4.5 * s * (h > .8 ? 1.6 : .5);
    for (const c of Object.values(this.sheets)) c.sh.kick(at, dir, .16 * this.f.scale, .030 * s); this.f.hair?.kick(at, dir, .22 * this.f.scale, .020 * s);
  }
  /** Ziehen mit dem Finger: Stoff und Haare folgen der Bewegung (Meter in der Bildebene) */
  pull(at, dx, dy) { const l = Math.hypot(dx, dy); if (l < 1e-5) return; const d = V(dx / l, dy / l, 0), s = Math.min(l, .06); for (const c of Object.values(this.sheets)) c.sh.kick(at, d, .20 * this.f.scale, s * .85); this.f.hair?.kick(at, d, .20 * this.f.scale, s * .9); const h = clamp(at.y / this.f.height, .1, 1), q = d.applyAxisAngle(t2.set(0, 1, 0), -this.f.root.rotation.y); this.wob.vz -= q.x * s * 9 * h; this.wob.vx += q.z * s * 9 * h; this.wob.hvz -= q.x * s * 14 * (h > .8 ? 1.5 : .4); this.wob.hvx += q.z * s * 14 * (h > .8 ? 1.5 : .4); }
  // ---------- ein Zeitschritt
  /** vor der Kinematik: Wackeln des Oberkoerpers */
  sway(dt, rot) { const w = this.wob, n = 2, h = Math.min(dt, .034) / n; for (let i = 0; i < n; i++) { for (const [x, v, k, d] of [['x', 'vx', 95, 5.5], ['z', 'vz', 95, 5.5], ['hx', 'hvx', 130, 6], ['hz', 'hvz', 130, 6]]) { w[v] += (-k * w[x] - d * w[v]) * h; w[x] += w[v] * h; w[x] = clamp(w[x], -.45, .45); } } if (Math.abs(w.x) + Math.abs(w.z) + Math.abs(w.hx) + Math.abs(w.hz) < 1e-4) return; rot('hips', -w.x * .25, 0, -w.z * .25); rot('spine', w.x * .55, 0, w.z * .55); rot('chest', w.x * .45, 0, w.z * .45); rot('head', w.hx, 0, w.hz); rot('leftUpperArm', 0, 0, -Math.abs(w.x) * .35 + w.z * .3); rot('rightUpperArm', 0, 0, Math.abs(w.x) * .35 + w.z * .3); }
  wind(dt) {
    const p = this.f.p, t = (this.t += dt), k = p.wind / 100; this.gust = Math.max(0, this.gust - dt * .62); const g = this.gust > 0 ? Math.sin(Math.min(1, (1 - this.gust) * 4 + .15) * Math.PI / 2) * ss(0, .5, this.gust) * 1.25 : 0, n = .62 + .24 * Math.sin(t * .83) + .16 * Math.sin(t * 2.17 + 1) + .10 * Math.sin(t * 4.9 + 2); this.str = k * n + g; const a = (p.windDir + 14 * Math.sin(t * .31)) * Math.PI / 180; this.windV.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(this.str); this.windV.y = this.f.rig.up; return this.windV;
  }
  step(dt) {
    const f = this.f, p = f.p, s = f.scale, B = f.pre.B, W = this.windV, g = p.grav / 100, soft = p.soft / 100, ch = 1 - p.chibi / 100, fem = f.d.id === 'f'; const bm = f.bones, mats = (this.mats ??= []); mats.length = 0; const M = (j) => (mats[j] ??= new THREE.Matrix4().multiplyMatrices(bm[j].matrixWorld, f.skel.boneInverses[j]));
    const on = (b, x, y, z, out) => { const o = B[b] * 3; return out.set(x * f.sc[o], y * f.sc[o + 1], z * f.sc[o + 2]).applyMatrix4(bm[B[b]].matrixWorld); };
    // Gewebe: Brust, Bauch, Oberschenkel, Oberarme. Dezent und durch Sport-Top oder Anzug gestuetzt.
    const hold = p.top === 'sport' || p.top === 'anzug' ? .55 : 1, fat = Math.max(0, p.fat / 100), bu = fem ? clamp(.5 + p.bust / 160, .08, 1.1) : .35 + fat * .5, q = soft * ch * s, sag = V(0, -(g - 1) * 3.2, 0), damp = lerp(.34, .19, soft);
    const J = U.uJ.value, spec = [['upperChest', .056, -.03, .08, 3.3, .020 * bu * hold], ['upperChest', -.056, -.03, .08, 3.3, .020 * bu * hold], ['spine', 0, .05, .08, 3.8, .004 + .022 * fat], ['leftUpperLeg', 0, -.12, 0, 4.4, .004 + .013 * fat], ['rightUpperLeg', 0, -.12, 0, 4.4, .004 + .013 * fat], ['leftUpperArm', .12, 0, 0, 4.8, .003 + .011 * fat], ['rightUpperArm', -.12, 0, 0, 4.8, .003 + .011 * fat]];
    spec.forEach(([b, x, y, z, hz, mx], i) => { const o = this.spr[i].step(on(b, x, y, z, t1), hz, damp, dt, Math.max(1e-5, mx * q), sag); J[i].copy(o).multiplyScalar(soft < .01 ? 0 : 1); });
    // Saeume: Rumpf, Aermel, Hosenbeine
    const cl = p.clothS / 100, H = U.uHem.value, hz = lerp(3.4, 1.7, cl), mh = lerp(.008, .034, cl) * s, push = V(W.x * 16 * cl, (1 - g) * 5, W.z * 16 * cl); push.y += W.y * 18 * cl; [['hips', 0, .05, 0], ['leftUpperArm', .16, 0, 0], ['rightUpperArm', -.16, 0, 0], ['leftLowerLeg', 0, 0, 0], ['rightLowerLeg', 0, 0, 0]].forEach(([b, x, y, z], i) => H[i].copy(this.hem[i].step(on(b, x, y, z, t1), hz, .24, dt, mh, push))); U.uWind.value.set(W.x, 0, W.z, Math.min(.007, .0045 * this.str) * s * (.4 + cl));
    // Kapseln in die Welt
    this.caps.forEach((c, i) => { const m = bm[c.a].matrixWorld, w = this.capW[i]; t1.copy(c.A).applyMatrix4(m); t2.copy(c.E).applyMatrix4(m); w[0] = t1.x; w[1] = t1.y; w[2] = t1.z; w[3] = t2.x; w[4] = t2.y; w[5] = t2.z; w[6] = c.ra * s; w[7] = c.rb * s; const x = this.capX[i], th = c.limb === 'UpperLeg', low = i < 3 ? .035 : th ? .04 : c.limb === 'LowerLeg' ? .03 : 0; x.set(w); x[6] += low * s; x[7] += (th ? .095 : low) * s; });
    for (const id in this.sheets) { const c = this.sheets[id]; for (const e of c.pins) { e.x.set(0, 0, 0); for (const [j, w] of e.w) e.x.addScaledVector(t1.copy(e.p).applyMatrix4(M(j)), w); } const dir = c.dir && t3.copy(c.dir).applyAxisAngle(t2.set(0, 1, 0), f.root.rotation.y); c.sh.step(dt, c.pins.map((e) => e.x), c.wide ? this.capX : this.capW, { margin: c.m0, scale: s, grav: g * lerp(1.25, .75, cl), light: lerp(.5, 1.6, cl), wind: { x: W.x * 6.5, y: this.str * .5 + W.y * 15, z: W.z * 6.5 }, t: this.t, dir }); }
  }
}
