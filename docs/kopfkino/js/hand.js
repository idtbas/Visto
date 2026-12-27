// Ohne AirPods: Finger, Maus oder Pfeiltasten drehen den Kopf. Liefert dieselben Werte wie der Sensor, damit Nicken und Schütteln genauso erkannt werden.
export class Hand {
  constructor(o) { Object.assign(this, o); this.an = false; this.z = [0, 0]; this.p = [0, 0]; this.v = [0, 0]; }
  start() { this.an = true; this.t = performance.now(); this.z = [0, 0]; this.p = [0, 0]; this.v = [0, 0]; }
  stop() { this.an = false; this.zieh = null; }
  runter(e) { if (!this.an) return false; this.zieh = { x: e.clientX, y: e.clientY, z: [...this.z], weit: 0, id: e.pointerId }; return true; }
  zieht(e) { const g = this.zieh; if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.weit = Math.max(g.weit, Math.hypot(dx, dy)); this.z = [g.z[0] - dx * .0085 * (this.spiegel() ? 1 : -1), Math.max(-1.1, Math.min(1, g.z[1] - dy * .0065))]; }
  /** ergibt true, wenn es nur ein Tippen war */
  hoch(e) { const g = this.zieh; if (!g || g.id !== e.pointerId) return false; this.zieh = null; return g.weit < 8; }
  taste(k) { const d = { ArrowLeft: [.3, 0], ArrowRight: [-.3, 0], ArrowUp: [0, .25], ArrowDown: [0, -.25] }[k]; if (!this.an || !d) return false; this.z = [this.z[0] + d[0], Math.max(-1.1, Math.min(1, this.z[1] + d[1]))]; return true; }
  bild(now) {
    if (!this.an) return; if (now - this.t > 400) this.t = now - 40; if (!this.zieh) this.z[1] *= .985; // der Blick hebt sich von selbst wieder zur Mitte
    while (now - this.t >= 40) { this.t += 40; const h = .01; for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) { this.v[i] += ((this.z[i] - this.p[i]) * 330 - this.v[i] * 34) * h; this.p[i] += this.v[i] * h; } const [y, p] = this.p, c = Math.cos(p), s = Math.sin(p); this.wert({ t: this.t, yaw: Math.atan2(Math.sin(y), Math.cos(y)), pitch: p, roll: 0, a: [0, 0, 0], r: [this.v[1], this.v[0] * s, this.v[0] * c], side: 'left' }); }
  }
}
