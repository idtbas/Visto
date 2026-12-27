// Piktogramme: kleine Kapselfiguren mit den Koerpermassen und Farben der aktuellen Figur.
import { poseQuats } from './pose.js';
import { Clip, MOVES, span } from './motion.js';

const INK = '#17161c';
const LONG = { langarm: 2, anzug: 2, shirt: 1 }, LEGS = { shorts: 1, radler: 1 };

/** Figur in einer Pose abtasten */
export const poseShape = (f, x, th) => f.rig.peek((r) => { r.play = null; r.pose = x; r.base = poseQuats(f.d.bones, x); r.cl = [0, 0]; }, th);
export const moveShape = (f, name, k, th) => f.rig.peek((r) => { r.play = { name, t: MOVES[name].once ? MOVES[name].T * Math.min(.98, k) : span(name) * k, loop: false, run: false }; r.cl = [0, 0]; }, th);
export const clipShape = (f, c, t, th) => f.rig.peek((r) => { r.play = { clip: new Clip(f.d.bones, c), t, loop: c.loop, run: false }; }, th);

const dark = (h, k) => { const n = [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k)); return `rgb(${n})`; };
/** zeichnen; o.fit: ganze Ausdehnung einpassen */
export function draw(cv, s, p, o = {}) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, d = o.dpr || 2; g.clearRect(0, 0, W, H); if (!s) return; let x0 = 9, x1 = -9, y1 = 0, y0 = 9;
  for (const c of s.caps) for (const i of [0, 3]) { const r = c.r[i ? 1 : 0]; x0 = Math.min(x0, c.p[i] - r); x1 = Math.max(x1, c.p[i] + r); y1 = Math.max(y1, c.p[i + 1] + r); y0 = Math.min(y0, c.p[i + 1] - r); } y1 = Math.max(y1, s.head.c[1] + s.head.r * 1.1); y0 = Math.min(0, y0);
  const pad = 3 * d, k = o.nah ? (H - pad) / (s.H * (o.nah > 1 ? .34 : .56)) : Math.min((H - pad * 2) / Math.max(y1 - y0, s.H * (o.min || 1.02)), (W - pad * 2) / Math.max(.2, x1 - x0)), cx = o.nah ? W / 2 - (s.caps.find((c) => c.k === 'trunk') || s.caps[0]).p[0] * k : W / 2 - (x0 + x1) / 2 * k, by = o.nah ? pad + (s.H * (o.nah > 1 ? 1.05 : 1.08) - y0) * k : H - pad, X = (x) => cx + x * k, Y = (y) => by - (y - y0) * k;
  const col = (c) => { const sl = LONG[p.top] || 0, bare = p.top === 'ohne'; if (c.k === 'trunk') return c.i < 2 ? p.cBottom : bare || (p.top === 'sport' && c.i < 3) ? p.cSkin : p.cTop; if (c.k === 'UpperArm') return sl ? p.cTop : p.cSkin; if (c.k === 'LowerArm') return sl > 1 ? p.cTop : p.cSkin; if (c.k === 'UpperLeg') return p.cBottom; if (c.k === 'LowerLeg') return LEGS[p.bottom] ? p.cSkin : p.cBottom; if (c.k === 'Foot') return p.shoes ? p.cShoe : p.cSkin; return p.cSkin; };
  const cap = (c, add, fill) => { const [a, b, , e, f] = c.p, r = Math.max(c.r[0], c.r[1]) * .5 + Math.min(c.r[0], c.r[1]) * .5; g.lineCap = 'round'; g.lineWidth = Math.max(2 * d, r * 2 * k) + add; g.strokeStyle = fill; g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(e) + .01, Y(f)); g.stroke(); };
  const list = s.caps.map((c) => ({ c, z: (c.p[2] + c.p[5]) / 2 + (c.k === 'trunk' ? .0 : c.k === 'neck' ? -.3 : 0) })).sort((a, b) => a.z - b.z), h = s.head, hx = X(h.c[0]), hy = Y(h.c[1]), hr = h.r * k, w = (o.line ?? 1.5) * d * 2, ink = o.ink || INK;
  for (const { c } of list) cap(c, w, ink); g.fillStyle = ink; g.beginPath(); g.arc(hx, hy, hr * 1.06 + w / 2, 0, 7); g.fill();
  const headAt = h.c[2]; let done = false; const drawHead = () => { done = true; const an = Math.atan2(h.u[0], h.u[1]); g.fillStyle = p.cHair; g.beginPath(); g.arc(hx, hy, hr * 1.06, 0, 7); g.fill(); if (h.f[2] > -.25) { g.save(); g.beginPath(); g.arc(hx, hy, hr * 1.02, 0, 7); g.clip(); g.translate(hx + h.f[0] * hr * .55, hy - h.f[1] * hr * .55); g.rotate(an); g.fillStyle = p.cSkin; g.beginPath(); g.ellipse(0, hr * .24, hr * .76, hr * .78, 0, 0, 7); g.fill(); g.fillStyle = p.cHair; g.beginPath(); g.ellipse(-hr * .1, -hr * .42, hr * 1.0, hr * .46, 0, 0, 7); g.fill(); g.fillStyle = ink; for (const s1 of [-1, 1]) { g.beginPath(); g.ellipse(s1 * hr * .30, hr * .30, hr * .085, hr * .16, 0, 0, 7); g.fill(); } g.restore(); } };
  for (const { c, z } of list) { if (!done && z > headAt + .10 && c.k !== 'trunk') drawHead(); cap(c, 0, z < -.06 && c.k !== 'trunk' ? dark(col(c), .84) : col(c)); } if (!done) drawHead();
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.style.width = w + 'px'; c.style.height = h + 'px'; return c; }

/** Bewegte Vorschaubilder: rechnet die Bilder nach und nach und laesst sie laufen */
export class Reel {
  constructor() { this.items = []; this.job = 0; }
  clear() { this.items = []; cancelAnimationFrame(this.raf); this.raf = 0; }
  /** f: Figur, p: Zustand, n: Zahl der Bilder */
  add(cv, f, p, make, n, T, o = {}) { const it = { cv, f, p, make, n, T, s: [], o: { min: 1.12, ...o } }; this.items.push(it); if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t)); return it; }
  tick(t) {
    this.raf = 0; if (!this.items.length || !this.items[0].cv.isConnected) { this.items = []; return; } this.raf = requestAnimationFrame((q) => this.tick(q)); const t0 = performance.now();
    for (const it of this.items) { if (it.s.length < it.n) { while (it.s.length < it.n && performance.now() - t0 < 5) it.s.push(it.make(it.s.length / it.n)); if (it.s.length === 1 || it.s.length === it.n) draw(it.cv, it.s[0], it.p, it.o); if (performance.now() - t0 > 5) break; } }
    if (this.still) return; for (const it of this.items) if (it.s.length === it.n && it.n > 1) { const i = Math.floor((t / 1000 / it.T % 1) * it.n); if (i !== it.i) { it.i = i; draw(it.cv, it.s[i], it.p, it.o); } }
  }
}
