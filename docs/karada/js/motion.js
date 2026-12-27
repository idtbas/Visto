// Bewegungen. Jede liefert zur Zeit t einen Zustand:
//   q     Zusatzdrehungen je Knochen in Grad        w     Anteil gegenueber der Grundpose (0..1)
//   y     Hoehe in Metern                            free  1 = frei in der Luft (Huefte folgt nur y)
//   yaw, pitch, roll  Drehung des ganzen Koerpers    hl/hr Handformen
//   reach Zielpunkte der Haende                      x     Mimik       fx  Effekte
import * as THREE from './three.module.min.js';
import { POSES, BONES, rotOf, handOf, poseQuats, isFinger } from './pose.js';

const S = Math.sin, C = Math.cos, P = Math.PI, TAU = P * 2;
const cl = (x) => Math.max(0, Math.min(1, x)), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const out3 = (x) => 1 - (1 - cl(x)) ** 3, zk = (x) => ez(cl(x) ** .7), mix = (a, b, t) => a + (b - a) * t;
const rotMix = (a, b, t) => [0, 1, 2].map((i) => mix(a[i], b[i], t));

// Ein Bein im Schritt. Phase 0 = Fuss vorn aufgesetzt
/** eben > 0: Laufweg im Film. Der aufgesetzte Fuss wandert gleichmaessig nach hinten, damit er auf dem Boden nicht rutscht; Wert = Anteil am Umlauf, in dem er steht */
export const LAUF = { eben: 0 };
const welle = (ph, st) => { let u = ph / TAU + .5 * (st - .5); u -= Math.floor(u); if (u < st) return 1 - 2 * u / st; const L = 1 - st, x = (u - st) / L, m = -2 * L / st, a = x * x * (3 - 2 * x); return -1 + 2 * a + m * (x * x * x - 2 * x * x + x) + m * (x * x * x - x * x); };
export const stride = (ph, a) => {
  const k = Math.max(0, S(ph + 2.2)), c = LAUF.eben ? welle(ph, a.st || .56) : C(ph);
  return [[-a.th * c - a.lean, 0, a.out || 0], [a.kn0 + a.kn * k * k + a.kn * .12 * Math.max(0, C(ph)), 0, 0], [a.ft * S(ph + .6) + (a.ft0 || 0), 0, 0]];
};
const legs = (q, p, a) => {
  [q.leftUpperLeg, q.leftLowerLeg, q.leftFoot] = stride(p, a);
  const r = stride(p + P, a); r[0][2] *= -1; [q.rightUpperLeg, q.rightLowerLeg, q.rightFoot] = r;
};
export const arms = (q, l, le, r, re) => { q.leftUpperArm = l; q.leftLowerArm = le; q.rightUpperArm = r; q.rightLowerArm = re; };
export const pose = (name, over = {}) => { const o = {}; for (const b of BONES) o[b] = rotOf(POSES[name], b); return Object.assign(o, over); };

/** Folge von Stellungen [[Zeit, Drehungen], …], weich verbunden. e: 'zack' = schnell hinein */
export function seq(t, keys) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], u = b === a ? 0 : cl((t - a[0]) / (b[0] - a[0])), k = b[2] === 'zack' ? zk(u) : ez(u), q = {};
  for (const n of BONES) q[n] = rotMix(a[1][n] || [0, 0, 0], b[1][n] || [0, 0, 0], k);
  return q;
}
export const fade = (t, T, a = .2, b = .25) => Math.min(ez(t / a), 1 - ez((t - T + b) / b));

const run = (t, o) => {
  const q = {}, p = t * o.f, c = C(p); legs(q, p, o.leg);
  arms(q, [o.ar * c + o.ab, 0, -o.dn], [0, o.el - o.es * (1 - c), 0], [-o.ar * c + o.ab, 0, o.dn], [0, -o.el + o.es * (1 + c), 0]);
  q.hips = [o.lean, o.hy * c, o.hz * S(p)]; q.spine = [o.sp, -o.hy * .9 * c, -o.hz * S(p)]; q.chest = [0, -o.hy * c, -o.hz * .6 * S(p)]; q.neck = [o.nk || 0, 0, 0]; q.head = [o.hd, o.hy * .85 * c, 0];
  if (!o.fl) return { q, y: 0 }; const [a, b, A] = o.fl; let h = p / P; h -= Math.floor(h); if (h < b - 1) h += 1; /* Flugphase vom Abdruck a bis zur Landung b (Anteil eines Schritts), Bogenhoehe A in Metern */
  return { q, y: 0, fl: { u: h >= a && h <= b ? (h - a) / (b - a) : -1, A } };
};

const air = (t, cr, T, h) => { const a = (t - cr) / T; return a > 0 && a < 1 ? { a, y: h * 4 * a * (1 - a), free: Math.min(1, Math.min(a, 1 - a) * 9) } : { a: a <= 0 ? 0 : 1, y: 0, free: 0 }; };
/** Hocke vor und nach dem Sprung. Das Tempo der Huefte geht nahtlos in den Flug ueber (und aus ihm heraus), h: Sprunghoehe */
const crouch = (t, cr, T, ld, h) => {
  const te = .5 * T / (4 * h); if (t < cr) { const u = cl((t - cr + te) / te); return ez(t / (cr - te * .7)) * Math.sqrt(1 - u * u); }
  const x = t - cr - T; return x > 0 ? .85 * Math.sqrt(x / te * Math.exp(1 - x / te)) * (1 - ez((x - ld * .45) / (ld * .55))) : 0;
};
/** Abdruck ueber die Zehenspitzen: gestreckte Fuesse vom Absprung bis zum hoechsten Punkt */
const spitz = (t, cr, a) => (t < cr ? cl((t - cr + .09) / .09) ** 2 : a < .5 ? 1 : 0);

export const MOVES = {
  // --- Fortbewegung
  gehen: { label: 'Gehen', g: 'lauf', T: TAU / 5, f: (t) => Object.assign(run(t, { f: 5, leg: { th: 23, kn: 50, kn0: 4, ft: 13, lean: 1 }, ar: 20, ab: 0, dn: 74, el: -20, es: 8, lean: 1, sp: 1, hd: -1, hy: 7, hz: 2.5, b: 0 }), { air: .2 }) },
  stolz: { label: 'Laufsteg', g: 'lauf', T: TAU / 5.2, f: (t) => { const m = run(t, { f: 5.2, leg: { th: 27, kn: 42, kn0: 1, ft: 15, lean: 2, out: -2.5 }, ar: 26, ab: 4, dn: 78, el: -8, es: 5, lean: -2, sp: -3, hd: 1, hy: 11, hz: 6.5, b: 0 }); m.hip = [0, 1]; m.hl = 'sanft'; m.x = 'laecheln'; m.air = .22; return m; } },
  joggen: { label: 'Joggen', g: 'lauf', T: TAU / 8.6, f: (t) => { const m = run(t, { f: 8.6, leg: { th: 40, kn: 82, kn0: 14, ft: 18, lean: 10 }, ar: 38, ab: 8, dn: 68, el: -88, es: 14, lean: 7, sp: 5, hd: -7, hy: 7, hz: 2.5, fl: [.52, 1.08, .034] }); m.hl = 'locker'; m.air = .7; return m; } },
  ninja: { label: 'Ninja-Lauf', g: 'lauf', T: TAU / 10.4, f: (t) => { const m = run(t, { f: 10.4, leg: { th: 52, kn: 94, kn0: 16, ft: 20, lean: 18 }, ar: 3, ab: 62, dn: 70, el: -4, es: 2, lean: 24, sp: 10, nk: -14, hd: -18, hy: 5, hz: 2, fl: [.46, 1.10, .040] }); m.hl = 'offen'; m.x = 'ernst'; m.fx = { tempo: 1 }; m.air = 1.5; return m; } },
  schleichen: { label: 'Schleichen', g: 'lauf', T: TAU / 3, f: (t) => { const q = {}, p = t * 3; legs(q, p, { th: 27, kn: 34, kn0: 52, ft: 10, ft0: 4, lean: 36, out: 3 }); const c = C(p); arms(q, [-38 + 14 * c, -12, -58], [0, -82 - 8 * c, 0], [-38 - 14 * c, 12, 58], [0, 82 - 8 * c, 0]); Object.assign(q, { hips: [20, 6 * c, 3 * S(p)], spine: [16, -5 * c, -2 * S(p)], chest: [8, -4 * c, 0], neck: [-16, 0, 0], head: [-16, 24 * S(p * .5), 0], leftHand: [0, 0, 24], rightHand: [0, 0, -24] }); return { q, hl: 'kralle', x: 'fang' }; }, period: TAU / 1.5 },
  // --- Spruenge
  springen: { label: 'Springen', g: 'akro', once: 1, T: 1.46, f: (t) => {
    const cr = .34, A = .62, ld = .5, c = crouch(t, cr, A, ld, .46), a = air(t, cr, A, .46), up = S(a.a * P), sp = Math.max(up, spitz(t, cr, a.a)), q = {};
    Object.assign(q, { leftUpperLeg: [-58 * c - 30 * up, 4, 5], rightUpperLeg: [-58 * c + 6 * up, -4, -5], leftLowerLeg: [98 * c + 62 * up, 0, 0], rightLowerLeg: [98 * c + 40 * up, 0, 0], leftFoot: [-40 * c + 34 * sp, 5, -4], rightFoot: [-40 * c + 34 * sp, -5, 4], spine: [16 * c - 6 * up, 0, 0], chest: [10 * c - 6 * up, 0, 0], head: [-14 * c - 6 * up, 0, 0] });
    arms(q, [t < cr ? 46 * c : -20 * up, 0, -72 + 116 * up], [0, -24 - 14 * up, 0], [t < cr ? 46 * c : -20 * up, 0, 72 - 116 * up], [0, 24 + 14 * up, 0]);
    return { q, arm: .8 * ez(t / .26) * (1 - ez((t - cr - A - .10) / .34)), y: a.y, w: t < cr ? ez(t / .14) : 1 - ez((t - 1.24) / .22), x: up > .1 ? 'froh' : '', hit: cr + A };
  } },
  salto: { label: 'Salto', g: 'akro', once: 1, T: 1.72, f: (t) => {
    const cr = .40, A = .78, ld = .5, c = crouch(t, cr, A, ld, .92), a = air(t, cr, A, .92), u = a.a, tuck = ez((u - .10) / .20) * (1 - ez((u - .62) / .24)), auf = S(cl(u / .3) * P / 2) * (1 - tuck), rise = auf * (1 - ez((u - .84) / .16)), sp = Math.max(tuck + rise, spitz(t, cr, u)), up = auf * (1 - ez((t - cr - A + .14) / .34)), q = {}; // Arme sinken erst mit der Landung
    const leg = [-62 * c - 112 * tuck + 6 * rise, 0, 3], knee = [102 * c + 126 * tuck + 6 * rise, 0, 0];
    Object.assign(q, { leftUpperLeg: leg, rightUpperLeg: [leg[0], 0, -3], leftLowerLeg: knee, rightLowerLeg: knee.slice(), leftFoot: [-40 * c + 30 * sp, 4, -3], rightFoot: [-40 * c + 30 * sp, -4, 3], spine: [18 * c + 20 * tuck - 10 * rise, 0, 0], chest: [10 * c + 12 * tuck - 8 * rise, 0, 0], neck: [-6 * c + 12 * tuck, 0, 0], head: [-12 * c - 10 * rise, 0, 0] });
    const x = t < cr ? 52 * c : -58 * tuck - 10 * up; arms(q, [x, 0, -72 + 128 * up + 8 * tuck], [0, -16 - 62 * tuck, 0], [x, 0, 72 - 128 * up - 8 * tuck], [0, 16 + 62 * tuck, 0]);
    return { q, arm: ez(t / .30) * (1 - ez((t - cr - A - .10) / .34)), y: a.y, free: a.free, pitch: -360 * (u < 1 ? mix(u, ez(u), .55) : 1) * (t > cr ? 1 : 0), w: t < cr ? ez(t / .14) : 1 - ez((t - 1.46) / .26), hl: 'locker', x: 'ernst', hit: cr + A };
  } },
  schraube: { label: 'Schraube', g: 'akro', once: 1, T: 1.62, f: (t) => {
    const cr = .38, A = .72, ld = .5, c = crouch(t, cr, A, ld, .66), a = air(t, cr, A, .66), u = a.a, tw = S(cl(u) * P), sp = Math.max(tw, spitz(t, cr, u)), q = {};
    Object.assign(q, { leftUpperLeg: [-58 * c - 26 * tw, 0, 3 - 3 * tw], rightUpperLeg: [-58 * c + 2 * tw, 0, -3 + 3 * tw], leftLowerLeg: [98 * c + 58 * tw, 0, 0], rightLowerLeg: [98 * c + 10 * tw, 0, 0], leftFoot: [-40 * c + 40 * sp, 4, -4], rightFoot: [-40 * c + 40 * sp, -4, 4], hips: [0, -26 * c, 0], spine: [14 * c - 4 * tw, -16 * c, 0], chest: [8 * c, -12 * c, 0], head: [-10 * c, 20 * c, 0] });
    arms(q, [mix(24 * c, -84, tw), 0, mix(-66, -52, tw)], [0, mix(-26, -118, tw), 0], [mix(24 * c, -84, tw), 0, mix(66, 52, tw)], [0, mix(26, 118, tw), 0]);
    return { q, arm: ez(t / .28) * (1 - ez((t - cr - A - .08) / .32)), y: a.y, free: a.free, yaw: 720 * ez(u) * P / 180, w: t < cr ? ez(t / .14) : 1 - ez((t - 1.38) / .24), hl: 'faust', x: 'ernst', hit: cr + A };
  } },
  drehen: { label: 'Pirouette', g: 'akro', once: 1, T: 1.35, f: (t) => {
    const u = S(cl(t / 1.35) * P), q = { leftUpperLeg: [-6 * u, 0, 3], leftLowerLeg: [12 * u, 0, 0], leftFoot: [6 * u, 5, -3], rightUpperLeg: [-46 * u, -34 * u, -2], rightLowerLeg: [104 * u, 0, 0], rightFoot: [36 * u, 0, 2], spine: [-3 * u, 0, 0], head: [-3 * u, 0, 0] };
    arms(q, [-8, 0, -72 + 62 * u], [0, -14 - 20 * u, 0], [-8, 0, 72 - 62 * u], [0, 14 + 20 * u, 0]); return { q, yaw: ez(t / 1.35) * TAU, w: fade(t, 1.35, .22), hl: 'sanft', x: 'laecheln' };
  } },
  // --- Kampf
  boxen: { label: 'Boxen', g: 'kampf', T: 2.3, f: (t) => {
    const T = 1.15, c = (t % T) / T, side = Math.floor(t / T) % 2, b = ez(c / .14) * (1 - ez((c - .28) / .34)), bo = S(t * P * 4 / T * .5), q = pose('kampf');
    q.leftUpperLeg = [-44 + bo * 3, 8, 9]; q.leftLowerLeg = [52 - bo * 5, 0, 0]; q.rightLowerLeg = [32 - bo * 4, 0, 0];
    if (side) Object.assign(q, { rightUpperArm: [-14 - 8 * b, 30 + 46 * b, 62 - 52 * b], rightLowerArm: [0, 122 - 112 * b, 0], spine: [8, 6 + 22 * b, 0], chest: [5, 8 + 26 * b, 0], hips: [6, -34 + 22 * b, 0], head: [-7, 9 - 34 * b, 0] });
    else Object.assign(q, { leftUpperArm: [-46 + 26 * b, -18 - 48 * b, -58 + 48 * b], leftLowerArm: [0, -92 + 84 * b, 0], chest: [5, 8 - 16 * b, 0], head: [-7, 9 + 12 * b, 0] });
    return { q, y: .010 * Math.max(0, bo), hl: 'faust', x: b > .5 ? 'ruf' : 'ernst' };
  } },
  tritt: { label: 'Hoher Tritt', g: 'kampf', once: 1, T: 1.5, f: (t) => {
    const k = pose('kampf'), ch = pose('tritt', { leftUpperLeg: [-52, 0, 44], leftLowerLeg: [104, 0, 0], hips: [0, 40, 22], spine: [2, -8, -4] }), hi = pose('tritt');
    return { q: seq(t, [[0, k], [.20, k], [.40, ch], [.52, hi, 'zack'], [.78, hi], [.98, ch], [1.28, k], [1.5, k]]), w: fade(t, 1.5, .18), hl: 'faust', x: t > .38 && t < .8 ? 'ruf' : 'ernst', fx: t > .40 && t < .72 ? { tempo: 1 } : null };
  } },
  energie: { label: 'Kraft sammeln', g: 'kampf', T: 2.4, f: (t) => {
    const n = (f, a) => S(t * f) * a, q = pose('kraft'); q.spine = [4 + n(52, .8), n(47, .6), 0]; q.chest = [-6 + n(43, .9), 0, n(39, .6)]; q.head = [-10 + n(2.6, 3), n(41, .7), 0]; q.leftUpperArm = [18 + n(55, 1.2), 10, -44 + n(TAU / 1.2, 4)]; q.rightUpperArm = [18 + n(51, 1.2), -10, 44 - n(TAU / 1.2, 4)];
    return { q, hl: 'faust', x: 'ruf', fx: { aura: 1 }, up: 1 };
  } },
  strahl: { label: 'Energiestrahl', g: 'kampf', once: 1, T: 3.6, f: (t) => {
    const load = pose('strahl', { hips: [8, -44, 0], spine: [8, -12, 0], chest: [4, -12, 0], head: [-8, 58, 0], leftHand: [0, -30, 40], rightHand: [0, 20, -50] }), go = pose('strahl');
    const a = ez(t / .4), th = zk((t - 1.5) / .20), back = 1 - ez((t - 3.1) / .45), sh = th * back * .8 + a * (t < 1.5 ? .5 : 0), q = seq(t, [[0, load], [1.5, load], [1.70, go, 'zack'], [3.1, go], [3.6, go]]); q.chest = [q.chest[0] + S(t * 50) * sh, q.chest[1], q.chest[2]]; q.spine = [q.spine[0] + S(t * 43) * sh, q.spine[1], q.spine[2]];
    return { q, w: Math.min(a, back), hl: th > .5 ? 'spreiz' : 'kralle', x: t > 1.45 && t < 3.1 ? 'ruf' : 'ernst', reach: { l: [['hips', -.150, .150, .105], ['upperChest', .034, .010, .52], th], r: [['hips', -.215, .085, .030], ['upperChest', -.034, .010, .52], th], pl: [.8, -.4, -.3], pr: [-.8, .1, -.9], w: Math.min(a, back) }, fx: { orb: ez((t - .35) / 1.1) * (1 - ez((t - 3.0) / .3)), beam: th * (1 - ez((t - 2.85) / .35)), aura: .55 * a * back }, up: .5 * a * back };
  } },
  // --- Ausdruck
  winken: { label: 'Winken', g: 'gefuehl', T: 1.2, f: (t) => { const s = S(t * TAU / .6), q = pose('gruss'); q.leftLowerArm = [0, -82 + 22 * s, 0]; q.leftHand = [0, 0, -4 + 14 * S(t * TAU / .6 - .8)]; q.leftUpperArm = [-82, 0, -16 + 5 * s]; q.head = [0, 0, -7 + 2 * S(t * TAU / 1.2)]; return { q, hl: 'spreiz', hr: 'sanft', x: 'froh' }; } },
  jubeln: { label: 'Jubeln', g: 'gefuehl', T: .74, f: (t) => { const p = (t % .74) / .74, a = cl((p - .24) / .64), h = a > 0 && a < 1 ? 4 * a * (1 - a) : 0, c = a <= 0 ? S(p / .24 * P) : a >= 1 ? S((p - .88) / .12 * P) * .5 : 0, q = pose('jubel'); q.leftUpperLeg = [-40 * c - 10 * h, 0, 9]; q.rightUpperLeg = [-40 * c - 34 * h, 0, -9]; q.leftLowerLeg = [70 * c + 34 * h, 0, 0]; q.rightLowerLeg = [70 * c + 76 * h, 0, 0]; q.leftFoot = [-28 * c + 30 * h, 12, -9]; q.rightFoot = [-28 * c + 30 * h, -12, 9]; q.leftUpperArm = [-10, -8, 40 + 16 * h]; q.rightUpperArm = [-10, 8, -40 - 16 * h]; q.spine = [-6 + 14 * c, 0, 0]; return { q, y: .17 * h, hl: 'spreiz', x: 'froh' }; } },
  lachen: { label: 'Lachen', g: 'gefuehl', T: 2.4, f: (t) => { const s = S(t * TAU / .24), b = .5 + .5 * S(t * TAU / 2.4), q = pose('stand'); Object.assign(q, { hips: [4 - 8 * b, 0, 0], spine: [16 - 26 * b + s * 1.6, 0, 3], chest: [10 - 16 * b + s * 1.6, 0, 2], neck: [-4 * b, 0, 0], head: [6 - 18 * b + s * 1.4, 0, 6], leftShoulder: [0, 0, 6 + s * 2.4], rightShoulder: [0, 0, -6 - s * 2.4], leftUpperLeg: [-14 + 4 * b, 0, 4], leftLowerLeg: [22 - 4 * b, 0, 0], leftFoot: [-8, 7, -4], rightUpperLeg: [-14 + 4 * b, 0, -4], rightLowerLeg: [22 - 4 * b, 0, 0], rightFoot: [-8, -7, 4] }); arms(q, [-24, 10, -58], [0, -96, 0], [10, 0, 60], [0, 40, 0]); return { q, reach: { l: ['spine', .035, .05, .165], pl: [1, -.5, -.1], w: 1, auf: { l: [-.95, .12, .25] } }, hl: 'sanft', hr: 'locker', x: 'froh' }; } },
  reden: { label: 'Erzählen', g: 'gefuehl', T: 4.8, f: (t) => { const k = TAU / 4.8, a = S(t * k * 2), b = S(t * k * 3 + 1), c = S(t * k + .6), q = pose('stand'); Object.assign(q, { hips: [0, 3 * c, 2 * c], spine: [1, 4 * c, -2 * c], chest: [2 * b, 4 * c, 0], head: [3 * a, 8 * c, 4 * b] }); arms(q, [-26 - 12 * a, -4, -68 + 8 * b], [0, -76 - 20 * b, 0], [-24 + 12 * a, 4, 68 + 8 * c], [0, 74 - 20 * a, 0]); q.leftHand = [-40 - 20 * b, 0, 10]; q.rightHand = [-40 + 20 * a, 0, -10]; return { q, hl: 'offen', x: 'laecheln', talk: 1 }; } },
  verbeugen: { label: 'Verbeugen', g: 'gefuehl', once: 1, T: 2.3, f: (t) => ({ q: seq(t, [[0, pose('stand')], [.12, pose('stand')], [.75, pose('bogen')], [1.45, pose('bogen')], [2.1, pose('stand')]]), w: fade(t, 2.3), hl: 'offen', x: 'laecheln' }) },
  schreck: { label: 'Erschrecken', g: 'gefuehl', once: 1, T: 1.5, f: (t) => { const a = air(t, .05, .36, .15), j = pose('stand', { hips: [-6, 0, 0], spine: [-10, 0, 0], chest: [-8, 0, 0], head: [6, 0, 0], leftShoulder: [0, 0, 20], rightShoulder: [0, 0, -20], leftUpperArm: [-78, 0, -30], rightUpperArm: [-78, 0, 30], leftLowerArm: [0, -96, 0], rightLowerArm: [0, 96, 0], leftUpperLeg: [-24, 0, 7], leftLowerLeg: [44, 0, 0], rightUpperLeg: [-16, 0, -7], rightLowerLeg: [34, 0, 0], leftFoot: [10, 0, -7], rightFoot: [10, 0, 7] }), s = pose('stand', { spine: [-6, 0, 0], leftShoulder: [0, 0, 14], rightShoulder: [0, 0, -14], leftUpperArm: [-74, 0, -50], rightUpperArm: [-74, 0, 50], leftLowerArm: [0, -112, 0], rightLowerArm: [0, 112, 0], leftUpperLeg: [-6, -5, 0], rightUpperLeg: [-6, 5, 0], leftLowerLeg: [12, 0, 0], rightLowerLeg: [12, 0, 0] }); return { q: seq(t, [[0, pose('stand')], [.18, j, 'zack'], [.42, s], [1.1, s], [1.5, pose('stand')]]), y: a.y, w: fade(t, 1.5, .12, .3), hl: 'spreiz', x: 'staunen', mark: t < 1.1 ? 'ausruf' : '' }; } },
  // --- Tanz & Schweben
  tanzen: { label: 'Tanzen', g: 'tanz', T: TAU / 2.8, f: (t) => {
    const p = t * 5.6, s = S(p), c = S(p * .5), q = { hips: [0, 10 * c, 7 * s], spine: [2, -7 * c, -8 * s], chest: [0, -8 * c, -5 * s], head: [4 * S(2 * p), 6 * c, 6 * s], leftUpperLeg: [-14 - 9 * s, 6, 7 - 5 * s], rightUpperLeg: [-14 + 9 * s, -6, -7 - 5 * s], leftLowerLeg: [26 + 16 * s, 0, 0], rightLowerLeg: [26 - 16 * s, 0, 0], leftFoot: [-12 - 7 * s, 8, -5], rightFoot: [-12 + 7 * s, -8, 5], leftShoulder: [0, 0, 7 * s], rightShoulder: [0, 0, 7 * s] };
    arms(q, [-34 - 24 * s, -10, -34 + 34 * c], [0, -76 - 26 * S(p + 1), 0], [-34 + 24 * s, 10, 34 + 34 * c], [0, 76 - 26 * S(p + 1), 0]); return { q, hl: 'locker', x: 'froh' };
  } },
  idol: { label: 'Idol-Tanz', g: 'tanz', T: 2.4, f: (t) => {
    // vier Schlaege: links zeigen, Drehung, rechts zeigen, Drehung
    const T = 2.4, u = (t % T) / T, s = S(u * TAU), side = Math.tanh(s * 3.2) / Math.tanh(3.2), bo = Math.abs(S(u * TAU * 2)), L = cl(side), R = cl(-side), q = pose('stand');
    Object.assign(q, { hips: [0, -10 * side, 9 * side], spine: [-2, 8 * side, -9 * side], chest: [-3, 8 * side, -6 * side], neck: [0, 0, 4 * side], head: [-3, 4 * side, 8 * side], leftShoulder: [0, 0, 12 * L], rightShoulder: [0, 0, -12 * R], leftUpperLeg: [-10 - 14 * bo * R - 26 * R, 4, 4 + 6 * L], rightUpperLeg: [-10 - 14 * bo * L - 26 * L, -4, -4 - 6 * R], leftLowerLeg: [18 + 10 * bo + 46 * R, 0, 0], rightLowerLeg: [18 + 10 * bo + 46 * L, 0, 0], leftFoot: [-8 + 26 * R, 8, -6], rightFoot: [-8 + 26 * L, -8, 6] });
    arms(q, rotMix([12, -14, -50], [-34, -10, 42], L), rotMix([0, -96, 12], [0, -14, 0], L), rotMix([12, 14, 50], [-34, 10, -42], R), rotMix([0, 96, -12], [0, 14, 0], R)); q.leftHand = [0, 0, -24 * (1 - L)]; q.rightHand = [0, 0, 24 * (1 - R)];
    return { q, hl: L > .5 ? 'zeigen' : 'sanft', hr: R > .5 ? 'zeigen' : 'sanft', y: .018 * bo, x: side > .6 ? 'zwinkern' : 'froh' };
  } },
  schweben: { label: 'Schweben', g: 'tanz', T: 4, f: (t) => { const k = TAU / 4, a = S(t * k), b = S(t * k * 2 + 1), q = { hips: [6 + 2 * a, 0, 2 * b], spine: [-4 + 2 * b, 0, -2 * a], chest: [-6, 0, 0], neck: [-2, 0, 0], head: [-4 + 3 * a, 5 * b, 0], leftUpperLeg: [-24 + 5 * b, 0, 3], leftLowerLeg: [46 + 6 * a, 0, 0], leftFoot: [42, 0, 0], rightUpperLeg: [6 + 4 * a, 0, -3], rightLowerLeg: [18 + 5 * b, 0, 0], rightFoot: [46, 0, 0] }; arms(q, [6, 0, -44 + 7 * a], [0, -16 - 6 * b, 0], [6, 0, 44 - 7 * a], [0, 16 + 6 * b, 0]); q.leftHand = [0, 0, 16 + 8 * b]; q.rightHand = [0, 0, -16 - 8 * b]; return { q, y: .30 + .05 * S(t * k + .8), free: 1, hl: 'sanft', x: 'laecheln', up: .35 }; } },
};
export const GROUPS_M = [['lauf', 'Unterwegs'], ['akro', 'Sprünge'], ['kampf', 'Kampf'], ['gefuehl', 'Ausdruck'], ['tanz', 'Tanz & Schweben']];
/** Dauer eines vollen Durchlaufs */
export const span = (n) => MOVES[n].period || MOVES[n].T;

export function move(name, t, loop = false) {
  const d = MOVES[name]; if (!d) return null;
  if (d.once && loop) t %= d.T + .25;
  const m = d.f(d.once ? Math.min(t, d.T) : t); m.w ??= 1; m.end = !!d.once && !loop && t >= d.T; m.hr ??= m.hl; return m;
}

// ---------- Eigene Animationen: Schluesselbilder, die weich ineinander laufen
export const EASE = { fluss: 'Fließend', weich: 'Weich', zack: 'Zackig', halt: 'Halten' };
const q1 = new THREE.Quaternion(), arr = (q) => [q.x, q.y, q.z, q.w];
export class Clip {
  /** c: { d: Dauer, loop, k: [{ t, p: Pose, e: Uebergang, turn: Grad, x: Mimik }] } */
  constructor(bones, c) {
    this.c = c; this.keys = c.k.map((k) => ({ ...k, q: poseQuats(bones, k.p).map(arr) }));
    for (let i = 1; i < this.keys.length; i++) this.keys[i].q.forEach((q, b) => { const a = this.keys[i - 1].q[b]; if (a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + a[3] * q[3] < 0) for (let n = 0; n < 4; n++) q[n] = -q[n]; });
    this.bones = bones; this.fingers = bones.map(isFinger);
  }
  /** Zustand zur Zeit t; schreibt Quaternionen nach out */
  sample(t, out) {
    const { keys: K, c } = this, n = K.length, D = c.d; if (c.loop) t = ((t % D) + D) % D; else t = Math.min(t, D);
    let i = n - 1; for (let j = 0; j < n; j++) if (K[j].t <= t + 1e-6) i = j; if (t < K[0].t) i = c.loop ? n - 1 : 0;
    const at = (j) => (c.loop ? { k: K[((j % n) + n) % n], t: K[((j % n) + n) % n].t + Math.floor(j / n) * D } : { k: K[Math.max(0, Math.min(n - 1, j))], t: K[Math.max(0, Math.min(n - 1, j))].t });
    const a = at(i), b = at(i + 1), tt = t < a.t && c.loop ? t + D : t, len = b.t - a.t, u = len > 1e-6 ? cl((tt - a.t) / len) : 0, e = a.k.e || 'fluss';
    const z = at(i - 1), y = at(i + 2), flow = e === 'fluss' && n > 2, k = e === 'zack' ? out3(u) : e === 'halt' ? 0 : ez(u);
    // Hermite mit ungleichen Abstaenden; an den Enden ohne Schleife ruht die Bewegung
    const u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2, d0 = b.t - z.t, d1 = y.t - a.t;
    const val = (g) => { const v0 = g(a.k), v1 = g(b.k); if (!flow) return v0 + (v1 - v0) * k; const m0 = d0 > 1e-6 && a.k.e !== 'halt' ? (v1 - g(z.k)) / d0 * len : 0, m1 = d1 > 1e-6 ? (g(y.k) - v0) / d1 * len : 0; return v0 * h0 + m0 * h1 + v1 * h2 + m1 * h3; };
    const s = [0, 0, 0, 0]; for (let j = 0; j < out.length; j++) { const A = a.k.q[j], sg = (q) => (A[0] * q[0] + A[1] * q[1] + A[2] * q[2] + A[3] * q[3] < 0 ? -1 : 1), f1 = sg(b.k.q[j]), f0 = sg(z.k.q[j]), f2 = sg(y.k.q[j]) ; for (let m = 0; m < 4; m++) { const v0 = A[m], v1 = b.k.q[j][m] * f1; if (!flow || this.fingers[j]) { s[m] = v0 + (v1 - v0) * (flow ? ez(u) : k); continue; } const m0 = d0 > 1e-6 ? (v1 - z.k.q[j][m] * f0) / d0 * len : 0, m1 = d1 > 1e-6 ? (y.k.q[j][m] * f2 - v0) / d1 * len : 0; s[m] = v0 * h0 + m0 * h1 + v1 * h2 + m1 * h3; } out[j].set(s[0], s[1], s[2], s[3]).normalize(); }
    const ty = Math.max(0, val((q) => q.p.y || 0)); let turnB = b.k.turn || 0; void turnB;
    return { y: ty, m: [val((q) => q.p.m?.[0] || 0), val((q) => q.p.m?.[1] || 0)], yaw: val((q) => q.turn || 0) * P / 180, x: (u > .5 ? b : a).k.x || '', i, u, end: !c.loop && t >= D - 1e-6 };
  }
}
export const cleanClip = (o, cleanPose) => {
  if (!o || typeof o !== 'object' || !Array.isArray(o.k)) return null;
  const d = Math.min(12, Math.max(.3, +o.d || 2)), k = o.k.slice(0, 40).map((q) => { const p = cleanPose(q?.p); return p && { t: Math.min(d, Math.max(0, +q.t || 0)), p, e: EASE[q.e] ? q.e : 'fluss', turn: Math.max(-1080, Math.min(1080, +q.turn || 0)), x: typeof q.x === 'string' ? q.x.slice(0, 12) : '' }; }).filter(Boolean).sort((a, b) => a.t - b.t);
  return k.length ? { d, loop: o.loop !== false, k } : null;
};
void q1; void handOf;
