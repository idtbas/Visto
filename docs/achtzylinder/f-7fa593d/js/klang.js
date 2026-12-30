// Verbindung zum Tonfaden. Nummern der Einstellungen wie in kern/motor.c
import { KOPF } from './bauplan.js'; import { EI } from './strom.js'; const KASTEN = KOPF.length, AUFL = KOPF.indexOf('aufl');
const kerne = []; export const lade = async strom => kerne[+!!strom] ??= Uint8Array.from(atob((await (strom ? import('./kernstrom.js') : import('./kern.js'))).KERN), c => c.charCodeAt(0)); // zwei Kerne: Verbrenner und elektrischer Antrieb
export const NR = { gas: 0, bremse: 1, an: 2, modus: 3, gang: 4, ort: 5, raum: 6, kurbel: 7, klappe: 8, wolle: 9, kat: 10, kruemmer: 11, knall: 12, pruefN: 14, zeit: 15, giess: 16, x: 18, wirbel: 20, mx: 21, my: 22, mz: 23, dreh: 24, typ: 25, auto: 26, pegel: 27, strasse: 28, anlage: 29, faecher: 30, weite: 31, kerzen: 32, ausfall: 33, grenze: 34, hart: 35, druck: 36, ventil: 37, stumm: 38, bahn: 39, fahrer: 40, orgel: 41, belag: 42, solo: 43, lachgas: 44, pressluft: 45, schlupf: 46, stoffe: 47 };
// Feinheit: Rechenschritte je Tonwert, Körnung der Zellen, Aufwand gegenüber der dritten Stufe
export const STUFEN = [[1, 2.2, .64], [1, 1.5, .78], [1, 1, 1], [2, 1.5, 2.4], [2, 1, 3.3], [3, 1.15, 6.2], [4, 1.1, 10.9]];
const BAUEN = new Set(['kurbel', 'wolle', 'kat', 'kruemmer', 'anlage', 'faecher', 'weite', 'aufl', 'x']); // davon hängt der Bauplan ab
const gleicheRohre = (a, b) => { if (a.length !== b.length || a[0] !== b[0] || a[AUFL] !== b[AUFL]) return false; for (let i = KASTEN; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
export class Klang { // motor: { id, plan, bahn, n }, bauplan() liefert ihn nach jedem Umbau neu
  constructor(start, motor, bauplan) { this.w = { ...start }; this.motor = motor; this.bauplan = bauplan; this.mass = {}; }
  feld() { const f = new Float32Array(48); for (const k in this.w) if (k in NR) f[NR[k]] = this.w[k]; return f; }
  async messen() { // Wie schnell ist das Gerät? Danach richtet sich die Feinheit des Rohrnetzes
    const { id, plan, n } = this.motor, x = (await WebAssembly.instantiate(await lade(this.motor.strom), {})).instance.exports, f = new Float32Array(x.memory.buffer, x.ein(), 48); f.set(this.feld()); f[NR.an] = 1; f[NR.modus] = 2; f[NR.pruefN] = n*.6; f[NR.gas] = 1; f[NR.raum] = 0; f[NR.stoffe] = 0; f[NR.giess] = 0;
    new Float32Array(x.memory.buffer, x.plan(), 4096).set(plan); x.start(48000, 1, 1); for (let i = 0; i < 40; i++) x.rechne(128); const t = performance.now(); for (let i = 0; i < 60; i++) x.rechne(128); const last = (performance.now() - t)/160; // Anteil eines Kerns bei der dritten Stufe
    let beste = 0; STUFEN.forEach((q, i) => { if (q[2]*last < .62) beste = i; }); this.mass[id] = { last, beste }; // Rest als Reserve gegen Knacken
  }
  async an() {
    if (this.ctx) { await this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ sampleRate: 48000, latencyHint: 'interactive' }); const bereit = this.ctx.resume();
    await lade(this.motor.strom); if (!this.mass[this.motor.id]) await this.messen();
    await this.ctx.audioWorklet.addModule(new URL('./werk.js', import.meta.url)); await bereit;
    this.knoten();
  }
  get last() { return this.mass[this.motor.id]?.last; } get beste() { return this.mass[this.motor.id]?.beste; } set beste(x) { this.mass[this.motor.id].beste = x; }
  async wechsel(motor, w, vorrat) { // anderer Motor: neuer Kern, der alte blendet aus
    this.motor = motor; this.w = { ...w }; this.vorrat = vorrat; if (this.k) this.k.port.onmessage = null; await lade(motor.strom); if (this.k && !this.mass[motor.id]) await this.messen(); this.stand = null; if (this.motor === motor && this.k) this.knoten();
  }
  // Der elektrische Kern rechnet immer gleich fein
  nummer() { return this.motor.strom ? 2 : this.fein < 0 ? this.beste : this.fein; } stufe() { return STUFEN[this.nummer()]; } anteil() { return this.last*this.stufe()[2]; }
  knoten() { // auch zum Wechsel der Rechengenauigkeit: neuer Kern, alter hört auf. Läuft der Motor, macht der neue Kern bei gleicher Drehzahl, gleichem Tempo und am selben Ort weiter
    const I = this.stand, weiter = I && this.w.an && (this.motor.strom ? I[EI.bereit] > .5 : I[0] > 300) ? [[1, I[0]], [3, 0], [5, 0], [2, I[3]], [4, Math.max(1, I[2])], ...(this.w.bahn ? [[8, I[47]]] : [])] : null, stoff = this.w.stoffe ? I ? Array.from({ length: 23 }, (_, k) => [20 + k, I[208 + k]]) : this.vorrat?.map((v, k) => [20 + k, v]) : null; this.stand = null; // Was in Tank, Wanne und Kühler ist, nimmt der neue Kern mit
    if (this.k) { const k = this.k, g = this.g; k.port.onmessage = null; g.gain.setTargetAtTime(0, this.ctx.currentTime, .012); setTimeout(() => { k.port.postMessage({ ende: 1 }); k.disconnect(); g.disconnect(); }, 90); }
    const { plan, bahn } = this.motor; this.drin = plan; this.k = new AudioWorkletNode(this.ctx, 'achtzylinder', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { kern: kerne[+!!this.motor.strom], plan, bahn, ein: this.feld(), teil: this.stufe()[0], koernung: this.stufe()[1], mont: this.mont, kf: this.kf } });
    this.k.port.onmessage = ({ data: d }) => { if (d.rohre) { this.rohre = d.rohre; this.beiRohren?.(); } else if (d.ueberlast) { if (this.fein < 0 && this.beste > 0 && !this.motor.strom) { this.beste--; this.knoten(); this.beiStufe?.(); } else this.beiKnacken?.(); } else { this.stand = d.info; this.beiBild?.(d); } };
    this.k.onprocessorerror = () => this.beiFehler?.('Der Rechenkern ist stehen geblieben.');
    this.g = this.ctx.createGain(); this.k.connect(this.g).connect(this.ctx.destination); if (stoff) this.direkt(stoff); if (weiter) this.direkt(weiter);
  }
  setze(neu) {
    const e = []; let bau = false; for (const k in neu) { if (this.w[k] === neu[k]) continue; this.w[k] = neu[k]; if (BAUEN.has(k)) bau = true; if (k in NR) e.push([NR[k], +neu[k]]); }
    if (bau) this.umbaue(this.bauplan(), false, e); else if (e.length) this.k?.port.postMessage({ ein: e });
  }
  umbaue(motor, zieht = false, ein = []) { // gleiche Rohre: neue Zahlen ohne Lücke; andere Rohre: kurz ausblenden, beim Ziehen am Regler erst am Schluss
    this.motor = motor; if (!this.k) return; const da = this.drin; if (da && da.length === motor.plan.length && da.every((x, i) => x === motor.plan[i])) { if (ein.length) this.k.port.postMessage({ ein }); return; }
    const sanft = da && gleicheRohre(da, motor.plan); if (!sanft && zieht) return; this.drin = motor.plan; this.k.port.postMessage({ [sanft ? 'zahlen' : 'umbau']: { ein, plan: motor.plan } }); if (sanft) this.beiRohren?.();
  }
  springe(neu, direkt = []) { const e = []; for (const k in neu) if (k in NR) { this.w[k] = neu[k]; e.push([NR[k], +neu[k]]); } this.k?.port.postMessage({ sprung: { ein: e, setze: direkt } }); }
  montiere(feld) { this.mont = feld; this.k?.port.postMessage({ mont: feld }); } // was fehlt, lose ist oder falsch steckt
  kennfeld(feld) { this.kf = feld; this.k?.port.postMessage({ kf: feld }); } // Zündung und Gemisch über Drehzahl und Füllung
  direkt(paare) { this.k?.port.postMessage({ setze: paare }); }
  schlafen(ja) { if (this.ctx) ja ? this.ctx.suspend() : this.ctx.resume(); }
}
