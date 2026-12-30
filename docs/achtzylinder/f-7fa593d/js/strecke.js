// Der Rundkurs: Stützpunkte in Metern, daraus alle zwei Meter Ort und höchste Geschwindigkeit. Fährt der Motor selbst, hält er sich daran.
const ECKEN = [[-170, -92], [-90, -96], [0, -97], [90, -96], [165, -90], [208, -66], [219, -28], [196, 4], [152, 10], [112, -6], [74, -22], [34, -16], [14, 16], [30, 52], [66, 72], [86, 98], [64, 122], [24, 118], [-24, 100], [-76, 96], [-120, 112], [-160, 108], [-176, 78], [-158, 50], [-120, 36], [-98, 10], [-116, -20], [-158, -30], [-204, -34], [-226, -58], [-208, -84]];
export const ORTE = [['Zielgerade', { mx: 20, my: -106, mz: 1.6, dreh: 90 }], ['Erste Kurve', { mx: 233, my: -52, mz: 1.6, dreh: 180 }], ['Schikane', { mx: 88, my: 10, mz: 1.6, dreh: -90 }], ['Haarnadel', { mx: 97, my: 118, mz: 1.6, dreh: -160 }], ['Tribüne in der Mitte', { mx: -40, my: 20, mz: 5, dreh: 0 }]];
export const MEILE = [['Startlinie', { mx: -3.2, my: -3.2, mz: 1.5, dreh: 0 }], ['Nach 100 m', { mx: 100, my: -4, mz: 1.5, dreh: 90 }], ['Im Ziel', { mx: 402, my: -5, mz: 1.5, dreh: 90 }]];
const DS = 2;
export const pfad = (() => { // geglättete Kurve durch die Stützpunkte, danach gleiche Abstände
  const n = ECKEN.length, p = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => ECKEN[(i + k + n) % n]); for (let j = 0; j < 40; j++) { const t = j/40; p.push([0, 1].map(k => .5*(2*b[k] + (c[k] - a[k])*t + (2*a[k] - 5*b[k] + 4*c[k] - d[k])*t*t + (3*b[k] - a[k] - 3*c[k] + d[k])*t*t*t))); } }
  let L = 0; const s = p.map((q, i) => { const v = L, r = p[(i + 1) % p.length]; L += Math.hypot(r[0] - q[0], r[1] - q[1]); return v; }), m = Math.round(L/DS); let o = [], k = 0; for (let i = 0; i < m; i++) { const z = i*L/m; while (k + 1 < s.length && s[k+1] <= z) k++; const e = k + 1 < s.length ? s[k+1] : L, t = (z - s[k])/(e - s[k]), q = p[k], r = p[(k + 1) % p.length]; o.push([q[0] + (r[0] - q[0])*t, q[1] + (r[1] - q[1])*t]); }
  for (let g = 0; g < 60; g++) o = o.map((q, i) => { const a = o[(i + m - 1) % m], b = o[(i + 1) % m]; return [q[0]*.5 + (a[0] + b[0])*.25, q[1]*.5 + (a[1] + b[1])*.25]; }); return o; })();
export const runde = pfad.reduce((s, q, i) => { const r = pfad[(i + 1) % pfad.length]; return s + Math.hypot(r[0] - q[0], r[1] - q[1]); }, 0);
export function bahn(griff = 1.15) { // Tempo aus dem Kurvenradius, rückwärts mit dem Bremsweg abgeglichen
  const n = pfad.length, ds = runde/n, v = pfad.map((q, i) => { const a = pfad[(i + n - 4) % n], b = pfad[(i + 4) % n], [x1, y1, x2, y2] = [q[0] - a[0], q[1] - a[1], b[0] - q[0], b[1] - q[1]], k = Math.abs(Math.atan2(x1*y2 - y1*x2, x1*x2 + y1*y2))/((Math.hypot(x1, y1) + Math.hypot(x2, y2))/2); return Math.min(95, Math.sqrt(griff*9.81/Math.max(k, 1e-4))); });
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n]**2 + 2*7.2*ds));
  const f = new Float32Array(2 + 3*n); f[0] = n; f[1] = ds; pfad.forEach((q, i) => f.set([q[0], q[1], v[i]], 2 + 3*i)); return f;
}
