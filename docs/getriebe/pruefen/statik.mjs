// Übersetzungen und Kupplungsmomente allein aus Zähnezahlen und Schaltlogik
import { statik } from '../js/antrieb.js'; import { I_SOLL, GANG, PAKET } from '../js/daten.js';
let ok = true;
for (const g of [-1,1,2,3,4,5,6,7,8]) { const s = statik(g), i = -s.ab, f = Math.abs(i - I_SOLL[g]) < .0051; ok &&= f;
  console.log(String(g).padStart(2), GANG[g].join(''), 'i =', i.toFixed(4), 'soll', I_SOLL[g], f ? 'ok' : 'FALSCH', Object.entries(s.gl).map(([k,x]) => k + ' ' + x.toFixed(3)).join('  ')); }
for (const [n,p] of Object.entries(PAKET)) console.log(n, 'Moment bei 16,5 bar', ((16.5e5*p.Ak - p.F0 - p.k*p.hub)*.125*p.z*p.r).toFixed(0), 'Nm, Anlegedruck', ((p.F0+p.k*p.hub)/p.Ak/1e5).toFixed(2), 'bar, Füllvolumen', (p.Ak*p.hub*1e6).toFixed(1), 'cm³');
process.exitCode = ok ? 0 : 1;
