// Formen mit dem Finger: Koerperstelle antippen und ziehen. Quer = Breite, hoch und runter = Laenge oder Hoehe.
import { byId } from './params.js';
// [Name, Knochen + Versatz, Regler quer, Regler laengs, Richtung laengs (1: nach oben ziehen vergroessert)]
export const SPOTS = [
  ['Kopf', ['head', 0, .15, 0], 'faceW', 'head', 1], ['Wange', ['head', .06, .03, .04], 'cheek', 'faceL', -1], ['Kinn', ['head', 0, -.02, .07], 'jawW', 'chin', -1], ['Ohr', ['head', .085, .055, 0], 'earA', 'ear', 1],
  ['Hals', ['neck', 0, .035, 0], 'neckW', 'neckL', 1], ['Nacken', ['neck', .075, -.015, -.01], 'trap', 'shoulderH', 1], ['Schulter', ['leftUpperArm', .01, .01, 0], 'shoulder', 'shoulderH', 1],
  ['Oberarm', ['leftUpperArm', .13, 0, 0], 'upperArm', 'armL', -1], ['Unterarm', ['leftLowerArm', .12, 0, 0], 'foreArm', 'foreL', -1], ['Hand', ['leftHand', .07, 0, 0], 'hand', 'fingerL', -1],
  ['Brustkorb', ['upperChest', .07, -.01, .04], 'chestW', 'torsoL', 1], ['Rücken', ['chest', .09, .05, -.05], 'back', 'torsoL', 1], ['Taille', ['spine', .08, .10, 0], 'waist', 'torsoL', 1], ['Bauch', ['spine', 0, .02, .07], 'belly', 'ribs', 1],
  ['Hüfte', ['hips', .12, .02, 0], 'hip', 'hipF', 1], ['Oberschenkel', ['leftUpperLeg', .03, -.16, 0], 'thigh', 'legL', -1], ['Knie', ['leftLowerLeg', 0, 0, .02], 'legX', 'knee', 1], ['Wade', ['leftLowerLeg', .01, -.13, -.01], 'calf', 'shank', -1], ['Knöchel', ['leftFoot', 0, .04, 0], 'ankle', 'shank', -1], ['Fuß', ['leftFoot', .01, -.03, .06], 'footW', 'foot', -1],
];
const dead = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);

export class Sculpt {
  /** api: { p(), put(id, Wert, Ende), show(x, y, Quer-Text, Laengs-Text, Name), hide() } */
  constructor(stage, api) { this.s = stage; this.a = api; this.g = null; }
  /** naechste Formstelle zu einem Punkt auf der Figur */
  find(at) { const f = this.s.fig; let b = null, m = 9; for (const q of SPOTS) for (const s of [1, -1]) { const [n, x, y, z] = q[1], left = n.startsWith('left'); if (s < 0 && !left && !x) continue; const bone = s < 0 && left ? n.replace('left', 'right') : n, w = f.boneWorld(bone, x * s, y, z), d = w.distanceTo(at); if (d < m) { m = d; b = { q, bone, at: [x * s, y, z] }; } } return b; }
  start(x, y, at) { const h = this.find(at); if (!h) return false; const p = this.a.p(), f = this.s.fig, [name, , X, Y, dir] = h.q, mid = this.s.project(f.boneWorld(/Arm|Hand|Leg|Foot/.test(h.bone) && !/Shoulder|Hüfte/.test(name) ? h.bone : 'spine', /Arm|Hand/.test(h.bone) ? h.at[0] : 0, /Leg|Foot/.test(h.bone) ? h.at[1] : 0, 0)); this.g = { h, name, X: byId[X], Y: byId[Y], dir, x, y, side: x >= mid.x ? 1 : -1, a: p[X], b: p[Y], k: 200 / Math.max(180, this.s.w * .72), moved: false }; this.move(x, y); return true; }
  spot() { return this.g && this.s.fig.boneWorld(this.g.h.bone, ...this.g.h.at); }
  move(x, y) {
    const g = this.g; if (!g) return; const dx = dead(x - g.x, 9), dy = dead(y - g.y, 9), cl = (d, v) => Math.round(Math.min(d.max, Math.max(d.min, v))), a = cl(g.X, g.a + dx * g.side * g.k), b = cl(g.Y, g.b - dy * g.dir * g.k); g.moved ||= !!(dx || dy); if (a !== g.va) { g.va = a; if (g.moved) this.a.put(g.X.id, a, false); } if (b !== g.vb) { g.vb = b; if (g.moved) this.a.put(g.Y.id, b, false); }
    const t = (d, v) => d.label + ' ' + (v > 0 && d.min < 0 ? '+' : '') + String(v).replace('-', '−'); this.a.show(g.x, g.y, t(g.X, a), t(g.Y, b), g.name);
  }
  end() { const g = this.g; this.g = null; this.a.hide(); if (g?.moved) this.a.put(g.X.id, this.a.p()[g.X.id], true); return g?.moved; }
}
