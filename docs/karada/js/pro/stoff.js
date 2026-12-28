// Stoff der zweiten Generation (Windows): Ueber dem groben Gitter liegt ein feines mit eigenem Schwung.
// Das grobe fuehrt und haelt Abstand zum Koerper, das feine wirft echte Falten, stoesst an Koerper und an sich selbst.
import { Sheet } from '../cloth.js';
import { GUETE } from './guete.js';

/** Raumgitter fuer die Eigenkollision: wer liegt nah, ohne auf dem Stoff Nachbar zu sein? */
class Netzkorb {
  constructor(n) { this.n = n; this.m = 1 << Math.ceil(Math.log2(n * 1.5)); this.k = new Int32Array(this.m); this.w = new Int32Array(n); }
  baue(x, z) { const { k, w, n, m } = this, i = 1 / z; k.fill(-1); this.i = i; for (let a = 0; a < n; a++) { const o = a * 3, h = this.h(Math.floor(x[o] * i), Math.floor(x[o + 1] * i), Math.floor(x[o + 2] * i)); w[a] = k[h]; k[h] = a; } void m; }
  h(a, b, c) { return ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & (this.m - 1); }
}
export class Stoff extends Sheet {
  constructor(o) { super({ ...o, sub: o.sub || [3, 3, 3, 4][GUETE.stoff] || 3 }); this.an = GUETE.stoff > 1; if (!this.an) return; const n = this.gx * this.gy; this.y = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.z = new Float32Array(n * 3); this.fn = true; this.korb = new Netzkorb(n); this.runden = GUETE.stoff > 2 ? 7 : 5; }
  step(dt, pins, cols, o) { this.cols = cols; this.o = o; this.dt = Math.min(dt, .034); if (this.fresh) this.fn = true; super.step(dt, pins, cols, o); }
  carry(co, si, cx, cz) { super.carry(co, si, cx, cz); if (this.an) for (const a of [this.y, this.q]) for (let i = 0; i < a.length; i += 3) { const X = a[i] - cx, Z = a[i + 2] - cz; a[i] = cx + X * co + Z * si; a[i + 2] = cz - X * si + Z * co; } }
  tilt(q, c) { super.tilt(q, c); this.fn = true; }
  /** wird aus draw() gerufen, sobald die glatte Flaeche in P steht: legt die feine Lage darueber */
  falten(P) {
    if (!this.an) return; const { gx, gy, y, q, z, closed, o, sub } = this, n = gx * gy, s = this.s, dt = this.dt; if (this.fn || !(dt > 0)) { if (this.fn) { for (let i = 0; i < n * 3; i++) y[i] = q[i] = z[i] = P[i]; for (let b = 1; b < gy; b++) for (let a = 0; a < gx; a++) { /* winzige Unruhe, sonst bleibt glatter Stoff glatt */ const i = (b * gx + a) * 3, w = Math.sin(a * 1.31 + b * .13) * Math.sin(a * .47 + 2) * .0035 * s * Math.min(1, b / 6); y[i] += w; y[i + 2] += w * .8; } this.fn = false; } else { P.set(y.subarray(0, n * 3)); return; } }
    const wx = closed ? this.nx : this.nx - 1, ny = this.ny, L = (b) => this.width(b / (gy - 1)) / wx / sub * s, h0 = this.drop / (ny - 1) / sub * s, D = this.dD, frei = this.pleats ? .012 : closed ? .014 : gx < 20 ? .012 : .034, voll = this.pleats ? 1.01 : closed ? 1.03 : 1.075, st = dt > .02 ? 2 : 1, h = dt / st, dm = Math.pow(.955, h * 90), g = -9.8 * o.grav * h * h, zug = 1 - Math.pow(closed ? .70 : .90, h * 60);
    /* Die Fuehrung bewegt sich weiter: das feine Netz geht mit und schwingt nur um sie herum */ for (let i = 0; i < n * 3; i++) { const d = P[i] - z[i]; y[i] += d; q[i] += d * .985; z[i] = P[i]; }
    for (let t = 0; t < st; t++) {
      for (let b = 1; b < gy; b++) { const frb = Math.min(1, b / (sub * 1.6)); for (let a = 0; a < gx; a++) { const i = (b * gx + a) * 3; for (let k = 0; k < 3; k++) { const v = (y[i + k] - q[i + k]) * dm; q[i + k] = y[i + k]; y[i + k] += v + (k === 1 ? g * .35 * frb : 0) + (P[i + k] - y[i + k]) * zug; } } }
      for (let r = 0; r < this.runden; r++) {
        for (let b = 1; b < gy; b++) { /* laengs */ for (let a = 0; a < gx; a++) this.band((b - 1) * gx + a, b * gx + a, h0, b === 1, .9); }
        for (let b = 1; b < gy; b++) { /* quer: etwas mehr Stoff als Platz, daraus werden Falten */ const j = Math.min(ny - 1, Math.round(b / sub)), l = L(b) * (D ? D[j] : 1) * voll, e = closed ? gx - 1 : gx - 1; for (let a = 0; a < e; a++) this.band(b * gx + a, b * gx + a + 1, l, 0, .8); if (closed) this.naht(b); }
        if (!this.pleats) for (let b = 1; b < gy; b++) { const l = L(b) * 3 * (1 + (voll - 1) * .55); for (let a = 0; a < gx - 3; a++) { const i = (b * gx + a) * 3, j = i + 9, d = Math.hypot(y[j] - y[i], y[j + 1] - y[i + 1], y[j + 2] - y[i + 2]); if (d < l * .93) this.band(b * gx + a, b * gx + a + 3, l * .93, 0, .5); } } /* Biegesteife: keine Zickzackfalten */
        if (r % 2) for (let b = 1; b < gy; b++) { const l = Math.hypot((L(b) + L(b - 1)) / 2, h0); for (let a = 0; a < gx - 1; a++) { this.band((b - 1) * gx + a, b * gx + a + 1, l, b === 1, .22); this.band((b - 1) * gx + a + 1, b * gx + a, l, b === 1, .22); } }
        if (r === this.runden - 1) { this.eigen(Math.min(h0, L(gy >> 1))); this.stoss(P, frei * s); }
      }
    }
    P.set(y.subarray(0, n * 3));
  }
  band(a, b, l, fest, w) { const y = this.y, i = a * 3, j = b * 3, dx = y[j] - y[i], dy = y[j + 1] - y[i + 1], dz = y[j + 2] - y[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; let f = (d - l) / d * w; if (fest) { y[j] -= dx * f; y[j + 1] -= dy * f; y[j + 2] -= dz * f; } else { f *= .5; y[i] += dx * f; y[i + 1] += dy * f; y[i + 2] += dz * f; y[j] -= dx * f; y[j + 1] -= dy * f; y[j + 2] -= dz * f; } }
  naht(b) { const y = this.y, i = b * this.gx * 3, j = i + (this.gx - 1) * 3; for (let k = 0; k < 3; k++) { const m = (y[i + k] + y[j + k]) / 2; y[i + k] = y[j + k] = m; } }
  /** Stoff stoesst an Stoff */
  eigen(masche) {
    const { y, gx, gy, korb } = this, r = Math.min(.0085 * this.s, masche * .8), r2 = r * r, e = this.closed ? gx - 1 : gx; korb.baue(y, r); const { k, w, i: iv } = korb;
    for (let b = this.sub + 1; b < gy; b++) for (let a = 0; a < e; a++) { const p = b * gx + a, o = p * 3, X = Math.floor(y[o] * iv), Y = Math.floor(y[o + 1] * iv), Z = Math.floor(y[o + 2] * iv); for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) for (let dz = -1; dz < 2; dz++) for (let c = k[korb.h(X + dx, Y + dy, Z + dz)]; c >= 0; c = w[c]) { if (c <= p) continue; const cb = (c / gx) | 0, ca = c - cb * gx; let da = Math.abs(ca - a); if (this.closed) da = Math.min(da, gx - 1 - da); if (da < 3 && Math.abs(cb - b) < 3 || cb <= this.sub) continue; const q = c * 3, ux = y[q] - y[o], uy = y[q + 1] - y[o + 1], uz = y[q + 2] - y[o + 2], d2 = ux * ux + uy * uy + uz * uz; if (d2 >= r2 || d2 < 1e-12) continue; const d = Math.sqrt(d2), f = (r - d) / d * .4; y[o] -= ux * f; y[o + 1] -= uy * f; y[o + 2] -= uz * f; y[q] += ux * f; y[q + 1] += uy * f; y[q + 2] += uz * f; } }
  }
  /** Leine zur Fuehrung, Koerper und Boden */
  stoss(P, frei) {
    const { y, q, gx, gy, cols, sub, s } = this; for (let b = 1; b < gy; b++) { const r = frei * Math.min(1, .15 + b / (sub * 3)), mg = (this.o.margin ?? .009) * s * Math.min(1, .15 + b / sub * .24) * .72; for (let a = 0; a < gx; a++) { const i = (b * gx + a) * 3; let X = y[i], Y = y[i + 1], Z = y[i + 2]; const dx = X - P[i], dy = Y - P[i + 1], dz = Z - P[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > r) { const f = r / d; X = P[i] + dx * f; Y = P[i + 1] + dy * f; Z = P[i + 2] + dz * f; }
      for (let k = 0; k < cols.length; k++) { const c = cols[k], ex = c[3] - c[0], ey = c[4] - c[1], ez = c[5] - c[2], l2 = ex * ex + ey * ey + ez * ez; let t = l2 ? ((X - c[0]) * ex + (Y - c[1]) * ey + (Z - c[2]) * ez) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ux = X - c[0] - ex * t, uy = Y - c[1] - ey * t, uz = Z - c[2] - ez * t, R = c[6] + (c[7] - c[6]) * t + mg, u2 = ux * ux + uy * uy + uz * uz; if (u2 < R * R && u2 > 1e-10) { /* nur so weit, wie die Fuehrung selbst Abstand haelt */ const w = Math.sqrt(u2), f = Math.min(R / w - 1, r / w); X += ux * f; Y += uy * f; Z += uz * f; q[i] += (X - q[i]) * .08; q[i + 1] += (Y - q[i + 1]) * .08; q[i + 2] += (Z - q[i + 2]) * .08; } }
      if (Y < .006 * s) Y = .006 * s; y[i] = X; y[i + 1] = Y; y[i + 2] = Z; } }
  }
}
