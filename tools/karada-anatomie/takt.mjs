// Schaerfe-Automatik gegen Geraete-Modelle: node takt.mjs. Erwartet: Stromsparmodus und schnelle Geraete behalten 2.00, wenig Wechsel
import { Takt } from '../../docs/karada/js/takt.js';
// Handy-Modell: Bilder kommen nur im Takt (cap ms); die Grafik braucht g * dpr^2 ms, dazu Zittern
const lauf = (name, phasen, max = 2) => { let halb = false, wechsel = 0; const t = new Takt(max, (d, h) => { halb = h; wechsel++; }), o = []; let r = 5; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); for (const { n, cap, g, js = 3, touch, form } of phasen) { if (touch) t.touch(); let sum = 0, tief = 9; for (let i = 0; i < n; i++) { const arbeit = Math.max(js + (rnd() - .5), g * t.dpr ** 2 * (halb ? .8 : 1) * (1 + (rnd() - .5) * .16)) + (form ? 40 : 0), ms = Math.ceil(arbeit / cap - .02) * cap + (rnd() - .5) * .6; t.bild(ms, form); tief = Math.min(tief, t.dpr); if (i > n * .7) sum += ms; } o.push(t.dpr.toFixed(2) + (halb ? '½' : '') + ' (tiefst ' + tief.toFixed(2) + ', ' + (1000 / (sum / (n - Math.floor(n * .7) - 1))).toFixed(0) + ' B/s)'); } console.log(name.padEnd(44), o.join(' -> '), ' Wechsel', wechsel); };
const S = 1000 / 60, D = 1000 / 30;
lauf('schnelles iPhone', [{ n: 1200, cap: S, g: 1.5, touch: 1 }]);
lauf('Artefakt unberuehrt 30/s, dann beruehrt 60/s', [{ n: 600, cap: D, g: 1.5 }, { n: 1200, cap: S, g: 1.5, touch: 1 }]);
lauf('Stromsparmodus dauerhaft', [{ n: 300, cap: D, g: 1.5 }, { n: 1200, cap: D, g: 1.5, touch: 1 }]);
lauf('Stromspar an, spaeter aus', [{ n: 900, cap: D, g: 1.5, touch: 1 }, { n: 900, cap: S, g: 1.5 }]);
lauf('langsame Grafik (22 ms bei voller Schaerfe)', [{ n: 20000, cap: S, g: 5.5, touch: 1 }]);
lauf('sehr langsame Grafik (60 ms)', [{ n: 3000, cap: S, g: 15, touch: 1 }]);
lauf('uralt (160 ms)', [{ n: 3000, cap: S, g: 40, touch: 1 }]);
lauf('kurz heiss, dann erholt', [{ n: 600, cap: S, g: 2, touch: 1 }, { n: 600, cap: S, g: 8 }, { n: 6000, cap: S, g: 2 }]);
lauf('langes Reglerziehen auf langsamem Handy', [{ n: 600, cap: S, g: 1.5, touch: 1, form: 1 }, { n: 300, cap: S, g: 1.5 }]);
lauf('Stromspar + schwache Grafik (50 ms)', [{ n: 2400, cap: D, g: 12.5, touch: 1 }]);
lauf('120-Hz-Geraet', [{ n: 1200, cap: 1000 / 120, g: 1.5, touch: 1 }]);
