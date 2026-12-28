// Feinnetz (nur Windows-Programm): aus dem Steuernetz, mit dem die Regler rechnen, wird beim Zeichnen ein vielfach feineres, glattes Netz (Loop-Unterteilung).
// Verschweisste Punkte tragen Lage und Normale, UV-Ecken den Rest. Rechnung und Reihenfolge gleichen modell/unterteil.py
import * as THREE from '../three.module.min.js';

/** Stufe der Feinheit: 1 = vierfach, 2 = sechzehnfach */
export const FEIN = { stufe: 1 };

/** Kanten eines Dreiecksnetzes, nach (a, b) sortiert. e: Kantennummer je Dreiecksseite (ab, bc, ca) */
function kanten(T, n) {
  const m = T.length, K = new Float64Array(m); for (let t = 0; t < m; t += 3) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + (k + 1) % 3]; K[t + k] = a < b ? a * n + b : b * n + a; }
  const s = Float64Array.from(K).sort(), A = [], B = [], at = new Map(); let v = -1; for (let i = 0; i < m; i++) if (s[i] !== v) { v = s[i]; at.set(v, A.length); A.push(Math.floor(v / n)); B.push(v % n); }
  const e = new Uint32Array(m); for (let i = 0; i < m; i++) e[i] = at.get(K[i]); return { A: Uint32Array.from(A), B: Uint32Array.from(B), e, at, n };
}
const teile = (T, E, n) => { const o = new Uint32Array(T.length * 4); for (let t = 0, q = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2], x = n + E.e[t], y = n + E.e[t + 1], z = n + E.e[t + 2]; o.set([a, x, z, x, b, y, z, y, c, x, y, z], q); q += 12; } return o; };
/** Loop-Regeln fuer eine Stufe */
function loop(T, n) {
  const E = kanten(T, n), m = E.A.length, C = new Int32Array(m).fill(-1), D = new Int32Array(m).fill(-1), z = new Uint8Array(m); for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { const e = E.e[t + k], o = T[t + (k + 2) % 3]; if (++z[e] === 1) C[e] = o; else if (z[e] === 2) D[e] = o; }
  const g = new Uint32Array(n), rb = new Uint32Array(n); for (let e = 0; e < m; e++) { g[E.A[e]]++; g[E.B[e]]++; if (z[e] !== 2) { C[e] = D[e] = -1; rb[E.A[e]]++; rb[E.B[e]]++; } }
  const p = new Uint32Array(n + 1); for (let i = 0; i < n; i++) p[i + 1] = p[i] + g[i]; const q = new Uint32Array(p[n]), f = p.slice(), al = new Float32Array(n), be = new Float32Array(n); for (let e = 0; e < m; e++) { const a = E.A[e], b = E.B[e]; q[f[a]++] = b; q[f[b]++] = a; }
  const rn = new Int32Array(n * 2).fill(-1); for (let e = 0; e < m; e++) if (z[e] !== 2) for (const [a, b] of [[E.A[e], E.B[e]], [E.B[e], E.A[e]]]) if (rb[a] === 2) rn[a * 2 + (rn[a * 2] < 0 ? 0 : 1)] = b;
  for (let i = 0; i < n; i++) { if (!rb[i]) { be[i] = g[i] === 3 ? 3 / 16 : 3 / (8 * Math.max(1, g[i])); al[i] = 1 - g[i] * be[i]; } else if (rb[i] === 2 && g[i] !== 2) al[i] = -1; else al[i] = 1; } // -1: glatter Rand, 1 ohne Nachbarn: Ecke bleibt stehen
  return { n, m, E, C, D, p, q, al, be, rn, ziel: n + m, T: teile(T, E, n),
    /** Werte mit d Zahlen je Punkt eine Stufe verfeinern */
    rechne(P, O, d = 3) {
      const { A, B } = E; for (let i = 0; i < n; i++) { const o = i * d, a = al[i]; if (a === 1) { for (let c = 0; c < d; c++) O[o + c] = P[o + c]; continue; } if (a < 0) { const x = rn[i * 2] * d, y = rn[i * 2 + 1] * d; for (let c = 0; c < d; c++) O[o + c] = .75 * P[o + c] + .125 * (P[x + c] + P[y + c]); continue; } const b = be[i], e = p[i + 1]; if (d === 3) { let x = 0, y = 0, z = 0; for (let k = p[i]; k < e; k++) { const j = q[k] * 3; x += P[j]; y += P[j + 1]; z += P[j + 2]; } O[o] = a * P[o] + b * x; O[o + 1] = a * P[o + 1] + b * y; O[o + 2] = a * P[o + 2] + b * z; } else for (let c = 0; c < d; c++) { let s = 0; for (let k = p[i]; k < e; k++) s += P[q[k] * d + c]; O[o + c] = a * P[o + c] + b * s; } }
      for (let e = 0; e < m; e++) { const o = (n + e) * d, a = A[e] * d, b = B[e] * d, c = C[e] * d, f = D[e] * d; if (c < 0) for (let k = 0; k < d; k++) O[o + k] = .5 * (P[a + k] + P[b + k]); else for (let k = 0; k < d; k++) O[o + k] = .375 * (P[a + k] + P[b + k]) + .125 * (P[c + k] + P[f + k]); }
      return O;
    } };
}
/** Netz aus Steuerdreiecken I (UV-Ecken) und Verschweissung id -> feines Netz mit allen Stufen */
export class Netz {
  constructor(I, id, nw, nv, stufen = FEIN.stufe) {
    this.nv0 = nv; this.L = []; this.S = []; let T = Uint32Array.from(I, (i) => id[i]), V = Uint32Array.from(I), n = nw, v = nv, w = Uint32Array.from(id);
    for (let s = 0; s < stufen; s++) { const l = loop(T, n), E = kanten(V, v); this.L.push(l); this.S.push({ n: v, A: E.A, B: E.B }); const T2 = l.T, V2 = teile(V, E, v); T = T2; V = V2; n = l.ziel; v += E.A.length; }
    this.T = T; this.I = V; this.n = n; this.nv = v; w = new Uint32Array(v); for (let i = 0; i < V.length; i++) w[V[i]] = T[i]; this.w = w; this.mal = 4 ** stufen; this.buf = [new Float32Array(nw * 3), ...this.L.map((l) => new Float32Array(l.ziel * 3))]; this.acc = new Float32Array(n * 3); this.rep = null;
  }
  /** Lage: P je UV-Ecke des Steuernetzes, w: Verschweissung */
  lage(P, w, use = null) { const a = this.buf[0], r = w.rep; if (use) for (const i of use) { const q = i * 3, o = w.id[i] * 3; a[o] = P[q]; a[o + 1] = P[q + 1]; a[o + 2] = P[q + 2]; } else for (let i = 0; i < w.n; i++) { const q = r[i] * 3, o = i * 3; a[o] = P[q]; a[o + 1] = P[q + 1]; a[o + 2] = P[q + 2]; } this.L.forEach((l, i) => l.rechne(this.buf[i], this.buf[i + 1])); return (this.X = this.buf[this.L.length]); }
  /** Normalen je verschweisstem Punkt; von/bis: Bereich der Dreiecke (Ecken) */
  normalen(ab = null) {
    const X = this.X, N = this.acc, T = this.T; N.fill(0); const lauf = (s, e) => { for (let t = s; t < e; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, x = X[a], y = X[a + 1], z = X[a + 2], ux = X[b] - x, uy = X[b + 1] - y, uz = X[b + 2] - z, vx = X[c] - x, vy = X[c + 1] - y, vz = X[c + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; } }; ab ? ab.forEach(([s, e]) => lauf(s, e)) : lauf(0, T.length);
    for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
  }
  /** verschweisste Werte auf die UV-Ecken verteilen */
  streue(X, out) { const w = this.w; for (let i = 0, o = 0; i < w.length; i++, o += 3) { const q = w[i] * 3; out[o] = X[q]; out[o + 1] = X[q + 1]; out[o + 2] = X[q + 2]; } return out; }
  /** Werte je UV-Ecke linear verfeinern */
  linear(a, d, out = new Float32Array(this.nv * d)) { out.set(a); for (const { n, A, B } of this.S) for (let e = 0; e < A.length; e++) { const o = (n + e) * d, x = A[e] * d, y = B[e] * d; for (let c = 0; c < d; c++) out[o + c] = .5 * (out[x + c] + out[y + c]); } return out; }
  /** Werte, die an der Lage haengen (Zuschnitt), wandern mit der Rundung mit */
  weich(a, d, w) { let b = new Float32Array(w.n * d); for (let i = 0; i < w.n; i++) for (let c = 0; c < d; c++) b[i * d + c] = a[w.rep[i] * d + c]; for (const l of this.L) b = l.rechne(b, new Float32Array(l.ziel * d), d); const o = new Float32Array(this.nv * d); this.w.forEach((v, i) => { for (let c = 0; c < d; c++) o[i * d + c] = b[v * d + c]; }); return o; }
  /** Knochengewichte: weich verfeinern, die vier staerksten bleiben */
  gewichte(J, W, w, nb) {
    let a = new Float32Array(w.n * nb); for (let i = 0; i < w.n; i++) for (let k = 0; k < 4; k++) { const r = w.rep[i] * 4 + k; if (W[r]) a[i * nb + J[r]] += W[r] / 255; } for (const l of this.L) a = l.rechne(a, new Float32Array(l.ziel * nb), nb);
    const n = this.n, j4 = new Uint8Array(n * 4), w4 = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const b = [0, 0, 0, 0], q = [0, 0, 0, 0]; for (let j = 0; j < nb; j++) { const x = a[i * nb + j]; if (x <= q[3]) continue; let k = 3; while (k > 0 && x > q[k - 1]) { q[k] = q[k - 1]; b[k] = b[k - 1]; k--; } q[k] = x; b[k] = j; } const s = q[0] + q[1] + q[2] + q[3] || 1; let r = 255; for (let k = 3; k > 0; k--) { const v = Math.round(q[k] / s * 255); w4[i * 4 + k] = v; j4[i * 4 + k] = b[k]; r -= v; } w4[i * 4] = r; j4[i * 4] = b[0]; }
    const oj = new Uint8Array(this.nv * 4), ow = new Uint8Array(this.nv * 4); this.w.forEach((v, i) => { for (let k = 0; k < 4; k++) { oj[i * 4 + k] = j4[v * 4 + k]; ow[i * 4 + k] = w4[v * 4 + k]; } }); return [oj, ow];
  }
  /** Naht zu einem anderen Netz: zusammengehoerige Punkte (verschweisst) durch alle Stufen verfolgen */
  static naht(A, B, paare) { let p = new Map(paare.map(([a, b]) => [a, b])); A.L.forEach((l, s) => { const k = B.L[s], N = new Map(); const nb = new Map(); for (let e = 0; e < l.m; e++) if (l.C[e] < 0 && p.has(l.E.A[e]) && p.has(l.E.B[e])) { const a = p.get(l.E.A[e]), b = p.get(l.E.B[e]), f = k.E.at.get(a < b ? a * k.n + b : b * k.n + a); if (f !== undefined) N.set(l.n + e, k.n + f); } for (const [a, b] of p) N.set(a, b); p = N; }); return Uint32Array.from([...p].flat()); }
}
const att = (a, n, d) => { const b = new THREE.BufferAttribute(a, n); return d ? b.setUsage(THREE.DynamicDrawUsage) : b; }, sechzehn = (a, n) => new THREE.BufferAttribute(a, n);
/** Zeichennetze einer Figur: Haut, Stoffhuellen und Kopf */
export class Fein {
  constructor(f) {
    const { pre, d } = f, b = d.body, st = FEIN.stufe, k = '_fein' + st; this.f = f; const c = (pre[k] ??= (() => {
      const N = new Netz(b.I, pre.w.id, pre.w.n, pre.n, st), [J, W] = N.gewichte(b.J, b.W, pre.w, d.bones.length), h = d.head, hw = kopfWeld(h), H = new Netz(h.I, hw.id, hw.n, pre.hn, st), [hJ, hW] = H.gewichte(h.J, h.W, hw, d.bones.length);
      const uv = N.linear(b.U, 2), naht = N.linear(pre.naht, 1), paare = [...h.RB].map((a, i) => [pre.w.id[a], hw.id[h.RF[i]]]);
      return { N, H, hw, at: { uv: att(uv, 2), skinIndex: new THREE.Uint8BufferAttribute(J, 4), skinWeight: new THREE.Uint8BufferAttribute(W, 4, true), flx: att(N.linear(pre.flx, 4), 4), soft: att(N.linear(pre.soft, 3), 3), naht: att(naht, 1) }, hat: { uv: att(H.linear(h.U, 2), 2), skinIndex: new THREE.Uint8BufferAttribute(hJ, 4), skinWeight: new THREE.Uint8BufferAttribute(hW, 4, true) }, ring: Netz.naht(N, H, paare) };
    })()); this.c = c; const { N, H } = c; this.I = att(N.I, 1); this.zone = att(N.weich(f.zone, 4, pre.w), 4); this.haut = this.netz({ ...c.at, zone: this.zone, def: att(new Float32Array(N.nv), 1, 1) }, N.nv); this.haut.setIndex(this.I); this.huelle = {};
    const hz = H.linear(f.hg.attributes.zone.array, 4); this.kopf = this.netz({ ...c.hat, zone: att(hz, 4), sph: att(new Float32Array(H.nv * 3), 3, 1), uvb: att(c.hat.uv.array.slice(), 2, 1) }, H.nv); this.kopf.setIndex(att(H.I, 1)); this.disp = d.head.fein?.[st] || null;
  }
  netz(at, n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', att(new Float32Array(n * 3), 3, 1)); g.setAttribute('normal', att(new Float32Array(n * 3), 3, 1)); for (const k in at) g.setAttribute(k, at[k]); return g; }
  /** Teil des Kopfs (Gesicht, Lider, Wimpern ...) */
  teil(k) { const g = new THREE.BufferGeometry(), [s, c] = this.f.d.head.groups[k], m = this.c.H.mal; for (const a in this.kopf.attributes) g.setAttribute(a, this.kopf.attributes[a]); g.setIndex(this.kopf.index); g.setDrawRange(s * m, c * m); return g; }
  stoff(k, hem) { const { N, at } = this.c, g = this.netz({ ...at, zone: this.zone, hem: att(new Float32Array(N.nv * 3), 3, 1) }, N.nv); g.setIndex(this.I); return (this.huelle[k] = { g, hem }); }
  /** Zuschnitt: s.vorn = Nummern der sichtbaren Steuerdreiecke */
  schnitt(k, s) { const q = this.huelle[k], { N } = this.c, m = N.mal * 3, I = new Uint32Array(s.vorn.length * m); s.vorn.forEach((t, i) => I.set(N.I.subarray(t * m, t * m + m), i * m)); q.g.setIndex(att(I, 1)); q.ab = null; const ab = []; for (const t of s.alle) { const a = t * m; if (ab.length && ab[ab.length - 1][1] === a) ab[ab.length - 1][1] = a + m; else ab.push([a, a + m]); } q.ab = ab; N.linear(s.hem, 3, q.g.attributes.hem.array); q.g.attributes.hem.needsUpdate = true; }
  setze(g, N, X, Nn) { N.streue(X, g.attributes.position.array); N.streue(Nn, g.attributes.normal.array); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }
  tuch(k, p, use) { const { N } = this.c, q = this.huelle[k]; N.lage(p, this.f.pre.w, use); this.setze(q.g, N, N.X, N.normalen(q.ab)); }
  /** Haut nach einer neuen Form */
  koerper() { const { N } = this.c, f = this.f; N.lage(f.bp, f.pre.w); const n = N.normalen(); this.hN && this.angleich(n); this.setze(this.haut, N, N.X, n); N.linear(f.def, 1, this.haut.attributes.def.array); this.haut.attributes.def.needsUpdate = true; }
  /** Hals und Gesicht: gleiche Normalen an der Naht */
  angleich(n) { const r = this.c.ring, h = this.hN; for (let i = 0; i < r.length; i += 2) { const a = r[i] * 3, b = r[i + 1] * 3; let x = n[a] + h[b], y = n[a + 1] + h[b + 1], z = n[a + 2] + h[b + 2]; const l = Math.hypot(x, y, z) || 1; n[a] = h[b] = x / l; n[a + 1] = h[b + 1] = y / l; n[a + 2] = h[b + 2] = z / l; } }
  /** Kopf in jedem Bild mit Mimik; ganz: auch die runden Schattierungsnormalen */
  gesicht(ganz) {
    const { H, hw } = this.c, f = this.f, X = H.lage(f.hp, hw), D = this.disp; if (D) { const s = f.sc[f.pre.B.head * 3]; for (let i = 0; i < X.length; i++) X[i] += D[i] * s; } const n = H.normalen(); if (ganz) this.hN = n.slice(); else if (this.hN) { const r = this.c.ring; for (let i = 1; i < r.length; i += 2) { const b = r[i] * 3; n[b] = this.hN[b]; n[b + 1] = this.hN[b + 1]; n[b + 2] = this.hN[b + 2]; } } this.setze(this.kopf, H, X, n);
    if (ganz) { const q = this.kopf.attributes.sph.array, p = this.kopf.attributes.position.array, k = f.pre.B.head * 3, s = f.sc[k], J = f.J; for (let o = 0; o < q.length; o += 3) { const x = p[o] - J[k], y = (p[o + 1] - J[k + 1] - .075 * s) * .55, z = p[o + 2] - J[k + 2] + .02 * s, l = Math.hypot(x, y, z) || 1; q[o] = x / l; q[o + 1] = y / l; q[o + 2] = z / l; } this.kopf.attributes.sph.needsUpdate = true; }
  }
  /** nach dem Kopf mit ganz: Naht auch dort uebernehmen */
  naht() { const { H } = this.c; H.streue(this.hN, this.kopf.attributes.normal.array); }
  dispose() { this.haut.dispose(); this.kopf.dispose(); for (const k in this.huelle) this.huelle[k].g.dispose(); }
}
/** Kopf je Lage verschweissen: Haut, Lidstrich und Wimpern bleiben getrennte Netze */
export function kopfWeld(h) { const P = h.P, n = P.length / 3, id = new Uint32Array(n), map = new Map(), rep = []; for (let i = 0; i < n; i++) { const k = h.G[i] + ',' + Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4); let v = map.get(k); if (v === undefined) { v = rep.length; map.set(k, v); rep.push(i); } id[i] = v; } return { id, rep: Uint32Array.from(rep), n: rep.length }; }
