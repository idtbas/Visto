// Prüft den Klang rechnerisch: Grundton = halbe Zündfolge je Umdrehung × Drehzahl, keine Übersteuerung, kein NaN
import fs from 'fs'; import { Antrieb } from '../js/antrieb.js'; import { Klang } from '../js/klang.js';
const FS = 48000; let Kl; globalThis.sampleRate = FS; globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } }; globalThis.registerProcessor = (_, c) => { Kl = c; }; await import('../js/klangwerk.js');
const goertzel = (x, f) => { let a = 0, b = 0; x.forEach((v, i) => { const h = .5 - .5*Math.cos(2*Math.PI*i/x.length); a += v*h*Math.cos(2*Math.PI*f*i/FS); b += v*h*Math.sin(2*Math.PI*f*i/FS); }); return 4*Math.hypot(a, b)/x.length; };
let schlecht = 0; const wav = process.argv[2]; const alles = [];
const a = new Antrieb(); a.tcu.waehle('D'); const kl = new Klang(), k = new Kl(); let t = 0;
const lauf = (s, gas) => { const x = []; a.gas = gas; for (let i = 0; i < s*375; i++) { t += 128/FS; while (a.t < t) a.schritt(); k.port.onmessage({ data:kl.werte(a, 1) }); const L = new Float32Array(128); k.process([], [[L]]); for (const v of L) x.push(v); } for (const v of x) alles.push(v); return x; };
for (const [name, s, gas] of [['Leerlauf', 1.5, 0], ['Volllast', 5, 1], ['Teillast', 3, .2]]) {
  const x = lauf(s, gas), e = x.slice(-8192), n = a.drehzahl(0), f = n/20, sp = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), eff = Math.sqrt(e.reduce((q, v) => q + v*v, 0)/e.length), g = Math.max(...[-2,-1,0,1,2].map(d => goertzel(e, f*(1 + d*.01)))), neb = goertzel(e, f*1.37);
  const ok = !x.some(v => !isFinite(v)) && sp < .98 && g > 2.5*neb && eff > .004; if (!ok) schlecht++; console.log(ok ? 'gut     ' : 'SCHLECHT', name, `n ${n.toFixed(0)}  Grundton ${f.toFixed(0)} Hz ${g.toFixed(4)} (daneben ${neb.toFixed(4)})  Spitze ${sp.toFixed(2)}  Effektivwert ${eff.toFixed(3)}`);
}
if (wav) { const b = Buffer.alloc(44 + alles.length*2); b.write('RIFF', 0); b.writeUInt32LE(36 + alles.length*2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(FS, 24); b.writeUInt32LE(FS*2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(alles.length*2, 40); alles.forEach((v, i) => b.writeInt16LE(Math.round(v*32000), 44 + i*2)); fs.writeFileSync(wav, b); }
process.exit(schlecht ? 1 : 0);
