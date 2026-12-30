// Der elektrische Antrieb: Maße, Wicklung, Akku und die Übersetzung in den Bauplan für kern/strom.c.
// Vorbild ist der Heckantrieb eines Model 3: 54 Nuten, 6 Pole, Magnete in V-Form im Läufer, Zähne 31/81 und 24/83. Diese Zahlen stehen in veröffentlichten Zerlegungen; Wicklung, Kennwerte und Kühlung sind daraus geschätzt.
import { KOPF } from './bauplan.js';
import { AUTOS } from './wagen.js';
export const MASCHINE = 'p nut psi ld lq satt rs imax mmax pmax art bogen schr ri la bm ba rr lm stab j z1 z2 z3 z4 ring schlitz nmax'.split(' '); // wie E_ in kern/strom.c
export const FELDER = 'anz zellen kap rib pakku plad tot guete spiel steif gehM gehD kuehl chemie zwk kapsel lagerg'.split(' '); // wie F_
export const ART = ['Magnete im Läufer', 'Kurzschlussläufer', 'Magnete außen', 'Reine Reluktanz'];
const MU = 4e-7*Math.PI, kl = (x, a, b) => Math.min(b, Math.max(a, x));
// Aus Bohrung, Länge, Windungen und Magneten werden Fluss und Induktivitäten, nach den üblichen Gleichungen für verteilte Wicklungen
export function maschine(o) {
  const { art, p, nut, di, la, da, N, mag = 1, bogen = .72, schraeg = 1, imax, mmax, pmax, nmax, stab = 0, z, spalt = .7, kupfer = 1 } = o, r = di/2000, l = la/1000, kw = .955, c = 2*N*kw*r*l/p, B1 = art === 0 ? .62*mag : art === 2 ? .86*mag : art === 1 ? .78 : 0, psi = c*B1, L0 = 6*MU*(kw*N)**2*r*l/(Math.PI*p*p*(spalt/1000));
  const lq = L0*[.43, .62, .13, .46][art], ld = L0*[.060, .62, .125, .060][art], satt = c*[.80, 9, 3, .85][art]/lq, rs = 4.1e-3*(N/18)**2*((la + 118*3/p)/252)*(151/di)*(54/nut)**.15/kupfer, ringR = (di + da)/4000;
  return { p, nut, psi, ld, lq, satt, rs, imax, mmax, pmax, art, bogen, schr: schraeg, ri: r, la: l, bm: Math.max(B1, .01), ba: lq/c, rr: 3.6e-3*(N/18)**2, lm: lq*.94, stab, j: .5*Math.PI*r**4*l*7600*.82 + .0035, z1: z[0], z2: z[1], z3: z[2], z4: z[3], ring: 5000/(2*Math.PI*ringR)*.74, schlitz: art === 1 ? .11 : 0, nmax };
}
export const CHEMIE = [['Nickel', 'Leicht und stark, auch bei Kälte brauchbar.'], ['Eisenphosphat', 'Hält ewig, mag keine Kälte, gibt weniger Leistung ab.']];
export const PULSE = [['Leise', 'Fester, hoher Takt. So fährt das Serienauto.'], ['Zufällig', 'Der Takt springt bei jedem Puls ein wenig. Aus dem Pfeifen wird ein Rauschen.'], ['U-Bahn', 'Langsamer Takt, der auf Vielfache der Drehzahl einrastet. Beim Beschleunigen klettert der Ton in Stufen.'], ['Tonleiter', 'Beim Anfahren springt der Takt auf die Töne einer Tonleiter, wie bei der Taurus-Lokomotive.']];

export const STROMER = { id: 'strom', name: 'Elektro', strom: true, kurz: '6 Pole, 54 Nuten, 18000/min', art: 'auto', wagen: AUTOS.limo, vorbild: 'Tesla Model 3, Heckantrieb', eigen: false,
  hinten: { art: 0, p: 3, nut: 54, di: 151, da: 225, la: 134, N: 18, mag: 1, bogen: .72, schraeg: 1, imax: 1080, mmax: 420, pmax: 219e3, nmax: 18000, z: [31, 81, 24, 83] },
  vorn: { art: 1, p: 2, nut: 48, di: 142, da: 215, la: 112, N: 18, stab: 29, schraeg: .9, imax: 950, mmax: 240, pmax: 147e3, nmax: 18000, z: [29, 80, 25, 84] },
  gemein: { zellen: 96, kap: 230, rib: .042, pakku: 366e3, plad: 95e3, tot: .35, guete: 1, spiel: .0016, steif: 14500, gehM: 1, gehD: 1, kuehl: 135, chemie: 0, zwk: 550, kapsel: .62, lagerg: 24 },
  daten: { J: .02, reib: 0, leer: 1000, rot: 18000, ia: 9.036, rad: .335, masse: 1830, cw: .325, kupp: 420, kn0: 0, knb: 1, haft: 9.6, drossel: 0, einzel: 0, brenn: 1, mech: 1, mode: 1, kabMotor: 0, offen: 0, kabine: 1, kettO: 0, kettA: 0, duesen: 0, anlM: 0, anlN: 30, tankV: 80, oelV: 2.1, wasV: 9, akku: 33, getrA: 0, quiF: 860, brKr: 9.8 },
  gaenge: [1], block: [-1.12, 0, .36], front: [1.42, 0, .36],
  // Was Zeichnung und Oberfläche von jedem Motor erwarten: Zylinder, Rohre und Abgasanlage gibt es hier nicht
  zyl: { n: 0, bohr: .09, hub: .09, pleuel: .15, verd: 10 }, seite: [], ventile: { ne: 0, na: 0, de: 0, da: 0 }, folgen: [{ name: '', text: '', phi: [0] }], anlagen: [{ name: '', text: '', kat: 0, fae: 0 }], kruemmer: [['', '']], zeigX: [], klappe: false, saug: { ort: [2.0, 0, .45], rohr: [.3, .04, .04] }, serie: {}, mik: { motor: [-1.12, .1, .98], saug: [2.45, .1, .5] } };
export const EI = Object.fromEntries('iu iv iw id iq ud uq uzk amp soc twi tro tum twas takk pmech fe takt bereit et fehler wh zurueck km mv nv twv pverl npumpe noelp nluefter the soll schuetz tgetr fw m radVv idv iqv thev kraft usoc reku thrv thr iav ibv'.split(' ').map((n, i) => [n, 64 + i])); // Plätze der Messwerte, wie in infoStrom
const NULL = { nz: 0, bohr: .09, hub: .09, pleuel: .15, verd: 10, de: .03, ne: 2, le: .01, da: .03, na: 2, la: .01, halbE: 120, halbA: 120 };
export function planeStrom(e, S) {
  const D = e.daten, h = maschine(e.hinten), v = maschine(e.vorn), G = { anz: e.allrad ? 1 : 0, ...e.gemein }, P = new Float32Array(4096), i0 = e.hinten.z[1]/e.hinten.z[0]*e.hinten.z[3]/e.hinten.z[2];
  const k = { ...NULL, griff: D.haft*1.12, griffQ: D.haft*1.29, griffA: 6.4, radJ: 2.4, brM: 11, brLoch: 0, brArt: 1, brF: 2750, brQ: .10, kavF: 343/(Math.PI*(18*.0254/2 + D.rad)), reifA: .92, stollA: .10, stollN: 68, quiA: .8, ...D, luft: D.cw, gaenge: 1, ia: i0, g1: 1, achsV: e.wagen.achsen[0], achsH: e.wagen.achsen[1], achsZ: 13, schaltZ: 1, z1: 13, blockD: 1, oktan: 98, qFakt: 1, leerF: 1, ventM: 1, kolbM: 1, fedN: 99999, ...(e.kopf || {}) };
  KOPF.forEach((n, i) => { P[i] = Number.isFinite(k[n]) ? k[n] : 0; }); const K = KOPF.length, ORT = K + 6, Z = 176; P.set(e.wagen.kasten, K);
  const orte = [[2.0, -.25, .45], [.1, 0, .22], e.front, e.block], n = [1, 0, 0]; orte.forEach((q, i) => q.forEach((x, a) => { P[ORT + 4*a + i] = x; })); P.set([...n, -1, 0, 0], ORT + 12);
  MASCHINE.forEach((n, i) => { P[Z + i] = h[n]; P[Z + MASCHINE.length + i] = e.allrad ? v[n] : 0; }); FELDER.forEach((n, i) => { P[Z + 2*MASCHINE.length + i] = G[n]; }); if (2*MASCHINE.length + FELDER.length > 80) throw new Error('Bauplan: zu viele Werte');
  return { kopf: k, folge: { phi: [0] }, aufl: 0, plan: P.slice(0, 260), rohre: [], lader: [], saugL: .3, werte: { ...k, tankV: G.zellen*G.kap*3.65/1000 }, ort: [[2.0, 0, .4], [-1.23, 0, .36]], strahl: [[1, 0, 0], [-1, 0, 0]], phi: [0], hub: .1, V: 0, zwei: false, h, v: e.allrad ? v : null, gemein: G };
}
