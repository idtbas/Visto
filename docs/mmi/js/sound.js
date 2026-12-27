// Fahrgeraeusche: Motor oder Elektroantrieb, Abrollen, Wind und das Relais-Klicken der Blinker. Alles erzeugt, keine Aufnahmen.
import { get, on } from './store.js';
import { audio } from './media.js';
let N = null;
const node = (c, k, o = {}) => { const n = c['create' + k](); for (const p in o) if (n[p]?.setTargetAtTime) n[p].value = o[p]; else n[p] = o[p]; return n; };
function build(c) {
  const out = node(c, 'Gain', { gain: 0 }); out.connect(c.destination); const mix = node(c, 'Gain', { gain: 1 }); mix.connect(out);
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 9; }
  const src = (f, q, type) => { const s = node(c, 'BufferSource', { buffer: nb, loop: true }), g = node(c, 'Gain', { gain: 0 }), l = node(c, 'BiquadFilter', { type, frequency: f, Q: q }); s.connect(l).connect(g).connect(mix); s.start(0, Math.random()); return { g, l }; };
  const osc = (type, to, g0) => { const o = node(c, 'Oscillator', { type, frequency: 40 }), g = node(c, 'Gain', { gain: g0 }); o.connect(g).connect(to); o.start(); return { o, g }; };
  const eg = node(c, 'Gain', { gain: 0 }), ef = node(c, 'BiquadFilter', { type: 'lowpass', frequency: 300, Q: .8 }); ef.connect(eg).connect(mix); const vg = node(c, 'Gain', { gain: 0 }); vg.connect(mix);
  N = { c, out, road: src(190, .6, 'lowpass'), wind: src(700, .5, 'bandpass'), eg, ef, vg, e: [osc('sawtooth', ef, .5), osc('triangle', ef, .7), osc('sawtooth', ef, .22)], v: [osc('sine', vg, .6), osc('sine', vg, .35), osc('triangle', vg, .12)] };
}
function run() {
  const live = get('drv.sound') && get('sim.ign') && /route|manuell/.test(get('sim.src')); if (!live && !N) return; if (!N) { const c = audio(); if (!c || c.state !== 'running') return; build(c); }
  const t = N.c.currentTime, S = (p, v, k = .08) => p.setTargetAtTime(v, t, k), v = get('sim.speed') / 3.6, thr = get('sim.throttle'), rpm = get('sim.rpm'), sport = /dynamic/.test(get('car.mode')) ? 1.5 : 1;
  S(N.out.gain, live ? .5 : 0, .25); if (!live) return; S(N.road.g.gain, Math.min(.5, v * .011 + v * v * .00012), .15); S(N.road.l.frequency, 120 + v * 7); S(N.wind.g.gain, Math.min(.35, v * v * .00016), .2); S(N.wind.l.frequency, 420 + v * 16);
  const f = Math.max(12, rpm / 60 * 3); S(N.eg.gain, rpm > 300 ? (.045 + thr * .15) * sport : 0, .06); S(N.ef.frequency, 170 + thr * 900 + rpm * .07); [f, f / 2, f * 1.5].forEach((x, i) => S(N.e[i].o.frequency, x, .03));
  const ev = rpm < 300 && v > .2; S(N.vg.gain, ev ? Math.min(.05, .012 + thr * .035 + Math.max(0, -get('sim.power')) * .0003) * sport * Math.min(1, v / 3) : 0, .1); const w = 95 + v * 13; [w, w * 1.5, w * 4.02].forEach((x, i) => S(N.v[i].o.frequency, x, .05));
}
// Relais: heller beim Einschalten, dumpfer beim Ausschalten
function relay(hi) { const c = audio(); if (!c || c.state !== 'running') return; const s = node(c, 'BufferSource', { buffer: relay.b ||= (() => { const b = c.createBuffer(1, c.sampleRate * .03, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9); return b; })() }), f = node(c, 'BiquadFilter', { type: 'bandpass', frequency: hi ? 2300 : 1500, Q: 3 }), g = node(c, 'Gain', { gain: .5 }); s.connect(f).connect(g).connect(c.destination); s.start(); }
export function initSound() { let ph = false; setInterval(run, 60); setInterval(() => { const b = get('sim.blinkL') || get('sim.blinkR') || get('sim.hazard'); if (b || ph) { ph = b && !ph; if (get('drv.sound')) relay(ph); } }, 370); on('drv.sound', run, false); }
