// Posen: Drehungen in Grad je Knochen. "l" = linke Seite; ohne eigenen "r"-Eintrag wird gespiegelt.
import * as THREE from './three.module.min.js';
const FI = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const hand = (c, th = c, sp = 0) => Object.fromEntries(FI.flatMap((f, i) => ['Proximal', 'Intermediate', 'Distal'].map((s, k) => [f + s, f === 'Thumb' ? [[0, 18 * th, -8 * th], [0, 34 * th, 0], [0, 40 * th, 0]][k] : [0, k ? 0 : (2.5 - i) * sp, -[62, 88, 62][k] * c * (1 + (i - 2) * .05)]])));
const relax = hand(.28, .35, 2), fist = hand(1, 1), open = hand(.06, .1, 5), soft = hand(.18, .3, 3);
export const POSES = {
  stand: { label: 'Locker', l: { Shoulder: [0, 0, -3], UpperArm: [3, 0, -73], LowerArm: [0, -13, 0], Hand: [0, 0, -3], UpperLeg: [0, 0, 2.5], LowerLeg: [2, 0, 0], Foot: [-2, 7, -2.5], ...relax } },
  kontra: { label: 'Lässig', hip: [1, 0], c: { hips: [0, 5, -4], spine: [0, -3, 5], chest: [0, -3, 3], upperChest: [0, -1, 1], neck: [0, 3, -2], head: [2, 4, -5] },
    l: { Shoulder: [0, 0, 4], UpperArm: [22, 14, -48], LowerArm: [0, -104, 14], Hand: [0, 10, -34], UpperLeg: [-13, 10, 9], LowerLeg: [20, 0, 0], Foot: [-7, 12, -5], ...soft },
    r: { Shoulder: [0, 0, 3], UpperArm: [2, 0, 76], LowerArm: [0, 10, 0], Hand: [0, 0, 5], UpperLeg: [0, -2, 1], LowerLeg: [0, 0, 0], Foot: [0, -7, 3], ...relax } },
  held: { label: 'Held', hip: [1, 1], c: { spine: [-3, 0, 0], chest: [-4, 0, 0], head: [-3, 0, 0] }, l: { Shoulder: [0, -6, 3], UpperArm: [24, 22, -46], LowerArm: [0, -98, 10], Hand: [0, 8, -26], UpperLeg: [0, 0, 11], LowerLeg: [0, 0, 0], Foot: [0, 14, -11], ...fist } },
  kampf: { label: 'Kampf', c: { hips: [6, -34, 0], spine: [8, 6, 0], chest: [5, 8, 0], upperChest: [3, 6, 0], neck: [-5, 7, 0], head: [-7, 9, 0] },
    l: { Shoulder: [0, -10, 0], UpperArm: [-46, -18, -58], LowerArm: [0, -92, 0], Hand: [0, 0, 0], UpperLeg: [-44, 8, 9], LowerLeg: [52, 0, 0], Foot: [-14, 6, -6], ...fist },
    r: { Shoulder: [0, 8, 0], UpperArm: [-14, 30, 62], LowerArm: [0, 122, 0], Hand: [0, 0, 0], UpperLeg: [18, -26, -10], LowerLeg: [32, 0, 0], Foot: [-18, -16, 6], ...fist } },
  flex: { label: 'Bizeps', c: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [2, 12, 0] }, l: { Shoulder: [0, 0, 12], UpperArm: [-90, 0, 6], LowerArm: [0, -118, 0], Hand: [0, -12, 0], UpperLeg: [-2, 0, 8], LowerLeg: [3, 0, 0], Foot: [-1, 14, -8], ...fist } },
  sieg: { label: 'Sieg', c: { hips: [0, 6, 3], spine: [-5, 0, -4], chest: [-5, 0, -4], head: [-10, -8, 4] },
    l: { Shoulder: [0, 0, 22], UpperArm: [-14, -10, 62], LowerArm: [0, -22, 8], Hand: [0, 0, 0], UpperLeg: [-4, 0, 5], LowerLeg: [4, 0, 0], Foot: [0, 10, -5], ...fist },
    r: { Shoulder: [0, 0, 3], UpperArm: [16, -14, 50], LowerArm: [0, 92, -10], Hand: [0, 0, 24], UpperLeg: [3, 0, -8], LowerLeg: [2, 0, 0], Foot: [0, -14, 8], ...fist } },
  lauf: { label: 'Sprint', c: { hips: [14, 0, 0], spine: [6, -9, 0], chest: [4, -10, 0], neck: [-8, 8, 0], head: [-10, 10, 0] },
    l: { Shoulder: [0, 6, 0], UpperArm: [44, 0, -66], LowerArm: [0, -86, 0], Hand: [0, 0, 0], UpperLeg: [-74, 0, 2], LowerLeg: [88, 0, 0], Foot: [-4, 0, 0], ...soft },
    r: { Shoulder: [0, 10, 0], UpperArm: [-50, 8, 68], LowerArm: [0, 88, 0], Hand: [0, 0, 0], UpperLeg: [22, 0, -2], LowerLeg: [24, 0, 0], Foot: [30, 0, 0], Toes: [-24, 0, 0], ...soft } },
  a: { label: 'A-Pose', l: { Shoulder: [0, 0, -2], UpperArm: [0, 0, -44], LowerArm: [0, -6, 0], UpperLeg: [0, 0, 6], Foot: [0, 4, -6], ...open } },
};
const D = Math.PI / 180, e = new THREE.Euler();
export function poseQuats(bones, name) {
  const p = POSES[name] || POSES.stand;
  return bones.map((b) => {
    let r = p.c?.[b];
    if (!r) { const left = b.startsWith('left'), k = b.replace(/^(left|right)/, ''); if (left) r = p.l?.[k]; else if (b.startsWith('right')) { r = p.r?.[k]; if (!r && p.l?.[k]) { const q = p.l[k]; r = [q[0], -q[1], -q[2]]; } else if (r && FI.some((f) => k.startsWith(f))) r = [r[0], -r[1], -r[2]]; } }
    r ||= [0, 0, 0]; return new THREE.Quaternion().setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ'));
  });
}
