// Live-Modus: die Figur macht nach, was man selbst tut. Kopf, Augen und Mund kommen aus der Frontkamera, der Mund wahlweise aus der Stimme.
// AirPods: Kopf aus den Bewegungssensoren, Mund aus der Kieferbewegung am Ohr (mund.js).
// Alles wird auf dem Geraet berechnet. Kamera und Mikrofon laufen nur, solange der Modus an ist, und es wird nichts gespeichert.
import { Mund } from './mund.js';
const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Datei mit Fortschritt laden */
async function grab(url, on) { const r = await fetch(url); if (!r.ok) throw new Error('lade'); if (!r.body) return new Uint8Array(await r.arrayBuffer()); const rd = r.body.getReader(), out = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; on(value.length); } const b = new Uint8Array(n); let o = 0; for (const c of out) { b.set(c, o); o += c.length; } return b; }

/** Gesichtswerte (52 Einzelbewegungen) in die Mimik der Figur uebersetzen; m: wie im Spiegel */
export function faceToMorphs(b, m, g = 1) {
  const v = (n) => b[n] || 0, two = (n) => (v(n + 'Left') + v(n + 'Right')) / 2, jaw = cl(ss(.03, .62, v('jawOpen')) * g), smile = cl(ss(.12, .75, two('mouthSmile')) * g), pucker = cl(ss(.25, .85, v('mouthPucker')) * g), funnel = cl(ss(.08, .5, v('mouthFunnel')) * g), wide = cl(ss(.15, .6, two('mouthStretch')) * g), sad = cl(ss(.08, .5, two('mouthFrown')) * g), teeth = cl(ss(.15, .6, two('mouthUpperUp')) * g);
  const L = v('eyeBlinkLeft'), R = v('eyeBlinkRight'), shut = (x) => ss(.32, .66, x), joy = ss(.45, .8, smile) * ss(.34, .6, (L + R) / 2), up = cl((v('browInnerUp') * .7 + two('browOuterUp') * .7) * 1.15 * g), low = cl(two('browDown') * 1.35 * g);
  const o = { MTH_A: jaw * (1 - .75 * funnel) * (1 - .6 * pucker) * (1 - .35 * wide), MTH_O: funnel * ss(.06, .4, jaw + funnel * .3), MTH_U: pucker * (1 - .6 * jaw) * .9, MTH_E: wide * jaw * .7, MTH_I: Math.max(wide, teeth * .7) * (1 - jaw) * .6, MTH_Fun: smile * (1 - .45 * jaw), MTH_Joy: smile * jaw * .5, MTH_Down: sad * (1 - smile), EYE_Joy: joy, EYE_Surprised: cl(ss(.08, .5, two('eyeWide')) * g), BRW_Surprised: up * (1 - low), BRW_Angry: low, BRW_Sorrow: cl((v('browInnerUp') - two('browOuterUp') * 1.2) * g) * .8, BRW_Joy: smile * .35 };
  o['EYE_Close_' + (m ? 'R' : 'L')] = shut(L) * (1 - joy); o['EYE_Close_' + (m ? 'L' : 'R')] = shut(R) * (1 - joy); for (const k in o) if (o[k] < .012) o[k] = 0; return o;
}
/** Kopfdrehung aus der 4x4-Matrix (spaltenweise): Drehen, Nicken, Neigen im Bogenmass */
export const eulerOf = (d) => ({ y: Math.atan2(d[8], d[10]), p: Math.asin(cl(-d[9], -1, 1)), r: Math.atan2(d[1], d[5]), x: d[12], h: d[13], z: d[14] });

export class Live {
  constructor(a) { this.a = a; this.cam = this.mic = null; this.busy = ''; this.pct = 0; this.zero = null; this.n = 0; this.head = { y: 0, p: 0, r: 0, x: 0, h: 0 }; this.raw = null; this.b = {}; this.level = 0; this.vow = {}; this.seen = 0; this.pts = null; this.input = ''; this.ext = null; this.o = { mirror: true, body: true, kh: 100, km: 110, flip: false, mund: true, ...a.saved }; this.mund = new Mund(a.fit); this.cue = null; this.pod = null; this.podZ = null; this.podT = 0; this.mute = false; }
  get on() { return !!(this.cam || this.mic || this.ext); }

  // ---------- Kamera
  async startCam() {
    if (this.busy || this.cam) return; this.busy = 'cam'; this.pct = 0; this.a.changed(); let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('keine'), { name: 'NotAllowedError' }); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
      const v = this.video ??= document.getElementById('cam'); v.srcObject = stream; await v.play(); await this.model(); this.cam = stream; this.zero = null; this.n = 0; this.calib = []; this.seen = 0; stream.getVideoTracks()[0].addEventListener('ended', () => this.stopCam()); this.busy = ''; this.a.begin(); this.loop();
    } catch (e) { stream?.getTracks().forEach((t) => t.stop()); this.busy = ''; this.a.fail(e, 'cam'); }
    this.a.changed();
  }
  stopCam() { this.cam?.getTracks().forEach((t) => t.stop()); this.cam = null; if (this.video) this.video.srcObject = null; this.raw = null; this.pts = null; this.b = {}; this.a.changed(); }
  /** Gesichtserkennung beim ersten Mal laden */
  async model() {
    if (this.lm) return; const all = 14.75e6; let n = 0; const on = (k) => { n += k; const q = Math.min(99, Math.round(n / all * 100)); if (q !== this.pct) { this.pct = q; this.a.progress(q); } };
    const at = (f) => new URL('../live/' + f, import.meta.url).href, [V, wasm, txt] = await Promise.all([import('../live/vision.js'), grab(at('engine.wasm'), on), grab(at('face.txt'), on)]), face = Uint8Array.from(atob(new TextDecoder().decode(txt)), (c) => c.charCodeAt(0)); const bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const make = (delegate) => V.FaceLandmarker.createFromOptions({ wasmLoaderPath: at('engine.js'), wasmBinaryPath: bin }, { baseOptions: { modelAssetBuffer: face, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    this.lm = await make('CPU'); setTimeout(() => URL.revokeObjectURL(bin), 4000);
  }
  loop() {
    const v = this.video; let last = -1, next = 0, cost = 12; const go = (t) => {
      if (!this.cam) return; requestAnimationFrame(go); if (t < next || v.readyState < 2 || v.currentTime === last || document.hidden) return; last = v.currentTime; const t0 = performance.now(); let r; try { r = this.lm.detectForVideo(v, t0); } catch { return; } cost += (performance.now() - t0 - cost) * .1; next = t + Math.max(30, cost * 2.2); this.cost = cost;
      const m = r.facialTransformationMatrixes?.[0]?.data; if (!m) { this.pts = null; return; } this.raw = eulerOf(m); this.pts = r.faceLandmarks[0]; this.seen = t0; const b = {}; for (const c of r.faceBlendshapes[0].categories) b[c.categoryName] = c.score; this.b = b;
      if (!this.zero) { this.calib.push(this.raw); if (this.calib.length >= 10) { this.zero = Object.fromEntries(['y', 'p', 'r', 'x', 'h', 'z'].map((k) => [k, this.calib.reduce((s, q) => s + q[k], 0) / this.calib.length])); this.a.ready(); } }
    }; requestAnimationFrame(go);
  }
  /** aktuelle Haltung gilt ab jetzt als geradeaus */
  center() { this.zero = null; this.calib = []; this.podZ = null; this.podN = []; }

  // ---------- Stimme
  async startMic() {
    if (this.busy || this.mic) return; this.busy = 'mic'; this.a.changed(); const opt = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }; let stream;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ac ??= new AC(); this.ac.resume(); if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('keine'), { name: 'NotAllowedError' }); stream = await navigator.mediaDevices.getUserMedia({ audio: opt });
      this.input = stream.getAudioTracks()[0].label || ''; await this.ac.resume(); const an = this.an = this.ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .35; (this.src = this.ac.createMediaStreamSource(stream)).connect(an); this.fd = new Uint8Array(an.frequencyBinCount); this.td = new Float32Array(an.fftSize); this.floor = .004; this.peak = .05; this.mic = stream; stream.getAudioTracks()[0].addEventListener('ended', () => this.stopMic()); this.busy = ''; this.a.begin();
    } catch (e) { stream?.getTracks().forEach((t) => t.stop()); this.busy = ''; this.a.fail(e, 'mic'); }
    this.a.changed();
  }
  stopMic() { this.mic?.getTracks().forEach((t) => t.stop()); this.src?.disconnect(); this.mic = this.src = null; this.level = 0; this.vow = {}; this.input = ''; this.ac?.suspend(); this.a.changed(); }
  /** Lautstaerke und Klangfarbe -> Mundform (Heuristik ueber drei Frequenzbaender) */
  hear(dt) {
    const an = this.an; an.getFloatTimeDomainData(this.td); let e = 0; for (const v of this.td) e += v * v; e = Math.sqrt(e / this.td.length); this.floor += (Math.min(e, this.floor * 3) - this.floor) * Math.min(1, dt * (e < this.floor ? 6 : .25)); this.peak = Math.max(this.peak * Math.exp(-dt * .25), e, .03); const l = ss(this.floor * 1.8 + .003, this.peak * .75, e); this.level += (l - this.level) * (1 - Math.exp(-dt * (l > this.level ? 32 : 14)));
    an.getByteFrequencyData(this.fd); const hz = this.ac.sampleRate / an.fftSize, band = (a, b) => { let s = 0, n = 0; for (let i = Math.floor(a / hz); i <= b / hz; i++) { s += this.fd[i]; n++; } return s / n / 255; }, lo = band(220, 480), mi = band(560, 1150), hi = band(1700, 3000), q = lo + mi + hi + .001, bright = cl(hi / q * 2.6 - .35), open = cl(mi / q * 2.6 - .45), dark = cl(1 - bright - open * .6), t = { MTH_A: open * 1.1, MTH_I: bright * (1 - open) * .9, MTH_E: bright * open * .9, MTH_O: dark * open * 1.6, MTH_U: dark * (1 - open) * .8 };
    for (const k in t) this.vow[k] = (this.vow[k] || 0) + (t[k] - (this.vow[k] || 0)) * (1 - Math.exp(-dt * 16));
  }

  // ---------- Bewegungssensoren der AirPods. Safari gibt sie nicht an Webseiten, die App „Sensor Logger“ schickt sie herein (siehe pods.js).
  /** Lage in Bogenmass, wie Apple sie liefert: yaw + nach links, pitch + nach oben, roll + zur rechten Schulter. a: Beschleunigung in g, r: Drehrate in rad/s */
  feed(d) {
    if (this.mute || ![d?.yaw, d?.pitch, d?.roll].every((v) => Number.isFinite(v) && Math.abs(v) < 7)) return; const now = performance.now(), raw = { y: d.yaw, p: -d.pitch, r: d.roll }, first = !this.ext;
    if (!this.podZ || now - this.podT > 2e4) { this.podZ = null; this.podN = this.podN?.length < 12 && now - this.podT < 3e3 ? this.podN : []; this.podN.push(raw); if (this.podN.length >= 12) { const r0 = this.podN[0], z = {}; for (const c of ['y', 'p', 'r']) z[c] = r0[c] + this.podN.reduce((s, q) => s + wrap(q[c] - r0[c]), 0) / this.podN.length; this.podZ = z; this.podN = null; this.a.ready(); } }
    this.podT = now; this.ext = { raw, t: now, hz: (this.ext?.hz || 25) * .95 + .05 * Math.min(120, 1000 / Math.max(1, now - (this.ext?.t || now - 40))) }; if (d.a && d.r) { this.side = d.side; this.mund.take(d.a, d.r, d.t ?? now, d.side); } if (first) { this.a.begin('pods'); this.a.changed(); }
  }
  /** Eine Achse zaehlt ab jetzt andersherum (yaw, pitch, roll): die Mitte entsprechend spiegeln, damit nichts springt */
  turn(c) { const k = { yaw: 'y', pitch: 'p', roll: 'r' }[c]; if (this.podZ) this.podZ[k] *= -1; else this.podN = []; }
  /** einmal je Bild: Zielwerte glaetten und an die Figur geben */
  step(dt, fig) {
    const now = performance.now(); if (this.ext && now - this.ext.t > 1500) { this.ext = null; this.mund.reset(); this.a.changed(); }
    if (!this.on) { if (fig.live) { fig.live.w *= Math.exp(-dt * 6); if (fig.live.w < .01) fig.live = null; } return; }
    const L = (fig.live ??= { w: 0, y: 0, p: 0, r: 0, lx: 0, ly: 0, gx: 0, gy: 0, x: null, face: false }), o = this.o, seen = this.cam && this.raw && this.zero && now - this.seen < 700, k = o.kh / 100, s = o.mirror ? -1 : 1; let q = null; if (this.mic) this.hear(dt);
    if (this.ext) { const a = this.ext.raw, z = this.podZ; if (z) { q = { y: wrap(a.y - z.y), p: wrap(a.p - z.p) * (o.flip ? -1 : 1), r: wrap(a.r - z.r), x: 0, h: 0 }; if (Math.abs(q.y) < .16) z.y += q.y * dt * .03; } } else if (seen) { const a = this.raw, z = this.zero; q = { y: a.y - z.y, p: a.p - z.p, r: a.r - z.r, x: (a.x - z.x) / 28, h: (a.h - z.h) / 28 }; }
    L.w += ((q || this.mic ? 1 : .0) - L.w) * (1 - Math.exp(-dt * 7)); const h = this.head, e = 1 - Math.exp(-dt * (this.ext ? 20 : 15)); for (const c of ['y', 'p', 'r', 'x', 'h']) { let d = q ? q[c] : 0; if (c !== 'x' && c !== 'h' && d > Math.PI) d -= 2 * Math.PI; if (c !== 'x' && c !== 'h' && d < -Math.PI) d += 2 * Math.PI; h[c] += (d - h[c]) * (q ? e : 1 - Math.exp(-dt * 3)); }
    const soft = (v, m) => m * Math.tanh(v / m); L.track = !!q; L.y = soft(h.y * k * s, 1.15); L.p = soft(h.p * k, .75); L.r = soft(h.r * k * s, .7); L.lx = o.body ? cl(h.x, -1, 1) * s : 0; L.body = o.body;
    const b = this.b, look = (x) => b['eyeLook' + x] || 0, gx = seen ? (look('OutLeft') - look('InLeft') + look('InRight') - look('OutRight')) / 2 * s : 0, gy = seen ? (look('UpLeft') + look('UpRight') - look('DownLeft') - look('DownRight')) / 2 : 0, eg = 1 - Math.exp(-dt * 18); L.gx += (gx - L.gx) * eg; L.gy += (gy - L.gy) * eg; L.face = !!seen;
    const x = seen ? faceToMorphs(b, o.mirror, o.km / 100) : {}; if (this.ext && o.mund && !seen) { const m = this.mund.step(dt, o.km / 110); if (this.mund.busy) { this.demo = (this.demo || 0) + ((this.cue ? 1 : 0) - (this.demo || 0)) * (1 - Math.exp(-dt * 9)); x.MTH_A = this.demo; } else Object.assign(x, m); } if (this.mic) { const g = this.level * o.km / 100; for (const m in this.vow) x[m] = cl(Math.max((x[m] || 0) * (seen ? .7 : 1), this.vow[m] * g)); } L.x = seen || this.mic || (this.ext && o.mund) ? x : null;
  }
  /** Gesichtsnetz als kleine Punktwolke, damit man sieht, dass man erkannt wird */
  draw(cv) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.fillStyle = '#17161c'; g.fillRect(0, 0, W, H); if (this.ext || (this.pod && !this.cam && !this.mic)) return this.drawPods(g, W, H); const p = this.pts, m = this.o.mirror; if (p) { const v = this.video, A = v.videoWidth / v.videoHeight || 1; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } const k = Math.min(W * .74 / ((x1 - x0) * A), H * .8 / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; p.forEach((q, i) => { const hot = i >= 468 || LIPS.has(i) || EYES.has(i), x = W / 2 + (q.x - cx) * A * k * (m ? -1 : 1), y = H / 2 + (q.y - cy) * k, r = hot ? 2.6 : 1.5; g.fillStyle = i >= 468 ? '#fff' : LIPS.has(i) ? '#ff4b33' : EYES.has(i) ? '#ffc933' : '#5cc3e6'; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
    if (this.mic) { const n = 24, bw = W / n; for (let i = 0; i < n; i++) { const v = Math.max(.04, (this.fd[2 + i * 5] || 0) / 255 * (.25 + this.level)); g.fillStyle = '#ff4b33'; g.globalAlpha = p ? .75 : 1; const h = v * H * (p ? .22 : .7); g.fillRect(i * bw + 1.5, p ? H - h : (H - h) / 2, bw - 3, h); } g.globalAlpha = 1; }
    if (!p && !this.mic) { g.fillStyle = '#9aa1af'; g.font = '700 22px "Zen Kaku Gothic New",sans-serif'; g.textAlign = 'center'; g.fillText(this.cam ? 'Kein Gesicht im Bild' : '', W / 2, H / 2 + 7); }
  }
  /** Kopf mit AirPods von vorn, dazu die drei Winkel */
  drawPods(g, W, H) {
    const on = !!(this.ext && this.podZ), h = this.head, s = this.o.mirror ? -1 : 1, D = 57.2958, cx = W / 2, cy = H / 2 - 6; g.strokeStyle = '#34323d'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 134, 0, 7); g.moveTo(cx - 134, cy); g.lineTo(cx + 134, cy); g.moveTo(cx, cy - 134); g.lineTo(cx, cy + 134); g.stroke();
    const y = h.y * s, x = Math.sin(y), v = Math.sin(h.p), w = 58; g.save(); g.translate(cx + x * 62, cy + v * 62); g.rotate(-h.r * s); g.globalAlpha = on ? 1 : .35; g.fillStyle = '#5cc3e6'; g.beginPath(); g.ellipse(0, 0, w, 76, 0, 0, 7); g.fill(); // Gesicht wandert mit der Drehung ueber den Kopf
    g.fillStyle = '#17161c'; for (const q of [-1, 1]) { const a = y + q * .42; g.beginPath(); g.ellipse(Math.sin(a) * w * .98, -8 + v * 26, 7 * Math.max(.25, Math.cos(a)), 12, 0, 0, 7); g.fill(); } g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#17161c'; g.beginPath(); const m = Math.sin(y) * w * .8, O = this.o.mund && on ? (this.mund.busy ? this.demo || 0 : this.mund.open) : 0; if (O > .06) { g.ellipse(m, 36 + v * 24, 12 * Math.cos(y), 3 + 15 * O, 0, 0, 7); g.fill(); } else { g.moveTo(m - 13 * Math.cos(y), 32 + v * 24); g.quadraticCurveTo(m, 41 + v * 24, m + 13 * Math.cos(y), 32 + v * 24); g.stroke(); }
    g.fillStyle = '#fff'; for (const q of [-1, 1]) { const e = q * w - x * 16, z = .55 + .45 * Math.max(0, 1 - q * x * 1.6); g.globalAlpha = (on ? 1 : .35) * Math.min(1, z); g.beginPath(); g.ellipse(e, 4, 12, 14, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(e - 5 + q * 3, 6, 10, 40, 5); g.fill(); } g.restore(); g.globalAlpha = 1;
    g.textAlign = 'center'; for (const [t, a, X] of [['Drehen', -y * D * s * s, 84], ['Nicken', h.p * D, W - 84], ['Neigen', h.r * s * D, W - 84]].map((q, i) => [q[0], q[1], q[2], i])) { const Y = t === 'Neigen' ? 220 : t === 'Nicken' || this.o.mund ? 92 : 156; g.fillStyle = '#9aa1af'; g.font = '700 21px "Zen Kaku Gothic New",sans-serif'; g.fillText(t, X, Y); g.fillStyle = '#fff'; g.font = '700 34px "Zen Kaku Gothic New",sans-serif'; g.fillText(on ? Math.round(Math.abs(a)) + '°' : '–', X, Y + 38); }
    if (this.o.mund) { g.fillStyle = '#9aa1af'; g.font = '700 21px "Zen Kaku Gothic New",sans-serif'; g.fillText('Mund', 84, 220); g.fillStyle = '#fff'; g.font = '700 28px "Zen Kaku Gothic New",sans-serif'; g.fillText(on ? this.mund.sees || 'zu' : '–', 84, 256); }
  }
  /** Oeffnungsrichtung anlernen: die Figur macht „auf“ und „zu“ vor */
  learn(say) { return this.mund.learn((up, t, s) => { this.cue = up; say(up, t, s); }, () => this.side).finally(() => { this.cue = null; this.demo = 0; }); }
  stop() { if (this.cam) this.stopCam(); if (this.mic) this.stopMic(); this.ext = null; this.a.changed(); }
}
const LIPS = new Set([61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409, 78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415]), EYES = new Set([33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]);
