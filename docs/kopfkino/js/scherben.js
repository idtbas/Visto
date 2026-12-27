// Porzellan: Der Kopf besteht unsichtbar aus rund 130 Scherben mit Bruchkanten. Jede hängt an einer Feder und spürt dieselben Kräfte wie der echte Kopf.
import * as T from './three.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const zufall = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Netz entlang der Bruchlinien auftrennen. aussen: Zahl der Einträge in tri, die zur Haut gehören */
export function zerteile(P, map, tri, aussen, n = 130) {
  const R = zufall(7), F = tri.length / 3, m = new Float32Array(F * 3); for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) m[f * 3 + c] += P[map[tri[f * 3 + k]] * 3 + c] / 3;
  // Keime weit verteilt auf der Haut, etwas unregelmäßig
  const D = new Float32Array(aussen / 3).fill(1e9), keim = []; let i = 2000; while (keim.length < n) { const x = m[i * 3], y = m[i * 3 + 1], z = m[i * 3 + 2]; keim.push([x, y, z, .75 + R() * .5]); let b = 0; for (let f = 0; f < D.length; f++) { const d = (m[f * 3] - x) ** 2 + (m[f * 3 + 1] - y) ** 2 + (m[f * 3 + 2] - z) ** 2; if (d < D[f]) D[f] = d; const w = D[f] * (.55 + .45 * Math.sin(f * 12.9898) ** 2); if (w > b) { b = w; i = f; } } }
  const wem = new Uint8Array(F); for (let f = 0; f < F; f++) { const x = m[f * 3], y = m[f * 3 + 1], z = m[f * 3 + 2], u = x + .5 * Math.sin(y * 2.1 + z) + .22 * Math.sin(z * 5.3), v = y + .5 * Math.sin(z * 1.9 + x) + .22 * Math.sin(x * 4.7), w = z + .5 * Math.sin(x * 2.3 + y) + .22 * Math.sin(y * 5.9); let b = 1e9; for (let k = 0; k < n; k++) { const q = keim[k], d = ((u - q[0]) ** 2 + (v - q[1]) ** 2 + (w - q[2]) ** 2) * q[3]; if (d < b) { b = d; wem[f] = k; } } }
  // Zacken weg: ein Dreieck, dessen Nachbarn überwiegend woanders hingehören, wechselt mit. Dazu die Bruchlinie glätten: G zieht Randpunkte auf eine weiche Kurve, sobald sich die Scherbe löst
  const FA = aussen / 3, nb = new Int32Array(FA * 3).fill(-1); { const e = new Map(); for (let f = 0; f < FA; f++) for (let k = 0; k < 3; k++) { const a = map[tri[f * 3 + k]], b = map[tri[f * 3 + (k + 1) % 3]], s = a < b ? a * 65536 + b : b * 65536 + a, o = e.get(s); if (o !== undefined) { nb[f * 3 + k] = Math.floor(o / 3); nb[o] = f; } else e.set(s, f * 3 + k); } }
  for (let r = 0; r < 4; r++) for (let f = 0; f < FA; f++) { const a = nb[f * 3], b = nb[f * 3 + 1], c = nb[f * 3 + 2], A = a < 0 ? -1 : wem[a], B = b < 0 ? -1 : wem[b], C = c < 0 ? -1 : wem[c], w = wem[f]; if (A >= 0 && A !== w && (A === B || A === C)) wem[f] = A; else if (B >= 0 && B !== w && B === C) wem[f] = B; }
  const G = new Float32Array(P.length), rn = new Map(); for (let f = 0; f < FA; f++) for (let k = 0; k < 3; k++) { const o = nb[f * 3 + k]; if (o <= f || wem[o] === wem[f]) continue; const a = map[tri[f * 3 + k]], b = map[tri[f * 3 + (k + 1) % 3]]; (rn.get(a) || rn.set(a, []).get(a)).push(b); (rn.get(b) || rn.set(b, []).get(b)).push(a); }
  for (let r = 0; r < 9; r++) { const neu = []; for (const [p, l] of rn) { const v = [0, 0, 0]; for (const q of l) for (let c = 0; c < 3; c++) v[c] += (P[q * 3 + c] + G[q * 3 + c]) / l.length; neu.push([p, v]); } for (const [p, v] of neu) for (let c = 0; c < 3; c++) G[p * 3 + c] += (v[c] - P[p * 3 + c] - G[p * 3 + c]) * .6; }
  // Ecken, die zu mehreren Scherben gehören, verdoppeln
  const neu = new Map(), alt = [], S = [], idx = new Uint16Array(tri.length); for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) { const c = tri[f * 3 + k], s = c * 256 + wem[f]; let j = neu.get(s); if (j === undefined) { j = alt.length; neu.set(s, j); alt.push(c); S.push(wem[f]); } idx[f * 3 + k] = j; }
  // Bruchkanten: Streifen von der Haut nach innen
  const kante = new Map(); for (let f = 0; f < aussen / 3; f++) for (let k = 0; k < 3; k++) { const a = map[tri[f * 3 + k]], b = map[tri[f * 3 + (k + 1) % 3]], s = a < b ? a * 65536 + b : b * 65536 + a, e = kante.get(s); if (e) e.push(f, a, b); else kante.set(s, [f, a, b]); }
  const rm = [], rs = [], ri = [], rt = [], rv = new Map(), eck = (p, s, t) => { const k = (p * 256 + s) * 2 + t; let j = rv.get(k); if (j === undefined) { j = rm.length; rv.set(k, j); rm.push(p); rs.push(s); ri.push(t); } return j; };
  for (const e of kante.values()) if (e.length === 6 && wem[e[0]] !== wem[e[3]]) for (const o of [0, 3]) { const s = wem[e[o]], a = eck(e[o + 1], s, 0), b = eck(e[o + 2], s, 0), c = eck(e[o + 1], s, 1), d = eck(e[o + 2], s, 1); rt.push(a, c, b, b, c, d); }
  const Z = new Float32Array(n * 3), N = new Float32Array(n); for (let f = 0; f < aussen / 3; f++) { const s = wem[f]; N[s]++; for (let c = 0; c < 3; c++) Z[s * 3 + c] += m[f * 3 + c]; } for (let s = 0; s < n; s++) for (let c = 0; c < 3; c++) Z[s * 3 + c] /= N[s] || 1;
  return { n, G, alt, S: Float32Array.from(S), idx, Z, rand: { map: Uint32Array.from(rm), S: Float32Array.from(rs), I: Float32Array.from(ri), idx: rm.length > 65535 ? Uint32Array.from(rt) : Uint16Array.from(rt) } };
}

export class Scherben {
  constructor(n, Z) {
    this.n = n; this.Z = Z; this.x = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.w = new Float32Array(n * 3); this.los = new Float32Array(n); this.ziel = new Float32Array(n * 3); const R = zufall(3); this.R = Float32Array.from({ length: n * 4 }, () => R() * 2 - 1); this.fest = Float32Array.from({ length: n }, (_, i) => 1 - ss(-10.5, -7.5, Z[i * 3 + 1])); this.M = [0, 2.5, -.5]; this.weg = 0; this.t = 0; this.offen = 0; this.wucht = 0;
    this.D = new Float32Array(n * 4 * 3); this.tex = new T.DataTexture(this.D, n, 3, T.RGBAFormat, T.FloatType); for (let i = 0; i < n; i++) { this.D.set([Z[i * 3], Z[i * 3 + 1], Z[i * 3 + 2], 0], (n * 2 + i) * 4); } this.schreibe();
  }
  /** Scherben um den Punkt p lösen und wegstoßen; r Reichweite in cm */
  stoss(p, kraft, r = 99, lose = 1) { const { n, Z, R } = this; for (let i = 0; i < n; i++) { const j = i * 3, dx = Z[j] - p[0], dy = Z[j + 1] - p[1], dz = Z[j + 2] - p[2], d = Math.hypot(dx, dy, dz) || 1, w = Math.exp(-((d / r) ** 2)) * (1 - this.fest[i]); if (w < .05) continue; this.los[i] = Math.max(this.los[i], lose * w); const f = kraft * w * (.75 + .45 * R[i * 4 + 3]), nah = r < 90, ax = nah ? Z[j] - this.M[0] : dx, ay = nah ? Z[j + 1] - this.M[1] : dy, az = nah ? Z[j + 2] - this.M[2] : dz, l = Math.hypot(ax, ay, az) || 1; this.v[j] += ax / l * f + R[i * 4] * f * .25; this.v[j + 1] += ay / l * f + R[i * 4 + 1] * f * .25; this.v[j + 2] += az / l * f + R[i * 4 + 2] * f * .25; for (let c = 0; c < 3; c++) this.w[j + c] += R[i * 4 + ((c + 1) & 3)] * f * .045; } this.offen = Math.max(this.offen, .01); }
  platzen(k = 1) { this.stoss(this.M, 85 + 95 * k, 99, .55 + .45 * k); }
  /** w Drehrate des Kopfes, a Beschleunigung in cm/s², beides in Kopfachsen; aus: AirPods sind draußen */
  schritt(dt, w, a, aus) {
    this.t += dt; this.weg += ((aus ? 1 : 0) - this.weg) * (1 - Math.exp(-dt * (aus ? 1.6 : 6))); const W = Math.hypot(...w); if (this.weg < .004 && !this.offen) return false; const { n, x, v, o, los, Z, R, M } = this, h = Math.min(dt, .04) / 3, ruhig = W < 4; let auf = 0;
    for (let i = 0; i < n; i++) {
      const j = i * 3, F = this.fest[i]; if (aus) los[i] = Math.max(los[i], this.weg * (1 - F)); else if (ruhig) los[i] = Math.max(0, los[i] - dt * (.75 + .35 * R[i * 4])); const L = los[i], K = 34 + 1500 * (1 - L) ** 4, D = 7.5 + 62 * (1 - L) ** 2, rx = Z[j] - M[0], ry = Z[j + 1] - M[1], rz = Z[j + 2] - M[2], rl = Math.hypot(rx, ry, rz) || 1, s = this.weg * (1 - F) * (2.6 + 2.2 * R[i * 4 + 3]), zx = rx / rl * s + Math.sin(this.t * .7 + i) * s * .13, zy = ry / rl * s + Math.sin(this.t * .55 + i * 2.1) * s * .22, zz = rz / rl * s + Math.cos(this.t * .6 + i * 1.3) * s * .13;
      // Fliehkraft und Trägheit wirken nur auf lose Scherben
      const px = Z[j] + x[j] - M[0], py = Z[j + 1] + x[j + 1] - M[1], pz = Z[j + 2] + x[j + 2] - M[2], wr = w[0] * px + w[1] * py + w[2] * pz, W2 = Math.min(W * W, 90), kf = W > 1e-3 ? W2 / (W * W) : 0, fx = L * ((px * W * W - w[0] * wr) * kf - a[0] * .5), fy = L * ((py * W * W - w[1] * wr) * kf - a[1] * .5), fz = L * ((pz * W * W - w[2] * wr) * kf - a[2] * .5);
      for (let q = 0; q < 3; q++) { v[j] += (fx - K * (x[j] - zx) - D * v[j]) * h; v[j + 1] += (fy - K * (x[j + 1] - zy) - D * v[j + 1]) * h; v[j + 2] += (fz - K * (x[j + 2] - zz) - D * v[j + 2]) * h; for (let c = 0; c < 3; c++) { x[j + c] += v[j + c] * h; this.w[j + c] += (-K * (o[j + c] - R[i * 4 + c] * s * .09) - D * this.w[j + c]) * h; o[j + c] += this.w[j + c] * h; } }
      auf = Math.max(auf, Math.hypot(x[j], x[j + 1], x[j + 2]));
    }
    this.offen = auf; const zu = auf < .02 && this.weg < .01 && !los.some((l) => l > .02); if (zu) { x.fill(0); v.fill(0); o.fill(0); this.w.fill(0); los.fill(0); this.weg = 0; this.offen = 0; } this.schreibe(); return zu;
  }
  schreibe() { const { n, x, o, D } = this; for (let i = 0; i < n; i++) { const j = i * 3, a = i * 4, b = (n + i) * 4, l = Math.hypot(o[j], o[j + 1], o[j + 2]), s = l > 1e-5 ? Math.sin(l / 2) / l : .5; D[a] = x[j]; D[a + 1] = x[j + 1]; D[a + 2] = x[j + 2]; D[a + 3] = Math.hypot(x[j], x[j + 1], x[j + 2]); D[b] = o[j] * s; D[b + 1] = o[j + 1] * s; D[b + 2] = o[j + 2] * s; D[b + 3] = Math.cos(l / 2); } this.tex.needsUpdate = true; }
}
