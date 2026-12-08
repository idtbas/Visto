/* tv-audio.js · television sound 1930–2005, computed as physics.
   studio microphone (diaphragm ODE + transducer law) → transmitter (AM or FM)
   → radio channel (noise, fading, adjacent station, sparks) → receiver
   (IF filter, AGC + diode detector, or limiter + coincidence detector)
   → volume pot and tone controls → output stage (triode, pentode, push-pull,
   transistor, IC) → loudspeaker units (Thiele/Small ODE, armature, field coil,
   horn waveguide, open baffle, closed box, bass reflex) → room.
   Runs as AudioWorklet 'tv-audio' or as window.TVAudioEngine. */
'use strict';
(function (G) {
const TAU = Math.PI * 2;
let SEED = 0x2545F491;
function rnd() { let s = SEED; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; SEED = s; return (s >>> 0) / 4294967296; }
function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.732; }
class BQ {
 constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.z1 = this.z2 = 0; }
 set(t, f, fs, Q, db) {
  const w = TAU * Math.min(Math.max(f, 1), fs * 0.49) / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * (Q || 0.7071)), A = Math.pow(10, (db || 0) / 40);
  let b0, b1, b2, a0, a1, a2;
  if (t === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (t === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (t === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (t === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const sq = 2 * Math.sqrt(A) * al;
   if (t === 'ls') { b0 = A * ((A + 1) - (A - 1) * c + sq); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - sq); a0 = (A + 1) + (A - 1) * c + sq; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - sq; }
   else { b0 = A * ((A + 1) + (A - 1) * c + sq); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sq); a0 = (A + 1) - (A - 1) * c + sq; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sq; } }
  this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
 }
 run(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
 pass() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; return this; }
}
class OP {
 constructor() { this.b0 = 1; this.b1 = 0; this.a1 = 0; this.z = 0; }
 lp(f, fs) { const K = Math.tan(Math.PI * Math.min(f, fs * 0.49) / fs); this.b0 = this.b1 = K / (1 + K); this.a1 = (K - 1) / (K + 1); return this; }
 hp(f, fs) { const K = Math.tan(Math.PI * Math.min(f, fs * 0.49) / fs); this.b0 = 1 / (1 + K); this.b1 = -this.b0; this.a1 = (K - 1) / (K + 1); return this; }
 zp(t1, t2, fs) { const K = 2 * fs, a0 = 1 + t2 * K; this.b0 = (1 + t1 * K) / a0; this.b1 = (1 - t1 * K) / a0; this.a1 = (1 - t2 * K) / a0; return this; }
 pass() { this.b0 = 1; this.b1 = 0; this.a1 = 0; return this; }
 run(x) { const y = this.b0 * x + this.z; this.z = this.b1 * x - this.a1 * y; return y; }
}

/* ---------------- loudspeaker data ----------------
   drivers: Re Ω, Le H, fs Hz, Mms kg, Qms, Qes, Sd m², xmax m, cone roll-off Hz, break-up modes, their dB, flags (a armature, f field coil) */
const DRV = {
 arm: [8, 2e-3, 650, 8e-4, 6, 2.2, 0.0012, 1.5e-4, 5000, [1800, 3100, 4300], [6, -4, 5], 'a'],
 fsw: [8, 1.5e-3, 260, 6e-3, 5, 1.7, 0.04, 3e-4, 4300, [1300, 2700, 4200], [7, -6, 5], 'a'],
 fc25: [4, 8e-4, 75, 0.014, 3, 0.9, 0.033, 2.5e-3, 7000, [1300, 2900, 5600], [5, -6, 6], 'f'],
 fc20: [4, 7e-4, 85, 0.011, 3, 1.0, 0.022, 2.2e-3, 7500, [1500, 3300, 6200], [5, -6, 6], 'f'],
 ov: [3.6, 2.5e-4, 105, 0.0065, 3.2, 0.85, 0.0125, 1.8e-3, 11000, [2300, 4700, 8300], [5, -6, 7], ''],
 r21: [4, 4e-4, 70, 0.012, 3.2, 0.8, 0.024, 2.5e-3, 8500, [1600, 3400, 6600], [4, -7, 6], ''],
 r13: [4, 3e-4, 140, 0.004, 3, 1.0, 0.008, 1.5e-3, 10000, [2600, 5200, 9000], [5, -6, 6], ''],
 r10: [8, 1.5e-4, 160, 0.0026, 2.8, 1.1, 0.005, 1.3e-3, 12000, [3200, 6300, 10500], [6, -5, 6], ''],
 r8: [8, 1.2e-4, 220, 0.0016, 2.6, 1.3, 0.0035, 1e-3, 13000, [3600, 7000, 11000], [6, -5, 5], ''],
 r4: [8, 8e-5, 620, 2.5e-4, 2.2, 1.6, 8e-4, 4e-4, 14000, [5000, 9000, 13000], [5, -4, 4], ''],
 st10: [4, 2e-4, 120, 0.003, 3, 0.7, 0.0055, 2e-3, 13000, [3000, 6000, 10000], [4, -4, 4], ''],
 ov2: [4, 2.5e-4, 110, 0.005, 3, 0.55, 0.0065, 2.5e-3, 9000, [2500, 5000, 8000], [3, -4, 4], ''],
 tw: [6, 5e-5, 1500, 3e-4, 2, 1.0, 5e-4, 2e-4, 22000, [12000, 16000, 19000], [2, -2, 2], ''],
 bb20: [8, 6e-4, 55, 0.010, 3, 0.5, 0.022, 2e-3, 15000, [2000, 4500, 9000], [3, -3, 5], ''],
 w20: [8, 1e-3, 32, 0.022, 3, 0.4, 0.022, 4e-3, 4000, [1200, 2400, 3500], [2, -3, 3], ''],
 w25: [8, 1.2e-3, 28, 0.040, 3, 0.38, 0.035, 5e-3, 3000, [900, 1800, 2800], [2, -3, 3], ''],
 m10: [8, 3e-4, 90, 0.004, 3, 0.6, 0.006, 1.5e-3, 9000, [2200, 4600, 8000], [3, -3, 4], ''],
 k10: [8, 2e-4, 120, 0.0035, 3, 0.6, 0.006, 2e-3, 12000, [3000, 6000, 10000], [4, -4, 4], ''],
 s8: [8, 1.2e-4, 120, 0.002, 3, 0.7, 0.0035, 1.8e-3, 14000, [4000, 8000, 12000], [3, -3, 3], ''],
 sub: [4, 1.5e-3, 30, 0.030, 3, 0.35, 0.022, 8e-3, 900, [600, 1200, 1800], [0, 0, 0], '']
};
/* systems: units = driver + box + crossover + level. box t: open(D path m, cr/cq cabinet resonance) closed(V m³) reflex(V, fb, Sp) horn(L, m mouth Ø) none */
const SYS = [
 { n: 'Trichter', u: [{ d: 'arm', b: { t: 'horn', L: 0.6, m: 0.3 } }], trim: 16.3 },
 { n: 'Feldspule 20 cm', u: [{ d: 'fc20', b: { t: 'open', D: 0.45, cr: 210, cq: 3 } }], trim: 1.28 },
 { n: 'Oval 13×18', u: [{ d: 'ov', b: { t: 'open', D: 0.36, cr: 240, cq: 3.5 } }], trim: 1.01 },
 { n: 'Rund 21 cm', u: [{ d: 'r21', b: { t: 'open', D: 0.5, cr: 190, cq: 3 } }], trim: 1.09 },
 { n: 'Rund 13 cm, Bakelit', u: [{ d: 'r13', b: { t: 'open', D: 0.26, cr: 380, cq: 6 } }], trim: 1.31 },
 { n: 'Rund 10 cm', u: [{ d: 'r10', b: { t: 'open', D: 0.3, cr: 300, cq: 4 } }], trim: 2.25 },
 { n: 'Rund 8 cm', u: [{ d: 'r8', b: { t: 'closed', V: 0.0015, cr: 900, cq: 4 } }], trim: 2.5 },
 { n: 'Rund 10 cm, geschlossen', u: [{ d: 'r10', b: { t: 'closed', V: 0.004, cr: 700, cq: 4 } }], trim: 2.57 },
 { n: 'Winzling 3,6 cm', u: [{ d: 'r4', b: { t: 'closed', V: 0.00006, cr: 2500, cq: 4 } }], trim: 5.7 },
 { n: '10 cm Seitenbox', u: [{ d: 'st10', b: { t: 'closed', V: 0.003, cr: 650, cq: 3 } }], trim: 1.69 },
 { n: 'Oval + Hochtöner', u: [{ d: 'ov2', b: { t: 'reflex', V: 0.004, fb: 105, Sp: 0.0006 }, x: { lp: 5000 } }, { d: 'tw', b: { t: 'closed', V: 0.0002 }, x: { hp: 5000 }, g: 0.7 }], trim: 1.73 },
 // external speakers
 { n: 'Freischwinger', u: [{ d: 'fsw', b: { t: 'open', D: 0.32, cr: 420, cq: 5 } }], trim: 0.41 },
 { n: 'Feldspule 25 cm', u: [{ d: 'fc25', b: { t: 'open', D: 0.6, cr: 170, cq: 3 } }], trim: 1.15 },
 { n: 'Breitband 20 cm', u: [{ d: 'bb20', b: { t: 'closed', V: 0.03, cr: 420, cq: 3 } }], trim: 1.39 },
 { n: 'Kugel', u: [{ d: 'k10', b: { t: 'closed', V: 0.003, cr: 900, cq: 2 } }], trim: 2.08 },
 { n: 'Regalbox 2-Wege', u: [{ d: 'w20', b: { t: 'closed', V: 0.025 }, x: { lp: 2500 } }, { d: 'tw', b: { t: 'closed', V: 0.0002 }, x: { hp: 2500 }, g: 0.55 }], trim: 3.2 },
 { n: 'Standbox 3-Wege', u: [{ d: 'w25', b: { t: 'reflex', V: 0.06, fb: 36, Sp: 0.006 }, x: { lp: 500 } }, { d: 'm10', b: { t: 'closed', V: 0.002 }, x: { bp: [500, 4000] }, g: 0.8 }, { d: 'tw', b: { t: 'closed', V: 0.0002 }, x: { hp: 4000 }, g: 0.5 }], trim: 3.6 },
 { n: 'Satellit + Subwoofer', u: [{ d: 'sub', b: { t: 'reflex', V: 0.03, fb: 42, Sp: 0.004 }, x: { lp: 140 } }, { d: 's8', b: { t: 'closed', V: 0.0015 }, x: { hp: 140 }, g: 0.9 }], trim: 2.8 }
];

class Unit {
 constructor(f2) {
  this.f2 = f2; this.dt = 1 / f2;
  this.i = 0; this.x = 0; this.v = 0; this.T = 0; this.xp = 0; this.vp = 0; this.yR = 0; this.vR = 0; this.ap = 0;
  this.Up = 0; this.rb = new Float32Array(1024); this.ri = 0; this.hf = new Float32Array(1024); this.hb = new Float32Array(1024); this.hi = 0;
  this.xo1 = new BQ(); this.xo2 = new BQ(); this.pk1 = new BQ(); this.pk2 = new BQ(); this.pk3 = new BQ(); this.cone = new BQ(); this.cab = new BQ(); this.rear = new BQ();
  this.hR = new OP(); this.hM = new OP(); this.rt = new BQ().set('bp', 2700, f2, 2.5); this.pn = new BQ().set('bp', 900, f2, 1.2);
 }
 cfg(u, m) {
  const d = DRV[u.d], f2 = this.f2, w0 = TAU * d[2];
  this.Re0 = d[0]; this.Le = d[1]; this.Mms = d[3]; this.Sd = d[6];
  this.K0 = d[3] * Math.pow(w0 * m.fsMul, 2); this.Bl = Math.sqrt(w0 * d[3] * d[0] / d[5]) * m.blMul; this.Rms = w0 * d[3] / (d[4] * m.qMul);
  this.xm = d[7] * m.xmMul; this.arm = d[11].includes('a'); this.field = d[11].includes('f'); this.g = u.g || 1;
  const br = m.breakup;
  this.pk1.set('pk', d[9][0], f2, 3, d[10][0] * br); this.pk2.set('pk', d[9][1], f2, 4, d[10][1] * br); this.pk3.set('pk', d[9][2], f2, 5, d[10][2] * br);
  this.cone.set('lp', d[8] * (1.25 - 0.35 * br), f2, 0.8 + 0.4 * br);
  const x = u.x || {};
  if (x.lp) { this.xo1.set('lp', x.lp, f2, 0.7071); this.xo2.set('lp', x.lp, f2, 0.7071); } else if (x.hp) { this.xo1.set('hp', x.hp, f2, 0.7071); this.xo2.set('hp', x.hp, f2, 0.7071); }
  else if (x.bp) { this.xo1.set('hp', x.bp[0], f2, 0.5); this.xo2.set('lp', x.bp[1], f2, 0.5); } else { this.xo1.pass(); this.xo2.pass(); }
  const b = u.b; this.bt = b.t; this.Kb = 0; this.Sp = 0; this.gR = 0; this.Dn = 1;
  if (b.t === 'open') { this.Dn = Math.round(b.D / 343 * f2); this.gR = 0.82; this.cab.set('pk', b.cr, f2, b.cq, 9 * m.cabRes); this.rear.set('lp', 1000, f2, 0.6); }
  else if (b.t === 'none') { this.Dn = Math.max(1, Math.round(0.13 / 343 * f2)); this.gR = 0.95; this.cab.pass(); this.rear.set('lp', 2200, f2, 0.6); }
  else if (b.t === 'closed' || b.t === 'reflex') {
   this.Kb = 1.42e5 / b.V; this.cab = b.cr ? this.cab.set('pk', b.cr, f2, b.cq, 6 * m.cabRes) : this.cab.pass();
   if (b.t === 'reflex') { this.Sp = b.Sp; const Lp = b.Sp * 343 * 343 / (b.V * Math.pow(TAU * b.fb, 2)); this.Mp = 1.2 * b.Sp * Lp; this.Rp = TAU * b.fb * this.Mp / 8; }
  } else if (b.t === 'horn') {
   this.hN = Math.min(1000, Math.round(b.L / 343 * f2)); this.Zt = 1.2 * 343 / (this.Sd / 4);
   this.hR.lp(250, f2); this.hM.hp(220, f2); this.cab.pass();
  }
  this.Dn2 = Math.min(1000, Math.round(this.Dn * 1.5));
 }
 step(V, c, A) { // V drive volts, c shared context; returns sound pressure at 1 m
  const dt = this.dt, f2 = this.f2, xm = this.xm, v = this.v, x = this.x, r = x / xm;
  V = this.xo2.run(this.xo1.run(V)) * this.g;
  let bl = this.Bl / (1 + 0.45 * (r + 0.06) * (r + 0.06));
  if (this.field) { bl *= 1 + c.fh * c.rip; V += c.fb * c.rip; }
  const Re = this.Re0 * (1 + 0.0039 * this.T), Ld = this.Le * f2;
  const i = (Ld * this.i + V - bl * v) / (Ld + Re + c.Rout); this.i = i;
  let F;
  if (this.arm) { // balanced armature: magnetic pull ∝ flux², gap closes
   const g = 1.6 * xm, q = 1 - x / g, gq = 1 / (q * q);
   F = bl * i * (1 + i * c.armI) * gq - this.Rms * v - this.K0 * (1 - 0.35 + 0.35 * gq * 0) * x;
  } else {
   const ar = r < 0 ? -r : r, ex = ar > 1.25 ? ar - 1.25 : 0;
   F = bl * i - this.Rms * v - this.K0 * (1 + 0.15 * r + 0.45 * r * r + 4 * ex * ex) * x;
  }
  if (c.rub > 0 && r > 0 && this === c.u0) { F -= c.rub * 0.7 * Math.tanh(v * 300) * (0.4 + rnd()) * Math.min(1, r * 2.5); A.rub = 1; }
  // enclosure
  let pb = 0;
  if (this.Kb) { pb = -this.Kb * (this.Sd * x + this.Sp * this.xp); F += pb * this.Sd; }
  if (this.bt === 'horn') { const bt = this.hb[(this.hi - this.hN + 1024) & 1023] * 0.985; this.pt = this.Zt * this.Sd * v + 2 * bt; F -= this.Sd * this.pt; }
  let vn = v + F / this.Mms * dt, xn = x + vn * dt;
  const xs = this.arm ? 1.5 * xm : 2.3 * xm;
  if (xn < -xs) { xn = -xs; if (vn < 0) { vn = -0.3 * vn; A.bot++; } } else if (this.arm && xn > xs) { xn = xs; if (vn > 0) { vn = -0.3 * vn; A.bot++; } }
  if (!(xn === xn) || Math.abs(xn) > 0.05) { xn = 0; vn = 0; this.i = 0; }
  const a = (vn - v) * f2; this.v = vn; this.x = xn;
  let pr = 0;
  if (this.Sp) { // bass-reflex port: air plug driven by the box pressure, with turbulence
   const vp = this.vp, ap = (this.Sp * pb - this.Rp * vp * (1 + Math.abs(vp) * 0.08)) / this.Mp;
   this.vp = vp + ap * dt; this.xp += this.vp * dt; pr = 0.19 * this.Sp * ap + this.pn.run(gauss() * vp * vp * 0.002);
  }
  let pf = this.cone.run(this.pk3.run(this.pk2.run(this.pk1.run(0.19 * this.Sd * a)))) + pr;
  if (this.bt === 'horn') {
   const hi = this.hi, fwd = this.Zt * this.Sd * vn + this.hb[(hi - this.hN + 1024) & 1023] * 0.985;
   this.hf[hi] = fwd; const fm = this.hf[(hi - this.hN + 1024) & 1023];
   const bm = -(0.18 * fm + 0.72 * this.hR.run(fm)); this.hb[hi] = bm; this.hi = (hi + 1) & 1023;
   const U = (fm - bm) / this.Zt; pf = this.cone.run(this.hM.run(0.19 * (U - this.Up) * f2)); this.Up = U;
  } else if (this.gR) {
   this.rb[this.ri] = pf; const rd = 0.55 * this.rb[(this.ri - this.Dn + 1024) & 1023] + 0.45 * this.rb[(this.ri - this.Dn2 + 1024) & 1023]; this.ri = (this.ri + 1) & 1023;
   pf = this.cab.run(pf) - this.gR * this.rear.run(rd);
  } else pf = this.cab.run(pf);
  if (c.rat > 0 && this === c.u0) { // a loose panel rattling on the reaction force
   const wR = TAU * 165, aR = wR * wR * (bl * i / c.Fref - this.yR) - wR / 4 * this.vR; this.vR += aR * dt; this.yR += this.vR * dt; let rc = 0;
   if (this.yR > 1) { if (this.vR > 0) { rc = this.vR / wR; this.vR *= -0.35; } this.yR = 1; } else if (this.yR < -1) { if (this.vR < 0) { rc = this.vR / wR; this.vR *= -0.35; } this.yR = -1; }
   pf += this.rt.run(rc * 0.9 * c.rat);
  }
  return pf;
 }
}
class Speaker {
 constructor(f2) { this.f2 = f2; this.units = [0, 1, 2].map(() => new Unit(f2)); this.n = 1; this.trim = 1; }
 cfg(sys, m) { this.n = sys.u.length; this.trim = sys.trim; for (let k = 0; k < this.n; k++) this.units[k].cfg(sys.u[k], m); this.armI = sys.u[0].d === 'arm' || sys.u[0].d === 'fsw' ? 1 / (2 * 0.9 * m.blMul) : 0; }
 step(V, c, A) { c.u0 = this.units[0]; c.armI = this.armI; let p = 0; for (let k = 0; k < this.n; k++) p += this.units[k].step(V, c, A); return p * this.trim; }
 heat(dtb) { for (let k = 0; k < this.n; k++) { const u = this.units[k]; u.T += ((u.i * u.i * u.Re0) * 28 - u.T) * Math.min(1, dtb / 4); } }
}

/* ---------------- output stages ---------------- */
class Amp {
 constructor(f2) { this.f2 = f2; this.dt = 1 / f2; this.y = 0; this._d = 0; this.psi = 0; this.ot = new BQ(); this.cc = new OP(); this.vmid = 0; this.Pm = 1; this.em = 1; this.clip = 0; }
 cfg(t, nfb) {
  this.t = t; this.nfb = nfb; const f2 = this.f2;
  // type: 0 triode SE, 1 pentode SE, 2 push-pull, 3 transistor class B, 4 IC
  this.beta = t === 0 ? 0.6 + nfb : t === 2 ? 0.3 + 3 * nfb : nfb * 3;
  this.Vmax = [3.8, 8.4, 9.5, 5.2, 7.5][t];
  this.wP = TAU * [120, 90, 45, 0, 0][t]; this.psS = [0.008, 0.012, 0.03, 1, 1][t];
  this.ot.set('lp', [9000, 14000, 18000, 30000, 30000][t], f2, 0.9);
  this.cc.hp(t === 4 ? 25 : 38, f2);
  this.dX = t === 4 ? 0.0004 : 0.04 / (5 + 120 * nfb);
 }
 Rout(Re) { return this.t === 0 ? Re * 0.55 / (1 + this.nfb) : this.t === 1 ? Re * 1.4 / (1 + 2.2 * this.nfb) : this.t === 2 ? Re * 0.6 / (1 + 2 * this.nfb) : 0.08; }
 tube(g) {
  let gg = g, dg = 1;
  if (g > 0.6) { const t = g - 0.6, q = 1 + 2.5 * t; gg = 0.6 + t / q; dg = 1 / (q * q); }
  const kw = 8 * (1 + gg); let s, sg;
  if (kw > 30) { s = kw / 8; sg = 1; } else { const ex = Math.exp(kw); s = Math.log1p(ex) / 8; sg = ex / (1 + ex); }
  const e = this.em, rs = Math.sqrt(s), q = e * (s * rs - 1.00006) / 1.5, dq = e * rs * sg * dg;
  if (q > 0) { const Pm = this.Pm, th = Math.tanh(q / Pm); this._d = (1 - th * th) * dq; return Pm * th; }
  this._d = dq; return q;
 }
 step(su, on, humV) {
  const t = this.t; let y, Va;
  if (t <= 2) {
   const Gin = 1 + this.beta * Math.max(0.2, this.em), u = 1.5 * Math.tanh(su * Gin / 1.5 + 0.12) - 0.1791, b = this.beta;
   y = this.y;
   for (let it = 0; it < 2; it++) {
    let q, dq;
    if (t === 2) { const a = this.tube(u - b * y), da = this._d, c = this.tube(-(u - b * y)), dc = this._d; q = (a - c) * 0.5; dq = (da + dc) * 0.5; }
    else { q = this.tube(u - b * y); dq = this._d; }
    y -= (y - q) / (1 + b * dq);
   }
   this.y = y; if (Math.abs(y) > 0.88 * this.Pm) this.clip++;
   Va = y * this.Vmax + humV;
   const ps = this.psi; let sat = 1 + 3 * ps * ps / (this.psS * this.psS); if (sat > 50) sat = 50;
   let Vs = Va - this.wP * ps * sat; this.psi = ps + Vs * this.dt; return this.ot.run(Vs);
  }
  const yl = su - this.dX * Math.tanh(su / this.dX), a = yl / this.Pm, a2 = a * a, a4 = a2 * a2;
  y = yl / Math.sqrt(Math.sqrt(Math.sqrt(1 + a4 * a4))); this.y = y; if (Math.abs(y) > 0.9 * this.Pm) this.clip++;
  Va = y * this.Vmax + humV * 0.3;
  if (t === 3) this.vmid += ((on ? this.Vmax : 0) * this.Pm - this.vmid) * (on ? 0.00035 : 0.0002);
  return this.cc.run(Va + (t === 3 ? this.vmid : 0));
 }
}

/* ---------------- transmitter, channel and receiver ---------------- */
class Link {
 constructor(fs) {
  this.fs = fs; this.fo = fs * 4;
  this.pre = new OP(); this.de = new OP(); this.tx1 = new BQ(); this.tx2 = new BQ();
  const fif = Math.min(80000, this.fo * 0.42);
  this.iI1 = new BQ().set('lp', fif, this.fo, 0.5412); this.iI2 = new BQ().set('lp', fif, this.fo, 1.3066);
  this.iQ1 = new BQ().set('lp', fif, this.fo, 0.5412); this.iQ2 = new BQ().set('lp', fif, this.fo, 1.3066);
  this.dc1 = new BQ().set('lp', 15000, this.fo, 0.5412); this.dc2 = new BQ().set('lp', 15000, this.fo, 1.3066);
  this.aI1 = new BQ(); this.aI2 = new BQ(); this.aQ1 = new BQ(); this.aQ2 = new BQ(); this.ahp = new OP().hp(40, fs);
  this.ph = 0; this.mPrev = 0; this.bzPrev = 0; this.pr = 1; this.pi = 0; this.impR = 0; this.impI = 0;
  this.th = 0; this.mp = new Float32Array(256); this.mpi = 0; this.agc = 1; this.envA = 1; this.vC = 0; this.qth = 0; this.qn = 0; this.qe = 0; this.qlp = new BQ().set('bp', 900, fs, 0.8);
 }
 cfg(p) {
  const fs = this.fs; this.am = p.mod === 1;
  this.dev = p.dev; this.kDev = TAU * p.dev / this.fo;
  if (p.tau > 0 && !this.am) { this.pre.zp(p.tau, 1 / (TAU * 17000), fs); this.de.lp(1 / (TAU * p.tau), fs); } else { this.pre.pass(); this.de.pass(); }
  const bw = Math.min(this.am ? p.bwA : 15000, fs * 0.45); this.tx1.set('lp', bw, fs, 0.5412); this.tx2.set('lp', bw, fs, 1.3066);
  const ib = Math.min(p.ifBw, fs * 0.45);
  for (const [f, q] of [[this.aI1, 0.5412], [this.aQ1, 0.5412], [this.aI2, 1.3066], [this.aQ2, 1.3066]]) f.set('lp', ib, fs, q);
  this.tauD = p.mod === 1 ? (p.bwA < 6000 ? 1.2e-4 : 5e-5) : 0;
 }
 run(m, e) {
  const fs = this.fs;
  if (!this.am) {
   let x = this.pre.run(m) * 0.78 / 1.5; x = x > 1 ? 1 : x < -1 ? -1 : x; x = 1.5 * x - 0.5 * x * x * x;
   const mTx = this.tx2.run(this.tx1.run(x)), bzT = e.bz;
   let d = 0, ph = this.ph, pr = this.pr, pi = this.pi;
   const fo = this.fo, BT = 250000, fAl = e.align * 60000, nd = 50000 / this.dev;
   for (let j = 1; j <= 4; j++) {
    const fr = j * 0.25, mi = this.mPrev + (mTx - this.mPrev) * fr, bz = this.bzPrev + (bzT - this.bzPrev) * fr;
    ph += this.kDev * mi; if (ph > Math.PI) ph -= TAU; else if (ph < -Math.PI) ph += TAU;
    const th = ph + bz;
    let zr = e.A * Math.cos(th) + (rnd() + rnd() - 1) * 2.449, zi = e.A * Math.sin(th) + (rnd() + rnd() - 1) * 2.449;
    if (e.imp) { zr += e.ir; zi += e.ii; }
    zr = this.iI2.run(this.iI1.run(zr)); zi = this.iQ2.run(this.iQ1.run(zi));
    const g = 1 / Math.sqrt(zr * zr + zi * zi + 0.09), lr = zr * g, li = zi * g;
    const cr = lr * pr + li * pi, ci = li * pr - lr * pi; pr = lr; pi = li;
    const xx = (Math.atan2(ci, cr) * fo / TAU - fAl) / BT;
    d = this.dc2.run(this.dc1.run(xx / Math.sqrt(1 + xx * xx) * (BT / this.dev) * Math.sqrt(cr * cr + ci * ci)));
   }
   this.ph = ph; this.pr = pr; this.pi = pi; this.mPrev = mTx; this.bzPrev = bzT;
   return this.de.run(d) * nd * 1.0;
  }
  // ---- AM: envelope modulation, complex baseband channel, diode detector with AGC
  const a = this.tx2.run(this.tx1.run(m));
  let env = 1 + e.depth * a * 1.1 + e.bz; if (env < 0) env = 0;
  this.th += TAU * e.tuneHz / fs; if (this.th > Math.PI) this.th -= TAU;
  let zr = e.A * env * Math.cos(this.th), zi = e.A * env * Math.sin(this.th);
  if (e.fade > 0) { // two-path sky wave: frequency-selective fading
   this.mp[this.mpi] = zr; this.mp[(this.mpi + 128) & 255] = zi;
   const k = (this.mpi - 9 + 128) & 127, dr = this.mp[k], di = this.mp[(k + 128) & 255]; this.mpi = (this.mpi + 1) & 127;
   const g = e.fade * e.fg, c = Math.cos(e.fp), s = Math.sin(e.fp); zr += g * (dr * c - di * s); zi += g * (dr * s + di * c);
  }
  if (e.qrm > 0) { // a neighbouring station 4.7 kHz away: heterodyne whistle and monkey chatter
   this.qth += TAU * 4700 / fs; if (this.qth > Math.PI) this.qth -= TAU;
   this.qe += ((rnd() < 0.0005 ? rnd() : this.qe) - this.qe) * 0.0005; this.qn = this.qlp.run(gauss());
   const qa = e.qrm * e.A * 0.5 * (1 + 0.8 * this.qn * (0.4 + this.qe)); zr += qa * Math.cos(this.qth); zi += qa * Math.sin(this.qth);
  }
  if (e.imp) { zr += e.ir; zi += e.ii; }
  zr += gauss() * 0.7; zi += gauss() * 0.7;
  zr = this.aI2.run(this.aI1.run(zr)); zi = this.aQ2.run(this.aQ1.run(zi));
  const E0 = Math.sqrt(zr * zr + zi * zi);
  this.envA += (E0 - this.envA) * 0.0002; this.agc += (1 / Math.max(0.0005, this.envA) - this.agc) * 0.002;
  const E = E0 * Math.min(this.agc, 400);
  // diode + RC: charges through the diode's knee, discharges through the load
  const dv = E - this.vC; if (dv > 0) this.vC += dv * dv / (dv + 0.06) * 0.6;
  this.vC -= this.vC / (this.tauD * fs + 1);
  return this.ahp.run(this.vC) / Math.max(0.15, e.depth) * 1.1;
 }
}

/* ---------------- studio microphones ---------------- */
// 0 carbon 1925, 1 crystal 1937, 2 ribbon 1935, 3 dynamic cardioid 1965, 4 tube condenser 1950, 5 electret 1978
class Mic {
 constructor(fs) {
  this.fs = fs; this.d = new Float32Array(64); this.di = 0;
  this.f1 = new BQ(); this.f2 = new BQ(); this.f3 = new BQ(); this.f4 = new BQ(); this.h = new OP(); this.l = new OP();
  this.v = 0; this.x = 0; this.n = 0; this.psi = 0; this.pk = 0; this.t = -1; this.norm = [1, 1, 1, 1, 1, 1];
  for (let t = 0; t < 6; t++) { // calibrate: 0.1 Pa at 1 kHz → about −12 dBFS
   const c = new Mic.Core(fs); c.cfg(t, 1); let s = 0; const n = Math.round(fs * 0.2);
   for (let k = 0; k < n; k++) { const y = c.run(0.1 * Math.sin(TAU * 1000 * k / fs)); if (k > n / 2) s += y * y; }
   this.norm[t] = 0.25 / Math.max(1e-6, Math.sqrt(s / (n / 2)));
  }
  this.core = new Mic.Core(fs);
 }
 cfg(t, dist) { this.core.cfg(t, dist); this.t = t; }
 run(p) { return this.core.run(p) * this.norm[this.t]; }
}
Mic.Core = class {
 constructor(fs) { this.fs = fs; this.d = new Float32Array(64); this.di = 0; this.f1 = new BQ(); this.f2 = new BQ(); this.f3 = new BQ(); this.h = new OP(); this.l = new OP(); this.v = 0; this.x = 0; this.n = 0; this.psi = 0; this.pk = 0; this.hp = 0; }
 cfg(t, dist) {
  const fs = this.fs; this.t = t; this.r = Math.max(0.03, dist);
  if (t === 0) { this.f1.set('lp', 1600, fs, 3.5); this.h.hp(260, fs); this.l.lp(3800, fs); }
  else if (t === 1) { this.f1.set('lp', 3200, fs, 2.5); this.h.hp(90, fs); this.l.lp(9000, fs); }
  else if (t === 2) { this.tau = 0.025 / 343 * fs; this.h.hp(18, fs); this.l.lp(15000, fs); this.f1.set('lp', 16000, fs, 0.6); }
  else if (t === 3) { this.tau = 2 * 0.012 / 343 * fs; this.f1.set('pk', 5200, fs, 2, 5); this.f2.set('hp', 120, fs, 0.6); this.l.lp(15000, fs); }
  else if (t === 4) { this.f1.set('lp', 9000, fs, 1.3); this.h.hp(25, fs); this.f2.set('pk', 11000, fs, 2, 2); }
  else { this.f1.set('lp', 12000, fs, 2); this.h.hp(110, fs); }
 }
 del(p, tau) { this.d[this.di] = p; const k = Math.floor(tau), fr = tau - k, a = this.d[(this.di - k + 64) & 63], b = this.d[(this.di - k - 1 + 64) & 63]; this.di = (this.di + 1) & 63; return a + (b - a) * fr; }
 run(p) {
  const t = this.t, fs = this.fs;
  if (t === 0) { // carbon granules: resistance falls as the diaphragm presses them; granule noise rides on the battery current
   const x = this.f1.run(p) * 1.2; this.n += (gauss() - this.n) * 0.02; if (rnd() < 0.00002) this.pk = (rnd() - 0.5) * 0.08; this.pk *= 0.99995;
   const R = (1 - 0.55 * Math.tanh(x)) * (1 + 0.035 * this.n + this.pk + 0.004 * gauss()), I = 1 / (R + 0.5);
   return this.l.run(this.h.run(I));
  }
  if (t === 1) { const x = this.f1.run(p); this.n += 1 / fs * 50; return this.l.run(this.h.run(x + 0.06 * x * x + 0.0006 * Math.sin(TAU * this.n) + 0.0002 * gauss())); }
  if (t === 2 || t === 3) { // pressure gradient: front minus rear, rear later and weaker (proximity effect)
   const rear = this.del(p, this.tau) * this.r / (this.r + (t === 2 ? 0.025 : 0.024));
   const F = p - (t === 2 ? rear : rear * 0.98);
   const k = t === 2 ? TAU * 22 : TAU * 160, damp = t === 2 ? 0.6 : 1.4;
   this.v += (F * fs - k * k * this.x - damp * k * this.v) / fs; this.x += this.v / fs;
   let e = this.v * 1e-3;
   if (t === 2) { this.psi += e / fs * 30 - this.psi * 0.0004; e = e - 0.25 * Math.tanh(this.psi * 6) * 0.01; return this.f1.run(this.l.run(this.h.run(e) + gauss() * 2.5e-6)); }
   return this.l.run(this.f2.run(this.f1.run(e))) + gauss() * 6e-7;
  }
  if (t === 4) { const x = this.f1.run(p) * 0.15, v = x / (1 - Math.max(-0.9, Math.min(0.9, x)) * 0.8); this.n += (gauss() - this.n) * 0.05; return this.f2.run(this.h.run(Math.tanh(v * 3) / 3)) + this.n * 1.2e-4 + gauss() * 6e-5; }
  const x = this.f1.run(p) * 0.4, y = x > 0 ? x / (1 + x / 0.3) : x / (1 - x / 0.6);
  return this.h.run(y) + gauss() * 2.5e-4;
 }
};

/* ---------------- engine ---------------- */
const DEF = {
 power: 0, src: 0, vol: 0.45, klang: 0.7, bass: 0, treble: 0,
 mod: 0, dev: 50000, tau: 50e-6, bwA: 10000, ifBw: 9000, depth: 0.8, pos: 0, lineHz: 15625, fieldHz: 50, visX: 0, motor: 0, warm: 5, deg: 1, crt: 1, clickT: 1,
 sig: 0.9, tune: 0, imp: 0, buzz: 0.25, apl: 0.4, white: 0, align: 0, fade: 0, qrm: 0,
 amp: 1, nfb: 0.35, supply: 0.6, hum: 0.3, whine: 0.35, pot: 0.3, loose: 0, elko: 0,
 sysI: 2, sysE: 15, out: 0, stereo: 0,
 fsMul: 1, qMul: 1, xmMul: 1, blMul: 1, breakup: 0.6, rub: 0, rattle: 0, cabRes: 0.5,
 room: 0.35, size: 0.5, dist: 2, bypass: 0, master: 1,
 micOn: 0, micT: 0, micSrc: 0, micDist: 0.3, micGain: 0.5, motorSet: 1
};
class TVAudioEngine {
 constructor(fs) {
  this.fs = fs; this.f2 = fs * 2; this.p = Object.assign({}, DEF); this.dirty = true; this.onMeter = null; this.vis = new Float32Array(32);
  this.link = [new Link(fs), new Link(fs)]; this.amp = [new Amp(this.f2), new Amp(this.f2)]; this.spk = [new Speaker(this.f2), new Speaker(this.f2)];
  this.mic = new Mic(fs);
  this.ch = [0, 1].map(() => ({ gv: 0, kl: new OP(), bs: new BQ(), tr: new BQ(), hp: new OP().hp(22, fs), u1: new BQ().set('lp', 19000, this.f2, 0.5412), u2: new BQ().set('lp', 19000, this.f2, 1.3066), d1: new BQ().set('lp', 19000, this.f2, 0.5412), d2: new BQ().set('lp', 19000, this.f2, 1.3066), po: 0 }));
  this.ctx = { Rout: 0, rip: 0, fh: 0, fb: 0, rub: 0, rat: 0, Fref: 1, u0: null, armI: 0 };
  this.toneP = 0; this.fld = 0; this.bzLP = new OP().lp(7000, fs); this.visP = 0;
  this.on = false; this.tOn = 0; this.tOff = 99; this.em = 0; this.rail = 0; this.avgI = 0; this.rp = 0;
  this.dgT = 99; this.ckT = 99; this.ckK = 0; this.crk = 0; this.crkLP = 0; this.crkHP = new OP().hp(1500, fs); this.ckF = new BQ().set('bp', 2600, fs, 1.4); this.dgF = new BQ().set('bp', 150, fs, 1.6); this.wP = 0;
  this.mot = 0; this.motP = 0; this.motN = new BQ().set('bp', 3000, fs, 0.7); this.motW = new BQ().set('bp', 600, fs, 0.8);
  this.potE = 0; this.potLP = 0; this.lc = 1; this.lcT = 0; this.lcG = 1; this.chanT = 0;
  this.carT = 0; this.car = 0; this.carA = 0; this.carF = 30; this.atT = 0; this.fg = 0; this.fp = 0; this.fgT = 0.5;
  this.er = new Float32Array(4096); this.ei = 0; this.erLP = new OP().lp(5000, fs);
  this.fdB = new Float32Array(4 * 8192); this.fdW = 0; this.fdL = [0, 0, 0, 0]; this.fdG = [0, 0, 0, 0]; this.fdS = [0, 0, 0, 0]; this.fdD = 0.4;
  this.mN = 0; this.mH = new Float32Array(48); this.mHi = 0; this.mHc = 0;
  this.mx = { h: this.mH }; this.A = { xpk: 0, ipk: 0, vpk: 0, n: 0, inPk: 0, outPk: 0, rub: 0, bot: 0, micPk: 0 };
  this.bpS = 0; this.gvO = 0; this.aplS = 0.4; this.whS = 0;
 }
 setParams(o) { for (const k in o) { if (k === 'vis') { const a = o.vis; for (let i = 0; i < 32 && i < a.length; i++) this.vis[i] = +a[i]; } else if (k in this.p) this.p[k] = +o[k]; } this.dirty = true; }
 event(e, v) {
  if (e === 'power') { const on = !!v; if (on === this.on) return; this.on = on; this.ckT = 0; this.ckK = 1; this.crk = this.p.crt ? 1 : 0; if (on) { this.tOn = 0; this.dgT = this.p.deg ? -0.06 : 99; } else this.tOff = 0; }
  else if (e === 'degauss') { if (this.on && this.p.deg) this.dgT = 0; }
  else if (e === 'chan') { this.ckT = 0; this.ckK = 0.55; this.chanT = 0.16 + 0.08 * rnd(); }
  else if (e === 'click') { this.ckT = 0; this.ckK = 0.4; }
  else if (e === 'pot') this.potE = Math.max(this.potE, Math.min(1.5, +v || 0));
 }
 _upd() {
  const p = this.p, fs = this.fs, m = p;
  this.st = p.stereo && p.out === 0 ? 2 : 1;
  for (const l of this.link) l.cfg(p);
  for (const c of this.ch) { c.kl.lp(1500 * Math.pow(14, p.klang), fs); c.bs.set('ls', 120, fs, 0.7, p.bass * 12); c.tr.set('hs', 5500, fs, 0.7, p.treble * 12); }
  for (const a of this.amp) a.cfg(p.amp | 0, p.nfb);
  const sys = SYS[p.out === 1 ? p.sysE | 0 : p.sysI | 0] || SYS[2];
  for (const s of this.spk) s.cfg(sys, m);
  this.mic.cfg(p.micT | 0, p.micDist);
  const sz = 0.55 + 0.9 * p.size, rt = 0.25 + 0.9 * p.size, base = [1557, 1617, 1491, 1422];
  for (let k = 0; k < 4; k++) { const L = Math.min(8000, Math.round(base[k] * sz * fs / 44100)); this.fdL[k] = L; this.fdG[k] = Math.pow(10, -3 * L / (fs * rt)); }
  this.fdD = 0.25 + 0.3 * (1 - p.size); this.erA = Math.round(0.0031 * fs * sz); this.erB = Math.round(0.0097 * fs * sz);
  this.dirty = false;
 }
 process(inL, inR, out, n, inM) {
  if (this.dirty) this._upd();
  const p = this.p, fs = this.fs, dtb = n / fs, L = out[0], R = out[1] || null, st = this.st;
  if (this.on) { this.tOn += dtb; this.tOff = 99; } else this.tOff += dtb;
  const tube = p.amp <= 2;
  const warm = Math.max(0.5, p.warm);
  if (this.on) { this.em = tube ? Math.pow(Math.min(1, Math.max(0, (this.tOn - warm * 0.25) / warm)), 1.5) : 1; } else this.em *= Math.exp(-dtb / 6);
  const railT = this.on ? 1 : Math.exp(-this.tOff / (tube ? 0.55 : 0.25));
  this.rail = railT * Math.max(0.55, 1 - ((1 - p.supply) * 0.35 + p.elko * 0.3) * this.avgI);
  for (const a of this.amp) { a.em = this.em; a.Pm = (tube ? 0.7 : 1) * Math.max(0.02, this.rail); }
  const ifOn = this.on ? Math.min(1, this.tOn / Math.min(warm, 2)) : Math.exp(-this.tOff / 0.3);
  this.aplS += (p.apl - this.aplS) * Math.min(1, dtb * 8); this.whS += (p.white - this.whS) * Math.min(1, dtb * 8);
  for (const s of this.spk) s.heat(dtb);
  const sp0 = this.spk[0], c = this.ctx;
  c.Rout = this.amp[0].Rout(sp0.units[0].Re0); c.rub = p.rub; c.rat = p.rattle; c.Fref = 1.6 * (1.08 - p.rattle); c.fh = 0.03 + p.elko * 0.08; c.fb = 0.02 + p.elko * 0.1;
  // carrier from aerial and tuning
  const am = p.mod === 1, mis = Math.exp(-Math.pow(p.tune * 2.4, 2));
  const A = p.sig <= 0.004 ? 0 : Math.pow(10, ((am ? 85 : 75) * p.sig - 15) / 20) * (am ? 1 : mis);
  const kb = p.buzz * (am ? 0.03 : 0.07) + Math.pow(Math.abs(p.tune), 1.4) * (am ? 0.08 : 0.45);
  const lvA = 1 - 0.875 * (0.15 + 0.7 * this.aplS), fA = p.pos ? (0.3 + 0.7 * this.aplS + this.whS) * 2 : (1 - this.whS) / (lvA + 0.08) + this.whS / 0.205;
  const env = { A: 0, bz: 0, imp: 0, ir: 0, ii: 0, align: p.align, depth: p.depth, tuneHz: p.tune * (p.bwA < 6000 ? 2500 : 6000), fade: p.fade, fg: 0, fp: 0, qrm: p.qrm };
  this.fgT -= dtb; if (this.fgT <= 0) { this.fgT = 0.6 + 2 * rnd(); this.fgTarget = rnd(); }
  this.fg += ((this.fgTarget || 0) - this.fg) * dtb * 0.6; this.fp += dtb * (0.4 + this.fg); env.fg = 0.4 + 0.58 * this.fg; env.fp = this.fp;
  const volT = Math.pow(p.vol, 2.6) * 2.0;
  const humA = (p.hum * 0.035 + p.elko * 0.3);
  const lineAud = p.lineHz > 0 && p.lineHz < 20000 && p.crt;
  const whA = lineAud ? p.whine * 0.022 * (p.lineHz < 12000 ? 1.4 : 1) * (this.on ? Math.min(1, Math.max(0, (this.tOn - warm * 0.5) / 1.5)) : 0) : 0;
  const kOut = 0.3 * p.master, invD = 1 / Math.max(0.3, p.dist), room = p.room, Ao = this.A;
  const motT = this.on && p.motor ? p.motorSet : 0;
  for (let k = 0; k < n; k++) {
   // ---- programme, studio microphone
   let mL, mR;
   if (p.src === 1) { this.toneP += 1000 / fs; if (this.toneP >= 1) this.toneP -= 1; mL = mR = 0.5 * Math.sin(TAU * this.toneP); }
   else { mL = inL ? inL[k] : 0; mR = inR ? inR[k] : mL; if (mL !== mL) mL = 0; if (mR !== mR) mR = 0; }
   const mono = 0.5 * (mL + mR); const am0 = Math.abs(mono); if (am0 > Ao.inPk) Ao.inPk = am0;
   if (p.micOn) {
    const pin = p.micSrc === 1 ? mono * 0.3 : (inM ? inM[k] : 0);
    const mo = this.mic.run(pin) * p.micGain * 2; const amo = Math.abs(mo); if (amo > Ao.micPk) Ao.micPk = amo;
    if (p.micSrc === 1) { mL = mR = mo; } else { mL += mo; mR += mo; }
   }
   if (st === 1) mL = 0.5 * (mL + mR);
   // ---- vision buzz (field pulses), mechanical picture signal
   this.fld += p.fieldHz / fs; if (this.fld >= 1) this.fld -= 1;
   const fl = this.fld; let lv = fl < 0.0125 ? 1 / 1.08 : fl < 0.08 ? 1 / 0.83 : fA;
   if (p.pos) lv = fl < 0.08 ? 0 : fA;
   let bzT = this.bzLP.run(kb * lv);
   if (p.visX > 0) { this.visP += 375 / fs; if (this.visP >= 1) this.visP -= 1; const q = this.visP * 32, i0 = q | 0, f = q - i0; bzT += p.visX * (this.vis[i0] + (this.vis[(i0 + 1) & 31] - this.vis[i0]) * f - 0.4) * 0.5; }
   env.bz = am ? bzT * (p.pos ? 1 : 0.3) : bzT;
   // ---- sparks and atmospherics
   env.imp = 0;
   if (p.imp > 0) {
    this.carT -= 1 / fs; if (this.carT <= 0) { this.carT = 1.5 + 4 * rnd(); this.carA = rnd() < 0.7 ? 0.3 + 0.7 * rnd() : 0; this.carF = 18 + 30 * rnd(); }
    this.car += (this.carA - this.car) * 0.00004;
    if (rnd() < this.car * this.carF / fs) { const a = p.imp * this.car * (4 + 40 * rnd()) * Math.max(1, A * 0.6), t = TAU * rnd(); this.impR = a * Math.cos(t); this.impI = a * Math.sin(t); }
   }
   if (am && p.fade > 0 && rnd() < p.fade * 25 / fs) { const u = rnd(), a = u * u * u * 60 * Math.max(1, A * 0.3), t = TAU * rnd(); this.impR += a * Math.cos(t); this.impI += a * Math.sin(t); }
   if (this.impR) { env.imp = 1; env.ir = this.impR; env.ii = this.impI; this.impR *= am ? 0.6 : 0.35; this.impI *= am ? 0.6 : 0.35; if (Math.abs(this.impR) + Math.abs(this.impI) < 0.05) this.impR = this.impI = 0; }
   env.A = A * ifOn; if (this.chanT > 0) { this.chanT -= 1 / fs; env.A = 0; }
   // ---- per channel: receiver, volume, tone, output stage, loudspeaker
   this.gvO += (Math.pow(p.vol, 2.6) * 0.9 - this.gvO) * 0.0015;
   let potC = 0;
   if (this.potE > 0.001) { this.potE *= 0.99985; const q = this.potE * p.pot; if (rnd() < q * 0.03) this.potLP += (rnd() * 2 - 1) * q * 0.35; if (rnd() < q * 0.004) potC = 1; }
   this.potLP *= 0.93;
   if (p.loose > 0) {
    this.lcT -= 1 / fs;
    if (this.lcT <= 0) { if (this.lc) { if (rnd() < p.loose * 0.3 / fs * 4000) { this.lc = 0; this.lcT = 0.03 + 0.35 * rnd(); } else this.lcT = 0.25; } else { this.lc = 1; this.lcT = 0.25; } }
    this.lcG += ((this.lc ? 1 : 0.04) - this.lcG) * 0.02; if (this.lcG > 0.1 && this.lcG < 0.95 && rnd() < 0.05) this.potLP += (rnd() * 2 - 1) * 0.2;
   } else this.lcG = 1;
   this.rp += 50 / fs; if (this.rp >= 1) this.rp -= 1;
   const rpp = this.rp, rip = (rpp < 0.12 ? rpp / 0.12 : 1 - (rpp - 0.12) / 0.88) - 0.5; c.rip = rip;
   const humV = humA * rip * (0.5 + this.avgI) * this.rail;
   let outL = 0, outR = 0;
   for (let ci = 0; ci < st; ci++) {
    const ch = this.ch[ci], amp = this.amp[ci], spk = this.spk[ci];
    let d = this.link[ci].run(ci === 0 ? mL : mR, env) * ifOn;
    ch.gv += (volT - ch.gv) * 0.0015;
    let sv = d * ch.gv * (potC ? 0.2 : 1) + this.potLP;
    sv = ch.hp.run(ch.tr.run(ch.bs.run(ch.kl.run(sv * this.lcG))));
    let po = 0;
    for (let j = 0; j < 2; j++) {
     const su = ch.u2.run(ch.u1.run(j === 0 ? 2 * sv : 0));
     const Va = amp.step(su, this.on, humV * amp.Vmax);
     if (ci === 0) { const av = Va < 0 ? -Va : Va; if (av > Ao.vpk) Ao.vpk = av; this.avgI += (av / amp.Vmax * 1.6 - this.avgI) * 0.00003; }
     const pf = spk.step(Va, c, Ao);
     po = ch.d2.run(ch.d1.run(pf));
     if (ci === 0) { const u0 = spk.units[0], ax = Math.abs(u0.x); if (ax > Ao.xpk) Ao.xpk = ax; const ai = Math.abs(u0.i); if (ai > Ao.ipk) Ao.ipk = ai; if (++this.mHc >= 66) { this.mHc = 0; this.mH[this.mHi] = u0.x / u0.xm; this.mHi = (this.mHi + 1) % 48; } }
    }
    if (ci === 0) outL = po; else outR = po;
   }
   if (st === 1) outR = outL;
   // ---- sounds of the set itself
   let sx = 0;
   if (whA > 0) { this.wP += p.lineHz / fs; if (this.wP >= 1) this.wP -= 1; sx += whA * (0.85 + 0.3 * this.aplS) * Math.sin(TAU * this.wP); }
   this.mot += (motT - this.mot) * 0.00003;
   if (this.mot > 0.002) { // disc motor: brushes, 12.5 rev/s whoosh of the disc, 50 Hz hum
    this.motP += 12.5 * this.mot / fs; if (this.motP >= 1) this.motP -= 1;
    const w = 0.6 + 0.4 * Math.sin(TAU * this.motP);
    sx += this.mot * (this.motN.run(gauss()) * 0.012 * (0.5 + 0.5 * Math.sin(TAU * this.motP * 24)) + this.motW.run(gauss()) * 0.03 * w + 0.01 * Math.sin(TAU * 100 * k / fs + this.motP));
   }
   if (this.dgT < 1.6) {
    this.dgT += 1 / fs;
    if (this.dgT > 0) { const t = this.dgT, en = Math.exp(-t / 0.3), s50 = Math.sin(TAU * 50 * t); sx += this.dgF.run(en * (0.9 * Math.sin(TAU * 100 * t) * (0.6 + 0.4 * s50) + 0.35 * s50 + 0.2 * Math.sin(TAU * 200 * t) + (t < 0.03 ? (rnd() * 2 - 1) * 2.5 * (1 - t / 0.03) : 0))) * 0.55 + en * 0.06 * Math.sin(TAU * 300 * t); }
   }
   if (this.ckT < 0.12) {
    const t = this.ckT, ck = p.clickT; this.ckT += 1 / fs;
    const big = ck === 0 ? 1.6 : ck === 2 ? 0.45 : 1;
    sx += this.ckK * big * (this.ckF.run((rnd() * 2 - 1) * Math.exp(-t / (ck === 0 ? 0.004 : 0.0025))) * 0.9 + 0.25 * Math.sin(TAU * (ck === 0 ? 80 : 105) * t) * Math.exp(-t / 0.018) + (ck === 2 ? 0 : 0.06 * Math.sin(TAU * 1900 * t) * Math.exp(-t / 0.03)));
   }
   if (this.crk > 0.002) { this.crk *= 1 - 1.1 / fs; if (rnd() < this.crk * 260 / fs) { const u = rnd(); this.crkLP += (rnd() < 0.5 ? -1 : 1) * u * u * u * 0.45 * this.crk; } this.crkLP *= 0.6; sx += this.crkHP.run(this.crkLP); }
   // ---- room
   const pm = 0.5 * (outL + outR) + sx;
   this.er[this.ei] = pm; const e1 = this.er[(this.ei - this.erA + 4096) & 4095], e2 = this.er[(this.ei - this.erB + 4096) & 4095]; this.ei = (this.ei + 1) & 4095;
   const early = this.erLP.run(0.45 * e1 + 0.3 * e2);
   let wl = 0, wr = 0;
   if (room > 0) {
    const B = this.fdB, W = this.fdW, fl4 = this.fdL, sm = this.fdS, D = this.fdD, inp = pm * room * 0.22;
    const o0 = B[((W - fl4[0]) & 8191)], o1 = B[8192 + ((W - fl4[1]) & 8191)], o2 = B[16384 + ((W - fl4[2]) & 8191)], o3 = B[24576 + ((W - fl4[3]) & 8191)];
    sm[0] += (o0 - sm[0]) * (1 - D); sm[1] += (o1 - sm[1]) * (1 - D); sm[2] += (o2 - sm[2]) * (1 - D); sm[3] += (o3 - sm[3]) * (1 - D);
    const l0 = sm[0], l1 = sm[1], l2 = sm[2], l3 = sm[3], G4 = this.fdG;
    B[W] = inp + G4[0] * 0.5 * (l0 + l1 + l2 + l3); B[8192 + W] = inp + G4[1] * 0.5 * (l0 - l1 + l2 - l3); B[16384 + W] = inp + G4[2] * 0.5 * (l0 + l1 - l2 - l3); B[24576 + W] = inp + G4[3] * 0.5 * (l0 - l1 - l2 + l3);
    this.fdW = (W + 1) & 8191; wl = o0 + 0.6 * o2; wr = o1 + 0.6 * o3;
   }
   const er2 = early * (0.4 + 0.6 * room);
   let yl = ((outL + sx + er2) * invD + wl) * kOut, yr = ((outR + sx + er2) * invD + wr) * kOut;
   this.bpS += (p.bypass - this.bpS) * 0.002;
   if (this.bpS > 0.001) { const b = this.bpS; yl += (mL * this.gvO - yl) * b; yr += ((st === 2 ? mR : mL) * this.gvO - yr) * b; }
   yl = yl > 0.85 ? 0.85 + 0.15 * Math.tanh((yl - 0.85) / 0.15) : yl < -0.85 ? -0.85 - 0.15 * Math.tanh((-yl - 0.85) / 0.15) : yl;
   yr = yr > 0.85 ? 0.85 + 0.15 * Math.tanh((yr - 0.85) / 0.15) : yr < -0.85 ? -0.85 - 0.15 * Math.tanh((-yr - 0.85) / 0.15) : yr;
   L[k] = yl; if (R) R[k] = yr;
   const ao = yl < 0 ? -yl : yl; if (ao > Ao.outPk) Ao.outPk = ao;
  }
  Ao.n += n; this.mN += n;
  if (this.mN >= fs / 30) {
   const mx = this.mx, u0 = sp0.units[0], a0 = this.amp[0];
   mx.x = u0.x / u0.xm; mx.xpk = Ao.xpk / u0.xm; mx.ipk = Ao.ipk; mx.vpk = Ao.vpk / a0.Vmax; mx.clip = a0.clip / (Ao.n * 2); a0.clip = 0;
   mx.T = u0.T; mx.rail = this.rail; mx.em = this.em; mx.inPk = Ao.inPk; mx.outPk = Ao.outPk; mx.rub = Ao.rub; mx.bot = Ao.bot; mx.on = this.on; mx.hi = this.mHi; mx.micPk = Ao.micPk; mx.mot = this.mot;
   if (this.onMeter) this.onMeter(mx);
   this.mN = 0; Ao.xpk = Ao.ipk = Ao.vpk = Ao.n = Ao.inPk = Ao.outPk = Ao.rub = Ao.bot = Ao.micPk = 0;
  }
 }
}
TVAudioEngine.DEFAULTS = DEF; TVAudioEngine.SYS = SYS; TVAudioEngine.DRV = DRV;

if (typeof registerProcessor === 'function' && typeof AudioWorkletProcessor !== 'undefined') {
 class TVProc extends AudioWorkletProcessor {
  constructor() {
   super(); this.e = new TVAudioEngine(sampleRate);
   this.e.onMeter = m => this.port.postMessage(m);
   this.port.onmessage = ev => { const d = ev.data || {}; if (d.p) this.e.setParams(d.p); if (d.ev) this.e.event(d.ev, d.v); };
  }
  process(inputs, outputs) {
   const i = inputs[0] || [], o = outputs[0]; if (!o || !o[0]) return true;
   this.e.process(i[0] || null, i[1] || null, o, o[0].length, i[2] || null);
   return true;
  }
 }
 registerProcessor('tv-audio', TVProc);
}
if (typeof module !== 'undefined' && module.exports) module.exports = TVAudioEngine;
else if (G) G.TVAudioEngine = TVAudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
