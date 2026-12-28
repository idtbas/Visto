// Posen und Handformen.
// Drehungen in Grad je Knochen (Reihenfolge XYZ). "l" gilt fuer links; fehlt ein Eintrag in "r", wird gespiegelt.
// step: dasselbe fuer die Fussgelenke.
// reach: Handgelenk zu einem Punkt am Koerper fuehren [Knochen, x, y, z] – passt sich jeder Figur an. Am Oberschenkel legt sich die Hand auf (auflage.js); fd: Fingerrichtung [zum Knie, nach innen]; auf: Hand liegt auf dem anderen Arm ('arm') oder am Rumpf (Fingerrichtung); or: Finger- und Handflaechenrichtung; tip: Ziel ist die Fingerkuppe, gemessen ab Oberkante Frisur; alt: Ersatzziel, wenn die Arme nicht hinreichen; vor: linke Hand liegt vor der rechten; raus: Unterarm weicht dem Bauch aus
import * as THREE from './three.module.min.js';

const FI = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const SEG = ['Proximal', 'Intermediate', 'Distal'];
export const isFinger = (n) => /Thumb|Index|Middle|Ring|Little/.test(n);

/** Finger beugen: je Finger 0 (gestreckt) bis 1 (geschlossen), sp = Spreizung in Grad */
function hand(c, sp = 0) {
  const out = {};
  FI.forEach((f, i) => SEG.forEach((s, k) => {
    const v = c[i];
    out[f + s] = f === 'Thumb' ? [[0, 18 * v, -8 * v], [0, 34 * v, 0], [0, 40 * v, 0]][k] : [0, k ? 0 : (i - 2.5) * sp, -[62, 88, 62][k] * v * (1 + (i - 2) * .05)];
  }));
  return out;
}
export const HANDS = {
  locker: { label: 'Locker', f: hand([.35, .22, .28, .32, .36], 2) },
  offen: { label: 'Offen', f: hand([.10, .05, .05, .06, .08], 5) },
  spreiz: { label: 'Gespreizt', f: hand([-.25, 0, 0, 0, 0], 12) },
  faust: { label: 'Faust', f: hand([1, 1, 1, 1, 1]) },
  zeigen: { label: 'Zeigen', f: hand([.9, 0, 1, 1, 1]) },
  peace: { label: 'Peace', f: { ...hand([1, 0, 0, 1, 1]), IndexProximal: [0, -13, 0], MiddleProximal: [0, 11, 0] } },
  daumen: { label: 'Daumen hoch', f: { ...hand([0, 1, 1, 1, 1]), ThumbProximal: [0, -28, 26] } },
  kralle: { label: 'Kralle', f: hand([.3, .55, .55, .55, .55], 9) },
  rock: { label: 'Rock', f: { ...hand([.9, 0, 1, 1, 0]), IndexProximal: [0, -8, 0], LittleProximal: [0, 14, 0] } },
  sanft: { label: 'Sanft', f: hand([.30, .10, .18, .26, .34], 3) },
  ...(globalThis.EIGA_PRO ? { prise: { label: 'Pinzette', f: { ...hand([.62, .56, .62, .66, .70], 1), ThumbProximal: [0, 24, -10] } }, weich: { label: 'Weich', f: hand([.18, .04, .07, .10, .15], 5) } } : {}),
};

export const GROUPS_P = [['ruhe', 'Stehen'], ['gefuehl', 'Ausdruck'], ['kampf', 'Kampf'], ['boden', 'Boden & Luft']];
export const POSES = {
  stand: { label: 'Locker', g: 'ruhe', l: { Shoulder: [0, 0, -3], UpperArm: [3, 0, -73], LowerArm: [0, -13, 0], Hand: [0, 0, -3], UpperLeg: [0, 0, 2.5], LowerLeg: [2, 0, 0], Foot: [-2, 7, -2.5] } },
  kontra: { label: 'Lässig', g: 'ruhe', hip: [1, 0], hl: 'sanft', c: { hips: [0, 5, -4], spine: [0, -3, 5], chest: [0, -3, 3], upperChest: [0, -1, 1], neck: [0, 3, -2], head: [2, 4, -5] },
    l: { Shoulder: [0, 0, 4], UpperArm: [22, 14, -48], LowerArm: [0, -104, 14], Hand: [0, 10, -34], UpperLeg: [-13, 10, 9], LowerLeg: [20, 0, 0], Foot: [-7, 12, -5] },
    r: { Shoulder: [0, 0, 3], UpperArm: [2, 0, 76], LowerArm: [0, 10, 0], Hand: [0, 0, 5], UpperLeg: [0, -2, 1], LowerLeg: [0, 0, 0], Foot: [0, -7, 3] } },
  held: { label: 'Held', g: 'ruhe', hip: [1, 1], hl: 'faust', c: { spine: [-3, 0, 0], chest: [-4, 0, 0], head: [-3, 0, 0] }, l: { Shoulder: [0, -6, 3], UpperArm: [24, 22, -46], LowerArm: [0, -98, 10], Hand: [0, 8, -26], UpperLeg: [0, 0, 11], LowerLeg: [0, 0, 0], Foot: [0, 14, -11] } },
  arme: { label: 'Verschränkt', g: 'ruhe', hl: 'sanft', reach: { l: ['upperChest', -.070, -.070, .150], r: ['upperChest', .060, -.135, .128], pl: [1, -.65, .30], auf: { l: 'arm', r: [.86, .12, -.42] } }, c: { spine: [-2, 0, 0], chest: [-3, 0, 0], head: [1, -5, 3] }, l: { Shoulder: [0, -8, 0], UpperArm: [-30, -10, -62], LowerArm: [0, -112, 0], Hand: [0, 0, 8], UpperLeg: [0, 0, 8], Foot: [0, 12, -8] } },
  denker: { label: 'Denkend', g: 'ruhe', hl: 'zeigen', hr: 'sanft', reach: { l: ['head', .036, -.095, .100], r: ['upperChest', .075, -.150, .125], pl: [.55, -1, .55], pr: [-1, -.7, .1], auf: { r: 'arm' }, raus: 1 }, c: { hips: [0, 0, 3], spine: [2, -3, -3], chest: [2, -3, -2], neck: [2, 4, 2], head: [5, 9, 7] }, l: { UpperArm: [-60, -20, -50], LowerArm: [0, -130, 0], Hand: [0, -18, 20], UpperLeg: [0, 0, 2], Foot: [0, 7, -5] }, r: { UpperArm: [-20, 20, 62], LowerArm: [0, 100, 0], Hand: [0, 0, -6], UpperLeg: [-9, -10, -3], LowerLeg: [14, 0, 0], Foot: [-5, -12, 0] } },
  a: { label: 'A-Pose', g: 'ruhe', hl: 'offen', l: { Shoulder: [0, 0, -2], UpperArm: [0, 0, -44], LowerArm: [0, -6, 0], UpperLeg: [0, 0, 6], Foot: [0, 4, -6] } },

  sieg: { label: 'Sieg', g: 'gefuehl', hl: 'faust', c: { hips: [0, 6, 3], spine: [-5, 0, -4], chest: [-5, 0, -4], head: [-10, -8, 4] },
    l: { Shoulder: [0, 0, 22], UpperArm: [-14, -10, 62], LowerArm: [0, -22, 8], Hand: [0, 0, 0], UpperLeg: [-4, 0, 5], LowerLeg: [4, 0, 0], Foot: [0, 10, -5] },
    r: { Shoulder: [0, 0, 3], UpperArm: [16, -14, 50], LowerArm: [0, 92, -10], Hand: [0, 0, 24], UpperLeg: [3, 0, -8], LowerLeg: [2, 0, 0], Foot: [0, -14, 8] } },
  peace: { label: 'Peace', g: 'gefuehl', hl: 'peace', hr: 'sanft', hip: [0, 1], reach: { l: ['head', .200, -.050, .060], pl: [.7, -1, -.2] }, c: { hips: [0, -8, 5], spine: [0, 4, -5], chest: [-2, 4, -4], neck: [0, 0, 5], head: [-2, -2, 9] },
    l: { Shoulder: [0, 0, 8], UpperArm: [-84, 0, -36], LowerArm: [0, -128, 0], Hand: [0, 0, 16], UpperLeg: [0, 0, 1], Foot: [0, 6, -4] }, r: { Shoulder: [0, 0, 0], UpperArm: [22, -14, 48], LowerArm: [0, 104, -14], Hand: [0, -10, 34], UpperLeg: [-12, -12, -6], LowerLeg: [24, 0, 0], Foot: [-12, -14, 4] } },
  jubel: { label: 'Jubel', g: 'gefuehl', hl: 'spreiz', c: { hips: [-4, 0, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-12, 0, 0] }, l: { Shoulder: [0, 0, 20], UpperArm: [-10, -8, 48], LowerArm: [0, -26, 6], Hand: [0, 0, -4], UpperLeg: [-2, 0, 9], LowerLeg: [4, 0, 0], Foot: [-2, 12, -9] } },
  gruss: { label: 'Winken', g: 'gefuehl', hl: 'spreiz', hr: 'sanft', c: { hips: [0, 0, -3], spine: [0, 0, 4], chest: [0, 0, 3], head: [0, 0, -7] }, l: { Shoulder: [0, 0, 12], UpperArm: [-82, 0, -18], LowerArm: [0, -84, 0], Hand: [0, 0, -8], UpperLeg: [-8, 6, 4], LowerLeg: [14, 0, 0], Foot: [-5, 10, -4] }, r: { Shoulder: [0, 0, 3], UpperArm: [2, 0, 74], LowerArm: [0, 14, 0], Hand: [0, 0, 5], UpperLeg: [0, -2, 0], Foot: [0, -7, 2] } },
  herz: { label: 'Herz', g: 'gefuehl', hl: 'sanft', reach: { l: ['head', .007, .012, .02], r: ['head', -.007, .012, .02], pl: [1, .15, .05], or: [-.80, -.60, 0, .60, -.80, 0], tip: 1, alt: ['upperChest', .006, -.065, .215] }, c: { hips: [0, 0, 3], spine: [0, 0, -4], head: [0, 0, 6] }, l: { Shoulder: [0, 0, 24], UpperArm: [0, 0, 50], LowerArm: [0, -80, 0], Hand: [0, 0, -46], UpperLeg: [0, 0, 1], Foot: [0, 5, -2] }, r: { UpperLeg: [6, -4, -6], LowerLeg: [44, 0, 0], Foot: [24, 0, 0] } },
  scheu: { label: 'Schüchtern', g: 'gefuehl', hl: 'sanft', reach: { l: ['hips', .032, -.055, .165], r: ['hips', -.032, -.055, .165], pl: [1, -.1, -.35], or: [-.42, -.90, .05, 0, -.05, -1], vor: .030 }, c: { hips: [3, 0, 0], spine: [5, 0, 0], chest: [4, 0, 0], neck: [6, 5, 0], head: [8, 8, 7] }, l: { Shoulder: [0, -8, 8], UpperArm: [-16, -10, -74], LowerArm: [0, -34, 0], Hand: [0, 0, 0], UpperLeg: [-5, -9, -1], LowerLeg: [10, 0, 0], Foot: [-4, -9, 1] } },
  bogen: { label: 'Verbeugung', g: 'gefuehl', hl: 'offen', c: { hips: [38, 0, 0], spine: [10, 0, 0], chest: [6, 0, 0], neck: [4, 0, 0], head: [6, 0, 0] }, l: { UpperArm: [-46, 0, -80], LowerArm: [0, -8, 0], UpperLeg: [-38, 0, 1], Foot: [0, 4, -1] } },
  mies: { label: 'Geknickt', g: 'gefuehl', hl: 'locker', c: { hips: [6, 0, 0], spine: [16, 0, 0], chest: [12, 0, 0], upperChest: [8, 0, 0], neck: [18, 0, 0], head: [20, 0, 0] }, l: { Shoulder: [0, -14, -6], UpperArm: [-34, 0, -80], LowerArm: [0, -8, 0], UpperLeg: [-12, -4, 2], LowerLeg: [16, 0, 0], Foot: [-10, 2, -2] } },

  kampf: { label: 'Deckung', g: 'kampf', hl: 'faust', c: { hips: [6, -34, 0], spine: [8, 6, 0], chest: [5, 8, 0], upperChest: [3, 6, 0], neck: [-5, 7, 0], head: [-7, 9, 0] },
    l: { Shoulder: [0, -10, 0], UpperArm: [-46, -18, -58], LowerArm: [0, -92, 0], Hand: [0, 0, 0], UpperLeg: [-44, 8, 9], LowerLeg: [52, 0, 0], Foot: [-14, 6, -6] },
    r: { Shoulder: [0, 8, 0], UpperArm: [-14, 30, 62], LowerArm: [0, 122, 0], Hand: [0, 0, 0], UpperLeg: [20, -26, -10], LowerLeg: [17, 0, 0], Foot: [6, -12, 6], Toes: [-34, 0, 0] } },
  flex: { label: 'Bizeps', g: 'kampf', hl: 'faust', waffe: 1, c: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [2, 12, 0] }, l: { Shoulder: [0, 0, 12], UpperArm: [-90, 0, 6], LowerArm: [0, -118, 0], Hand: [0, -12, 0], UpperLeg: [-2, 0, 8], LowerLeg: [3, 0, 0], Foot: [-1, 14, -8] } },
  kraft: { label: 'Energie', g: 'kampf', hl: 'faust', c: { hips: [4, 0, 0], spine: [4, 0, 0], chest: [-6, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0] }, l: { Shoulder: [0, 10, 2], UpperArm: [18, 10, -44], LowerArm: [0, -104, -8], Hand: [0, 0, 0], UpperLeg: [-30, 12, 22], LowerLeg: [46, 0, 0], Foot: [-18, 12, -18] } },
  strahl: { label: 'Strahl', g: 'kampf', hl: 'spreiz', reach: { l: ['upperChest', .034, .010, .520], r: ['upperChest', -.034, .010, .520], pl: [1, -.8, 0], hand: [-78, 0, 0] }, c: { hips: [8, 0, 0], spine: [6, 0, 0], chest: [4, 0, 0], head: [-8, 0, 0] }, l: { Shoulder: [0, -16, 0], UpperArm: [-60, -40, -30], LowerArm: [0, -20, 0], Hand: [0, 0, 74], UpperLeg: [-44, 8, 12], LowerLeg: [50, 0, 0], Foot: [-14, 6, -8] }, r: { UpperLeg: [16, -20, -12], LowerLeg: [5, 0, 0], Foot: [8, -10, 8], Toes: [-34, 0, 0] } },
  zauber: { label: 'Zauber', g: 'kampf', hl: 'spreiz', hr: 'kralle', c: { hips: [2, 26, 0], spine: [0, 6, 0], chest: [0, 8, 0], neck: [0, -18, 0], head: [-2, -20, 0] }, l: { Shoulder: [0, -8, 4], UpperArm: [0, -44, 2], LowerArm: [0, -8, 0], Hand: [0, 0, 70], UpperLeg: [-30, 0, 10], LowerLeg: [36, 0, 0], Foot: [-8, 0, -8] }, r: { Shoulder: [0, 0, -12], UpperArm: [24, 20, 10], LowerArm: [0, 108, 0], Hand: [0, 0, -20], UpperLeg: [16, -20, -12], LowerLeg: [10, 0, 0], Foot: [-12, -18, 10] } },
  tritt: { label: 'Hoher Tritt', g: 'kampf', hl: 'faust', c: { hips: [0, 62, 38], spine: [0, -12, -10], chest: [0, -14, -8], neck: [0, -14, -10], head: [0, -18, -12] }, l: { UpperArm: [-20, -10, -58], LowerArm: [0, -96, 0], UpperLeg: [-4, 0, 62], LowerLeg: [4, 0, 0], Foot: [30, 0, 0] }, r: { UpperArm: [-10, 24, 56], LowerArm: [0, 112, 0], UpperLeg: [-3, 0, -38], LowerLeg: [6, 0, 0], Foot: [0, -8, 0] } },

  lauf: { label: 'Sprint', g: 'boden', hl: 'locker', c: { hips: [14, 0, 0], spine: [6, -9, 0], chest: [4, -10, 0], neck: [-8, 8, 0], head: [-10, 10, 0] },
    l: { Shoulder: [0, 6, 0], UpperArm: [44, 0, -66], LowerArm: [0, -86, 0], Hand: [0, 0, 0], UpperLeg: [-74, 0, 2], LowerLeg: [88, 0, 0], Foot: [-4, 0, 0] },
    r: { Shoulder: [0, 10, 0], UpperArm: [-50, 8, 68], LowerArm: [0, 88, 0], Hand: [0, 0, 0], UpperLeg: [22, 0, -2], LowerLeg: [24, 0, 0], Foot: [30, 0, 0], Toes: [-24, 0, 0] } },
  sprung: { label: 'Luftsprung', g: 'boden', y: .24, hl: 'spreiz', c: { hips: [-6, 0, 4], spine: [-8, 0, -4], chest: [-6, 0, -3], head: [-6, 0, 4] }, l: { Shoulder: [0, 0, 18], UpperArm: [-10, -6, 46], LowerArm: [0, -20, 0], UpperLeg: [-52, 8, 14], LowerLeg: [86, 0, 0], Foot: [34, 0, 0] }, r: { Shoulder: [0, 0, -16], UpperArm: [-6, 6, -36], LowerArm: [0, 24, 0], UpperLeg: [16, 0, -10], LowerLeg: [62, 0, 0], Foot: [38, 0, 0] } },
  flug: { label: 'Flug', g: 'boden', y: .40, hl: 'faust', hr: 'faust', c: { hips: [58, 0, 0], spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-22, 0, 0], head: [-24, 0, 0] }, l: { Shoulder: [0, 0, 26], UpperArm: [0, -10, 78], LowerArm: [0, -4, 0], UpperLeg: [16, 0, 2], LowerLeg: [8, 0, 0], Foot: [48, 0, 0] }, r: { UpperArm: [26, 0, 78], LowerArm: [0, 14, 0], UpperLeg: [-22, 0, -2], LowerLeg: [58, 0, 0], Foot: [44, 0, 0] } },
  landung: { label: 'Landung', g: 'boden', hl: 'faust', hr: 'offen', reach: { l: ['floor', .17, .050, .33], pl: [.5, .3, -.6] }, c: { hips: [38, 10, 0], spine: [16, 0, 4], chest: [12, 0, 4], neck: [-22, 0, 0], head: [-24, -6, 0] }, l: { Shoulder: [0, -6, -10], UpperArm: [-64, 0, -72], LowerArm: [0, -8, 0], Hand: [0, 0, 0], UpperLeg: [-54, 10, 10], LowerLeg: [118, 0, 0], Foot: [34, 0, 0], Toes: [-46, 0, 0] }, r: { Shoulder: [0, 0, 0], UpperArm: [58, -16, 40], LowerArm: [0, 12, 0], UpperLeg: [-128, -24, -14], LowerLeg: [104, 0, 0], Foot: [-14, 0, 4] } },
  knien: { label: 'Knien', g: 'boden', hl: 'sanft', reach: { l: ['leftUpperLeg', .01, -.255, .085], pl: [1, .1, -.5] }, c: { hips: [2, 0, 0], spine: [6, 0, 0], chest: [4, 0, 0], head: [2, 0, 0] }, l: { UpperArm: [-40, 0, -62], LowerArm: [0, -60, 0], Hand: [0, 0, 6], UpperLeg: [-99, 6, 5], LowerLeg: [97, 0, 0], Foot: [0, 0, -4] }, r: { UpperArm: [3, 0, 72], LowerArm: [0, 16, 0], UpperLeg: [2, 0, -3], LowerLeg: [94, 0, 0], Foot: [40, 0, 0], Toes: [-48, 0, 0] } },
  stuhl: { label: 'Sitzen', g: 'boden', hl: 'sanft', reach: { l: ['leftUpperLeg', .01, -.27, .085], r: ['rightUpperLeg', -.01, -.27, .085], pl: [1, .1, -.5] }, c: { hips: [-8, 0, 0], spine: [8, 0, 0], chest: [6, 0, 0], head: [-2, 0, 0] }, l: { UpperArm: [-20, 0, -58], LowerArm: [0, -36, 0], Hand: [0, 0, 8], UpperLeg: [-80, 0, 12], LowerLeg: [88, 0, 0], Foot: [0, 8, -8] } },
  sitz: { label: 'Schneidersitz', g: 'boden', hl: 'sanft', step: { l: ['hips', -.075, -.075, .235], r: ['hips', .085, -.060, .315], pl: [1, .16, .42] }, reach: { l: ['leftUpperLeg', .02, -.225, .085], r: ['rightUpperLeg', -.02, -.225, .085], pl: [1, 0, -.6], fd: [1, .25] }, c: { hips: [-10, 0, 0], spine: [8, 0, 0], chest: [6, 0, 0], head: [1, 0, 0] }, l: { UpperArm: [-20, 0, -58], LowerArm: [0, -36, 0], Hand: [0, 0, 6], UpperLeg: [-88, 0, 50], LowerLeg: [120, 0, 0], Foot: [34, 0, 20] }, r: { UpperLeg: [-88, 0, -50], LowerLeg: [120, 0, 0], Foot: [34, 0, -20] } },
  seiza: { label: 'Fersensitz', g: 'boden', hl: 'offen', reach: { l: ['leftUpperLeg', 0, -.235, .085], r: ['rightUpperLeg', 0, -.235, .085], pl: [1, .1, -.35] }, c: { hips: [0, 0, 0], spine: [2, 0, 0], chest: [1, 0, 0], head: [2, 0, 0] }, l: { UpperArm: [-20, 0, -76], LowerArm: [0, -50, 0], Hand: [0, 0, 14], UpperLeg: [-73, 6, 3], LowerLeg: [160, 0, 0], Foot: [62, 0, 0], Toes: [10, 0, 0] } },
  hocke: { label: 'Hocke', g: 'boden', hl: 'sanft', step: { l: ['hips', .125, -.250, .135], r: ['hips', -.125, -.250, .135], pl: [.55, .35, 1] }, reach: { l: ['leftUpperLeg', .015, -.255, .085], r: ['rightUpperLeg', -.015, -.255, .085], pl: [1, -.1, -.5], fd: [1, .35] }, c: { hips: [12, 0, 0], spine: [18, 0, 0], chest: [12, 0, 0], neck: [-12, 0, 0], head: [-14, 0, 6] }, l: { UpperArm: [-60, 0, -50], LowerArm: [0, -70, 0], Hand: [0, 0, -10], UpperLeg: [-120, 0, 14], LowerLeg: [130, 0, 0], Foot: [6, 6, 0], Toes: [-30, 0, 0] } },
};

/** Knochen, die in Posen gespeichert werden (Finger laufen ueber Handformen) */
export const BONES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', ...['left', 'right'].flatMap((s) => ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((b) => s + b))];
const mir = (r) => [r[0], -r[1], -r[2]], ZERO = [0, 0, 0];

/** Drehung (Grad) eines Knochens in einer Vorgabe- oder eigenen Pose */
export function rotOf(p, b) {
  if (p.b) return p.b[b] || ZERO;
  if (p.c?.[b]) return p.c[b];
  if (b.startsWith('left')) return p.l?.[b.slice(4)] || ZERO;
  if (b.startsWith('right')) { const k = b.slice(5); return p.r?.[k] || (p.l?.[k] ? mir(p.l[k]) : ZERO); }
  return ZERO;
}
export const handOf = (p, side) => (p.b ? p[side ? 'r' : 'l'] : side ? p.hr || p.hl : p.hl) || 'locker';
export const poseBy = (x) => (typeof x === 'string' ? POSES[x] || POSES.stand : x);

const D = Math.PI / 180, e = new THREE.Euler();
export const quat = (r, out = new THREE.Quaternion()) => out.setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ'));
export const euler = (q) => { e.setFromQuaternion(q, 'XYZ'); return [e.x, e.y, e.z].map((v) => Math.round(v / D * 10) / 10); };

/** Fingerdrehung aus einer Handform */
export function fingerRot(bone, shapeL, shapeR) {
  const right = bone.startsWith('right'), k = bone.replace(/^(left|right)/, ''), r = (HANDS[right ? shapeR : shapeL] || HANDS.locker).f[k] || ZERO;
  return right ? mir(r) : r;
}
/** Quaternionen aller Knochen fuer einen Posennamen oder ein Posenobjekt */
export function poseQuats(bones, x) {
  const p = poseBy(x), hl = handOf(p, 0), hr = handOf(p, 1);
  const eng = bones.frau && x === 'stand' ? { UpperLeg: [0, 0, .9], Foot: [-2, 7, -.9] } : bones.frau && x === 'stuhl' ? { UpperLeg: [-80, 0, 1.5], Foot: [0, 4, -1.5] } : bones.frau && x === 'hocke' ? { UpperLeg: [-120, 0, 1.5], Foot: [6, 4, 0] } : null; // schmalerer Stand der weiblichen Grundfigur, im Sitzen Knie beieinander
  return bones.map((b) => { if (eng) { const k = eng[b.replace(/^(left|right)/, '')]; if (k) return quat(b[0] === 'r' ? mir(k) : k); } return quat(isFinger(b) ? fingerRot(b, hl, hr) : rotOf(p, b)); });
}

// ---------- Eigene Posen: { b:{Knochen:[x,y,z]}, l, r (Handformen), y (Hoehe), m:[x,z] (Versatz der Huefte) }
export const blank = () => ({ b: {}, l: 'locker', r: 'locker', y: 0, m: [0, 0] });
export function cleanPose(o) {
  if (!o || typeof o !== 'object' || !o.b || typeof o.b !== 'object') return null;
  const n = (v, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : 0), out = blank();
  for (const k of BONES) if (Array.isArray(o.b[k])) out.b[k] = [0, 1, 2].map((i) => Math.round(n(o.b[k][i], -180, 180) * 10) / 10);
  out.l = HANDS[o.l] ? o.l : 'locker'; out.r = HANDS[o.r] ? o.r : 'locker'; out.y = n(o.y, 0, 1.5); out.m = [n(o.m?.[0], -.6, .6), n(o.m?.[1], -.6, .6)];
  return out;
}
const flip = (k) => (k.startsWith('left') ? 'right' + k.slice(4) : k.startsWith('right') ? 'left' + k.slice(5) : k);
/** Seiten tauschen */
export function mirror(p) { const o = { ...p, b: {}, l: p.r, r: p.l, m: [-p.m[0], p.m[1]] }; for (const k in p.b) o.b[flip(k)] = mir(p.b[k]); return o; }
/** Eine Seite auf die andere uebertragen (from: 'left' | 'right') */
export function symmetric(p, from = 'left') {
  const o = { ...p, b: {}, l: from === 'left' ? p.l : p.r, r: from === 'left' ? p.l : p.r, m: [0, p.m[1]] };
  for (const k in p.b) { if (k.startsWith(from)) { o.b[k] = p.b[k]; o.b[flip(k)] = mir(p.b[k]); } else if (!/^(left|right)/.test(k)) o.b[k] = [p.b[k][0], 0, 0]; }
  return o;
}
