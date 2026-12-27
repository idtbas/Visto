// Erzeugt assets/car.bin: halbe Karosserie als Netz aus einer Distanzfunktion (Surface Nets).
// Aufruf: node tools/build-car.mjs   ·   Einheiten: Meter, x = Laenge (vorn negativ), y = hoch, z = Breite
import { writeFileSync } from 'node:fs';

const cr = (pts, n = 10) => { // Catmull-Rom, geschlossen; Punkte mit drittem Wert 1 sind Ecken
  const out = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const [p0, p1, p2, p3] = [pts[(i - 1 + N) % N], pts[i], pts[(i + 1) % N], pts[(i + 2) % N]];
    const a = p1[2] ? p1 : p0, d = p2[2] ? p2 : p3;
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * p1[j] + (p2[j] - a[j]) * t + (2 * a[j] - 5 * p1[j] + 4 * p2[j] - d[j]) * t2 + (3 * p1[j] - a[j] - 3 * p2[j] + d[j]) * t3))); }
  }
  return out;
};
const polySdf = poly => { const N = poly.length; return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = N - 1; i < N; j = i++) { const ex = poly[j][0] - poly[i][0], ey = poly[j][1] - poly[i][1], wx = x - poly[i][0], wy = y - poly[i][1]; const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))); const bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const a = y >= poly[i][1], b = y < poly[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * Math.sqrt(d); }; };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
const smin = (a, b, k) => -smax(-a, -b, k);
const lin = (tab, x) => { if (x <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; const t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return tab.at(-1)[1]; };
const smoothTab = (tab, r) => { const lo = tab[0][0] - .1, n = 700, st = (tab.at(-1)[0] + .1 - lo) / n, v = []; for (let i = 0; i <= n; i++) { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-k * k / 6); s += lin(tab, lo + i * st + k * r / 4) * g; w += g; } v.push(s / w); } return x => { const f = Math.max(0, Math.min(n - 1e-6, (x - lo) / st)), i = f | 0; return v[i] + (v[i + 1] - v[i]) * (f - i); }; };

const XF = -1.545, XR = 1.355;
// Seitenansicht Unterbau
const LOW = polySdf(cr([[-2.33, .225, 1], [-2.395, .29], [-2.415, .42], [-2.412, .55], [-2.385, .655], [-2.315, .728], [-2.16, .782], [-1.9, .842], [-1.6, .895], [-1.2, .955], [-.9, .978], [0, .982], [1, .99], [1.8, .998], [2.24, .995], [2.36, .968], [2.395, .895], [2.38, .76], [2.415, .62], [2.40, .42], [2.33, .27], [2.24, .225, 1]], 8));
// Dachaufbau
const TOP = polySdf(cr([[-1.32, .87, 1], [-1.10, .975], [-.72, 1.18], [-.38, 1.352], [-.12, 1.424], [.22, 1.450], [.62, 1.446], [1.1, 1.412], [1.6, 1.352], [2.05, 1.276, 1], [2.07, 1.250, 1], [2.225, 1.10], [2.335, .965], [2.29, .87, 1]], 8));
const sec = smoothTab([[.2, .845], [.27, .878], [.33, .902], [.41, .905], [.50, .908], [.60, .919], [.70, .928], [.775, .927], [.815, .904], [.89, .862], [.98, .806], [1.1, .765]], .020);
const greenW = smoothTab([[.85, .845], [.99, .800], [1.10, .756], [1.25, .684], [1.38, .612], [1.44, .570], [1.55, .45]], .02);
const planLow = smoothTab([[-2.45, .90], [-2.2, .955], [-1.9, .985], [-1.5, .997], [-.8, .992], [0, 1], [1.4, 1], [1.9, .985], [2.2, .955], [2.45, .91]], .2);
const planTop = smoothTab([[-1.3, 1.02], [-.4, 1], [.5, 1], [1.2, .975], [1.8, .925], [2.35, .86]], .2);

function sdf(x, y, z) {
  const a = Math.abs(z);
  // Bug und Heck in der Draufsicht gerundet
  const q = a / .93, nose = (.21 * q ** 2.1 + .27 * q ** 6) * ss(-1.05, -2.3, x), tail = (.10 * q ** 2.3 + .18 * q ** 7) * ss(1.45, 2.35, x);
  // Haube mit zwei Sicken
  let yy = y + .045 * (a / .85) ** 2 * ss(-1.0, -1.3, x) * ss(.7, .85, y);
  const ridge = .50 + .10 * ss(-2.2, -1.2, x); yy -= .012 * ss(-1.02, -1.25, x) * ss(-2.28, -1.95, x) * ss(ridge + .035, ridge - .035, a);
  let d1 = LOW(x - nose + tail, yy);
  const bl = (c, w) => Math.exp(-(((x - c) / w) ** 2)) * ss(.36, .56, y) * ss(.93, .74, y);
  const w = sec(y - .028 * ss(-2.2, 2.2, x)) * planLow(x) + .022 * bl(XF, .43) + .026 * bl(XR, .46) - .012 * ss(.36, .42, y) * ss(.58, .47, y) * ss(XF + .4, XF + .75, x) * ss(XR - .4, XR - .75, x);
  // Vertiefungen vorn: Grill, seitliche Lufteinlaesse, untere Oeffnung
  if (x < -1.7) {
    const g = ss(.0, .022, Math.min(.555 - .10 * ss(.52, .36, y) - .05 * ss(.60, .665, y) - a, .660 - y, y - .358)); d1 += .030 * g;
    const s = ss(0, .02, Math.min(a - .650 + .03 * ss(.5, .3, y), .835 - a, .515 - y, y - .275)); d1 += .038 * s;
    const lo = ss(0, .02, Math.min(.60 - a, .315 - y, y - .24)); d1 += .025 * lo;
    d1 -= .010 * ss(.02, .0, Math.abs(y - .335)) * ss(.64, .60, a);
  }
  if (x > 1.9) { // Kennzeichenmulde, Lichtband, Diffusor
    d1 += .022 * ss(0, .025, Math.min(.31 - a, .70 - y, y - .545));
    d1 -= .012 * ss(0, .03, Math.min(y - .805, .895 - y));
    d1 += .035 * ss(0, .03, Math.min(.56 - a, .36 - y));
  }
  const lowB = smax(d1, a - w, .085);
  // Aufbau
  const gy = y + .030 * (a / .6) ** 2, gx = x - .20 * (a / .72) ** 2 * ss(.1, -.5, x) + .09 * (a / .62) ** 2.4 * ss(1.4, 2.2, x);
  const gr = smax(TOP(gx, gy), (a - greenW(y) * planTop(x)) * .93, .075);
  return smin(lowB, gr, .045);
}

// ---- Surface Nets ----
const H = .0205, x0 = -2.50, y0 = .16, z0 = -H * 1.5, nx = Math.ceil(5.0 / H), ny = Math.ceil(1.36 / H), nz = Math.ceil(1.06 / H) + 2;
const V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = sdf(x0 + i * H, y0 + j * H, z0 + k * H);
const vert = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [];
const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const grad = (x, y, z) => { const e = .0022, g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map(v => v / l); };
for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const v = C.map(c => V[id(i + c[0], j + c[1], k + c[2])]); let neg = 0; for (const q of v) neg += q < 0; if (!neg || neg === 8) continue;
  let s = [0, 0, 0], n = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) s[q] += C[a][q] + (C[b][q] - C[a][q]) * t; n++; }
  let p = [x0 + (i + s[0] / n) * H, y0 + (j + s[1] / n) * H, z0 + (k + s[2] / n) * H];
  for (let it = 0; it < 3; it++) { const g = grad(...p), d = sdf(...p); p = p.map((c, q) => c - g[q] * d * .8); }
  if (p[2] < 0 && p[2] > -H) p[2] = p[2] * .0; if (k === 0 || p[2] < 0) p[2] = 0;
  vert[id(i, j, k)] = P.length; P.push(p); const g = grad(p[0], p[1], Math.max(p[2], 0)); if (p[2] === 0) { g[2] = 0; const l = Math.hypot(...g); N.push(g.map(v => v / l)); } else N.push(g);
}
const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if ([a, b, c, d].every(q => P[q][2] === 0)) return; f ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const a = V[id(i, j, k)] < 0;
  if (a !== V[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j - 1, k)], vert[id(i, j, k)], !a);
  if (a !== V[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], a);
  if (a !== V[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i - 1, j, k)], vert[id(i, j, k)], !a);
}
// nur benutzte Ecken schreiben
const map = new Map(), pos = [], nor = [], idx = []; for (const i of I) { if (!map.has(i)) { map.set(i, map.size); pos.push(...P[i].map(v => Math.round(v * 12000))); nor.push(...N[i].map(v => Math.round(v * 127)), 0); } idx.push(map.get(i)); }
if (map.size > 65535) throw new Error('zu viele Ecken');
const head = new Uint32Array([map.size, idx.length]), buf = Buffer.concat([Buffer.from(head.buffer), Buffer.from(new Int16Array(pos).buffer), Buffer.from(new Int8Array(nor).buffer), Buffer.alloc((4 - (pos.length * 2 + nor.length) % 4) % 4), Buffer.from(new Uint16Array(idx).buffer)]);
writeFileSync(new URL('../assets/car.bin', import.meta.url), buf); console.log('Ecken', map.size, 'Dreiecke', idx.length / 3, 'Bytes', buf.length);
