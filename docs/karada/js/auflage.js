// Auflegen: Hand und Finger schmiegen sich an die wirkliche Oberflaeche von Bein, Huefte oder Arm (Haut oder Stoff), egal wie kraeftig die Figur ist.
import * as THREE from './three.module.min.js';
import { clamp, ss } from './shape.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), AZ = V(0, 0, 1), NT = 26, NA = 28, TAU = Math.PI * 2;
const p1 = V(), p2 = V(), p3 = V(), p4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), hit = { d: 0, n: V() };

/** Hautpunkte, die ueberwiegend an einem Knochen haengen: je Grundfigur einmal suchen, fuer Stoffhuellen je Schnitt */
const LI = new WeakMap(); function teil(pre, d, i0, use) {
  const { J, W } = d.body, k0 = use || pre; let m = LI.get(k0); if (!m) LI.set(k0, (m = new Map())); let l = m.get(i0); if (l) return l; l = []; if (use) { const on = new Set(use); for (const i of teil(pre, d, i0)) if (on.has(i)) l.push(i); }
  else for (let i = 0; i < pre.n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (J[i * 4 + k] === i0) w += W[i * 4 + k]; if (w >= 90) l.push(i); }
  m.set(i0, (l = Uint32Array.from(l))); return l;
}
/** Radius rund um einen Knochen als Tabelle [Laenge][Winkel], aus der geformten Figur gemessen. t0..t1: Bereich in Knochenlaengen. */
function table(f, a, b, t0 = -.15, t1 = 1.15) {
  const { pre, d, J } = f, B = pre.B, i0 = B[a], A = V(J[i0 * 3], J[i0 * 3 + 1], J[i0 * 3 + 2]), E = V(J[B[b] * 3], J[B[b] * 3 + 1], J[B[b] * 3 + 2]).sub(A), len = E.length(), y = E.divideScalar(len), x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = V().crossVectors(x, y);
  const T = new Float32Array(NT * NA), v = V(); const add = (P, i) => { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(A); const t = (v.dot(y) / len - t0) / (t1 - t0) * (NT - 1), c = v.dot(x), s = v.dot(z), r = Math.hypot(c, s); if (t < 0 || t > NT - 1 || r > .26) return; const k = Math.round(t) * NA + (Math.round((Math.atan2(s, c) / TAU + 1) * NA) % NA); if (r > T[k]) T[k] = r; };
  for (const i of teil(pre, d, i0)) add(f.bp, i); if (f.dick) { for (const i of teil(pre, d, i0)) if (f.dick[i]) add(f.aussen, i); } else for (const s of [f.shell.bottom, f.shell.top]) if (s.kind && s.use) for (const i of teil(pre, d, i0, s.use)) add(s.p, i);
  for (let r = 0; r < 12; r++) { let leer = 0; const C = T.slice(); for (let t = 0; t < NT; t++) for (let k = 0; k < NA; k++) { if (C[t * NA + k]) continue; let m = 0, n = 0; for (const [u, w] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const tt = t + u; if (tt < 0 || tt >= NT) continue; const g = C[tt * NA + (k + w + NA) % NA]; if (g) { m += g; n++; } } if (n) T[t * NA + k] = m / n; else leer++; } if (!leer) break; }
  const C = T.slice(); for (let t = 0; t < NT; t++) for (let k = 0; k < NA; k++) { const g = (u, w) => C[clamp(t + u, 0, NT - 1) * NA + (k + w + NA) % NA]; T[t * NA + k] = Math.max(C[t * NA + k] * .5 + (g(0, 1) + g(0, -1) + g(1, 0) + g(-1, 0)) * .125, 0); }
  return { bone: i0, len, t0, t1, x, y, z, T, inv: new THREE.Matrix4(), rot: Q() };
}
/** Abstandsfeld des Beins so, wie es gerade gebeugt ist (Haut oder Hose), im Raum des Oberschenkels. Zellen entstehen erst, wenn eine Fingerkuppe sie braucht */
const ZE = .008, HH = .014 * .014, FA = .03, fach = (x, y, z) => (Math.floor(x / FA) + 512) * 1048576 + (Math.floor(y / FA) + 512) * 1024 + Math.floor(z / FA) + 512;
function haut(f, s, grad) { // grad: gestrecktes Bein, gemeinsames Feld waehrend der Ueberblendung
  const { pre, d, J } = f, B = pre.B, a = B[s + 'UpperLeg'], u = B[s + 'LowerLeg'], { J: bj, W: bw } = d.body, inv = f.bones[a].matrixWorld.clone().invert(), M = f.bones.map((e, j) => (grad ? new THREE.Matrix4().makeTranslation(J[j * 3] - J[a * 3], J[j * 3 + 1] - J[a * 3 + 1], J[j * 3 + 2] - J[a * 3 + 2]) : new THREE.Matrix4().multiplyMatrices(inv, e.matrixWorld)).elements), H = new Map(), P = [], N = [], S = [];
  if (f.dick) { const h = { p: f.aussen, n: f.bn }; for (let i = 0; i < pre.n; i++) if (f.dick[i]) S[i] = h; } else for (const h of [f.shell.top, f.shell.bottom]) if (h.kind && h.use) for (const i of h.use) S[i] = h;
  const near = ((pre.bein ??= {})[s] ??= (() => { const l = []; for (let i = 0; i < pre.n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (bj[i * 4 + k] === a || bj[i * 4 + k] === u || bj[i * 4 + k] === B.hips) w += bw[i * 4 + k]; if (w >= 100) l.push(i); } return l; })());
  for (const i of near) {
    const h = S[i], p = h ? h.p : f.bp, n = h ? h.n : f.bn, o = i * 3; let X = 0, Y = 0, Z = 0, x = 0, y = 0, z = 0, g = 0;
    for (let k = 0; k < 4; k++) { const e = bw[i * 4 + k]; if (!e) continue; const j = bj[i * 4 + k], m = M[j], A = p[o] - J[j * 3], C = p[o + 1] - J[j * 3 + 1], D = p[o + 2] - J[j * 3 + 2]; X += e * (m[0] * A + m[4] * C + m[8] * D + m[12]); Y += e * (m[1] * A + m[5] * C + m[9] * D + m[13]); Z += e * (m[2] * A + m[6] * C + m[10] * D + m[14]); x += e * (m[0] * n[o] + m[4] * n[o + 1] + m[8] * n[o + 2]); y += e * (m[1] * n[o] + m[5] * n[o + 1] + m[9] * n[o + 2]); z += e * (m[2] * n[o] + m[6] * n[o + 1] + m[10] * n[o + 2]); g += e; }
    const l = Math.hypot(x, y, z) || 1; const F = fach(X / g, Y / g, Z / g), q = H.get(F); if (q) q.push(P.length); else H.set(F, [P.length]); P.push(X / g, Y / g, Z / g); N.push(x / l, y / l, z / l);
  }
  return { bone: a, inv: new THREE.Matrix4(), rot: Q(), P: new Float32Array(P), N: new Float32Array(N), G: new Map(), F: new Map(), H };
}
/** weit weg von der Haut: grobes Raster (4 cm), dazwischen gemittelt */
function fern(c, x, y, z) {
  x /= .04; y /= .04; z /= .04; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, e = z - k, { P, N, F } = c;
  const g = (u, v, w) => { const X = i + u, Y = j + v, Z = k + w, key = (X + 512) * 1048576 + (Y + 512) * 1024 + Z + 512; let r = F.get(key); if (r !== undefined) return r; const px = X * .04, py = Y * .04, pz = Z * .04; let m = 1e9, o = 0; for (let q = 0; q < P.length; q += 3) { const l = (P[q] - px) ** 2 + (P[q + 1] - py) ** 2 + (P[q + 2] - pz) ** 2; if (l < m) { m = l; o = q; } } r = Math.sqrt(m) * (m < .0156 && N[o] * (px - P[o]) + N[o + 1] * (py - P[o + 1]) + N[o + 2] * (pz - P[o + 2]) < 0 ? -1 : 1); /* tiefer als 12 cm ist kein Bein */ F.set(key, r); return r; };
  const h = (u, v) => g(u, v, 0) * (1 - e) + g(u, v, 1) * e; return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
}
function zelle(c, x, y, z) {
  const key = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, g = c.G.get(key); if (g !== undefined) return g; const { P, N, H } = c; x *= ZE; y *= ZE; z *= ZE; let m = 1e9, L = [], D = [];
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = H.get(fach(x + i * FA, y + j * FA, z + k * FA)); if (q) for (const o of q) L.push(o); }
  for (let i = 0; i < L.length; i++) { const o = L[i], a = P[o] - x, b = P[o + 1] - y, e = P[o + 2] - z, q = D[i] = a * a + b * b + e * e; if (q < m) m = q; }
  if (m > FA * FA) { const r = fern(c, x, y, z); c.G.set(key, r); return r; }
  let t = 0, w = 0; const lim = m + HH * 4; for (let i = 0; i < L.length; i++) if (D[i] < lim) { const o = L[i], e = Math.exp((m - D[i]) / HH); t += e * (N[o] * (x - P[o]) + N[o + 1] * (y - P[o + 1]) + N[o + 2] * (z - P[o + 2])); w += e; }
  t /= w; const r = t; c.G.set(key, r); return r;
}
const FING = ['Index', 'Middle', 'Ring', 'Little'], SEG = ['Proximal', 'Intermediate', 'Distal'];
/** An der Figur messen: Lage der Fingerkuppen und wie weit die Unterseite jedes Glieds unter dem Knochen liegt */
function tips(f) {
  const { pre, d, J } = f, { J: bj, W: bw } = d.body, o = { r: {} }, P = f.bp, L = (pre.finger ??= (() => { const m = {}; for (let i = 0; i < pre.n; i++) for (let k = 0; k < 4; k++) if (bw[i * 4 + k] > 150) (m[bj[i * 4 + k]] ??= []).push(i); return m; })()), at = (b) => V(J[b * 3], J[b * 3 + 1], J[b * 3 + 2]), v = V();
  for (const s of ['left', 'right']) for (const g of ['Thumb', ...FING]) SEG.forEach((q, j) => {
    const b = pre.B[s + g + q], A = at(b), c = j < 2 ? at(pre.B[s + g + SEG[j + 1]]).sub(A) : at(b).sub(at(pre.B[s + g + 'Intermediate'])), l = c.length(); c.divideScalar(l); const dn = V(0, -1, 0).addScaledVector(c, c.y).normalize(); let m = 0, t = 0;
    for (const i of L[b] || []) { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(A); m = Math.max(m, v.dot(c)); t = Math.max(t, v.dot(dn)); }
    o.r[s + g + q] = t; if (j === 2) o[s + g] = c.multiplyScalar(Math.max(.008, m - .006));
  }); return o;
}

export class Auflage {
  constructor(f) { this.f = f; this.key = null; }
  /** Beinhaltung in groben Stufen: je Stufe eine eigene Tabelle */
  knie(s) { if (this.f.rig.fade < 1 && !this.f.rig.play) return 0; const B = this.f.pre.B, st = (n, g) => { const q = this.f.bones[B[s + n]].quaternion; return Math.round(2 * Math.acos(Math.min(1, Math.abs(q.w))) / g); }; return st('LowerLeg', .22) + '/' + st('UpperLeg', .5); }
  /** Unterlage waehlen: bein, arm (mit Seite) oder rumpf; die Tabellen gelten, bis sich die Figur aendert */
  on(...parts) {
    const f = this.f, t = []; const now = performance.now(); if (this.key !== f.stamp && (this.pre !== f.pre || now - this.seit > 150)) { this.key = f.stamp; this.pre = f.pre; this.seit = now; this.t = {}; this.tip = tips(f); } // beim Ziehen am Regler nicht jedes Bild neu messen
    for (const [part, s] of parts) t.push(...(this.t[part + s + (part === 'bein' ? this.knie(s) : '')] ??= part === 'bein' ? [haut(f, s, !this.knie(s))] : part === 'arm' ? [table(f, s + 'UpperArm', s + 'LowerArm'), table(f, s + 'LowerArm', s + 'Hand')] : [table(f, 'hips', 'spine', -1, 1.2), table(f, 'spine', 'chest', -.3, 1.3), table(f, 'chest', 'upperChest', -.3, 1.3), table(f, 'upperChest', 'neck', -.2, .8)]));
    for (const c of t) { const M = f.bones[c.bone].matrixWorld; c.inv.copy(M).invert(); f.bones[c.bone].getWorldQuaternion(c.rot); } this.s = f.scale || 1; return (this.cur = t);
  }
  /** Abstand eines Weltpunkts zur Beinoberflaeche (Meter der Figur), dazu die Richtung nach aussen */
  dist(p) {
    hit.d = 9; for (const c of this.cur) {
      if (c.G) { p1.copy(p).applyMatrix4(c.inv).divideScalar(ZE); const x = Math.floor(p1.x), y = Math.floor(p1.y), z = Math.floor(p1.z), a = p1.x - x, b = p1.y - y, e = p1.z - z, g = (i, j) => zelle(c, x + i, y + j, z) * (1 - e) + zelle(c, x + i, y + j, z + 1) * e, q = (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; if (q < hit.d) { hit.d = q; hit.n.set(0, 0, 1).applyQuaternion(c.rot); } continue; }
      p1.copy(p).applyMatrix4(c.inv); const l = p1.dot(c.y) / c.len, a = p1.dot(c.x), b = p1.dot(c.z), r = Math.hypot(a, b), t = clamp((l - c.t0) / (c.t1 - c.t0) * (NT - 1), 0, NT - 1.001), k = ((Math.atan2(b, a) / TAU + 1) * NA) % NA, i = Math.floor(t), j = Math.floor(k) % NA, u = t - i, w = k - Math.floor(k), T = c.T, j1 = (j + 1) % NA;
      const R = (T[i * NA + j] * (1 - w) + T[i * NA + j1] * w) * (1 - u) + (T[(i + 1) * NA + j] * (1 - w) + T[(i + 1) * NA + j1] * w) * u, over = Math.max(0, l - c.t1 + .1, c.t0 + .1 - l) * c.len, q = r - R, e = over ? Math.hypot(Math.max(q, 0), over) : q;
      if (e < hit.d) { hit.d = e; hit.n.copy(c.x).multiplyScalar(a / (r || 1)).addScaledVector(c.z, b / (r || 1)).applyQuaternion(c.rot); }
    } return hit;
  }
  /** Flaechennormale: Gefaelle des Abstands */
  norm(p, o = V(), e = .011) { e *= this.s; const d = (x, y, z) => this.dist(p4.set(p.x + x, p.y + y, p.z + z)).d; o.set(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)); return o.lengthSq() > 1e-9 ? o.normalize() : o.copy(this.dist(p).n); }
  /** Zielpunkt fuer das Handgelenk auf die richtige Hoehe ueber der Unterlage schieben */
  lift(p, h) { const n = V(); for (let i = 0; i < 4; i++) { this.norm(p, n, .024); p.addScaledVector(n, (h - this.dist(p).d) * this.s); } return p; }
  /** Handlaenge vom Gelenk bis zur Mittelfingerkuppe (Meter der Figur) */
  len(side) { const { J, pre } = this.f, B = pre.B, t = this.tip[side + 'Middle'], j = B[side + 'MiddleDistal'] * 3, h = B[side + 'Hand'] * 3; return Math.hypot(J[j] + t.x - J[h], J[j + 1] + t.y - J[h + 1], J[j + 2] + t.z - J[h + 2]); }
  /** Hand frei ausrichten: fw = Richtung der Finger, pn = wohin die Handflaeche schaut (Welt) */
  turn(side, k, fw, pn) {
    const f = this.f, B = f.pre.B, J = f.J, a = B[side + 'Hand'] * 3, b = B[side + 'MiddleProximal'] * 3, H = f.bones[B[side + 'Hand']], xl = V(J[b] - J[a], J[b + 1] - J[a + 1], J[b + 2] - J[a + 2]).normalize(), yl = V(0, 1, 0).addScaledVector(xl, -xl.y).normalize(), zl = V().crossVectors(xl, yl), X = fw.clone().normalize(), Y = pn.clone().negate(); Y.addScaledVector(X, -Y.dot(X)).normalize();
    q1.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y)).multiply(new THREE.Matrix4().makeBasis(xl, yl, zl).transpose())); H.quaternion.slerp(q2.copy(H.parent.getWorldQuaternion(q3)).invert().multiply(q1), k); H.updateMatrixWorld(true);
  }
  /** nach der Arm-IK: Handflaeche anlegen, dann jedes Fingerglied einzeln. k: Staerke.*/
  hand(side, k, dir) {
    const f = this.f, B = f.pre.B, J = f.J, sg = side === 'left' ? -1 : 1, H = f.bones[B[side + 'Hand']], off = (a, b, o) => o.set(J[B[b] * 3] - J[B[a] * 3], J[B[b] * 3 + 1] - J[B[a] * 3 + 1], J[B[b] * 3 + 2] - J[B[a] * 3 + 2]);
    // Handflaeche: Richtung bleibt, geneigt wird, bis die Knoechel aufliegen
    H.updateWorldMatrix(true, true); const W = H.getWorldPosition(V()), qh = H.getWorldQuaternion(Q()), m = off(side + 'Hand', side + 'MiddleProximal', V()), L = m.length() * this.s, xl = m.clone().normalize(), yl = V(0, 1, 0).addScaledVector(xl, -xl.y).normalize(), zl = V().crossVectors(xl, yl);
    const fw = dir ? dir.clone().normalize() : xl.clone().applyQuaternion(qh), n = V(); for (const a of [.2, .6, 1]) n.add(this.norm(p2.copy(W).addScaledVector(fw, L * a), V(), .024)); n.normalize(); // Mittel ueber die Handflaeche: Saeume und Falten stoeren nicht
    fw.addScaledVector(n, -fw.dot(n)); if (fw.lengthSq() < 1e-4) return; fw.normalize();
    for (let run = 0, up = 0, vor = 0, alt = 9; run < 4; run++) { let tief = 0; // Finger am Anschlag (weiter ueberstrecken geht nicht): die Knoechel heben sich
    let lo = -1.0, hi = 1.0; for (let i = 0; i < 11; i++) { const a = (lo + hi) / 2, o = this.dist(p2.copy(W).addScaledVector(fw, Math.cos(a) * L).addScaledVector(n, -Math.sin(a) * L)); if (o.d > this.tip.r[side + 'MiddleProximal'] + .001 + up) lo = a; else hi = a; } // a: Neigung zum Bein hin
    const X = fw.clone().multiplyScalar(Math.cos(lo)).addScaledVector(n, -Math.sin(lo)), Y = n.clone().addScaledVector(X, -n.dot(X)).normalize(), Z = V().crossVectors(X, Y), M = new THREE.Matrix4().makeBasis(X, Y, Z).multiply(new THREE.Matrix4().makeBasis(xl, yl, zl).transpose()); q1.setFromRotationMatrix(M);
    H.quaternion.slerp(q2.copy(H.parent.getWorldQuaternion(q3)).invert().multiply(q1), k); H.updateMatrixWorld(true);
    // Finger: jedes Glied beugt sich, bis das naechste Gelenk aufliegt
    const LIM = [[-.6, 1.05], [-.02, 1.15], [-.05, .70]], REST = [.30, .34, .22];
    for (const g of FING) for (let mal = 0, ex = 0; mal < 3; mal++) { let ecke = 0; for (let j = 0; j < 3; j++) { // ecke: vorderes Glied stoesst an, dann streckt sich der ganze Finger mehr
      const nm = side + g + SEG[j], b = f.bones[B[nm]], c = j < 2 ? off(nm, side + g + SEG[j + 1], p4) : p4.copy(this.tip[side + g]), P = b.getWorldPosition(p3), qp = b.parent.getWorldQuaternion(q1), c0 = 2 * Math.atan2(b.quaternion.z, b.quaternion.w) * sg, at = (a) => this.dist(p2.copy(c).applyQuaternion(q3.setFromAxisAngle(AZ, sg * (a - c0))).applyQuaternion(b.quaternion).applyQuaternion(qp).multiplyScalar(this.s).add(P)).d;
      let u = LIM[j][0], w = LIM[j][1]; const r = (this.tip.r[side + g + SEG[Math.min(2, j + 1)]] - .0012) * (j === 2 ? .8 : 1) + (j ? 0 : ex); const frei = at(w) - r; if (frei > 0) u = w + (REST[j] - w) * ss(0, .010, frei); else for (let i = 0; i < 10; i++) { const a = (u + w) / 2; if (at(a) > r) u = a; else w = a; }
      if (u < LIM[j][0] + .02) { const z = r - at(u); if (j) ecke = Math.max(ecke, z); else tief = Math.max(tief, z); } b.quaternion.multiply(q3.setFromAxisAngle(AZ, sg * (u - c0) * k)); b.updateMatrixWorld(true);
    } if (ecke < .001 || k < .999) break; ex += ecke * .7; }
    if (tief < .001 || k < .999 || alt < 0) break; if (tief > alt * .85) { up = vor; alt = -1; } else { alt = tief; vor = up; up += Math.min(tief, .012) * 1.15; } }
    // Daumen: als Ganzes anlegen
    { const b = f.bones[B[side + 'ThumbProximal']], e = f.bones[B[side + 'ThumbDistal']], P = b.getWorldPosition(V()), t = this.tip[side + 'Thumb'].clone().applyQuaternion(e.getWorldQuaternion(q1)).multiplyScalar(this.s).add(e.getWorldPosition(p2)).sub(P), nn = this.norm(p2.copy(P).add(t)), ax = V().crossVectors(t, nn); if (ax.lengthSq() < 1e-10) return; ax.normalize(); const r = this.tip.r[side + 'ThumbDistal'], at = (a) => this.dist(p2.copy(t).applyQuaternion(q3.setFromAxisAngle(ax, a)).add(P)).d; // positiv: vom Bein weg
      let w = .9, u = w, d = at(w); if (d < r) { for (let a = .7; a > -.8; a -= .2) { const z = at(a); if (z > d) { d = z; w = a; } if (d > r) break; } } // von aussen herankommen, bis die Kuppe aufliegt
      if (d > r) { for (u = w; u > -.75 && at(u) > r;) { w = u; u -= .15; } if (u > -.75) for (let i = 0; i < 6; i++) { const a = (u + w) / 2; if (at(a) < r) u = a; else w = a; } } else w = Math.min(w, .3);
      b.getWorldQuaternion(q1).premultiply(q3.setFromAxisAngle(ax, w * k)); b.quaternion.copy(b.parent.getWorldQuaternion(q2).invert().multiply(q1)); b.updateMatrixWorld(true); }
  }
}
