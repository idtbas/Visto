// Prüfstandslauf: zieht den Motor im Rechenkern bei Vollgas durch das Drehzahlband und misst das Drehmoment. Läuft in einem eigenen Faden
import { NR } from './klang.js';
export const STUFEN = 32;
export async function messe(kern, { plan, ein, von, bis, mont, kf }, atmen, melde) { // plan und ein wie im Tonfaden; liefert je Stufe [Drehzahl, Nm]
  const x = (await WebAssembly.instantiate(kern, {})).exports, b = x.memory.buffer, f = new Float32Array(b, x.ein(), 48), info = new Float32Array(b, x.info(), 128); f.set(ein);
  for (const [k, w] of Object.entries({ modus: 2, gas: 1, bremse: 0, an: 1, ort: 5, zeit: 1, orgel: 0, bahn: 0, grenze: 30000, pruefN: von, solo: 0, stumm: 0, stoffe: 0, giess: 0 })) f[NR[k]] = w;
  new Float32Array(b, x.plan(), 4096).set(plan); if (mont) new Float32Array(b, x.montage(), 320).set(mont); if (kf) new Float32Array(b, x.kennfeld(), 256).set(kf); x.start(48000, 1, 2.2); x.setze(5, 0); x.setze(3, 0); x.setze(1, von); const warm = 260, N = 1900, S = new Float64Array(STUFEN), Z = new Float64Array(STUFEN), schritt = (bis - von)/STUFEN;
  for (let i = -warm; i < N; i++) { if (i >= 0) { const n = von + (bis - von)*(i + .5)/N; f[NR.pruefN] = n; } x.rechne(128); if (i >= 0) { const k = Math.min(STUFEN - 1, Math.max(0, Math.floor((info[0] - von)/schritt))); S[k] += info[4]; Z[k]++; } if (!(i & 31)) { if (await atmen(Math.max(0, i)/N)) return null; if (!(i & 127) && i > 0) melde?.(fertig(S, Z, von, schritt)); } }
  return { punkte: fertig(S, Z, von, schritt), notaus: info[31], klopfer: info[114] };
}
const fertig = (S, Z, von, schritt) => { const r = []; for (let k = 0; k < STUFEN; k++) if (Z[k]) r.push([von + (k + .5)*schritt, S[k]/Z[k]]); return r.map(([n, m], i) => [n, i && i < r.length - 1 ? (r[i-1][1] + 2*m + r[i+1][1])/4 : m]); };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let kern, auftrag = 0; const pause = new MessageChannel(), naechstes = () => new Promise(f => { pause.port1.onmessage = f; pause.port2.postMessage(0); });
  self.onmessage = async ({ data: d }) => { if (d.kern) { kern = new WebAssembly.Module(d.kern); return; } const nr = auftrag = d.nr, a = await messe(kern, d, async () => { await naechstes(); return nr !== auftrag; }, punkte => self.postMessage({ nr, punkte })); if (a && nr === auftrag) self.postMessage({ nr, ...a, fertig: 1 }); }; }
