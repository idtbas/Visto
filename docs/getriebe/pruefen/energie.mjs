// Energiebilanz: was der Motor abgibt, muss als Verlust, Höhe oder Bewegung wieder auftauchen
import { Antrieb, DT, massen } from '../js/antrieb.js'; import { K, NK, AUTO, WANDLER as W } from '../js/daten.js';
const a = new Antrieb(), M = massen(), lauf = (s, f) => { for (let i = 0; i < s/DT; i++) { a.schritt(); f?.(); } };
const speicher = () => { let e = .5*AUTO.m*a.auto.v**2; for (let i = 0; i < NK; i++) for (let j = 0; j < NK; j++) e += .5*a.v[i]*M[i*NK+j]*a.v[j];
  const x = Math.abs(a.dTor); return e + .5*AUTO.kv*a.sV**2 + .5*AUTO.kh*a.sH**2 + (x < W.knick ? .5*W.k1*x*x : .5*W.k1*W.knick**2 + W.k1*W.knick*(x-W.knick) + .5*W.k2*(x-W.knick)**2); };
lauf(1); a.tcu.waehle('D'); lauf(1); a.gas = .6; a.auto.steig = .03; const e0 = speicher(), S = {};
lauf(20, () => { for (const k in a.P) S[k] = (S[k] || 0) + a.P[k]*DT; });
const d = speicher() - e0, verl = ['pumpe','wandler','wk','kuppl','schlepp','zahn','achse','reifen','luft','roll','steig','bremse'].reduce((s, k) => s + S[k], 0);
const rest = S.motor - verl - d; for (const k in S) if (k !== 'reibMotor') console.log(k.padEnd(9), (S[k]/1e3).toFixed(1), 'kJ');
console.log('gespeichert', (d/1e3).toFixed(1), 'kJ, offen', (rest/1e3).toFixed(1), 'kJ =', (rest/S.motor*100).toFixed(2), '%'); process.exitCode = Math.abs(rest/S.motor) < .01 ? 0 : 1;
