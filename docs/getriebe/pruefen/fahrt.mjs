// Vollgasfahrt gegen veröffentlichte Werte: 0–100 km/h 4,7 s (Werk), 0–200 km/h 17,6–18,3 s (Zeitschriften)
import { Antrieb, DT } from '../js/antrieb.js'; import { K } from '../js/daten.js';
const a = new Antrieb(), leise = process.argv.includes('-q'), R = 30/Math.PI; const schalt = [];
a.hook = (e, s) => { if (e === 'fertig') schalt.push(`${s.von}→${s.nach} ${(s.dauer*1e3).toFixed(0)}ms ${s.art}${s.zwang ? '!' : ''}`); };
const lauf = (sek, f, alle = .25) => { const n = Math.round(sek/DT); for (let i = 0; i < n; i++) { f?.(a); a.schritt();
  if (!leise && i % Math.round(alle/DT) === 0) console.log(a.t.toFixed(2).padStart(6), 'v', (a.auto.v*3.6).toFixed(1).padStart(6), 'nM', a.drehzahl(K.MOT).toFixed(0).padStart(5), 'nT', a.drehzahl(K.TUR).toFixed(0).padStart(5), 'g', a.tcu.gang + (a.tcu.s ? '>' + a.tcu.s.nach + a.tcu.s.ph : ''), 'Tm', a.motor.Tm.toFixed(0), 'Tan', a.Tan.toFixed(0), 'a', a.auto.af.toFixed(2), 'WK', a.tcu.wk, 'p', (a.hyd.p/1e5).toFixed(1), 'Öl', a.Toel.toFixed(1), 'kH', a.kH.toFixed(3), 'asr', a.motor.asr.toFixed(2)); } };
console.time('rechenzeit');
lauf(1); a.bremse = .4; a.tcu.waehle('D'); lauf(1.5); a.bremse = 0; lauf(4, null, .5);
a.bremse = .5; lauf(1.5); a.bremse = 0; const t0 = a.t; const x0 = a.auto.x; const mark = {}; a.gas = 1;
lauf(22, s => { for (const z of [60,80,100,160,200]) if (!mark[z] && s.auto.v*3.6 >= z) mark[z] = (s.t - t0).toFixed(2); if (!mark.qm && s.auto.x - x0 > 402.3) mark.qm = (s.t - t0).toFixed(2) + ' s ' + (s.auto.v*3.6).toFixed(0); });
console.timeEnd('rechenzeit'); console.log('0–60/80/100/160/200, 1/4 Meile', mark); console.log(schalt.join(' | ')); console.log('Löser-Rückfälle', a.kern.fehl, 'Temp', a.hyd.g.map(g => g.T.toFixed(0)).join(' '), a.v.some(isNaN) ? 'NaN!' : '');
