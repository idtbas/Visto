// Prüft den Rechenkern ohne Browser: Drehmoment, Leerlauf, Schub, Mikrofonpegel, Übersteuern, linkes und rechtes Ohr. Aufruf: node pruefen/motor.mjs
import { readFile } from 'node:fs/promises'; import { NR } from '../js/klang.js';
const datei = await readFile(new URL('../kern/motor.wasm', import.meta.url)), GRUND = { an: 1, wolle: .10, kruemmer: 1, kat: 1, knall: .35, wirbel: 3, zeit: 1, mx: -4.3, my: .4, mz: 1.15, auto: 1, pegel: 125, typ: 0 };
let fehler = 0; const pruefe = (n, ok, w) => { console.log(ok ? 'ok  ' : 'FEHL', n, w); if (!ok) fehler++; };
async function motor(ein, n, warm = true) {
  const x = (await WebAssembly.instantiate(datei, {})).instance.exports, b = x.memory.buffer, f = new Float32Array(b, x.ein(), 48), setz = o => { for (const k in o) f[NR[k]] = o[k]; }; setz({ ...GRUND, ...ein }); x.start(48000, 1, 1);
  if (warm) { x.setze(5, 0); x.setze(3, 0); x.setze(1, n); } const aus = new Float32Array(b, x.aus(), 256), info = new Float32Array(b, x.info(), 64);
  return { setz, info, lauf(sek, tu) { for (let i = 0; i < sek*375; i++) { x.rechne(128); tu?.(info, aus, i/375); } }, x };
}
const teil_ = process.argv[2]; // 1: Grundprüfungen, 2: Abgasanlagen, Fehlzündungen und Räume, leer: alles
const mittel = async (ein, n, sek, wert, ab = 1) => { const m = await motor(ein, n); let s = 0, k = 0; m.lauf(sek, (i, a, t) => { if (t > ab) { s += wert(i, a); k++; } }); return s/k; };
if (teil_ !== '2') {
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
}
if (teil_ !== '1') {
  const ANL = ['Serie', 'Sport', 'Rennen', 'Offene Rohre', 'Sidepipes', 'Offene Krümmer', 'Einzelrohre'], KAT = [1, 2, 0, 0, 0, 0, 0], FAE = [0, 0, 1, 2, 1, 1, 0], pegel = [];
  for (let a = 0; a < 7; a++) { const m = await motor({ modus: 2, pruefN: 5500, gas: 1, anlage: a, kat: KAT[a], faecher: FAE[a], knall: 1, my: 2.5 }, 5500); let M = 0, L = 0, k = 0, F = 0; m.lauf(2.2, (i, _, t) => { if (t > 1.2) { M += i[4]; L += i[32]; k++; } }); m.setz({ modus: 0, gas: 0 }); m.lauf(1.6, i => { F = Math.max(F, i[38], i[39]); }); pegel.push(L/k); pruefe(`Anlage ${ANL[a]}`, M/k > 370 && M/k < 480 && m.info[31] === 0, `${(M/k).toFixed(0)} Nm, ${(L/k).toFixed(0)} dB(A), Flamme im Schub ${F.toFixed(2)}`); }
  pruefe('Offene Rohre deutlich lauter als Serie', pegel[3] > pegel[0] + 6, (pegel[3] - pegel[0]).toFixed(1) + ' dB');
  { const lauf = async hart => { const m = await motor({ anlage: 2, kat: 0, faecher: 1, hart, grenze: 4500, knall: .5, gas: 1 }, 900); let s = 0, n = 0; m.lauf(3, (i, _, t) => { if (t > 1.5) { s = Math.max(s, i[33]); n = Math.max(n, i[0]); } }); return [s, n, m.info[31]]; }, w = await lauf(0), h = await lauf(1); pruefe('Begrenzer hält 4500/min', h[1] < 4850 && w[1] < 4850, `${w[1].toFixed(0)} weich, ${h[1].toFixed(0)} hart`); pruefe('Harter Begrenzer knallt', h[0] > w[0] + 4 && !h[2], `${h[0].toFixed(0)} statt ${w[0].toFixed(0)} dB Spitze`); }
  { const m = await motor({ anlage: 3, kat: 0, kerzen: 4 }, 900), z = []; m.lauf(5, (i, _, t) => { if (t > 2) z.push(i[33]); }); z.sort((a, b) => a - b); pruefe('Abgeklemmte Kerze: läuft weiter und knallt', m.info[0] > 500 && z.at(-1) > z[z.length >> 1] + 6 && !m.info[31], `${m.info[0].toFixed(0)}/min, ${z[z.length >> 1].toFixed(0)} dB, Knaller ${z.at(-1).toFixed(0)} dB`); }
  { const nach = async raum => { const m = await motor({ raum, gas: .6 }, 3000); m.lauf(1.5); m.setz({ gas: 0, an: 0 }); let e = 0, k = 0; m.lauf(1.2, (i, _, t) => { if (t > .1) { e += i[32]; k++; } }); return e/k; }, r = await Promise.all([0, 1, 2, 3].map(nach)); pruefe('Tiefgarage hallt am meisten', r[3] > r[0] + 1.5, r.map(x => x.toFixed(0)).join(' / ') + ' dB(A) beim Ausrollen'); }
}
process.exit(fehler ? 1 : 0);
