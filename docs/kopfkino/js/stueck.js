// „Augen zu“: ein Hörspiel, das auf deinen Kopf hört. Jedes Kapitel ist eine Funktion; gewartet wird auf Zeit, Gesten, Blick, Ruhe, Mund und Puls.
import { qv } from './sinne.js'; import { Antwort } from './antwort.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), GR = Math.PI / 180, zu = (a, b) => a + Math.random() * (b - a), eins = (l) => l[Math.floor(Math.random() * l.length)], diff = (a, b) => ((a - b + 540) % 360) - 180;
const ST = 12, FU = 13, UHR = 14, A = 15, B2 = 16, C2 = 17, TR = 18, UM = 24; // Quellen
class Stopp extends Error {} class Weiter extends Error {}
export const KAPITEL = [['hallo', 'Hallo'], ['nah', 'Ganz nah'], ['tuer', 'Wer klopft da?'], ['fang', 'Such mich'], ['friseur', 'Beim Friseur'], ['fliege', 'Die Fliege'], ['gewitter', 'Gewitter'], ['katze', 'Katze und Herz'], ['pendel', 'Das Pendel'], ['finale', 'Das Orchester']];
export class Stueck {
  /** R: Raum, S: Sinne, B: Bühne, K: Klang (singt), M: gibt die Mundöffnung 0..1 */
  constructor(o) { Object.assign(this, o); this.an = false; this.w = new Set(); this.hoert = new Set(); this.t = 0; this.wild = 0; this.log = []; }
  // ---------- Werkzeug
  get blick() { const f = qv(this.S.kopf(), [0, 1, 0]); return [Math.atan2(f[0], f[1]) / GR, Math.asin(cl(f[2], -1, 1)) / GR]; }
  winkel(az, el) { const f = qv(this.S.kopf(), [0, 1, 0]), a = az * GR, e = el * GR; return Math.acos(cl(f[0] * Math.sin(a) * Math.cos(e) + f[1] * Math.cos(a) * Math.cos(e) + f[2] * Math.sin(e), -1, 1)) / GR; }
  /** wartet, bis fn wahr ist; ergibt false, wenn die Zeit abläuft */
  bis(fn, sek = 1e9) { return new Promise((gut, nein) => { this.w.add({ fn, ende: this.t + sek, gut, nein }); }); }
  warte(s) { return this.bis(() => false, s); }
  /** nächste Geste aus der Liste, oder '' */
  async geste(namen, sek) { let g = ''; const A = new Antwort(), h = (n) => { if (!g && namen.includes(n)) g = n; }; this.hoert.add(h); try { await this.bis(() => { const [az, el] = this.blick; h(A.gib(this.t, az, el, Math.asin(cl(qv(this.S.kopf(), [1, 0, 0])[2], -1, 1)) / GR)); return g; }, sek); } finally { this.hoert.delete(h); } return g; }
  /** Frage stellen und schon beim Ausreden auf Ja oder Nein achten: Viele nicken, bevor der andere fertig ist */
  async frage(id, sek = 6, g = 1) { const d = this.sag(id, g), e = this.t + d + .15; await this.warte(d * .55); const a = await this.geste(['ja', 'nein'], d * .45 + sek); if (this.t < e) await this.warte(e - this.t); return a; }
  melde(n) { this.log.push(n); for (const h of this.hoert) h(n); }
  sag(id, g = 1, t = 0) { this.log.push('„' + id + '“'); return this.R.spiel(ST, 's-' + id, { g: g * 1.05, t }); }
  async rede(id, g, pause = .35) { await this.warte(this.sag(id, g) + pause); }
  stimme(az, el, r, { mit = 0, hall = .3, wackel = .6 } = {}) { this.R.quelle(ST, { hall, mit, wackel }); this.R.ort(ST, az, el, r); }
  /** Schritte unter der Stimme: Bahn am Boden, k = [Zeit, az, r] */
  schritte(k, { g = .5, takt = .56, laut = 1 } = {}) {
    const R = this.R, L = k[k.length - 1][0], keys = k.map(([t, az, r]) => [t, az, Math.atan2(-1.5, r) / GR, Math.hypot(1.5, r)]); R.quelle(FU, { hall: .35 }); R.weg(FU, keys); let n = Math.floor(zu(0, 7)); for (let t = .05; t < L; t += takt * zu(.94, 1.06)) { n = (n + 1 + Math.floor(zu(0, 5))) % 7; R.spiel(FU, 'schritt' + n, { g: g * zu(.8, 1.1) * laut, t: R.jetzt + t }); }
  }
  uhr(an = true) { this.tickt = an; this.tz = this.R.jetzt + .5; if (an) { this.R.quelle(UHR, { hall: .4 }); this.R.ort(UHR, 128, 14, 2.9); } }
  ding(k = 0) { this.R.quelle(C2, { hall: .5 }); this.R.ort(C2, 0, 20, 1.5); this.R.spiel(C2, 'ding' + k, { g: .16 }); this.funk?.tap(); }
  /** Ohrnah hört die Stimme auf den Kopf und wandert mit */
  ohr(seite, r = .15) { this.stimme(seite * 97, -6, r, { mit: .92, hall: .05, wackel: .05 }); }

  // ---------- Ablauf
  async spiele(ab = 0) {
    if (this.an) await this.ende(); this.an = true; this.j = null; this.log.length = 0; this.lauf = (async () => {
      const R = this.R; R.still(.05); R.gesamt(1); R.lade('orch').catch(() => {}); this.S.zentriere(); for (let i = ab; i < KAPITEL.length; i++) { this.kap = i; this.regen = null; this.herz = null; this.on.kapitel?.(i, KAPITEL[i][1]); this.log.push('# ' + KAPITEL[i][0]); try { await this[KAPITEL[i][0]](); await this.warte(.5); } catch (e) { if (!(e instanceof Weiter)) throw e; } finally { this.auf(); } if (this.springt) { this.springt = false; await this.warte(.45); } }
    })(); try { await this.lauf; } catch (e) { if (!(e instanceof Stopp)) console.error(e); } finally { this.an = false; this.auf(); this.w.clear(); this.on.ende?.(); }
  }
  /** Kapitel aufräumen */
  auf() { this.tickt = false; this.regen = null; this.herz = null; this.schau = null; this.fokus = null; this.K.singt = false; this.on.punkte?.([]); this.R.still(.4); }
  weiter() { this.springt = true; for (const w of [...this.w]) { this.w.delete(w); w.nein(new Weiter()); } }
  async ende() { if (!this.an) return; for (const w of [...this.w]) { this.w.delete(w); w.nein(new Stopp()); } await new Promise((r) => setTimeout(r, 30)); }

  /** einmal je Bild. Die Zeit kommt von der Audio-Uhr: Hält iOS den Ton an, wartet auch das Stück */
  bild(dt) {
    if (!this.an) return; const R = this.R, S = this.S, j = R.jetzt; dt = cl(j - (this.j ?? j), 0, .5); this.j = j; this.t += dt; const w = Math.hypot(...S.r); this.wild = Math.max(w, this.wild * Math.exp(-dt * 6)); for (const x of [...this.w]) { let v; try { v = x.fn(); } catch (e) { this.w.delete(x); x.nein(e); continue; } if (v || this.t >= x.ende) { this.w.delete(x); x.gut(!!v); } }
    const T = R.jetzt, V = .3; if (this.tickt) while (this.tz < T + V) { R.spiel(UHR, 'tick' + (this.ti = 1 - (this.ti || 0)), { g: .22, t: this.tz }); this.tz += .5; }
    const r = this.regen; if (r) while ((r.t = Math.max(r.t, T)) < T + V) { // einzelne Tropfen, zufällig verteilt
      r.t += -Math.log(1 - Math.random()) / r.dichte; r.n = ((r.n || 0) + 1) % 6; const q = TR + r.n; if (r.schirm && Math.random() < .85) { const a = zu(-180, 180), k = Math.sqrt(Math.random()) * .55; R.weg(q, [[0, a, Math.atan2(.42 - k * .25, k) / GR, Math.hypot(.42 - k * .25, k)], [.1, a, Math.atan2(.42 - k * .25, k) / GR, Math.hypot(.42 - k * .25, k)]], { t: r.t }); R.spiel(q, 'tropf' + Math.floor(zu(0, 8)), { g: zu(.05, .16) * (r.leise || 1), tempo: zu(.8, 1.35), t: r.t + .001 }); } else { const a = zu(-180, 180), k = zu(.7, 3.6); R.weg(q, [[0, a, Math.atan2(-1.55, k) / GR, Math.hypot(1.55, k)], [.1, a, Math.atan2(-1.55, k) / GR, Math.hypot(1.55, k)]], { t: r.t }); R.spiel(q, 'platsch' + Math.floor(zu(0, 5)), { g: zu(.15, .5), tempo: zu(.75, 1.4), t: r.t + .001 }); if (Math.random() < .3) this.B.tropfen?.(a, k); } }
    const h = this.herz; if (h) while (h.t < T + V) { const g = h.g * cl((h.t - h.t0) / 3); for (const q of [A, B2]) { const k = q === A ? 1 : .55; R.spiel(q, 'herz0', { g: g * k, t: h.t }); R.spiel(q, 'herz1', { g: g * .7 * k, t: h.t + Math.min(.32, h.T * .36) }); } h.t += h.T; }
    if (this.fokus) this.fokus(dt); this.schau?.(dt);
  }

  // ---------- 1. Hallo
  async hallo() {
    const R = this.R; R.raum('zimmer'); this.uhr(); this.stimme(0, 2, 1.15); await this.warte(1.4); await this.rede('h1'); await this.rede('h2', 1, 1.1); await this.rede('h3', 1, .2); const vor = this.blick[0];
    let ok = await this.bis(() => Math.abs(diff(this.blick[0], vor)) > 24, 6); if (!ok) { await this.rede('h3b'); ok = await this.bis(() => Math.abs(diff(this.blick[0], vor)) > 20, 6); } await this.warte(.3); if (ok) await this.rede('h4', 1, .7);
    const g = await this.frage('h5'); if (g === 'ja') this.ding(); await this.rede(g === 'ja' ? 'h6ja' : g ? 'h6nein' : 'h6still');
  }
  // ---------- 2. Einmal herum und ganz nah
  async nah() {
    const R = this.R; R.raum('zimmer'); this.uhr(); this.stimme(0, 2, 1.15); await this.warte(.4); await this.rede('u1', 1, .1);
    const k = [[0, 0, 1.15], [1.2, -28, 1.05], [2.8, -88, .95], [4.4, -110, .95], [6.2, -165, .85], [7.2, -180, .8]]; R.weg(ST, k.map(([t, a, r]) => [t, a, 2, r])); this.schritte(k); await this.warte(2.3); this.sag('u2'); await this.warte(3.9); this.sag('u3'); await this.warte(2.6);
    this.ohr(1); await this.warte(.5); await this.rede('u4', .034, .5); R.weg(ST, [[0, 97, -6, .15], [.6, 150, 0, .19], [1.2, 210, 0, .19], [1.8, 263, -6, .15]], { neu: false }); R.quelle(A, { hall: .05, mit: .92 }); R.weg(A, [[0, 97, -6, .15], [.6, 150, 0, .19], [1.2, 210, 0, .19], [1.8, 263, -6, .15]]); R.spiel(A, 'wusch', { g: .012, an: .4 }); await this.warte(1.6); R.stopp(A, .5); await this.warte(.4);
    await this.rede('u5', .034, .8); const g = await this.frage('u6', 5.5, .034); await this.rede(g === 'nein' ? 'u7nein' : 'u7ja', .034, .5); this.ohr(1, .14); R.spiel(ST, 'puste', { g: .05 }); await this.warte(1.4);
  }
  // ---------- 3. Es klopft
  async tuer() {
    const R = this.R; R.raum('zimmer'); this.uhr(); await this.warte(2.6); R.quelle(A, { hall: .55 }); R.ort(A, 146, -4, 2.7); const vor = this.blick[0]; R.spiel(A, 'klopf', { g: 1.5 }); let um = await this.bis(() => Math.abs(diff(this.blick[0], vor)) > 26, 2.6); if (!um) { R.spiel(A, 'klopf', { g: 2 }); um = await this.bis(() => Math.abs(diff(this.blick[0], vor)) > 26, 2.8); }
    await this.warte(.5); this.stimme(-35, 0, .75); await this.rede(um ? 'k1ja' : 'k1nein');
  }
  // ---------- 4. Such mich: Nase auf den Klang
  async fang() {
    const R = this.R; R.raum('zimmer'); this.uhr(false); this.stimme(0, 2, 1); await this.rede('f1', 1, .4); const O = [[-52, 0, 'f2'], [58, 2, 'f3'], [-18, 32, 'f4'], [30, -28, 'f5'], [-85, 5, 'f6']], Z = [], lob = ['ft1', 'ft2', 'ft1', 'ft3', 'ft1'];
    for (let i = 0; i < O.length; i++) {
      const [az, el, id] = O[i]; this.stimme(az, el, 1.25, { wackel: 0 }); R.quelle(A, { hall: .3 }); R.ort(A, az, el, 1.2); R.spiel(A, 'schnipp0', { g: .5 }); R.spiel(A, 'schnipp1', { g: .5, t: R.jetzt + .32 }); await this.warte(.6); const d = this.sag(id), t0 = this.t; let drin = 0, ruf = this.t + d + .7, alt = this.t;
      const ok = await this.bis(() => { const x = this.t - alt; alt = this.t; drin = this.winkel(az, el) < 14 ? drin + x : 0; if (this.t > ruf) { ruf = this.t + 1.25; R.spiel(A, 'schnipp' + eins([0, 1]), { g: .55 }); } return drin > .38; }, 11); if (ok) { Z.push(this.t - t0); this.ding(1); this.B.pg = 1; R.stopp(ST, .1); await this.warte(.25); await this.rede(lob[i], 1, .3); } else Z.push(11);
    }
    const m = Z.reduce((a, b) => a + b, 0) / Z.length; this.log.push('Suchzeit ' + m.toFixed(1)); this.stimme(-20, 2, .9); await this.rede(m < 3.2 ? 'fgut' : m < 6.5 ? 'fmittel' : 'flahm');
  }
  // ---------- 5. Friseur: Schere und Maschine wandern dicht am Kopf
  async friseur() {
    const R = this.R; R.raum('salon'); this.stimme(-25, 4, .9); this.schritte([[0, 20, 2.2], [1.8, -25, .9]]); await this.warte(1.6); await this.rede('s1', 1, .5); this.stimme(178, 12, .5, { mit: .5 }); await this.rede('s2', .45, .3);
    // Schere: rechtes Ohr, Nacken, linkes Ohr, Stirn
    const k = [[0, 62, 24, .2], [2, 88, 14, .165], [4, 112, 2, .165], [6, 150, -6, .18], [7.5, 185, 2, .18], [9, 235, 4, .17], [11, 268, 12, .16], [13, 292, 30, .18], [15, 350, 48, .19]]; R.quelle(A, { hall: .1, mit: .95, wackel: .06 }); R.weg(A, k); let t = .1; while (t < 14.8) { const n = Math.floor(zu(2, 6)); for (let i = 0; i < n && t < 14.8; i++) { R.spiel(A, 'schere' + Math.floor(zu(0, 12)), { g: zu(.05, .1), tempo: zu(.94, 1.1), t: R.jetzt + t }); t += zu(.22, .4); } t += zu(.25, .8); } await this.warte(15.6);
    await this.rede('s3', .45, .2); const m = [[0, 180, -40, .19], [1.6, 178, -20, .15], [3, 160, 5, .15], [4.4, 125, 0, .145], [6, 96, 16, .14], [7.4, 80, 34, .15], [9, 30, 66, .16], [10.5, -60, 40, .15], [12, -92, 14, .14], [13.5, -130, -4, .15], [15, -170, -30, .18]]; R.quelle(A, { hall: .08, mit: .95, wackel: .08 }); R.weg(A, m); R.quelle(B2, { hall: .08, mit: .95 }); R.weg(B2, m); R.spiel(A, 'maschine', { g: .05, loop: true, an: .12 }); await this.warte(1.6); this.wild = 0; const t0 = this.t, zuck = await this.bis(() => this.wild > 1.7 || this.S.flug.da, 13.2);
    if (zuck) { const s = Math.sign(Math.sin((m.findLast((q) => q[0] <= this.t - t0 + 1.6) || m[0])[1] * GR)) || 1; R.tempo(A, .55); R.spiel(B2, 'gong', { g: .1 }); R.spiel(B2, 'bruch1', { g: .06 }); this.B.stelle([s * 7.4, 1, .5], 1); await this.warte(.35); R.stopp(A, .12); await this.warte(.7); this.stimme(178, 8, .55, { mit: .5 }); await this.rede('sups', .5, .9); await this.rede('sups2', .5); } else { R.stopp(A, .15); await this.warte(.4); this.stimme(178, 8, .5, { mit: .5 }); await this.rede('sgut', .45); this.stimme(172, -30, .17, { mit: .9, hall: .05 }); R.spiel(ST, 'puste', { g: .06 }); R.spiel(ST, 'puste', { g: .05, t: R.jetzt + .75 }); await this.warte(1.7); }
  }
  // ---------- 6. Fliege: kreist, landet, wird abgeschüttelt
  flug(sek, r0 = .28, r1 = 1.1, von = null, nach = null) { const k = []; let az = von ? von[0] : zu(-180, 180); if (von) k.push([0, ...von, 1.05]); for (let t = von ? .25 : 0; t < sek - (nach ? .3 : 0); t += zu(.22, .5)) { az += zu(35, 120) * (Math.random() < .8 ? 1 : -1); k.push([t, az, zu(-22, 48), Math.random() < .35 ? zu(.16, r0) : zu(r0, r1), zu(.92, 1.14)]); } if (nach) { const u = az + diff(nach[0], az); k.push([sek, u, nach[1], nach[2], 1]); } return k.map(([t, a, e, r, p]) => [t, a, e, r, .12, p]); }
  async fliege() {
    const R = this.R, F = A; R.raum('zimmer'); this.uhr(); R.quelle(F, { hall: .15, nah: .8 }); R.weg(F, this.flug(4.2, .5, 2.4)); R.spiel(F, 'fliege', { g: 1, loop: true, an: 1.2 }); await this.warte(2); this.ohr(1); this.sag('m1', .034); await this.warte(2.2);
    const land = [[25, 74, .125, 'm2'], [-93, 2, .115, 'm3']]; let von = null;
    for (const [az, el, r, id] of land) {
      R.weg(F, this.flug(5.5, .22, .9, von, [az, el, r])); R.mit(F, .3); await this.warte(5.5); R.mit(F, 1); R.pegel(F, 0, .02); R.quelle(B2, { hall: 0, mit: 1 }); R.ort(B2, az, el, r); for (let i = 0; i < 9; i++) R.spiel(B2, 'pfote' + (i % 4), { g: .012, tempo: 2.6, t: R.jetzt + .3 + i * .16 + (i > 4 ? .5 : 0) }); this.fuehler = [az, el, r]; await this.warte(1); this.stimme(-30, 0, .85); this.wild = 0; const d = this.sag(id); await this.warte(d * .45); let lang = 0, alt = this.t; const ok = await this.bis(() => { const x = this.t - alt; alt = this.t; lang = Math.abs(this.S.rw?.[2] || 0) > 1.6 ? lang + x : Math.max(0, lang - x * .3); return lang > .28; }, 7);
      if (!ok) { await this.rede('m5'); R.stopp(F, .3); return; } von = [az, el, r]; this.ding(); R.spiel(F, 'fliege', { g: 1, loop: true, an: .03 }); R.stopp(ST, .1);
    }
    R.weg(F, [[0, -93, 2, .115, .12, 1.15], [.5, -150, 20, .4, .13, 1.2], [1.2, 90, 30, .8, .14, 1.1], [2.6, 60, 25, 3, .14, 1.05], [4.2, 50, 20, 9, .1, 1]]); await this.warte(2.2); this.stimme(-30, 0, .85); await this.rede('m4'); R.stopp(F, .5); await this.warte(.6);
  }
  // ---------- 7. Gewitter und Schirm
  async gewitter() {
    const R = this.R; R.raum('draussen'); this.stimme(-28, 2, 1.1, { hall: .1 }); await this.rede('r1', 1, .3); this.regen = { t: R.jetzt, dichte: 1.2 }; for (let i = 0; i < 6; i++) { R.quelle(UM + i, { art: 2, hall: .02 }); R.ort(UM + i, i * 60 + 20, i % 2 ? -14 : 12, 2.4); R.pegel(UM + i, 0, 0); R.spiel(UM + i, 'regen', { g: 1, loop: true, von: i / 6.3, tempo: .94 + i * .025 }); }
    await this.warte(2.2); this.regen.dichte = 6; for (let i = 0; i < 6; i++) R.pegel(UM + i, .5, 3.2); await this.warte(3.5); this.regen.dichte = 22; await this.warte(2); this.schritte([[0, -28, 1.1], [1.1, -45, .6]], { takt: .3, g: .35 }); this.stimme(-40, 6, .6, { hall: .08 }); await this.rede('r2', 1.05, .15);
    R.quelle(A, { hall: .05, mit: .5 }); R.weg(A, [[0, -40, 10, .6], [.5, -20, 72, .45], [2, 0, 80, .42]]); R.spiel(A, 'schirm', { g: .42 }); await this.warte(.25); this.regen.schirm = true; this.regen.dichte = 46; for (let i = 0; i < 6; i++) { R.pegel(UM + i, .3, .35); R.dumpf(UM + i, 6500); } for (let i = 0; i < 2; i++) { R.quelle(UM + 6 + i, { art: 1, hall: 0 }); R.ort(UM + 6 + i, i ? 80 : -80, 52, .5); R.pegel(UM + 6 + i, 0, 0); R.spiel(UM + 6 + i, 'leinwand', { g: .15, loop: true, von: i * .45 }); R.pegel(UM + 6 + i, 1, .4); } await this.warte(2.4);
    // Donner rollt von links hinten nach rechts
    const don = (n, keys, g) => { R.quelle(B2, { art: 2, hall: .5, nah: .2 }); R.weg(B2, keys); R.spiel(B2, n, { g }); R.quelle(C2, { art: 3, hall: 0 }); R.dumpf(C2, 110); R.spiel(C2, n, { g: g * .16 }); }; don('donner1', [[0, -130, 25, 2], [4, -40, 35, 2], [9, 70, 25, 2.4], [13, 120, 20, 3]], 1.1); this.B.blitz?.(.35); await this.warte(3); this.ohr(-1, .16); for (let i = 0; i < 8; i++) R.pegel(UM + i, i < 6 ? .17 : .6, .5); this.regen.leise = .55; await this.rede('r3', .075, 1.2); const nah = this.S.schief < -.1; if (nah) this.ding(); await this.warte(1.6);
    for (let i = 0; i < 8; i++) R.pegel(UM + i, i < 6 ? .3 : 1, .3); this.regen.leise = 1; this.B.blitz?.(1); await this.warte(.35); don('donner0', [[0, 30, 50, 1.2], [5, -20, 40, 1.6]], 2.3); this.funk?.tap('hard'); this.B.F?.welle(0, 0, 3.5, { v: 70, b: 6 }); await this.warte(2.6); this.stimme(-40, 6, .6, { hall: .08 }); await this.rede('r5', 1.15, .2);
  }
  // ---------- 8. Katze und Herzschlag
  async katze() {
    const R = this.R, S = this.S; R.raum('zimmer'); R.quelle(A, { hall: .5 }); R.ort(A, 146, 0, 2.6); R.spiel(A, 'zu', { g: 1.3 }); R.quelle(UM, { hall: .2 }); R.ort(UM, 64, 6, 2.5); R.dumpf(UM, 950); R.spiel(UM, 'sims', { g: .5, loop: true, an: .8 }); this.uhr(); await this.warte(1.6); this.stimme(-22, 3, 1); R.quelle(B2, { hall: .3 }); R.ort(B2, -55, -40, 1.9); this.sag('c1'); await this.warte(R.dauer['s-c1'] + .1); R.spiel(B2, 'miau0', { g: .55 }); await this.warte(1);
    R.weg(B2, [[0, -55, -40, 1.9], [1.3, -70, -52, 1.2], [1.7, -78, -30, .45], [2.1, -72, -40, .24]]); for (let i = 0; i < 9; i++) R.spiel(B2, 'pfote' + (i % 4), { g: .3, t: R.jetzt + i * .15 }); R.spiel(B2, 'pfote1', { g: .12, tempo: .7, t: R.jetzt + 2.05 }); await this.warte(2.3); R.quelle(C2, { hall: .04, mit: .5 }); R.ort(C2, -74, -40, .21); R.pegel(C2, 0, 0); R.spiel(C2, 'schnurr', { g: .042, loop: true }); R.pegel(C2, 1, 1.5); await this.warte(1.2); this.ohr(1, .17); this.sag('c2', .062); await this.warte(R.dauer['s-c2'] + .5); this.wild = 0;
    // Stillhalten: dabei findet die Seite den Puls
    const t0 = this.t; let gesagt = 0; const weg = await this.bis(() => { if (!gesagt && this.t - t0 > 7) { gesagt = 1; this.ohr(1, .17); this.sag('c3', .06); } if (S.herz.da && S.herz.T && this.t - t0 > 9) return true; if (this.wild > 1.5) { this.lief = true; return true; } return false; }, 27), lief = this.lief; this.lief = false;
    if (lief) { R.spiel(B2, 'miau1', { g: .1 }); R.stopp(C2, .15); R.weg(B2, [[0, -74, -40, .24], [.4, -80, -50, .9], [1.8, -110, -45, 2.6]]); for (let i = 0; i < 8; i++) R.spiel(B2, 'pfote' + (i % 4), { g: .4, t: R.jetzt + .45 + i * .12 }); await this.warte(1.6); this.stimme(-22, 3, 1); await this.rede('cweg'); return; }
    // Einmal gemessen, wird das Tempo festgehalten: Der Ton selbst darf die Messung nicht füttern
    this.ohr(1, .17); if (weg) { const T = S.herz.T, seit = S.herz.alt || 0; R.pegel(C2, .45, 1); R.quelle(A, { hall: 0, mit: 1 }); R.ort(A, -12, -78, .3); R.quelle(B2, { art: 3 }); this.sag('c4', .06); this.log.push('Puls ' + Math.round(60 / T)); this.herz = { T, t0: R.jetzt, t: R.jetzt + T - (seit % T) + T, g: .1 }; await this.warte(7.5); this.sag('c5', .06); await this.warte(9); this.herz.g = .045; await this.warte(2.5); this.herz = null; } else await this.rede('ckein', .06, 1);
  }
  // ---------- 9. Pendel: rechtzeitig ducken
  async pendel() {
    const R = this.R; R.raum('halle'); const P = 3, n = 7, k = [], g = []; for (let t = 0; t <= P * n + .01; t += .1) { const f = Math.cos(t / P * Math.PI * 2) , y = Math.max(0, 5.2 * (1 - t / (P * (n - .25)))), x = -3.1 * f, z = .23 + .32 * f * f * 2.4, v = Math.abs(Math.sin(t / P * Math.PI * 2)), r = Math.max(.2, Math.hypot(x, y, z)); k.push([t, Math.atan2(x, y) / GR, Math.asin(z / r) / GR, r]); g.push(v); } for (let i = 1; i < k.length; i++) k[i][1] = k[i - 1][1] + diff(k[i][1], k[i - 1][1]);
    R.quelle(A, { hall: .5, nah: .75 }); R.quelle(B2, { hall: .5, nah: .7 }); const st = R.jetzt + .1; R.weg(A, k.map((q, i) => [...q, .06 + .62 * g[i] ** 1.6, .75 + .5 * g[i]]), { t: st }); R.weg(B2, k.map((q, i) => [...q, .22 + .1 * g[i], .9 + .16 * g[i]]), { t: st }); R.spiel(A, 'wusch', { g: 1.05, loop: true, an: .6, t: st + .01 }); R.spiel(B2, 'brumm', { g: .3, loop: true, an: .6, t: st + .01 }); this.stimme(-150, 5, .7, { hall: .1 }); const t0 = this.t; const um = (s) => this.warte(Math.max(.01, s - (this.t - t0)));
    await um(1.2); await this.rede('p1', 1.15, .3); await um(7); await this.rede('p2', 1.15, .3); await um(11); await this.rede('p3', 1.15, .1); const treff = P * (n - .25) + .1; await um(treff - 1.55); this.stimme(-150, 5, .4, { hall: .04 }); const H0 = this.S.nick || 0; let tief = 0; this.sag('p4', 1.35); const ok = await this.bis(() => { tief = Math.max(tief, (this.S.nick || 0) - H0); return tief > .3 || this.B.tiefe < -7; }, 1.62); await um(treff + .06);
    if (ok) { R.quelle(C2, { hall: .2 }); R.weg(C2, [[0, -70, 30, .5], [.22, 0, 80, .16], [.45, 70, 30, .5]]); R.spiel(C2, 'wusch', { g: .13, an: .1 }); R.stopp(C2, .35, R.jetzt + .3); this.funk?.tap('small'); await this.warte(1.3); R.stopp(A, 1.2); R.stopp(B2, 1.6); this.stimme(-35, 2, .85); await this.rede('p5ja'); } else { R.quelle(C2, { hall: .6 }); R.ort(C2, 0, 40, .16); R.spiel(C2, 'gong', { g: .16 }); this.B.platzen(1); R.stopp(A, .5); R.stopp(B2, .9); await this.warte(3); this.stimme(-35, 2, .85); await this.rede('p5nein'); }
  }
  // ---------- 10. Orchester rundherum
  async finale() {
    const R = this.R, K = this.K; R.raum('saal'); this.stimme(0, 2, 1.1, { hall: .16 }); const lade = this.R.lade('orch').catch(() => null); await this.rede('e1', 1, .1); this.log.push('Mund'); K.singt = true; let auf = 0, alt = this.t; const s = await this.bis(() => { const x = this.t - alt; alt = this.t; auf = this.M() > .22 ? auf + x : Math.max(0, auf - x); return auf > .5; }, 7); await this.warte(s ? 2.6 : .2); K.singt = false; await this.warte(s ? 1.1 : .1); await this.rede(s ? 'e2ja' : 'e2nein', 1.25, .4); K.singt = true; await lade;
    const L = R.V.schleife, N = [['harfe', -32, 0, 0], ['bass', 128, -8, 3], ['floete', 24, 6, 6], ['klarinette', 76, 2, 9], ['cello', -122, -2, 12], ['pauke', 178, 0, 15], ['geige', -78, 4, 19], ['glocken', 48, 34, 22.5]], st = R.jetzt + .25, U = N.map(([n, az, el, t], i) => { const q = UM + i; R.quelle(q, { hall: .28, nah: .6 }); R.ort(q, az, el, 2.2); R.pegel(q, 0, 0); R.spiel(q, 'o-' + n, { g: 1, loop: true, t: st }); return { q, az, el, t, r: 2.2, f: 0, g: 0, ra: 0 }; }), t0 = this.t + .25; let dreh = 0, sinkt = 0, leise = 1; if (R.nr['o-harfe'] === undefined) return;
    this.schau = (dt) => { // Wer angeschaut wird, tritt vor und spielt für dich; gegen Ende kreisen alle und steigen auf
      const t = this.t - t0, w = cl((t - L) / 9), hoch = cl((t - L * 1.72) / 11), [baz, bel] = this.blick; dreh += dt * w * w * (16 + 60 * hoch); let mx = 0; for (const u of U) { u.jaz = u.az + dreh; u.jel = u.el + hoch * hoch * (78 - u.el); const d = this.winkel(u.jaz, u.jel), z = t < u.t ? 0 : cl((34 - d) / 16) * (1 - hoch); u.f += (z - u.f) * (1 - Math.exp(-dt * 3.2)); mx = Math.max(mx, u.f); }
      for (const u of U) { const an = cl((t - u.t) / 1.4), g = an * (1 + .9 * u.f) * (1 - .55 * mx * (1 - u.f)) * (1 - sinkt) * leise; u.r = 2.2 - 1.25 * u.f - .9 * hoch * (1 - hoch) * 2; if (Math.abs(g - u.g) > .004) { u.g = g; R.pegel(u.q, g, .06); } if (w > 0 || Math.abs(u.r - (u.lr || 0)) > .01) { u.lr = u.r; R.weg(u.q, [[0, u.jaz, u.jel, u.r], [.05, u.jaz, u.jel, u.r]], { neu: false }); } } K.akkord = t > 0 ? WALZER[Math.floor((t % L) / L * 32) % 32] : null; };
    await this.warte(4); leise = .35; await this.warte(.3); this.stimme(-8, 4, .8, { hall: .08 }); await this.rede('e3', 1.35, .1); leise = 1; await this.bis(() => this.t - t0 > L * 2 - .15); sinkt = 1; for (const u of U) { R.pegel(u.q, 0, .03); R.stopp(u.q, .1); } this.schau = null; K.singt = false; this.B.F?.welle(0, 0, 3, { v: 50, b: 6 }); this.funk?.tap('medium'); await this.warte(1.1);
    for (let i = 0; i < 6; i++) { R.quelle(UM + i, { art: 2, hall: .12 }); R.ort(UM + i, i * 60 - 150, 2, 2.2); R.pegel(UM + i, 0, 0); R.spiel(UM + i, 'applaus', { g: 1, loop: true, von: i / 7, tempo: .95 + i * .02 }); R.pegel(UM + i, .55, .5); } await this.warte(5.2); for (let i = 0; i < 6; i++) R.pegel(UM + i, 0, 1.4); await this.warte(2.2);
    this.stimme(0, 2, 1.1); await this.rede('e5', 1, .3); const k = [[0, 0, 1.1], [1.2, 40, 1.4], [3, 100, 2.2], [4.6, 146, 3.6]]; this.schritte(k, { g: .6 }); await this.warte(4.6); R.quelle(A, { hall: .5 }); R.ort(A, 146, -4, 3.6); R.spiel(A, 'tuer', { g: 1.6 }); await this.warte(6.5); this.ohr(-1, .135); await this.rede('e6', .034, 1.6);
  }
}
// Akkorde des Walzers, Takt für Takt, damit dein Mund die passenden Töne singt
const am = [57, 60, 64, 69], dm = [57, 62, 65, 69], e7 = [56, 59, 64, 68], F = [57, 60, 65, 69], C = [55, 60, 64, 67], G = [55, 59, 62, 67], em = [55, 59, 64, 67], WALZER = [am, am, dm, dm, e7, e7, am, am, F, F, C, C, dm, e7, am, e7, C, C, G, G, am, am, em, em, F, C, dm, am, e7, e7, am, am];
