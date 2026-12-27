// Beispiel ohne AirPods: echte Messungen im Ohr aus EarSet (CC BY 4.0), im selben Format und durch dieselbe Erkennung wie die Werte vom iPhone.
import { Sinn } from './funk.js';
export class Probe {
  constructor(a) { this.a = a; this.an = false; }
  async lade() { if (this.D) return; const [m, b] = await Promise.all(['probe.json', 'probe.bin'].map((f) => fetch('./daten/' + f).then((r) => { if (!r.ok) throw new Error(f); return f.endsWith('.json') ? r.json() : r.arrayBuffer(); }))); this.m = m; this.D = new Int16Array(b); }
  start() { this.i = 0; this.an = true; this.sinn = new Sinn(); this.t0 = performance.now(); this.txt = ''; }
  stop() { if (!this.an) return; this.an = false; this.a.ende(); }
  bild(now) { if (!this.an) return; const { m, D } = this, n = D.length / 9; for (let k = 0; k < 8; k++) { const t = this.i * 40; if (this.t0 + t > now) break; const j = this.i % n, o = j * 9, v = (c) => D[o + c] / 32767 * m.s[c], T = m.teile.findLast((q) => j >= q[0])[1]; if (T !== this.txt) { this.txt = T; this.a.text('Beispiel: ' + T); } const w = { yaw: v(0), pitch: v(1), roll: v(2), accelerationX: v(3), accelerationY: v(4), accelerationZ: v(5), rotationRateX: v(6), rotationRateY: v(7), rotationRateZ: v(8), devicelocation: 'left' }; const cp = Math.cos(-w.pitch), s = Math.sin(-w.pitch); w.gravityX = -9.81 * cp * Math.sin(w.roll); w.gravityY = 9.81 * s; w.gravityZ = 9.81 * cp * Math.cos(w.roll); const d = this.sinn.take(w, 1e6 + t); if (d) this.a.wert(d); this.i++; } if (now - this.t0 - this.i * 40 > 400) this.t0 = now - this.i * 40; }
}
