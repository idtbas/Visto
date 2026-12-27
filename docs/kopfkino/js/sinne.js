// Die Sinne: macht aus den Bewegungswerten der AirPods Haltung, Gesten, Schritte, Sprünge, Takt, Schwindel, Lage und Herzschlag.
// Achsen: x nach rechts, y nach vorn, z nach oben (Kopf). a: Beschleunigung in g ohne Schwerkraft, r: Drehrate in rad/s.
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// kleine Quaternionen [x, y, z, w]
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = (q) => [-q[0], -q[1], -q[2], q[3]], qa = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; }, qv = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1], b = z * v[0] - x * v[2], c = x * v[1] - y * v[0]; return [v[0] + 2 * (w * a + y * c - z * b), v[1] + 2 * (w * b + z * a - x * c), v[2] + 2 * (w * c + x * b - y * a)]; };
const nlerp = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * t), l = Math.hypot(...q); return q.map((v) => v / l); };
export const lageAus = (d) => qm(qm(qa(0, 0, 1, d.yaw), qa(1, 0, 0, d.pitch)), qa(0, 1, 0, d.roll));
/** Filter zweiter Ordnung, Zustand je Kanal */
class Bi { constructor(c) { this.c = c; this.x = [0, 0]; } f(v) { const [b0, b1, b2, a1, a2] = this.c, y = b0 * v + this.x[0]; this.x[0] = b1 * v - a1 * y + this.x[1]; this.x[1] = b2 * v - a2 * y; return y; } }
const biquad = (art, f, fs, Q = Math.SQRT1_2) => { const w = 2 * Math.PI * f / fs, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al, b = art === 'hoch' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : art === 'tief' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [al, 0, -al]; return [...b.map((v) => v / a0), -2 * c / a0, (1 - al) / a0]; };
export const FS = 25;

/** Herzschlag aus dem Rückstoß des Blutes: hohe Anteile gleichrichten, dann nach dem Takt suchen. Geht nur, wenn man ruhig ist.
 *  Geprüft an EarSet gegen einen Brustgurt; gezeigt wird erst ab `sicher`. */
export class Herz {
  constructor() { this.W = 20 * FS; this.ho = Array.from({ length: 6 }, () => [new Bi(biquad('hoch', 5, FS)), new Bi(biquad('hoch', .7, FS)), new Bi(biquad('tief', 3.5, FS))]); this.E = Array.from({ length: 6 }, () => new Float32Array(this.W)); this.M = new Float32Array(this.W); this.n = 0; this.lags = []; for (let l = 10; l <= 36; l += .1) this.lags.push(l); this.H = new Float32Array(this.lags.length); this.guete = 0; this.T = 0; this.ph = 0; this.da = false; this.alt = 9; this.x0 = null; this.ab = 0; }
  nimm(a, r) {
    const x = [...a, ...r], i = this.n % this.W; this.x0 ??= x.slice(); let m = 0; for (let c = 0; c < 6; c++) { const [h, b, t] = this.ho[c]; this.E[c][i] = t.f(b.f(Math.abs(h.f(x[c] - this.x0[c])))); if (c > 2) m += x[c] * x[c]; } this.M[i] = m; if (m > .1) this.ab = this.n + 12; this.n++; this.alt += 1 / FS; if (this.n % FS === 0) this.suche();
  }
  suche() {
    const { W, n, H, lags } = this; const L = Math.min(n - this.ab, W); let s = 0; for (let k = 1; k <= L; k++) s += this.M[(n - k) % W]; const ruhig = L > 0 && Math.sqrt(s / L) < .05; for (let j = 0; j < H.length; j++) H[j] *= ruhig ? .94 : .6; if (L >= W * .6 && ruhig) {
      const A = new Float32Array(112), g = [.12, .12, .12, .21, .21, .21]; for (let c = 0; c < 6; c++) { const E = this.E[c], b = new Float32Array(L); for (let k = 0; k < L; k++) b[k] = E[(n - L + k) % W] * Math.sin(Math.PI * (k + .5) / L); let z = 0; for (const v of b) z += v * v; if (z < 1e-14) continue; for (let l = 0; l < 112; l++) { let q = 0; for (let k = l; k < L; k++) q += b[k] * b[k - l]; A[l] += g[c] * q / z / Math.max(.2, 1 - l / L); } }
      const f = (l) => { const i = Math.floor(l), t = l - i; return A[i] + (A[i + 1] - A[i]) * t; }; lags.forEach((l, j) => { H[j] += .06 * (f(l) + .6 * f(2 * l) + .4 * f(3 * l) - .5 * f(1.5 * l) - .5 * f(.5 * l)); }); }
    let b = 0; for (let j = 1; j < H.length; j++) if (H[j] > H[b]) b = j; this.guete = H[b]; const an = this.da ? .42 : .6; this.da = ruhig && this.guete > an; if (this.da) { const T = lags[b] / FS; this.T = this.T && Math.abs(T - this.T) < .12 ? this.T + (T - this.T) * .3 : T; this.phase(); } this.bpm = 60 * FS / lags[b];
  }
  /** Zeitpunkt der Schläge: Kamm über die letzten zehn Sekunden */
  phase() { const P = this.T * FS, L = Math.min(this.n - this.ab, 250); let best = -1e9, w = 0; for (let o = 0; o < P; o += .5) { let s = 0; for (let k = 0; o + k * P < L - 2; k++) { const i = this.n - 1 - Math.round(o + k * P); for (let c = 0; c < 6; c++) s += this.E[c][((i % this.W) + this.W) % this.W] * (c < 3 ? 1 : .4) * Math.exp(-k * .12); } if (s > best) { best = s; w = o; } } this.alt = w / FS; }
  /** 0..1 innerhalb eines Schlags; -1 = nichts Sicheres */
  schlag(vor) { return this.da ? ((this.alt + vor) / this.T) % 1 : -1; }
}

export class Sinne {
  constructor(on = {}) { this.on = on; this.herz = new Herz(); this.neu(); this.mitte = null; this.mitteQ = [0, 0, 0, 1]; this.sammeln = []; }
  neu() {
    this.t = 0; this.netz = Infinity; this.q = [0, 0, 0, 1]; this.zeig = [0, 0, 0, 1]; this.r = [0, 0, 0]; this.a = [0, 0, 0]; this.aw = [0, 0, 0]; this.z = 0; this.sw = { x: neuSchwung(), z: neuSchwung() }; this.schr = { l: 0, liste: [], hoch: 0, tief: 0, an: false, T: .55, n: 0, kraft: 0, lp: 0, hp: 0 }; this.flug = { n: 0, da: false, t: 0 }; this.takt = { an: false, l: [], T: .5, ph: 0, hub: 0, t: 0 }; this.dreh = 0; this.schwindel = 0; this.lage = 'auf'; this.lageT = 0; this.kippT = 0; this.kippFrei = true; this.still = 0; this.unten = 0; this.seit = 9; this.pop = 0; this.zuletzt = {}; this.rl = [0, 0, 0]; this.al = [0, 0, 0]; this.pos = 0; this.gestT = -9; this.uh = [0, 0, 1]; this.ra = null;
  }
  /** aktuelle Haltung gilt als geradeaus */
  zentriere() { this.sammeln = []; this.mitte = null; }
  melde(n, d) { this.on[n]?.(d); }
  /** ein Messwert, siehe funk.js */
  nimm(d) {
    let dt = (d.t - this.t) / 1000; const erst = !(dt > 0 && dt < .5); if (erst) { dt = .04; if (this.t) { const m = this.mitte, Q = this.mitteQ; this.neu(); this.mitte = m; this.mitteQ = Q; } this.ra = null; } this.t = d.t; this.z += dt; const vz = performance.now() - d.t; this.netz = Math.min(this.netz + dt * .5, vz); this.seit = cl((vz - this.netz) / 1000, 0, .1); // verspätet angekommen? Dann weiter vorausrechnen
    this.q = lageAus(d); this.r = d.r; this.a = d.a; this.side = d.side; this.hz = (this.hz || 25) + (1 / dt - (this.hz || 25)) * .03;
    if (this.mitte === null) { this.sammeln.push(d); if (this.sammeln.length >= 10) this.setzeMitte(); }
    const rw = qv(this.q, d.r), aw = (this.aw = qv(this.q, d.a)), u = (this.uh = qv(qi(this.kopf()), [0, 0, 1])), w = Math.hypot(...d.r), al = Math.hypot(...d.a); this.rw = rw;
    if (w < .12 && al < .035) this.still += dt; else this.still = Math.max(0, this.still - dt * 6); this.raster(d);
    this.lagePruefen(u, dt); this.springen(aw, dt); this.gehen(aw, d, dt); this.gesten(d, dt); this.wippen(d, dt); this.wirbeln(rw, dt); this.tippen(d, aw, dt);
    // langer Blick nach unten
    const p = Math.asin(cl(u[1], -1, 1)); this.unten = this.lage === 'auf' && u[1] < -.36 ? this.unten + dt : Math.max(0, this.unten - dt * 3); this.nick = -p;
    // Drehung um die Hochachse driftet mit der Zeit: langsam zur Mitte ziehen
    if (this.mitte !== null) { const y = this.blickY(); if (Math.abs(y) < .2 && w < .25) this.mitte -= -y * dt * .03; }
  }
  setzeMitte() { const S = this.sammeln, l = S[S.length - 1], m = { yaw: l.yaw, pitch: 0, roll: 0 }; for (const c of ['pitch', 'roll']) m[c] = S.reduce((s, d) => s + d[c], 0) / S.length; const auf = Math.cos(m.pitch) * Math.cos(m.roll) > .72; this.mitte = m.yaw; this.mitteQ = auf ? qi(qm(qa(1, 0, 0, m.pitch), qa(0, 1, 0, m.roll))) : [0, 0, 0, 1]; this.sammeln = []; this.melde('mitte', auf); }
  /** Kopfhaltung zur eingestellten Mitte */
  kopf(q = this.q) { return qm(qm(qa(0, 0, 1, -(this.mitte || 0)), q), this.mitteQ); }
  blickY() { const f = qv(this.kopf(), [0, 1, 0]); return Math.atan2(-f[0], f[1]); }
  /** gleichmäßige 25 Werte je Sekunde für den Herzschlag */
  raster(d) { const R = 1000 / FS; if (!this.ra) { this.ra = { t: d.t, l: d }; this.herz = new Herz(); return; } const S = this.ra; let n = 0; while (S.t + R <= d.t && n++ < 12) { S.t += R; const f = cl((S.t - S.l.t) / (d.t - S.l.t)), g = (k) => d[k].map((v, i) => S.l[k][i] + (v - S.l[k][i]) * f); this.herz.nimm(g('a'), g('r')); } S.l = d; }

  lagePruefen(u, dt) { const w = u[2], n = w > (this.lage === 'auf' ? .5 : .78) ? 'auf' : w < -.55 ? 'kopfueber' : u[1] > .66 ? 'ruecken' : u[1] < -.66 ? 'bauch' : u[0] > .6 ? 'links' : u[0] < -.6 ? 'rechts' : this.lage; if (n === this.lage) this.lageT = 0; else { this.lageT += dt; if (this.lageT > (n === 'auf' ? .5 : 1.3)) { this.lage = n; this.lageT = 0; this.melde('lage', n); } } }

  /** Schwerelos heißt: Der Sensor fällt mit 1 g */
  springen(aw, dt) { const F = this.flug; F.t += dt; if (aw[2] < -.72) { F.n += dt; if (!F.da && F.n > (this.schr.an || this.schr.kraft > .2 ? .3 : .11)) { F.da = true; F.t = 0; this.melde('sprung'); } } else { if (F.da && (aw[2] > .25 || F.t > 1.2)) { F.da = false; this.melde('landung', cl(aw[2] / 2.2, .3, 1)); this.zuletzt.landung = this.z; } F.n = Math.max(0, F.n - dt * 2); } }

  gehen(aw, d, dt) {
    const S = this.schr; S.lp += (aw[2] - S.lp) * (1 - Math.exp(-dt * 24)); S.hp += (S.lp - S.hp) * (1 - Math.exp(-dt * 3.2)); const v = S.lp - S.hp; S.kraft += (Math.abs(v) - S.kraft) * (1 - Math.exp(-dt * 1.4)); S.l += dt; S.tief = Math.min(S.tief + dt * S.kraft * 2, v);
    const sch = Math.max(.035, S.kraft * .75), dreht = Math.hypot(d.r[0], d.r[1]) * .034; // Nicken und Neigen heben das Ohr auch ein wenig
    if (v > sch && v < S.vor && !S.oben && S.l > .24) { S.oben = true; if (S.vor - S.tief > .075 + dreht) { const T = S.l; S.l = 0; S.liste.push(T); if (S.liste.length > 6) S.liste.shift(); const L = S.liste.slice(-4), m = L.reduce((a, b) => a + b, 0) / L.length, gut = L.length > 3 && L.every((x) => x > .24 && x < .95 && Math.abs(x - m) < m * .28); if (gut && !this.takt.an) { if (!S.an) this.melde('gehen', true); S.an = true; S.schlecht = 0; } else if (S.an && ++S.schlecht > 3) S.an = false; if (T < .95) S.T += (cl(T, .24, .95) - S.T) * .3; if (S.an) { S.n++; S.staerke = cl((S.vor - S.tief) / 1.2, .12, 1); this.melde('schritt', { n: S.n, k: S.staerke }); } S.tief = 0; } }
    if (v < sch * .3) S.oben = false; S.vor = v; if (S.l > 1.15) { if (S.an) this.melde('gehen', false); S.an = false; if (S.l > 1.6) S.liste.length = 0; }
    S.lauf = S.an ? ss(.16, .42, S.kraft) : 0;
  }

  /** Nicken und Schütteln: mehrere Schwünge hin und her um dieselbe Achse */
  gesten(d, dt) {
    const f = (S, w, grad) => { S.t += dt; if (Math.abs(w) > .22 && Math.sign(w) !== S.v) { const ok = Math.abs(S.w) > grad && S.t < .85 && S.t > .07; if (ok) S.l.push([this.z, S.w]); else S.l.length = 0; S.v = Math.sign(w); S.w = 0; S.t = 0; } S.w += w * dt; if (S.t > .85) S.l.length = 0; while (S.l.length && this.z - S.l[0][0] > 2.4) S.l.shift(); return S.l.length + (Math.abs(S.w) > grad ? 1 : 0); }, X = this.sw.x, Z = this.sw.z, nx = f(X, d.r[0], .062), nz = f(Z, this.rw[2], .10); X.e += (Math.abs(d.r[0]) - X.e) * dt * 3; Z.e += (Math.abs(this.rw[2]) - Z.e) * dt * 3; this.rollE = (this.rollE || 0) + (Math.abs(d.r[1]) - (this.rollE || 0)) * dt * 3;
    const frei = this.z - this.gestT > 1.7 && this.lage === 'auf' && !this.schr.an && this.schr.kraft < .055 && !this.takt.an && !this.flug.da; if (frei && nx >= 3 && X.e > Z.e * 1.5 && X.e > this.rollE * 1.3) { this.gestT = this.z; X.l.length = 0; this.melde('ja'); } else if (frei && nz >= 3 && Z.e > X.e * 1.4 && Z.e > this.rollE * 1.2) { this.gestT = this.z; Z.l.length = 0; this.melde('nein'); }
    // schief gelegter Kopf, kurz gehalten
    const k = Math.asin(cl(-this.uh[0], -1, 1)); this.schief = k; if (Math.abs(k) > .30 && Math.abs(k) < .85 && Math.hypot(...d.r) < .5 && this.lage === 'auf') { this.kippT += dt; if (this.kippFrei && this.kippT > .45 && this.z - this.gestT > 1.2 && !this.schr.an && !this.takt.an) { this.kippFrei = false; this.gestT = this.z; this.melde('hm', Math.sign(k)); } } else this.kippT = 0; if (Math.abs(k) < .14) this.kippFrei = true;
  }

  /** gleichmäßiges Wippen: ab gut drei Sekunden gilt es als Tanzen */
  wippen(d, dt) {
    const K = this.takt; K.lp = (K.lp || 0) + (d.r[0] - (K.lp || 0)) * (1 - Math.exp(-dt * 26)); K.t += dt; K.e = (K.e || 0) + (Math.abs(d.r[0]) - (K.e || 0)) * dt * 2; const ne = (this.sw.z.e || 0) * 1.1; K.weit = Math.max(K.weit || 0, Math.abs(K.lp));
    if (K.v > .12 && K.lp <= 0) K.v = 0; if (K.lp < -.12 && !(K.v < 0)) K.v = -1; // Kopf geht nach unten
    if (K.v === -1 && K.lp > .06) { K.v = 1; const T = K.t; K.t = 0; if (K.weit > .3 && T > .26 && T < 1.15) { K.l.push(T); if (K.l.length > 6) K.l.shift(); } else K.l.length = 0; K.weit = 0; const L = K.l, m = L.reduce((a, b) => a + b, 0) / (L.length || 1), gut = L.length >= 5 && L.every((x) => Math.abs(x - m) < m * .2) && K.e > ne && !this.schr.an; if (gut) { if (!K.an) this.melde('tanz', true); K.an = true; K.T = m; } else if (K.an && L.length < 3) { K.an = false; this.melde('tanz', false); } if (K.an) this.melde('schlag', cl(K.weit)); K.ph = 0; }
    K.ph += dt / K.T; if (K.an && K.t > 1.5) { K.an = false; K.l.length = 0; this.melde('tanz', false); }
  }

  wirbeln(rw, dt) { this.dreh = this.dreh * Math.exp(-dt / 3.2) + rw[2] * dt; const s = Math.abs(this.dreh); if (s > 5.2 && this.schwindel < .3) this.melde('schwindel'); this.schwindel = s > 5.2 ? Math.min(1, this.schwindel + dt * 2) : Math.max(0, this.schwindel - dt / 5.5); if (s > 2) this.richtung = Math.sign(this.dreh); }

  /** kurzer harter Stoß ohne passende Kopfbewegung: Tippen an den AirPod, Zähneklacken */
  tippen(d, aw, dt) { const h = Math.hypot(...d.a.map((v, i) => v - this.al[i])), g = Math.hypot(...d.r.map((v, i) => v - this.rl[i])); this.al = d.a; this.rl = d.r; this.unruhe = (this.unruhe || 0) + (h - (this.unruhe || 0)) * dt * 1.6; if (h > .3 && h > this.unruhe * 5 && g < h * 5 && this.z - this.pop > .5 && this.z > 2 && !this.schr.an && !this.flug.da && this.z - (this.zuletzt.landung || -9) > 1 && !this.takt.an) { this.pop = this.z; this.melde('tock', cl(h)); } }

  /** einmal je Bild: weiche Haltung, ein wenig vorausgerechnet, damit nichts nachhinkt */
  bild(dt) { this.seit += dt; const v = Math.min(this.seit + .03, .11), w = Math.hypot(...this.r), q = w > 1e-4 ? qm(this.q, qa(this.r[0] / w, this.r[1] / w, this.r[2] / w, w * v)) : this.q; if (this.mitte !== null) this.zeig = nlerp(this.zeig, this.kopf(q), 1 - Math.exp(-dt * 32)); return this.zeig; }
}
const neuSchwung = () => ({ v: 0, w: 0, t: 0, l: [], e: 0 });
export { qm, qi, qv, qa };
