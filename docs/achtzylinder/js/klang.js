// Verbindung zum Tonfaden. Nummern der Einstellungen wie in kern/motor.c
let kern; export const lade = async () => kern ??= Uint8Array.from(atob((await import('./kern.js')).KERN), c => c.charCodeAt(0));
export const NR = { gas: 0, bremse: 1, an: 2, modus: 3, gang: 4, ort: 5, raum: 6, kurbel: 7, klappe: 8, wolle: 9, kat: 10, kruemmer: 11, knall: 12, pruefN: 14, zeit: 15, x: 18, wirbel: 20, mx: 21, my: 22, mz: 23, dreh: 24, typ: 25, auto: 26, pegel: 27, strasse: 28, anlage: 29, faecher: 30, weite: 31, kerzen: 32, ausfall: 33, grenze: 34, hart: 35, druck: 36, ventil: 37, stumm: 38, bahn: 39, fahrer: 40, orgel: 41, belag: 42, solo: 43, lachgas: 44, pressluft: 45, schlupf: 46 };
// Feinheit: Rechenschritte je Tonwert, Körnung der Zellen, Aufwand gegenüber der dritten Stufe
export const STUFEN = [[1, 2.2, .64], [1, 1.5, .78], [1, 1, 1], [2, 1.5, 2.4], [2, 1, 3.3], [3, 1.15, 6.2], [4, 1.1, 10.9]];
const BAUEN = new Set(['kurbel', 'wolle', 'kat', 'kruemmer', 'anlage', 'faecher', 'weite', 'aufl', 'x', 'bau']); // davon hängt der Bauplan ab
export class Klang { // motor: { id, plan, bahn, n }, bauplan() liefert ihn nach jedem Umbau neu
  constructor(start, motor, bauplan) { this.w = { ...start }; this.motor = motor; this.bauplan = bauplan; this.mass = {}; }
  feld() { const f = new Float32Array(48); for (const k in this.w) if (k in NR) f[NR[k]] = this.w[k]; return f; }
  async messen() { // Wie schnell ist das Gerät? Danach richtet sich die Feinheit des Rohrnetzes
    const { id, plan, n } = this.motor, x = (await WebAssembly.instantiate(await lade(), {})).instance.exports, f = new Float32Array(x.memory.buffer, x.ein(), 48); f.set(this.feld()); f[NR.an] = 1; f[NR.modus] = 2; f[NR.pruefN] = n*.6; f[NR.gas] = 1; f[NR.raum] = 0;
    new Float32Array(x.memory.buffer, x.plan(), 4096).set(plan); x.start(48000, 1, 1); for (let i = 0; i < 40; i++) x.rechne(128); const t = performance.now(); for (let i = 0; i < 60; i++) x.rechne(128); const last = (performance.now() - t)/160; // Anteil eines Kerns bei der dritten Stufe
    let beste = 0; STUFEN.forEach((q, i) => { if (q[2]*last < .62) beste = i; }); this.mass[id] = { last, beste }; // Rest als Reserve gegen Knacken
  }
  async an() {
    if (this.ctx) { await this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ sampleRate: 48000, latencyHint: 'interactive' }); const bereit = this.ctx.resume();
    if (!this.mass[this.motor.id]) await this.messen();
    await this.ctx.audioWorklet.addModule(new URL('./werk.js', import.meta.url)); await bereit;
    this.knoten();
  }
  get last() { return this.mass[this.motor.id]?.last; } get beste() { return this.mass[this.motor.id]?.beste; } set beste(x) { this.mass[this.motor.id].beste = x; }
  async wechsel(motor, w) { // anderer Motor: neuer Kern, der alte blendet aus
    this.motor = motor; this.w = { ...w }; await lade(); if (this.k && !this.mass[motor.id]) await this.messen(); if (this.motor === motor && this.k) this.knoten();
  }
  nummer() { return this.fein < 0 ? this.beste : this.fein; } stufe() { return STUFEN[this.nummer()]; } anteil() { return this.last*this.stufe()[2]; }
  knoten() { // auch zum Wechsel der Rechengenauigkeit: neuer Kern, alter hört auf
    if (this.k) { const k = this.k, g = this.g; k.port.onmessage = null; g.gain.setTargetAtTime(0, this.ctx.currentTime, .012); setTimeout(() => { k.port.postMessage({ ende: 1 }); k.disconnect(); g.disconnect(); }, 90); }
    const { plan, bahn } = this.motor; this.k = new AudioWorkletNode(this.ctx, 'achtzylinder', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { kern, plan, bahn, ein: this.feld(), teil: this.stufe()[0], koernung: this.stufe()[1] } });
    this.k.port.onmessage = ({ data: d }) => { if (d.rohre) { this.rohre = d.rohre; this.beiRohren?.(); } else if (d.ueberlast) { if (this.fein < 0 && this.beste > 0) { this.beste--; this.knoten(); this.beiStufe?.(); } else this.beiKnacken?.(); } else this.beiBild?.(d); };
    this.k.onprocessorerror = () => this.beiFehler?.('Der Rechenkern ist stehen geblieben.');
    this.g = this.ctx.createGain(); this.k.connect(this.g).connect(this.ctx.destination);
  }
  setze(neu) {
    const e = []; let bau = false; for (const k in neu) { if (this.w[k] === neu[k]) continue; this.w[k] = neu[k]; if (BAUEN.has(k)) bau = true; if (k in NR) e.push([NR[k], +neu[k]]); }
    if (bau) { this.motor = this.bauplan(); this.k?.port.postMessage({ umbau: { ein: e, plan: this.motor.plan } }); } else if (e.length) this.k?.port.postMessage({ ein: e });
  }
  springe(neu, direkt = []) { const e = []; for (const k in neu) if (k in NR) { this.w[k] = neu[k]; e.push([NR[k], +neu[k]]); } this.k?.port.postMessage({ sprung: { ein: e, setze: direkt } }); }
  direkt(paare) { this.k?.port.postMessage({ setze: paare }); }
  schlafen(ja) { if (this.ctx) ja ? this.ctx.suspend() : this.ctx.resume(); }
}
