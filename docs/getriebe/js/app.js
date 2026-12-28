// Ablauf, Bedienung, Versuche. Gerechnet wird in antrieb.js, gezeichnet in szene.js und anzeige.js.
import { Antrieb, DT } from './antrieb.js';
import { K, SATZ, WELLEN, GANG, AUTO, MOTOR } from './daten.js';
import { IG } from './steuerung.js';
import { starrzeilen } from './antrieb.js';
import { Szene } from './szene.js';
import { Klang } from './klang.js';
import { Schreiber, Schrieb, Kurbel, hebelplan, wandlerbild, motorbild, farbenLesen, FB, zahl } from './anzeige.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], RPM = 30/Math.PI, GL = ['A','B','C','D','E'], SERIE = { m:1750, iA:2.848, staerke:1, wandler:1.24, tempo:1, belag:1 };
const setzeText = (e, t) => { if (e.textContent !== t) e.textContent = t; }, setzeHtml = (e, t) => { if (e._h !== t) { e._h = t; e.innerHTML = t; } };
let alt = {}; try { alt = JSON.parse(localStorage.getItem('getriebe') || '{}'); } catch {}
const hot = window.claude?.hot?.data || {};
const Z = Object.assign({ modus:'material', zeit:'auto', dreh:1, reiter:'schaltung', schrieb:'live', namen:true, thema:null, schnitt:118 }, alt, hot.Z);           // Ansicht
const B = Object.assign({ mue:1, steig:0, oel:80, allrad:true, asr:true, umbau:{ ...SERIE }, fehler:{} }, hot.B);                                             // Bedingungen
const merke = () => { try { localStorage.setItem('getriebe', JSON.stringify(Z)); } catch {} }; window.claude?.hot?.snapshot?.(() => ({ Z, B }));

const FEHLER = [
  ['cvers', 'Kupplung C verschlissen', 'Der Kolben muss weiter laufen, bis er drückt.', (a, an) => { a.hyd.g[2].verschl = an ? .6 : 0; }],
  ['everg', 'Kupplung E verglast', 'Der Reibwert fällt beim Gleiten. Das rupft.', (a, an) => { a.hyd.g[4].belag = an ? 1 : 0; }],
  ['dvent', 'Ventil D klemmt zu', 'Kupplung D bekommt keinen Druck: Gang 4 bis 8 fehlt.', (a, an) => { a.hyd.g[3].klemmt = an ? 2 : 0; }],
  ['pumpe', 'Ölpumpe leckt', 'Heißes Öl entweicht, der Druck bricht im Leerlauf ein.', (a, an) => { a.hyd.verlust = an ? 1 : 0; }],
  ['kuehl', 'Ölkühler verstopft', 'Das Öl wird nur noch vom Fahrtwind gekühlt.', (a, an) => { a.fehler.kuehler = an; }],
  ['zyl', 'Zylinder 3 setzt aus', 'Im Reiter Motor siehst du die Lücke im Moment.', (a, an) => { a.motor.aussetz = an ? 1 : 0; }],
];
const UMBAU = [
  ['staerke', 'Motormoment', 50, 170, 5, x => x*100, x => x/100, x => `${zahl(500*x)} Nm`],
  ['m', 'Fahrzeugmasse', 1200, 3500, 50, x => x, x => x, x => `${zahl(x)} kg`],
  ['iA', 'Achsübersetzung', 2.2, 4, .05, x => x, x => x, x => zahl(x, 2)],
  ['wandler', 'Wandlerdurchmesser', 220, 310, 5, x => x*213.7, x => x/213.7, x => `${zahl(x*213.7)} mm`],
  ['tempo', 'Schaltzeit', 40, 300, 10, x => x*100, x => x/100, x => `${zahl(x*100)} %`],
  ['belag', 'Reibwert der Beläge', 40, 130, 5, x => x*100, x => x/100, x => `${zahl(x*100)} %`],
];
let a; const schreiber = new Schreiber(), kurbel = new Kurbel(), klang = new Klang();
let schaltung = null, akte = null; // laufende und letzte Schaltung mit Messdaten
function bedinge(x) { x.auto.mue = B.mue; x.auto.steig = B.steig/100; x.auto.asrAn = B.asr; if (x.auto.allrad !== B.allrad) x.allrad(B.allrad); x.umbau(B.umbau); for (const [id, , , f] of FEHLER) f(x, !!B.fehler[id]); }
function neu() { a = new Antrieb(); a.temperatur(B.oel); bedinge(a); schreiber.i = 0; schaltung = null;
  a.hook = (e, s) => { if (s.garage) return; if (e === 'schaltung') schaltung = { s, t0:a.t, E0:a.hyd.g.map(g => g.E), ph:[] }; else if (schaltung) { const q = schaltung; q.t1 = a.t; q.E = a.hyd.g.reduce((x, g, i) => x + g.E - q.E0[i], 0); q.offen = a.t + .15; akte = q; schaltung = null; } }; }
neu();

// ---------- Szene ----------
const szene = new Szene($('#modell')); szene.modus = Z.modus; szene.wZiel = szene.oeffnung = Z.schnitt;
const BLICK = { ganz:{ th:.34, ph:1.13, d:1250, x:0, y:-14, z:0 }, wandler:{ th:.16, ph:1.24, d:560, x:-196, y:10, z:0 }, saetze:{ th:.22, ph:1.12, d:520, x:-10, y:6, z:10 }, glieder:{ th:.2, ph:1.12, d:470, x:96, y:8, z:20 }, bremsen:{ th:.16, ph:1.12, d:360, x:-86, y:62, z:20 }, steuer:{ th:.1, ph:1.32, d:680, x:20, y:-160, z:40 } };
let faktorD = 1; function blick(n) { const b = BLICK[n]; szene.fahre({ ...b, d:b.d*faktorD }); }
function thema() { const e = document.documentElement; if (Z.thema) e.dataset.theme = Z.thema; const g = e.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'); szene.thema(g === 'dark'); farbenLesen(szene.pal); $('#dunkel').checked = g === 'dark'; wellenTabelle(); }
function messeGroesse() { const c = $('#buehne'), b = c.clientWidth, h = c.clientHeight; if (!b || !h) return; szene.groesse(b, h, Math.min(devicePixelRatio || 1, b*h > 700000 ? 1.75 : 2)); const f = Math.max(1, 1.2/(b/h), h < 420 ? 1.22 : 1); if (Math.abs(f - faktorD) > .01) { szene.blick.d *= f/faktorD; faktorD = f; } }

// ---------- Fahrer, Pedale ----------
const P = { gas:0, bremse:0, tG:0, tB:0, wer:'fahrer' }; let tempomat = null, FI = 0;
function regle(vz, dt, amax = 1.7) { // fährt eine Zielgeschwindigkeit wie ein ruhiger Mensch
  const v = a.auto.v, e = vz - v; FI = Math.max(-.6, Math.min(.6, FI + e*dt*.05)); if (Math.abs(e) > 3) FI *= .98;
  const s = Math.max(-2.8, Math.min(amax, e*.6 + FI)), F = AUTO.m*(s + 9.81*a.auto.steig) + 190 + .5*AUTO.rho*AUTO.cwA*v*v, i = (IG[Math.max(1, a.tcu.gang)] || 4.7)*AUTO.iA, T = F*AUTO.r/(i*.9), V = a.motor.voll(Math.max(900, a.drehzahl(K.MOT)));
  if (vz < .1 && v < 1.4) { P.tG = 0; P.tB = .22; return; }
  P.tG = F > 0 ? Math.min(.8, Math.pow(Math.min(1, T/V), .8)) : 0; P.tB = F < -500 ? Math.min(.8, (-F - 500)*AUTO.r/AUTO.Bmax) : 0;
}
function pedale(dt) { const k = 1 - Math.exp(-dt/(P.wer === 'fahrer' ? .12 : .035)); P.gas += (P.tG - P.gas)*k; P.bremse += (P.tB - P.bremse)*k; if (P.gas < .004) P.gas = 0; if (P.bremse < .004) P.bremse = 0; a.gas = P.gas; a.bremse = P.bremse; }

// ---------- Versuche: laufen als Generator neben der Simulation ----------
let lauf = null, eile = false, name = ''; const marken = []; const vorher = {};
const miss = v => { const m = { v:v/3.6, t:null }; marken.push(m); return m; };
function* warte(s) { const t = a.t + s; while (a.t < t) yield; }
function* bereit(w, brems = .3) { neu(); P.tG = P.gas = 0; P.tB = P.bremse = brems; eile = true; yield* warte(1); a.tcu.waehle(w); yield* warte(1.6); eile = false; }
function* auf(v, s) { eile = true; const t = a.t; while (a.t - t < 60 && (Math.abs(a.auto.v - v/3.6) > .25 || a.tcu.s)) { regle(v/3.6, .016, 3); yield; } const e = a.t + s; while (a.t < e || a.tcu.s) { regle(v/3.6, .016); yield; } eile = false; }
const umbauText = () => { const r = []; for (const [k, n, , , , , , f] of UMBAU) if (Math.abs(B.umbau[k] - SERIE[k]) > 1e-3) r.push(`${n} ${f(B.umbau[k])}`); for (const [id, n] of FEHLER) if (B.fehler[id]) r.push(n); if (B.mue < 1) r.push('Reibwert ' + zahl(B.mue, 2)); if (B.steig) r.push(`${zahl(B.steig)} % Steigung`); if (!B.allrad) r.push('Heckantrieb'); if (Math.abs(B.oel - 80) > 9) r.push(`Öl ${zahl(B.oel)} °C`); return r.join(', ') || 'Serienzustand'; };
function ergebnis(id, titel, wert, einheit, n, zusatz) { const um = umbauText(), v = vorher[id]; let vgl = ''; if (v && v.um !== um) { const d = wert - v.wert; vgl = `<br><b>${Math.abs(d) < .5*10**-n ? 'Gleich' : zahl(Math.abs(d), n) + ' ' + einheit + (d > 0 ? ' mehr' : ' weniger')}</b> als zuvor mit ${zahl(v.wert, n)} ${einheit} (${v.um})`; }
  if (!v || v.um !== um) vorher[id] = { wert, um, }; const e = $('#ergebnis'); e.innerHTML = `<button aria-label="Schließen">×</button>${titel}<b class="gr">${zahl(wert, n)} ${einheit}</b><span>${zusatz}<br>Gefahren: ${um}${vgl}</span>`; e.hidden = false; $('#teil').hidden = true; szene.auswahl = null; auswahl = null; e.querySelector('button').onclick = () => { e.hidden = true; }; }
const PROFIL = [[50,13],[32,7],[70,11],[100,14],[60,9],[0,6]];
const VERSUCHE = {
  stadt:{ n:'Entspannt fahren', t:'Ein ruhiger Fahrer beschleunigt, rollt und bremst. Gut zum Zusehen.', *f() { if (a.tcu.wahl !== 'D') { P.tB = .3; yield* warte(.5); a.tcu.waehle('D'); yield* warte(.7); } for (;;) for (const [v, s] of PROFIL) { const e = a.t + s; while (a.t < e || (v === 0 && a.auto.v > .1)) { regle(v/3.6, .016, 1.9); yield; } } } },
  voll:{ n:'Volle Beschleunigung', t:'Aus dem Stand bis 200 km/h, jede Schaltung unter Volllast.', *f() { yield* bereit('D'); const h = miss(100), z = miss(200), t = a.t; P.tB = 0; P.tG = 1; while (!h.t && a.t - t < 45) yield; if (h.t) ergebnis('voll', '0 auf 100 km/h', h.t - t, 's', 2, 'Werksangabe des Vorbilds: 4,7 s.'); else return void ergebnis('voll', 'Nach 45 s erst', a.auto.v*3.6, 'km/h', 0, '100 km/h nicht erreicht.'); while (!z.t && a.t - t < 60) yield; if (z.t) ergebnis('voll', '0 auf 100 km/h', h.t - t, 's', 2, `0 auf 200 km/h: ${zahl(z.t - t, 1)} s. Vorbild: 4,7 s und 17,6 bis 18,3 s.`); P.tG = 0; } },
  start:{ n:'Start gegen die Bremse', t:'In S mit Vollgas gegen die Bremse, der Wandler staut Moment auf. Dann los.', *f() { yield* bereit('S', .8); P.tG = 1; yield* warte(1.4); const h = miss(100), t = a.t; P.tB = 0; while (!h.t && a.t - t < 45) yield; if (h.t) ergebnis('start', '0 auf 100 km/h', h.t - t, 's', 2, 'Vorgespannt gegen die Bremse.'); else ergebnis('start', 'Nach 40 s erst', a.auto.v*3.6, 'km/h', 0, 'Ziel nicht erreicht.'); P.tG = 0; } },
  kick:{ n:'Kickdown bei 80', t:'Ruhig im großen Gang, dann das Pedal ganz durch: Das Getriebe springt mehrere Gänge zurück.', *f() { yield* bereit('D'); P.tB = 0; yield* auf(80, 3); const g0 = a.tcu.gang, h = miss(120), t = a.t; P.tG = 1; let gmin = 9; while (!h.t && a.t - t < 40) { gmin = Math.min(gmin, a.tcu.gang); yield; } if (h.t) ergebnis('kick', '80 auf 120 km/h', h.t - t, 's', 2, `Vom ${g0}. in den ${gmin}. Gang zurück.`); else ergebnis('kick', 'Nach 40 s erst', a.auto.v*3.6, 'km/h', 0, 'Ziel nicht erreicht.'); P.tG = 0; } },
  berg:{ n:'Anfahren am Berg', t:'20 Prozent Steigung, Bremse los und halbes Gas.', *f() { B.steig = 20; bedienung(); yield* bereit('D', .6); const x0 = a.auto.x, h = miss(50), t = a.t; let zurueck = 0; P.tB = 0; yield* warte(.35); P.tG = .5; while (!h.t && a.t - t < 40) { zurueck = Math.min(zurueck, a.auto.x - x0); yield; } if (h.t) ergebnis('berg', '0 auf 50 km/h', h.t - t, 's', 2, `Beim Umsteigen vom Bremspedal ${zahl(-zurueck*100)} cm zurückgerollt.`); else return void ergebnis('berg', 'Nach 40 s erst', a.auto.v*3.6, 'km/h', 0, '50 km/h nicht erreicht.'); const e = a.t + 4; while (a.t < e) { regle(50/3.6, .016); yield; } } },
  kalt:{ n:'Kaltstart bei −20 °C', t:'Zähes Öl: Kolben füllen sich langsam, Schaltungen ziehen sich.', *f() { B.oel = -20; bedienung(); yield* bereit('D'); P.tB = 0; const D = []; let l = a.tcu.letzte; const e = a.t + 26; while (a.t < e) { const u = (a.t - e + 26); regle(Math.min(100, 20 + u*5)/3.6, .016); if (a.tcu.letzte !== l) { l = a.tcu.letzte; if (!l.garage) D.push(l.dauer); } yield; } if (D.length) ergebnis('kalt', 'Eine Schaltung dauert im Mittel', D.reduce((x, y) => x + y)/D.length*1000, 'ms', 0, `Warm sind es etwa 400 ms. Das Öl hat jetzt ${zahl(a.Toel)} °C.`); yield* VERSUCHE.stadt.f(); } },
  reise:{ n:'Verbrauch bei 130', t:'Autobahntempo einregeln und zehn Sekunden messen.', *f() { yield* bereit('D'); P.tB = 0; yield* auf(130, 8); const l = a.liter, x = a.auto.x, t = a.t; eile = true; while (a.t - t < 10) { regle(130/3.6, .016); yield; } eile = false; ergebnis('reise', 'Verbrauch bei 130 km/h', (a.liter - l)/((a.auto.x - x)/1e5), 'l/100 km', 1, `${a.tcu.gang}. Gang bei ${zahl(a.drehzahl(K.MOT))} 1/min, Wandlerkupplung ${a.tcu.wk === 'zu' ? 'geschlossen' : 'im Schlupf'}.`); const e = a.t + 8; while (a.t < e) { regle(130/3.6, .016); yield; } } },
};
function starte(id) { tempomat = null; marken.length = 0; handAus(); P.wer = 'fahrer'; FI = 0; name = VERSUCHE[id].n; lauf = VERSUCHE[id].f(); eile = false; laufId = id; $('#ergebnis').hidden = true; knoepfe(); }
let laufId = null;
function abbruch() { if (lauf) { lauf = null; laufId = null; eile = false; P.tG = 0; P.tB = 0; marken.length = 0; } P.wer = 'mensch'; knoepfe(); }

// ---------- Kupplungen von Hand ----------
function handAn() { if (a.tcu.hand) return; abbruch(); tempomat = null; const z = GANG[a.tcu.gang > 0 ? a.tcu.gang : 1]; a.tcu.waehle('D'); a.tcu.s = null; a.tcu.rest = null; schaltung = null; a.tcu.eingriff = 1; a.tcu.zwischengas = 0; a.tcu.hand = Object.fromEntries(GL.map(g => [g, z.includes(g)])); knoepfe(); }
function handAus() { const h = a.tcu.hand; if (!h) return; a.tcu.hand = null; const z = GL.filter(g => h[g]).join(''), g = Object.keys(GANG).find(k => [...GANG[k]].sort().join('') === z); a.tcu.setze(g > 0 ? +g : a.tcu.startgang()); knoepfe(); }
function handUm(g) { handAn(); a.tcu.hand[g] = !a.tcu.hand[g]; }
function handText() { const z = GL.filter(g => a.tcu.hand[g]), s = z.join(''), g = Object.keys(GANG).find(k => +k !== 0 && [...GANG[k]].sort().join('') === s); if (z.length < 3) return `Nur ${z.length ? z.join(' und ') : 'kein Glied'} zu: Mindestens eine Welle dreht frei, es kommt kein Moment an.`; if (z.length > 3) return `${z.length} Glieder zu: überbestimmt. Die Radsätze verspannen sich, bis ein Glied durchrutscht.`; if (g === '-1') return 'A, B und D ergeben den Rückwärtsgang mit i = −3,317.'; if (g) return `${z.join(', ')} ergeben den ${g}. Gang mit i = ${zahl(IG[g], 3)}.`; return `${z.join(', ')} blockieren den Antrieb: Das Schema hat dafür keinen Gang.`; }

// ---------- Bauteile antippen ----------
let auswahl = null;
const INFO = {
  an:['Antriebswelle', 'Kommt vom Wandler und trägt die Planeten von Satz 2. Kupplung C verbindet sie direkt mit Satz 3 und 4.', K.AN], s12:['Gemeinsame Sonne von Satz 1 und 2', 'Bremse A hält sie am Gehäuse fest.', K.S12], r1:['Hohlrad von Satz 1', 'Bremse B hält es am Gehäuse fest.', K.R1], c1r4:['Äußere Trommel', 'Verbindet den Planetenträger von Satz 1 mit dem Hohlrad von Satz 4 und läuft um alles andere herum.', K.C1R4], r2s3:['Hohlrad 2 mit Sonne 3', 'Reicht die Drehung von Satz 2 an Satz 3 weiter.', K.R2S3], c3:['Planetenträger von Satz 3', 'Kupplung D verbindet ihn mit dem Abtrieb.', K.C3], r3s4:['Hohlrad 3 mit Sonne 4', 'Trägt die Lamellen von Kupplung C und E.', K.R3S4], ab:['Abtrieb', 'Planetenträger von Satz 4, dahinter Parksperrenrad und Flansch zur Gelenkwelle.', K.AB],
  mot:['Wandlergehäuse mit Pumpenrad', 'Fest mit der Kurbelwelle verbunden. Schleudert das Öl nach außen.', K.MOT], tur:['Turbinenrad', 'Wird vom Öl angetrieben und gibt über den Torsionsdämpfer weiter.', K.TUR], leit:['Leitrad', 'Lenkt das Öl zurück und verstärkt so das Moment. Ein Freilauf lässt es mitdrehen, wenn es nur stören würde.', K.LEIT] };
const GINFO = { A:'Bremse. Hält die Sonnen von Satz 1 und 2 am Gehäuse.', B:'Bremse. Hält das Hohlrad von Satz 1 am Gehäuse.', C:'Kupplung zwischen Antrieb und Hohlrad 3 mit Sonne 4.', D:'Kupplung zwischen Planetenträger 3 und Abtrieb.', E:'Kupplung zwischen Sonne 3 und Hohlrad 3. Geschlossen dreht Satz 3 als Block.', WK:'Wandlerkupplung. Überbrückt das Öl, damit kein Schlupf mehr bleibt. Das Steuergerät schaltet sie selbst.' };
const BR = starrzeilen();
function wellenlast(k) { let s = 0; for (let i = 0; i < 4; i++) s += Math.abs(a.satz[i]*BR[i][k]); for (let i = 0; i < 5; i++) s += Math.abs(a.hyd.g[i].Tm*a.R[i][k]); if (k === K.AN) s += Math.abs(a.Tan); if (k === K.AB) s += Math.abs(a.TabF); return s/2; }
function zeigeTeil(t) { auswahl = t && JSON.stringify(t) === JSON.stringify(auswahl) ? null : t; szene.auswahl = auswahl; const e = $('#teil'); if (!auswahl) { e.hidden = true; return; } $('#ergebnis').hidden = true; e.hidden = false;
  const T = auswahl; let h, p; if (T.art === 'welle') [h, p] = INFO[T.id]; else if (T.art === 'glied') { h = T.n === 'WK' ? 'Wandlerkupplung' : (T.n < 'C' ? 'Bremse ' : 'Kupplung ') + T.n; p = GINFO[T.n]; } else if (T.art === 'satz') { const s = SATZ[T.i]; h = `Planetensatz ${T.i + 1}`; p = `Sonne ${s.S}, Planeten ${s.N} × ${s.P}, Hohlrad ${s.R} Zähne.`; } else [h, p] = { gehaeuse:['Gehäuse', 'Nimmt die Stützmomente der Bremsen auf. Mit „Ansicht“ lässt sich der Schnitt weiter öffnen oder schließen.'], pumpe:['Ölpumpe und Lagerschild', 'Die Pumpe hängt direkt am Motor und liefert Druck, Schmierung und Kühlung.'], daempfer:['Torsionsdämpfer', 'Federn schlucken die Stöße der einzelnen Zündungen. Im Reiter Motor siehst du den Unterschied davor und dahinter.'], park:['Parksperre', 'Eine Klinke fällt in das Zahnrad am Abtrieb. Nur sie hält das Auto in P.'], steuer:['Steuerung und Ölwanne', 'Sechs Druckregelventile. Je heller, desto höher der Druck am zugehörigen Kolben.'] }[T.art];
  e._w = null; e.innerHTML = `<button class="zu" aria-label="Schließen">×</button><h2>${h}</h2><p>${p}</p><table><tbody></tbody></table>${T.art === 'glied' && T.n !== 'WK' ? '<button class="kn"></button>' : ''}`; e.querySelector('.zu').onclick = () => zeigeTeil(auswahl); const k = e.querySelector('.kn'); if (k) k.onclick = () => { handUm(T.n); zeigeReiter('glied'); teilWerte(); }; teilWerte(); }
function teilWerte() { const T = auswahl, e = $('#teil'); if (!T || e.hidden) return; const Q = []; const d = k => zahl(a.v[k]*RPM);
  if (T.art === 'welle') { const k = INFO[T.id][2]; Q.push(['Drehzahl', d(k) + ' 1/min']); const M = T.id === 'mot' ? a.motor.Tm : T.id === 'tur' ? Math.abs(a.Tdaempf) : T.id === 'leit' ? a.wandler.Ts : wellenlast(k); Q.push([T.id === 'leit' ? 'Moment am Öl' : 'Übertragenes Moment', zahl(M) + ' Nm']); }
  if (T.art === 'glied') { const g = a.hyd.g['ABCDE'.indexOf(T.n) < 0 ? 5 : 'ABCDE'.indexOf(T.n)]; Q.push(['Öldruck', zahl(g.p/1e5, 1) + ' bar'], ['Überträgt', zahl(Math.abs(g.Tm)) + ' Nm'], ['Schlupf', zahl(Math.abs(g.slip)*RPM) + ' 1/min'], ['Lamellen', zahl(g.T) + ' °C']); const k = e.querySelector('.kn'); if (k) setzeText(k, (a.tcu.hand ? a.tcu.hand[T.n] : g.p > 2e5) ? 'Von Hand öffnen' : 'Von Hand schließen'); }
  if (T.art === 'satz') { const s = SATZ[T.i], wp = a.v[s.kc] - (a.v[s.ks] - a.v[s.kc])*s.S/s.P; Q.push(['Sonne', d(s.ks) + ' 1/min'], ['Planetenträger', d(s.kc) + ' 1/min'], ['Hohlrad', d(s.kr) + ' 1/min'], ['Planeten um eigene Achse', zahl(wp*RPM) + ' 1/min'], ['Zahnkraft je Planet', zahl(Math.abs(a.satz[T.i]*s.S/(s.S + s.R))/s.N/(s.S*s.m/2)/1000, 1) + ' kN']); }
  if (T.art === 'pumpe') Q.push(['Systemdruck', zahl(a.hyd.p/1e5, 1) + ' bar'], ['Förderstrom', zahl(a.hyd.Q*6e4, 1) + ' l/min'], ['Leistung', zahl(a.P.pumpe/1000, 1) + ' kW']);
  if (T.art === 'daempfer') Q.push(['Verdrehung', zahl(a.dTor*180/Math.PI, 1) + '°'], ['Moment', zahl(a.Tdaempf) + ' Nm']); if (T.art === 'park') Q.push(['Zustand', a.tcu.parkZu ? 'eingerastet' : 'frei']); if (T.art === 'steuer') Q.push(['Öltemperatur', zahl(a.Toel) + ' °C'], ['Zähigkeit', zahl(a.hyd.visk*1e6, 1) + ' mm²/s']);
  setzeHtml(e.querySelector('tbody'), Q.map(([n, w]) => `<tr><td>${n}</td><td>${w}</td></tr>`).join('')); }
szene.beimTippen = t => { schliesse(); zeigeTeil(t); };

// ---------- Beschriftung im Modell ----------
const NAMEN = [['Wandler',66,130],['Pumpe',122,110],['A',163,88,1],['B',196,112,1],['Satz 1',203,84],['Satz 2',240,84],['Satz 3',292,80],['E',325,80,1],['C',366,80,1],['D',408,90,1],['Satz 4',445,86],['Abtrieb',526,46]];
const schild = NAMEN.map(([t, x, r, g]) => { const s = document.createElement('span'); s.textContent = t; if (g) s.className = 'gl'; $('#namen').append(s); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); $('#striche').append(l); return { s, l, x, r, g:g ? t : '', b:0 }; });
// Eine Reihe über dem Modell: Schilder schieben sich gegenseitig zur Seite, die Striche zeigen auf das Teil
function beschrifte() { const b = szene.c.clientWidth, h = szene.c.clientHeight, w = szene.u.uW.value.x, c = szene.cam.position, vorn = -Math.sin(w)*c.y + Math.cos(w)*c.z > 60, an = Z.namen && szene.oeffnung > 30 && vorn; $('#namen').style.display = $('#striche').style.display = an ? '' : 'none'; if (!an) return;
  const L = []; let yl = 1e9; for (const q of schild) { const [x1, y1] = szene.ort(q.x, q.r, w), [x2, y2] = szene.ort(q.x, 205, w), da = (q.g || b > 640) && x1 > 4 && x1 < b - 4 && y1 > 70 && y1 < h; q.s.style.visibility = q.l.style.visibility = da ? '' : 'hidden'; if (!da) continue; q.b ||= q.s.offsetWidth; yl = Math.min(yl, y2, y1 - 30); L.push({ q, x1, y1, x:x2 }); }
  if (!L.length) return; L.sort((p, q) => p.x1 - q.x1); const oben = $('#oben').getBoundingClientRect(), rand = oben.bottom - szene.c.getBoundingClientRect().top + 34, y = Math.max(rand, yl);
  for (let n = 0; n < 12; n++) { for (let i = 1; i < L.length; i++) { const p = L[i-1], q = L[i], d = (p.q.b + q.q.b)/2 + 7 - (q.x - p.x); if (d > 0) { p.x -= d/2; q.x += d/2; } } } let li = 6; for (const p of L) { p.x = Math.max(li + p.q.b/2, p.x); li = p.x + p.q.b/2 + 7; } let re = b - 6; for (const p of [...L].reverse()) { p.x = Math.min(re - p.q.b/2, p.x); re = p.x - p.q.b/2 - 7; }
  for (const p of L) { const z = p.y1 > y + 8; p.q.s.style.transform = `translate(${p.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; p.q.l.style.visibility = z ? '' : 'hidden'; p.q.l.setAttribute('x1', p.x1); p.q.l.setAttribute('y1', p.y1); p.q.l.setAttribute('x2', p.x); p.q.l.setAttribute('y2', y); if (p.q.g) p.q.s.classList.toggle('zu', a.hyd.g['ABCDE'.indexOf(p.q.g)].hubIst >= 1); } }

// ---------- Bedienelemente ----------
const MTEXT = { material:'Stahl und Guss wie im Original. Die Schnittflächen tragen die Farbe ihrer Welle.', wellen:'Jede der acht Wellen ganz in ihrer Farbe, passend zum Drehzahlplan.', kraft:'Je kräftiger die Farbe, desto mehr Moment läuft gerade durch das Teil.', warm:'Lamellen, Öl und Wandler nach Temperatur, von 40 °C dunkel bis 260 °C hell.' }, DREH = [1/200, 1/60, 1/20, 1];
function wahl(n, w) { for (const b of $$(`[data-wahl="${n}"] button`)) b.setAttribute('aria-pressed', b.dataset.w === String(w)); }
function schliesse() { for (const k of $$('.karte')) k.hidden = true; for (const b of $$('[data-auf]')) b.setAttribute('aria-expanded', 'false'); }
function knoepfe() { wahl('hebel', a.tcu.wahl); wahl('zeit', Z.zeit); wahl('modus', Z.modus); wahl('schrieb', Z.schrieb); wahl('mue', B.mue); setzeText($('#modusText'), MTEXT[Z.modus]); $('#halten').setAttribute('aria-pressed', tempomat !== null); $('#hand').checked = !!a.tcu.hand; for (const b of $$('.glied > button')) b.disabled = b.dataset.g === 'WK'; $('#messen').setAttribute('aria-pressed', $('#app').classList.contains('messen')); }
function bedienung() { const u = B.umbau; $('#steig').value = B.steig; setzeText($('#steigW'), B.steig ? `${zahl(B.steig)} %` : 'eben'); $('#oel').value = B.oel; setzeText($('#oelW'), `${zahl(B.oel)} °C`); $('#allrad').checked = B.allrad; $('#asr').checked = B.asr; for (const [k, , , , , hin, , f] of UMBAU) { $('#u_' + k).value = hin(u[k]); setzeText($('#uw_' + k), f(u[k])); } for (const [id] of FEHLER) $('#f_' + id).checked = !!B.fehler[id]; $('#schnitt').value = Z.schnitt; setzeText($('#schnittW'), Z.schnitt ? `${Z.schnitt}°` : 'geschlossen'); $('#dreh').value = Z.dreh; setzeText($('#drehW'), Z.dreh > 2 ? 'wie die Zeit' : `1:${Math.round(1/DREH[Z.dreh])}`); $('#namenAn').checked = Z.namen; wahl('mue', B.mue); }
function zeigeReiter(r) { Z.reiter = r; for (const b of $$('#reiter button')) b.setAttribute('aria-selected', b.dataset.r === r); for (const b of $$('.blatt')) b.hidden = b.dataset.b !== r; merke(); }
$('#versuche').innerHTML = Object.entries(VERSUCHE).map(([id, v]) => `<button class="versuch" data-v="${id}"><b>${v.n}</b><span>${v.t}</span></button>`).join('');
$('#umbau').innerHTML = UMBAU.map(([k, n, lo, hi, st]) => `<label class="regler"><span>${n} <output id="uw_${k}"></output></span><input type="range" id="u_${k}" min="${lo}" max="${hi}" step="${st}"></label>`).join('');
$('#fehler').innerHTML = FEHLER.map(([id, n, t]) => `<label class="schalter"><input type="checkbox" id="f_${id}"><span>${n}<br><small>${t}</small></span></label>`).join('');
$('#glieder').innerHTML = [...GL, 'WK'].map(g => `<div class="glied"><button data-g="${g}" aria-label="${g === 'WK' ? 'Wandlerkupplung' : (g < 'C' ? 'Bremse ' : 'Kupplung ') + g}">${g}</button><div><div class="was"></div><div class="balken"><u></u><i></i></div><div class="werte"></div></div></div>`).join('');
$('#druecke').innerHTML = [...GL, 'WK'].map(g => `<div data-g="${g}"><u><i></i></u><b>${g}</b></div>`).join('');
function wellenTabelle() { $('#wellenTab tbody').innerHTML = WELLEN.map((w, i) => `<tr><td><i style="background:${szene.pal[i]}"></i>${w.name}</td><td></td></tr>`).join(''); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) { if (!e.target.closest('.karte') && !e.target.closest('#modell')) schliesse(); return; }
  if (b.dataset.auf) { const k = $('#' + b.dataset.auf), zu = k.hidden; schliesse(); if (zu) { k.hidden = false; b.setAttribute('aria-expanded', 'true'); k.scrollTop = 0; } return; }
  if (b.dataset.v) { schliesse(); starte(b.dataset.v); return; } if (b.dataset.r) return zeigeReiter(b.dataset.r); if (b.dataset.g && b.closest('.glied')) { handUm(b.dataset.g); knoepfe(); return; }
  const g = b.closest('[data-wahl]')?.dataset.wahl, w = b.dataset.w; if (!g) return;
  if (g === 'hebel') { if (lauf) abbruch(); handAus(); tempomat = null; if (w !== 'D' && w !== 'S' || a.tcu.wahl !== w) a.tcu.waehle(w); if (w === 'D') a.tcu.manuell = false; }
  if (g === 'zeit') { Z.zeit = w === 'auto' ? w : +w; merke(); } if (g === 'modus') { Z.modus = szene.modus = w; faerben(); merke(); } if (g === 'schrieb') { Z.schrieb = w; merke(); } if (g === 'blick') { blick(w); if (innerWidth < 700) schliesse(); } if (g === 'mue') { B.mue = a.auto.mue = +w; } knoepfe();
});
const reg = (id, f) => $(id).addEventListener('input', e => { f(e.target.type === 'checkbox' ? e.target.checked : +e.target.value); bedienung(); });
reg('#steig', v => { B.steig = v; a.auto.steig = v/100; }); reg('#oel', v => { B.oel = v; a.temperatur(v); }); reg('#allrad', v => { B.allrad = v; a.allrad(v); }); reg('#asr', v => { B.asr = a.auto.asrAn = v; }); reg('#schnitt', v => { Z.schnitt = szene.wZiel = v; merke(); }); reg('#dreh', v => { Z.dreh = v; merke(); }); reg('#namenAn', v => { Z.namen = v; merke(); }); reg('#dunkel', v => { Z.thema = v ? 'dark' : 'light'; merke(); thema(); }); reg('#hand', v => { v ? handAn() : handAus(); });
for (const [k, , , , , , her] of UMBAU) reg('#u_' + k, v => { B.umbau[k] = her(v); a.umbau({ [k]:B.umbau[k] }); }); for (const [id, , , f] of FEHLER) reg('#f_' + id, v => { B.fehler[id] = v; f(a, v); });
$('#serie').onclick = () => { B.umbau = { ...SERIE }; B.fehler = {}; bedinge(a); bedienung(); };
$('#hoch').onclick = () => { if (lauf) abbruch(); a.tcu.tipp(1); knoepfe(); }; $('#runter').onclick = () => { if (lauf) abbruch(); a.tcu.tipp(-1); knoepfe(); };
$('#halten').onclick = () => { if (tempomat !== null) { tempomat = null; P.tG = P.tB = 0; P.wer = 'mensch'; } else if (a.auto.v > 5) { abbruch(); tempomat = a.auto.v; P.wer = 'fahrer'; FI = 0; } else a.tcu.meld = 'Tempo halten geht ab 18 km/h'; knoepfe(); };
$('#ton').onclick = async () => { const b = $('#ton'); try { b.setAttribute('aria-pressed', await klang.schalte()); } catch { a.tcu.meld = 'Ton lässt sich hier nicht einschalten'; } };
$('#messen').onclick = () => { $('#app').classList.toggle('messen'); knoepfe(); };
for (const [id, k] of [['#gas','tG'],['#bremse','tB']]) { const e = $(id); let zeiger = null; const w = ev => { const r = e.getBoundingClientRect(); return Math.max(.06, Math.min(1, 1.12 - (ev.clientY - r.top)/r.height*1.12)); };
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); e.setPointerCapture(ev.pointerId); zeiger = ev.pointerId; if (lauf || tempomat !== null) { const war = P.gas; abbruch(); tempomat = null; void war; knoepfe(); } P.wer = 'mensch'; if (k === 'tG' && !a.tcu.hand && (a.tcu.wahl === 'P' || a.tcu.wahl === 'N')) a.tcu.meld = 'Motor dreht frei. Zum Fahren D einlegen.'; P[k] = w(ev); });
  e.addEventListener('pointermove', ev => { if (ev.pointerId === zeiger) P[k] = w(ev); }); const los = ev => { if (ev.pointerId === zeiger) { zeiger = null; P[k] = 0; } }; e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los); e.addEventListener('contextmenu', ev => ev.preventDefault()); }
const tasten = new Set(); addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input')) return; const k = e.key; if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); if (!tasten.has(k)) { tasten.add(k); if (lauf || tempomat !== null) { abbruch(); tempomat = null; knoepfe(); } P[k === 'ArrowUp' ? 'tG' : 'tB'] = k === 'ArrowUp' ? 1 : .6; } } else if (k === '+' || k === 'ArrowRight') $('#hoch').click(); else if (k === '-' || k === 'ArrowLeft') $('#runter').click(); else if (/^[prnds]$/i.test(k)) $(`[data-wahl="hebel"] [data-w="${k.toUpperCase()}"]`).click(); else if (k === 'Escape') schliesse(); });
addEventListener('keyup', e => { if (tasten.delete(e.key)) P[e.key === 'ArrowUp' ? 'tG' : 'tB'] = 0; }); addEventListener('blur', () => { if (tasten.size) { tasten.clear(); P.tG = P.tB = 0; } });

// ---------- Anzeige ----------
const schrieb = new Schrieb($('#cSchrieb'), $('#schriebB .tip')), stP = {}, stW = {}, stM = [];
const PH = { fuellen:s => `Kolben ${s.kommt} füllt sich mit Öl`, moment:s => `Das Moment wandert von ${s.geht} auf ${s.kommt}`, loesen:s => `${s.geht} öffnet, bis es zu gleiten beginnt`, drehzahl:s => s.hoch ? `${s.kommt} zieht den Motor auf die neue Drehzahl` : 'Der Motor dreht auf die neue Drehzahl hoch', schluss:s => `${s.kommt} schließt ganz` };
function geschehen() { const t = a.tcu, s = t.s, h = $('#geschehen'), ti = h.firstChild, te = h.lastChild; let x, y; const wo = lauf ? name : tempomat !== null ? `Tempo ${zahl(tempomat*3.6)} halten` : '';
  if (t.meld) { t._m = (t._m ?? 0) + 1; if (t._m > 28) { t.meld = ''; t._m = 0; } x = t.meld || ' '; y = wo; } else if (eile) { x = name; y = 'Wird vorbereitet, die Zeit läuft schneller.'; } else if (t.hand) { x = 'Kupplungen von Hand'; y = handText(); } else if (s?.garage) { x = `${t.wahl} eingelegt`; y = `${s.kommt} schließt und verbindet Motor und Räder.`; } else if (s && !s.garage) { x = `${s.von}. → ${s.nach}. Gang: ${s.kommt} löst ${s.geht} ab`; y = PH[s.ph](s); }
  else if (t.wahl === 'P' || t.wahl === 'N') { x = t.wahl === 'P' ? 'Parkstellung' : 'Neutral'; y = 'Nur A und B sind zu. Der Motor dreht, am Abtrieb kommt nichts an.'; } else { const g = GANG[t.gang] || []; x = t.gang < 0 ? 'Rückwärtsgang' : `${t.gang || 1}. Gang: ${[...g].join(', ')} geschlossen`; y = (wo ? wo + '. ' : '') + (t.wk === 'offen' ? 'Der Wandler arbeitet über das Öl.' : t.wk === 'zu' ? 'Wandlerkupplung zu, kein Schlupf.' : 'Wandlerkupplung schleift mit kleinem Schlupf.'); }
  setzeText(ti, x); setzeText(te, y); }
function instrumente() { const t = a.tcu, n = a.drehzahl(K.MOT), s = t.s; setzeText($('#gang b'), t.hand ? 'H' : t.wahl === 'P' || t.wahl === 'N' || t.wahl === 'R' ? t.wahl : String(s ? s.nach : t.gang || 1)); setzeText($('#tempo b'), zahl(Math.abs(a.auto.v)*3.6)); setzeText($('#nZahl'), zahl(Math.round(n/10)*10)); $('#nBand i').style.transform = `scaleX(${Math.max(0, Math.min(1, n/7900))})`;
  $$('#druecke div').forEach((d, i) => { const g = a.hyd.g[i]; d.querySelector('i').style.transform = `scaleY(${Math.min(1, g.p/16.5e5)})`; d.classList.toggle('neu', !!s && (s.kommt === g.name || s.geht === g.name)); });
  for (const [id, v] of [['#gas', P.gas],['#bremse', P.bremse]]) { const e = $(id); e.querySelector('i').style.transform = `scaleY(${v})`; e.setAttribute('aria-valuenow', Math.round(v*100)); } }
const drueckt = g => { const st = Math.abs(g.slip)*RPM; return g.p < 2.2e5 && g.kap < 5 ? 'offen' : st > 15 ? 'gleitet' : 'hält'; };
function blattWerte() { const r = Z.reiter;
  if (r === 'plan') $$('#wellenTab tr').forEach((z, i) => setzeText(z.lastChild, zahl(a.v[WELLEN[i].k]*RPM)));
  if (r === 'glied') { setzeText($('#handText'), a.tcu.hand ? handText() : 'Je drei der fünf Glieder sind zu. Beim Schalten löst eines das andere ab.'); $$('.glied').forEach((z, i) => { const g = a.hyd.g[i], M = Math.abs(g.Tm), k = g.kap, b = z.firstChild, max = Math.max(200, k, M); b.setAttribute('aria-pressed', g.hubIst >= 1); setzeHtml(z.querySelector('.was'), `<b>${drueckt(g)}</b> <em>überträgt ${zahl(M)} von ${zahl(k)} Nm</em>`); z.querySelector('u').style.width = `${Math.min(100, k/2500*100)}%`; z.querySelector('i').style.width = `${Math.min(100, M/2500*100)}%`; void max; setzeHtml(z.querySelector('.werte'), `<span>Druck <b>${zahl(g.p/1e5, 1)} bar</b></span><span>Schlupf <b>${zahl(Math.abs(g.slip)*RPM)}</b></span><span><b>${zahl(g.T)} °C</b></span>`); }); }
  if (r === 'leistung') { const Q = a.P, V = [['Wandleröl', Q.wandler],['Wandlerkupplung', Q.wk],['Schaltglieder', Q.kuppl],['Offene Lamellen', Q.schlepp],['Zähne und Lager', Q.zahn],['Ölpumpe', Q.pumpe]], F = [['Beschleunigung', Q.beschl],['Luft', Q.luft],['Rollen', Q.roll],['Steigung', Q.steig],['Achsen', Q.achse],['Reifenschlupf', Q.reifen],['Bremsen', Q.bremse]], ver = V.reduce((s, q) => s + q[1], 0), mv = Math.max(2000, ...V.map(q => q[1])), mf = Math.max(8000, Math.abs(Q.motor), ...F.map(q => Math.abs(q[1]))), z = (n, w, m, c = '') => `<div class="pos ${c}"><span>${n}</span><div class="balken"><i style="width:${Math.min(100, Math.abs(w)/m*100).toFixed(1)}%;${w < 0 ? 'opacity:.4' : ''}"></i></div><b>${zahl(w/1000, 1)} kW</b></div>`; const eta = Q.motor > 3000 ? 1 - ver/Q.motor : null, v = a.auto.v*3.6;
    setzeHtml($('#bilanz'), `<div>${z('Motor', Q.motor, mf, 'summe')}<h2>Dahin geht die Leistung</h2>${F.map(q => z(...q, mf)).join('')}</div><div>${z('Verluste im Getriebe', ver, mv, 'summe verlust')}${V.map(q => z(...q, mv, 'verlust')).join('')}<div class="kennz"><div><b>${eta === null || eta < 0 ? '–' : zahl(eta*100, 1) + ' %'}</b>Wirkungsgrad</div><div><b>${v > 8 ? zahl(a.lps*3600/v*100, 1) : zahl(a.lps*3600, 1)}</b>${v > 8 ? 'l/100 km' : 'l pro Stunde'}</div><div><b>${zahl(a.Toel)} °C</b>Getriebeöl</div></div></div>`);
    const w = a.wandler, nu = a.v[K.TUR]/Math.max(1, a.v[K.MOT]); setzeText($('#wandlerText'), a.tcu.wk === 'zu' ? 'Die Wandlerkupplung ist zu, das Öl läuft nur noch mit.' : `Gerade verstärkt der Wandler das Moment ${zahl(-w.Tp > 5 ? Math.max(0, w.Tt/-w.Tp) : 1, 2)}-fach bei ${zahl((1 - nu)*100)} % Schlupf.`); }
  if (r === 'motor') setzeText($('#motorText'), `Lastschlag: Jede Zündung dreht am Dämpfer. Gerade ist er um ${zahl(Math.abs(a.dTor)*180/Math.PI, 1)}° verdreht${a.tcu.wk === 'offen' ? ', und das Wandleröl schluckt fast alle Schwingungen' : ''}.`);
  if (r === 'schaltung') { const l = Z.schrieb === 'letzte' && akte; $('#schaltTab').hidden = !l; setzeText($('#schriebText'), l ? `${akte.s.von}. → ${akte.s.nach}. Gang` : a.tcu.s && !a.tcu.s.garage ? `${a.tcu.s.von}. → ${a.tcu.s.nach}. Gang` : ''); if (l) { const q = akte; setzeHtml($('#schaltTab tbody'), [['Dauer', `${zahl((q.t1 - q.t0)*1000)} ms`],['Reibarbeit in den Lamellen', `${zahl(q.E/1000, 1)} kJ`],['Kommendes / gehendes Glied', `${q.s.kommt} / ${q.s.geht}`],['Art', q.s.art === 'K' ? 'Lastschaltung über das kommende Glied' : 'geführt über das gehende Glied']].map(([n, w]) => `<tr><td>${n}</td><td>${w}</td></tr>`).join('')); } } }
function diagramme() { const r = Z.reiter; if ($('#tafel').offsetParent === null) return; if (r === 'schaltung') { const s = a.tcu.s, S0 = Z.schrieb === 'letzte' && akte; if (S0) { if (!akte.S && a.t > akte.offen) { akte.S = schreiber.bereich(akte.t0 - .12, akte.t1 + .15); } const S = akte.S || schreiber.bereich(akte.t0 - .12, akte.t1 + .15); schrieb.male({ saetze:S, t0:akte.t0 - .12, t1:akte.t1 + .15, bezug:akte.t0, kommt:akte.s.kommt, geht:akte.s.geht, marken:[{ t:akte.t0 },{ t:akte.t1 }] }); }
    else { const w = Math.max(1.2, 8*Math.pow(skal, .8)); schrieb.fen = (schrieb.fen ?? w) + ((skal < .5 ? w : 8) - (schrieb.fen ?? w))*.06; const S = schreiber.letzte(schrieb.fen); schrieb.male({ saetze:S, t0:a.t - schrieb.fen, t1:a.t, kommt:s && !s.garage ? s.kommt : null, geht:s && !s.garage ? s.geht : null }); } }
  else if (r === 'plan') hebelplan($('#cPlan'), a.v, stP); else if (r === 'leistung') wandlerbild($('#cWandler'), a, stW); else if (r === 'motor') motorbild($('#cMotor'), kurbel, stM); }
function faerben() { const k = {}; if (Z.modus === 'kraft') { const bez = Math.max(60, Math.abs(a.Tan)*1.6); k.kraft = {}; for (const w of WELLEN) k.kraft[w.id] = Math.min(1, wellenlast(w.k)/bez); } if (Z.modus === 'warm') { k.warm = Object.fromEntries(a.hyd.g.map(g => [g.name, g.T])); k.oel = a.Toel; k.wandler = a.Toel + Math.min(150, a.P.wandler/300); } szene.faerbe(k); }

// ---------- Hauptschleife ----------
let zuletzt = 0, acc = 0, skal = 1, bildNr = 0, vAlt = 0, langsam = 0;
function takt(dtR) {
  const s = a.tcu.s, ziel = eile ? 1 : Z.zeit === 'auto' ? (s && !s.garage || schaltung ? .1 : 1) : 1/Z.zeit; skal = Math.exp(Math.log(skal) + (Math.log(ziel) - Math.log(skal))*Math.min(1, dtR*(ziel < skal ? 14 : 5)));
  if (lauf) { if (lauf.next().done) { lauf = null; laufId = null; eile = false; knoepfe(); } } else if (tempomat !== null) regle(tempomat, dtR*skal);
  acc += dtR*(eile ? 12 : skal); const t0 = performance.now(), grenze = eile ? 9 : 13; let n = 0;
  while (acc >= DT) { if (n % 40 === 0) { pedale(40*DT); if (n && performance.now() - t0 > grenze) { langsam = eile ? 0 : acc; acc = 0; break; } } a.schritt(); n++; acc -= DT; kurbel.nimm(a); if (a.schritte % 10 === 0) schreiber.nimm(a); const v = a.auto.v; for (const m of marken) if (m.t === null && v >= m.v) m.t = a.t - DT*(v - m.v)/Math.max(1e-9, v - vAlt); vAlt = v; }
  if (!isFinite(a.v[0])) { neu(); a.tcu.meld = 'Die Rechnung ist entgleist und wurde neu gestartet'; }
}
const zS = {};
function bild(ts) {
  const dtR = Math.min(.05, Math.max(.001, (ts - (zuletzt || ts - 16))/1000)); zuletzt = ts; takt(dtR); bildNr++;
  zS.v = a.v; zS.faktor = eile ? 1/60 : Math.min(skal, DREH[Z.dreh]); zS.hub ||= {}; zS.druck ||= {}; for (const g of a.hyd.g) { zS.hub[g.name] = g.hubIst; zS.druck[g.name] = g.p/1e5; } zS.dTor = a.dTor; zS.V = a.wandler.V; zS.park = a.tcu.parkZu;
  szene.bild(zS, dtR); beschrifte(); instrumente(); klang.bild(a, eile ? .02 : skal);
  if (bildNr % 2 === 0) diagramme(); if (bildNr % 6 === 0) { geschehen(); blattWerte(); teilWerte(); if (Z.modus === 'kraft' || Z.modus === 'warm') faerben(); const f = 1/skal; setzeHtml($('#zeitText'), eile ? '<b>Vorlauf</b>' : f < 1.15 ? '<b>Echtzeit</b>' : `<b>${zahl(f)}-fache Zeitlupe</b>`); if (a.tcu.wahl !== bild.w) { bild.w = a.tcu.wahl; knoepfe(); } }
  requestAnimationFrame(bild);
}
thema(); bedienung(); zeigeReiter(Z.reiter); knoepfe(); messeGroesse(); Object.assign(szene.blick, BLICK.ganz, { d:BLICK.ganz.d*faktorD*1.25, th:-.25 }); blick('ganz');
new ResizeObserver(messeGroesse).observe($('#buehne')); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', thema); new MutationObserver(() => { const t = document.documentElement.dataset.theme; if (t && t !== Z.thema) { Z.thema = null; thema(); } }).observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] });
document.addEventListener('visibilitychange', () => { zuletzt = 0; if (document.hidden) klang.still(); }); document.fonts?.ready.then(() => farbenLesen(szene.pal));
// Zu Beginn fährt ein ruhiger Fahrer los, bis jemand übernimmt
for (let i = 0; i < 4000; i++) a.schritt(); a.tcu.waehle('D'); starte('stadt'); window.getriebe = { get a() { return a; }, szene, starte, Z, B }; requestAnimationFrame(bild);
