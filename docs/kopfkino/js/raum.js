// Der Klangraum: lädt Klangmaschine, Ohren und Aufnahmen und gibt Befehle an den Audio-Faden. Winkel in Grad (rechts und oben positiv), Abstände in Metern.
const D = './klang/', hol = async (f, art = 'arrayBuffer') => { const r = await fetch(D + f); if (!r.ok) throw new Error(f); return r[art](); };
export const RAEUME = { // Wände (x0, x1, y0, y1, z0, z1), Spiegelung, Dämpfung, frühe, späte Anteile, Nachhall tief/hoch in s, Größe
  zimmer: [-2.3, 2.9, -2.8, 3.4, -1.45, 1.25, .6, .5, .75, .13, .5, .3, .8], salon: [-1.9, 2.3, -2.2, 2.6, -1.4, 1.4, .74, .25, .8, .17, .75, .5, .85], draussen: [-60, 60, -60, 60, -1.6, 90, .32, .6, .9, .035, 1.1, .5, 1.5], halle: [-8, 8, -9, 11, -1.7, 10, .72, .35, .9, .26, 3.2, 1.6, 1.75], saal: [-9, 10, -12, 13, -1.7, 11, .66, .4, .8, .2, 2.5, 1.4, 1.6], musik: [-3.4, 4, -4, 5, -1.5, 2.4, .55, .5, .6, .14, 1.5, .8, 1.2],
};
export class Raum {
  constructor() { this.da = []; this.L = {}; this.nr = {}; this.dauer = {}; this.art = []; this.kopfW = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; }
  /** Direkt aus einem Fingertipp aufrufen: iOS gibt den Ton sonst nicht frei */
  start() {
    if (!this.ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} const C = window.AudioContext || window.webkitAudioContext; if (!C || !window.AudioWorkletNode) return Promise.reject(new Error('alt')); this.ac = new C({ latencyHint: 'interactive', sampleRate: 48000 }); }
    const w = this.ac.resume(); this.bereit ??= this.bau().catch((e) => { this.bereit = null; throw e; }); return Promise.all([Promise.race([w, new Promise((r) => setTimeout(r, 1500))]), this.bereit]);
  }
  async bau() {
    const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); const [modul, ohren, kopf, V] = await Promise.all([hol(simd ? 'raum.wasm' : 'raum-alt.wasm'), hol('ohren.bin'), hol('ohren.json', 'json'), hol('inhalt.json', 'json'), this.ac.audioWorklet.addModule('./js/raum-werk.js')]); this.V = V;
    const k = (this.k = new AudioWorkletNode(this.ac, 'kopfkino-raum', { numberOfInputs: 12, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 1, channelCountMode: 'explicit', processorOptions: { modul, ohren, kopf } })); k.onprocessorerror = (e) => console.error('Klang', e); k.port.onmessage = ({ data }) => { if (data.da) this.da = data.da; if (data.geladen) this.L[data.geladen]?.fertig?.(); }; this.raum('zimmer');
  }
  /** Aufnahmen laden: 'geraeusch', 'stimme' oder 'orch' */
  lade(teil, on) { return ((this.L[teil] ??= {}).p ??= this.lade1(teil, on).catch((e) => { this.L[teil] = null; throw e; })); }
  async lade1(teil, on) {
    const fertig = new Promise((r) => (this.L[teil].fertig = r)), clips = [], pcm = (d, a, n) => { const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = Math.max(-32768, Math.min(32767, (d[a + i] || 0) * 32767)); return o; }, nimm = (n, x, fs) => { this.nr[n] = this.anz = (this.anz ?? -1) + 1; this.dauer[n] = x.length / fs; clips.push([this.nr[n], x]); }, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, dek = async (f, fs) => { const b = await hol(f), c = new OC(1, 1, fs); return new Promise((g, s) => { const p = c.decodeAudioData(b, g, s); p?.then?.(g, s); }); };
    if (teil === 'orch') { const N = ['harfe', 'bass', 'floete', 'klarinette', 'cello', 'pauke', 'geige', 'glocken'], l = this.V.schleife, X = 4800 / 32000; for (const n of N) { const a = await dek(`o-${n}.mp3`, 32000); nimm('o-' + n, pcm(a.getChannelData(0), 3200, Math.round((l + X) * 32000)), 32000); on?.(clips.length / N.length); } } else { const a = await dek(teil + '.mp3', 48000), d = a.getChannelData(0); for (const n in this.V[teil]) { const [t, l] = this.V[teil][n]; nimm(teil === 'stimme' ? 's-' + n : n.replace('*', ''), pcm(d, Math.round((t - .006) * 48000), Math.round((l + .05) * 48000)), 48000); } }
    this.k.port.postMessage({ clips, k: teil }, clips.map((c) => c[1].buffer)); await fertig;
  }
  get jetzt() { return this.ac.currentTime; }
  tu(a, i, v, t = 0, k = 1) { this.k?.port.postMessage({ tu: [{ a, i, v, t, k }] }); }
  quelle(i, { art = 1, ein = -1, hall = .3, nah = 1, mit = 0, wackel = 0 } = {}, t) { this.art[i] = art; this.tu('quelle', i, [art, ein, hall, nah, mit, wackel], t); }
  ort(i, az, el, r, t) { this.tu('ort', i, [az, el, r], t); }
  /** keys: [Zeit, az, el, r, Pegel?, Tempo?]. ab: vom jetzigen Ort aus weiter */
  weg(i, keys, { loop = false, ab = false, neu = !ab, t = 0 } = {}) { this.tu('weg', i, { keys, loop, ab, neu }, t); }
  spiel(i, n, { g = 1, tempo = 1, loop = false, von = 0, an = 0, t = 0 } = {}) { if (this.nr[n] === undefined) return 0; this.tu('spiel', i, [this.nr[n], tempo * (n.startsWith('o-') ? 32 / 48 : 1), g, loop ? 1 : 0, von, an], t); return this.dauer[n] / tempo; }
  pegel(i, g, zeit = .05, t) { this.tu('pegel', i, [g, zeit], t); } tempo(i, r, t) { this.tu('tempo', i, [r], t); } stopp(i, zeit = .05, t) { this.tu('stopp', i, [zeit], t); } hall(i, h, t) { this.tu('hall', i, [h], t); } dumpf(i, hz, t) { this.tu('dumpf', i, [hz], t); } mit(i, m, t) { this.tu('mit', i, [m], t); }
  raum(n) { this.name = n; this.tu('raum', 0, RAEUME[n]); } gesamt(g, zeit = .08) { this.tu('gesamt', 0, [g, zeit]); }
  /** alles Geplante der Bühne verwerfen, Quellen ausblenden */
  still(zeit = .25, von = 12, bis = 32) { this.k?.port.postMessage({ leer: 1 }); this.tu('aus', 0, [von, bis, zeit]); }
  /** Haltung nach jedem Messwert. pods: Bluetooth hinkt hinterher, das wird vorausgerechnet */
  kopf(S, pods, p) { if (!this.k || !S.r) return; const W = this.kopfW; W.pop(); W.unshift([...S.r]); const l = this.ac.outputLatency || 0; this.k.port.postMessage({ kopf: { q: S.kopf(), w: W.map((w) => [...w]), p, alt: S.seit || 0, vor: (pods ? Math.max(l, .15) + .02 : Math.max(l, .02)) } }); }
}
