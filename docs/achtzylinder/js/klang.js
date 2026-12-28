// Verbindung zum Tonfaden. Nummern der Einstellungen wie in kern/motor.c
import { KERN } from './kern.js';
export const NR = { gas: 0, bremse: 1, an: 2, modus: 3, gang: 4, ort: 5, raum: 6, kurbel: 7, klappe: 8, wolle: 9, kat: 10, kruemmer: 11, knall: 12, pruefN: 14, zeit: 15, x: 18, wirbel: 20, mx: 21, my: 22, mz: 23, dreh: 24, typ: 25, auto: 26, pegel: 27, strasse: 28 };
const BAUEN = new Set(['kurbel', 'wolle', 'kat', 'kruemmer']);
export const bytes = Uint8Array.from(atob(KERN), c => c.charCodeAt(0));
export class Klang {
  constructor(start) { this.w = { ...start }; this.beiBild = null; }
  feld() { const f = new Float32Array(32); for (const k in this.w) if (k in NR) f[NR[k]] = this.w[k]; return f; }
  async messen() { // Wie schnell ist das Gerät? Danach richtet sich die Feinheit des Rohrnetzes
    const x = (await WebAssembly.instantiate(bytes, {})).instance.exports, f = new Float32Array(x.memory.buffer, x.ein(), 32); f.set(this.feld()); f[NR.an] = 1; f[NR.modus] = 2; f[NR.pruefN] = 5000; f[NR.gas] = 1;
    x.start(48000, 1, 1); for (let i = 0; i < 40; i++) x.rechne(128); const t = performance.now(); for (let i = 0; i < 60; i++) x.rechne(128); this.last = (performance.now() - t)/160; // Anteil eines Kerns
    this.stufe = this.last < .55 ? [1, 1] : this.last < .8 ? [1, 1.5] : [1, 2.2]; return this.last;
  }
  async an() {
    if (this.ctx) { await this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ sampleRate: 48000, latencyHint: 'interactive' }); const bereit = this.ctx.resume();
    if (!this.stufe) await this.messen();
    await this.ctx.audioWorklet.addModule(new URL('./werk.js', import.meta.url)); await bereit;
    this.knoten();
  }
  knoten() { // auch zum Wechsel der Rechengenauigkeit: neuer Kern, alter hört auf
    if (this.k) { this.k.port.postMessage({ ende: 1 }); this.k.port.onmessage = null; this.k.disconnect(); }
    this.k = new AudioWorkletNode(this.ctx, 'achtzylinder', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { kern: bytes, ein: this.feld(), teil: this.fein ? 2 : this.stufe[0], koernung: this.fein ? 1.4 : this.stufe[1] } });
    this.k.port.onmessage = ({ data: d }) => { if (d.rohre) this.rohre = d.rohre; else this.beiBild?.(d); };
    this.k.onprocessorerror = () => this.beiFehler?.('Der Rechenkern ist stehen geblieben.');
    this.k.connect(this.ctx.destination);
  }
  setze(neu) {
    const e = [], u = []; for (const k in neu) { if (this.w[k] === neu[k]) continue; this.w[k] = neu[k]; if (k in NR) (BAUEN.has(k) ? u : e).push([NR[k], +neu[k]]); }
    if (e.length) this.k?.port.postMessage({ ein: e }); if (u.length) this.k?.port.postMessage({ umbau: [...BAUEN].map(k => [NR[k], +this.w[k]]) });
  }
  springe(neu, direkt = []) { const e = []; for (const k in neu) if (k in NR) { this.w[k] = neu[k]; e.push([NR[k], +neu[k]]); } this.k?.port.postMessage({ sprung: { ein: e, setze: direkt } }); }
  direkt(paare) { this.k?.port.postMessage({ setze: paare }); }
  schlafen(ja) { if (this.ctx) ja ? this.ctx.suspend() : this.ctx.resume(); }
}
