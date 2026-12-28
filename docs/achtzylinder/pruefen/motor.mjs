// Prüft den Rechenkern ohne Browser: Drehmoment, Leerlauf, Schub, Mikrofonpegel, Übersteuern, linkes und rechtes Ohr. Aufruf: node pruefen/motor.mjs
import { readFile } from 'node:fs/promises'; import { NR } from '../js/klang.js';
const datei = await readFile(new URL('../kern/motor.wasm', import.meta.url)), GRUND = { an: 1, wolle: .10, kruemmer: 1, kat: 1, knall: .35, wirbel: 3, zeit: 1, mx: -4.3, my: .4, mz: 1.15, auto: 1, pegel: 125, typ: 0 };
let fehler = 0; const pruefe = (n, ok, w) => { console.log(ok ? 'ok  ' : 'FEHL', n, w); if (!ok) fehler++; };
async function motor(ein, n, warm = true) {
  const x = (await WebAssembly.instantiate(datei, {})).instance.exports, b = x.memory.buffer, f = new Float32Array(b, x.ein(), 48), setz = o => { for (const k in o) f[NR[k]] = o[k]; }; setz({ ...GRUND, ...ein }); x.start(48000, 1, 1);
  if (warm) { x.setze(5, 0); x.setze(3, 0); x.setze(1, n); } const aus = new Float32Array(b, x.aus(), 256), info = new Float32Array(b, x.info(), 64);
  return { setz, info, lauf(sek, tu) { for (let i = 0; i < sek*375; i++) { x.rechne(128); tu?.(info, aus, i/375); } }, x };
}
const mittel = async (ein, n, sek, wert, ab = 1) => { const m = await motor(ein, n); let s = 0, k = 0; m.lauf(sek, (i, a, t) => { if (t > ab) { s += wert(i, a); k++; } }); return s/k; };
// Vollgas auf dem Prüfstand; Werksangaben des Vorbilds: 430 Nm bei 5500, 309 kW bei 7800
await Promise.all([[2500, 330, 420], [5500, 387, 473], [7800, 340, 416]].map(async ([n, a, b]) => { const M = await mittel({ modus: 2, pruefN: n, gas: 1 }, n, 3, i => i[4]); pruefe(`Drehmoment ${n}/min`, M > a && M < b, `${M.toFixed(0)} Nm, ${(M*n*Math.PI/3e4).toFixed(0)} kW`); }));
{ const m = await motor({}, 900); let a = 1e9, b = 0; m.lauf(9, (i, _, t) => { if (t > 5) { a = Math.min(a, i[0]); b = Math.max(b, i[0]); } }); pruefe('Leerlauf ruhig', a > 640 && b < 900, `${a.toFixed(0)} bis ${b.toFixed(0)}/min`); }
{ const m = await motor({}, 0, false); m.lauf(4); pruefe('Kaltstart mit Anlasser', m.info[0] > 700 && m.info[0] < 2200, m.info[0].toFixed(0) + '/min'); }
{ const m = await motor({ knall: 1, modus: 0 }, 900); m.lauf(1.5); m.setz({ gas: 1 }); m.lauf(1); const oben = m.info[0]; m.setz({ gas: 0 }); let tief = 1e9; m.lauf(6, i => { tief = Math.min(tief, i[0]); }); pruefe('Gasstoß, fällt weich zurück', oben > 7000 && tief > 620, `${oben.toFixed(0)}, tiefster Wert ${tief.toFixed(0)}/min`); pruefe('Notanker nie gebraucht', m.info[31] === 0, m.info[31]); }
{ const V = { modus: 2, pruefN: 4000, gas: 1, my: .55, mz: .32, typ: 1, dreh: 0 }, p = async mx => mittel({ ...V, mx }, 4000, 1.6, i => i[32], .8), [a, b] = await Promise.all([p(-3.3), p(-6.3)]); pruefe('Pegel fällt mit dem Abstand', a - b > 7 && a - b < 15, `1 m: ${a.toFixed(0)}, 4 m: ${b.toFixed(0)} dB(A)`); }
{ const m = await motor({ modus: 2, pruefN: 6500, gas: 1, mx: -2.4, my: .56, mz: .34, typ: 2 }, 6500); m.lauf(1.2); pruefe('Handy am Endrohr übersteuert', m.info[34] > .5, m.info[33].toFixed(0) + ' dB Spitze bei 122 dB Grenze'); }
{ const m = await motor({ modus: 2, pruefN: 4000, gas: 1, auto: 0, pegel: 90 }, 4000); let k = 0, z = 0; m.lauf(1.2, (i, a) => { for (const v of a) { z++; if (Math.abs(v) > .999) k++; } }); pruefe('Zu weit aufgedreht wird abgeschnitten', k/z > .05, (100*k/z).toFixed(0) + ' % am Anschlag'); }
{ let l = 0, r = 0; const m = await motor({ modus: 2, pruefN: 4000, gas: 1, mx: -2.3, my: 4, mz: 1.2 }, 4000); m.lauf(1.6, (i, a, t) => { if (t > .6) for (let k = 2; k < 256; k += 2) { l += (a[k] - a[k-2])**2; r += (a[k+1] - a[k-1])**2; } }); pruefe('Kunstkopf links vom Wagen: rechts lauter', r > 3*l, (10*Math.log10(r/l)).toFixed(1) + ' dB in den Höhen'); }
{ const m = await motor({ modus: 2, pruefN: 5000, gas: 1 }, 5000); m.lauf(.5); const t = performance.now(); m.lauf(2); console.log('     Rechenzeit', ((performance.now() - t)/20).toFixed(0), '% eines Kerns'); }
process.exit(fehler ? 1 : 0);
