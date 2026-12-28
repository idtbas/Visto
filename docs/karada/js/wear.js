// Kleidung: Huellen, die live aus der Koerperform entstehen. Dadurch passt jedes Teil zu jedem Koerper.
import { ss, gs, clamp } from './shape.js';
// TA: Saumhoehe, Halsausschnitt Breite, Tiefe vorn, Tiefe hinten | TB: Mitte Ausschnitt, Aermellaenge (0 = ohne), Armloch, Stehkragen
export const TOPS = {
  sport: { pl: 0, label: 'Sport-Top', k: 1, A: [1.62, .080, 1.12, .72], B: [3.2, 0, .124, 0], off: .004, it: 26, loose: 0, fold: 0 },
  tank: { pl: 0.75, label: 'Tanktop', k: 1, A: [.40, .078, 1.12, .52], B: [3.2, 0, .126, 0], off: .0052, it: 30, loose: .22, fold: .10 },
  shirt: { pl: 1, label: 'T-Shirt', k: 2, A: [.22, .068, .56, .26], B: [3.22, .56, .12, 0], off: .0075, it: 44, loose: 1, fold: .26 },
  lang: { pl: 0.95, label: 'Langarm', k: 3, A: [.34, .068, .58, .28], B: [3.22, 1.88, .12, 0], off: .0045, it: 28, loose: .12, fold: .12 },
  bluse: { pl: 1, label: 'Bluse', k: 6, A: [.62, .074, .86, .34], B: [3.22, 1.84, .12, 0], off: .0060, it: 36, loose: .55, fold: .22 },
  rolli: { pl: 0.8, label: 'Rollkragen', k: 5, A: [.44, .07, .4, .3], B: [3.2, 1.88, .12, 3.46], off: .0042, it: 26, loose: .06, fold: .09 },
  weste: { pl: 0.7, label: 'Weste mit Krawatte', k: 7, A: [.50, .064, .4, .28], B: [3.22, .98, .12, 3.27], off: .0052, it: 32, loose: .10, fold: .10 },
  blazer: { pl: 0.8, label: 'Blazer', k: 8, A: [.36, .064, .4, .28], B: [3.22, 1.86, .12, 3.25], off: .0066, it: 34, loose: .05, fold: .12 },
  anzug: { pl: 0.5, label: 'Kampfanzug', k: 4, A: [.55, .07, .4, .3], B: [3.2, 1.90, .12, 3.46], off: .0036, it: 22, loose: 0, fold: .03 },
  ohne: { label: 'Ohne Shirt', k: 0, base: 'm' },
};
export const BOTTOMS = {
  shorts: { pl: 1, label: 'Shorts', k: 10, A: [.80, .46], off: .0050, it: 16, loose: 1, fold: .22 },
  radler: { pl: 0.4, label: 'Radlerhose', k: 11, A: [.82, .70], off: .0030, it: 16, loose: 0, fold: .03 },
  leggings: { pl: 0.5, label: 'Leggings', k: 12, A: [.86, 1.87], off: .0030, it: 16, loose: 0, fold: .04 },
  hose: { pl: 0.7, label: 'Schmale Hose', k: 12, A: [.94, 1.90], off: .0044, it: 18, loose: 0, fold: .13 },
  jogger: { pl: 1.1, label: 'Jogger', k: 13, A: [.80, 1.90], off: .0055, it: 20, loose: 2, fold: .30 },
  anzug: { pl: 0.5, label: 'Kampfanzug', k: 14, A: [.80, 1.95], off: .0032, it: 16, loose: 0, fold: .03 },
};
/* nur im Windows-Programm: zusaetzliche genaehte Stuecke. Die Werte beschreiben weiter die einfache Huelle, an der Physik und Guertel messen */
if (globalThis.EIGA_PRO) { const l = TOPS.lang, h = BOTTOMS.hose; Object.assign(TOPS, { hoodie: { ...l, label: 'Hoodie', off: .010, loose: .8 }, strick: { ...l, label: 'Strickpullover', off: .010, loose: .7 }, jacke: { ...l, label: 'Blouson', off: .012, loose: .6 } }); Object.assign(BOTTOMS, { jeans: { ...h, label: 'Jeans' }, weit: { ...h, label: 'Weite Hose', off: .008 } }); }
/** Breite des Halsbuendchens je Oberteil */
export const NECK = { sport: .011, tank: .011, shirt: .017, lang: .017, bluse: .011, rolli: .015, weste: .013, blazer: .013, anzug: .015 };
export const BELT = { k: 25, A: [.70, .92], off: .013 };
export const OVERS = { ohne: 'Nichts', umhang: 'Umhang', schal: 'Schal' };
export const SHOES = [[1, 'Sneaker'], [2, 'Stiefel'], [3, 'Hohe Stiefel'], [0, 'Barfuß']];
export const WAISTS = { ohne: 'Nichts', rock: 'Rock', stift: 'Bleistiftrock', mantel: 'Mantelschöße' };
// gleiche Formeln wie im Shader (look.js, CUT)
export function cutTop(t, u, arm, ax, z) {
  const [h, rx, rf, rb] = t.A, [nc, sl, ed, st] = t.B; let c = (u - h) * .18; const ru = rb + (rf - rb) * ss(-.02, .03, z), v = u - 6.5 * Math.min(.036, Math.max(0, z - .018));
  if (st > 0) c = Math.min(c, (st - u) * .13); else c = Math.min(c, v > nc ? ax - rx : (Math.hypot(ax / rx, (v - nc) / ru) - 1) * rx);
  return Math.min(c, sl > 0 ? (sl - arm) * .22 : ed + .5 * ss(2.42, 2.02, u) - ax);
}
export const cutBot = (t, u, leg) => Math.min((t.A[0] - u) * .18, (t.A[1] - leg) * .40);

/** wie stark ein Punkt am Saum nachschwingt: [Rumpf, Arm, Bein] */
export function sway(t, top, u, arm, leg) { const l = t.loose; if (!l) return [0, 0, 0]; if (top) { const a = ss(0, .12, arm); return [l * (1 - a) * ss(1.5, t.A[0], u), l * a * ss(.15, .6, arm), 0]; } return l === 1 ? [0, 0, ss(-.05, .5, leg)] : [0, 0, .7 * ss(.05, .5, leg) * (1 - ss(1.5, 1.8, leg))]; }
/** Zu gross oder zu klein: w -100 (spannt, zu kurz) bis 100 (schlottert, zu lang) */
export function weite(t, top, w) {
  if (!w || !t.k || t.k === 4 || t.k === 14) return t; const g = Math.max(0, w) / 100, e = Math.max(0, -w) / 100; if (top) return { ...t, A: [t.A[0] - (t.k === 1 && t.A[0] > 1 ? 0 : g * .42) + e * (t.A[0] > 1 ? 0 : .42), t.A[1] + g * .010, t.A[2] + g * .10, t.A[3] + g * .06], B: [t.B[0], t.B[1] ? Math.max(.3, t.B[1] + g * (t.B[1] < 1 ? .55 : .62) - e * (t.B[1] < 1 ? .12 : .34)) : 0, t.B[2], t.B[3]], loose: t.loose + g * 1.9, weit: g, off: t.off - e * .0015, fold: Math.min(.5, t.fold + g * .22) }; return { ...t, A: [t.A[0], t.A[1] + g * (t.A[1] < 1 ? .30 : .06) - e * (t.A[1] < 1 ? .08 : .30)], weit: g, off: t.off - e * .001, fold: Math.min(.5, t.fold + g * .18) };
}
/** Abstand des Stoffs von der Haut */
export function offset(t, top, u, arm, leg, ax, nx, sx) {
  const l = t.loose || 0; let o = t.off; if (t.schoss) o += .020 * ss(1.05, .40, u) * (1 - ss(0, .12, arm)); /* Jackenschoss liegt ueber dem Rock */
  if (top) { if (l) { const a = ss(0, .12, arm); o += l * ((1 - a) * (.013 * ss(2.1, .5, u) + .004) + a * (.004 + .013 * ss(.05, .55, arm) * (1 - .45 * ss(1.2, 1.9, arm)))); } return o; } if (t.weit) o += t.weit * (.009 + .026 * ss(.1, .8, leg) * (1 - ss(1.55, 1.85, leg) * .5)) * (1 - clamp(-nx * sx) * ss(.75, .1, leg) * .9);
  if (l) { const inner = clamp(-nx * sx) * ss(.75, .1, leg); if (l === 1) o += (.004 * ss(-.2, .05, leg) + .020 * ss(0, .45, leg)) * (1 - inner * .85); else o += (.013 * ss(-.05, .5, leg) * (1 - ss(1.45, 1.8, leg) * .8) + .006 * gs(leg - 1.7, .1)) * (1 - inner * .75); }
  return o;
}
