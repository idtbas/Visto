// Kleine Geometrie auf der Erdkugel.
const D = Math.PI / 180, R = 6371008.8;
export const dist = (a, b) => { const x = (b[0] - a[0]) * D * Math.cos((a[1] + b[1]) / 2 * D), y = (b[1] - a[1]) * D; return Math.hypot(x, y) * R; };
export const bearing = (a, b) => { const x = (b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * D), y = b[1] - a[1]; return (Math.atan2(x, y) / D + 360) % 360; };
export const move = (p, brg, m) => [p[0] + Math.sin(brg * D) * m / (R * D * Math.cos(p[1] * D)), p[1] + Math.cos(brg * D) * m / (R * D)];
export const angDiff = (a, b) => ((b - a + 540) % 360) - 180;
export const cumulate = c => { const o = new Float64Array(c.length); for (let i = 1; i < c.length; i++) o[i] = o[i - 1] + dist(c[i - 1], c[i]); return o; };
export function index(cum, m) { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const k = (lo + hi) >> 1; cum[k] <= m ? (lo = k) : (hi = k); } return lo; }
export function at(c, cum, m) {
  m = Math.max(0, Math.min(cum[cum.length - 1], m)); const i = index(cum, m), l = cum[i + 1] - cum[i] || 1, f = (m - cum[i]) / l; const a = c[i], b = c[i + 1] || a;
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], b: bearing(a, b), i };
}
// Heading, das vor und hinter Knicken weich ueberblendet
export function smoothBearing(c, cum, m, w = 9) { const a = at(c, cum, m - w).p, b = at(c, cum, m + w).p; return dist(a, b) < .5 ? at(c, cum, m).b : bearing(a, b); }
export function nearest(c, cum, p) { let best = [1e9, 0]; for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], k = Math.cos(p[1] * D); const ax = (a[0] - p[0]) * k, ay = a[1] - p[1], bx = (b[0] - p[0]) * k, by = b[1] - p[1]; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1e-12))); const d = Math.hypot(ax + dx * t, ay + dy * t) * D * R; if (d < best[0]) best = [d, cum[i] + (cum[i + 1] - cum[i]) * t]; } return { d: best[0], m: best[1] }; }
export const slice = (c, cum, m) => { const { p, i } = at(c, cum, m); return [p, ...c.slice(i + 1)]; };
