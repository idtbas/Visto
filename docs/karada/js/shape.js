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
  const acc = (w.acc ??= new Float32Array(w.n * 3)); acc.fill(0);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const j = w.id[I[t + k]] * 3; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; }
  }
  for (let i = 0; i < w.id.length; i++) {
    const j = w.id[i] * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1;
    out[i * 3] = acc[j] / l; out[i * 3 + 1] = acc[j + 1] / l; out[i * 3 + 2] = acc[j + 2] / l;
  }
  return out;
}

export const NR = 9;
/** Vorbereitung einmal je Grundfigur: Gewichte und Regionen je Vertex */
export function prepare(d) {
  const L = LM[d.id], B = Object.fromEntries(d.bones.map((b, i) => [b, i])), b = d.body, n = b.P.length / 3, f = d.id === 'f';
  const jn = (k) => d.joint[B[k]];
  const isArm = d.bones.map((x) => /UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little/.test(x)), isHand = d.bones.map((x) => /Hand|Thumb|Index|Middle|Ring|Little/.test(x));
  const isLeg = d.bones.map((x) => /UpperLeg|LowerLeg|Foot|Toes/.test(x)), isFoot = d.bones.map((x) => /Foot|Toes/.test(x)), isHead = d.bones.map((x) => /head|Eye/.test(x));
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
    ft *= 1 - ss(2.9, 3.4, u) * .55 * clamp(1 - a); ft *= 1 - hd; R.fat[i] = ft;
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

/** Gesicht formen: head-relativ. e: Mimikgewichte */
export function sculptHead(pre, p, faceW, e, v) {
  const { d, hn, eye, nose, mouth } = pre, h = d.head, G = h.G, q = (k) => p[k] / 100;
  v.set(h.P); const E = [...eye];
  h.presets.forEach((s, i) => { const w = faceW[i + 1] || 0; if (w > .001) { for (let k = 0; k < v.length; k++) v[k] += s.d[k] * w; for (let k = 0; k < 3; k++) E[k] += s.eye[k] * w; } });
  for (const k in e) { const w = e[k], x = h.expr[k]; if (x && w > .002) for (let i = 0; i < v.length; i++) v[i] += x[i] * w; }
  const shut = (s) => ss(.75, 1, (e.ALL_Joy || 0) + (e.EYE_Joy || 0) + (e.EYE_Close || 0) + (s > 0 ? e.EYE_Close_L || 0 : e.EYE_Close_R || 0)), back = [shut(1) * .03, shut(-1) * .03]; // geschlossene Lider: Augapfel zurueckziehen
  const fat = q('fat'), jaw = q('jawW') + Math.max(0, fat) * .5 + q('mass') * .18, chin = q('chin') + q('mass') * .1, cheek = q('cheek') + fat * .6, fw = q('faceW'), eS = q('eyeS') + q('chibi') * .5, eW = q('eyeW'), eH = q('eyeH'), eX = q('eyeX'), eY = q('eyeY'), eA = q('eyeA'), ns = q('nose'), nY = q('noseY'), mW = q('mouthW'), mY = q('mouthY'), ear = q('ear'), bY = q('browY'), bA = q('browA'), bT = q('browT'), iS = q('iris'), fore = q('forehead'), jA = q('jawA'), cW = q('chinW'), cZ = q('chinZ'), nW = q('noseW'), nT = q('noseT'), nB = q('noseB'), lp = q('lips'), eaS = q('earS'), eaA = q('earA'), bX = q('browX'), bL = q('browL'), eZ = q('eyeZ'), la = q('lash'), lw = q('lineW'), fL = q('faceL');
  const sx = (1 + eS * .20) * (1 + eW * .16), sy = (1 + eS * .20) * (1 + eH * .24), sn = Math.sin(eA * .30), cs = Math.cos(eA * .30);
  for (let i = 0; i < hn; i++) {
    const o = i * 3, g = G[i]; let x = v[o], y = v[o + 1], z = v[o + 2]; const s = x < 0 ? -1 : 1; let ax = x * s;
    const fr = ss(-.01, .04, z);
    if (g === 6 || g === 7) { const k = 1 + iS * .22; ax = E[0] + (ax - E[0]) * k; y = E[1] + (y - E[1]) * k; }
    if (la && g === 4) { const r = Math.hypot(ax - E[0], y - E[1]), k = 1 + la * (la > 0 ? .34 : .24) * ss(.012, .034, r); ax = E[0] + .004 + (ax - E[0] - .004) * k; y = E[1] - .004 + (y - E[1] + .004) * k; }
    if (lw && g === 3 && y > E[1]) { const k = 1 + lw * .11 * ss(.004, .016, y - E[1]); y = E[1] + (y - E[1]) * k; ax = E[0] + (ax - E[0]) * (1 + lw * .03); }
    // Augenpartie (starr innen, weich auslaufend)
    if (z > .0) {
      const r = Math.hypot((ax - E[0]) / 1.15, (y - E[1]) / .85), w = g === 5 ? 0 : (1 - ss(.026, .052, r)) * fr;
      if (w > 0) { const dx = (ax - E[0]) * sx, dy = (y - E[1]) * sy; ax = lerp(ax, E[0] + dx * cs - dy * sn + eX * .0065, w); y = lerp(y, E[1] + dx * sn + dy * cs + eY * .010, w); z += w * eZ * -.0042; }
    }
    if (g === 5) { const cx = E[0] + .002, cy = E[1] + .032, a = -bA * .38, dx = (ax - cx) * (1 + bL * .26) + bX * .0055, dy = (y - cy) * (1 + bT * .75); ax = cx + dx * Math.cos(a) + dy * Math.sin(a) + eX * .004; y = cy - dx * Math.sin(a) + dy * Math.cos(a) + bY * .011 + eY * .006 + Math.max(0, eS + eH) * .003; }
    // Nase, Mund
    { const w = gs(ax, .013) * gs(y - nose[1], .015) * ss(.05, .075, z); z += w * (ns > 0 ? ns * .010 : ns * .005); y += w * nY * .008; ax *= 1 + w * ns * .3; }
    if (g === 0 && z > .05) { if (nW) ax += gs(ax - .0075, .0075) * gs(y - nose[1] + .004, .009) * nW * .0052; if (nT) y += gs(ax, .009) * gs(y - nose[1], .009) * ss(.088, .100, z) * nT * .0078; if (nB) z += gs(ax, .0065) * ss(nose[1] - .002, nose[1] + .010, y) * ss(E[1] + .030, E[1] + .002, y) * nB * .0085; }
    if (lp && (g === 0 || g === 1) && z > .05) { const dy = y - mouth[1], w = gs(ax, .0135) * (gs(dy - .0045, .0036) * .75 + gs(dy + .0052, .0042)) * (lp > 0 ? 1 : .5); z += w * lp * .0058; }
    { const r = Math.hypot(ax / 1.5, y - mouth[1]), w = (1 - ss(.012, .026, r)) * ss(.03, .05, z); ax *= 1 + w * mW * .38; y += w * mY * .0075; }
    if (g === 0 || g === 1) {
      const lo = ss(.052, .004, y), nk = ss(-.034, -.012, y);
      ax *= 1 + jaw * .15 * lo * nk * ss(-.02, .03, z);
      const cw = ss(.035, -.012, y) * ss(.02, .055, z); y -= chin * .012 * cw; z += chin * .003 * cw;
      if (cW) ax += s * 0 + gs(ax - .020, .016) * ss(.010, -.012, y) * ss(.03, .07, z) * cW * .0060; if (cZ) z += gs(ax, .026) * ss(.012, -.012, y) * ss(.03, .07, z) * cZ * .0062; if (jA) { const w = gs(ax - .062, .026) * gs(y - .010, .022) * ss(-.03, .0, z) * ss(.07, .03, z); ax += w * jA * .0068; y -= w * Math.max(0, jA) * .0040; } if (fore) z += gs(y - .125, .040) * ss(.02, .07, z) * gs(ax, .07) * fore * .0062;
      const cc = gs(ax - .050, .026) * gs(y - .034, .026) * fr; ax += cc * cheek * .0085; z += cc * cheek * .0045;
if (ear && ax > .064 && z < .025) { const r = Math.hypot(ax - .101, y - .070, (z + .022) * .9), w = Math.exp(-Math.pow(r / .021, 1.7)) * ss(.064, .074, ax) * ear; ax += w * .046; y += w * .034; z -= w * .030; } // Spitze wie ein Kegel herausziehen
    }
    if ((eaS || eaA) && (g === 0) && ax > .066 && z < .03 && z > -.045) { const w = ss(.066, .082, ax) * gs(y - .060, .045); if (eaS) { ax += (ax - .070) * w * eaS * .42; y += (y - .058) * w * eaS * .42; z += (z + .004) * w * eaS * .30; } if (eaA) ax += w * eaA * .010 * ss(.02, -.03, z); }
    if (fL) { const k = E[1] + .012; if (y < k) { const w = Math.max(ss(.035, .062, z), ss(-.034, -.010, y)); y = k + (y - k) * (1 + fL * .15 * w); } }
    ax *= 1 + fw * .09;
    if (g === 2 || g === 6 || g === 7) z -= back[s > 0 ? 0 : 1];
    v[o] = ax * s; v[o + 1] = y; v[o + 2] = z;
  }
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

/** Stoff ueberspannt Vertiefungen: geglaettete Huelle ueber der Haut.
 *  act: 0 = fest, 0..1 = darf nur nach aussen, >1 = wird frei geglaettet (Schritt, Zehen). Ergebnis: Versatz je Vertex */
export function drapeSet(pre, act) { const { w } = pre, li = [], fr = []; for (let i = 0; i < w.n; i++) { const a = act[w.rep[i]]; if (a > 0) { li.push(i); fr.push(a > 1 ? 1 : 0); } } const on = new Uint8Array(w.n); li.forEach((i) => (on[i] = 1)); const vs = []; for (let i = 0; i < w.id.length; i++) if (on[w.id[i]]) vs.push(i); return { li: Uint32Array.from(li), fr: Uint8Array.from(fr), vs: Uint32Array.from(vs) }; }
export function drape(pre, v, N, set, iter, out, extra = 0) {
  const { w, off, lst } = pre, { li, fr, vs } = set; let A = (pre.dA ??= new Float32Array(w.n * 3)), C = (pre.dB ??= new Float32Array(w.n * 3)); for (let i = 0; i < w.n; i++) { const r = w.rep[i] * 3, o = i * 3; C[o] = A[o] = v[r]; C[o + 1] = A[o + 1] = v[r + 1]; C[o + 2] = A[o + 2] = v[r + 2]; }
  for (let it = 0; it < iter + extra; it++) { // extra: weitere Runden nur fuer frei geglaettete Stellen
    for (let n = 0; n < li.length; n++) {
      if (it >= iter && !fr[n]) continue; const i = li[n], s = off[i], e = off[i + 1]; let x = 0, y = 0, z = 0; for (let k = s; k < e; k++) { const q = lst[k] * 3; x += A[q]; y += A[q + 1]; z += A[q + 2]; } const m = e - s, o = i * 3; x /= m; y /= m; z /= m;
      if (!fr[n]) { const r = w.rep[i] * 3, d = (x - v[r]) * N[r] + (y - v[r + 1]) * N[r + 1] + (z - v[r + 2]) * N[r + 2]; if (d < 0) { x -= d * N[r]; y -= d * N[r + 1]; z -= d * N[r + 2]; } } C[o] = x; C[o + 1] = y; C[o + 2] = z;
    } const t = A; A = C; C = t; for (let n = 0; n < li.length; n++) { const o = li[n] * 3; C[o] = A[o]; C[o + 1] = A[o + 1]; C[o + 2] = A[o + 2]; }
  }
  for (let n = 0; n < vs.length; n++) { const i = vs[n], q = w.id[i] * 3, o = i * 3; out[o] = A[q] - v[o]; out[o + 1] = A[q + 1] - v[o + 1]; out[o + 2] = A[q + 2] - v[o + 2]; }
}

/** Umfang wie mit dem Massband: konvexe Huelle eines waagerechten Schnitts */
export function girth(v, I, use, y) {
  const pts = [];
  for (let t = 0; t < I.length; t += 3) {
    if (!use[I[t]] || !use[I[t + 1]] || !use[I[t + 2]]) continue;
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
