// Formgebung: Regler -> Vertexpositionen. Alles laeuft in der Ruhepose (T-Pose, Meter).
// 1. Modellieren (Felder auf der Oberflaeche)  2. Proportionen (Skalierung je Knochen)  3. Normalen
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const gs = (x, s) => Math.exp(-(x * x) / (s * s));
const lerp = (a, b, t) => a + (b - a) * t;

// Hoehen im Rumpf: Schritt, Nabel, Brust, Halsgrube (Meter in der Ruhepose)
export const LM = { f: { cr: .862, na: 1.016, ni: 1.222, no: 1.345, sx: .84 }, m: { cr: .925, na: 1.0925, ni: 1.29, no: 1.45, sx: 1 } };
const uOf = (L, y) => {
  const k = [L.cr - .16, L.cr, L.na, L.ni, L.no, L.no + .13];
  for (let i = 0; i < 5; i++) if (y < k[i + 1] || i === 4) return i - 1 + (y - k[i]) / (k[i + 1] - k[i]);
};

/** Vertices mit gleicher Position zusammenfassen (UV-Naehte) */
export function weld(P) {
  const n = P.length / 3, id = new Uint32Array(n), map = new Map(), rep = [];
  for (let i = 0; i < n; i++) {
    const k = Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4);
    let v = map.get(k);
    if (v === undefined) { v = rep.length; map.set(k, v); rep.push(i); }
    id[i] = v;
  }
  return { id, rep: Uint32Array.from(rep), n: rep.length };
}

/** Glatte Normalen ueber UV-Naehte hinweg */
export function normals(P, I, w, out) {
  const acc = (w.acc ??= new Float32Array(w.n * 3)), id = w.id; acc.fill(0);
  // Dreiecke mit Zielstelle je Ecke, einmal je Netz nachgeschlagen
  let T = (w.tri ??= new WeakMap()).get(I); if (!T) { T = new Uint32Array(I.length * 2); for (let t = 0; t < I.length; t++) { T[t * 2] = I[t] * 3; T[t * 2 + 1] = id[I[t]] * 3; } w.tri.set(I, T); }
  for (let t = 0; t < T.length; t += 6) {
    const a = T[t], b = T[t + 2], c = T[t + 4], i = T[t + 1], j = T[t + 3], k = T[t + 5], x = P[a], y = P[a + 1], z = P[a + 2];
    const ux = P[b] - x, uy = P[b + 1] - y, uz = P[b + 2] - z, vx = P[c] - x, vy = P[c + 1] - y, vz = P[c + 2] - z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    acc[i] += nx; acc[i + 1] += ny; acc[i + 2] += nz; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; acc[k] += nx; acc[k + 1] += ny; acc[k + 2] += nz;
  }
  for (let i = 0; i < id.length; i++) {
    const j = id[i] * 3, o = i * 3, x = acc[j], y = acc[j + 1], z = acc[j + 2], l = Math.sqrt(x * x + y * y + z * z) || 1;
    out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l;
  }
  return out;
}

export const NR = 9;
/** Stuetzstellen [Hoehe, Wert] weich verbinden (kubisch, ohne Ueberschwingen) */
const linie = (T) => { const n = T.length, m = T.map((_, i) => { if (!i || i === n - 1) return 0; const a = (T[i][1] - T[i - 1][1]) / (T[i][0] - T[i - 1][0]), b = (T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }); return (h) => { if (h <= T[0][0]) return T[0][1]; if (h >= T[n - 1][0]) return T[n - 1][1]; let i = 0; while (h > T[i + 1][0]) i++; const d = T[i + 1][0] - T[i][0], t = (h - T[i][0]) / d, q = t * t, k = q * t; return T[i][1] * (2 * k - 3 * q + 1) + T[i + 1][1] * (3 * q - 2 * k) + m[i] * d * (k - 2 * q + t) + m[i + 1] * d * (k - q); }; };
/** Weibliche Grundfigur nach Koerpermassen: Werte in Prozent der Koerpergroesse je Hoehe (0 Sohle, 1 Scheitel). Taille tiefer und weicher, Bauch und Kreuz mit S-Linie, Becken und Schenkel fuellen sich, Brust laeuft weich aus */
const FRAU = {
  breit: linie([[.50, 0], [.525, .35], [.56, .25], [.60, .05], [.62, -.32], [.64, -.42], [.66, -.05], [.68, .42], [.70, .48], [.73, .22], [.77, .12], [.82, 0]]),
  vorn: linie([[.50, 0], [.55, .15], [.58, .10], [.60, -.20], [.62, -.45], [.64, -.72], [.66, -.95], [.68, -1.02], [.70, -.95], [.72, -.55], [.745, 0], [.82, 0]]),
  hinten: linie([[.44, 0], [.49, .05], [.52, .55], [.555, .85], [.58, .50], [.60, .10], [.62, .10], [.65, .75], [.68, 1.05], [.71, .75], [.745, .55], [.78, .62], [.81, .30], [.83, 0]]),
  aussen: linie([[.06, 0], [.12, .02], [.20, .10], [.265, .22], [.31, .02], [.35, -.12], [.38, .12], [.43, .42], [.48, .45], [.53, .30], [.57, 0]]),
  innen: linie([[.06, 0], [.12, .05], [.18, .15], [.24, .32], [.29, .10], [.34, -.05], [.37, .10], [.42, .40], [.46, .52], [.49, .42], [.515, .12], [.53, 0]]),
  schenkelV: linie([[.30, 0], [.36, .05], [.42, .38], [.47, .42], [.52, .20], [.56, 0]]),
  schenkelH: linie([[.07, 0], [.12, -.35], [.17, -.22], [.25, .10], [.31, 0], [.37, .10], [.43, .35], [.48, .30], [.51, .10], [.53, 0]]),
};
function frauForm(d, arm, bein, kopf, fuss) {
  const P = d.body.P, H = 1.602, C = H / 100, n = P.length / 3; for (let i = 0; i < n; i++) {
    const o = i * 3, s = P[o] < 0 ? -1 : 1, a = P[o] * s, z = P[o + 2], h = P[o + 1] / H, k = clamp(1 - arm[i]) * clamp(1 - kopf[i]), l = clamp(bein[i]); let x = a, Z = z; if (k < .01) continue;
    const r = k * ss(.47, .56, h); if (r > 0) { x += FRAU.breit(h) * C * r * ss(.01, .085, a); const m = .028; Z += FRAU.vorn(h) * C * r * ss(-.01, .05, z - m) - FRAU.hinten(h) * C * r * ss(-.01, .05, m - z) * (h < .60 ? gs(a - .062, .062) : 1 - .45 * ss(.05, .11, a)); }
    if (r > 0 && h > .68 && z > .02) { const dx = (a - .058) / .056, dy = P[o + 1] - 1.183, q = Math.exp(-(dx * dx + (dy / (dy > 0 ? .085 : .034)) ** 2)) * r * ss(.02, .06, z); Z += q * .0085; x += q * .0022 * ss(-.2, 1, dx); }
    const b = l * (1 - fuss[i]) * ss(.58, .50, h); if (b > 0) { const cx = lerp(.052, .060, ss(.05, .5, h)) + .004, cz = h > .33 ? .004 : -.03, w = Math.atan2(a - cx, z - cz), si = Math.sin(w), co = Math.cos(w); if (si > 0) x += FRAU.aussen(h) * C * b * si; else x += FRAU.innen(h) * C * b * si * ss(-.002, .012, a); if (co > 0) Z += FRAU.schenkelV(h) * C * b * co; else Z += FRAU.schenkelH(h) * C * b * co; }
    P[o] = s * x; P[o + 2] = Z;
  }
}
/** Vorbereitung einmal je Grundfigur: Gewichte und Regionen je Vertex */
export function prepare(d) {
  const L = d.lm || LM[d.id], B = Object.fromEntries(d.bones.map((b, i) => [b, i])), b = d.body, n = b.P.length / 3, f = d.id === 'f';
  const jn = (k) => d.joint[B[k]];
  const isArm = d.bones.map((x) => /UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little/.test(x)), isHand = d.bones.map((x) => /Hand|Thumb|Index|Middle|Ring|Little/.test(x));
  const isLeg = d.bones.map((x) => /UpperLeg|LowerLeg|Foot|Toes/.test(x)), isFoot = d.bones.map((x) => /Foot|Toes/.test(x)), isHead = d.bones.map((x) => /head|Eye/.test(x));
  b.P0 ??= b.P.slice(); /* Vorlage: daran haengen Zuschnitt und Naehte der Kleidung */ if (f && !d.geformt && !d.lm) { d.geformt = 1; d.bones.frau = true; const g = [isArm, isLeg, isHead, isFoot].map((q) => { const o = new Float32Array(n); for (let i = 0; i < n * 4; i++) if (q[b.J[i]]) o[i >> 2] += b.W[i] / 255; return o; }); frauForm(d, ...g); }
  const w = weld(b.P), N0 = normals(b.P, b.I, w, new Float32Array(n * 3));
  const R = { arm: new Float32Array(n), leg: new Float32Array(n), hand: new Float32Array(n), foot: new Float32Array(n), head: new Float32Array(n), u: new Float32Array(n), fat: new Float32Array(n), inf: new Float32Array(n) };
  const reg = new Float32Array(n * NR), flx = new Float32Array(n * 4); // Schulter, Oberarm, Brust, Bauch, Ruecken, Oberschenkel, Unterarm, Wade, Flanke
  const sh = jn('leftUpperArm'), el = jn('leftLowerArm'), ha = jn('leftHand'), ul = jn('leftUpperLeg'), kn = jn('leftLowerLeg'), an = jn('leftFoot');
  for (let i = 0; i < n; i++) {
    let a = 0, l = 0, h = 0, fo = 0, hd = 0;
    for (let k = 0; k < 4; k++) {
      const j = b.J[i * 4 + k], q = b.W[i * 4 + k] / 255;
      if (isArm[j]) a += q; if (isLeg[j]) l += q; if (isHand[j]) h += q; if (isFoot[j]) fo += q; if (isHead[j]) hd += q;
    }
    const x = Math.abs(b.P[i * 3]), y = b.P[i * 3 + 1], z = b.P[i * 3 + 2], nz = N0[i * 3 + 2], u = uOf(L, y);
    R.arm[i] = a; R.leg[i] = l; R.hand[i] = h; R.foot[i] = fo; R.head[i] = hd; R.u[i] = u;
    const ta = (x - sh[0]) / (el[0] - sh[0]), tl = y > kn[1] ? (ul[1] - y) / (ul[1] - kn[1]) : 1 + (kn[1] - y) / (kn[1] - an[1]);
    const fr = ss(-.35, .35, nz), bk = 1 - fr, body = clamp(1 - a) * clamp(1 - hd);
    // Fettverteilung
    let ft = 0;
    if (l > .01 || u < .9) ft += clamp(1 - a) * (tl < 1 ? lerp(.024, .009, ss(.1, 1, tl)) : .009 * gs(tl - 1.3, .4) + .003) * (1 - fo);
    if (u > -.6 && a < .99) ft = lerp(ft, .010 + .030 * fr * gs(u - .85, .75) + .016 * gs(u - .9, .7) * ss(.03, .09, x) + .008 * bk * gs(u - 2, .8) + .008 * gs(u - 2.1, .5) * fr, ss(-.3, .5, u) * clamp(1 - a));
    ft = lerp(ft, h > .5 ? .0015 : ta < 1 ? .013 * (1 - .35 * ss(.5, 1, ta)) : .0065 * (1 - ss(1, 2, ta) * .7), a);
    ft *= 1 - ss(2.9, 3.4, u) * .55 * clamp(1 - a); ft *= 1 - hd; for (let k = 0; k < 4; k++) { const e = d.body.W[i * 4 + k] / 255, b = d.bones[d.body.J[i * 4 + k]]; if (/Distal$/.test(b)) ft *= 1 - e; else if (/(Thumb|Index|Middle|Ring|Little)Intermediate$/.test(b)) ft *= 1 - e * .4; } R.fat[i] = ft; // Fingerkuppen und Naegel setzen kein Fett an
    // Muskelregionen
    const aS = a * (1 - ss(.35, .62, ta)) + body * ss(.075 * L.sx, .13 * L.sx, x) * ss(2.55, 2.9, u) * .8;
    const aA = a * ss(.35, .62, ta) * (1 - h);
    const tr = body * (1 - clamp(l)) + body * l * ss(-.2, .35, u);
    const top = ss(1.9, 2.12, u);
    reg.set([aS, aA, tr * fr * top * (1 - Math.min(1, aS)), tr * fr * (1 - top), tr * bk * ss(.45, .8, u) * (1 - Math.min(1, aS)), Math.max(l * (1 - ss(-.2, .35, u)), tr * bk * (1 - ss(.45, .8, u)))], i * NR);
    { const r = i * NR, fo_ = ss(.92, 1.08, ta), ca = l * ss(.98, 1.10, tl), ob = ss(.046, .062, x / L.sx); reg[r + 6] = reg[r + 1] * fo_; reg[r + 1] *= 1 - fo_; reg[r + 7] = reg[r + 5] * ca; reg[r + 5] *= 1 - ca; reg[r + 8] = reg[r + 3] * ob; reg[r + 3] *= 1 - ob; }
    { // Muskelspiel: welche Wolbung beim Anspannen entsteht (in Zentimetern)
      const D = Math.PI / 180, q = i * 4;
      if (a > .5) { const j = ta < 1 ? sh : el, k = ta < 1 ? el : ha, t = ta < 1 ? ta : ta - 1, th = Math.atan2(z - lerp(j[2], k[2], t), y - lerp(j[1], k[1], t)); flx[q] = 1.05 * gs(ta - .60, .24) * ss(-.05, .75, Math.cos(th - 92 * D)); flx[q + 1] = .60 * gs(ta - .46, .27) * ss(-.05, .75, Math.cos(th + 105 * D)); flx[q + 2] = .42 * gs(ta - 1.26, .20); flx[q + 3] = .55 * gs(ta - 1.0, .07) * ss(.15, .85, Math.cos(th + 92 * D)); }
      else if (l > .5 && u < .2) { const j = tl < 1 ? ul : kn, k = tl < 1 ? kn : an, t = clamp(tl < 1 ? tl : tl - 1), th = Math.atan2(x - lerp(j[0], k[0], t), z - lerp(j[2], k[2], t)), c = Math.cos(th); flx[q] = .75 * gs(tl - 1.27, .19) * ss(.05, .8, -c); flx[q + 1] = .55 * gs(tl - .55, .33) * ss(-.1, .7, c); flx[q + 2] = .50 * gs(tl - .55, .28) * ss(.05, .8, -c); flx[q + 3] = .62 * gs(tl - 1.0, .065) * ss(.25, .9, c); }
      else if (hd < .5) { flx[q] = .02 * fr * gs(u - 1.55, .5) * gs(x, .08); flx[q + 1] = .38 * fr * gs(u - 2.45, .4) * gs(x - .06, .06) * (f ? .3 : 1); flx[q + 2] = .55 * bk * gs(u - 2.2, .5) * gs(x - .11, .05); flx[q + 3] = .35 * bk * gs(u - .1, .4) * gs(x - .06, .05); } }
    R.inf[i] = (aS * .006 + aA * (ta < 1 ? .0075 * gs(ta - .5, .5) : .0055 * gs(ta - 1.25, .4)) + reg[i * NR + 2] * .004 + reg[i * NR + 4] * .004 * ss(.8, 2, u) + l * (tl < 1 ? .010 * gs(tl - .45, .5) : .007 * gs(tl - 1.25, .3)) * (1 - fo)) * (1 - h) * (1 - hd);
  }
  // Nachbarschaft (verschweisst) fuer die Stoff-Glaettung
  const nb = Array.from({ length: w.n }, () => new Set());
  for (let t = 0; t < b.I.length; t += 3) { const q = [w.id[b.I[t]], w.id[b.I[t + 1]], w.id[b.I[t + 2]]]; for (let k = 0; k < 3; k++) { nb[q[k]].add(q[(k + 1) % 3]); nb[q[(k + 1) % 3]].add(q[k]); } }
  const off = new Uint32Array(w.n + 1); let c = 0; for (let i = 0; i < w.n; i++) { off[i] = c; c += nb[i].size; } off[w.n] = c;
  const lst = new Uint32Array(c); c = 0; for (const q of nb) for (const x of q) lst[c++] = x;
  // Gesicht
  const h = d.head, hw = weld(h.P), hn = h.P.length / 3, ey = [0, 0, 0]; let ec = 0, tip = [0, 0, -1], mo = [0, 0, 0], mc = 0;
  for (let i = 0; i < hn; i++) {
    const x = h.P[i * 3], y = h.P[i * 3 + 1], z = h.P[i * 3 + 2];
    if (h.G[i] === 6 && x > 0) { ey[0] += x; ey[1] += y; ey[2] += z; ec++; }
    if (h.G[i] === 0 && Math.abs(x) < .004 && y > .015 && y < .055 && z > tip[2]) tip = [x, y, z];
    if (h.G[i] === 0 && Math.abs(h.U[i * 2] - .5) < .05 && Math.abs(h.U[i * 2 + 1] - .755) < .008) { mo[1] += y; mo[2] += z; mc++; }
  }
  return { d, L, B, n, w, N0, R, reg, flx, off, lst, hw, hn, eye: ey.map((v) => v / ec), nose: tip, mouth: mo.map((v) => v / (mc || 1)), f };
}

/** Knochen-Skalierung in Ruhepose-Achsen */
export function boneScales(pre, p) {
  const { d, B } = pre, nb = d.bones.length, S = new Float32Array(nb * 3).fill(1), v = (k) => p[k] / 100, ch = p.chibi / 100;
  const set = (names, x, y, z) => { for (const q of names) { const i = B[q] * 3; S[i] *= x; S[i + 1] *= y; S[i + 2] *= z; } };
  const both = (q) => ['left' + q, 'right' + q], mass = p.mass / 100, fat = v('fat');
  const legL = (1 + v('legL') * .22) * lerp(1, .52, ch), tL = (1 + v('torsoL') * .16) * lerp(1, .80, ch), armL = (1 + v('armL') * .16) * lerp(1, .66, ch), thick = lerp(1, 1.22, ch);
  set(both('UpperLeg'), 1, legL * (1 - v('shank') * .07), 1); set(both('LowerLeg'), 1, legL * (1 + v('shank') * .09), 1);
  const th = (1 + v('thigh') * .22) * thick; set(both('UpperLeg'), th, 1, th); const lt = lerp(1, th, .45); set(both('LowerLeg'), lt, 1, lt);
  set(['spine', 'chest', 'upperChest'], 1, tL, 1);
  const cw = 1 + v('chestW') * .15 + mass * .05, cd = 1 + v('chestD') * .18 + mass * .05 + Math.max(0, fat) * .05;
  set(['upperChest'], cw, 1, cd); set(['chest'], lerp(1, cw, .6), 1, lerp(1, cd, .75));
  set(['neck'], (1 + v('neckW') * .25 + mass * .16) * lerp(1, .9, ch), (1 + v('neckL') * .45) * lerp(1, .55, ch), (1 + v('neckW') * .2 + mass * .12) * lerp(1, .9, ch));
  const sw = (1 + v('shoulder') * .30 + mass * .14) * lerp(1, .82, ch); set(both('Shoulder'), sw, 1 + mass * .06, 1 + mass * .06);
  const ua = (1 + v('upperArm') * .28) * thick * (1 + mass * .06), fa = (1 + v('foreArm') * .26) * thick, wr = (1 + v('wrist') * .22) * thick;
  set(both('UpperArm'), armL, ua, ua); set(both('LowerArm'), armL * (1 + v('foreL') * .14), lerp(fa, wr, .2), lerp(fa, wr, .2));
  const hs = (1 + v('hand') * .24) * lerp(1, .92, ch); for (let i = 0; i < nb; i++) if (/Hand|Thumb|Index|Middle|Ring|Little/.test(d.bones[i])) { const fi = !/Hand/.test(d.bones[i]); S[i * 3] = hs * (fi ? 1 + v('fingerL') * .22 : 1); S[i * 3 + 1] = S[i * 3 + 2] = hs * (1 + v('fingerW') * (fi ? .22 : .12)); }
  const hw = 1 + v('hip') * .20; set(['hips'], hw, 1, 1 + v('hip') * .04); set(['spine'], 1 + v('hip') * .04, 1, 1);
  const fs = (1 + v('foot') * .22) * lerp(1, .95, ch); set([...both('Foot'), ...both('Toes')], fs * (1 + v('footW') * .16), fs, fs);
  const hd = (1 + v('head') * .22) * lerp(1, 1.72, ch); set(['head', 'leftEye', 'rightEye'], hd, hd, hd);
  return S;
}

/** Neue Gelenkpositionen aus den Skalierungen */
export function joints(pre, S, eyeShift, shift = {}) {
  const { d, B } = pre, n = d.bones.length, J = new Float32Array(n * 3);
  const done = new Uint8Array(n), go = (i) => {
    if (done[i]) return; done[i] = 1; const q = d.parent[i], a = d.joint[i];
    if (q < 0) { J.set(a, i * 3); return; }
    go(q); const b = d.joint[q];
    for (let k = 0; k < 3; k++) J[i * 3 + k] = J[q * 3 + k] + (a[k] - b[k] + (eyeShift && /Eye/.test(d.bones[i]) ? eyeShift[k] * (k === 0 && /right/.test(d.bones[i]) ? -1 : 1) : 0)) * S[q * 3 + k] + (shift[d.bones[i]]?.[k] || 0);
  };
  for (let i = 0; i < n; i++) go(i);
  return J;
}

/** Oberflaeche modellieren -> v (Ruhepose), def (Muskeldefinition je Vertex) */
export function sculptBody(pre, p, v, def) {
  const { d, L, R, reg, N0, n, f } = pre, P = d.body.P, H = d.body.H, q = (k) => p[k] / 100, ch = 1 - q('chibi');
  const fat = q('fat'), mass = q('mass'), waist = q('waist'), hip = q('hip'), glute = q('glute'), belly = q('belly'), bust = f ? q('bust') * ch - (1 - ch) * 1 : 0, trap = q('trap'), bone = q('bones') * 2 * (1 - q('chibi') * .8), ribs = q('ribs'), flank = q('flank'), hipF = q('hipF'), thO = q('thighO'), thI = q('thighI'), knee = q('knee'), calfY = q('calfY'), legX = q('legX'), back = q('back'), calf = q('calf'), ankle = q('ankle'), wrist = q('wrist'), defi = q('defi');
  const A = d.body.A, mk = ['mShoulder', 'mArm', 'mChest', 'mAbs', 'mBack', 'mLeg', 'mFore', 'mCalf', 'mObl'].map((k) => 1 + q(k)), fa = fat > 0 ? fat * 1.15 : fat * .42;
  const kn = d.joint[pre.B.leftLowerLeg][1], an = d.joint[pre.B.leftFoot][1], ulY = d.joint[pre.B.leftUpperLeg][1], hx = d.joint[pre.B.leftHand][0], sx = L.sx;
  const bx = .056 * (f ? 1 : 1.1), by = L.ni - .004;
  for (let i = 0; i < n; i++) {
    const o = i * 3; let x = P[o], y = P[o + 1], z = P[o + 2]; const s = x < 0 ? -1 : 1, u = R.u[i], tr = 1 - R.arm[i], leg = R.leg[i], hd = R.head[i], bd = tr * (1 - hd); let ax = x * s;
    let mr = 0; for (let k = 0; k < NR; k++) mr += reg[i * NR + k] * mk[k];
    const soft = clamp(1 - Math.max(0, fat) * .75), m = mass * mr * soft;
    let nd = fa * R.fat[i] + H[i] * (mass * 1.25 + defi * .28) * mr * soft + R.inf[i] * m * 1.9 + A[i] * bone * soft;
    if (u > 1.95 && u < 2.55 && f) nd *= 1 - .5 * gs(ax - bx, .05) * (N0[o + 2] > 0 ? 1 : 0);
    x += N0[o] * nd; y += N0[o + 1] * nd; z += N0[o + 2] * nd;
    def[i] = clamp(defi * mr * soft * 1.25 + m * .25, 0, 1.4);
    if (bd > .01) {
      const wc = (waist * .24 + (waist < 0 ? 0 : 0)) * gs(u - (f ? 1.38 : 1.42), .62) * bd; x *= 1 + wc; z = z * (1 + wc * .65);
      const hg = hip * .020 * gs(u - .1, .95) * ss(.02, .11, ax) * bd; x += s * hg;
      if (ribs) { const w = ribs * .013 * gs(u - 1.86, .34) * bd; x += s * w * ss(.02, .09, ax); z += w * .7 * ss(-.02, .06, z) * gs(ax - .055, .06); }
      if (flank) { const w = flank * .015 * gs(u - .98, .33) * ss(.03, .10, ax) * bd; x += s * w; z -= w * .35 * ss(.02, -.05, z); }
      if (hipF) x += s * hipF * .011 * (gs(u - .62, .34) - gs(u + .12, .42)) * ss(.03, .10, ax) * bd;
      const lt = back * .024 * gs(u - 2.15, .62) * ss(.05, .12 * sx + .02, ax) * bd; x += s * lt; z -= lt * .25;
      const tp = (trap * .020 + mass * mk[4] * .010) * gs(u - 3.12, .42) * gs(ax - .062 * sx, .055) * bd * (N0[o + 1] > -.3 ? 1 : 0) * ss(.05, -.03, z); y += tp; z -= tp * .35;
      const bl = gs(u - .95, .66) * gs(ax, .115) * ss(-.02, .06, z) * bd; z += bl * (belly > 0 ? belly * .075 : belly * .016); if (belly > 0) { x *= 1 + bl * belly * .10; y -= bl * belly * .006; }
      const gl = gs(ax - .066, .066) * gs(u - .12, .62) * ss(.0, -.05, z) * (1 - R.arm[i]); z -= gl * glute * .030; y += gl * glute * .006;
      if (f && bust) {
        const r = Math.hypot((ax - bx) / 1.05, y - by), wb = Math.pow(ss(.080, .008, r), .9) * ss(.02, .06, z) * bd;
        if (bust > 0) { z += wb * bust * .028; x += s * (ax - bx) * wb * bust * .26; y += (y - by) * wb * bust * .20 - wb * bust * .006; } else { z += wb * bust * .034; y -= wb * bust * -.002; }
      }
    }
    if (leg > .2 && (thO || thI || legX || knee)) {
      const tl = y > kn ? (ulY - y) / (ulY - kn) : 1 + (kn - y) / (kn - an), jx = d.joint[pre.B.leftUpperLeg][0], sd = ss(-.03, .05, ax - jx), w = ss(.2, .7, leg);
      ax = x * s; x += s * w * (thO * .015 * gs(tl - .20, .30) * sd + thI * -.015 * gs(tl - .30, .34) * (1 - sd) * ss(.012, .035, ax) + legX * -.024 * gs(tl - 1, .52));
      if (knee) { const j = d.joint[pre.B.leftLowerLeg], c = 1 + knee * .16 * gs(tl - 1, .14) * w; x = s * j[0] + (x - s * j[0]) * c; z = j[2] + (z - j[2]) * c; }
    }
    if (leg > .3) {
      const t = (kn - y) / (kn - an), j = d.joint[pre.B.leftLowerLeg], cx = s * lerp(j[0], d.joint[pre.B.leftFoot][0], clamp(t)), cz = lerp(j[2], d.joint[pre.B.leftFoot][2], clamp(t)) - .03 * gs(t - .3, .4);
      const c = 1 + calf * .26 * gs(t - .30 + calfY * .10, .34) + calfY * .11 * (gs(t - .16, .17) - gs(t - .50, .19)) + ankle * .22 * gs(t - .93, .22); x = cx + (x - cx) * c; z = cz + (z - cz) * c;
    }
    if (R.arm[i] > .5) { const c = 1 + wrist * .20 * gs((ax - hx) / .09, .8), j = d.joint[pre.B.leftHand]; y = j[1] + (y - j[1]) * c; z = lerp(z, j[2] + (z - j[2]) * c, 1); }
    v[o] = x; v[o + 1] = y; v[o + 2] = z;
  }
}

/** Gesichtshaut: Verformung zwischen Augen, Nase, Mund und Kinn weich verlaufen lassen. Lidraender und Lippen bleiben exakt stehen */
function faceNet(pre) {
  const { d, hw: w } = pre, h = d.head, [s, c] = h.groups[0], E = new Map(), nb = Array.from({ length: w.n }, () => new Set()), pin = new Float32Array(w.n), on = new Uint8Array(w.n);
  for (let t = s; t < s + c; t += 3) for (let k = 0; k < 3; k++) { const a = w.id[h.I[t + k]], b = w.id[h.I[t + (k + 1) % 3]], q = a < b ? a * 65536 + b : b * 65536 + a; E.set(q, (E.get(q) || 0) + 1); nb[a].add(b); nb[b].add(a); on[a] = on[b] = 1; }
  for (const [q, n] of E) if (n === 1) for (const i of [Math.floor(q / 65536), q % 65536]) { const z = h.P[w.rep[i] * 3 + 2], x = Math.abs(h.P[w.rep[i] * 3]); if (z > .05 && x < .07) pin[i] = 1; } // offene Raender im Gesicht: Lider und Lippen
  const li = [], off = [0], lst = [], k = []; for (let i = 0; i < w.n; i++) if (on[i] && !pin[i]) { let q = 1; for (const j of nb[i]) if (pin[j]) q = .55; const o = w.rep[i] * 3, x = Math.abs(h.P[o]); if (x > .070 && h.P[o + 2] < .03) q *= .15; li.push(i); k.push(q * .6); for (const j of nb[i]) lst.push(j); off.push(lst.length); }
  const vs = []; const own = new Uint8Array(w.n); for (const i of li) own[i] = 1; for (let i = 0; i < w.id.length; i++) if (own[w.id[i]] && h.G[i] === 0) vs.push(i);
  const T = [], at = new Int32Array(w.n).fill(-1); li.forEach((i, q) => (at[i] = q)); for (let t = s; t < s + c; t += 3) { const q = [0, 1, 2].map((k) => w.id[h.I[t + k]]), P = q.map((i) => w.rep[i] * 3); if (q.every((i) => at[i] < 0) || Math.min(...P.map((o) => h.P[o + 2])) < -.02) continue; T.push(...q); }
  return { T: Uint16Array.from(T), at, hot: new Uint8Array(w.n), li: Uint16Array.from(li), off: Uint32Array.from(off), lst: Uint16Array.from(lst), k: Float32Array.from(k), vs: Uint16Array.from(vs), A: new Float32Array(w.n * 3), C: new Float32Array(w.n * 3) };
}
function faceRelax(pre, v, rest, iter = 9) {
  const { hw: w } = pre, z = (pre.fz ??= faceNet(pre)), { A, C, li, off, lst } = z; let any = 0; for (let i = 0; i < w.n; i++) { const r = w.rep[i] * 3, o = i * 3; for (let c = 0; c < 3; c++) { const e = v[r + c] - rest[r + c]; A[o + c] = e; any += Math.abs(e); } } if (any < 1e-3) return;
  for (let it = 0; it < iter; it++) { for (let n = 0; n < li.length; n++) { const i = li[n] * 3, s = off[n], e = off[n + 1], m = e - s, q = z.k[n]; let x = 0, y = 0, c = 0; for (let k = s; k < e; k++) { const j = lst[k] * 3; x += A[j]; y += A[j + 1]; c += A[j + 2]; } C[i] = A[i] + (x / m - A[i]) * q; C[i + 1] = A[i + 1] + (y / m - A[i + 1]) * q; C[i + 2] = A[i + 2] + (c / m - A[i + 2]) * q; } for (let n = 0; n < li.length; n++) { const i = li[n] * 3; A[i] = C[i]; A[i + 1] = C[i + 1]; A[i + 2] = C[i + 2]; } }
  // Umgeklappte Dreiecke suchen und nur dort noch einmal glaetten, bis die Haut ueberall nach aussen zeigt
  const { T, at, hot } = z; for (let r = 0; r < 7; r++) { let bad = 0; hot.fill(0); for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2], pa = w.rep[a] * 3, pb = w.rep[b] * 3, pc = w.rep[c] * 3, a3 = a * 3, b3 = b * 3, c3 = c * 3; const ux = rest[pb] - rest[pa], uy = rest[pb + 1] - rest[pa + 1], uz = rest[pb + 2] - rest[pa + 2], vx = rest[pc] - rest[pa], vy = rest[pc + 1] - rest[pa + 1], vz = rest[pc + 2] - rest[pa + 2], Ux = ux + A[b3] - A[a3], Uy = uy + A[b3 + 1] - A[a3 + 1], Uz = uz + A[b3 + 2] - A[a3 + 2], Vx = vx + A[c3] - A[a3], Vy = vy + A[c3 + 1] - A[a3 + 1], Vz = vz + A[c3 + 2] - A[a3 + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, q = ux * vy - uy * vx, X = Uy * Vz - Uz * Vy, Y = Uz * Vx - Ux * Vz, Q = Ux * Vy - Uy * Vx, dt = x * X + y * Y + q * Q; if (dt > 0 && dt * dt > .06 * (x * x + y * y + q * q) * (X * X + Y * Y + Q * Q)) continue; bad++; hot[a] = hot[b] = hot[c] = 1; }
    if (!bad) break; for (let k = 0; k < 2; k++) for (let n = 0; n < li.length; n++) if (hot[li[n]]) for (let e = off[n]; e < off[n + 1]; e++) if (hot[lst[e]] < 1) hot[lst[e]] = 2;
    for (let k = 0; k < 4; k++) for (let n = 0; n < li.length; n++) { if (!hot[li[n]]) continue; const i = li[n] * 3, s = off[n], e = off[n + 1], m = 1 / (e - s); let x = 0, y = 0, c = 0; for (let k = s; k < e; k++) { const j = lst[k] * 3; x += A[j]; y += A[j + 1]; c += A[j + 2]; } A[i] = x * m; A[i + 1] = y * m; A[i + 2] = c * m; } }
  for (const i of z.vs) { const q = w.id[i] * 3, o = i * 3; v[o] = rest[o] + A[q]; v[o + 1] = rest[o + 1] + A[q + 1]; v[o + 2] = rest[o + 2] + A[q + 2]; }
}
/** Was auf der Haut liegt (Lidstrich, Wimpern, Brauen) oder dahinter (Augapfel, Zaehne), macht deren Glaettung mit. bf: Stand vor der Glaettung */
function follow(pre, v, bf) {
  const { d, hn } = pre, h = d.head, P = h.P, G = h.G, { K, F } = (pre.bh ??= (() => {
    const [s, c] = h.groups[0], T = [], K = [], F = []; for (let t = s; t < s + c; t += 3) { const q = [h.I[t], h.I[t + 1], h.I[t + 2]]; if (q.every((i) => P[i * 3 + 2] > .02)) T.push(q); }
    for (let i = 0; i < hn; i++) { const g = G[i], in_ = g === 1 || g === 2 || g === 6 || g === 7; if (!g) continue; const x = P[i * 3], y = P[i * 3 + 1], w = P[i * 3 + 2]; if (w < .0) continue; let b = null, m = 9; for (const [e, f, g] of T) { const X = P[e * 3], Y = P[e * 3 + 1], a1 = P[f * 3] - X, b1 = P[f * 3 + 1] - Y, a2 = P[g * 3] - X, b2 = P[g * 3 + 1] - Y, D = a1 * b2 - a2 * b1; if (Math.abs(D) < 1e-12) continue; const u = ((x - X) * b2 - a2 * (y - Y)) / D, r = (a1 * (y - Y) - (x - X) * b1) / D; if (u < -.02 || r < -.02 || u + r > 1.02) continue; const Z = P[e * 3 + 2] * (1 - u - r) + P[f * 3 + 2] * u + P[g * 3 + 2] * r, q = in_ ? -Z : Math.abs(Z - w); if (in_ && Z < w - .0005 || q >= m) continue; m = q; b = [e, f, g, u, r, Z]; } if (b && (in_ || m < .012)) { K.push(i, b[0], b[1], b[2]); F.push(b[3], b[4], in_ ? Math.min(.0012, Math.max(.0002, b[5] - w)) : 9); } }
    return { K: Uint16Array.from(K), F: Float32Array.from(F) }; })());
  for (let k = 0, f = 0; k < K.length; k += 4, f += 3) {
    const g = G[K[k]], i = K[k] * 3, u = F[f], r = F[f + 1], q = 1 - u - r, a = K[k + 1] * 3, b = K[k + 2] * 3, c = K[k + 3] * 3, gap = F[f + 2];
    if (g > 1 && g < 6) for (let j = 0; j < 3; j++) v[i + j] += (v[a + j] - bf[a + j]) * q + (v[b + j] - bf[b + j]) * u + (v[c + j] - bf[c + j]) * r;
    if (gap < 1) { const m = v[a + 2] * q + v[b + 2] * u + v[c + 2] * r - gap; if (v[i + 2] > m) v[i + 2] = m; }
  }
}
/** Grosse Iris: der Rand schiebt sich unter das Lid, nie darueber */
function under(pre, v) {
  const { d, hn, eye } = pre, h = d.head, P = h.P, z = (pre.ir ??= [1, -1].map((s) => { const near = (i, r) => Math.hypot(P[i * 3] - eye[0] * s, P[i * 3 + 1] - eye[1]) < r && P[i * 3 + 2] > .02, I = [], T = []; for (let i = 0; i < hn; i++) if ((h.G[i] === 6 || h.G[i] === 7) && P[i * 3] * s > 0) I.push(i); const [a, c] = h.groups[0]; for (let t = a; t < a + c; t += 3) if (near(h.I[t], .034) && near(h.I[t + 1], .034) && near(h.I[t + 2], .034)) T.push(h.I[t] * 3, h.I[t + 1] * 3, h.I[t + 2] * 3); return { I, T }; }));
  for (const { I, T } of z) for (const i of I) { const o = i * 3, x = v[o], y = v[o + 1]; for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2], X = v[a] - x, Y = v[a + 1] - y, X1 = v[b] - x, Y1 = v[b + 1] - y, X2 = v[c] - x, Y2 = v[c + 1] - y; if (X < 0 && X1 < 0 && X2 < 0 || X > 0 && X1 > 0 && X2 > 0 || Y < 0 && Y1 < 0 && Y2 < 0 || Y > 0 && Y1 > 0 && Y2 > 0) continue; const e = X1 * Y2 - X2 * Y1, f = X2 * Y - X * Y2, g = X * Y1 - X1 * Y; if (!(e >= 0 && f >= 0 && g >= 0 || e <= 0 && f <= 0 && g <= 0)) continue; const q = e + f + g; if (!q) continue; const m = (v[a + 2] * e + v[b + 2] * f + v[c + 2] * g) / q - .0006; if (v[o + 2] > m) v[o + 2] = m; } }
}
/** Halsansatz: folgt dem Unterkiefer weich, damit an der Naht nichts reisst. seam: Naht des Gesichts in Koerperkoordinaten */
export function neckFollow(pre, bp, hp) {
  const { d, w, off, lst, R } = pre, { RB, RF } = d.head, z = (pre.nk ??= (() => { const lvl = new Int16Array(w.n).fill(99); let cur = []; for (const a of RB) { const i = w.id[a]; if (lvl[i]) { lvl[i] = 0; cur.push(i); } } for (let l = 1; l < 9; l++) { const nx = []; for (const i of cur) for (let k = off[i]; k < off[i + 1]; k++) { const j = lst[k]; if (lvl[j] === 99) { lvl[j] = l; nx.push(j); } } cur = nx; } const li = [], k = []; for (let i = 0; i < w.n; i++) if (lvl[i] > 0 && lvl[i] < 9 && d.body.P[w.rep[i] * 3 + 2] > -.02 + d.joint[pre.B.head][2]) { li.push(i); k.push(1 - ss(4, 9, lvl[i])); } const at = new Int32Array(w.n).fill(-1); li.forEach((i, q) => (at[i] = q)); const vs = []; for (let i = 0; i < w.id.length; i++) if (at[w.id[i]] >= 0) vs.push(i); return { li, k, vs, D: new Float32Array(w.n * 3) }; })()), D = z.D; D.fill(0); let m = 0;
  for (let i = 0; i < RB.length; i++) { const a = RB[i] * 3, b = RF[i] * 3, q = w.id[RB[i]] * 3; for (let c = 0; c < 3; c++) { const e = hp[b + c] - bp[a + c]; D[q + c] = e; m = Math.max(m, Math.abs(e)); } } if (m < .0012) return false; // Grundform: nichts zu tun
  for (let it = 0; it < 26; it++) for (let n = 0; n < z.li.length; n++) { const i = z.li[n], s = off[i], e = off[i + 1], o = i * 3, f = z.k[n] / (e - s); let x = 0, y = 0, c = 0; for (let k = s; k < e; k++) { const j = lst[k] * 3; x += D[j]; y += D[j + 1]; c += D[j + 2]; } D[o] = x * f; D[o + 1] = y * f; D[o + 2] = c * f; }
  for (const i of z.vs) { const q = w.id[i] * 3, o = i * 3; bp[o] += D[q]; bp[o + 1] += D[q + 1]; bp[o + 2] += D[q + 2]; } return true;
}

/** Schaedelkarte: Abstand der Kopfhaut von der Kopfmitte je Richtung. Damit liegt jede Frisur immer auf dem Kopf, nie darin */
const SK = { c: [0, .105, .0], n: 64, m: 40 };
function skull(pre, hv) {
  const { d } = pre, h = d.head, { n, m, c } = SK, M = new Float32Array(n * m), hj = d.joint[pre.B.head];
  const put = (P, I, s, e, ox, oy, oz, ok) => { for (let t = s; t < e; t += 3) { if (ok && !ok(I[t])) continue; const q = [], r = []; let lo = 9, hi = -9, wrap = false; for (let k = 0; k < 3; k++) { const o = I[t + k] * 3, x = P[o] - ox - c[0], y = P[o + 1] - oy - c[1], z = P[o + 2] - oz - c[2], l = Math.hypot(x, y, z) || 1; q.push([(Math.atan2(x, z) / Math.PI / 2 + .5) * n, Math.acos(y / l) / Math.PI * m]); r.push(l); } for (const e of q) { lo = Math.min(lo, e[0]); hi = Math.max(hi, e[0]); } if (hi - lo > n / 2) { wrap = true; for (const e of q) if (e[0] < n / 2) e[0] += n; } const [A, B, C] = q, u1 = B[0] - A[0], v1 = B[1] - A[1], u2 = C[0] - A[0], v2 = C[1] - A[1], D = u1 * v2 - u2 * v1; const i0 = Math.floor(Math.min(A[0], B[0], C[0])), i1 = Math.ceil(Math.max(A[0], B[0], C[0])), j0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), j1 = Math.min(m - 1, Math.ceil(Math.max(A[1], B[1], C[1]))); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let u = 0, w = 0; if (Math.abs(D) > 1e-6) { u = ((i - A[0]) * v2 - u2 * (j - A[1])) / D; w = (u1 * (j - A[1]) - (i - A[0]) * v1) / D; } if (u < -.6 || w < -.6 || u + w > 1.6) continue; u = clamp(u); w = clamp(w, 0, 1 - u); const l = r[0] + (r[1] - r[0]) * u + (r[2] - r[0]) * w, k = j * n + ((i % n) + n) % n; if (l > M[k]) M[k] = l; } } };
  put(hv, h.I, h.groups[0][0], h.groups[0][0] + h.groups[0][1], 0, 0, 0); put(d.body.P, d.body.I, 0, d.body.I.length, ...hj, (i) => pre.R.head[i] > .9 && d.body.P[i * 3 + 1] - hj[1] > .03); return M;
}
/** liefert (x, y, z der Grundfrisur) -> [Kopfhaut vorher, Kopfhaut jetzt] in dieser Richtung */
export const grundSchaedel = (pre) => (pre.sk0 ??= skull(pre, pre.d.head.P));
/** fremd: Schaedel, auf dem die Frisur entworfen wurde, falls es nicht der eigene ist */
export function skullMap(pre, hv, fremd) {
  const { n, m, c } = SK, A = fremd || grundSchaedel(pre), B = skull(pre, hv), get = (M, x, y, z) => { const l = Math.hypot(x, y, z) || 1, a = (Math.atan2(x, z) / Math.PI / 2 + .5) * n, b = clamp(Math.acos(clamp(y / l, -1, 1)) / Math.PI * m, 0, m - 1.001), i = Math.floor(a), j = b | 0, u = a - i, w = b - j, i0 = i % n, i1 = (i + 1) % n, k = j * n; return (M[k + i0] * (1 - u) + M[k + i1] * u) * (1 - w) + (M[k + n + i0] * (1 - u) + M[k + n + i1] * u) * w; };
  return { c, was: (x, y, z) => get(A, x, y, z), now: (x, y, z) => get(B, x, y, z) };
}

/** Gesicht formen: head-relativ. e: Mimikgewichte */
export function sculptHead(pre, p, faceW, e, v) { if (p.base === 'm' && e && e.MTH_Joy > 0 && e.MTH_Fun > 0) e = { ...e, MTH_Fun: e.MTH_Fun * Math.max(0, 1 - e.MTH_Joy * 1.5) }; /* beide zusammen ziehen den Mund der Maenner zum Balken */
  const { d, hn, eye, nose, mouth } = pre, h = d.head, G = h.G, q = (k) => p[k] / 100;
  v.set(h.P); const E = [...eye], rest = (pre.fr ??= new Float32Array(hn * 3));
  h.presets.forEach((s, i) => { const w = faceW[i + 1] || 0; if (w > .001) { for (let k = 0; k < v.length; k++) v[k] += s.d[k] * w; for (let k = 0; k < 3; k++) E[k] += s.eye[k] * w; } });
  for (const k in e) { const w = e[k], x = h.expr[k]; if (x && w > .002) for (let i = 0; i < v.length; i++) v[i] += x[i] * w; }
  const shut = (s) => ss(.75, 1, (e.ALL_Joy || 0) + (e.EYE_Joy || 0) + (e.EYE_Close || 0) + (s > 0 ? e.EYE_Close_L || 0 : e.EYE_Close_R || 0)), back = [shut(1) * .03, shut(-1) * .03]; // geschlossene Lider: Augapfel zurueckziehen
  const fat = q('fat'), jaw = q('jawW') + Math.max(0, fat) * .5 + q('mass') * .18, chin = q('chin') + q('mass') * .1, cheek = q('cheek') + fat * .6, fw = q('faceW'), eS = q('eyeS') + q('chibi') * .5, eW = q('eyeW'), eH = q('eyeH'), eX = q('eyeX'), eY = q('eyeY'), eA = q('eyeA'), ns = q('nose'), nY = q('noseY'), mW = q('mouthW'), mY = q('mouthY'), ear = q('ear'), bY = q('browY'), bA = q('browA'), bT = q('browT'), iS = q('iris'), fore = q('forehead'), jA = q('jawA'), cW = q('chinW'), cZ = q('chinZ'), nW = q('noseW'), nT = q('noseT'), nB = q('noseB'), lp = q('lips'), eaS = q('earS'), eaA = q('earA'), bX = q('browX'), bL = q('browL'), eZ = q('eyeZ'), wi = (p.wing || 0) / 100, la = q('lash'), lw = q('lineW'), fL = q('faceL');
  rest.set(v);
  const sx = (1 + eS * .20) * (1 + eW * .16), sy = (1 + eS * .20) * (1 + eH * .24), sn = Math.sin(eA * .30), cs = Math.cos(eA * .30);
  for (let i = 0; i < hn; i++) {
    const o = i * 3, g = G[i]; let x = v[o], y = v[o + 1], z = v[o + 2]; const s = x < 0 ? -1 : 1; let ax = x * s;
    const fr = ss(-.01, .04, z);
    if (g === 6 || g === 7) { const k = 1 + iS * .22; ax = E[0] + (ax - E[0]) * k; y = E[1] + (y - E[1]) * k; }
    if (la && g === 4) { const r = Math.hypot(ax - E[0], y - E[1]), k = 1 + la * (la > 0 ? .34 : .24) * ss(.012, .034, r); ax = E[0] + .004 + (ax - E[0] - .004) * k; y = E[1] - .004 + (y - E[1] + .004) * k; }
    if (lw && g === 3 && y > E[1]) { const k = 1 + lw * .11 * ss(.004, .016, y - E[1]); y = E[1] + (y - E[1]) * k; ax = E[0] + (ax - E[0]) * (1 + lw * .03); }
    if (wi && (g === 3 || g === 4)) { /* Lidstrich-Schwung: der Aussenwinkel zieht nach aussen oben */ const t = ss(.010, .030, ax - E[0]) * ss(-.014, .0, y - E[1]); ax += t * wi * .0058; y += t * t * wi * .0064; }
    // Augenpartie (starr innen, weich auslaufend)
    if (z > .0) {
      const r = Math.hypot((ax - E[0]) / 1.15, (y - E[1]) / .85), w = g === 5 ? 0 : (1 - ss(.026, .052, r)) * fr;
      if (w > 0) { const dx = (ax - E[0]) * sx, dy = (y - E[1]) * sy; const mi = g === 0 ? ss(0, .016, ax) : 1; ax = lerp(ax, E[0] + dx * cs - dy * sn + eX * .0065, w * mi); y = lerp(y, E[1] + dx * sn + dy * cs + eY * .010, w); z += w * eZ * -.0042; }
      else if (g === 5) z += (1 - ss(.026, .052, r)) * fr * eZ * -.0042; // die Braue bleibt auf der Haut
    }
    if (g === 5) { const cx = E[0] + .002, cy = E[1] + .032, a = -bA * .38 + ((e.X_Weh || 0) - (e.X_Zorn || 0)) * (d.id === 'm' ? .50 : .40), hoch = (e.X_Hoch || 0) * .0062 + ((e.X_Weh || 0) * .0022 - (e.X_Zorn || 0) * .0030), bog = e.X_Bogen || 0, dx = (ax - cx) * (1 + bL * .26) + bX * .0055, dy = (y - cy) * (1 + bT * .75); ax = cx + dx * Math.cos(a) + dy * Math.sin(a) + eX * .004; y = cy - dx * Math.sin(a) + dy * Math.cos(a) + hoch + bog * .0040 * (1 - Math.min(2, (dx / .017) ** 2)) + bY * .011 + eY * .006 + Math.max(0, eS + eH) * .003; }
    // Nase, Mund
    { const w = gs(ax, .013) * gs(y - nose[1], .015) * ss(.05, .075, z); z += w * (ns > 0 ? ns * .010 : ns * .005); y += w * nY * .008; ax *= 1 + w * ns * .3; }
    if (fore && g !== 2 && g < 6) z += gs(y - .125, .040) * ss(.02, .07, z) * gs(ax, .07) * fore * .0062;
    if (nB && g > 2 && g < 6 && z > .05) z += gs(ax, .0065) * ss(nose[1] - .002, nose[1] + .010, y) * ss(E[1] + .030, E[1] + .002, y) * nB * .0085;
    if (g === 0 && z > .05) { if (nW) ax += gs(ax - .0075, .0075) * gs(y - nose[1] + .004, .009) * nW * .0052; if (nT) y += gs(ax, .009) * gs(y - nose[1], .009) * ss(.088, .100, z) * nT * .0078; if (nB) z += gs(ax, .0065) * ss(nose[1] - .002, nose[1] + .010, y) * ss(E[1] + .030, E[1] + .002, y) * nB * .0085; }
    if (lp && (g === 0 || g === 1) && z > .05) { const dy = y - mouth[1], w = gs(ax, .0135) * (gs(dy - .0045, .0036) * .75 + gs(dy + .0052, .0042)) * (lp > 0 ? 1 : .5); z += w * lp * .0058; }
    { const r = Math.hypot(ax / 1.5, y - mouth[1]), w = (1 - ss(.012, .026, r)) * ss(.03, .05, z); ax *= 1 + w * mW * .38; y += w * mY * .0075; }
    if (g === 0 || g === 1) {
      const lo = ss(.052, .004, y), nk = ss(-.034, -.012, y);
      ax *= 1 + jaw * .15 * lo * nk * ss(-.02, .03, z);
      const cw = ss(.035, -.012, y) * ss(.02, .055, z), cu = ss(.030, -.014, y) * ss(.004, .046, z); y -= chin * .012 * Math.max(cw, cu * .8); z += chin * .003 * cw;
      if (cW) ax += s * 0 + gs(ax - .020, .016) * ss(.010, -.012, y) * ss(.03, .07, z) * cW * .0060; if (cZ) z += gs(ax, .026) * ss(.012, -.012, y) * ss(.03, .07, z) * cZ * .0062; if (jA) { const w = gs(ax - .062, .026) * gs(y - .010, .022) * ss(-.03, .0, z) * ss(.07, .03, z); ax += w * jA * .0068; y -= w * Math.max(0, jA) * .0040; }
      const cc = gs(ax - .050, .026) * gs(y - .034, .026) * fr * ss(.98, 1.75, Math.hypot((h.P[o] * s - eye[0]) / .019, (h.P[o + 1] - eye[1]) / .0145)); ax += cc * cheek * .0085; z += cc * cheek * .0045;
if (ear && ax > .064 && z < .025) { const r = Math.hypot(ax - .101, y - .070, (z + .022) * .9), w = Math.exp(-Math.pow(r / .021, 1.7)) * ss(.064, .074, ax) * ear; ax += w * .046; y += w * .034; z -= w * .030; } // Spitze wie ein Kegel herausziehen
    }
    if ((eaS || eaA) && (g === 0) && ax > .066 && z < .03 && z > -.045) { const w = ss(.066, .082, ax) * gs(y - .060, .045); if (eaS) { ax += (ax - .070) * w * eaS * .42; y += (y - .058) * w * eaS * .42; z += (z + .004) * w * eaS * .30; } if (eaA) ax += w * eaA * .010 * ss(.02, -.03, z); }
    if (fL) { const k = E[1] + .012; if (y < k) { const w = Math.max(ss(.030, .062, z), ss(-.045, -.010, y), .75 * ss(.004, .040, z)); y = k + (y - k) * (1 + fL * .15 * w); } }
    ax *= 1 + fw * .09;
    v[o] = ax * s; v[o + 1] = y; v[o + 2] = z;
  }
  const bf = (pre.bf ??= new Float32Array(hn * 3)); bf.set(v); faceRelax(pre, v, rest); follow(pre, v, bf); if (iS > 0 || eH < 0) under(pre, v);
  if (back[0] || back[1]) for (let i = 0; i < hn; i++) if (G[i] === 2 || G[i] > 5) v[i * 3 + 2] -= back[v[i * 3] > 0 ? 0 : 1]; // erst ganz am Schluss: sonst nimmt die Hautglaettung die Lider mit nach innen
  return [(E[0] - eye[0]) + eX * .0065, (E[1] - eye[1]) + eY * .010, E[2] - eye[2]];
}

/** Skalierung je Knochen anwenden (Linear Blend in der Ruhepose) */
export function applyBones(v, J, W, S, J0, J1, out, off = null) {
  const n = J.length / 4;
  for (let i = 0; i < n; i++) {
    const o = i * 3; let x = 0, y = 0, z = 0; const px = v[o] + (off ? off[0] : 0), py = v[o + 1] + (off ? off[1] : 0), pz = v[o + 2] + (off ? off[2] : 0);
    for (let k = 0; k < 4; k++) {
      const w = W[i * 4 + k]; if (!w) continue; const j = J[i * 4 + k], q = j * 3, a = J0[j], f = w / 255;
      x += f * (J1[q] + S[q] * (px - a[0])); y += f * (J1[q + 1] + S[q + 1] * (py - a[1])); z += f * (J1[q + 2] + S[q + 2] * (pz - a[2]));
    }
    out[o] = x; out[o + 1] = y; out[o + 2] = z;
  }
}

/** Nachbarschaft einer Auswahl li dicht gepackt. r: Stelle in der Haut je gepackter Ecke (x3), ps/q: Nachbarn (x3), vl: gepackte Stelle je Ecke aus vs (x3), A/B: Arbeitsfelder */
function pack(pre, li, vs) {
  const { w, off, lst } = pre, m = li.length, at = new Map(), all = Array.from(li); li.forEach((i, n) => at.set(i, n)); const ps = [0], q = [];
  for (const i of li) { for (let k = off[i]; k < off[i + 1]; k++) { const j = lst[k]; let n = at.get(j); if (n === undefined) { at.set(j, (n = all.length)); all.push(j); } q.push(n * 3); } ps.push(q.length); }
  const N = all.length; return { m, N, r: Uint32Array.from(all, (i) => w.rep[i] * 3), ps: Uint32Array.from(ps), q: Uint32Array.from(q), vl: Uint32Array.from(vs, (i) => at.get(w.id[i]) * 3), A: new Float32Array(N * 3), B: new Float32Array(N * 3) };
}

/** Uebergaenge entspannen: geglaettet wird nur die Verformung, nicht die Haut. Schluesselbein und Muskeln bleiben scharf, Knicke verschwinden */
function relax(pre, out, iter = 16) {
  const { w, off, lst, R, L, d } = pre, P = d.body.P, z = (pre.rz ??= (() => { const li = [], k = []; for (let i = 0; i < w.n; i++) { const r = w.rep[i], u = R.u[r], x = Math.abs(P[r * 3]) / L.sx, a = ss(2.45, 2.8, u) * (1 - ss(3.42, 3.75, u)) * (1 - R.head[r]) * (1 - ss(.165, .20, x)), h = ss(-.75, -.35, u) * (1 - ss(.75, 1.15, u)) * (1 - R.arm[r]) * .8, q = Math.max(a, h); if (q > .01) { li.push(i); k.push(q * .72); } } const vs = [], on = new Uint8Array(w.n); li.forEach((i) => (on[i] = 1)); for (let i = 0; i < w.id.length; i++) if (on[w.id[i]]) vs.push(i); return { li: Uint32Array.from(li), k: Float32Array.from(k), vs: Uint32Array.from(vs) }; })());
  // dicht gepackt: erst die geglaetteten Stellen, dann ihre Nachbarn. So liegt alles, was zusammen gebraucht wird, beieinander
  const g = z.g ??= pack(pre, z.li, z.vs), { m, N, r: G, ps, q: Q, vl } = g, D = g.D ??= new Float32Array(N * 3); let { A, B: C } = g;
  for (let n = 0; n < N; n++) { const r = G[n], o = n * 3; A[o] = out[r] - P[r]; A[o + 1] = out[r + 1] - P[r + 1]; A[o + 2] = out[r + 2] - P[r + 2]; } D.set(A); C.set(A);
  for (let it = 0; it < iter; it++) { for (let n = 0, o = 0, k = 0; n < m; n++, o += 3) { const e = ps[n + 1], c = e - k, q = z.k[n]; let x = 0, y = 0, v = 0; for (; k < e; k++) { const j = Q[k]; x += A[j]; y += A[j + 1]; v += A[j + 2]; } C[o] = A[o] + (x / c - A[o]) * q; C[o + 1] = A[o + 1] + (y / c - A[o + 1]) * q; C[o + 2] = A[o + 2] + (v / c - A[o + 2]) * q; } const t = A; A = C; C = t; }
  for (let n = 0; n < vl.length; n++) { const q = vl[n], o = z.vs[n] * 3; out[o] += A[q] - D[q]; out[o + 1] += A[q + 1] - D[q + 1]; out[o + 2] += A[q + 2] - D[q + 2]; }
}

/** Knochen setzen und Haut mitnehmen. Kraeftige Beine ruecken auseinander und liegen aneinander, statt sich zu durchdringen */
export function settle(pre, p, v, sc, eyeShift, out) {
  const { d, L, R, n } = pre, b = d.body, h = p.shoulderH, sh = { leftShoulder: [0, h * .00022, 0], rightShoulder: [0, h * .00022, 0], leftUpperArm: [0, h * .00012, 0], rightUpperArm: [0, h * .00012, 0] };
  const go = () => { const J = joints(pre, sc, eyeShift, sh); applyBones(v, b.J, b.W, sc, d.joint, J, out); return J; }; let J = go(), m = 9;
  const li = (pre.inner ??= (() => { const o = []; for (let i = 0; i < n; i++) if (R.leg[i] > .55 && b.P[i * 3 + 1] < L.cr - .02 && Math.abs(b.P[i * 3]) < d.joint[pre.B.leftUpperLeg][0]) o.push(i); return Uint32Array.from(o); })());
  for (const i of li) { const x = Math.abs(out[i * 3]) * (out[i * 3] * b.P[i * 3] < 0 ? -1 : 1) - (R.foot[i] > .5 && p.shoes ? .0125 * sc[pre.B.leftFoot * 3] : 0); if (x < m) m = x; }
  const need = .003 - m; if (need > 0) { const e = need - .004 * ss(0, .012, need); sh.leftUpperLeg = [e, 0, 0]; sh.rightUpperLeg = [-e, 0, 0]; J = go(); }
  relax(pre, out);
  for (const i of li) { const s = b.P[i * 3] < 0 ? -1 : 1, x = out[i * 3] * s; if (x > .02) continue; const w = .0022, y = .0008 + w * Math.log(1 + Math.exp((x - .0008) / w)); out[i * 3] = s * lerp(x, y, ss(L.cr - .03, L.cr - .06, b.P[i * 3 + 1])); }
  return J;
}

/** Stoff ueberspannt Vertiefungen: geglaettete Huelle ueber der Haut.
 *  act: 0 = fest, 0..1 = darf nur nach aussen, >1 = wird frei geglaettet (Schritt, Zehen). Ergebnis: Versatz je Vertex */
export function drapeSet(pre, act) { const { w } = pre, li = [], fr = []; for (let i = 0; i < w.n; i++) { const a = act[w.rep[i]]; if (a > 0) { li.push(i); fr.push(a > 1 ? 1 : 0); } } const on = new Uint8Array(w.n); li.forEach((i) => (on[i] = 1)); const vs = []; for (let i = 0; i < w.id.length; i++) if (on[w.id[i]]) vs.push(i); return { li: Uint32Array.from(li), fr: Uint8Array.from(fr), vs: Uint32Array.from(vs) }; }
export function drape(pre, v, N, set, iter, out, extra = 0) {
  const { li, fr, vs } = set, g = set.g ??= pack(pre, li, vs), { m, N: all, r: R, ps, q: Q, vl } = g, V = g.V ??= new Float32Array(m * 3), W = g.W ??= new Float32Array(m * 3); let { A, B: C } = g;
  for (let n = 0; n < all; n++) { const r = R[n], o = n * 3; A[o] = v[r]; A[o + 1] = v[r + 1]; A[o + 2] = v[r + 2]; if (n < m) { V[o] = v[r]; V[o + 1] = v[r + 1]; V[o + 2] = v[r + 2]; W[o] = N[r]; W[o + 1] = N[r + 1]; W[o + 2] = N[r + 2]; } } C.set(A);
  for (let it = 0; it < iter + extra; it++) { // extra: weitere Runden nur fuer frei geglaettete Stellen
    if (it === iter) for (let o = 0; o < m * 3; o++) C[o] = A[o];
    for (let n = 0, o = 0; n < m; n++, o += 3) {
      if (it >= iter && !fr[n]) continue; const s = ps[n], e = ps[n + 1], c = e - s; let x = 0, y = 0, z = 0; for (let k = s; k < e; k++) { const q = Q[k]; x += A[q]; y += A[q + 1]; z += A[q + 2]; } x /= c; y /= c; z /= c;
      if (!fr[n]) { const a = W[o], b = W[o + 1], h = W[o + 2], d = (x - V[o]) * a + (y - V[o + 1]) * b + (z - V[o + 2]) * h; if (d < 0) { x -= d * a; y -= d * b; z -= d * h; } } C[o] = x; C[o + 1] = y; C[o + 2] = z;
    } const t = A; A = C; C = t;
  }
  for (let n = 0; n < vs.length; n++) { const q = vl[n], o = vs[n] * 3; out[o] = A[q] - v[o]; out[o + 1] = A[q + 1] - v[o + 1]; out[o + 2] = A[q + 2] - v[o + 2]; }
}

/** Umfang wie mit dem Massband: konvexe Huelle eines waagerechten Schnitts */
const cuts = new WeakMap();
export function girth(v, I0, use, y) {
  const pts = []; let I = cuts.get(use); if (!I) { const l = []; for (let t = 0; t < I0.length; t += 3) if (use[I0[t]] && use[I0[t + 1]] && use[I0[t + 2]]) l.push(I0[t], I0[t + 1], I0[t + 2]); cuts.set(use, (I = Uint32Array.from(l))); }
  for (let t = 0; t < I.length; t += 3) {
    for (let k = 0; k < 3; k++) { const a = I[t + k] * 3, b = I[t + (k + 1) % 3] * 3, ya = v[a + 1] - y, yb = v[b + 1] - y; if (ya * yb < 0) { const f = ya / (ya - yb); pts.push([v[a] + (v[b] - v[a]) * f, v[a + 2] + (v[b + 2] - v[a + 2]) * f]); } }
  }
  if (pts.length < 3) return 0;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (ps) => { const h = []; for (const p of ps) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half(pts.reverse())]; let l = 0;
  for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; l += Math.hypot(a[0] - b[0], a[1] - b[1]); }
  return l;
}
export { clamp, ss, gs, lerp, uOf };
