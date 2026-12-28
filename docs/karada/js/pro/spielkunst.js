// Koerperspiel fuer Verwandlung und Koerpertausch (nur Windows-Programm). Jede Handlung hat einen Grund: erst schaut die Person hin, dann bewegt sich die Hand, dann folgt der Oberkoerper.
// Haende haben ein Ziel UND eine Haltung (Fingerrichtung, Handflaeche), der Unterarm dreht mit. Die Fuesse bleiben stehen, solange kein Schritt gemacht wird.
const S = Math.sin, P = Math.PI, TAU = P * 2, cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, m3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** weicher Weg durch Stuetzpunkte [[t, Wert oder Liste], …] */
const weg = (t, K) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i], b = K[Math.min(i + 1, K.length - 1)], u = a === b ? 0 : ez((t - a[0]) / (b[0] - a[0])); return Array.isArray(a[1]) ? m3(a[1], b[1], u) : mix(a[1], b[1], u); };
/** Ausschlag, der nachfedert: fuer Schreck und Anhalten */
const feder = (t, f = 2.4, d = 4) => 1 - Math.exp(-d * Math.max(0, t)) * Math.cos(TAU * f * Math.max(0, t));
const huelle = (t, T, a, b) => Math.min(ez(t / a), 1 - ez((t - T + b) / b)), atem = (t, f = .55) => S(t * TAU * f);
/** Handflaeche und Finger, gemischt und mit gleicher Laenge */
const dreh = (a, b, u) => m3(a, b, u);
const F = (label, T, f, o = {}) => ({ label, g: 'film', T, once: 1, f, ...o });

export const KUNST = {
  // Beide Haende kommen nacheinander vors Gesicht, Handflaechen zu sich. Dann drehen sie sich langsam um, die Finger spreizen sich und schliessen sich wieder
  betrachten: F('Hände ansehen', 4.2, (t) => {
    const T = 4.2, w = huelle(t, T, .55, .6), wl = ez(t / .62), wr = ez((t - .16) / .62), um = ez((t - 1.5) / .85) * (1 - ez((t - 3.05) / .55)), um2 = ez((t - 1.72) / .85) * (1 - ez((t - 3.15) / .55)), b = .006 * atem(t), z = .004 * S(t * 23) * (1 - ez((t - .5) / 1.1)), k = weg(t, [[0, 0], [.7, 9], [1.7, 6], [2.5, -7], [3.4, 0], [4.2, 0]]);
    return { w, hl: um > .45 && um < .97 ? 'weich' : 'sanft', hr: um2 > .45 && um2 < .97 ? 'weich' : 'sanft', q: { spine: [3, 0, 0], chest: [4, 0, 0], neck: [11, k * .4, 0], head: [15 + 2 * um, k, -k * .4], leftShoulder: [0, -7, 3], rightShoulder: [0, 7, -3] }, reach: { l: ['upperChest', .095, -.055 + b, .285 + z], r: ['upperChest', -.095, -.075 + b, .275 - z], pl: [.75, -1, -.15], orl: dreh([-.18, .88, .42, .10, .40, -.92], [-.12, .92, .34, .05, -.30, .95], um), orr: dreh([-.18, .88, .42, .10, .40, -.92], [-.12, .92, .34, .05, -.30, .95], um2), w, wl, wr }, steh: { tief: .006 } };
  }),
  // Fingerspitzen an beide Wangen, sie wandern zum Kiefer hinunter. Die Handflaechen beruehren das Gesicht, ohne es zu verdecken
  gesicht: F('Ans Gesicht fassen', 3.6, (t) => {
    const T = 3.6, w = huelle(t, T, .5, .55), ab = weg(t, [[0, 0], [.8, 0], [2.0, 1], [2.7, .55], [3.6, .55]]), k = weg(t, [[0, 0], [1, -4], [2, 5], [3, 0], [3.6, 0]]), an = ez((t - .1) / .55);
    return { w, hl: 'weich', hr: 'weich', q: { spine: [2, 0, 0], chest: [2, 0, 0], neck: [3, k * .4, 0], head: [5, k, k * .5], leftShoulder: [0, -6, 5], rightShoulder: [0, 6, -5] }, reach: { l: ['head', .092 + .05 * (1 - an) - .016 * ab, .036 - .030 * ab, .020 + .030 * ab], r: ['head', -.092 - .05 * (1 - an) + .016 * ab, .031 - .024 * ab, .020 + .030 * ab], pl: [.60, -1, .05], or: [-.16, .86, -.46, -.94, -.14, -.22], kuppe: [1, 1], dreh: 1, w }, steh: {} };
  }),
  // Zwei Finger an die Kehle, Kinn leicht hoch, schlucken; die Hand bleibt liegen
  hals: F('An den Hals fassen', 3.2, (t) => {
    const T = 3.2, w = huelle(t, T, .45, .55), sl = Math.exp(-((t - 1.35) ** 2) * 30), ab = ez((t - 1.7) / .9), an = ez(t / .5);
    return { w, hl: 'weich', hr: 'locker', q: { chest: [-1, 0, 0], neck: [-3 + 5 * sl, 0, 0], head: [-6 * an + 7 * sl + 3 * ab, -5, 5], leftShoulder: [0, -8, 3], rightUpperArm: [2, 0, 70], rightLowerArm: [0, 16, 0] }, reach: { l: ['neck', .024, .058 - .026 * ab - .006 * sl, .060], pl: [.75, -1, .0], orl: [-.55, .80, -.18, -.28, -.10, -.96], kuppe: [1, 0], w }, steh: {} };
  }),
  // Straehne an der Schulter greifen, nach vorn ziehen, ansehen, durch die Finger gleiten lassen
  straehne: F('Haarsträhne ansehen', 3.8, (t) => {
    const T = 3.8, w = huelle(t, T, .5, .5), z = ez((t - .75) / .9), g = ez((t - 2.35) / 1.0), p = weg(t, [[0, [.10, .10, .19]], [1.7, [.095, .125, .205]], [2.4, [.095, .125, .205]], [3.4, [.115, .015, .190]], [3.8, [.115, .015, .190]]]);
    return { w, hl: t < .6 ? 'weich' : g > .9 ? 'weich' : 'prise', hr: 'locker', q: { spine: [2, 0, 0], neck: [5 + 5 * z, 6 * z, 0], head: [4 + 11 * z, -5 + 15 * z, 6 - 13 * z], leftShoulder: [0, -7, 6 - 4 * z], rightUpperArm: [2, 0, 70], rightLowerArm: [0, 15, 0] }, reach: { l: [['head', .112, .012, .030], ['upperChest', ...p], z], an: 'upperChest', pl: [.8, -1, -.05], orl: dreh([-.20, .92, -.20, -.85, -.10, -.35], [-.36, .70, .48, -.42, .25, -.86], z), kuppe: [1, 0], w }, steh: {} };
  }),
  // Arme nach vorn, die Aermel haengen ueber die Haende. Erst der eine, dann der andere wird geschuettelt
  aermel: F('Zu lange Ärmel', 3.6, (t) => {
    const T = 3.6, w = huelle(t, T, .45, .5), s1 = huelle(cl(t - .9, 0, .9), .9, .2, .3) * S(t * 21), s2 = huelle(cl(t - 1.9, 0, .9), .9, .2, .3) * S(t * 21), k = weg(t, [[0, 0], [.6, 0], [1, 13], [1.8, 13], [2.2, -13], [2.9, -13], [3.6, 0]]);
    return { w, hl: 'sanft', hr: 'sanft', q: { spine: [3, 0, 0], chest: [3, k * .15, 0], neck: [8, k * .4, 0], head: [12, k, k * .25], leftShoulder: [0, -9, 2], rightShoulder: [0, 9, -2] }, reach: { l: ['upperChest', .125, -.115 + .016 * s1, .270], r: ['upperChest', -.125, -.115 + .016 * s2, .270], pl: [.9, -1, -.25], orl: [-.10, -.42 - .5 * s1, .88, .05, -.90, -.42], orr: [-.10, -.42 - .5 * s2, .88, .05, -.90, -.42], w }, steh: {} };
  }),
  // Der Bund rutscht: beide Haende greifen seitlich an die Huefte und ziehen hoch, die Schultern helfen
  bund: F('Hose festhalten', 3.0, (t) => {
    const T = 3.0, w = huelle(t, T, .32, .5), zu = weg(t, [[0, 0], [.45, 0], [.85, 1], [1.35, .55], [1.7, 1.05], [3, .9]]);
    return { w, hl: 'faust', hr: 'faust', q: { hips: [2, 0, 0], spine: [5, 0, 0], chest: [4, 0, 0], neck: [7, 0, 0], head: [13, -5, 4], leftShoulder: [0, 0, 9 * zu], rightShoulder: [0, 0, -9 * zu] }, reach: { l: ['hips', .168, .020 + .034 * zu, .050], r: ['hips', -.168, .020 + .034 * zu, .050], pl: [1, .10, -.70], or: [-.30, -.72, .62, -.92, -.10, -.40], dreh: 1, w }, steh: { tief: .012 + .012 * (1 - zu) } };
  }),
  // Schwindel: Hand an die Schlaefe, der Koerper kippt weg, ein Ausfallschritt faengt ihn ab
  taumeln: F('Schwindel', 3.6, (t) => {
    const T = 3.6, w = huelle(t, T, .35, .55), a = weg(t, [[0, 0], [.8, 1], [1.25, 1.5], [1.75, .7], [2.6, -.35], [3.2, 0], [3.6, 0]]), sch = ez((t - .95) / .32), zur = ez((t - 2.7) / .5), r = -.17 * sch * (1 - zur), hub = .055 * (S(cl((t - .95) / .32) * P) + S(cl((t - 2.7) / .5) * P)), tief = weg(t, [[0, 0], [1.0, .01], [1.35, .075], [1.9, .045], [2.7, .02], [3.4, 0]]);
    return { w, hl: 'weich', hr: 'spreiz', x: t > .2 && t < 2.6 ? 'schmerz' : undefined, m: [-.075 * a, .02 * sch * (1 - zur)], q: { hips: [5, 0, 5 * a], spine: [8, 3 * a, -3 * a], chest: [6, 0, -3 * a], neck: [9, 0, -5 * a], head: [13, -4, -7 * a], leftShoulder: [0, -6, 6], rightUpperArm: [-6, 12, 40 - 14 * a], rightLowerArm: [0, 32, 0], rightHand: [0, 0, 16] }, reach: { l: ['head', .064, .118, .066], pl: [.95, -.6, .25], orl: [-.55, .72, -.30, -.62, -.30, -.72], kuppe: [1, 0], w }, steh: { r: [r, hub, .03 * sch * (1 - zur)], tief, knie: .3, fr: [0, 14 * sch * (1 - zur)] } };
  }),
  // Etwas stimmt nicht: Hand auf die Brust, der Atem geht schneller, der Blick sucht
  herzklopfen: F('Hand aufs Herz, Atem schwer', 3.2, (t) => {
    const T = 3.2, w = huelle(t, T, .4, .5), b = S(t * TAU * 1.15), pu = Math.exp(-(((t * 1.6) % 1) ** 2) * 30);
    return { w, hl: 'weich', hr: 'locker', q: { spine: [5 + b, 0, 0], chest: [5 - 2.4 * b, 0, 0], upperChest: [-2 * b, 0, 0], neck: [5, 0, 0], head: [6 - b, 4, 3], leftShoulder: [0, -7, 5 + 4 * b], rightShoulder: [0, 4, -5 - 4 * b], rightUpperArm: [0, 0, 66], rightLowerArm: [0, 26, 0] }, reach: { l: ['upperChest', .058, .010 + .004 * pu, .128], pl: [1, -.72, .10], orl: [-.90, .38, .10, -.10, -.05, -1], w }, steh: { tief: .012 } };
  }, { teil: 0 }),
  // In sich zusammensinken: Arme um den Leib, Knie geben nach
  kruemmen: F('Sich krümmen', 3.4, (t) => {
    const T = 3.4, w = huelle(t, T, .45, .7), d = weg(t, [[0, 0], [.7, 1], [1.1, .85], [1.6, 1.08], [2.4, .95], [3.4, .6]]), z = S(t * 41) * .5;
    return { w, hl: 'sanft', hr: 'sanft', x: 'schmerz', m: [0, -.05 * d], q: { hips: [14 * d, 0, 0], spine: [18 * d + z, 0, 2], chest: [12 * d, 0, 2], neck: [10 * d, 0, 0], head: [12 * d + z, 6, 0], leftShoulder: [0, -14, 9], rightShoulder: [0, 14, -9] }, reach: { l: ['spine', -.080, .020, .150], r: ['spine', .080, -.045, .135], pl: [1, -.55, .30], or: [-.92, -.10, .25, .10, 0, -1], w }, steh: { tief: .10 * d, knie: .10 } };
  }),
  // Erschrecken: einatmen, Schultern hoch, halber Schritt zurueck, Haende vor den Koerper
  zurueckweichen: F('Zurückweichen', 2.2, (t) => {
    const T = 2.2, w = huelle(t, T, .10, .55), a = feder(t, 1.9, 5) * ez(t / .1), sch = ez((t - .10) / .30), hub = .05 * S(cl((t - .10) / .30) * P);
    return { w, hl: 'spreiz', hr: 'spreiz', x: 'schock', m: [0, -.075 * sch], q: { hips: [-4 * a, 0, 0], spine: [-6 * a, 0, 0], chest: [-5 * a, 0, 0], neck: [5 * a, 0, 0], head: [5 * a, 0, 0], leftShoulder: [0, -6, 15 * a], rightShoulder: [0, 6, -15 * a] }, reach: { l: ['upperChest', .150, -.045, .205 + .02 * a], r: ['upperChest', -.150, -.065, .195 + .02 * a], pl: [.9, -1, -.35], or: [.10, .90, .30, -.20, -.18, .95], dreh: 1, w }, steh: { r: [-.015, hub, -.19 * sch], tief: .02 * sch, fr: [0, 10 * sch] } };
  }),
  // An sich hinuntersehen: Kinn sinkt, Haende heben sich seitlich vom Koerper, einmal links, einmal rechts herum
  ansehen: F('An sich hinuntersehen', 3.8, (t) => {
    const T = 3.8, w = huelle(t, T, .5, .55), k = weg(t, [[0, 0], [.8, 0], [1.4, 1], [2.2, 1], [2.9, -1], [3.4, -.4], [3.8, 0]]);
    return { w, hl: 'weich', hr: 'weich', q: { hips: [0, 5 * k, 0], spine: [5, 8 * k, 0], chest: [5, 9 * k, 0], neck: [15, 8 * k, 0], head: [19, 11 * k, 3 * k], leftUpperArm: [6 - 6 * k, -4, -50 + 6 * k], leftLowerArm: [0, -26, 0], leftHand: [-6, 0, 22], rightUpperArm: [6 + 6 * k, 4, 50 + 6 * k], rightLowerArm: [0, 26, 0], rightHand: [-6, 0, -22] }, steh: { tief: .004 } };
  }),
  // Neue Mitte finden: Arme seitlich, Gewicht wandert, ein vorsichtiger Schritt
  balance: F('Gleichgewicht finden', 3.8, (t) => {
    const T = 3.8, w = huelle(t, T, .4, .6), a = Math.exp(-t * .75) * S(t * TAU * .62) * 1.4, s1 = ez((t - 1.9) / .5), hub = .045 * S(cl((t - 1.9) / .5) * P);
    return { w, hl: 'weich', hr: 'weich', m: [.055 * a, .045 * s1], q: { hips: [2, 0, -6 * a], spine: [3, 0, 7 * a], chest: [2, 0, 5 * a], neck: [6, 0, -3 * a], head: [11 - 8 * s1, 0, -5 * a], leftShoulder: [0, 0, 6], rightShoulder: [0, 0, -6], leftUpperArm: [2, -10, -30 + 15 * a], leftLowerArm: [0, -22, 0], leftHand: [0, 0, 20 - 8 * a], rightUpperArm: [2, 10, 30 + 15 * a], rightLowerArm: [0, 22, 0], rightHand: [0, 0, -20 - 8 * a] }, steh: { l: [0, hub, .12 * s1], tief: .022 * (1 - s1) + .008, knie: .2 } };
  }),
  // Vorher groesser: Hand flach vom Scheitel nach vorn, Blick dorthin, wo die Augen frueher waren
  groesse: F('Größe messen', 3.2, (t) => {
    const T = 3.2, w = huelle(t, T, .45, .5), h = weg(t, [[0, 0], [.9, 0], [1.5, 1], [2.6, 1], [3.2, 1]]);
    return { w, hl: 'offen', hr: 'locker', q: { spine: [-2 * h, 0, 0], chest: [-2 * h, 0, 0], neck: [-4 * h, -4, 0], head: [-10 * h, -9 * h, 3], leftShoulder: [0, -4, 12 + 5 * h], rightUpperArm: [2, 0, 70], rightLowerArm: [0, 15, 0] }, reach: { l: ['head', .070 + .03 * h, .205 + .035 * h, .050 + .170 * h], pl: [1, -.45, .35], orl: [-.88, .06, .28, .05, -1, 0], w }, steh: {} };
  }),
  // Handgelenk umfassen: die eine Hand greift das schmal gewordene andere
  handgelenk: F('Handgelenk umfassen', 3.0, (t) => {
    const T = 3.0, w = huelle(t, T, .5, .5), d = .5 + .5 * S((t - .7) * 2.2);
    return { w, hl: 'weich', hr: 'prise', q: { spine: [3, 0, 0], chest: [3, 0, 0], neck: [9, 4, 0], head: [14, 6, 4], leftShoulder: [0, -8, 2], rightShoulder: [0, 9, -2] }, reach: { l: ['upperChest', .045, -.085, .270], r: ['upperChest', -.055, -.145, .235], pl: [.95, -1, -.10], orl: dreh([-.42, .74, .52, .15, .45, -.88], [-.42, .74, .52, -.80, -.30, .10], d * .6), orr: [-.74, .52, .42, .05, -.50, .86], w }, steh: {} };
  }),
  // Haar in den Nacken werfen: erst mit dem Kopf Schwung holen, dann mit dem Handruecken hinter die Schulter streichen
  haarwurf: F('Haare zurückwerfen', 2.6, (t) => {
    const T = 2.6, w = huelle(t, T, .35, .5), a = weg(t, [[0, 0], [.55, 1], [1.05, -1], [1.7, -.25], [2.6, 0]]), h = ez((t - .55) / .55);
    return { w, hl: 'weich', hr: 'locker', q: { spine: [-2, 0, 0], neck: [-3, 5 * a, 3 * a], head: [4 * a, 12 * a, 8 * a], leftShoulder: [0, -4, 9], rightUpperArm: [2, 0, 68], rightLowerArm: [0, 18, 0] }, reach: { l: ['head', .108 + .075 * h, -.055 + .030 * h, .045 - .085 * h], pl: [.75, -1, .25], orl: dreh([-.25, .95, -.05, -.75, 0, -.6], [.10, .72, -.68, .80, -.10, .40], h), kuppe: [1, 0], w }, steh: {} };
  }),
  // Aufwachen im fremden Koerper: blinzeln, Kopf heben, sich aufsetzen gibt es als Pose; hier das Zu-sich-Kommen im Stehen
  zusichkommen: F('Zu sich kommen', 3.4, (t) => {
    const T = 3.4, w = huelle(t, T, .06, .6), a = weg(t, [[0, 1], [.7, 1], [1.7, .2], [2.4, 0], [3.4, 0]]), k = weg(t, [[0, 0], [1.6, 0], [2.0, 12], [2.5, -9], [2.9, 0], [3.4, 0]]);
    return { w, hl: 'locker', hr: 'locker', q: { hips: [4 * a, 0, 0], spine: [10 * a, 0, 2 * a], chest: [9 * a, 0, 0], neck: [16 * a, k * .4, 0], head: [22 * a - 2, k, 5 * a], leftShoulder: [0, -4, -5 * a], rightShoulder: [0, 4, 5 * a], leftUpperArm: [-4 * a, 0, -70], leftLowerArm: [0, -14, 0], rightUpperArm: [-4 * a, 0, 70], rightLowerArm: [0, 14, 0] }, steh: { tief: .035 * a }, x: t < 1.2 ? 'muede' : undefined };
  }),
  // Seele verlaesst den Koerper: der Oberkoerper wird nach vorn gezogen, Arme bleiben zurueck, dann schlaffes Zurueckfallen
  seelenzug: F('Die Seele löst sich', 3.0, (t) => {
    const T = 3.0, w = huelle(t, T, .3, .3), a = weg(t, [[0, 0], [.7, 1], [1.3, 1.12], [1.65, -.25], [3, -.35]]), s = ez((t - 1.5) / .5), z = S(t * 37) * .7 * (1 - s) * ez(t / .5);
    return { w, hl: 'weich', hr: 'weich', x: t < 1.6 ? 'schock' : 'muede', m: [0, .045 * a], q: { hips: [-6 * a, 0, 0], spine: [-10 * a + 14 * s, z, 0], chest: [-14 * a + 12 * s, 0, 0], upperChest: [-6 * a, 0, 0], neck: [-10 * a + 18 * s, 0, 0], head: [-14 * a + 24 * s, 0, 4 * s], leftShoulder: [0, 9 * a, 0], rightShoulder: [0, -9 * a, 0], leftUpperArm: [24 * a, 10, -58 - 10 * s], rightUpperArm: [24 * a, -10, 58 + 10 * s], leftLowerArm: [0, -16, 0], rightLowerArm: [0, 16, 0] }, steh: { tief: .012 + .045 * s } };
  }),
};
/** Stelle, an der ein Standbild die Handlung am besten zeigt (Anteil in Sekunden) */
export const KUNST_SPITZE = { betrachten: 1.2, gesicht: 1.3, hals: 1.2, straehne: 2.0, aermel: 1.3, bund: 1.0, taumeln: 1.3, herzklopfen: 1.2, kruemmen: 1.4, zurueckweichen: .7, ansehen: 1.8, balance: .9, groesse: 2.0, handgelenk: 1.4, haarwurf: 1.2, zusichkommen: .6, seelenzug: 1.1 };
