// Wie oft muss der Anatomie-Kern eine Figur zuruecknehmen, wie lange rechnet er, und wie viel vom Wunsch bleibt? node notbremse.mjs Anzahl
import { pres, defaults, SLIDERS, rnd } from './anat.mjs'; import { natural, stat } from '../../docs/karada/js/harmonie.js';
const N = +process.argv[2] || 40;
for (const b of ['f', 'm']) for (const [nm, st] of [['sanft', .3], ['mittel', .6], ['extrem', 1]]) for (const chibi of [0, 30, 50, 60, 80, 100]) {
  const S = SLIDERS.filter((s) => !['haare', 'physik'].includes(s.group) && (!s.base || s.base === b) && !['chibi', 'height'].includes(s.id)), T = []; let hart = stat.hart, soll = 0, ist = 0;
  for (let i = 0; i < N; i++) { const r = rnd(i * 7 + chibi + 3), q = { ...defaults(), base: b, chibi }; for (const s of S) q[s.id] = s.def + (r() < .5 ? s.min - s.def : s.max - s.def) * r() * st; const w = Array.from({ length: 8 }, (_, k) => +(k === i % 6)), t = performance.now(), z = natural(q, pres[b], w).q; T.push(performance.now() - t); for (const s of S) { soll += Math.abs(q[s.id] - s.def); ist += Math.abs(z[s.id] - s.def); } }
  T.sort((x, y) => x - y); hart = stat.hart - hart; console.log(b, nm.padEnd(6), 'chibi', String(chibi).padStart(3), ' zurueckgenommen', hart + '/' + N, ' Zeit', T[N >> 1].toFixed(0), 'max', T[N - 1].toFixed(0), 'ms  erhalten', (ist / soll * 100).toFixed(0) + ' %');
}
