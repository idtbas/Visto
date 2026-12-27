// Weiche Bewegung fuer Karten: der Rechner meldet die Position 20-mal je Sekunde, gezeichnet wird mit jedem Bild.
// Dazwischen wird mit Tempo und Gierrate vorausgerechnet; Abweichungen laufen unmerklich ein.
import { get, on } from './store.js';
import { move, dist, angDiff } from './geo.js';
const S = { p: null, h: 0, v: 0, y: 0, at: 0, T: null, last: 0 };
let armed = false;
function arm() { armed = true; on(['nav.pos', 'nav.vel'], () => { S.T = { p: get('nav.pos'), h: get('nav.heading'), v: get('nav.vel'), y: get('nav.yaw'), t: performance.now() }; }); on('nav.heading', () => { if (S.T) S.T.h = get('nav.heading'); }); }
/** Pose zum Zeitpunkt des Bildes: { p, h (Fahrtrichtung), v (m/s), y (Grad/s) } */
export function pose(now = performance.now()) {
  if (!armed) arm(); const T = S.T; if (!S.p || dist(S.p, T.p) > 150) { S.p = [...T.p]; S.h = T.h; S.v = T.v; S.y = 0; S.last = now; return S; }
  const dt = Math.min(.6, (now - S.last) / 1000); if (dt <= 0) return S; S.last = now; const age = Math.min(.6, Math.max(0, (now - T.t) / 1000));
  S.v += (T.v - S.v) * (1 - Math.exp(-dt / .07)); S.y += (T.y - S.y) * (1 - Math.exp(-dt / .09)); S.h = (S.h + S.y * dt + 360) % 360; if (S.v) S.p = move(S.p, S.h, S.v * dt);
  const th = T.h + T.y * age, tp = T.v ? move(T.p, T.h + T.y * age / 2, T.v * age) : T.p, k = 1 - Math.exp(-dt / .22); S.h = (S.h + angDiff(S.h, th) * k + 360) % 360; S.p = [S.p[0] + (tp[0] - S.p[0]) * k, S.p[1] + (tp[1] - S.p[1]) * k]; return S;
}
