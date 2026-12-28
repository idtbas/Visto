// Iris und Lichtpunkte werden live gezeichnet: 1024 x 512, Mittelpunkte bei 25 % und 75 %
import * as THREE from './three.module.min.js';
import { hex, toHex, hsl, rgb } from './look.js';
export const IRIS = ['Klassisch', 'Funkelnd', 'Tief', 'Ringe', 'Schlitz', 'Leer'];
const mix = (a, b, t) => toHex(a.map((v, i) => v + (b[i] - v) * t));
export class EyeTex {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = 1024; this.c.height = 512; this.h = document.createElement('canvas'); this.h.width = 1024; this.h.height = 512;
    this.iris = new THREE.CanvasTexture(this.c); this.spark = new THREE.CanvasTexture(this.h);
    for (const t of [this.iris, this.spark]) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; }
  }
  /** alt: zweites Farbpaar fuer das andere Auge */
  draw(type, c1, c2, pupil, alt, glanz = .3) { this.gl = glanz; const g = this.c.getContext('2d'); g.clearRect(0, 0, 1024, 512); this.one(g, 259, type, ...(alt || [c1, c2]), pupil); this.one(g, 765, type, c1, c2, pupil); this.light(type); }
  one(g, cx, type, c1, c2, pupil) {
    const a = hex(c1), b = hex(c2), [h, s, l] = hsl(a), dark = rgb(h + 14, Math.min(1, s * .9 + .08), Math.min(.16, l * .30)), deep = rgb(h + 8, Math.min(1, s), l * .52);
    {
      const cy = 256, rx = 116, ry = 131, m = cx < 512 ? 1 : -1, el = (x, y, a_, b_) => { g.beginPath(); g.ellipse(x, y, a_, b_, 0, 0, 7); }; g.save(); el(cx, cy, rx, ry); g.clip();
      let G = g.createLinearGradient(0, cy - ry, 0, cy + ry); G.addColorStop(0, toHex(dark)); G.addColorStop(.30, toHex(deep)); G.addColorStop(.62, c1); G.addColorStop(1, c2); g.fillStyle = G; g.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry);
      if (type !== 5) { // feine Strahlen
        g.save(); g.translate(cx, cy); g.scale(1, ry / rx); for (let i = 0; i < 54; i++) { const an = (i / 54) * 6.283 + Math.sin(i * 7.3) * .05, r0 = 48 + 12 * Math.sin(i * 3.1), r1 = 96 + 10 * Math.sin(i * 5.7), lo = Math.sin(an) > -.1; g.strokeStyle = lo ? mix(b, [1, 1, 1], .35) : mix(deep, a, .5); g.globalAlpha = lo ? .34 : .28; g.lineWidth = 2.2 + 1.5 * Math.sin(i * 2.2); g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); g.stroke(); } g.restore(); g.globalAlpha = 1;
        G = g.createRadialGradient(cx, cy + 74, 4, cx, cy + 74, 92); G.addColorStop(0, mix(b, [1, 1, 1], .45) + 'ee'); G.addColorStop(.55, c2 + '77'); G.addColorStop(1, c2 + '00'); g.fillStyle = G; g.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry); }
      const pr = 1 + pupil * .45;
      if (type === 3) { g.lineWidth = 9; g.strokeStyle = toHex(dark); el(cx, cy, 78, 88); g.stroke(); g.lineWidth = 5; g.strokeStyle = mix(b, [1, 1, 1], .3); el(cx, cy, 66, 75); g.stroke(); }
      g.fillStyle = toHex(dark); if (type === 4) { el(cx, cy + 4, 15 * pr, 88); g.fill(); g.strokeStyle = mix(b, [1, 1, 1], .4); g.lineWidth = 3; g.globalAlpha = .6; g.stroke(); g.globalAlpha = 1; } else if (type !== 5) { G = g.createLinearGradient(0, cy - 50, 0, cy + 60); G.addColorStop(0, toHex(dark)); G.addColorStop(1, toHex(rgb(h + 6, s, l * .34))); g.fillStyle = G; el(cx, cy + 2, 42 * pr, 50 * pr); g.fill(); }
      if (type === 1) { g.fillStyle = '#ffffff'; for (const [x, y, r] of [[-44, 62, 9], [-20, 84, 6], [30, 80, 10], [52, 52, 6], [8, 98, 5], [62, 22, 5]]) { g.globalAlpha = .85; g.beginPath(); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, q = k % 2 ? r * .35 : r * 1.5; g.lineTo(cx + m * x + Math.cos(an) * q, cy + y + Math.sin(an) * q); } g.fill(); } g.globalAlpha = 1; }
      if ((this.gl ?? 0) > 0 && type !== 5) { /* Glut unten in der Iris */ G = g.createRadialGradient(cx, cy + 88, 6, cx, cy + 88, 84); const k = Math.round((this.gl) * 170).toString(16).padStart(2, '0'); G.addColorStop(0, mix(b, [1, 1, 1], .72) + k); G.addColorStop(.6, mix(b, [1, 1, 1], .25) + Math.round(this.gl * 80).toString(16).padStart(2, '0')); G.addColorStop(1, c2 + '00'); g.fillStyle = G; g.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry); }
      if (type === 2) { G = g.createLinearGradient(0, cy - ry, 0, cy + ry); G.addColorStop(.35, toHex(dark) + 'd0'); G.addColorStop(.8, toHex(dark) + '00'); g.fillStyle = G; g.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry); }
      G = g.createLinearGradient(0, cy - ry, 0, cy - ry + 120); G.addColorStop(0, 'rgba(10,8,24,.85)'); G.addColorStop(.55, 'rgba(10,8,24,.42)'); G.addColorStop(1, 'rgba(10,8,24,0)'); g.fillStyle = G; g.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry); // Schatten des Oberlids
      g.lineWidth = 15; g.strokeStyle = toHex(dark); el(cx, cy, rx - 5, ry - 5); g.stroke(); g.restore();
    }
  }
  light(type) {
    const k = this.h.getContext('2d'); k.clearRect(0, 0, 1024, 512); if (type !== 5) for (const cx of [259, 765]) { // Licht kommt fuer beide Augen von derselben Seite
      const dot = (x, y, a_, b_, r, al) => { k.globalAlpha = al; k.fillStyle = '#fff'; k.beginPath(); k.ellipse(cx + x, 256 + y, a_, b_, r, 0, 7); k.fill(); };
      const gl = this.gl ?? .3, e = 1 + gl * .28; dot(-46, -58, 31 * e, 40 * e, .35, 1); dot(48, 66, 14 * e, 17 * e, .3, .92); if (gl > .35) { const q = (gl - .35) / .65; dot(34, -30, 9 * q + 3, 11 * q + 3, .2, .85 * q); dot(-30, 78, 6 * q + 2, 7 * q + 2, 0, .8 * q); dot(8, 96, 22 * q, 7 * q, 0, .38 * q); } if (type === 1) { dot(38, -72, 12, 13, 0, .9); dot(-58, 46, 9, 10, 0, .8); } k.globalAlpha = 1; }
    this.iris.needsUpdate = this.spark.needsUpdate = true;
  }
}
