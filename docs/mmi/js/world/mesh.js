// Baut aus Strassennetz und Vektorkacheln die Geometrie der 3D-Welt: Gelaende, Strassen, Kreuzungen, Gehwege, Haeuser.
// Reine Rechnung ohne Grafik. Einheit der Eingabe sind Netzkoordinaten (z14-Kachel = 4096), Ausgabe Meter je Weltstueck.
import { clip } from '../roads.js';
export const CH = 1024, E = 4096;
const RAD = Math.PI / 180, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hash = (x, y = 0, s = 0) => { const v = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };

// ---------- Wachsende Felder ----------
export class Buf {
  constructor(fmt) { this.f = fmt; this.n = 0; this.cap = 1024; this.a = {}; for (const k in fmt) this.a[k] = new Float32Array(this.cap * fmt[k]); this.ix = []; }
  grow() { this.cap *= 2; for (const k in this.f) { const o = this.a[k], q = new Float32Array(this.cap * this.f[k]); q.set(o); this.a[k] = q; } }
  v(...vals) { if (this.n >= this.cap) this.grow(); let i = 0; for (const k in this.f) { const s = this.f[k], o = this.a[k], b = this.n * s; for (let j = 0; j < s; j++) o[b + j] = vals[i++]; } return this.n++; }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d) { this.ix.push(a, b, c, a, c, d); }
  done() { const o = {}; for (const k in this.f) o[k] = [this.a[k].slice(0, this.n * this.f[k]), this.f[k]]; return { attr: o, index: this.n > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), count: this.n }; }
}

// ---------- Gelaende: weiche Flaeche (kubische B-Splines) ueber geglaetteten echten Hoehen ----------
const G = 256;
export function createGround(sample) {
  const val = new Map(); let ci = 1e9, cj = 1e9; const c = new Float64Array(16); let base = null, flat = false;
  const node = (i, j) => { let s = 0, w = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const h = sample((i + a * .3) * G, (j + b * .3) * G); if (h == null) return null; const q = 1 / (1 + a * a + b * b); s += h * q; w += q; } return s / w; };
  /** Hoehen fuer ein Rechteck bereitstellen; ohne Hoehendaten wird die Welt eben */
  async function prep(x0, y0, x1, y1) {
    for (let t = 0; t < 45; t++) { let miss = 0; for (let i = Math.floor(x0 / G) - 2; i <= Math.floor(x1 / G) + 3; i++) for (let j = Math.floor(y0 / G) - 2; j <= Math.floor(y1 / G) + 3; j++) { const k = i * 1e6 + j; if (val.has(k)) continue; const h = flat ? 0 : node(i, j); if (h == null) { miss++; continue; } base ??= h; val.set(k, h - base); } if (!miss) return; await new Promise(r => setTimeout(r, 160)); }
    flat = true; base ??= 0; for (let i = Math.floor(x0 / G) - 2; i <= Math.floor(x1 / G) + 3; i++) for (let j = Math.floor(y0 / G) - 2; j <= Math.floor(y1 / G) + 3; j++) { const k = i * 1e6 + j; if (!val.has(k)) val.set(k, val.get(k - 1) ?? val.get(k - 1e6) ?? 0); }
  }
  function H(x, y) {
    const X = x / G, Y = y / G, i = Math.floor(X), j = Math.floor(Y), t = X - i, s = Y - j;
    if (i !== ci || j !== cj) { ci = i; cj = j; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) c[a * 4 + b] = val.get((i + a - 1) * 1e6 + j + b - 1) ?? 0; }
    const w = q => [(1 - q) ** 3 / 6, (3 * q ** 3 - 6 * q * q + 4) / 6, (-3 * q ** 3 + 3 * q * q + 3 * q + 1) / 6, q ** 3 / 6], p = w(t), r = w(s); let o = 0;
    for (let a = 0; a < 4; a++) o += p[a] * (c[a * 4] * r[0] + c[a * 4 + 1] * r[1] + c[a * 4 + 2] * r[2] + c[a * 4 + 3] * r[3]); return o;
  }
  return { H, prep, reset() { val.clear(); base = null; flat = false; ci = 1e9; } };
}

// ---------- Strassen ----------
// Art der Oberflaeche im Shader: 0 blank, 1 Ort zweispurig, 2 Landstrasse, 3 Autobahn, 4 Einbahn zweispurig, 5 Rampe, 6 Schotter,
// 7 Gehweg, 8 Gleis, 9 Boeschung, 10 Beton, 11 Gelaender, 12 Leitplanke, 13 Bordstein
export const half = (w, town) => (w.k === 0 ? w.ramp ? 3.6 : 7.4 : w.ramp ? 3.1 : w.k <= 4 && w.ow ? 3.6 : [7, 4.4, 4, 3.75, 3.4, town ? 2.9 : 2.7, 2, 1.7][w.k]);
const kindOf = (w, town) => (w.k > 5 ? 0 : w.k === 0 && !w.ramp ? 3 : w.ramp ? 5 : w.k === 5 ? town ? 14 : 0 : w.ow ? 4 : town ? 1 : 2);
const RF = { position: 3, normal: 3, aR: 4, aJ: 2 };

export function createRoads(net, ground, u) {
  const N = net.nodes, chains = new Map(), info = new Map(), lifts = new Map(), spans = new Map(); const H = ground.H;
  const D = (a, b) => hyp(N[a].x - N[b].x, N[a].y - N[b].y) * u, other = (n, a) => N[n].e.find(e => e.to !== a);
  const same = (a, b) => a.k === b.k && !!a.ow === !!b.ow && a.br === b.br && !!a.ramp === !!b.ramp;
  const townAt = n => net.inTown(N[n].x, N[n].y);
  /** Bruecken anheben: ueber Strasse oder Bahn um eine Durchfahrtshoehe, ueber Wasser wenig; Zufahrten steigen sanft an */
  function bridges(T, tx, ty) {
    const ox = tx * E, oy = ty * E, cross = []; for (const f of T.transportation || []) if (f.type === 2 && !f.p.brunnel && /motorway|trunk|primary|secondary|tertiary|minor|rail/.test(f.p.class)) for (const l of f.lines) for (let i = 1; i < l.length; i++) cross.push([l[i - 1][0] + ox, l[i - 1][1] + oy, l[i][0] + ox, l[i][1] + oy]);
    const cut = (A, B, c) => { const rx = B.x - A.x, ry = B.y - A.y, sx = c[2] - c[0], sy = c[3] - c[1], d = rx * sy - ry * sx; if (Math.abs(d) < 1e-6) return false; const t = ((c[0] - A.x) * sy - (c[1] - A.y) * sx) / d, v = ((c[0] - A.x) * ry - (c[1] - A.y) * rx) / d; return t > .02 && t < .98 && v > 0 && v < 1; };
    const wet = (x, y) => (T.water || []).some(f => f.type === 3 && f.lines.reduce((c, p) => { for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] + oy > y !== p[j][1] + oy > y && x < (p[j][0] - p[i][0]) * (y - p[i][1] - oy) / (p[j][1] - p[i][1]) + p[i][0] + ox) c = !c; return c; }, false));
    const src = new Map(); for (const [a, b, w] of net.segs(ox, oy, ox + E, oy + E)) if (w.br === 'bridge') { const c = chain(a, b, w); let v = src.get(c) || 0; const A = N[a], B = N[b]; if (v < 5) { if (cross.some(q => cut(A, B, q))) v = 5.4; else if (wet((A.x + B.x) / 2, (A.y + B.y) / 2)) v = Math.max(v, 1.8); } src.set(c, v); }
    const q = []; for (const [c, v] of src) if (v) for (const n of c.ids) if (v > (lifts.get(n) || 0)) { lifts.set(n, v); q.push([v, n]); }
    for (let it = 0; q.length && it < 6000; it++) { let k = 0; for (let i = 1; i < q.length; i++) if (q[i][0] > q[k][0]) k = i; const [v, n] = q.splice(k, 1)[0]; if (v < (lifts.get(n) || 0)) continue; for (const e of N[n].e) { if (e.w.k > 5 && v < 1) continue; const nv = v - D(n, e.to) * .048; if (nv > .15 && nv > (lifts.get(e.to) || 0) + .01) { lifts.set(e.to, nv); q.push([nv, e.to]); } } }
  }
  function chain(a, b) {
    const k = a < b ? a + ':' + b : b + ':' + a, m = chains.get(k); if (m) return m; const w = N[a].e.find(e => e.to === b)?.w; const ids = [a, b];
    for (const dir of [1, 0]) for (let i = 0; i < 260; i++) { const n = dir ? ids.at(-1) : ids[0], p = dir ? ids.at(-2) : ids[1]; if (N[n].e.length !== 2) break; const e = other(n, p); if (!e || !w || !same(e.w, w) || ids.includes(e.to)) break; dir ? ids.push(e.to) : ids.unshift(e.to); }
    const V = [0]; for (let i = 1; i < ids.length; i++) V.push(V[i - 1] + D(ids[i - 1], ids[i])); const c = { ids, V, L: V.at(-1), h: hash(N[ids[0]].x, N[ids.at(-1)].y) }; for (let i = 1; i < ids.length; i++) { const x = ids[i - 1], y = ids[i]; chains.set(x < y ? x + ':' + y : y + ':' + x, c); } return c;
  }
  const dir = (n, m) => { let p = n, q = m, L = D(n, m); for (let i = 0; i < 6 && L < 9 && N[q].e.length === 2; i++) { const e = other(q, p); if (!e) break; p = q; q = e.to; L += D(p, q); } const x = N[q].x - N[n].x, y = N[q].y - N[n].y, l = hyp(x, y) || 1; return [x / l, y / l]; };
  /** Kreuzung: Ausrundung zwischen je zwei Armen; je Arm der Abstand, ab dem die Strasse frei weiterlaeuft */
  function node(n) {
    let r = info.get(n); if (r) return r; const town = townAt(n), arms = N[n].e.filter(e => e.w.k <= 5).map(e => { const d = dir(n, e.to); return { to: e.to, w: e.w, d, a: Math.atan2(d[1], d[0]), h: half(e.w, town), sw: town && e.w.k >= 2 && !e.w.ramp && !e.w.br, L: D(n, e.to), cw: 0, cc: 0, j: 0 }; }).sort((p, q) => p.a - q.a);
    r = { arms, corners: [], town }; info.set(n, r); if (arms.length < 3) return r;
    arms.forEach((A, i) => {
      const B = arms[(i + 1) % arms.length], f = ((B.a - A.a) + 2 * Math.PI) % (2 * Math.PI), s = Math.sin(f); if (f < 12 * RAD) return; if (f > 168 * RAD) { r.corners.push({ mid: [(A.d[0] + B.d[0] - A.d[1] * 3 + B.d[1] * 3), 0], A, B, open: true }); return; }
      const d1 = clamp((B.h + A.h * Math.cos(f)) / s, 0, 40), d2 = clamp((A.h + B.h * Math.cos(f)) / s, 0, 40), R = (A.w.k <= 3 && B.w.k <= 3 ? 9 : 6) / Math.tan(f / 2), t = Math.min(R, 14, Math.max(1, A.L * .8 - d1), Math.max(1, B.L * .8 - d2));
      A.cw = d1 + t; B.cc = d2 + t; const nA = [-A.d[1], A.d[0]], nB = [B.d[1], -B.d[0]]; const C = [A.d[0] * d1 + nA[0] * A.h, A.d[1] * d1 + nA[1] * A.h];
      r.corners.push({ A, B, C, P: [C[0] + A.d[0] * t, C[1] + A.d[1] * t], Q: [C[0] + B.d[0] * t, C[1] + B.d[1] * t], nA, nB, d1, d2 }); A.j = Math.max(A.j, d1); B.j = Math.max(B.j, d2);
    });
    for (const A of arms) { const slim = arms.every(B => B === A || (B.w.ramp || B.w.ow) && A.w.ow && Math.abs(Math.sin(B.a - A.a)) < .5); A.j = slim ? -1 : A.j + 1.2; } return r;
  }
  const Zn = n => { const s = spans.get(n); if (s != null) return s; return H(N[n].x, N[n].y) + (lifts.get(n) || 0); };
  // Hoehe entlang eines Strassenstuecks
  function prof(a, b, w) {
    if (w.br !== 'bridge') { const la = lifts.get(a) || 0, lb = lifts.get(b) || 0; return { bridge: false, lift: t => la + (lb - la) * t, y: null }; }
    const c = chain(a, b), z0 = Zn(c.ids[0]), z1 = Zn(c.ids.at(-1)), ia = c.ids.indexOf(a), ib = c.ids.indexOf(b), va = c.V[ia] / (c.L || 1), vb = c.V[ib] / (c.L || 1); return { bridge: true, lift: () => 3, y: t => z0 + (z1 - z0) * (va + (vb - va) * t) };
  }
  /** Fahrbahnhoehe an einem Netzpunkt auf dem Stueck a-b */
  const elev = (a, b, w, t, x, y) => { const p = prof(a, b, w); return p.bridge ? p.y(t) : H(x, y) + p.lift(t); };

  /** Strassen eines Weltstuecks; als Generator, damit nichts ruckelt */
  function* build(x0, y0) {
    const R = new Buf(RF), occ = [], lamps = [], park = [], posts = [], out = { occ, lamps, park, posts }; const segs = net.segs(x0, y0, x0 + CH, y0 + CH), nodes = new Set();
    const P3 = (x, y, h) => [(x - x0) * u, h, (y - y0) * u];
    let cnt = 0; for (const [a, b, w] of segs) {
      if (!(++cnt % 10)) yield;
      for (const n of [a, b]) if (N[n].x >= x0 && N[n].x < x0 + CH && N[n].y >= y0 && N[n].y < y0 + CH) nodes.add(n);
      const A = N[a], B = N[b], len = D(a, b); if (len < .05 || w.br === 'tunnel') continue; const town = net.inTown((A.x + B.x) / 2, (A.y + B.y) / 2), hw = half(w, town), kind = kindOf(w, town), c = chain(a, b), ia = c.ids.indexOf(a), ib = c.ids.indexOf(b); const pr = prof(a, b, w);
      // Mittellinie mit gerundeten Ecken an einfachen Stuetzpunkten
      const pts = [], halfArc = (n, from, to, out1) => { if (N[n].e.length !== 2) return null; const e = other(n, from === n ? to : from); return e; };
      const arc = (n, inn, ou) => { const p = N[inn], q = N[n], r = N[ou], l1 = hyp(q.x - p.x, q.y - p.y) || 1, l2 = hyp(r.x - q.x, r.y - q.y) || 1, d1 = [(q.x - p.x) / l1, (q.y - p.y) / l1], d2 = [(r.x - q.x) / l2, (r.y - q.y) / l2], th = Math.abs(Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1])) / RAD; if (th < 1.2 || th > 170) return { t: 0, P: [q.x, q.y], Q: [q.x, q.y], C: [q.x, q.y], d1, d2, n: 0 }; const rr = th > 50 ? 9.5 : th > 18 ? 28 : 160, t = Math.min(rr * Math.tan(th * RAD / 2) / u, l1 * .45, l2 * .45); return { t, P: [q.x - d1[0] * t, q.y - d1[1] * t], Q: [q.x + d2[0] * t, q.y + d2[1] * t], C: [q.x, q.y], d1, d2, n: Math.max(1, Math.min(5, Math.round(th / 14))) }; };
      const bez = (g, s) => { const v = 1 - s; return [v * v * g.P[0] + 2 * s * v * g.C[0] + s * s * g.Q[0], v * v * g.P[1] + 2 * s * v * g.C[1] + s * s * g.Q[1]]; }, tan = (g, s) => { const x = (1 - s) * (g.C[0] - g.P[0]) + s * (g.Q[0] - g.C[0]), y = (1 - s) * (g.C[1] - g.P[1]) + s * (g.Q[1] - g.C[1]), l = hyp(x, y); return l < 1e-6 ? [(g.d1[0] + g.d2[0]) / 2, (g.d1[1] + g.d2[1]) / 2] : [x / l, y / l]; };
      const dl = hyp(B.x - A.x, B.y - A.y), dd = [(B.x - A.x) / dl, (B.y - A.y) / dl]; const ea = N[a].e.length === 2 && other(a, b), eb = N[b].e.length === 2 && other(b, a);
      let sx = [A.x, A.y], ex = [B.x, B.y], ga, gb; if (ea) { ga = arc(a, ea.to, b); for (let i = 0; i <= ga.n; i++) { const s = .5 + .5 * i / Math.max(1, ga.n); pts.push([...bez(ga, s), ...tan(ga, s)]); } sx = ga.Q; } else pts.push([A.x, A.y, ...dd]);
      if (eb) { gb = arc(b, a, eb.to); ex = gb.P; } const gl = hyp(ex[0] - sx[0], ex[1] - sx[1]) * u, st = Math.ceil(gl / (pr.bridge ? 14 : 11)); for (let i = 1; i < st; i++) pts.push([sx[0] + (ex[0] - sx[0]) * i / st, sx[1] + (ex[1] - sx[1]) * i / st, ...dd]);
      if (gb) for (let i = 0; i <= gb.n; i++) { const s = .5 * i / Math.max(1, gb.n); pts.push([...bez(gb, s), ...tan(gb, s)]); } else pts.push([B.x, B.y, ...dd]);
      let L = 0; const S = [0]; for (let i = 1; i < pts.length; i++) S.push(L += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * u); L ||= 1;
      const na = node(a).arms.find(q => q.to === b), nb = node(b).arms.find(q => q.to === a), j0 = ia < ib ? node(c.ids[0]).arms.find(q => q.to === c.ids[1]) : node(c.ids.at(-1)).arms.find(q => q.to === c.ids.at(-2)), j1 = ia < ib ? node(c.ids.at(-1)).arms.find(q => q.to === c.ids.at(-2)) : node(c.ids[0]).arms.find(q => q.to === c.ids[1]);
      const flip = w.ow === -1 ? -1 : 1, va = c.V[ia], vb = c.V[ib], tot = c.L, ra = ia < ib ? va : tot - va; // Abstand zum Kettenanfang in Laufrichtung a -> b
      const strip = (u0, u1, o0, o1, kd, n1, s0 = 0, s1 = L) => { // Band quer von u0 bis u1 (rechts positiv), Hoehenversatz o0/o1
        let pa = -1, pb = -1; const put = i => { const f = i.f, t = f / L, q = i.p, rx = -q[3], ry = q[2]; const vt = va + (vb - va) * t; const one = (uu, oo) => { const X = q[0] + rx * uu / u, Y = q[1] + ry * uu / u; const h = oo === null ? H(X, Y) - .3 : (pr.bridge ? pr.y(t) : H(X, Y) + pr.lift(t)) + oo; return R.v(...P3(X, Y, h), ...(n1 ? [rx * n1, 0.05, ry * n1] : [0, 1, 0]), uu * flip, vt, hw, kd, kd === 11 || kd === 12 ? oo : ra + f - (j0?.j ?? -9), tot - ra - f - (j1?.j ?? -9)); }; const A1 = one(u0, o0), B1 = one(u1, o1); if (pa >= 0) R.quad(pa, A1, B1, pb); pa = A1; pb = B1; };
        const lerp = f => { let i = 1; while (i < S.length - 1 && S[i] < f) i++; const g = clamp((f - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1), p = pts[i - 1], q = pts[i], tx = p[2] + (q[2] - p[2]) * g, ty = p[3] + (q[3] - p[3]) * g, l = hyp(tx, ty) || 1; return { f, p: [p[0] + (q[0] - p[0]) * g, p[1] + (q[1] - p[1]) * g, tx / l, ty / l] }; };
        if (s1 - s0 < .3) return; if (s0 > 0) put(lerp(s0)); for (let i = 0; i < pts.length; i++) if (S[i] >= s0 && S[i] <= s1) { const q = pts[i], l = hyp(q[2], q[3]) || 1; put({ f: S[i], p: [q[0], q[1], q[2] / l, q[3] / l] }); } if (s1 < L) put(lerp(s1));
      };
      strip(-hw, hw, .06, .06, kind); const lf = Math.max(pr.lift(0), pr.lift(1));
      if (pr.bridge) { for (const s of [-1, 1]) { strip(s * (hw + .7), s * hw, .22, .22, 10); strip(s * (hw + .7), s * (hw + .7), -1.1, .22, 10, s); strip(s * (hw + .55), s * (hw + .55), .22, 1.15, w.k === 0 ? 10 : 11, s); } strip(-hw - .7, hw + .7, -1.1, -1.1, 10); }
      else { if (lf > .3) for (const s of [-1, 1]) { const m = 1.2 + lf * 1.6; strip(s * hw, s * (hw + 1.2), .05, .02, 9); const e = strip; e(s * (hw + 1.2), s * (hw + m), .02, null, 9); }
        if (w.k <= 1 && !w.ramp && !town) for (const s of [-1, 1]) if (!(w.ow && s * flip < 0) || w.k === 0) strip(s * (hw + .6), s * (hw + .6), 0, .78, 12, -s); }
      // Gehwege, Laternen, Parker, Leitpfosten
      const sw = town && w.k >= 2 && w.k <= 5 && !w.ramp && !pr.bridge, ph = c.h; const vAt = f => va + (vb - va) * f / L;
      if (sw) for (const s of [1, -1]) { const t0 = na ? (s > 0 ? na.cw : na.cc) : 0, t1 = nb ? (s > 0 ? nb.cc : nb.cw) : 0; strip(s * hw, s * hw, .06, .17, 13, -s, t0, L - t1); strip(s * hw, s * (hw + 2.1), .17, .19, 7, 0, t0, L - t1); }
      const along = (step, off, fn) => { const lo = Math.min(va, vb), hi = Math.max(va, vb); for (let k = Math.ceil((lo - off) / step); k * step + off < hi; k++) { const v = k * step + off, f = (v - va) / (vb - va || 1) * L; let i = 1; while (i < S.length - 1 && S[i] < f) i++; const g = clamp((f - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1), p = pts[i - 1], q = pts[i], tx = q[0] - p[0], ty = q[1] - p[1], l = hyp(tx, ty) || 1; fn(p[0] + tx * g, p[1] + ty * g, tx / l, ty / l, v, k, Math.min(v, tot - v), f / L); } };
      const place = (x, y, tx, ty, uu, t) => { const X = x - ty * uu / u, Y = y + tx * uu / u; return [(X - x0) * u, pr.bridge ? pr.y(t) : H(X, Y) + pr.lift(t), (Y - y0) * u, tx, ty]; };
      if (sw && w.k <= 5) along(31, 9, (x, y, tx, ty, v, k, j, t) => { if (j > 7 || tot < 30) { const s = k % 2 ? 1 : -1; const p = place(x, y, tx, ty, s * (hw + .55), t); lamps.push([p[0], p[1], p[2], -s * -ty, -s * tx]); } });
      if (sw && w.k === 5 && !w.ow) along(6.3, 3, (x, y, tx, ty, v, k, j, t) => { if (j < 11) return; for (const s of [1, -1]) { const q = ph * 100; const on = s > 0 ? q < 48 || q > 88 : q >= 48 && q < 70 || q > 88; if (on && hash(x, y, s + 5) < .52) { const p = place(x, y, tx, ty, s * (hw + .52), t); park.push([p[0], p[1] + .09, p[2], tx * s, ty * s, hash(x, y, 3)]); } } });
      if (!town && w.k >= 1 && w.k <= 4 && !w.ramp && !pr.bridge) along(50, 5, (x, y, tx, ty, v, k, j, t) => { if (j > 8) for (const s of w.ow ? [flip] : [1, -1]) { const p = place(x, y, tx, ty, s * (hw + 1), t); posts.push([p[0], p[1], p[2], tx * s, ty * s]); } });
      occ.push([1, hw + (sw ? 2.4 : 1.4), pts.map(p => [(p[0] - x0) * u, (p[1] - y0) * u])]);
    }
    for (const n of nodes) {
      if (!(++cnt % 10)) yield;
      const I = node(n), q = N[n]; if (I.arms.length < 3 || I.arms.some(a => a.w.br === 'tunnel')) continue; const z = Zn(n) - H(q.x, q.y); const V = (dx, dy, o, kd, uu = 0) => { const X = q.x + dx / u, Y = q.y + dy / u; return R.v(...P3(X, Y, H(X, Y) + z + o), 0, 1, 0, uu, hyp(dx, dy), 3, kd, -9, -9); };
      const K0 = I.town ? 14 : 0, c0 = V(0, 0, .058, K0); const ring = []; for (const A of I.arms) ring.push([A.a - .001, [A.d[0] * .1 + A.d[1] * A.h, A.d[1] * .1 - A.d[0] * A.h]], [A.a + .001, [A.d[0] * .1 - A.d[1] * A.h, A.d[1] * .1 + A.d[0] * A.h]]);
      const fan = []; for (const A of I.arms) { fan.push([Math.atan2(A.d[1] * .5 - A.d[0] * A.h, A.d[0] * .5 + A.d[1] * A.h), A.h]); fan.push([Math.atan2(A.d[1] * .5 + A.d[0] * A.h, A.d[0] * .5 - A.d[1] * A.h), A.h]); } fan.sort((a, b) => a[0] - b[0]); const fv = fan.map(f => V(Math.cos(f[0]) * f[1], Math.sin(f[0]) * f[1], .058, K0)); fv.forEach((v, i) => R.tri(c0, fv[(i + 1) % fv.length], v));
      for (const c of I.corners) { if (c.open) continue; const m = V(...c.C, .059, K0), n0 = V(0, 0, .059, K0); let p = -1, sp = null; const S1 = c.A.sw && c.B.sw; const Bz = s => { const v = 1 - s; return [v * v * c.P[0] + 2 * v * s * c.C[0] + s * s * c.Q[0], v * v * c.P[1] + 2 * v * s * c.C[1] + s * s * c.Q[1]]; };
        for (let i = 0; i <= 7; i++) { const s = i / 7, b = Bz(s), v = V(...b, .059, K0); if (p >= 0) R.tri(m, v, p); p = v; if (S1) { let nx = c.nA[0] * (1 - s) + c.nB[0] * s, ny = c.nA[1] * (1 - s) + c.nB[1] * s; const l = hyp(nx, ny) || 1; nx /= l; ny /= l; const e = [V(...b, .06, 13), V(...b, .17, 13), V(...b, .17, 7), V(b[0] + nx * 2.1, b[1] + ny * 2.1, .19, 7, 2.1)]; if (sp) { R.quad(sp[0], e[0], e[1], sp[1]); R.quad(sp[2], e[2], e[3], sp[3]); } sp = e; } }
        R.quad(n0, V(c.A.d[0] * c.d1, c.A.d[1] * c.d1, .059, K0), m, V(c.B.d[0] * c.d2, c.B.d[1] * c.d2, .059, K0));
        occ.push([1, 5, [[(q.x - x0) * u, (q.y - y0) * u], [(q.x - x0) * u + c.C[0], (q.y - y0) * u + c.C[1]]]]);
      }
    }
    out.buf = R; return out;
  }
  // Wege, Gleise und Plaetze stehen nicht im Fahrnetz und kommen direkt aus der Kachel
  function extras(R, T, tx, ty, x0, y0, occ, tri) {
    const ox = tx * E, oy = ty * E; for (const f of T.transportation || []) {
      const c = f.p.class, kd = c === 'rail' || c === 'transit' ? 8 : c === 'track' ? 6 : c === 'path' ? /footway|pedestrian|cycleway|steps|platform/.test(f.p.subclass || '') ? 7 : 6 : -1; if (kd < 0 || f.p.brunnel === 'tunnel' || f.p.subclass === 'subway') continue; const hw = kd === 8 ? 1.7 : c === 'track' ? 1.35 : f.p.subclass === 'pedestrian' ? 2.6 : 1.05;
      if (f.type === 3) { for (const l of f.lines) if (l.length > 3) flat(R, l, ox, oy, x0, y0, .035, 7, tri); continue; }
      for (const l0 of f.lines) for (const l of clip(l0)) { let pa = -1, pb = -1, v = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = hyp(b[0] - a[0], b[1] - a[1]) * u; if (L < .2) continue; const mx = (a[0] + b[0]) / 2 + ox, my = (a[1] + b[1]) / 2 + oy; if (mx < x0 || mx >= x0 + CH || my < y0 || my >= y0 + CH) { pa = -1; v += L; continue; } const dx = (b[0] - a[0]) * u / L, dy = (b[1] - a[1]) * u / L, n = Math.ceil(L / 14); for (let k = pa < 0 ? 0 : 1; k <= n; k++) { const t = k / n, X = a[0] + (b[0] - a[0]) * t + ox, Y = a[1] + (b[1] - a[1]) * t + oy; const put = s => { const px = X - dy * s * hw / u, py = Y + dx * s * hw / u; return R.v((px - x0) * u, H(px, py) + .04, (py - y0) * u, 0, 1, 0, s * hw, v + L * t, hw, kd, 99, 99); }; const p = put(-1), q = put(1); if (pa >= 0) R.quad(pa, p, q, pb); pa = p; pb = q; } v += L; occ.push([0, hw + .5, [[(a[0] + ox - x0) * u, (a[1] + oy - y0) * u], [(b[0] + ox - x0) * u, (b[1] + oy - y0) * u]]]); } }
    }
  }
  function flat(R, l, ox, oy, x0, y0, o, kd, tri) { let mx = 0, my = 0; for (const p of l) { mx += p[0]; my += p[1]; } mx = mx / l.length + ox; my = my / l.length + oy; if (mx < x0 || mx >= x0 + CH || my < y0 || my >= y0 + CH) return; const c = l.slice(0, -1).map(p => ({ x: p[0] + ox, y: p[1] + oy })); const b = c.map(p => R.v((p.x - x0) * u, H(p.x, p.y) + o, (p.y - y0) * u, 0, 1, 0, (p.x - x0) * u, (p.y - y0) * u, 99, kd, 99, 99)); for (const t of tri(c, [])) R.tri(b[t[0]], b[t[1]], b[t[2]]); }
  return { build, extras, bridges, elev, forget() { info.clear(); chains.clear(); }, half, node };
}

// ---------- Haeuser ----------
// Ebenen der Fassadentextur: 0 Putz, 1 Fenster, 2 Fenster mit Laeden, 3 Altbau, 4 Balkontuer, 5 Buero, 6 Laden, 7 Haustuer, 8 Garage, 9 Blech, 10 Ziegeldach, 11 Flachdach
const BF = { position: 3, normal: 3, aT: 4, aC: 4 };   // aT: u, v, Ebene, Zufall; aC: Farbe + Hoehe ueber Grund
const WALL = [[.93, .90, .83], [.95, .94, .90], [.90, .84, .70], [.88, .87, .85], [.93, .86, .74], [.84, .76, .66], [.80, .82, .80], [.94, .88, .80], [.86, .70, .58], [.78, .80, .84]];
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
export function collect(T, tx, ty, u) {
  const out = [], land = [], ox = tx * E, oy = ty * E; for (const f of T.landuse || []) if (/industrial|commercial|retail/.test(f.p.class)) for (const l of f.lines) land.push(l);
  const isIn = (x, y) => land.some(p => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; });
  for (const f of T.building || []) { if (f.p.hide_3d || f.type !== 3) continue; let cur = null; for (const l of f.lines) { const r = l.slice(0, -1); if (r.length < 3) continue; const a = area(r); if (a > 0) { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } x /= r.length; y /= r.length; if (x < 0 || x >= E || y < 0 || y >= E) { cur = null; continue; } cur = { r: r.map(p => [p[0] + ox, p[1] + oy]), holes: [], a: a * u * u, x: x + ox, y: y + oy, h: f.p.render_height ?? 5, m: f.p.render_min_height || 0, col: f.p.colour, ind: isIn(x, y) }; if (cur.a > 7) out.push(cur); } else cur?.holes.push(r.map(p => [p[0] + ox, p[1] + oy])); } }
  // Bebauungsdichte im Umkreis: Innenstaedte haben mehr Stockwerke
  const cell = 250, g = new Map(), k = (x, y) => Math.floor(x / cell) * 1e6 + Math.floor(y / cell); for (const b of out) g.set(k(b.x, b.y), (g.get(k(b.x, b.y)) || 0) + b.a); for (const b of out) { let s = 0; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) s += g.get(k(b.x + i * cell, b.y + j * cell)) || 0; b.d = s / (9 * (cell * u) ** 2); }
  return out;
}
function obb(r) { let best = null; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = hyp(q[0] - p[0], q[1] - p[1]); if (l < 2) continue; const c = (q[0] - p[0]) / l, s = (q[1] - p[1]) / l; let a0 = 1e12, a1 = -1e12, b0 = 1e12, b1 = -1e12; for (const v of r) { const a = v[0] * c + v[1] * s, b = -v[0] * s + v[1] * c; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; } const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) best = { A, c, s, a0, a1, b0, b1 }; } return best; }
// Kraeftige Kalkfarben, wie sie in bayerischen Altstaedten ueblich sind (linear)
const OLDW = [[.80, .58, .24], [.86, .76, .50], [.78, .46, .30], [.84, .80, .70], [.58, .66, .50], [.80, .60, .50], [.88, .86, .80], [.52, .60, .68], [.74, .38, .24], [.86, .70, .38], [.82, .78, .62], [.68, .58, .44], [.88, .84, .74]];
export function buildHouse(R, b, x0, y0, u, H, roofCol, tri) {
  const rnd = s => hash(b.x, b.y, s), O = obb(b.r); if (!O) return null; const wA = (O.a1 - O.a0) * u, wB = (O.b1 - O.b0) * u, S = Math.min(wA, wB), Lg = Math.max(wA, wB), fit = b.a / (O.A * u * u || 1);
  // Hoehe: echte Angabe, sonst aus Grundflaeche, Dichte und Nutzung geschaetzt
  let h = b.h, est = b.h === 5 || b.h === 4; if (est) { h = b.a < 45 ? 2.5 : b.ind ? b.a > 900 ? 8.4 : 6.2 : b.a < 210 ? 5.6 + (b.d > .3 ? 2.9 * Math.round(rnd(1) * 1.4) : rnd(1) < .16 ? -2.6 : 0) : b.a < 900 ? 8.5 : 9.6; if (!b.ind && b.a > 60 && b.d > .36) h = Math.max(h, 8.5) + (rnd(2) > .45 ? 2.9 : 0); }
  const garage = b.a < 45 && h < 4, big = b.ind || b.a > 1500, gable = fit > .68 && S < 19 && S > 2.6 && h < 21 && !b.ind && b.a < 1400 && b.holes.length === 0 && b.m < 1 && (garage ? rnd(3) < .35 : S / Lg > .12), spire = h > 24 && b.a < 170 && b.m < 1;
  let g0 = 1e9; for (const p of b.r) g0 = Math.min(g0, H(p[0], p[1])); const y0h = g0 + (b.m || -.8), pitch = garage ? .3 : S > 12 ? .72 : .84, rh = gable ? Math.min(S / 2 * pitch, 7) : 0; const eave = Math.max(2.3, est || !gable ? h : h - rh * .6), top = g0 + eave;
  const wc = b.col && /^#/.test(b.col) ? [1, 3, 5].map(i => Math.min(1, parseInt(b.col.slice(i, i + 2), 16) / 255 + .06)) : (b.d > .3 ? OLDW : WALL)[Math.floor(rnd(4) * (b.d > .3 ? OLDW : WALL).length)].map(v => v * (.90 + rnd(5) * .12)); const fl = Math.max(1, Math.round(eave / 2.95)), seed = rnd(6); const old = b.d > .33, shop = old && b.a > 90 && rnd(7) < .5;
  const main = garage ? 0 : b.ind ? b.a > 700 ? 9 : 5 : big ? 5 : old ? (rnd(8) < .72 ? 3 : 1) : rnd(8) < .3 ? 2 : fl > 3 ? 4 : 1, X = p => (p[0] - x0) * u, Z = p => (p[1] - y0) * u;
  const wall = (p, q, i) => { const dx = X(q) - X(p), dz = Z(q) - Z(p), l = hyp(dx, dz); if (l < .15) return; const nx = dz / l, nz = -dx / l, bays = l < 1.9 ? 0 : Math.max(1, Math.round(l / (main === 9 ? 3 : main === 5 ? 3.2 : 2.9))); const col = [...wc]; const put = (yl, yh, layer, v0, v1, m) => { const e = [[p, yl, 0, v0], [q, yl, m, v0], [q, yh, m, v1], [p, yh, 0, v1]].map(([a, y, uu, vv]) => R.v(X(a), y, Z(a), nx, 0, nz, uu, vv, layer, seed, ...col, y - g0)); R.quad(...e); };
    if (!bays || garage) { put(y0h, top, garage && i === Math.floor(rnd(9) * b.r.length) && l > 2.2 && l < 7 ? 8 : 0, 0, garage ? 1 : fl, garage ? Math.max(1, Math.round(l / 3)) : 1); return; } const blind = hash(p[0] + q[0], p[1] + q[1]) < .1 && l < 9; const f1 = Math.min(eave, 3.05);
    if (b.m < 1) put(y0h, g0 + .35, 0, 0, .2, 1); const g1 = b.m < 1 ? g0 + .35 : y0h; if (fl === 1) put(g1, top, blind ? 0 : main, 0, 1, bays); else { put(g1, g0 + f1, blind ? 0 : shop ? 6 : main === 9 ? 9 : main, 0, 1, bays); put(g0 + f1, top, blind ? 0 : main, 0, Math.max(1, fl - 1), bays); }
    if (!shop && !blind && main !== 9 && l > 5 && b.m < 1 && i === Math.floor(rnd(10) * b.r.length)) { const c = .5 + (Math.floor(bays / 2) + .5) / bays - .5, w = 1.5 / l, A = [p[0] + (q[0] - p[0]) * (c - w), p[1] + (q[1] - p[1]) * (c - w)], B = [p[0] + (q[0] - p[0]) * (c + w), p[1] + (q[1] - p[1]) * (c + w)]; R.quad(...[[A, g0 - .3, 0, 0], [B, g0 - .3, 1, 0], [B, g0 + 3, 1, 1], [A, g0 + 3, 0, 1]].map(([a, y, uu, vv]) => R.v(X(a) + nx * .04, y, Z(a) + nz * .04, nx, 0, nz, uu, vv, 7, seed, ...col, y - g0))); }
  };
  for (const r of [b.r, ...b.holes]) for (let i = 0; i < r.length; i++) wall(r[i], r[(i + 1) % r.length], i);
  const rc = roofCol ? roofCol(b, O) : [.45, .22, .16], RV = (x, y, z, n, uu, vv, l) => R.v(x, y, z, ...n, uu, vv, l, seed, ...rc, 9);
  if (gable) {
    const al = wA >= wB, c = al ? O.c : -O.s, s = al ? O.s : O.c, a0 = al ? O.a0 : O.b0, a1 = al ? O.a1 : O.b1, b0 = al ? O.b0 : -O.a1, b1 = al ? O.b1 : -O.a0, cx = O => O, ov = garage ? .15 : .45 / u, ev = garage ? .1 : .5 / u, m = (b0 + b1) / 2, W = (b1 - b0) / 2 * u, sl = rh / W, L = (a1 - a0) * u; const P = (a, q) => [(a * c - q * s - x0) * u, (a * s + q * c - y0) * u];
    const hip = !garage && rnd(11) < .2 && L > S * 1.25 ? W / u * .9 : 0, ey = top - ev * u * sl, rid = top + rh; const nl = hyp(1, sl), len = hyp(W + ev * u, rh + ev * u * sl);
    for (const sd of [-1, 1]) { const q = sd < 0 ? b0 - ev : b1 + ev, A = P(a0 - ov, q), B = P(a1 + ov, q), C = P(a1 + ov - hip, m), Dd = P(a0 - ov + hip, m); const nx = (-s * sd) * sl / nl, nz = (c * sd) * sl / nl, n = [nx, 1 / nl, nz]; const e = [RV(A[0], ey, A[1], n, 0, 0, 10), RV(B[0], ey, B[1], n, L + ov * u * 2, 0, 10), RV(C[0], rid, C[1], n, L + ov * u * 2 - hip * u, len, 10), RV(Dd[0], rid, Dd[1], n, hip * u, len, 10)]; sd > 0 ? R.quad(e[0], e[3], e[2], e[1]) : R.quad(...e);
      // Traufe und Regenrinne
      const f = [sd * -s, 0, sd * c], t = [[A, ey - .16], [B, ey - .16], [B, ey + .03], [A, ey + .03]].map(([p, y]) => R.v(p[0], y, p[1], ...f, 0, 0, 0, seed, .32, .29, .27, 9)); R.quad(...t);
      if (!garage && S > 8 && L > 8 && rnd(12) < .5) { const nD = Math.max(1, Math.floor(L / 4.6)); for (let k = 0; k < nD; k++) { const at = a0 + (a1 - a0) * (k + .5) / nD, yb = top + rh * .22, qb = (sd < 0 ? b0 : b1) - sd * (rh * .22 / sl) / u, dh = 1.35, qe = qb - sd * (dh / sl) / u, dw = .62 / u; const p = [P(at - dw, qb), P(at + dw, qb), P(at + dw, qe), P(at - dw, qe)], fr = [[p[0], yb, 0, 0], [p[1], yb, 1, 0], [p[1], yb + dh, 1, 1], [p[0], yb + dh, 0, 1]].map(([a, y, uu, vv]) => R.v(a[0], y, a[1], ...f, uu, vv, 1, seed, .92, .9, .86, 9)); R.quad(...fr); const sidef = (a, b2, sg) => R.tri(...[[a, yb], [a, yb + dh], [b2, yb + dh]].map(([w, y]) => R.v(w[0], y, w[1], c * sg, 0, s * sg, 0, 0, 0, seed, .5, .46, .42, 9))); sidef(p[0], p[3], -1); sidef(p[1], p[2], 1); const o = .14 / u, tp = [P(at - dw - o, qb + sd * o), P(at + dw + o, qb + sd * o), P(at + dw + o, qe), P(at - dw - o, qe)]; R.quad(...tp.map((w, i) => RV(w[0], yb + dh + .03 + (i > 1 ? .12 : 0), w[1], [0, 1, 0], 0, 0, 0))); } } }
    for (const [e, sg] of [[a0, -1], [a1, 1]]) { if (hip) { const q = sg < 0 ? a0 - ov : a1 + ov, A = P(q, b0 - ev), B = P(q, b1 + ev), C = P(q - sg * hip, m), n = [c * sg * .64, .77, s * sg * .64]; R.tri(RV(A[0], ey, A[1], n, 0, 0, 10), RV(B[0], ey, B[1], n, S + 1, 0, 10), RV(C[0], rid, C[1], n, S / 2, len, 10)); continue; } const A = P(e, b0), B = P(e, b1), C = P(e, m), n = [c * sg, 0, s * sg]; R.tri(R.v(A[0], top, A[1], ...n, 0, 0, 0, seed, ...wc, eave), R.v(B[0], top, B[1], ...n, 1, 0, 0, seed, ...wc, eave), R.v(C[0], rid, C[1], ...n, .5, 1, 0, seed, ...wc, eave + rh)); if (rh > 2.6) { const w = .55 / u, yy = top + rh * .18, q = [P(e + sg * .03 / u, m - w), P(e + sg * .03 / u, m + w)]; R.quad(...[[q[0], yy, 0, 0], [q[1], yy, 1, 0], [q[1], yy + 1.45, 1, 1], [q[0], yy + 1.45, 0, 1]].map(([a, y, uu, vv]) => R.v(a[0], y, a[1], ...n, uu, vv, 1, seed, ...wc, eave))); } }
    if (!garage && rnd(13) < .8) box(P(a0 + (a1 - a0) * (.25 + rnd(14) * .5), m + (rnd(15) - .5) * .3 * (b1 - b0)), .32, rid - .9, rid + .75, [.42, .27, .22]);
  } else if (spire) { const c = [(b.x - x0) * u, (b.y - y0) * u]; for (let i = 0; i < b.r.length; i++) { const p = b.r[i], q = b.r[(i + 1) % b.r.length], n = [Z(q) - Z(p), S * .3, X(p) - X(q)], l = hyp(...n); R.tri(...[[X(p), top, Z(p), 0], [X(q), top, Z(q), 0], [c[0], top + S * 1.7, c[1], 9]].map(([x, y, z, v], k) => R.v(x, y, z, n[0] / l, n[1] / l, n[2] / l, k, v, 10, seed, .30, .36, .33, 9))); } }
  else { const c = b.r.map(p => ({ x: p[0], y: p[1] })), hs = b.holes.map(q => q.map(p => ({ x: p[0], y: p[1] }))), all = [c, ...hs].flat(), fr = b.a > 60 ? -.35 : 0; const base = all.map(p => RV((p.x - x0) * u, top + fr, (p.y - y0) * u, [0, 1, 0], (p.x - x0) * u, (p.y - y0) * u, 11)); for (const t of tri(c, hs)) R.tri(base[t[0]], base[t[1]], base[t[2]]); if (b.a > 500) for (let i = 0; i < 3; i++) box([(O.c * (O.a0 + (O.a1 - O.a0) * (.25 + rnd(20 + i) * .5)) - O.s * (O.b0 + (O.b1 - O.b0) * (.3 + rnd(24 + i) * .4)) - x0) * u, (O.s * (O.a0 + (O.a1 - O.a0) * (.25 + rnd(20 + i) * .5)) + O.c * (O.b0 + (O.b1 - O.b0) * (.3 + rnd(24 + i) * .4)) - y0) * u], .8 + rnd(28 + i), top - .4, top + 1.3, [.62, .63, .64]); }
  function box(p, r, yl, yh, col) { const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c2]) => [p[0] + (a * O.c - c2 * O.s) * r, p[1] + (a * O.s + c2 * O.c) * r]); for (let i = 0; i < 4; i++) { const a = k[i], c2 = k[(i + 1) % 4], n = [c2[1] - a[1], 0, a[0] - c2[0]], l = hyp(...n); R.quad(...[[a, yl], [c2, yl], [c2, yh], [a, yh]].map(([w, y]) => R.v(w[0], y, w[1], n[0] / l, 0, n[2] / l, 0, 0, 0, seed, ...col, 9))); } R.quad(...[3, 2, 1, 0].map(i => R.v(k[i][0], yh, k[i][1], 0, 1, 0, 0, 0, 0, seed, col[0] * .6, col[1] * .6, col[2] * .6, 9))); }
  return { top: top + rh };
}
export const newHouses = () => new Buf(BF);
// Boden als Gitter
export function buildGround(x0, y0, u, H, size = CH, n = 16) { const R = new Buf({ position: 3, normal: 3, uv: 2 }), s = size / n; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const X = x0 + i * s, Y = y0 + j * s, d = 20, gx = (H(X + d, Y) - H(X - d, Y)) / (2 * d * u), gz = (H(X, Y + d) - H(X, Y - d)) / (2 * d * u), l = hyp(gx, 1, gz); R.v(i * s * u, H(X, Y), j * s * u, -gx / l, 1 / l, -gz / l, i / n, 1 - j / n); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; R.quad(a, a + n + 1, a + n + 2, a + 1); } return R; }
