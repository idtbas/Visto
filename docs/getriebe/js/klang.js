import { K, SATZ } from './daten.js';
const RPM = 30/Math.PI;
export class Klang {
  constructor() { this.an = false; this.laut = .7; }
  async schalte() { // nur aus einem Tipp heraus aufrufen
    if (this.an) { this.an = false; this.ctx?.suspend(); return false; }
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('kein Ton'); this.ctx = new C({ latencyHint:'interactive' }); const start = this.ctx.resume();
      const url = new URL('./klangwerk.js', import.meta.url).href;
      try { await this.ctx.audioWorklet.addModule(url); } catch { const t = await (await fetch(url)).text(); await this.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([t], { type:'text/javascript' }))); }
      await start; this.n = new AudioWorkletNode(this.ctx, 'klangwerk', { numberOfInputs:0, outputChannelCount:[2] }); this.n.connect(this.ctx.destination);
    }
    await this.ctx.resume(); this.an = true; return true;
  }
  // Zustand der Simulation → Klangwerte. zeit: Zeitfaktor (Zeitlupe klingt tiefer und leiser)
  werte(a, zeit) {
    const v = a.v, w = Math.max(0, v[K.MOT])*zeit, m = a.motor, s = [];
    SATZ.forEach((q, i) => { const f = Math.abs(v[q.ks] - v[q.kc])*q.S/(2*Math.PI)*zeit, M = Math.abs(a.satz[i]); s.push(f, .0006*Math.sqrt(M)*Math.min(1, f/500)*(f > 5200 ? 5200/f : 1)); });
    const n = w*RPM, lad = Math.max(0, m.lade);
    return { w, last:m.an ? Math.max(0, Math.min(1.25, (m.p - .22)/1.5)) : 0, feuer:[0,3,1,4,2,5].map(i => m.an && m.feuer[i]), saetze:s, pf:n/60*11, pa:.0016*Math.sqrt(a.hyd.p/1e5)*Math.min(1, n/1500), tf:1900 + 5200*lad, ta:.004*lad*lad, v:a.auto.v*Math.sqrt(zeit), laut:this.laut*(zeit > .9 ? 1 : .35 + .6*zeit) };
  }
  bild(a, zeit) { if (this.an && this.n) this.n.port.postMessage(this.werte(a, zeit)); }
  still() { this.n?.port.postMessage({ w:0, last:0, feuer:[0,0,0,0,0,0], saetze:[0,0,0,0,0,0,0,0], pf:0, pa:0, tf:0, ta:0, v:0, laut:0 }); }
}
