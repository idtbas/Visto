// Verwandlung: eine Figur, zwei Koerper. Rechnet das Gegenstueck aus und jede Stufe dazwischen.
// Frau und Mann sind eigene Netze. FM und MF sagen, mit welchen Reglern das eine Netz dem anderen am aehnlichsten sieht
// (berechnet mit work/passung.mjs aus Umrissen, Tiefen, Gelenken und Gesichtsmassen). In der Mitte treffen sich beide.
import { SLIDERS, byId } from './params.js';
import { TOPS } from './wear.js';
const FM = { shoulder: 32, shoulderH: -12, chestW: 31, chestD: -26, back: 32, ribs: -22, waist: 26, flank: 34, belly: 8, armL: 32, upperArm: -8, foreL: 15, hip: -26, hipF: 18, glute: -33, thigh: -37, thighO: -35, knee: 9, calf: 29, calfY: -4, shank: -29, ankle: 25, foot: 37, footW: 32, legL: 30, torsoL: 11, mass: 31, head: -9, bust: -78, chin: 4, eyeS: -5, eyeH: -5, eyeY: 6 };
const MF = { shoulder: -30, chestW: -48, chestD: 40, back: -24, ribs: 25, waist: -35, flank: -20, belly: -22, neckL: 15, armL: -14, upperArm: -5, foreL: -10, hip: 28, hipF: -6, glute: 51, thigh: 32, thighO: 34, knee: -13, calf: -38, shank: 43, ankle: -29, foot: -12, footW: -32, legL: -15, mass: -8, head: 17, faceW: 4, eyeS: 4, eyeH: 5, eyeY: -6 };
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const ZAHL = SLIDERS.map((s) => s.id), grenz = (k, v) => cl(v, byId[k].min, byId[k].max), FARBE = /^c[A-Z]/;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), farbe = (a, b, t) => (a === b || !/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b) ? (t < .5 ? a : b) : '#' + hex(a).map((v, i) => Math.round(mix(v, hex(b)[i], t)).toString(16).padStart(2, '0')).join(''));
/** wann sich was verwandelt: Haende und Muskeln zuerst, dann Schultern und Gesicht, Becken und Haare zuletzt */
const ZEIT = { height: [.05, .95], head: [.05, .95], mass: [0, .62], defi: [0, .55], vein: [0, .4], lines: [0, .5], hand: [0, .45], fingerL: [0, .45], fingerW: [0, .45], wrist: [0, .45], foreArm: [.04, .5], upperArm: [.08, .6], armL: [.05, .8], foreL: [.05, .8], shoulder: [.10, .75], shoulderH: [.10, .75], trap: [.10, .6], neckW: [.12, .65], neckL: [.12, .75], back: [.10, .75], chestW: [.15, .8], chestD: [.2, .85], bust: [.35, 1], ribs: [.2, .8], waist: [.2, .85], flank: [.2, .85], belly: [.2, .85], hip: [.25, .95], hipF: [.25, .95], glute: [.3, .95], thigh: [.25, .9], thighO: [.25, .95], thighI: [.25, .95] };
const teil = (k) => ZEIT[k] || (byId[k]?.group === 'gesicht' ? [.15, .85] : byId[k]?.group === 'augen' ? [.2, .8] : byId[k]?.group === 'muskeln' ? [0, .6] : [.1, .9]);
const LANG = { kurz: 0, undercut: 0, stufen: 1, wolf: 1, flauschig: 1, bob: 1, seitlich: 2, zoepfe: 2, hime: 3 }, KLEID = ['top', 'bottom', 'waistw', 'over', 'shoes', 'gh', 'gf', 'gb', 'gt', 'gw', 'gwp', 'pat', 'patT', 'patB', 'cTop', 'cTop2', 'cBottom', 'cBottom2', 'cWaist', 'cWaist2', 'cOver', 'cOver2', 'cShoe', 'cGh', 'cGh2', 'cGf', 'cGf2', 'cGb', 'cGb2', 'cGt', 'cGt2', 'cGw', 'cGw2', 'cPat', 'cPatT', 'cPatB', 'cAcc'], IMMER = new Set(['pose', 'cp', 'move', 'expr', 'wind', 'windDir', 'grav', 'hairS', 'clothS', 'soft', 'flex', 'fx', 'cFx', 'mark', 'look', 'gx', 'gy', 'talk', 'autoX', 'gloss']);

/** Dieselbe Person im anderen Koerper: gleiche Farben, gleiche Merkmale, gleiche Kleidung (die dann nicht mehr passt) */
export function gegenstueck(p) {
  const f = p.base === 'f', q = { ...p, base: f ? 'm' : 'f' }, dazu = (o) => { for (const k in o) q[k] = grenz(k, (q[k] ?? byId[k].def) + o[k]); }, mal = (o) => { for (const k in o) { const d = byId[k].def; q[k] = grenz(k, d + ((q[k] ?? d) - d) * o[k]); } };
  mal({ shoulder: .55, back: .5, trap: .5, neckW: .5, chestW: .55, waist: .55, hip: .5, glute: .5, thigh: .6, upperArm: .6, foreArm: .6, calf: .6, jawW: .6, chin: .6, bust: .5 }); q.height = Math.round(cl(f ? p.height * 1.065 + 1 : (p.height - 1) / 1.065, 150, 230));
  if (f) { q.mass = cl((p.mass || 0) + 18, 0, 100); q.defi = cl((p.defi || 0) + 12, 0, 100); dazu({ shoulder: 10, trap: 8, neckW: 8, jawW: 12, chin: 8, browT: 22, lash: -22, eyeS: -10, eyeH: -10, lips: -10, hand: 8 }); q.lipA = 0; q.bust = 0; }
  else { q.mass = Math.round((p.mass || 0) * .42); q.defi = Math.round((p.defi || 0) * .45); q.vein = 0; dazu({ jawW: -10, chin: -6, browT: -18, lash: 20, eyeS: 8, eyeH: 6, lips: 8, hand: -6, hip: 4 }); }
  q.hair = f ? { hime: 'kurz', stufen: 'kurz', bob: 'undercut', zoepfe: 'wolf', seitlich: 'undercut', flauschig: 'stufen' }[p.hair] || p.hair : { kurz: 'hime', undercut: 'seitlich', wolf: 'hime', stufen: 'hime' }[p.hair] || p.hair; if (q.hair !== p.hair) q.hairL = 0; if (!f && (p.top === 'ohne' || !TOPS[p.top])) { q.top = 'shirt'; q.cTop = '#f6f5f1'; q.cTop2 = '#b9bdc6'; }
  if (!('weit' in p) || !p.weit) q.weit = f ? -45 : p.top === 'anzug' ? 0 : 55; return q;
}
/** traegt b dieselbe Kleidung wie a? */
const gleichAn = (a, b) => ['top', 'bottom', 'waistw', 'over', 'cTop', 'cBottom'].every((k) => a[k] === b[k]);
/** Stufe t (0 bis 1) auf dem Weg von a nach b */
export function misch(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b; const quer = a.base !== b.base, vor = t < .5, z = vor ? a : b, o = { ...z }, F = a.base === 'f' ? FM : MF, G = a.base === 'f' ? MF : FM, an = gleichAn(a, b);
  for (const k of ZAHL) { const d = byId[k].def, x = a[k] ?? d, y = b[k] ?? d; if (IMMER.has(k)) { o[k] = vor ? x : y; continue; } if (k === 'weit') { o[k] = Math.round(an ? mix(x, y, ss(.05, .9, t)) : x + (y - x) * 0 + (a.height > b.height ? 50 : -40) * ss(.05, .9, t) * (a.top === 'anzug' ? 0 : 1)); continue; } const [u, v] = teil(k), s = ss(u, v, t), A = quer && !vor ? x + (G[k] || 0) : x, B = quer && vor ? y + (F[k] || 0) : y; o[k] = grenz(k, Math.round(mix(A, B, s) * 10) / 10); }
  for (const k in o) if (FARBE.test(k) && a[k] !== undefined && b[k] !== undefined) o[k] = KLEID.includes(k) ? a[k] : farbe(a[k], b[k], ss(/Eye/.test(k) ? .3 : .15, /Eye/.test(k) ? .7 : .9, t));
  for (const k of KLEID) if (k in a) o[k] = a[k]; if (o.base === 'f' && (o.top === 'ohne' || !TOPS[o.top])) { o.top = 'shirt'; o.cTop = b.cTop; o.cTop2 = b.cTop2; } o.face = vor ? a.face : b.face; o.fmark = vor ? a.fmark : b.fmark; o.irisType = vor ? a.irisType : b.irisType;
  /* Haare wachsen oder werden kuerzer: kurze Form, halblange Zwischenform, lange Form */
  const la = LANG[a.hair] ?? 1, lb = LANG[b.hair] ?? 1; if (a.hair !== b.hair) { if (la === lb) { o.hair = vor ? a.hair : b.hair; o.hairL = vor ? a.hairL : b.hairL; } else { const k = la < lb ? a : b, l = la < lb ? b : a, u = la < lb ? t : 1 - t, weit = Math.abs(la - lb) > 1; if (u < (weit ? .28 : .45)) { o.hair = k.hair; o.hairL = mix(k.hairL, 70, u / (weit ? .28 : .45)); } else if (weit && u < .55) { o.hair = 'stufen'; o.hairL = mix(-20, 90, (u - .28) / .27); } else { o.hair = l.hair; o.hairL = mix(-92, l.hairL, ss(weit ? .5 : .4, 1, u)); } o.hairL = Math.round(o.hairL); } }
  else o.hairL = Math.round(mix(a.hairL, b.hairL, ss(.1, 1, t)));
  return o;
}
/** Zwischenstufen in Worten, fuer Knoepfe und Pruefberichte */
export const STUFE = (t) => (t <= .02 ? 'Vorher' : t < .3 ? 'Es beginnt' : t < .45 ? 'Der Körper gibt nach' : t < .6 ? 'Dazwischen' : t < .85 ? 'Fast da' : t < .98 ? 'Letzte Züge' : 'Verwandelt');
