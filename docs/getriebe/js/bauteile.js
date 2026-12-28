// Längsschnitt des Getriebes als Profile [x, r] in mm, x = 0 an der Motorseite.
// Die Anordnung ist eine eigene, baubare Auslegung zum 8HP-Radsatzschema: Alle Schalen laufen ineinander, ohne sich zu berühren.
const R = (x1, x2, r1, r2) => [[x1,r1],[x2,r1],[x2,r2],[x1,r2]];
const T = (x1, x2, r1, r2, o = {}) => ({ p: R(x1, x2, r1, r2), ...o });
const W = (x1, x2, r1, r2, n, o = {}) => ({ p: [[x1,r1,1.1],[x2,r1,1.1],[x2,r2,1.1],[x1,r2,1.1]], n, ...o }); // geriffelter Träger
const bogen = (cx, cr, ax, ar, a0, a1, n) => Array.from({ length:n+1 }, (_, i) => { const a = (a0 + (a1-a0)*i/n)*Math.PI/180; return [cx + ax*Math.cos(a), cr + ar*Math.sin(a)]; });
const schale = (cx, cr, ax, ar, d, a0, a1, n = 22) => ({ p:[...bogen(cx, cr, ax, ar, a0, a1, n), ...bogen(cx, cr, ax+d, ar+d, a1, a0, n)], glatt:true });

export const TORUS = { x:66, r:92, ax:27, ar:37, ix:10.5, ir:16 };  // Ölkreislauf des Wandlers: äußere und innere Ellipse
const t = TORUS;

export const FEST = 8, MOTF = 9, TURF = 10, LEITF = 11, OEL = 12;    // Farbnummern nach den acht Wellen (0…7)

// Teile je Welle; Farbnummer = Reihenfolge in WELLEN
export const TEILE = {
  an:   { f:0, t:[T(18, 384, 3.5, 13), T(20, 28, 13, 60, { loch:[-4, 67, 0] }), T(253.5, 258.5, 13, 74, { loch:[-6, 34, 8] }), T(224.5, 227, 50, 74), T(380, 384, 13, 49), W(354, 384, 49, 53, 40)] },
  s12:  { f:1, t:[T(151, 253, 20.5, 26), T(178, 183, 26, 57), W(153, 183, 57, 61, 40), T(190, 212, 26, 37), T(228, 252, 26, 37)] },
  r1:   { f:2, t:[T(183.6, 186.2, 31, 88), W(184, 212.6, 88, 91.5, 48)] },
  c1r4: { f:3, t:[T(187, 189.4, 50, 74), T(212.8, 217.5, 46, 90), T(217.5, 222, 84, 105), T(222, 300, 101, 105, { loch:[14, 256, 8] }), T(300, 431, 101, 105, { loch:[14, 366, 8] }), T(427, 431, 91, 101)] },
  r2s3: { f:4, t:[T(226, 268, 89, 93.5), T(263, 268, 17, 89, { loch:[-8, 60, 9] }), T(268, 338, 17, 23), T(280, 304, 23, 37.5), T(334, 338, 23, 49), W(311, 338, 49, 53, 40)] },
  c3:   { f:5, t:[T(272, 276.5, 54, 97.5), T(276.5, 426, 94, 97.5, { loch:[10, 345, 8] }), T(305.6, 308, 53, 74), T(423, 426, 63, 94), T(394.5, 397, 67, 94)] },
  r3s4: { f:6, t:[W(306, 392, 82, 86, 40, { loch:[10, 364, 3.5] }), T(277.5, 306, 85, 88), T(388, 392, 14.5, 82, { loch:[-8, 48, 9] }), T(392, 459, 14.5, 18.5), T(346, 350, 30, 82), T(309.5, 312.5, 58, 82), T(379, 381.5, 58, 82), T(345, 351, 30, 34)] },
  ab:   { f:7, t:[T(392, 560, 0, 12.5), T(419, 423, 34, 58), W(398, 423, 58, 62, 40), T(462.5, 468.5, 12.5, 74, { loch:[-4, 33, 8] }), T(468.5, 548, 12.5, 21), T(518, 538, 21, 24.5), T(548, 557, 0, 56)] },
};
// feststehend: Gehäuse, Pumpendeckel, Leitradwelle, Widerlager der Bremsen
export const GEHAEUSE = [
  { p:[[-2,168],[-2,184],[10,184],[12,177],[98,158],[136,131],[150,124.5],[402,124.5],[446,119],[472,101],[498,93],[508,69],[540,62],[546,62],[546,46],[538,46],[538,55],[504,61],[494,87],[466,95],[438,111.5],[400,117],[152,117],[132,121],[94,150],[10,168]] },
];
export const FESTTEILE = [
  { p:[[104,27.5],[112,27.5],[112,42],[134,42],[134,27.5],[141,27.5],[141,21],[146,21],[146,117],[139,117],[139,96],[112,96],[112,120],[104,124]] },
  T(58, 150, 14.5, 19.5), T(60, 72, 19.5, 27),
  W(146, 181, 90.5, 94, 48), T(177.5, 181, 66, 90.5),
  T(214, 217, 95, 117), T(181, 184, 94, 117),
  T(502, 506, 40, 58), T(518, 538, 35.5, 55),
];
export const GLOCKE = [ // Motorseite des Wandlers: Mitnehmerscheibe, Deckel, Pumpenschale, Pumpennabe
  T(0, 4, 18, 150, { loch:[-6, 92, 17] }), T(-1, 5, 150, 157),
  { p:[[7,0],[14,0],[14,120],[18,130],[58,130],[58,136],[14,136],[8,126]] },
  schale(t.x, t.r, t.ax, t.ar, 3.2, 86, -62),
  { p:[[78,54],[82,57],[97,40],[97,27],[124,27],[124,21.5],[92,21.5],[92,38]] },
];
export const TURBINE = [schale(t.x, t.r, t.ax, t.ar, 2.4, 94, 242), T(30.5, 33, 38, 104), T(33, 40, 58, 62)];
export const LEITRAD = [T(60, 72, 36, 50), { p:[[59,76],[73,76],[74,79],[58,79]] }];
// Lamellenpakete: Lage der Scheiben, Kolben und Druckraum. dir: Drückrichtung des Kolbens
export const PAKETE = {
  A: { x0:154.6, x1:177, n:5, dst:2.1, dre:2.0, st:[66, 90], re:[62, 86], kolben:[147.4, 152.6, 65, 89], dir:1,  raum:[146, 147.4, 65, 89], stK:-1, reK:'s12', stF:FEST, reF:1 },
  B: { x0:187.2, x1:213, n:5, dst:2.5, dre:2.4, st:[95.5, 114], re:[92, 111], kolben:[184.4, 187, 96, 114], dir:1, raum:[184, 184.4, 96, 114], stK:-1, reK:'r1', stF:FEST, reF:2 },
  C: { x0:356.8, x1:379, n:6, dst:1.75, dre:1.6, st:[58, 82], re:[54, 78], kolben:[350.4, 355, 57, 81], dir:1, raum:[350, 350.4, 57, 81], stK:'r3s4', reK:'an', stF:6, reF:0 },
  D: { x0:397, x1:418.4, n:6, dst:1.7, dre:1.55, st:[67, 93.5], re:[63, 89], kolben:[419.2, 422.6, 66, 93], dir:-1, raum:[422.6, 423, 66, 93], stK:'c3', reK:'ab', stF:5, reF:7 },
  E: { x0:312.5, x1:339.2, n:5, dst:2.4, dre:2.3, st:[58, 82], re:[54, 78], kolben:[341.2, 345.6, 57, 81], dir:-1, raum:[345.6, 346, 57, 81], stK:'r3s4', reK:'r2s3', stF:6, reF:4 },
  WK:{ x0:15.6, x1:25.4, n:2, dst:1.7, dre:1.7, st:[92, 116], re:[88, 112], kolben:[25.8, 29, 90, 114], dir:-1, raum:[29, 29.4, 90, 114], stK:'mot', reK:'tur', stF:9, reF:10 },
};
export const SAETZE = [
  { x:201, b:22, bs:26, ks:'s12', kr:'r1', kc:'c1r4', bohrS:37, ra:88.5 },
  { x:240, b:24, bs:26, ks:'s12', kr:'r2s3', kc:'an', bohrS:37, ra:89.5 },
  { x:292, b:24, bs:23, ks:'r2s3', kr:'r3s4', kc:'c3', bohrS:37.5, ra:85.5 },
  { x:445, b:30, bs:18.5, ks:'r3s4', kr:'c1r4', kc:'ab', bohrS:15, ra:91 },
];
