// Spielt die Dateien aus ton/ so ab, wie sie sind: ohne Tonfaden, Mikrofon, Raum oder Pegelregler dazwischen
import { HUELL } from './huellkurve.js';
const M = 'Motoren-Rauscharm', W = 'W16-Quad-Turbo-V2';
// Motor: [Szene, Datei, Anfang, Ende] in Sekunden, Zeiten aus dem beigelegten Zeitplan
export const ORIGINALE = {
  v8: [['Kaltstart', M, 0, 14.1], ['Vorbeifahrt', M, 14.1, 20.41], ['Fahrersitz', M, 20.41, 32.92], ['Älterer V8', M, 137.22, 151.31]],
  v10: [['Kaltstart', M, 32.92, 47.01]], v12: [['Kaltstart', M, 47.01, 61.11]], v6: [['Kaltstart', M, 61.11, 75.22]], boxer: [['Kaltstart', M, 75.22, 89.31]], r5: [['Kaltstart', M, 89.31, 103.42]],
  r4: [['Kaltstart', M, 103.42, 117.52], ['Vorbeifahrt', M, 117.52, 123.12]], v2: [['Kaltstart', M, 123.12, 137.22]], w16: [['Ganze Datei', W, 0, 21.5]] };
const kurven = {}, kurve = n => kurven[n] ??= Uint8Array.from(atob(HUELL[n]), c => c.charCodeAt(0));
const STILL = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgLsAAAB3AQACABAAZGF0YQAAAAA='; // schaltet das Element beim ersten Tippen frei, falls die Datei noch lädt
export class Original {
  constructor(cv, melde) { this.cv = cv; this.c = cv.getContext('2d'); this.melde = melde; this.a = new Audio(); this.a.preload = 'auto'; this.quellen = {}; this.laeuft = this.laedt = false; this.t = 0;
    this.a.addEventListener('pause', () => { if (this.laeuft && !this.stellt) { this.laeuft = false; this.melde(); } });
    const hin = ev => { const b = cv.getBoundingClientRect(); this.springe((ev.clientX - b.left)/b.width*this.dauer); }; let id = null;
    cv.addEventListener('pointerdown', ev => { id = ev.pointerId; cv.setPointerCapture(id); hin(ev); }); cv.addEventListener('pointermove', ev => { if (ev.pointerId === id) hin(ev); }); for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, () => { id = null; });
    cv.addEventListener('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (d) { ev.preventDefault(); this.springe(this.t + d); } }); }
  get dauer() { return this.s ? this.s[3] - this.s[2] : 1; }
  waehle(s) { if (s === this.s) return; const lief = this.laeuft; this.halt(); this.s = s; this.t = 0; if (s) this.hole(s[1]).catch(() => {}); if (lief && s) this.spiele(); }
  hole(n) { return this.quellen[n] ??= fetch(new URL(`../ton/${n}.mp3`, import.meta.url)).then(async r => { if (!r.ok) throw Error('Die Tondatei fehlt hier.'); return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); }).catch(f => { delete this.quellen[n]; throw f; }); }
  async spiele() { const s = this.s; if (!s || this.laeuft) return; this.laeuft = this.laedt = true; this.fehler = ''; this.melde();
    try { if (!this.frei) { this.frei = true; this.stellt = true; this.a.src = STILL; this.a.play().catch(() => {}); }
      const u = await this.hole(s[1]); if (this.s !== s || !this.laeuft) return; this.stellt = true; if (this.a.src !== u) { this.a.src = u; await new Promise((ja, nein) => { this.a.onloadedmetadata = ja; this.a.onerror = () => nein(Error('Die Tondatei ließ sich nicht öffnen.')); }); }
      if (this.s !== s || !this.laeuft) return; this.a.currentTime = s[2] + this.t; await this.a.play(); if (this.s !== s || !this.laeuft) this.a.pause(); } catch (f) { if (this.s === s && this.laeuft) { this.laeuft = false; this.fehler = f.name === 'NotAllowedError' ? 'Bitte noch einmal tippen.' : f.message; } } this.stellt = this.laedt = false; this.melde(); }
  halt() { if (!this.laeuft) return; this.laeuft = this.laedt = this.stellt = false; this.a.pause(); this.melde(); }
  springe(t) { this.t = Math.min(this.dauer - .05, Math.max(0, t)); if (this.laeuft && !this.laedt) this.a.currentTime = this.s[2] + this.t; }
  zeichne() {
    const { cv, c, s } = this; if (!s) return; if (this.laeuft && !this.laedt && !this.a.seeking) { this.t = Math.max(0, this.a.currentTime - s[2]); if (this.t >= this.dauer - .02 || this.a.ended) { this.halt(); this.t = 0; } }
    const b = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2); if (!b) return; if (cv.width !== Math.round(b*r) || cv.height !== Math.round(h*r)) { cv.width = Math.round(b*r); cv.height = Math.round(h*r); }
    const f = getComputedStyle(cv), hell = f.getPropertyValue('--kante'), dunkel = f.getPropertyValue('--tinte'), k = kurve(s[1]), ab = s[2]*50, n = Math.min(k.length - ab, this.dauer*50), sp = 4, m = Math.floor(b/sp), x = this.t/this.dauer*b; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, b, h);
    for (let i = 0; i < m; i++) { let v = 0; for (let j = Math.floor(ab + i/m*n); j < ab + (i + 1)/m*n; j++) v = Math.max(v, k[j] || 0); const l = Math.max(2, v/255*h*.96); c.fillStyle = i*sp < x ? dunkel : hell; c.fillRect(i*sp, (h - l)/2, sp - 1.5, l); }
    c.fillStyle = f.getPropertyValue('--rot'); c.fillRect(Math.min(b - 2, x), 0, 2, h); cv.setAttribute('aria-valuemax', this.dauer.toFixed(0)); cv.setAttribute('aria-valuenow', this.t.toFixed(0));
  }
}
