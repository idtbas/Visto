// Klang: alles wird hier live erzeugt, keine Dateien. Die Instrumente stehen fest im Raum (HRTF), gedreht wird nur der Hörer: dein Kopf.
// Schritte und Kopfnicken geben den Takt vor, der offene Mund singt, Blick nach unten dämpft, Hinlegen macht Ruhe.
import { qv } from './sinne.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, hz = (n) => 440 * 2 ** ((n - 69) / 12);
// Akkorde als MIDI-Noten: Bass, dann vier Flächentöne. Ein „Ja“ schaltet heller, ein „Nein“ dunkler
const FOLGEN = [[[33, 57, 60, 64, 67], [29, 57, 60, 65, 69], [36, 55, 60, 64, 71], [31, 55, 59, 62, 69]], [[29, 57, 60, 64, 69], [31, 59, 62, 67, 69], [36, 55, 60, 64, 67], [33, 57, 60, 64, 71]], [[33, 57, 60, 64, 65], [34, 58, 62, 65, 69], [31, 58, 62, 67, 69], [28, 56, 59, 64, 65]]];
const VOKAL = { MTH_A: [800, 1150, 2900], MTH_E: [420, 1750, 2600], MTH_I: [300, 2150, 2950], MTH_O: [450, 800, 2830], MTH_U: [325, 700, 2700] };

export class Klang {
  constructor(on = {}, R) { this.on = on; this.R = R; this.singt = false; this.akkord = null; this.fk = []; this.an = false; this.folge = 0; this.e = 1; this.T = .72; this.i = 0; this.az = -.7; this.el = .15; this.schau = 0; this.fern = 9; this.funkel = 0; this.offen = 0; this.lastC = -1; }
  /** Braucht einen Fingertipp. R: der Klangraum */
  async start() { await this.vor(); this.an = true; this.tn = this.ac.currentTime + .1; this.tb = this.tn; this.i = 0; this.weiche(true); this.aus.gain.setTargetAtTime(.8, this.ac.currentTime, .25); }
  /** Graph aufbauen, ohne dass Musik läuft: für die Welten */
  async vor() { const l = this.R.start(); this.ac = this.R.ac; await l; if (!this.mix) this.bau(); this.R.lade('gemein').catch(() => {}); }
  stop() { this.an = false; if (this.mix) this.aus.gain.setTargetAtTime(0, this.ac.currentTime, .12); }
  /** Musik läuft durch Filter und Kompressor, die Welten gehen direkt ans Ohr */
  weiche(musik) { const t = this.ac.currentTime; this.kA.gain.setTargetAtTime(musik ? 1 : 0, t, .05); this.kB.gain.setTargetAtTime(musik ? 0 : 1, t, .05); this.R.raum(musik ? 'musik' : 'zimmer'); this.R.offen(!musik); if (!musik) { this.lastC = -1; [...this.flG, ...this.meer].forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .05); }); } }
  weck() { if ((this.an || this.spielt) && this.ac && this.ac.state !== 'running') this.ac.resume?.().catch(() => {}); }

  bau() {
    const a = this.ac, G = (v, ...z) => { const g = a.createGain(); g.gain.value = v; z.forEach((x) => g.connect(x)); return g; }, F = (t, f, q, z) => { const b = a.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(z); return b; }, K = (thr, r, at, re, z) => { const c = a.createDynamicsCompressor(); c.threshold.value = thr; c.ratio.value = r; c.attack.value = at; c.release.value = re; c.connect(z); return c; }; this.G = G; this.F = F;
    const ws = a.createWaveShaper(), wk = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i - 512) / 512 * 1.6; wk[i] = Math.abs(x) < .6 ? x : Math.sign(x) * (.6 + .35 * Math.tanh((Math.abs(x) - .6) / .35)); } ws.curve = wk; ws.connect(a.destination); this.aus = G(0, G(1 / 1.6, ws)); const lim = K(-4, 18, .002, .09, this.aus), kom = K(-17, 3, .012, .22, lim); this.tp = F('lowpass', 9000, .5, kom); this.hp = F('highpass', 20, .5, this.tp); this.mix = G(1, this.hp);
    this.rausch = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); { const d = this.rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    this.kA = G(0, this.mix); this.kB = G(1); this.kB.connect(this.R.bett, 0, 1); this.R.k.connect(this.kA, 0); this.R.k.connect(this.kB, 0); let n = 0;
    const P = (az, el, dry = 1, hall = .3, r = 1.2, mit = 0) => { const g = G(dry), i = n++; g.connect(this.R.k, 0, i); g.i = i; this.R.quelle(i, { ein: i, hall, mit }); this.R.ort(i, az * 57.3, el * 57.3, r); return g; };
    this.pPerle = P(this.az, this.el, 1.35, .4); this.pHut = P(1.05, .5, 1.1, .1); this.pKlatsch = P(-1.35, .1, 1.1, .35, 1.5); this.pMund = P(0, -.45, .13, .3, .22, .95); this.pL = P(-2.2, .2, 1, .5, 1.6); this.pR = P(2.2, .2, 1, .5, 1.6); this.glasP = [-1.2, 0, 1.2, 2.8].map((z, i) => P(z, .3 + .2 * i, 1.1, .5));
    // Fläche: vier Stimmen, je zwei leicht verstimmte Sägezähne, weich gefiltert, hinten links und rechts
    this.fl = F('lowpass', 620, .8, G(1, this.pL)); this.fr = F('lowpass', 620, .8, G(1, this.pR)); this.flG = [G(0, this.fl), G(0, this.fr)]; this.pad = [0, 1, 2, 3].map((i) => [-6, 7].map((d, s) => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(FOLGEN[0][0][i + 1]); o.detune.value = d + i; o.connect(this.flG[(i + s) & 1]); o.start(); return o; }));
    // Stimme: zwei Sägezähne durch drei Mundresonanzen, offen wie dein Mund
    this.sG = G(0, this.pMund); this.form = [0, 1, 2].map((i) => F('bandpass', VOKAL.MTH_A[i], [7, 9, 11][i], G([1.5, .9, .4][i], this.sG))); this.sing = [-5, 5].map((d) => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 220; o.detune.value = d; this.form.forEach((f) => o.connect(f)); o.start(); return o; }); const vib = a.createOscillator(); vib.frequency.value = 5.1; const vg = G(9); vib.connect(vg); this.sing.forEach((o) => vg.connect(o.detune)); vib.start(); this.vib = vg;
    // Chor: antwortet auf deinen offenen Mund, steht vorn links, vorn rechts und hinten
    this.chor = [this.glasP[0], this.glasP[2], this.glasP[3]].map((z, k) => { const g = G(0, z), fo = [0, 1, 2].map((i) => F('bandpass', VOKAL.MTH_A[i] * (1 + .04 * (k - 1)), [6, 8, 9][i], G([1.5, .8, .3][i], g))), o = [-9, 0, 8].map((d) => { const x = a.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 220; x.detune.value = d + k * 3; fo.forEach((f) => x.connect(f)); vg.connect(x.detune); x.start(); return x; }); return { g, o }; });
    // Wellenrauschen zum Liegen
    this.meer = [this.pL, this.pR].map((p, i) => { const g = G(0, p), f = F('lowpass', 420, .3, g), s = a.createBufferSource(); s.buffer = this.rausch; s.loop = true; s.playbackRate.value = .8 + i * .11; s.connect(f); s.start(); return g; });
  }
  ort(p, az, el, r = 1.2) { this.R.ort(p.i, az * 57.3, el * 57.3, r); }

  // ---------- Instrumente
  huell(z, t, v, an, ab) { const g = this.ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + an); g.gain.exponentialRampToValueAtTime(1e-4, t + an + ab); g.connect(z); return g; }
  ton(typ, f, t, g, d, bis) { const o = this.ac.createOscillator(); o.type = typ; o.frequency.setValueAtTime(f, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis[0], t + bis[1]); o.connect(g); o.start(t); o.stop(t + d); return o; }
  glocke(n, t, v, z = this.pPerle, d = 1.5) { const f = hz(n) * (1 + (this.kipp || 0) * .05), g = this.huell(z, t, v, .003, d), mg = this.ac.createGain(); mg.gain.setValueAtTime(f * 2.2 * (.5 + v), t); mg.gain.exponentialRampToValueAtTime(1, t + d * .35); const c = this.ton('sine', f, t, g, d + .1); mg.connect(c.frequency); this.ton('sine', f * 3.007, t, mg, d + .1); }
  kick(t, v) { const g = this.huell(this.mix, t, v * .85, .002, .3); this.ton('sine', 150, t, g, .35, [46, .11]); const k = this.huell(this.mix, t, v * .16, .001, .02); this.ton('square', 900, t, k, .03, [200, .02]); }
  zisch(t, v, typ, f, q, d, z) { const s = this.ac.createBufferSource(); s.buffer = this.rausch; const g = this.huell(z, t, v, .001, d), b = this.F(typ, f, q, g); s.connect(b); s.start(t, Math.random() * 1.5); s.stop(t + d + .05); }
  bass(n, t, v, d) { const g = this.huell(this.mix, t, v * .34, .008, d), f = this.F('lowpass', 420 + 500 * v, 2, g); this.ton('sawtooth', hz(n), t, f, d + .05); this.ton('sine', hz(n), t, g, d + .05); }

  sechzehntel(t) {
    const i = this.i++, s = i % 16, e = this.e, c = Math.floor(i / 32) % 4, A = FOLGEN[this.folge][c], z = Math.sin(i * 12.9898 + c) * 43758.5453, r = z - Math.floor(z); if (s % 4 === 0) this.tb = t;
    if (c !== this.lastC || this.neuF) { this.lastC = c; this.neuF = false; this.pad.forEach((p, k) => p.forEach((o) => o.frequency.setTargetAtTime(hz(A[k + 1]), t, .09))); } this.A = A;
    const takt = ss(1.35, 1.9, e), voll = ss(2.3, 2.8, e); if (takt > .02) { if (s % 4 === 0) this.kick(t, takt * (s ? .85 : 1)); if (s % 4 === 2 || (voll > .3 && s % 2 === 0)) this.zisch(t, .2 * takt * (s % 4 === 2 ? 1 : .5), 'highpass', 7800, .7, s % 4 === 2 && voll > .3 ? .12 : .04, this.pHut); if (s % 8 === 4) this.zisch(t, .5 * takt, 'bandpass', 1500, .9, .16, this.pKlatsch); if ([0, 3, 6, 10, 14].includes(s)) this.bass(A[0] + (s === 14 ? 12 : 0), t, takt, .22); } else if (e > .6 && s === 0) this.bass(A[0], t, .55, 1.6);
    const wann = e < .5 ? s === 0 && i % 32 === 0 : e < 1.5 ? [0, 3, 6, 8, 11, 14].includes(s) && r < .72 : s % 2 === 0 || (voll > .3 && r < .4); if (wann) { const k = [1, 2, 3, 4, 2, 4, 3, 1][(i * 5 + Math.floor(r * 3)) % 8], n = A[k] + (r > .55 || this.funkel > .1 ? 24 : 12); this.glocke(n, t, e < .5 ? .1 : .2 + .1 * r, undefined, e < .5 ? 3 : 1.4); this.on.ton?.(Math.max(0, t - this.ac.currentTime)); if (this.funkel > .1 && r > .3) this.glocke(n + 12, t + this.T / 8, .09); }
  }

  // ---------- Ereignisse
  /** Schritt oder Nicken: der nächste Schlag rückt dorthin, wo man ihn hören will */
  takt(T) { if (!this.an) return; while (T < .36) T *= 2; while (T > .82) T /= 2; const t = this.ac.currentTime - .07, lat = Math.min(.25, this.ac.outputLatency || .03), e = (((t - lat - this.tb) % this.T) + this.T * 1.5) % this.T - this.T / 2; if (this.fern > 1.6) { this.T = T; const n = Math.ceil((this.ac.currentTime + .04 - (t - lat)) / (T / 4)); this.tn = t - lat + n * T / 4; this.i = Math.floor(this.i / 16) * 16 + n % 16; this.tb = t - lat; } else { this.tn += cl(e * .4, -this.T / 9, this.T / 9); this.tb += cl(e * .4, -this.T / 9, this.T / 9); this.T += (T - this.T) * .3; } this.fern = 0; }
  sprung() { if (!this.an) return; const t = this.ac.currentTime; this.luft = 1; const g = this.huell(this.mix, t, .12, .25, .5); this.ton('sine', 300, t, g, .8, [1500, .7]); }
  landung(k) { this.luft = 0; if (!this.an) return; const t = this.ac.currentTime, g = this.huell(this.mix, t, .95 * k, .003, 1.1); this.ton('sine', 95, t, g, 1.2, [30, .5]); this.zisch(t, .5 * k, 'lowpass', 900, .5, .35, this.mix); this.i = 0; this.tn = t + .01; }
  /** Porzellan */
  splitter(k = 1) { if (!this.mix) return; const t = this.ac.currentTime, R = this.R; if (this.an || this.spielt) { [[-50, 10], [70, -20]].forEach(([az, el], i) => { if (k < .5 && i) return; const q = 10 + i; R.quelle(q, { hall: .5 }); R.weg(q, [[0, az * .3, el, .3], [.6, az, el - 20, 1.6]]); const b = 'bruch' + (k < .5 ? 1 : i * 2); R.spiel(q, b, { g: (.3 + .5 * k) / (R.fak[b] || 1), tempo: .92 + Math.random() * .25, t: t + i * .05 }); }); for (let i = 0; i < 5 + 12 * k; i++) { const u = t + Math.random() ** 2 * .7, f = 1700 + Math.random() * 5200, z = this.glasP[i % 3], g = this.huell(z, u, .07 * k * (.4 + Math.random()), .001, .08 + Math.random() * .4); this.ton('sine', f, u, g, .6); this.ton('sine', f * 1.51, u, g, .6); } } }
  heil() { if (!this.an && !this.spielt) return; const t = this.ac.currentTime; [0, 7, 12, 16, 19, 24].forEach((n, i) => this.glocke(69 + n, t + i * .035, .13, this.glasP[i % 4], 1.8)); }
  ja() { if (!this.an) return; const t = this.ac.currentTime; this.folge = 1; this.neuF = true; [72, 76, 79, 84].forEach((n, i) => this.glocke(n, t + i * .06, .16, this.pMund)); this.wann = this.ac.currentTime + 16; }
  nein() { if (!this.an) return; const t = this.ac.currentTime; this.folge = 2; this.neuF = true; [65, 64, 58].forEach((n, i) => this.glocke(n - 12, t + i * .12, .2, this.pMund)); this.duck = 1; this.wann = this.ac.currentTime + 16; }
  hm(r) { if (!this.an) return; const t = this.ac.currentTime, g = this.huell(this.pMund, t, .16, .04, .5); this.ton('triangle', 300, t, g, .6, [520, .4]); }
  tock() { if (!this.an) return; const t = this.ac.currentTime; this.zisch(t, .5, 'bandpass', 2400, 6, .05, this.glasP[1]); this.splitter(.12); }
  fang() { if (!this.an) return; const t = this.ac.currentTime, A = this.A || FOLGEN[0][0]; [1, 2, 3, 4, 1, 2, 3, 4].forEach((k, i) => this.glocke(A[k] + 12 + (i > 3 ? 12 : 0), t + i * .05, .17)); this.funkel = 1; }

  /** Einmal je Bild. q Kopfhaltung zum Raum, M Mundform */
  bild(dt, S, M, da) {
    this.funkel = Math.max(0, this.funkel - dt / 18); if (!this.mix || (!this.an && !this.singt && !this.sang)) return; const a = this.ac, t = a.currentTime, q = S.zeig, st = (p, v, k = .08) => p.setTargetAtTime(v, t, k); this.fern += dt; if (!this.an) { this.sang = this.singt; [...this.flG, ...this.meer.map((g) => g)].forEach((g) => st(g.gain, 0, .1)); if (this.akkord) this.A = this.akkord.length > 4 ? this.akkord : [this.akkord[0] - 12, ...this.akkord]; this.gesang(M, S, st, this.singt ? 1 : 0); return; } this.sang = false;
    const lieg = S.lage !== 'auf', ziel = !da ? .3 : lieg ? 0 : S.schr.lauf > .5 ? 3 : S.schr.an || S.takt.an ? 2.1 : S.still > 7 ? .3 : 1; this.e += (ziel - this.e) * (1 - Math.exp(-dt * (ziel > this.e ? 2.2 : 1.1))); if (this.fern > 5) this.T += ((lieg ? 1 : .72) - this.T) * dt * .5; if (this.wann && t > this.wann) { this.folge = 0; this.neuF = true; this.wann = 0; }
    // Blick nach unten dämpft, nach oben öffnet; in der Luft fehlt der Bass
    this.duck = Math.max(0, (this.duck || 0) - dt * 1.4); const p = S.nick || 0, hell = lieg ? 1100 : 900 * 2 ** (cl(ss(.62, -.12, p) * 3.9 - this.duck * 2.5, 0, 3.9)) + Math.max(0, -p) * 9000; st(this.tp.frequency, da ? cl(hell, 300, 18000) : 420, .07); st(this.hp.frequency, this.luft && S.flug.da ? 520 : 20, .05); this.kipp = Math.abs(S.schief || 0) > .14 && !lieg ? cl(S.schief, -.6, .6) : 0; const eier = (S.schwindel || 0) * Math.sin(t * 5) * 130 + this.kipp * 260; this.pad.forEach((v, i) => v.forEach((o, s) => st(o.detune, [-6, 7][s] + i + eier, .06)));
    this.flG.forEach((g) => st(g.gain, .03 + .028 * ss(3, .2, this.e), .4)); [this.fl, this.fr].forEach((f) => st(f.frequency, 480 + 500 * this.e, .5)); this.meer.forEach((g, i) => st(g.gain, lieg ? .16 + .14 * Math.sin(t * .62 + i * .8) : 0, .7));
    this.gesang(M, S, st, 1); const blick = qv(q, [0, 1, 0]); [this.pPerle, this.pHut, this.pKlatsch, this.pL, this.pR].forEach((p, i) => { const [az, el] = i ? [[0, 0], [1.05, .5], [-1.35, .1], [-2.2, .2], [2.2, .2]][i] : [this.az, this.el], w = Math.acos(cl(blick[0] * Math.sin(az) * Math.cos(el) + blick[1] * Math.cos(az) * Math.cos(el) + blick[2] * Math.sin(el), -1, 1)), z = ss(.75, .3, w); this.fk[i] = (this.fk[i] || 0) + (z - (this.fk[i] || 0)) * (1 - Math.exp(-dt * 4)); const v = .9 + .8 * this.fk[i]; if (Math.abs(v - (p.v || 0)) > .02) { p.v = v; this.R.pegel(p.i, v, .08); } }); // Wen du anschaust, der spielt lauter
    // Perle fangen: hinschauen
    const f = qv(q, [0, 1, 0]), d = [Math.sin(this.az) * Math.cos(this.el), Math.cos(this.az) * Math.cos(this.el), Math.sin(this.el)], w = Math.acos(cl(f[0] * d[0] + f[1] * d[1] + f[2] * d[2], -1, 1)); this.nah = ss(.5, .12, w); if (w < .2 && da && !lieg) { this.schau += dt; if (this.schau > .4) { this.schau = 0; this.fang(); this.on.fang?.(); const s = this.az > 0 ? -1 : 1; this.az = s * (.42 + Math.random() * .7); this.el = -.12 + Math.random() * .42; this.ort(this.pPerle, this.az, this.el); } } else this.schau = Math.max(0, this.schau - dt * 2);
    if (this.tn < t - .2) this.tn = t + .02; while (this.tn < t + .12) { this.sechzehntel(this.tn); this.tn += this.T / 4; }
  }
  /** Tonhöhe aus dem Blick, Klang aus der Mundform; der Chor schwillt nach */
  gesang(M, S, st, an) {
    const p = S.nick || 0; let sum = 0; const fo = [0, 0, 0]; for (const k in VOKAL) { const w = M[k] || 0; sum += w; VOKAL[k].forEach((f, i) => { fo[i] += f * w; }); } const auf = an * cl(sum * (1 - .85 * (M.kau || 0)) - .06) * (S.schr.lauf > .5 ? 0 : 1); if (sum > .05) this.form.forEach((f, i) => st(f.frequency, fo[i] / sum, .035)); st(this.sG.gain, auf ** 1.3 * 1.25, auf > this.offen ? .025 : .07); this.offen = auf; const A = this.A || FOLGEN[0][0], N = [A[1], A[2], A[3], A[4], A[1] + 12, A[2] + 12, A[3] + 12], j = cl(Math.round(2.4 - p * 9), 0, 6); this.sing.forEach((o) => st(o.frequency, hz(N[j]), .045)); this.chor.forEach((c, k) => { c.o.forEach((o) => st(o.frequency, hz(N[(j + 1 + k * 2) % 7] - (k === 2 ? 12 : 0)), .06)); st(c.g.gain, auf ** 1.2 * (this.an ? .16 : .2), auf > .05 ? .35 : .5); });
  }
}
