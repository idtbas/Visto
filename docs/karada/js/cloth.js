// Stoffsimulation (Position Based Dynamics) fuer Umhang, Schal, Rock und Mantel.
// Ein Gitter aus Massepunkten: Laengen bleiben erhalten, Koerperkapseln stossen ab, Wind drueckt auf die Flaeche.
import * as THREE from './three.module.min.js';
const lerp = (a, b, t) => a + (b - a) * t, SUB = 3; // Feinheit der gezeichneten Flaeche je Masche

export class Sheet {
  /** nx x ny Punkte; closed: Ring (Rock); width(j), drop: Ruhemasse in Metern */
  constructor({ nx, ny, closed = false, width, drop, thick = .0022, pleats = 0, bend = .25, sub = SUB }) {
    Object.assign(this, { nx, ny, closed, width, drop, thick, pleats, bend, sub }); const n = nx * ny; this.x = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.nr = new Float32Array(n * 3); this.fresh = true;
    this.links();
    // Zeichennetz: Vorder- und Rueckseite geschlossen, damit die Kontur funktioniert
    const wx = closed ? nx : nx - 1, gx = (this.gx = wx * sub + 1), gy = (this.gy = (ny - 1) * sub + 1), m = gx * gy; this.P = new Float32Array(m * 6); this.N = new Float32Array(m * 6); const uv = new Float32Array(m * 4), df = new Float32Array(m * 2).fill(1, m), ix = [];
    for (let s = 0; s < 2; s++) for (let b = 0; b < gy; b++) for (let a = 0; a < gx; a++) { const o = (s * m + b * gx + a) * 2; uv[o] = a / (gx - 1); uv[o + 1] = b / (gy - 1); }
    for (let b = 0; b < gy - 1; b++) for (let a = 0; a < gx - 1; a++) { const q = b * gx + a; ix.push(q, q + gx, q + 1, q + 1, q + gx, q + gx + 1, m + q, m + q + 1, m + q + gx, m + q + 1, m + q + gx + 1, m + q + gx); }
    const rim = (a, b) => ix.push(a, b, a + m, b, b + m, a + m); for (let a = 0; a < gx - 1; a++) { rim(a + 1 + (gy - 1) * gx, a + (gy - 1) * gx); rim(a, a + 1); } if (!closed) for (let b = 0; b < gy - 1; b++) { rim((b + 1) * gx, b * gx); rim(b * gx + gx - 1, (b + 1) * gx + gx - 1); }
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('def', new THREE.BufferAttribute(df, 1)); g.setIndex(m * 2 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1));
  }
  /** Verbindungen: laengs, quer, diagonal, Biegung */
  links() {
    const { nx, ny, closed, width, drop, bend } = this, c = []; const id = (i, j) => (closed ? (i + nx) % nx : i) + j * nx, wx = closed ? nx : nx - 1; const w = (j) => width(j / (ny - 1)) / wx, h = drop / (ny - 1);
    for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) c.push([id(i, j - 1), id(i, j), h, 1, j === 1]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < wx; i++) if (j) c.push([id(i, j), id(i + 1, j), w(j), .9, 0, j]);
    for (let j = 1; j < ny; j++) for (let i = 0; i < wx; i++) { const q = (w(j) + w(j - 1)) / 2, d = Math.hypot(q, h), k = (w(j) - w(j - 1)) / 2; c.push([id(i, j - 1), id(i + 1, j), Math.hypot(q + k * 0, h) || d, .35, j === 1, j, q], [id(i + 1, j - 1), id(i, j), d, .35, j === 1, j, q]); }
    for (let j = 2; j < ny; j++) for (let i = 0; i < nx; i++) c.push([id(i, j - 2), id(i, j), h * 2, bend, j === 2]);
    for (let j = 1; j < ny; j++) for (let i = 0; i < (closed ? nx : nx - 2); i++) c.push([id(i, j), id(i + 2, j), w(j) * 2, bend * .6, 0, j]);
    this.c = c; this.cL = Float32Array.from(c, (e) => e[2]); this.dD = null;
  }
  /** Dehnbarer Stoff: D[j] = wie weit Reihe j gerade quer gedehnt ist */
  dehne(D) { const { c, cL, ny } = this, h = this.drop / (ny - 1), v = this.dD; if (v && D.every((d, j) => Math.abs(d - v[j]) < .002)) return; this.dD = D.slice(); for (let k = 0; k < c.length; k++) { const e = c[k], j = e[5]; if (j) cL[k] = e[6] ? Math.hypot(e[6] * D[j], h) : e[2] * D[j]; } }
  retune({ width, drop }) { this.width = width; this.drop = drop; this.links(); }
  /** Impuls auf Punkte in der Naehe */
  kick(at, dir, r, s) { const { x, p, nx } = this; for (let i = nx; i < x.length / 3; i++) { const q = i * 3, d = Math.hypot(x[q] - at.x, x[q + 1] - at.y, x[q + 2] - at.z), w = Math.max(0, 1 - d / r) ** 1.5 * s + s * .12; p[q] -= dir.x * w; p[q + 1] -= dir.y * w; p[q + 2] -= dir.z * w; } }
  init(pins, dir, fan) { // haengt zu Beginn gerade nach unten, leicht nach aussen; ein Umhang (fan) liegt gleich als Bogen um den Ruecken, sonst startet er zerknuellt
    const { nx, ny, x, p } = this, h = (this.drop * this.s) / (ny - 1); let cx = 0, cz = 0; for (const q of pins) { cx += q.x / nx; cz += q.z / nx; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = (i + j * nx) * 3, q = pins[i]; let ox = dir ? dir.x : q.x - cx, oz = dir ? dir.z : q.z - cz; const l = Math.hypot(ox, oz) || 1, f = this.closed || !dir ? .45 : .16; x[o] = q.x + ox / l * h * j * f; x[o + 1] = q.y - h * j * Math.sqrt(1 - f * f); x[o + 2] = q.z + oz / l * h * j * f; }
    if (fan) { const rx = dir.z, rz = -dir.x, a = pins[0], b = pins[nx - 1], sg = (b.x - a.x) * rx + (b.z - a.z) * rz < 0 ? -1 : 1, A = 1.05; for (let j = 1; j < ny; j++) { const r = this.width(j / (ny - 1)) * this.s / (2 * A), k = Math.min(1, j / 3); for (let i = 0; i < nx; i++) { const o = (i + j * nx) * 3, u = (i / (nx - 1) * 2 - 1) * A, L = r * Math.sin(u) * sg, T = r * (Math.cos(u) - .72) + (.09 + .16 * j / (ny - 1)) * this.s; x[o] += (cx + rx * L + dir.x * T - x[o]) * k; x[o + 2] += (cz + rz * L + dir.z * T - x[o + 2]) * k; } } }
    p.set(x); this.fresh = false;
  }
  /** starr um die Hochachse durch (cx, cz) mitdrehen */
  carry(co, si, cx, cz) { for (const a of [this.x, this.p]) for (let q = 0; q < a.length; q += 3) { const X = a[q] - cx, Z = a[q + 2] - cz; a[q] = cx + X * co + Z * si; a[q + 2] = cz - X * si + Z * co; } }
  /** starr um einen Punkt mitdrehen (Ueberschlag) */
  tilt(q, c) { const v = this.tv ??= new THREE.Vector3(); for (const a of [this.x, this.p]) for (let i = 0; i < a.length; i += 3) { v.set(a[i], a[i + 1], a[i + 2]).sub(c).applyQuaternion(q).add(c); a[i] = v.x; a[i + 1] = v.y; a[i + 2] = v.z; } }
  /** cols: [ax,ay,az,bx,by,bz,ra,rb] in Weltkoordinaten */
  step(dt, pins, cols, o) {
    this.s = o.scale; if (this.fresh) { this.init(pins, o.dir, o.behind); this.py = null; if (o.G) { this.x.set(o.G); this.p.set(o.G); } } if (o.bob) { let y = 0; for (const q of pins) y += q.y / this.nx; const d = (y - (this.py ?? y)); this.py = y; for (let i = this.nx * 3 + 1; i < this.x.length; i += 3) { const e = d * (1 - .5 * (i / 3 / this.nx | 0) / (this.ny - 1)); this.x[i] += e; this.p[i] += e; } } /* Rock, Mantel und Schal: das Auf und Ab des Koerpers kommt nur gedaempft an */ const { x, p, nx, ny, c, cL, nr } = this, n = nx * ny, sub = dt > .02 ? 3 : 2, h = Math.min(dt, .034) / sub, s = o.scale; if (h <= 0) return;
    for (let st = 0; st < sub; st++) {
      this.normalsCoarse(); const g = -9.8 * o.grav * h * h, dm = Math.pow(.972, h * 90), cd = 1.7 * o.light, ct = (o.air || 0) * 1.5 * h * h;
      for (let i = nx; i < n; i++) { const q = i * 3; let vx = (x[q] - p[q]) * dm, vy = (x[q + 1] - p[q + 1]) * dm, vz = (x[q + 2] - p[q + 2]) * dm; const mx = .055 * s * (h * 60); const vl = Math.hypot(vx, vy, vz); if (vl > mx) { const k = mx / vl; vx *= k; vy *= k; vz *= k; }
        const gust = 1 + .55 * Math.sin(o.t * 5.1 + x[q + 1] * 7 + x[q] * 5) + .3 * Math.sin(o.t * 11.3 + x[q] * 13); const wx = o.wind.x * gust - vx / h, wy = (o.wind.y || 0) - vy / h, wz = o.wind.z * gust - vz / h, d = (nr[q] * wx + nr[q + 1] * wy + nr[q + 2] * wz) * cd * h * h; p[q] = x[q]; p[q + 1] = x[q + 1]; p[q + 2] = x[q + 2]; const lim = .02 * s, dd = Math.max(-lim, Math.min(lim, d)); x[q] += vx + nr[q] * dd + o.wind.x * gust * ct; x[q + 1] += vy + g + nr[q + 1] * dd + (o.wind.y || 0) * ct; x[q + 2] += vz + nr[q + 2] * dd + o.wind.z * gust * ct; }
      for (let i = 0; i < nx; i++) { const q = i * 3; p[q] = x[q]; p[q + 1] = x[q + 1]; p[q + 2] = x[q + 2]; x[q] = pins[i].x; x[q + 1] = pins[i].y; x[q + 2] = pins[i].z; }
      for (let it = 0; it < 5; it++) {
        for (let k = 0; k < c.length; k++) { const [a, b, , w, pin] = c[k], L = cL[k], i = a * 3, j = b * 3; const dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], l = Math.hypot(dx, dy, dz) || 1e-6; let f = (l - L * s) / l * w; if (w < .5 && f < 0 && w !== .35) f *= .6; if (pin) { x[j] -= dx * f; x[j + 1] -= dy * f; x[j + 2] -= dz * f; } else { f *= .5; x[i] += dx * f; x[i + 1] += dy * f; x[i + 2] += dz * f; x[j] -= dx * f; x[j + 1] -= dy * f; x[j + 2] -= dz * f; } }
        if (it > 2) this.collide(cols, o);
      }
      if (o.hip && o.up > .35) { const k = Math.min(1, (o.up - .35) * 2.5) * .5; for (let i = nx; i < n; i++) { const q = i * 3 + 1, e = x[q] - pins[i % nx].y - .02 * s; if (e > 0) { x[q] -= e * k; p[q] += (x[q] - p[q]) * k; } } } // aufrecht weht Stoff um die Huefte hoechstens waagerecht
      if (o.behind) { let cx = 0, cz = 0; for (const q of pins) { cx += q.x / nx; cz += q.z / nx; } const D = o.dir, mg = lerp(.13, .04, o.air || 0) * s, k = lerp(.12, .5, o.air || 0) * Math.max(0, Math.min(1, (o.up - .1) * 3)), mx = -.022 * s; if (k > 0) for (let i = nx * 2; i < n; i++) { const q = i * 3, e = Math.max(mx, ((x[q] - cx) * D.x + (x[q + 2] - cz) * D.z + mg) * k); if (e < 0) { x[q] -= D.x * e; x[q + 2] -= D.z * e; } } } // ein Umhang bleibt hinter der Figur; kopfueber (Salto) gibt es kein Hinten, danach schiebt es ihn sanft zurueck
      if (o.G) { this.halte(o.G, o.Gm, s); this.collide(cols, o); }
      if (o.behind && o.up > .35) this.unfold(o); if (o.under) this.over(o.under, o); if (o.tail) this.onTop(o.tail, o);
      for (let i = nx; i < n; i++) { const q = i * 3; if (x[q + 1] < .012 * s) { x[q + 1] = .012 * s; p[q] += (x[q] - p[q]) * .5; p[q + 2] += (x[q + 2] - p[q + 2]) * .5; } } // Boden mit Reibung
    }
    this.draw();
  }
  /** Rock: jede Masche bleibt in der Naehe ihres Platzes um die Beine. So faellt er auch beim Hinsetzen nie zwischen den Beinen durch */
  halte(G, m, s) { const { x, p, nx } = this; for (let i = nx; i < m.length; i++) { const q = i * 3, dx = x[q] - G[q], dy = x[q + 1] - G[q + 1], dz = x[q + 2] - G[q + 2], d = Math.hypot(dx, dy, dz), r = m[i] * s; if (d > r) { const f = (1 - r / d) * .6; x[q] -= dx * f; x[q + 1] -= dy * f; x[q + 2] -= dz * f; p[q] += (x[q] - p[q]) * .4; p[q + 1] += (x[q + 1] - p[q + 1]) * .4; p[q + 2] += (x[q + 2] - p[q + 2]) * .4; } } }
  /** Umhang: eine umgeklappte Kante rollt sich wieder aus. Quer zur Blickrichtung bleiben die Maschen in ihrer Reihenfolge */
  unfold(o) {
    const { x, p, nx, ny, width } = this, D = o.dir, rx = D.z, rz = -D.x, m = nx >> 1, q0 = (nx + 1) * 3, q1 = (nx * 2 - 2) * 3, sg = (x[q1] - x[q0]) * rx + (x[q1 + 2] - x[q0 + 2]) * rz < 0 ? -1 : 1, k = .35 * Math.min(1, (o.up - .35) * 2.5);
    for (let j = 2; j < ny; j++) { const w = width(j / (ny - 1)) / (nx - 1) * o.scale * .16; for (const dir of [1, -1]) for (let i = m; dir > 0 ? i < nx - 1 : i > 0; i += dir) { const a = (i + j * nx) * 3, b = a + dir * 3, d = ((x[b] - x[a]) * rx + (x[b + 2] - x[a + 2]) * rz) * sg * dir; if (d < w) { const e = Math.min(.02 * o.scale, (w - d) * k) * sg * dir; x[b] += rx * e; x[b + 2] += rz * e; p[b] += rx * e; p[b + 2] += rz * e; } } }
  }
  /** Diese Lage liegt aussen auf einem Rock oder Mantel */
  over(u, o) {
    const { x, p, nx, ny } = this, { nx: ux, ny: uy, x: U } = u, R = this.ringe ??= []; const gap = .032 * o.scale, fall = (() => { let a = 0, b = 0; for (let i = 0; i < ux; i++) { a += U[i * 3 + 1] / ux; b += U[(i + (uy - 1) * ux) * 3 + 1] / ux; } return Math.max(0, Math.min(1, ((a - b) / (u.drop * o.scale) - .58) * 5)); })(); if (fall <= 0) return;
    for (let r = 0; r < uy; r++) { const q = R[r] ??= [0, 0, 0]; q[0] = q[1] = q[2] = 0; for (let i = 0; i < ux; i++) { const a = (i + r * ux) * 3; q[0] += U[a] / ux; q[1] += U[a + 1] / ux; q[2] += U[a + 2] / ux; } }
    for (let i = nx * 2; i < nx * ny; i++) { const q = i * 3, Y = x[q + 1]; if (Y > R[0][1] + .01 * o.scale) continue; let r = 0; while (r < uy - 2 && R[r + 1][1] > Y) r++; const A = R[r], B = R[r + 1], t = Math.max(0, Math.min(1, (A[1] - Y) / Math.max(1e-4, A[1] - B[1]))); const tief = Math.max(0, R[uy - 1][1] - Y); const cl = (v) => Math.max(0, Math.min(1, v)), g = cl(1.6 - tief / (.07 * o.scale)) * cl((A[1] - B[1]) / (u.drop / (uy - 1) * o.scale) * 3 - .8) * cl((R[0][1] - Y) / (.05 * o.scale) + .2); if (g <= 0) continue; // g: weich auslaufend, sonst zuckt der Stoff an der Grenze
      // auch knapp unter dem Saum, sonst sticht er zwischen zwei Maschen durch; liegt der Rock flach (Hocke), gibt es kein Aussen
      const cx = A[0] + (B[0] - A[0]) * t, cz = A[2] + (B[2] - A[2]) * t, dx = x[q] - cx, dz = x[q + 2] - cz, l = Math.hypot(dx, dz) || 1e-6; let best = -9, rad = 0; for (let k = 0; k < ux; k++) { const a = (k + r * ux) * 3, b = a + ux * 3, ex = U[a] + (U[b] - U[a]) * t - cx, ez = U[a + 2] + (U[b + 2] - U[a + 2]) * t - cz, m = Math.hypot(ex, ez) || 1e-6, c = (ex * dx + ez * dz) / m / l; if (c > best) { best = c; rad = m; } }
      const e = rad + gap - tief * .5 - l; if (e > 0 && best > .94) { const f = Math.min(e * .8 * g * fall * Math.min(1, (best - .94) * 40), .03 * o.scale * fall) / l; x[q] += dx * f; x[q + 2] += dz * f; p[q] += dx * f; p[q + 2] += dz * f; } }
  }
  /** Zweites Schalende: liegt ueber dem ersten statt darin */
  onTop(u, o) {
    const { x, p, nx, ny } = this, D = o.dir, h = this.drop / (ny - 1), hu = u.drop / (u.ny - 1), z = nx * 3, uz = u.nx * 3;
    for (let j = 1; j < ny; j++) { const f = Math.min(u.ny - 1.001, j * h / hu), r = Math.floor(f), t = f - r; let hi = -9; for (let i = 0; i < u.nx; i++) { const a = r * uz + i * 3, b = a + uz; hi = Math.max(hi, (u.x[a] + (u.x[b] - u.x[a]) * t) * D.x + (u.x[a + 2] + (u.x[b + 2] - u.x[a + 2]) * t) * D.z); } const gap = .010 * Math.min(1, j / 2) * o.scale; for (let i = 0; i < nx; i++) { const q = j * z + i * 3, e = hi + gap - (x[q] * D.x + x[q + 2] * D.z); if (e > 0) { const g = Math.min(e, .02 * o.scale); x[q] += D.x * g; x[q + 2] += D.z * g; p[q] += D.x * g * .8; p[q + 2] += D.z * g * .8; } } }
  }
  collide(cols, o) {
    const { x, p, nx, ny, closed } = this, n = nx * ny, m = (o.margin ?? .009) * o.scale, wx = closed ? nx : nx - 1, D = o.up < .1 ? null : o.dir; // D: Umhang und Schal weichen nur nach hinten aus, sonst verhaken sie sich an den Armen
    // Maschenmitten: sonst rutschen Knie und Ellbogen zwischen den Punkten durch
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < wx; i++) { const a = (i + j * nx) * 3, b = ((i + 1) % nx + j * nx) * 3, c = a + nx * 3, d = b + nx * 3; let X = (x[a] + x[b] + x[c] + x[d]) / 4, Y = (x[a + 1] + x[b + 1] + x[c + 1] + x[d + 1]) / 4, Z = (x[a + 2] + x[b + 2] + x[c + 2] + x[d + 2]) / 4, sx = 0, sy = 0, sz = 0;
      for (let k = 0; k < cols.length; k++) { const q = cols[k], ex = q[3] - q[0], ey = q[4] - q[1], ez = q[5] - q[2], l2 = ex * ex + ey * ey + ez * ez; let t = l2 ? ((X - q[0]) * ex + (Y - q[1]) * ey + (Z - q[2]) * ez) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = X - q[0] - ex * t, dy = Y - q[1] - ey * t, dz = Z - q[2] - ez * t, r = q[6] + (q[7] - q[6]) * t + m * Math.min(.85, .1 + j * .24), d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r) { if (D && j >= 1) { const a = dx * D.x + dz * D.z; if (a < .55 * r) { const go = Math.min(.03 * o.scale, Math.sqrt(Math.max(0, r * r - d2 + a * a)) - a); sx += D.x * go; sz += D.z * go; X += D.x * go; Z += D.z * go; continue; } } const f = r / (Math.sqrt(d2) || 1e-6) - 1; sx += dx * f; sy += dy * f; sz += dz * f; X += dx * f; Y += dy * f; Z += dz * f; } }
      if (sx || sy || sz) for (const q of j ? [a, b, c, d] : [c, d]) { x[q] += sx; x[q + 1] += sy; x[q + 2] += sz; } }
    for (let i = nx; i < n; i++) { const q = i * 3, mr = m * Math.min(1, .15 + (i / nx | 0) * .24); let X = x[q], Y = x[q + 1], Z = x[q + 2]; // oben liegt der Stoff enger an
      for (let k = 0; k < cols.length; k++) { const c = cols[k], ex = c[3] - c[0], ey = c[4] - c[1], ez = c[5] - c[2], l2 = ex * ex + ey * ey + ez * ez; let t = l2 ? ((X - c[0]) * ex + (Y - c[1]) * ey + (Z - c[2]) * ez) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = X - c[0] - ex * t, dy = Y - c[1] - ey * t, dz = Z - c[2] - ez * t, r = c[6] + (c[7] - c[6]) * t + mr, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r) { if (D && i >= nx * 2) { const a = dx * D.x + dz * D.z; if (a < .55 * r) { const go = Math.min(.03 * o.scale, Math.sqrt(Math.max(0, r * r - d2 + a * a)) - a); X += D.x * go; Z += D.z * go; p[q] += D.x * go * .85; p[q + 2] += D.z * go * .85; continue; } } const d = Math.sqrt(d2) || 1e-6, f = r / d - 1; X += dx * f; Y += dy * f; Z += dz * f; const fr = .25; p[q] += (X - p[q]) * fr * .3; p[q + 1] += (Y - p[q + 1]) * fr * .3; p[q + 2] += (Z - p[q + 2]) * fr * .3; } }
      if (Y < .006) { Y = .006; p[q] += (X - p[q]) * .5; p[q + 2] += (Z - p[q + 2]) * .5; } x[q] = X; x[q + 1] = Y; x[q + 2] = Z; }
  }
  normalsCoarse() { const { x, nr, nx, ny, closed } = this; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (closed ? (i + 1) % nx : Math.min(nx - 1, i + 1)) + j * nx, b = (closed ? (i + nx - 1) % nx : Math.max(0, i - 1)) + j * nx, c = i + Math.min(ny - 1, j + 1) * nx, d = i + Math.max(0, j - 1) * nx; const ux = x[a * 3] - x[b * 3], uy = x[a * 3 + 1] - x[b * 3 + 1], uz = x[a * 3 + 2] - x[b * 3 + 2], vx = x[c * 3] - x[d * 3], vy = x[c * 3 + 1] - x[d * 3 + 1], vz = x[c * 3 + 2] - x[d * 3 + 2]; let X = vy * uz - vz * uy, Y = vz * ux - vx * uz, Z = vx * uy - vy * ux; const l = Math.hypot(X, Y, Z) || 1, o = (i + j * nx) * 3; nr[o] = X / l; nr[o + 1] = Y / l; nr[o + 2] = Z / l; } }
  /** glatte Flaeche: Catmull-Rom in beide Richtungen */
  draw() {
    const { x, nx, ny, gx, gy, closed, sub, P, N } = this, m = gx * gy, T = (this.T ??= new Float32Array(gx * ny * 3)); const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); const ci = (i) => (closed ? (i + nx) % nx : i < 0 ? 0 : i > nx - 1 ? nx - 1 : i);
    for (let j = 0; j < ny; j++) for (let a = 0; a < gx; a++) { let i = Math.floor(a / sub), t = (a % sub) / sub; if (!closed && i > nx - 2) { i = nx - 2; t = 1; } const q = [ci(i - 1), ci(i), ci(i + 1), ci(i + 2)].map((k) => (k + j * nx) * 3); for (let k = 0; k < 3; k++) T[(j * gx + a) * 3 + k] = cr(x[q[0] + k], x[q[1] + k], x[q[2] + k], x[q[3] + k], t); }
    for (let b = 0; b < gy; b++) { let j = Math.floor(b / sub), t = (b % sub) / sub; if (j > ny - 2) { j = ny - 2; t = 1; } const J = [Math.max(0, j - 1), j, j + 1, Math.min(ny - 1, j + 2)]; for (let a = 0; a < gx; a++) for (let k = 0; k < 3; k++) P[(b * gx + a) * 3 + k] = cr(T[(J[0] * gx + a) * 3 + k], T[(J[1] * gx + a) * 3 + k], T[(J[2] * gx + a) * 3 + k], T[(J[3] * gx + a) * 3 + k], t); }
    this.falten?.(P);
    const nrm = (amp) => { for (let b = 0; b < gy; b++) for (let a = 0; a < gx; a++) { const A = (closed ? (a + 1) % (gx - 1) : Math.min(gx - 1, a + 1)) + b * gx, B = (closed ? (a - 1 + gx - 1) % (gx - 1) : Math.max(0, a - 1)) + b * gx, C = a + Math.min(gy - 1, b + 1) * gx, D = a + Math.max(0, b - 1) * gx; const ux = P[A * 3] - P[B * 3], uy = P[A * 3 + 1] - P[B * 3 + 1], uz = P[A * 3 + 2] - P[B * 3 + 2], vx = P[C * 3] - P[D * 3], vy = P[C * 3 + 1] - P[D * 3 + 1], vz = P[C * 3 + 2] - P[D * 3 + 2]; let X = vy * uz - vz * uy, Y = vz * ux - vx * uz, Z = vx * uy - vy * ux; const l = Math.hypot(X, Y, Z) || 1, o = (b * gx + a) * 3; N[o] = X / l; N[o + 1] = Y / l; N[o + 2] = Z / l; } };
    nrm(); if (this.pleats) { for (let b = 0; b < gy; b++) for (let a = 0; a < gx; a++) { const o = (b * gx + a) * 3, f = (a / (gx - 1)) * this.pleats % 1, w = (Math.abs(f - .5) * 4 - 1) * .0065 * this.s * Math.min(1, b / gy * 1.6 + .15); for (let k = 0; k < 3; k++) P[o + k] += N[o + k] * w; } nrm(); }
    const th = this.thick * this.s; for (let i = 0; i < m; i++) { const o = i * 3, q = (i + m) * 3; for (let k = 0; k < 3; k++) { const n = N[o + k], v = P[o + k]; P[q + k] = v - n * th; N[q + k] = -n; P[o + k] = v + n * th; } } this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); }
}

/** Gedaempfte Feder im Raum: Nachschwingen von Gewebe und Saeumen */
export class Spring {
  constructor() { this.x = new THREE.Vector3(); this.v = new THREE.Vector3(); this.o = new THREE.Vector3(); this.fresh = true; }
  step(target, hz, damp, dt, max, push) {
    if (this.fresh || this.x.distanceToSquared(target) > 4) { this.x.copy(target); this.v.set(0, 0, 0); this.fresh = false; } const w = hz * 6.283, n = 3, h = Math.min(dt, .034) / n;
    for (let i = 0; i < n; i++) { for (const k of ['x', 'y', 'z']) { this.v[k] += (w * w * (target[k] - this.x[k]) - 2 * damp * w * this.v[k] + (push ? push[k] : 0)) * h; this.x[k] += this.v[k] * h; } }
    this.o.copy(this.x).sub(target); const l = this.o.length(); if (l > max) { const soft = max * Math.tanh(l / max); this.o.multiplyScalar(soft / l); this.x.copy(target).add(this.o); } return this.o;
  }
}
