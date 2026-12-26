// Bewegungen: prozedural ueber die Pose gelegt. Rueckgabe: Zusatzdrehungen (Grad), Hoehe, Drehung.
const S = Math.sin, C = Math.cos, P = Math.PI, cl = (x) => Math.max(0, Math.min(1, x)), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export const MOVES = { gehen: 'Gehen', joggen: 'Joggen', springen: 'Springen', drehen: 'Drehen', boxen: 'Boxen', tanzen: 'Tanzen' };
export const LOOPS = new Set(['gehen', 'joggen', 'boxen', 'tanzen']);
const stride = (ph, a) => { // ein Bein: Phase 0 = Fuss vorn aufgesetzt
  const s = S(ph), k = Math.max(0, S(ph + 2.2)); return [[-a.th * C(ph) - a.lean, 0, 0], [a.kn0 + a.kn * k * k + a.kn * .12 * Math.max(0, C(ph)), 0, 0], [a.ft * S(ph + .6), 0, 0]]; };
/** t: Zeit seit Start. Liefert { q:{Knochen:[x,y,z]}, y, yaw, w (Anteil), base } */
export function move(name, t) {
  const q = {}; let y = 0, yaw = 0, w = 1, end = false, ground = true;
  if (name === 'gehen' || name === 'joggen') {
    const run = name === 'joggen', f = run ? 8.6 : 5.0, a = run ? { th: 40, kn: 82, kn0: 14, ft: 18, lean: 10 } : { th: 23, kn: 50, kn0: 4, ft: 13, lean: 1 }, p = t * f; const L = stride(p, a), R = stride(p + P, a);
    [q.leftUpperLeg, q.leftLowerLeg, q.leftFoot] = L; [q.rightUpperLeg, q.rightLowerLeg, q.rightFoot] = R; const ar = run ? 38 : 20, el = run ? -88 : -20, dn = run ? 68 : 74, sw = C(p);
    q.leftUpperArm = [ar * sw + (run ? 8 : 0), 0, -dn]; q.rightUpperArm = [-ar * sw + (run ? 8 : 0), 0, dn]; q.leftLowerArm = [0, el - (run ? 14 : 8) * (1 - sw), 0]; q.rightLowerArm = [0, -el + (run ? 14 : 8) * (1 + sw), 0];
    q.hips = [run ? 7 : 1, 7 * C(p), 2.5 * S(p)]; q.spine = [run ? 5 : 1, -6 * C(p), -2.5 * S(p)]; q.chest = [0, -7 * C(p), -1.5 * S(p)]; q.head = [run ? -7 : -1, 6 * C(p), 0]; y = run ? .045 * Math.max(0, S(2 * p + .4)) : 0;
  } else if (name === 'boxen') {
    const T = 1.15, c = (t % T) / T, side = Math.floor(t / T) % 2, b = ez(c / .16) * (1 - ez((c - .30) / .34)), bo = S(t * 7.4) * 1; // Schlag raus, zurueck
    const g = { hips: [6, -34, 0], spine: [8, 6, 0], chest: [5, 8, 0], neck: [-5, 7, 0], head: [-7, 9, 0], leftUpperArm: [-46, -18, -58], leftLowerArm: [0, -92, 0], rightUpperArm: [-14, 30, 62], rightLowerArm: [0, 122, 0], leftUpperLeg: [-44 + bo * 3, 8, 9], leftLowerLeg: [52 - bo * 5, 0, 0], leftFoot: [-14, 6, -6], rightUpperLeg: [18, -26, -10], rightLowerLeg: [32 - bo * 4, 0, 0], rightFoot: [-18, -16, 6] };
    Object.assign(q, g); if (side) { q.rightUpperArm = [-14 - 8 * b, 30 + 46 * b, 62 - 52 * b]; q.rightLowerArm = [0, 122 - 112 * b, 0]; q.spine = [8, 6 + 22 * b, 0]; q.chest = [5, 8 + 26 * b, 0]; q.hips = [6, -34 + 22 * b, 0]; q.head = [-7, 9 - 34 * b, 0]; } else { q.leftUpperArm = [-46 + 26 * b, -18 - 48 * b, -58 + 48 * b]; q.leftLowerArm = [0, -92 + 84 * b, 0]; q.chest = [5, 8 - 16 * b, 0]; q.head = [-7, 9 + 12 * b, 0]; } q.fist = 1; y = .010 * Math.max(0, bo);
  } else if (name === 'tanzen') {
    const p = t * 5.6, s = S(p), c = S(p * .5); q.hips = [0, 10 * c, 7 * s]; q.spine = [2, -7 * c, -8 * s]; q.chest = [0, -8 * c, -5 * s]; q.head = [4 * S(2 * p), 6 * c, 6 * s]; q.leftUpperLeg = [-14 - 9 * s, 6, 7 - 5 * s]; q.rightUpperLeg = [-14 + 9 * s, -6, -7 - 5 * s]; q.leftLowerLeg = [26 + 16 * s, 0, 0]; q.rightLowerLeg = [26 - 16 * s, 0, 0]; q.leftFoot = [-12 - 7 * s, 8, -5]; q.rightFoot = [-12 + 7 * s, -8, 5];
    q.leftUpperArm = [-34 - 24 * s, -10, -34 + 34 * c]; q.rightUpperArm = [-34 + 24 * s, 10, 34 + 34 * c]; q.leftLowerArm = [0, -76 - 26 * S(p + 1), 0]; q.rightLowerArm = [0, 76 - 26 * S(p + 1), 0]; q.leftShoulder = [0, 0, 7 * s]; q.rightShoulder = [0, 0, 7 * s];
  } else if (name === 'springen') {
    const cr = .34, air = .62, ld = .5, T = cr + air + ld; const crouch = t < cr ? ez(t / cr) : t < cr + .10 ? 1 - ez((t - cr) / .10) : t > cr + air ? S(cl((t - cr - air) / ld) * P) ** .8 * .8 : 0, a = t > cr && t < cr + air ? (t - cr) / air : -1; w = t < cr ? 1 : t > T - .22 ? 1 - ez((t - T + .22) / .22) : 1; end = t > T;
    const up = a >= 0 ? S(a * P) : 0; y = a >= 0 ? .46 * 4 * a * (1 - a) : 0; const arm = t < cr ? -crouch * 48 : up * 1; q.leftUpperLeg = [-58 * crouch + -30 * up, 4, 5]; q.rightUpperLeg = [-58 * crouch + 6 * up, -4, -5]; q.leftLowerLeg = [98 * crouch + 62 * up, 0, 0]; q.rightLowerLeg = [98 * crouch + 40 * up, 0, 0]; q.leftFoot = [-40 * crouch + 34 * up, 5, -4]; q.rightFoot = [-40 * crouch + 34 * up, -5, 4]; q.spine = [16 * crouch - 6 * up, 0, 0]; q.chest = [10 * crouch - 6 * up, 0, 0]; q.head = [-14 * crouch - 6 * up, 0, 0];
    q.leftUpperArm = [t < cr ? 46 * crouch : -20 * up, 0, -72 + 116 * up]; q.rightUpperArm = [t < cr ? 46 * crouch : -20 * up, 0, 72 - 116 * up]; q.leftLowerArm = [0, -24 - 14 * up, 0]; q.rightLowerArm = [0, 24 + 14 * up, 0]; ground = a < 0;
  } else if (name === 'drehen') {
    const T = 1.35, e = ez(t / T); yaw = e * P * 2 * (1); end = t > T; w = Math.min(ez(t / .22), 1 - ez((t - T + .25) / .25)); const u = S(cl(t / T) * P); q.leftUpperArm = [-8, 0, -72 + 52 * u]; q.rightUpperArm = [-8, 0, 72 - 52 * u]; q.leftLowerArm = [0, -14, 0]; q.rightLowerArm = [0, 14, 0]; q.leftUpperLeg = [-6 * u, 0, 3]; q.leftLowerLeg = [16 * u, 0, 0]; q.leftFoot = [-10 * u, 5, -3]; q.rightUpperLeg = [-30 * u, 0, -2]; q.rightLowerLeg = [64 * u, 0, 0]; q.rightFoot = [18 * u, 0, 2];
  } else return null;
  return { q, y, yaw, w, end, ground };
}
