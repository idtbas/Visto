// Mund aus den Bewegungssensoren der AirPods, ohne Mikrofon. Beim Oeffnen drueckt das Kiefergelenk auf den Gehoergang, der Stoepsel kippt dabei um
// rund 3 Grad. Ein kleines neuronales Netz erkennt an Drehrate und Beschleunigung (25 Werte je Sekunde), ob jemand spricht, kaut oder nur den Kopf bewegt.
// Trainiert mit Messungen im Ohr von 30 Menschen: EarSet (Montanari u. a. 2023, CC BY 4.0, doi.org/10.5281/zenodo.8142332).
// Oeffnung und Rhythmus sind gemessen, die Lautform (A, E, I, O, U) ist geraten.
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), len = (a) => Math.sqrt(dot(a, a)), nul = () => [0, 0, 0, 0, 0, 0];
/** Netz: m, s Mittel und Streuung der 16 Merkmale, W/b verdeckte Schicht, V/c Ausgang (zu, spricht, kaut) */
export const NETZ = /*NETZ*/null;
/** Eigenwerte einer symmetrischen 3x3-Matrix [xx, xy, xz, yy, yz, zz], groesster zuerst */
function eig([a, d, e, b, f, c]) { const q = (a + b + c) / 3, p1 = d * d + e * e + f * f, p = Math.sqrt(((a - q) ** 2 + (b - q) ** 2 + (c - q) ** 2 + 2 * p1) / 6); if (p < 1e-12) return [q, q, q]; const A = (a - q) / p, B = (b - q) / p, C = (c - q) / p, D = d / p, E = e / p, F = f / p, r = cl((A * (B * C - F * F) - D * (D * C - F * E) + E * (D * F - B * E)) / 2, -1, 1), w = Math.acos(r) / 3, x = q + 2 * p * Math.cos(w), z = q + 2 * p * Math.cos(w + 2 * Math.PI / 3); return [x, 3 * q - x - z, z]; }

/** Anlernen fuer „Mund offen halten“: Vorlauf, dann viermal auf und zu (Sekunden) */
export const TAKT = { vor: 2, auf: 1.5, zu: 1.7, n: 4 };

export class Mund {
  constructor(fit, netz = NETZ) { this.netz = netz; this.fit = {}; for (const s of ['left', 'right']) if (valid(fit?.[s])) this.fit[s] = fit[s]; this.reset(); }
  reset() { this.f = Array.from({ length: 7 }, nul); this.E = [.15, .7].map(() => nul()); this.C = [nul(), nul()]; this.t = 0; this.age = 0; this.p = [1, 0, 0]; this.act = 0; this.kau = 0; this.pos = 0; this.lo = 0; this.hi = 0; this.dir = null; this.typ = .05; this.now2 = 0; this.e2 = 0; this.win = []; this.held = 0; this.zu = 9; this.since = 0; this.open = 0; this.shape = {}; this.syl = { up: false, k: 0 }; this.seen = 0; this.trace = []; }
  /** Gelernte Oeffnungsrichtung fuer dieses Ohr; vom anderen Ohr gespiegelt */
  use(side) { const s = side === 'right' ? 'right' : 'left', f = this.fit[s], q = this.fit[s === 'left' ? 'right' : 'left']; return f || (q ? { ...q, d: [q.d[0], -q.d[1], -q.d[2]] } : null); }
  /** Ein Messwert: a Beschleunigung in g ohne Schwerkraft, r Drehrate in rad/s, t in ms, side left oder right */
  take(a, r, t, side) {
    if (!Array.isArray(a) || !Array.isArray(r) || ![...a, ...r, t].every(Number.isFinite)) return;
    // Das Netz kennt 25 Werte je Sekunde: kommen mehr, werden sie zusammengefasst
    const Z = this.sum ??= { n: 0, x: nul() }; Z.n++; [...a, ...r].forEach((v, i) => { Z.x[i] += v; }); if (t > this.t && t - this.t < 27) return; const M = Z.x.map((v) => v / Z.n); this.sum = null; a = M.slice(0, 3); r = M.slice(3); const dt = (t - this.t) / 1000; this.t = t; if (!(dt > 0 && dt < .5)) { const k = this.trace; this.reset(); this.trace = k; this.t = t; return; }
    const x = [...a, ...r], F = this.f, k1 = 1 - Math.exp(-dt * 8.168), k2 = 1 - Math.exp(-dt * 28.274), lp = (i, v, k) => { const s = F[i]; for (let c = 0; c < 6; c++) s[c] += (v[c] - s[c]) * k; return s; }, sub = (u, v) => u.map((q, i) => q - v[i]);
    // drei Baender: Kopf (unter 1,3 Hz), Silben (1,3 bis 4,5 Hz), schnell (darueber)
    const l = lp(0, x, k1), low = lp(1, l, k1), h1 = sub(x, l), h = sub(h1, lp(2, h1, k1)), m1 = lp(3, h, k2), mid = lp(4, m1, k2), u1 = sub(h, m1), hi = sub(u1, lp(5, u1, k2)), B = [low, mid, hi], pw = (v, o) => v[o] ** 2 + v[o + 1] ** 2 + v[o + 2] ** 2, X = [];
    this.E.forEach((e, j) => { const k = 1 - Math.exp(-dt / [.15, .7][j]); for (let b = 0; b < 3; b++) { e[b * 2] += (pw(B[b], 3) - e[b * 2]) * k; e[b * 2 + 1] += (pw(B[b], 0) - e[b * 2 + 1]) * k; X.push(Math.log10(e[b * 2] + 4e-6), Math.log10(e[b * 2 + 1] + 4e-7)); } });
    const kc = 1 - Math.exp(-dt / .7); [mid, hi].forEach((v, j) => { const [, , , p, q, r2] = v, C = this.C[j]; [p * p, p * q, p * r2, q * q, q * r2, r2 * r2].forEach((w, i) => { C[i] += (w - C[i]) * kc; }); const w = eig(C); X.push(Math.log10((Math.max(0, w[1]) + 1e-7) / (w[0] + 1e-7)), Math.log10((Math.max(0, w[2]) + 1e-7) / (w[0] + 1e-7))); }); this.X = X;
    const n = this.netz, y = n.W.map((w, i) => Math.tanh(w.reduce((s, v, j) => s + v * (X[j] - n.m[j]) / n.s[j], n.b[i]))), z = n.V.map((v, i) => dot(v, y) + n.c[i]), top = Math.max(...z), q = z.map((v) => Math.exp(v - top)), sum = q[0] + q[1] + q[2]; this.age += dt; this.p = this.age < 1 ? [1, 0, 0] : q.map((v) => v / sum);
    // Kieferstellung: Drehrate in Oeffnungsrichtung aufsummieren. Ohne Anlernen gilt die Achse, um die es sich gerade am meisten dreht
    const g = sub(h, lp(6, h, 1 - Math.exp(-dt * 6.283 * K.silbe * (1 - .85 * this.kau)))).slice(3), fit = this.use(side); this.on = fit; if (!fit && this.p[0] < .5) { const d = this.dir || (len(g) > 1e-3 ? g.map((v) => v / len(g)) : [1, 0, 0]), s = dot(d, g), e = d.map((v, i) => v + (s * (g[i] - s * v)) * dt * 3 / (this.typ ** 2 + 1e-4)), L = len(e) || 1; this.dir = e.map((v) => v / L); }
    const d = fit?.d || this.dir || [1, 0, 0], v = dot(d, g); this.pos = this.pos * Math.exp(-dt / (K.tau + .16 * this.kau)) + v * dt; const dec = 1 - Math.exp(-dt / (K.spann + .4 * this.kau)), c = (this.lo + this.hi) / 2; this.hi = Math.max(this.pos, this.hi + (c - this.hi) * dec); this.lo = Math.min(this.pos, this.lo + (c - this.lo) * dec);
    this.e2 += (dot(g, g) - this.e2) * (1 - Math.exp(-dt / .13)); this.now2 = Math.sqrt(this.e2); if (this.p[0] < .5) this.typ += (this.now2 - this.typ) * (1 - Math.exp(-dt / 3));
    // Offen halten: ein Ausschlag in Oeffnungsrichtung oeffnet, der Gegenausschlag schliesst
    this.win.push([dt, r]); let T = this.win.reduce((s, w) => s + w[0], 0); while (this.win.length > 2 && T > .42) T -= this.win.shift()[0]; if (fit) { const D = [0, 1, 2].map((i) => this.win.reduce((s, w) => s + w[1][i] * w[0], 0)), al = dot(D, fit.d), pe = Math.sqrt(Math.max(0, dot(D, D) - al * al)), big = len(low.slice(3)); this.since += dt; const W = len(D), calm = this.calm || 0; this.calm = W < fit.o * K.still ? Math.min(1, calm + dt) : Math.max(0, calm - dt * K.eile);
      if (al > fit.o * K.auf && pe < al * K.rein && al < fit.o * K.max && (this.held || calm > K.ruhe) && big < K.dreh) { if (!this.held) this.since = 0; this.held = Math.max(this.held, cl(al / fit.o, .7, 1)); } else if (this.held && ((al < -fit.o * K.zu && pe < -al * K.zr) || W > fit.o * K.wild || this.since > 7 || big > K.kopf)) this.held = 0; if (this.held && this.since > 1 && this.act > .5 && this.now2 > Math.max(this.typ, K.boden) * .8) { this.held *= Math.exp(-dt / K.los); if (this.held < .3) this.held = 0; } } else this.held = 0;
    this.seen = 0; this.rec?.(r, t); this.trace.push([1 - this.p[0], this.open]); if (this.trace.length > 100) this.trace.shift();
  }
  /** Einmal je Bild: weiche Oeffnung und Lautform. gain 1 = normal, mehr heisst weiter auf und empfindlicher */
  step(dt, gain = 1) {
    this.seen += dt; const live = this.seen < .6, talk = live ? ss(.42 / gain, .75 / gain, 1 - this.p[0]) : 0, S = this.syl; this.act += (talk - this.act) * (1 - Math.exp(-dt * (talk > this.act ? 22 : 9))); const ch = this.p[2] / (this.p[1] + this.p[2] + 1e-6); this.kau += ((ch > .55 ? 1 : 0) - this.kau) * (1 - Math.exp(-dt * 2.5));
    const span = this.hi - this.lo, n = cl((this.pos - this.lo) / Math.max(span, .002)), loud = ss(K.leise, K.laut, this.now2 / Math.max(this.typ, K.boden / gain)); S.t = (S.t || 0) + dt; if (!S.up && n > .58) { S.up = true; S.t = 0; S.k++; const s = Math.sin(S.k * 12.9898) * 43758.5453, q = s - Math.floor(s); S.v = q < .36 ? 'A' : q < .58 ? 'E' : q < .74 ? 'O' : q < .9 ? 'I' : 'U'; S.g = .75 + .25 * Math.sin(S.k * 78.233) ** 2; } else if (S.up && n < .36) S.up = false;
    if (this.held) this.zu = 0; else this.zu += dt; const quiet = this.on ? ss(.15, .5, this.zu) : 1, say = 1.3 * (this.act * loud * ss(.08, .8, n) * (S.g || .8)) ** .8 * (1 - .68 * this.kau) * quiet, hold = live ? this.held * (1 - .2 * this.act * loud) : 0, want = cl(Math.max(say, hold) * gain); this.open += (want - this.open) * (1 - Math.exp(-dt * (want > this.open ? 28 : 20)));
    const big = hold > say, v = big || this.kau > .5 || !S.v ? 'A' : S.v, t = { MTH_A: 0, MTH_E: 0, MTH_I: 0, MTH_O: 0, MTH_U: 0 }; t['MTH_' + v] = v === 'A' ? (big ? 1 : .85) : .8; if (v !== 'A') t.MTH_A = v === 'E' ? .25 : v === 'O' ? .15 : .1; const c = 1 - Math.exp(-dt * 16), o = {}; for (const m in t) { this.shape[m] = (this.shape[m] || 0) + (t[m] - (this.shape[m] || 0)) * c; const y = this.shape[m] * this.open; if (y > .012) o[m] = cl(y); } return o;
  }
  /** was gerade erkannt wird: '', spricht, kaut, offen */
  get sees() { return this.held > .5 && this.now2 < this.typ * .5 ? 'offen' : this.act > .5 ? (this.kau > .5 ? 'kaut' : 'spricht') : this.held > .5 ? 'offen' : ''; }

  /** Oeffnungsrichtung lernen. say(auf|zu|null, Text, Rest in s). Ergebnis { ok, deg, r, side } oder null bei Abbruch oder zu wenigen Werten */
  async learn(say, side = () => 'left', nap = (ms) => new Promise((r) => setTimeout(r, ms)), clock = () => performance.now()) {
    if (this.busy) return null; this.busy = true; this.halt = false; const S = [], cue = [], end = TAKT.vor + TAKT.n * (TAKT.auf + TAKT.zu), t0 = clock(); let was = null, off = null, sides = 0; this.rec = (r, t) => { off ??= t - clock(); S.push([r, t - off]); sides += side() === 'right' ? 1 : -1; };
    try { for (;;) { const s = (clock() - t0) / 1000; if (s >= end || this.halt) break; const u = s - TAKT.vor, up = u < 0 ? null : u % (TAKT.auf + TAKT.zu) < TAKT.auf; if (up !== was) { cue.push([clock(), up]); was = up; } say(up, up === null ? 'Mund zu, Kopf still …' : up ? 'Mund weit auf!' : 'Und zu.', end - s); await nap(40); } } finally { this.rec = null; this.busy = false; }
    if (this.halt) return null; const F = fitted(S, cue); if (!F) return null; const s = sides > 0 ? 'right' : 'left'; if (F.ok) { this.fit[s] = { d: F.d, o: F.o }; this.held = 0; } return { ...F, side: s, deg: F.o * 57.3 };
  }
}
/** Stellschrauben fuer das Offenhalten, an EarSet eingestellt */
export const K = { silbe: 2.2, leise: .1, laut: .7, tau: .04, spann: .2, auf: .5, zu: .4, rein: .8, max: 2.5, still: .35, ruhe: .15, eile: 1, dreh: .3, wild: 3.5, boden: .026, los: .6, zr: 1.5, kopf: .6 };
/** Aus Drehraten [[x, y, z], ms] und Ansagen [[ms, auf|zu]] Richtung d und Kippung o bestimmen; die Reaktionszeit wird gesucht */
export function fitted(S, cue) {
  if (S.length < 60) return null; const sum = (a, b) => { const D = [0, 0, 0]; let n = 0; for (let i = 1; i < S.length; i++) if (S[i][1] >= a && S[i][1] < b) { const dt = Math.min(.2, (S[i][1] - S[i - 1][1]) / 1000); n++; for (let c = 0; c < 3; c++) D[c] += S[i][0][c] * dt; } return n > 3 ? D : null; };
  const quiet = S.filter((q) => q[1] < (cue.find((c) => c[1] === true)?.[0] || 0)).map((q) => q[0]), m = [0, 1, 2].map((c) => quiet.reduce((s, q) => s + q[c], 0) / Math.max(1, quiet.length)); for (const q of S) q[0] = q[0].map((v, c) => v - m[c]);
  let best = null; for (let lag = 100; lag <= 900; lag += 50) { const L = cue.filter((c) => c[1] !== null).map(([t, up]) => { const D = sum(t + lag, t + lag + 450); return D && D.map((v) => (up ? v : -v)); }).filter(Boolean); if (L.length < 5) continue; const T = [0, 1, 2].map((c) => L.reduce((s, D) => s + D[c], 0) / L.length), a = len(T); if (!best || a > best.a) best = { a, T, L, lag }; }
  if (!best) return null; const d = best.T.map((v) => v / (best.a || 1)), al = best.L.map((D) => dot(D, d)).sort((a, b) => a - b), o = al[Math.floor(al.length / 2)], r = best.a / (best.L.reduce((s, D) => s + len(D), 0) / best.L.length || 1); return { d, o, r, lag: best.lag, ok: r > .62 && o > .012 };
}
function valid(f) { return !!f && Array.isArray(f.d) && f.d.length === 3 && f.d.every(Number.isFinite) && Math.abs(len(f.d) - 1) < .05 && f.o > .001 && f.o < 1; }
