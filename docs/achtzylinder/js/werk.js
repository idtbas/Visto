// Läuft im Tonfaden: rechnet den Motor in Echtzeit und schickt dem Bild ab und zu einen Zwischenstand
class Achtzylinder extends AudioWorkletProcessor {
  constructor(o) {
    super(); const q = o.processorOptions, x = this.x = new WebAssembly.Instance(new WebAssembly.Module(q.kern), {}).exports, b = x.memory.buffer;
    this.ein = new Float32Array(b, x.ein(), 32); this.ein.set(q.ein); x.start(sampleRate, q.teil, q.koernung);
    this.aus = new Float32Array(b, x.aus(), 256); this.info = new Float32Array(b, x.info(), 64);
    const k = new Int32Array(b, x.karte(), 97); this.rohre = Array.from(k.slice(1, 1 + 2*k[0])); this.port.postMessage({ rohre: this.rohre });
    this.n = 0; this.blende = 0; this.ziel = 1; this.umbau = null; this.lebt = true;
    this.port.onmessage = ({ data: d }) => {
      if (d.ein) for (const [i, w] of d.ein) this.ein[i] = w;
      if (d.umbau) { this.umbau = d.umbau; this.ziel = 0; }
      if (d.sprung) { this.sprung = d.sprung; this.ziel = 0; } // Ortswechsel: kurz ausblenden, umsetzen, einblenden
      if (d.setze) for (const [i, w] of d.setze) x.setze(i, w);
      if (d.ende) this.lebt = false;
    };
  }
  process(_, [aus]) {
    const L = aus[0], R = aus[1] || L, n = L.length;
    if (this.umbau && this.blende < .01) { for (const [i, w] of this.umbau) this.ein[i] = w; this.x.umbau(); this.umbau = null; this.pause = 14; }
    if (this.sprung && this.blende < .02) { for (const [i, w] of this.sprung.ein) this.ein[i] = w; for (const [i, w] of this.sprung.setze) this.x.setze(i, w); this.x.setze(7, 1); this.sprung = null; this.pause = 3; }
    const z = this.x.rechne(n), a = this.aus; let b = this.blende; if (this.pause > 0) { this.pause--; if (!this.pause) this.ziel = 1; }
    for (let i = 0; i < n; i++) { b += (this.ziel - b)*.0025; L[i] = a[2*i]*b; R[i] = a[2*i + 1]*b; }
    this.blende = b;
    if (++this.n % 6 === 0) { const p = new Float32Array(this.x.memory.buffer, this.x.druck(), z + 1).slice(); this.port.postMessage({ p, info: this.info.slice() }, [p.buffer]); }
    return this.lebt;
  }
}
registerProcessor('achtzylinder', Achtzylinder);
