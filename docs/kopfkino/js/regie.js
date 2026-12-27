// Regie: führt durch die Welten und hört dabei auf den Kopf. Gewartet wird auf Zeit, Gesten, Blick, Ruhe, Mund und Puls; die Szenen stehen in welt-*.js.
// Alle Lautstärken: g = 1 klingt aus einem Meter so laut wie die Stimme. Winkel in Grad (rechts und oben positiv), Abstände in Metern.
import { qv } from './sinne.js'; import { Antwort } from './antwort.js'; import { cl, GR, diff, ST, FU, D2, E2, F2, TR } from './rollen.js'; import friseur from './welt-friseur.js'; import haus from './welt-haus.js'; import tiefe from './welt-tiefe.js'; import licht from './welt-licht.js';
const WELTEN = { friseur, haus, tiefe, licht };
export { WELTEN };
class Stopp extends Error {} class Weiter extends Error {}
export class Regie {
  /** R: Raum, S: Sinne, B: Bühne, K: Klang (singt), M: gibt die Mundöffnung 0..1 */
  constructor(o) { Object.assign(this, o); this.an = false; this.w = new Set(); this.hoert = new Set(); this.t = 0; this.wild = 0; this.log = []; this.furcht = o.merk?.get('furcht', {}) || {}; this.ohne = new Set(); }
  // ---------- Zufall: gleicher Same, gleiche Nacht
  zufall() { let t = (this.same = (this.same + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  zu(a, b) { return a + this.zufall() * (b - a); } eins(l) { return l[Math.floor(this.zufall() * l.length)]; } seite() { return this.zufall() < .5 ? -1 : 1; } nr(n) { return Math.floor(this.zufall() * n); }
  darf(x) { return !this.ohne.has(x); }
  // ---------- Kopf
  get blick() { const f = qv(this.S.kopf(), [0, 1, 0]); return [Math.atan2(f[0], f[1]) / GR, Math.asin(cl(f[2], -1, 1)) / GR]; }
  winkel(az, el) { const f = qv(this.S.kopf(), [0, 1, 0]), a = az * GR, e = el * GR; return Math.acos(cl(f[0] * Math.sin(a) * Math.cos(e) + f[1] * Math.cos(a) * Math.cos(e) + f[2] * Math.sin(e), -1, 1)) / GR; }
  /** wartet, bis fn(dt) wahr ist; ergibt false, wenn die Zeit abläuft */
  bis(fn, sek = 1e9) { return new Promise((gut, nein) => { this.w.add({ fn, ende: this.t + sek, gut, nein }); }); }
  warte(s) { return s > 0 ? this.bis(() => false, s) : Promise.resolve(); }
  /** nächste Geste aus der Liste, oder '' */
  async geste(namen, sek) { let g = ''; const N = new Antwort(), h = (n) => { if (!g && namen.includes(n)) g = n; }; this.hoert.add(h); try { await this.bis(() => { const [az, el] = this.blick; h(N.gib(this.t, az, el, Math.asin(cl(qv(this.S.kopf(), [1, 0, 0])[2], -1, 1)) / GR)); return g; }, sek); } finally { this.hoert.delete(h); } return g; }
  /** Frage stellen und schon beim Ausreden auf Ja oder Nein achten */
  async frage(id, sek = 6, g = 1) { const d = this.sag(id, g), e = this.t + d + .15; await this.warte(d * .55); const a = await this.geste(['ja', 'nein'], d * .45 + sek); if (this.t < e) await this.warte(e - this.t); this.log.push('= ' + (a || 'still')); return a; }
  melde(n) { for (const h of this.hoert) h(n); }
  /** hält der Blick sek lang auf (az, el)? Für bis() */
  haelt(az, el, grad, sek) { let z = 0; return (dt) => { const [a, e] = typeof az === 'function' ? az() : [az, el]; z = this.winkel(a, e) < grad ? z + dt : Math.max(0, z - dt * .5); return z > sek; }; }
  // ---------- Stimme
  sag(id, g = 1, t = 0) { if (!this.worte) return .15; this.log.push('„' + id + '“'); return this.R.spiel(ST, 's-' + id, { g, t }); }
  async rede(id, g = 1, pause = .35) { await this.warte(this.sag(id, g) + (this.worte ? pause : Math.min(pause, .3))); }
  stimme(az, el, r, { mit = 0, hall = .3, wackel = .6, hz } = {}) { this.R.quelle(ST, { hall, mit, wackel }); this.R.ort(ST, az, el, r); if (hz) this.R.dumpf(ST, hz); this.wo = [az, r]; }
  /** Ohrnah hört die Stimme auf den Kopf und wandert mit */
  ohr(seite, r = .15) { this.stimme(seite * 97, -6, r, { mit: .93, hall: .05, wackel: .05 }); }
  /** Geflüstert, wenn erlaubt; sonst normal aus der Nähe */
  async raune(id, seite = 1, g = .042, pause = .4) { if (this.darf('fluestern')) this.ohr(seite); else { this.stimme(seite * 70, 0, .9); g = .8; } await this.rede(id, g, pause); }
  /** Wer spricht, läuft: k = [Zeit, az, r]. Schritte gehen am Boden mit */
  gang(k, o = {}) { const w = this.wo || [0, 1.2], n = [[0, w[0] + 0, w[1]]]; for (const [t, az, r] of k) n.push([t, n[n.length - 1][1] + diff(az, n[n.length - 1][1]), r]); this.R.quelle(ST, { hall: o.hall ?? .3, wackel: .4 }); if (o.hz) this.R.dumpf(ST, o.hz); this.R.weg(ST, n.map(([t, a, r]) => [t, a, 2, r])); const l = n[n.length - 1]; this.wo = [l[1], l[2]]; this.schritte(n, o); return l[0]; }
  schritte(k, { q = FU, was = 'schritt', n = 7, g = .5, takt = .56, hz, hall = .35, tempo = 1, el } = {}) {
    const R = this.R, L = k[k.length - 1][0], h = el === undefined ? -1.5 : null; R.quelle(q, { hall }); if (hz) R.dumpf(q, hz); R.weg(q, k.map(([t, az, r]) => (h ? [t, az, Math.atan2(h, r) / GR, Math.hypot(h, r)] : [t, az, el, r]))); let i = this.nr(n); for (let t = .05; t < L - .1; t += takt * this.zu(.93, 1.07)) { i = (i + 1 + this.nr(n - 2)) % n; R.spiel(q, was + i, { g: g * 1.8 * this.zu(.75, 1.1), tempo: tempo * this.zu(.96, 1.04), t: R.jetzt + t }); }
  }
  // ---------- Dinge
  /** einzelner Klang an einem Ort, auf der nächsten freien kurzen Quelle */
  wirf(name, az, el, r, { g = 1, hall = .3, mit = 0, nah = 1, tempo = 1, hz, t = 0, nach, an = 0, von = 0, art = 1 } = {}) { const R = this.R, q = (this.tq = TR + ((this.tq ?? 0) + 1) % 4), T = t ? R.jetzt + t : 0; R.quelle(q, { art, hall, mit, nah }, T); if (hz) R.dumpf(q, hz, T); if (nach) R.weg(q, [[0, az, el, r], ...nach], { t: T }); else R.ort(q, az, el, r, T); return R.spiel(q, name, { g, tempo, an, von, t: T ? T + .001 : 0 }); }
  /** fester Platz für eine Rolle oder Schleife */
  stell(q, name, az, el, r, { g = 1, hall = .3, mit = 0, nah = 1, tempo = 1, hz, wackel = 0, loop = false, an = 0, von = 0, art = 1, sanft } = {}) { const R = this.R; if (name) R.stopp(q, .06); R.quelle(q, { art, hall, mit, nah, wackel }); if (hz) R.dumpf(q, hz); R.ort(q, az, el, r); if (sanft) { R.pegel(q, 0, 0); R.pegel(q, 1, sanft); } return name ? R.spiel(q, name, { g, tempo, loop, an, von }) : 0; }
  /** Welche echten Orte klingen: { 'b-wald': .3 } oder mit Klangfarbe { 'b-wald': [.3, 900] }; alles andere verschwindet */
  umgebung(o, zeit = 1.5) { const R = this.R; for (const n in R.B) if (!(n in o)) R.ort1(n, 0, zeit); for (const n in o) { const [g, hz] = Array.isArray(o[n]) ? o[n] : [o[n], 20000]; R.ort1(n, g, zeit, hz); } }
  /** Unterbau im Kopf: tiefer Druck ohne Richtung */
  druck(name, g, hz = 90, tempo = 1) { this.R.quelle(F2, { art: 3, hall: 0 }); this.R.dumpf(F2, hz); return this.R.spiel(F2, name, { g, tempo }); }
  herzAn(g = .5, T = this.S.herz.T || .95) { if (this.herz) { this.herz.g = g; return; } this.R.quelle(E2, { art: 3, hall: 0 }); this.herz = { T, t0: this.R.jetzt, t: this.R.jetzt + T - ((this.S.herz.alt || 0) % T) + T, g, echt: !!this.S.herz.T && this.S.herz.da }; if (this.herz.echt) this.puls = 1; }
  herzAus() { this.herz = null; }
  /** Jemand atmet. Bei mit = 1 hängt er am Kopf */
  atmen(o) { this.at = o ? { t: this.R.jetzt + .2, T: 3.4, g: .05, q: D2, ...o } : null; if (o && o.az !== undefined) this.stell(this.at.q, null, o.az, o.el || 0, o.r, { mit: o.mit || 0, hall: o.hall ?? .04 }); }
  /** Licht folgt der Welt */
  licht(n) { this.B.stimmung?.(n); }
  /** Ein Schreck: spielt ihn und misst, wie sehr der Kopf zuckt. So lernt die Seite, was bei dir wirkt */
  reiz(name, az, tun) { if (!this.darf('schreck')) { tun(); this.zuck = 0; return; } const v = Math.max(.25, this.wild), s = Math.abs(diff(az, 180)) < 40 ? 'hinten' : diff(az, 0) < 0 ? 'links' : 'rechts'; tun(); this.funk?.tap('hard'); let m = 0; const e = this.t + 1.15, n = (dt) => { m = Math.max(m, Math.hypot(...this.S.r)); if (this.t < e) return false; const z = cl((m - v) / 2.5, 0, 1.5); this.zuck = z; this.furcht[s] = (this.furcht[s] ?? z) * .5 + z * .5; this.merk?.set('furcht', this.furcht); (this.gezuckt ??= []).push([name, s, z]); this.log.push(`! ${name} ${s} ${z.toFixed(2)}`); return true; }; this.bis(n, 3).catch(() => {}); }
  /** Der Kopf auf dem Bild zerspringt oder es blitzt. Ohne Schreckmomente bleibt beides aus */
  platzen(k) { if (this.darf('schreck')) this.B.platzen?.(k); } blitz(k) { if (this.darf('schreck')) this.B.blitz?.(k); }
  /** Von wo du dich am meisten erschreckst; beim ersten Mal Zufall */
  wund() { const F = this.furcht, k = ['links', 'rechts', 'hinten'].filter((s) => F[s] !== undefined); if (k.length < 3) { const fehlt = ['hinten', 'links', 'rechts'].filter((s) => F[s] === undefined); return { links: -100, rechts: 100, hinten: 178 }[this.eins(fehlt)]; } k.sort((a, b) => F[b] - F[a]); return { links: -100, rechts: 100, hinten: 178 }[this.zufall() < .75 ? k[0] : k[1]]; }

  // ---------- Ablauf
  /** rezept: { welt, stark 0..2, lang, ohne: [], worte, same } */
  async spiele(rezept) {
    if (this.an) await this.ende(); this.an = true; this.j = null; this.log.length = 0; this.gezuckt = []; this.puls = 0; this.notiz = {}; Object.assign(this, { stark: 1, lang: true, worte: true }, rezept, { ohne: new Set(rezept.ohne || []) }); this.same = (rezept.same ?? 1) | 0; const kette = rezept.welt === 'nacht' ? ['friseur', 'haus', 'tiefe', 'licht'] : [rezept.welt]; this.kette = kette;
    this.lauf = (async () => {
      const R = this.R; R.still(.05); R.gesamt(1); this.S.zentriere(); this.plan = kette.flatMap((w) => WELTEN[w].szenen.filter((s) => !s.nur || s.nur(this)).map((s) => ({ ...s, w }))); let sprung = false; for (this.i = 0; this.i < this.plan.length; this.i++) { const s = this.plan[this.i], naechste = kette[kette.indexOf(s.w) + 1], neu = this.w1 !== s.w; if (neu) { const alt = this.w1; this.w1 = s.w; await this.hol(s.w); this.erste = s.w === kette[0]; this.letzte = s.w === kette[kette.length - 1]; if (alt) setTimeout(() => { if (this.an && this.w1 === s.w) this.raeum(alt, s.w); }, 9000); } if (naechste) this.hol(naechste).catch(() => {}); this.log.push('# ' + s.w + ' ' + s.n); this.on.szene?.(this.i, this.plan.length, s.n); if (sprung) WELTEN[s.w].stand?.(this); sprung = false; try { await s.f(this); } catch (e) { if (!(e instanceof Weiter)) throw e; sprung = true; this.auf(); await new Promise((r) => setTimeout(r, 0)); await this.warte(.45); } }
    })(); let fertig = false; try { await this.lauf; fertig = true; } catch (e) { if (!(e instanceof Stopp)) { console.error(e); this.fehler = e; } } finally { this.an = false; this.w1 = null; this.auf(); this.R.stille(.8); this.w.clear(); this.licht(null); this.on.ende?.(fertig); }
  }
  /** Alles laden, was eine Welt braucht */
  hol(w) { const R = this.R, W = WELTEN[w]; return Promise.all(['gemein', w, ...W.teile].map((t) => R.lade(t))); }
  raeum(alt, neu) { const behalte = new Set(['gemein', neu, ...WELTEN[neu].teile, ...(this.kette[this.kette.indexOf(neu) + 1] ? [this.kette[this.kette.indexOf(neu) + 1], ...WELTEN[this.kette[this.kette.indexOf(neu) + 1]].teile] : [])]); for (const t of [alt, ...WELTEN[alt].teile]) if (!behalte.has(t)) this.R.entlade(t); }
  /** Bühne räumen */
  auf() { this.herz = null; this.at = null; this.schau = null; this.regen = null; this.K.singt = false; this.B.dunkelheit?.(0); this.R.still(.4); }
  weiter() { for (const w of [...this.w]) { this.w.delete(w); w.nein(new Weiter()); } }
  async ende() { if (!this.an) return; for (const w of [...this.w]) { this.w.delete(w); w.nein(new Stopp()); } await new Promise((r) => setTimeout(r, 30)); }

  /** einmal je Bild. Die Zeit kommt von der Audio-Uhr: Hält iOS den Ton an, wartet auch das Stück */
  bild() {
    if (!this.an) return; const R = this.R, S = this.S, j = R.jetzt, dt = cl(j - (this.j ?? j), 0, .5); this.j = j; this.t += dt; const w = Math.hypot(...S.r); this.wild = Math.max(w, this.wild * Math.exp(-dt * 6)); this.ruhe = w < .22 ? (this.ruhe || 0) + dt : w > .45 ? 0 : this.ruhe || 0; for (const x of [...this.w]) { let v; try { v = x.fn(dt); } catch (e) { this.w.delete(x); x.nein(e); continue; } if (v || this.t >= x.ende) { this.w.delete(x); x.gut(!!v); } }
    const T = R.jetzt, V = .3, h = this.herz; if (h) while (h.t < T + V) { const g = h.g * cl((h.t - h.t0) / 3); R.spiel(E2, 'herz0', { g, t: h.t }); R.spiel(E2, 'herz1', { g: g * .7, t: h.t + Math.min(.32, h.T * .36) }); if (h.ziel) h.T += (h.ziel - h.T) * .07; h.t += h.T; }
    const a = this.at; if (a) while (a.t < T + V) { a.n = (a.n ?? 0) + 1; const kl2 = a.n % 2 ? this.eins([0, 3]) : this.eins([4, 5]); R.spiel(a.q, 'atem' + kl2, { g: a.g * this.zu(.8, 1.1), tempo: (a.tempo || .92) * this.zu(.95, 1.05), t: a.t }); a.t += a.T / 2 * this.zu(.92, 1.08); }
    this.schau?.(dt);
  }
}
