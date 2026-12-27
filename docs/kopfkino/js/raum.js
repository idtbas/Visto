// Der Klangraum: lädt Klangmaschine, Ohren, Aufnahmen und echte Orte und gibt Befehle an den Audio-Faden. Winkel in Grad (rechts und oben positiv), Abstände in Metern.
const D = './klang/', hol = async (f, art = 'arrayBuffer') => { const r = await fetch(D + f); if (!r.ok) throw new Error(f); return r[art](); };
export const RAEUME = { // Wände (x0, x1, y0, y1, z0, z1), Spiegelung, Dämpfung, frühe, späte Anteile, Nachhall tief/hoch in s, Größe, dazu echte Kirche
  zimmer: [-2.3, 2.9, -2.8, 3.4, -1.45, 1.25, .6, .5, .75, .13, .5, .3, .8], salon: [-1.9, 2.3, -2.2, 2.6, -1.4, 1.4, .74, .25, .8, .17, .75, .5, .85], draussen: [-60, 60, -60, 60, -1.6, 90, .32, .6, .9, .035, 1.1, .5, 1.5], musik: [-3.4, 4, -4, 5, -1.5, 2.4, .55, .5, .6, .14, 1.5, .8, 1.2],
  flur: [-1.2, 1.1, -7, 9, -1.55, 1.7, .72, .45, .8, .2, 1.2, .55, 1, .1], leer: [-2.6, 2.2, -4, 4.4, -1.55, 1.9, .78, .4, .8, .24, 1.7, .8, 1.15, .16], sarg: [-.34, .34, -.32, .42, -1.2, .28, .82, .55, 1, .1, .12, .06, .3], nichts: [-90, 90, -90, 90, -90, 90, 0, .5, 0, 0, .1, .1, 1],
  boot: [-1.15, 1.2, -4, 3.2, -1.15, 1.1, .84, .22, .85, .19, .75, .42, .62], wasser: [-90, 90, -90, 90, -40, 60, .3, .7, .4, .02, 2, .6, 1.8, .85], wald: [-60, 60, -60, 60, -1.6, 90, .3, .75, .8, .05, 1.3, .35, 1.75], saal: [-9, 10, -12, 13, -1.7, 11, .66, .4, .8, .1, 2.5, 1.4, 1.6, .5],
};
export const LAUT = { stimme: 1, geraeusch: 1, musik: 1, koerper: 1 };
const gruppe = (n) => (n.startsWith('s-') || n.startsWith('ich-') ? 'stimme' : n.startsWith('o-') || n.startsWith('dose') ? 'musik' : /^(herz|atem|puste|luft)/.test(n) ? 'koerper' : 'geraeusch');
/** Aufnahmen, die im Verzeichnis einen Faktor tragen, sind bei g = 1 in einem Meter Abstand alle gleich laut wie die Stimme */
export class Raum {
  constructor() { this.da = []; this.L = {}; this.nr = {}; this.dauer = {}; this.fak = {}; this.art = []; this.kopfW = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.laut = { ...LAUT }; this.lage = 1; this.B = {}; this.betten = {}; }
  /** Direkt aus einem Fingertipp aufrufen: iOS gibt den Ton sonst nicht frei */
  start() {
    if (!this.ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} const C = window.AudioContext || window.webkitAudioContext; if (!C || !window.AudioWorkletNode) return Promise.reject(new Error('alt')); this.ac = new C({ latencyHint: 'interactive', sampleRate: 48000 }); }
    const w = this.ac.resume(); this.bereit ??= this.bau().catch((e) => { this.bereit = null; throw e; }); return Promise.all([Promise.race([w, new Promise((r) => setTimeout(r, 1500))]), this.bereit]);
  }
  async bau() {
    const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); const [modul, ohren, kopf, V] = await Promise.all([hol(simd ? 'raum.wasm' : 'raum-alt.wasm'), hol('ohren.bin'), hol('ohren.json', 'json'), hol('inhalt.json', 'json'), this.ac.audioWorklet.addModule('./js/raum-werk.js')]); this.V = V; this.O = { roh: new Int16Array(ohren), kopf }; const a = this.ac;
    const k = (this.k = new AudioWorkletNode(a, 'kopfkino-raum', { numberOfInputs: 12, numberOfOutputs: 2, outputChannelCount: [2, 1], channelCount: 1, channelCountMode: 'explicit', processorOptions: { modul, ohren, kopf } })); k.onprocessorerror = (e) => console.error('Klang', e); k.port.onmessage = ({ data }) => { if (data.da) this.da = data.da; if (data.geladen) this.L[data.geladen]?.fertig?.(); };
    // Echte Orte: vier Kanäle laufen am Hauptklang vorbei zum zweiten Baustein, der sie mit dem Kopf dreht
    this.bett = new AudioWorkletNode(a, 'kopfkino-bett', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [2], channelInterpretation: 'discrete' }); this.bus = this.vier(1); this.bus.connect(this.bett, 0, 0); this.bett.connect(a.destination); this.kG = a.createGain(); this.kG.gain.value = 0; k.connect(this.kG, 1); this.raum('zimmer'); if (this.ohrW) this.ohren(...this.ohrW);
  }
  vier(g) { const n = this.ac.createGain(); n.gain.value = g; n.channelCount = 4; n.channelCountMode = 'explicit'; n.channelInterpretation = 'discrete'; return n; }
  async dek(f, fs = 48000) { const b = typeof f === 'string' ? await hol(f) : f, C = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new C(1, 1, fs); return new Promise((g, s) => { const p = c.decodeAudioData(b, g, s); p?.then?.(g, s); }); }
  /** Aufnahmen laden: Paket aus inhalt.json, 'orch' (Orchester), 'b-…' (Ort) oder 'kirche' (Nachhall) */
  lade(teil, on) { return ((this.L[teil] ??= {}).p ??= (teil.startsWith('b-') ? this.ladeOrt(teil) : teil === 'kirche' ? this.ladeKirche() : this.lade1(teil, on)).catch((e) => { this.L[teil] = null; throw e; })); }
  async ladeOrt(n) { const [x, y] = await Promise.all(['a', 'b'].map((k) => this.dek(`${n}-${k}.mp3`))), l = Math.min(x.length, y.length), b = this.ac.createBuffer(4, l, 48000); [x, y].forEach((q, i) => { for (let c = 0; c < 2; c++) b.copyToChannel(q.getChannelData(c).subarray(0, l), i * 2 + c); }); this.betten[n] = b; }
  async ladeKirche() { const a = this.ac, L = await Promise.all(['a', 'b'].map((k) => this.dek(`r-kirche-${k}.mp3`))), d = L[0].getChannelData(0); let m = 0, i = 0; for (const v of d) m = Math.max(m, Math.abs(v)); while (Math.abs(d[i]) < m * .01) i++; i = Math.max(0, i - 20); const f = this.V.kirche, g = a.createChannelMerger(4); g.connect(this.bus); L.forEach((x, j) => { const b = a.createBuffer(2, x.length - i, 48000); for (let c = 0; c < 2; c++) { const q = x.getChannelData(c).slice(i); for (let n = 0; n < q.length; n++) q[n] *= f; b.copyToChannel(q, c); } const v = a.createConvolver(); v.normalize = false; v.buffer = b; const s = a.createChannelSplitter(2); this.kG.connect(v); v.connect(s); s.connect(g, 0, j * 2); s.connect(g, 1, j * 2 + 1); }); }
  nimm(n, x, clips, f) { this.nr[n] ??= this.anz = (this.anz ?? -1) + 1; this.dauer[n] = x.length / (n.startsWith('o-') ? 32000 : 48000); this.fak[n] = f || 1; clips.push([this.nr[n], x]); }
  async lade1(teil, on) {
    const fertig = new Promise((r) => (this.L[teil].fertig = r)), clips = []; if (teil === 'orch') { const N = ['harfe', 'bass', 'floete', 'klarinette', 'cello', 'pauke', 'geige', 'glocken'], l = this.V.schleife, X = 4800 / 32000; for (const n of N) { const a = await this.dek(`o-${n}.mp3`, 32000); this.nimm('o-' + n, pcm(a.getChannelData(0), 3200, Math.round((l + X) * 32000)), clips); on?.(clips.length / N.length); } } else { const a = await this.dek(teil + '.mp3'), d = a.getChannelData(0); for (const n in this.V[teil]) { const [t, l, f] = this.V[teil][n]; this.nimm(n.replace('*', ''), pcm(d, Math.round((t - .006) * 48000), Math.round((l + .05) * 48000)), clips, f); } }
    this.L[teil].nr = clips.map((c) => c[0]); this.k.port.postMessage({ clips, k: teil }, clips.map((c) => c[1].buffer)); await fertig;
  }
  /** Speicher wieder hergeben */
  entlade(teil) { const l = this.L[teil]; if (!l) return; if (teil.startsWith('b-')) { this.ort1(teil, 0, .1); delete this.betten[teil]; } else if (l.nr) this.k.port.postMessage({ weg: teil, nr: l.nr }); else return; this.L[teil] = null; }
  /** Eigene Aufnahme unter einem Namen ablegen */
  eigen(n, x) { const clips = [], k = 'ich' + n; if (this.L[k]) this.entlade(k); let e = 0, m = 0; for (const v of x) { e += v * v; m = Math.max(m, Math.abs(v)); } this.nimm('ich-' + n, pcm(x, 0, x.length, .7 / (m || 1)), clips, .1 / Math.max(1e-3, Math.sqrt(e / x.length) * .7 / (m || 1)) * .8); this.L[k] = { nr: clips.map((c) => c[0]), p: Promise.resolve() }; this.k.port.postMessage({ clips, k }, clips.map((c) => c[1].buffer)); }
  get jetzt() { return this.ac.currentTime; }
  tu(a, i, v, t = 0, k = 1) { this.k?.port.postMessage({ tu: [{ a, i, v, t, k }] }); }
  quelle(i, { art = 1, ein = -1, hall = .3, nah = 1, mit = 0, wackel = 0 } = {}, t) { this.art[i] = art; this.tu('quelle', i, [art, ein, hall, nah, mit, wackel], t); }
  ort(i, az, el, r, t) { this.tu('ort', i, [az, el, r], t); }
  /** keys: [Zeit, az, el, r, Pegel?, Tempo?]. ab: vom jetzigen Ort aus weiter */
  weg(i, keys, { loop = false, ab = false, neu = !ab, t = 0 } = {}) { this.tu('weg', i, { keys, loop, ab, neu }, t); }
  spiel(i, n, { g = 1, tempo = 1, loop = false, von = 0, an = 0, t = 0 } = {}) { if (this.nr[n] === undefined) { console.warn('fehlt', n); return 0; } const G = gruppe(n); if (n.startsWith('s-')) tempo *= this.lage; this.tu('spiel', i, [this.nr[n], tempo * (n.startsWith('o-') ? 32 / 48 : 1), g * this.fak[n] * this.laut[G], loop ? 1 : 0, von, an], t); return this.dauer[n] / tempo; }
  pegel(i, g, zeit = .05, t) { this.tu('pegel', i, [g, zeit], t); } tempo(i, r, t) { this.tu('tempo', i, [r], t); } stopp(i, zeit = .05, t) { this.tu('stopp', i, [zeit], t); } hall(i, h, t) { this.tu('hall', i, [h], t); } dumpf(i, hz, t) { this.tu('dumpf', i, [hz], t); } mit(i, m, t) { this.tu('mit', i, [m], t); }
  raum(n) { const v = Array.isArray(n) ? n : RAEUME[n]; if (!Array.isArray(n)) this.name = n; this.tu('raum', 0, v.slice(0, 13)); this.kG?.gain.setTargetAtTime(v[13] || 0, this.ac.currentTime, .15); if (v[13]) this.lade('kirche').catch(() => {}); } gesamt(g, zeit = .08) { this.tu('gesamt', 0, [g, zeit]); }
  /** Welten: der Begrenzer sitzt dann hinter den echten Orten */
  offen(an) { this.tu('offen', 0, [an ? 1 : 0]); }
  /** Echten Ort einblenden, umfärben oder (g = 0) ausblenden */
  ort1(n, g = .3, zeit = 1.5, hz) {
    const a = this.ac, t = a.currentTime; let b = this.B[n]; if (!b) { if (!g || !this.betten[n]) return; const q = a.createBufferSource(), f = a.createBiquadFilter(), v = this.vier(0), L = this.betten[n].duration, l = this.V.orte[n]; q.buffer = this.betten[n]; q.loop = true; q.loopStart = .15; q.loopEnd = .15 + l; f.type = 'lowpass'; f.frequency.value = hz || 20000; f.Q.value = .4; f.channelCount = 4; f.channelCountMode = 'explicit'; f.channelInterpretation = 'discrete'; q.connect(f); f.connect(v); v.connect(this.bus); q.start(t, .15 + Math.random() * (l - .1)); b = this.B[n] = { q, f, v }; }
    b.g = g; const p = b.v.gain; p.cancelScheduledValues(t); p.setTargetAtTime(g * this.laut.geraeusch, t, Math.max(.004, zeit / 3)); if (hz) b.f.frequency.setTargetAtTime(hz, t, Math.max(.01, zeit / 3)); if (!g) { b.q.stop(t + zeit * 2.5); delete this.B[n]; }
  }
  /** Neue Stellung am Mischpult auf laufende Orte anwenden */
  nachregeln() { if (this.ac) for (const n in this.B) this.B[n].v.gain.setTargetAtTime(this.B[n].g * this.laut.geraeusch, this.ac.currentTime, .1); }
  /** Eigene Aufnahme löschen */
  vergiss(n) { if (this.L['ich' + n.slice(4)]) this.entlade('ich' + n.slice(4)); delete this.nr[n]; }
  stille(zeit = .6) { for (const n in this.B) this.ort1(n, 0, zeit); }
  /** alles Geplante der Bühne verwerfen, Quellen ausblenden */
  still(zeit = .25, von = 12, bis = 32) { this.k?.port.postMessage({ leer: 1 }); this.tu('aus', 0, [von, bis, zeit]); }
  /** Haltung nach jedem Messwert. pods: Bluetooth hinkt hinterher, das wird vorausgerechnet */
  kopf(S, pods, p) { if (!this.k || !S.r) return; const W = this.kopfW; W.pop(); W.unshift([...S.r]); const l = this.ac.outputLatency || 0; this.k.port.postMessage({ kopf: { q: S.kopf(), w: W.map((w) => [...w]), p, alt: S.seit || 0, vor: (pods ? Math.max(l, .15) + .02 : Math.max(l, .02)) } }); }
  /** Persönliche Ohren: Kopfumfang in cm (Laufzeit zwischen den Ohren) und Ohrform -2..2 (kleine Ohren verschieben die Muster nach oben) */
  ohren(cm = 57.5, form = 0) {
    this.ohrW = [cm, form]; if (!this.k) return; const { roh, kopf } = this.O, T = kopf.teile, k = cm / 57.5, s = (1 / k) ** .7 * 1.085 ** form, [a, l, m] = T.richtung, N = kopf.taps, v = kopf.vor, o = new Float32Array(l), re = new Float32Array(T.rest[1]);
    for (let h = 0; h < l; h += N) for (let n = 0; n < N; n++) { const x = v + (n - v) * s; if (x < 0 || x > N - 2) continue; const i = Math.floor(x), f = x - i, q = a + h, w = (j) => (j < 0 || j >= N ? 0 : roh[q + j]), p0 = w(i - 1), p1 = w(i), p2 = w(i + 1), p3 = w(i + 2); o[h + n] = m * s * .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }
    for (let i = 0; i < re.length; i++) re[i] = roh[T.rest[0] + i] * T.rest[2] * k; this.k.port.postMessage({ ohr: o, rest: re }, [o.buffer, re.buffer]); this.k.port.postMessage({ radius: kopf.radius * k });
  }
}
const pcm = (d, a, n, g = 1) => { const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = Math.max(-32768, Math.min(32767, (d[a + i] || 0) * 32767 * g)); return o; };
