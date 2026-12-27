// Konstruierte Kleidungsteile mit sauberem Netz: Sneaker, Guertel, Schalring. Sie nehmen am verformten Koerper Mass.
import * as THREE from './three.module.min.js';
import { ss, clamp, lerp, weld, normals } from './shape.js';
const TAU = Math.PI * 2, sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** Netz aus Ringen: rows x cols, in cols-Richtung geschlossen */
export class Loft {
  constructor(rows, cols, extra = {}) {
    const n = (this.n = rows * (cols + 1)); Object.assign(this, { rows, cols, fresh: extra.fresh }); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.J = new Uint8Array(n * 4); this.W = new Float32Array(n * 4); this.Z = new Float32Array(n * 4); this.R = new Float32Array(n * 3); const uv = new Float32Array(n * 2), ix = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const o = j * (cols + 1) + i; uv[o * 2] = i / cols; uv[o * 2 + 1] = j / (rows - 1); if (j < rows - 1 && i < cols) { const a = o, b = o + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    this.I = new Uint16Array(extra.flip ? ix.map((_, k) => ix[k - (k % 3) + [0, 2, 1][k % 3]]) : ix); const g = (this.geo = new THREE.BufferGeometry()), at = (a, s) => new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at(this.P, 3)); g.setAttribute('normal', at(this.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', at(this.J, 4)); g.setAttribute('skinWeight', at(this.W, 4)); g.setAttribute('zone', at(this.Z, 4)); g.setAttribute('rest', at(this.R, 3)); g.setIndex(new THREE.BufferAttribute(this.I, 1));
  }
  put(j, i, x, y, z, w) { const o = j * (this.cols + 1) + i; this.P[o * 3] = x; this.P[o * 3 + 1] = y; this.P[o * 3 + 2] = z; let s = 0; const q = w.length > 4 ? [...w].sort((a, b) => b[1] - a[1]).slice(0, 4) : w; for (const e of q) s += e[1]; for (let k = 0; k < 4; k++) { this.J[o * 4 + k] = q[k] ? q[k][0] : 0; this.W[o * 4 + k] = q[k] ? q[k][1] / s : 0; } return o; }
  done() { if (!this.w || this.fresh) this.w = weld(this.P); normals(this.P, this.I, this.w, this.N); for (const a of ['position', 'normal', 'skinIndex', 'skinWeight', 'zone', 'rest']) this.geo.attributes[a].needsUpdate = true; }
}

/** Fuss vermessen: Laenge, Breite und Ristprofil (linker Fuss, Ruhepose nach der Verformung) */
export const STIEFEL = { 2: { zone: 1.66, h: .15 }, 3: { zone: 1.24, h: .33 } };
export function footSize(f, ab = 1.75) {
  const { bp, pre, zone, J } = f, B = pre.B, an = B.leftFoot * 3, ax = J[an], ay = J[an + 1], az = J[an + 2], v = []; let lo = 9, z0 = 9, z1 = -9;
  for (let i = 0; i < pre.n; i++) if (bp[i * 3] > 0 && pre.R.leg[i] > .5 && zone[i * 4 + 2] > ab) { const o = i * 3; v.push(o); lo = Math.min(lo, bp[o + 1]); if (zone[i * 4 + 2] > 2.02) { z0 = Math.min(z0, bp[o + 2]); z1 = Math.max(z1, bp[o + 2]); } }
  const N = 14, L = z1 - z0, sl = Array.from({ length: N + 1 }, () => [9, -9, -9]); for (const o of v) { if (bp[o + 1] > ay + .01) continue; const t = Math.round(clamp((bp[o + 2] - z0) / L) * N); for (const q of [t - 1, t, t + 1]) if (sl[q]) { sl[q][0] = Math.min(sl[q][0], bp[o]); sl[q][1] = Math.max(sl[q][1], bp[o]); sl[q][2] = Math.max(sl[q][2], bp[o + 1]); } }
  const at = (z, k) => { const t = clamp((z - z0) / L) * N, a = Math.min(N - 1, Math.floor(t)), q = t - a; return sl[a][k] * (1 - q) + sl[a + 1][k] * q; };
  // Fesselumfang oberhalb des Knoechels
  const leg = (y) => { let a = 9, b = -9, c = 9, d = -9; for (const o of v) if (Math.abs(bp[o + 1] - y) < .016) { a = Math.min(a, bp[o]); b = Math.max(b, bp[o]); c = Math.min(c, bp[o + 2]); d = Math.max(d, bp[o + 2]); } return a > b ? { x: ax, z: az, rx: .035, rz: .04 } : { x: (a + b) / 2, z: (c + d) / 2, rx: (b - a) / 2, rz: (d - c) / 2 }; };
  return { ax, ay, az, lo, z0, z1, L, at, leg };
}

export const SOLE = .028;
/** Sneaker: Schaft, Ferse, Rist, Spitze als durchgehende Folge von Ringen */
export function shoe(l, f, side, st = null) {
  const m = f.foot, B = f.pre.B, k = f.sc[B.leftFoot * 3], sg = side, C = l.cols, sole = m.lo - SOLE * k, B0 = side > 0 ? 'left' : 'right', bL = B[B0 + 'LowerLeg'], bF = B[B0 + 'Foot'], bT = B[B0 + 'Toes'], tz = f.J[B.leftToes * 3 + 2], g = .0095 * k;
  const zh = m.z0 - .012 * k, zt = m.z1 + .016 * k, len = zt - zh, top = m.ay + (st ? Math.max(.10, (f.J[bL * 3 + 1] - m.ay) * (st.h > .2 ? .80 : .36)) : .072 * k), py = m.ay + .012 * k, a1 = m.leg(top), a2 = m.leg(py), pz = Math.min(a2.z + a2.rz + g, zh + len * .56), nS = st ? 12 : 5, nF = 9, nV = l.rows - nS - nF;
  const wide = (z) => { const a = m.at(z, 0), b = m.at(z, 1); return [(a + b) / 2, (b - a) / 2]; }, cz = (z) => clamp((z - zh) / len), prof = st ? (t) => lerp(.034, .0425, ss(.15, .6, t)) * (1 - .26 * ss(.70, 1, t)) * k : (t) => lerp(.040, .0465, ss(.2, .62, t)) * (1 - .10 * ss(.74, 1, t)) * k; // glatte Leistenform, an die Fussbreite angepasst
  const ws = [.2, .35, .5, .65, .75].map((t) => wide(zh + t * len)), fit = clamp(Math.max(...ws.map((w, i) => (w[1] + .007 * k) / prof([.2, .35, .5, .65, .75][i]))), .9, 1.35), cx = (t) => lerp(ws[0][0], ws[3][0], ss(.1, .7, t)) - .004 * k * ss(.75, 1, t);
  const instep = (z) => { const t = clamp((z - pz) / (zt - pz)), y0 = m.at(Math.min(z, m.z1 - .02 * k), 2) + .010 * k, y1 = sole + (.062 + .0) * k; return lerp(Math.max(y0, y1), sole + (st ? .047 : .058) * k, ss(.35, .85, t)); };
  const put = (j, i, x, y, z, w, t) => { const h = (y - sole) / k, fl = ss(.036, .012, h); const c = cx(cz(z)); x = c + (x - c) * (1 + .085 * fl); z += (z > m.az ? 1 : -1) * .0035 * k * fl * ss(.25, .5, Math.abs(cz(z) - .5)); const o = l.put(j, i, x * sg, y, z, w); l.Z[o * 4] = -1; l.Z[o * 4 + 1] = -1; l.Z[o * 4 + 2] = t; l.Z[o * 4 + 3] = st ? 1 : 0; l.R[o * 3] = .052 + (x - c) / k / fit * .95; l.R[o * 3 + 1] = Math.max(0, h); l.R[o * 3 + 2] = lerp(-.075, .135, cz(z)); };
  for (let j = 0; j < l.rows; j++) for (let i = 0; i <= C; i++) { const th = i / C * TAU, co = Math.cos(th), si = Math.sin(th); // co=1: vorn/oben, co=-1: hinten/unten
    if (j < nS && st) { /* Schaft folgt der Wade */ const t = j / nS, y = lerp(top, py, t), a = m.leg(y), b = m.leg(Math.min(top, y + .012)), rx = Math.max(a.rx, b.rx * .98) + g * lerp(.75, .85, t * t), rz = Math.max(a.rz, b.rz * .98) + g * lerp(.75, .85, t * t), zf = lerp(a.z + rz, Math.max(pz, a.z + rz), ss(.72, 1, t)), zb = a.z - rz, u = clamp((y - m.ay) / Math.max(.05, f.J[bL * 3 + 1] - m.ay)); put(j, i, a.x + rx * sp(si, .95), y, lerp(zb, zf, (co + 1) / 2), [[bL, .5 + .5 * ss(.05, .25, u)], [bF, .5 * (1 - ss(.05, .25, u))]], lerp(st.zone, 2, t)); }
    else if (j < nS) { const t = j / nS, y = lerp(top, py, t), rx = lerp(a1.rx, Math.max(a2.rx, a1.rx * .98), t) + g * lerp(1.45, 1.25, t), rz = lerp(a1.rz, a2.rz, t) + g * lerp(1.45, 1.25, t), x = lerp(a1.x, a2.x, t), z0 = lerp(a1.z, a2.z, t); const zf = lerp(z0 + rz, pz, ss(.2, 1, t)), zb = z0 - rz, z = lerp(zb, zf, (co + 1) / 2), lip = j === 0 ? .004 * k * (1 - co) : 0; put(j, i, x + rx * sp(si, .92), y + lip + .010 * k * (1 - t) * (co * co - .5), z, [[bL, .75 * (1 - t * .75)], [bF, .25 + .75 * t * .75]], 1.87 + .13 * clamp(t * 1.1)); }
    else if (j < nS + nF) { const t = (j - nS) / nF, ph = t * Math.PI / 2, cs = Math.cos(ph), sn = Math.sin(ph); // Faecher um den Rist: Ferse bis Sohle
      const back = pz - zh, down = py - sole, R = Math.min(back / Math.max(cs, 1e-3), down / Math.max(sn, 1e-3)), Rr = Math.pow(Math.pow(cs / (back * 1.0), 5) + Math.pow(sn / (down * 1.0), 5), -1 / 5), hz = a2.z - a2.rz - g, r0 = lerp(pz - hz, Rr, ss(0, .28, t)), q = (1 - co) / 2, d = r0 * q, y = py - sn * d, z = pz - cs * d; const c = cx(cz(z)), w = lerp(a2.rx + g * (st ? .85 : 1.25), prof(cz(z)) * fit, ss(.1, .8, ss(0, 1, t) * .6 + q * t * .6)), x = lerp(lerp(a2.x, c, t), c, q) + w * sp(si, lerp(.92, .70, t)); put(j, i, x, Math.max(sole, Math.min(y, R * 0 + y)), z, [[bF, 1], [bL, .19 * (1 - ss(0, .5, t))]], 2); }
    else { const t = (j - nS - nF) / (nV - 1), zc = pz + (zt - pz) * Math.sin(t * Math.PI / 2 * .999) ** .92, e = t < .55 ? 1 : Math.pow(Math.max(0, 1 - ((t - .55) / .45) ** 2.6), .5), yt = lerp(sole + .010 * k, instep(zc), Math.pow(e, .9)), c = cx(cz(zc)), w = prof(cz(zc)) * fit * lerp(.0, 1, e), mid = (yt + sole) / 2, y = mid + (yt - mid) * sp(co, co > 0 ? lerp(.95, .8, t) : .45), x = c + w * sp(si, lerp(.70, .74, t)); const tw = ss(tz - .012 * k, tz + .022 * k, zc) * .9; put(j, i, x, Math.max(sole, y), zc, [[bF, 1 - tw], [bT, tw]], 2.2); } }
  l.done();
}

/** Guertel: glatter Ring aus Koerperschnitten */
export function belt(l, f, u0, u1, off) { // offen gegen den Koerper, dadurch wirkt er aufgelegt
  const C = l.cols, prof = [.35, .85, 1, 1, .85, .35]; for (let j = 0; j < l.rows; j++) { const t = j / (l.rows - 1), u = lerp(u1, u0, clamp((t - .1) / .8)), r = f.phys.ring(u, C, 0, TAU, 0, true).pins; for (let i = 0; i <= C; i++) { const p = r[i % C], q = r[(i + 1) % C].p, s = r[(i + C - 1) % C].p; let nx = -(q.z - s.z), nz = q.x - s.x; // nach aussen
    const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; const e = off * prof[Math.round(t * 5)] + .004, o = l.put(j, i, p.p.x + nx * e, p.p.y, p.p.z + nz * e, p.w); l.Z[o * 4] = lerp(u1, u0, t); l.Z[o * 4 + 1] = -1; } } l.done();
}

/** Umhangkragen: vom Hals ueber die Schultern, liegt glatt auf dem Trapezmuskel */
export function collar(l, f, L) {
  const C = l.cols, B = f.pre.B, k = f.sc[B.upperChest * 3], nk = B.neck, r = f.phys.ring(3.45, C, 0, TAU, 0, true).pins, ok = (v) => f.pre.R.arm[v] < .7 && f.pre.R.head[v] < .3; let x1 = 0, z0 = 9, z1 = -9, y = 0; for (const p of r) { x1 = Math.max(x1, Math.min(.062, Math.abs(p.p.x))); z0 = Math.min(z0, p.p.z); z1 = Math.max(z1, p.p.z); y += p.p.y / C; } const cz = (z0 + z1) / 2, rz = (z1 - z0) / 2;
  const low = []; for (let i = 0; i < C; i++) { const a = i / C * TAU, c = Math.cos(a), s = Math.sin(a); low.push(f.phys.spot(s * .122 * L.sx, L.no + (c > 0 ? -.034 * c * c : .032 * c * c), c > 0 ? -.024 + .092 * c : -.024 + .052 * c, .013 + (c < 0 ? .005 : 0) + (f.p.top === 'shirt' ? .009 : 0), ok)); } let q = low.map((p) => [p.p.x, p.p.y, p.p.z]); for (let n = 0; n < 5; n++) q = q.map((v, i) => v.map((_, m) => (q[(i + C - 1) % C][m] + v[m] * 2 + q[(i + 1) % C][m]) / 4));
  for (let j = 0; j < l.rows; j++) for (let i = 0; i <= C; i++) { const a = i / C * TAU, c = Math.cos(a), s = Math.sin(a), t = j / (l.rows - 1), e = q[i % C], w = low[i % C].w, tx = s * (x1 + .013 * k), tz = cz + c * (rz + .011 * k), ty = y + (.004 - .020 * Math.max(0, c)) * k, mx = s * (x1 + .026 * k), mz = cz + c * (rz + .022 * k), my = lerp(ty, e[1], .86) + .004, u = 1 - t, fold = Math.sin(a * 9 + 1) * .0016 * Math.sin(t * Math.PI) * k; const b = (p0, p1, p2) => u * u * p0 + 2 * u * t * p1 + t * t * p2; const o = l.put(j, i, b(tx, mx, e[0]) + s * fold, b(ty, my, e[1]) + fold, b(tz, mz, e[2]) + c * fold, [[nk, u * u], ...w.map(([g, h]) => [g, h * (1 - u * u)])]); l.Z[o * 4] = t; l.Z[o * 4 + 1] = -1; }
  l.done();
}

/** Schal: zwei Wickel um den Hals, vorn tiefer, mit gerafften Falten */
export function scarf(l, f, ch) {
  const B = f.pre.B, J = f.J, nk = B.neck, up = B.upperChest, r = f.phys.ring(3.42, 24, 0, TAU, 0, true).pins; let x1 = 0, z0 = 9, z1 = -9, y = 0; for (const p of r) { x1 = Math.max(x1, Math.abs(p.p.x)); z0 = Math.min(z0, p.p.z); z1 = Math.max(z1, p.p.z); y += p.p.y / r.length; } x1 = Math.min(x1, .062); const cz = (z0 + z1) / 2, rz = (z1 - z0) / 2, C = l.cols, k = f.sc[up * 3];
  for (let j = 0; j < l.rows; j++) for (let i = 0; i <= C; i++) { const a = i / C * TAU, ph = j / (l.rows - 1) * TAU, fr = Math.cos(a), fold = Math.sin(a * 3 + ph * 2 + .6) * .0028 + Math.sin(a * 7 - ph * 3) * .0016, tw = 1 + .16 * Math.sin(ph * 2 + a), h = (.030 + .008 * fr) * k, w = (.0185 + .004 * fr) * k; const out = w * (1 + Math.cos(ph) * tw) * .92 + fold * Math.max(0, Math.cos(ph)), R = 1.04, x = Math.sin(a) * (x1 * R + .004 + out + .010 * k), z = cz + Math.cos(a) * (rz * R + .003 + out * (1 + .2 * fr)), yy = y + (-.012 - .016 * fr) * k + Math.sin(ph) * h * tw + .006 * Math.sin(a * 2 + 1) * k; const lo = clamp(.5 - Math.sin(ph) * .4), o = l.put(j, i, x, yy, z, [[nk, 1 - lo * .6], [up, lo * .6]]); l.Z[o * 4] = ph; l.Z[o * 4 + 1] = -1; l.Z[o * 4 + 3] = a; }
  l.done();
}

/** Strickbuendchen (Halsausschnitt, Hosenbund, Topsaum): folgt der Schnittkante, geglaettet zu einer sauberen Kurve */
export function bund(l, f, w, lv = .005, key = 'top', u0 = 1.9, u1 = 9, ax = .10, arm = 0) { // arm: 1 links, -1 rechts, Rand laeuft um den Arm
  const { zone, d, pre } = f, s = f.shell[key], C = l.cols, k = f.sc[pre.B.upperChest * 3], pt = [], P = s.p, N = s.n, BJ = d.body.J, BW = d.body.W; w *= k;
  // Welche Kanten geschnitten werden und welche Knochen sie fuehren, haengt nur vom Schnitt ab: einmal suchen, dann merken
  let E = l.kan; if (!E || E.I !== s.I) { const ok = arm ? (i) => d.body.P0[i * 3] * arm > .10 && zone[i * 4] > u0 && zone[i * 4 + 2] <= 0 : (i) => zone[i * 4] > u0 && zone[i * 4] < u1 && zone[i * 4 + 3] < ax && zone[i * 4 + 1] <= .02, seen = new Set(); E = l.kan = { I: s.I, e: [], w: null };
    for (let t = 0; t < s.I.length; t += 3) for (let e = 0; e < 3; e++) { const a = s.I[t + e], b = s.I[t + (e + 1) % 3], fa = s.c[a] - lv, fb = s.c[b] - lv; if (fa * fb >= 0 || !ok(a) || !ok(b)) continue; const n = Math.min(a, b) * 70000 + Math.max(a, b); if (seen.has(n)) continue; seen.add(n); const q = fa / (fa - fb), W = new Map(); for (const [v, g] of [[a, 1 - q], [b, q]]) for (let j = 0; j < 4; j++) { const h = BW[v * 4 + j] / 255 * g; if (h > 0) W.set(BJ[v * 4 + j], (W.get(BJ[v * 4 + j]) || 0) + h); } E.e.push([a * 3, b * 3, q, W]); } }
  for (const [a, b, q, W] of E.e) { const m = (A, o) => A[a + o] * (1 - q) + A[b + o] * q; pt.push({ v: [m(P, 0), m(P, 1), m(P, 2), m(N, 0), m(N, 1), m(N, 2)], W }); }
  if (pt.length < 12) return false; const e1 = arm ? 1 : 0; let z0 = 9, z1 = -9, y0 = 9, y1 = -9; for (const p of pt) { z0 = Math.min(z0, p.v[2]); z1 = Math.max(z1, p.v[2]); y0 = Math.min(y0, p.v[e1]); y1 = Math.max(y1, p.v[e1]); } const cz = (z0 + z1) / 2, cy = arm ? (y0 + y1) / 2 : 0, x1 = arm ? (y1 - y0) / 2 : Math.max(-y0, y1), as = (z1 - z0) / 2 / x1; for (const p of pt) p.a = Math.atan2(p.v[e1] - cy, (p.v[2] - cz) / as);
  // Kurve nach Winkel abtasten (gewichteter Mittelwert), dann nur die weichen Wellen behalten
  const M = 72, raw = [], neu = !E.w, wts = (E.w ??= []); for (let i = 0; i < M; i++) { const a = i / M * TAU, o = [0, 0, 0, 0, 0, 0], W = new Map(); let g = 1e-9; for (const p of pt) { let e = Math.abs(p.a - a) % TAU; if (e > Math.PI) e = TAU - e; if (e > .55) continue; const h = Math.exp(-(e * e) / .016) + 1e-7; g += h; for (let j = 0; j < 6; j++) o[j] += p.v[j] * h; if (neu) for (const [b, q] of p.W) W.set(b, (W.get(b) || 0) + q * h); } raw.push(g < 1e-6 && i ? raw[i - 1] : o.map((q) => q / g)); if (neu) wts.push([...W].map(([b, q]) => [b, q / g]).filter((e) => e[1] > .01)); }
  if (neu) for (let i = 0; i < M; i++) if (!wts[i].length) wts[i] = wts.find((w) => w.length) || [[0, 1]];
  const H = 5, co = []; for (let h = 0; h <= H; h++) { const c = Array(6).fill(0), n = Array(6).fill(0); for (let i = 0; i < M; i++) { const a = i / M * TAU * h, u = Math.cos(a), v = Math.sin(a); for (let j = 0; j < 6; j++) { c[j] += raw[i][j] * u; n[j] += raw[i][j] * v; } } const q = (h ? 2 : 1) / M; co.push([c.map((v) => v * q), n.map((v) => v * q)]); }
  const at = (a) => { const o = Array(6).fill(0); for (let h = 0; h <= H; h++) { const u = Math.cos(a * h), v = Math.sin(a * h); for (let j = 0; j < 6; j++) o[j] += co[h][0][j] * u + co[h][1][j] * v; } return o; };
  let len = 0; for (let i = 0; i < 48; i++) { const p = at(i / 48 * TAU), q = at((i + 1) / 48 * TAU); len += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } const rip = Math.round(len / k / .0043); // gleich breite Rippen
  const R = l.rows; for (let i = 0; i <= C; i++) { const a = i / C * TAU, p = at(a), q = at(a + .02), r = at(a - .02); let t = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], g = Math.hypot(...t) || 1; t = t.map((v) => v / g); let n = p.slice(3); const e = n[0] * t[0] + n[1] * t[1] + n[2] * t[2]; n = n.map((v, j) => v - e * t[j]); g = Math.hypot(...n) || 1; n = n.map((v) => v / g); const b = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], sg = (arm ? b[0] * arm : (b[0] * p[0] + b[2] * (p[2] - cz)) * .5 / x1 - b[1]) < 0 ? -1 : 1, W = wts[Math.round(i / C * M) % M];
    for (let j = 0; j < R; j++) { const u = j / (R - 1), x = (u - .5) * w, y = (j === 0 || j === R - 1 ? -.0035 : .0028 + .0026 * Math.sin(u * Math.PI)) * k, o = l.put(j, i, p[0] + b[0] * sg * x + n[0] * y, p[1] + b[1] * sg * x + n[1] * y, p[2] + b[2] * sg * x + n[2] * y, W); l.Z[o * 4] = u; l.Z[o * 4 + 1] = -1; l.Z[o * 4 + 2] = 0; l.Z[o * 4 + 3] = i / C * rip; } }
  l.done(); return true;
}
