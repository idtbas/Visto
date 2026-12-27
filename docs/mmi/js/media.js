// Medien: eigene, im Browser erzeugte Demo-Titel, lokale Dateien, Internetradio, Klang und Ansagen.
import { get, set, patch, on, onEvent, fire } from './store.js';

// ---- Demo-Titel (rein synthetisch, daher ohne fremde Rechte) ----
export const TRACKS = [
  { t: 'Morgenlicht', a: 'Linie Nord', al: 'Fernstraße', d: 212, bpm: 96, root: 45, mode: [0, 3, 7, 10], prog: [0, 5, 3, 7], style: 'house', c: 0 },
  { t: 'Kolibri', a: 'Hanna Vael', al: 'Zwei Vögel', d: 198, bpm: 104, root: 48, mode: [0, 4, 7, 11], prog: [0, 7, 9, 5], style: 'pop', c: 1 },
  { t: 'Nachtfahrt A9', a: 'Quer', al: 'Quer', d: 244, bpm: 112, root: 43, mode: [0, 3, 7, 10], prog: [0, 8, 3, 10], style: 'synth', c: 2 },
  { t: 'Unter Glas', a: 'Mira Tann', al: 'Unter Glas', d: 187, bpm: 74, root: 50, mode: [0, 4, 7, 9], prog: [0, 5, 7, 2], style: 'calm', c: 3 },
  { t: 'Vektor', a: 'Linie Nord', al: 'Fernstraße', d: 226, bpm: 122, root: 41, mode: [0, 3, 7, 10], prog: [0, 0, 5, 3], style: 'house', c: 4 },
  { t: 'Ozeangrün', a: 'Hanna Vael', al: 'Zwei Vögel', d: 205, bpm: 88, root: 47, mode: [0, 4, 7, 11], prog: [0, 9, 5, 7], style: 'pop', c: 5 },
  { t: 'Stille Post', a: 'Mira Tann', al: 'Unter Glas', d: 231, bpm: 66, root: 45, mode: [0, 3, 7, 9], prog: [0, 3, 8, 7], style: 'calm', c: 3 },
  { t: 'Boxengasse', a: 'Quer', al: 'Quer', d: 179, bpm: 128, root: 40, mode: [0, 3, 7, 10], prog: [0, 3, 5, 10], style: 'synth', c: 2 },
];
export const COVERS = [
  '<defs><linearGradient id="c0" x2="0" y2="1"><stop stop-color="#27123a"/><stop offset=".5" stop-color="#d4637a"/><stop offset="1" stop-color="#ffd9a3"/></linearGradient></defs><rect width="200" height="200" fill="url(#c0)"/><circle cx="100" cy="118" r="38" fill="#fff3d9"/><path d="M0 138h200v62H0z" fill="#1b1030"/><path d="M92 200l6-62h4l6 62z" fill="#f4c98a"/>',
  '<defs><linearGradient id="c1" x2="0" y2="1"><stop stop-color="#5b2f49"/><stop offset=".5" stop-color="#86b2be"/><stop offset="1" stop-color="#ecc7b0"/></linearGradient></defs><rect width="200" height="200" fill="url(#c1)"/><path d="M60 96c18-30 36-38 62-34 14-10 24-6 30 2l-16 6c-4 22-22 38-46 38l-26 26 6-28-18 2z" fill="#e8de3c"/><path d="M118 156c10-14 22-18 34-14l14-6-8 14c-4 12-16 16-28 14l-16 8z" fill="#26232e"/>',
  '<rect width="200" height="200" fill="#070a14"/><g stroke-width="5" fill="none"><path d="M-10 190C60 170 90 120 210 104" stroke="#ff4d2e"/><path d="M-10 170C60 150 90 106 210 92" stroke="#ff8a3c"/><path d="M-10 150C60 130 90 92 210 82" stroke="#ffc46b"/><path d="M210 128C120 140 90 176 60 210" stroke="#8fb4ff"/><path d="M210 146C140 158 116 180 96 210" stroke="#dfe9ff"/></g>',
  '<rect width="200" height="200" fill="#dfe3e6"/><rect x="34" y="26" width="132" height="148" fill="#9db4bd"/><rect x="34" y="26" width="132" height="74" fill="#c6d4d8"/><circle cx="100" cy="100" r="34" fill="#f5f2ea"/><path d="M34 100h132" stroke="#7e97a1" stroke-width="2"/>',
  '<rect width="200" height="200" fill="#e8442e"/><path d="M0 200 200 0v60L60 200z" fill="#17181c"/><path d="M0 120 120 0h30L0 150z" fill="#f7efe6"/>',
  '<defs><radialGradient id="c5" cx=".35" cy=".3" r=".9"><stop stop-color="#9ff0d3"/><stop offset=".5" stop-color="#1d8a7d"/><stop offset="1" stop-color="#062b35"/></radialGradient></defs><rect width="200" height="200" fill="url(#c5)"/><path d="M0 130c40-20 60 20 100 0s60 20 100 0v70H0z" fill="#052a33aa"/><path d="M0 154c40-20 60 20 100 0s60 20 100 0v46H0z" fill="#031a21cc"/>',
];
export function coverSvg(i) {
  if (i === 'radio') return '<svg viewBox="0 0 200 200"><defs><linearGradient id="cr" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1a2036"/><stop offset="1" stop-color="#05070f"/></linearGradient></defs><rect width="200" height="200" fill="url(#cr)"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M100 52v22M92 84a8 8 0 0 1 16 0v14a8 8 0 0 1-16 0zM94 106h12l2 44H92z"/><path d="M78 74a28 28 0 0 0 0 42M122 74a28 28 0 0 1 0 42M64 62a46 46 0 0 0 0 66M136 62a46 46 0 0 1 0 66"/></g></svg>';
  if (i === 'file') return '<svg viewBox="0 0 200 200"><rect width="200" height="200" fill="#20273f"/><path d="M84 142V64l62-13v78" fill="none" stroke="#fff" stroke-width="6"/><circle cx="71" cy="142" r="14" fill="#fff"/><circle cx="133" cy="129" r="14" fill="#fff"/></svg>';
  return `<svg viewBox="0 0 200 200">${(COVERS[i] || COVERS[0]).replaceAll(/id="(c\d)"/g, 'id="$1"')}</svg>`;
}

// ---- Senderliste, wenn kein Netz da ist (UKW-Skala) ----
export const FM = [88.3, 89.6, 91.3, 93.7, 95.4, 97.3, 98.5, 100.4, 101.3, 102.7, 104.6, 106.4].map(f => ({ id: 'fm' + f, name: f.toFixed(1).replace('.', ',') + ' MHz', freq: f, fm: true }));
let stations = [];
export const getStations = () => stations;
export async function loadStations(q = '') {
  const u = new URL('https://de1.api.radio-browser.info/json/stations/search');
  const p = { hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '80' };
  if (q) p.name = q; else p.countrycode = 'DE';
  for (const k in p) u.searchParams.set(k, p[k]);
  const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('radio ' + r.status);
  const seen = new Set();
  const list = (await r.json()).filter(s => s.url_resolved?.startsWith('https') && !s.hls && !seen.has(s.name.trim()) && seen.add(s.name.trim()))
    .map(s => ({ id: s.stationuuid, name: s.name.trim().slice(0, 48), url: s.url_resolved, logo: s.favicon?.startsWith('https') ? s.favicon : '', tags: (s.tags || '').split(',').slice(0, 2).join(' · '), br: s.bitrate }));
  if (!q) stations = list;
  return list;
}

// ---- Audio-Kette ----
let owner = false, ac, master, eq = {}, pan, el, elSrc, synthTimer, step = 0, files = [], duck = 1, noise;
export const fileList = () => files;
const vol = () => (get('snd.mute') ? 0 : (get('snd.vol') / 100) ** 1.6);

function ctxOn() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  ac = new C(); master = ac.createGain();
  const f = (type, freq) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = freq; return b; };
  eq = { bass: f('lowshelf', 160), mid: f('peaking', 1100), treble: f('highshelf', 5200) };
  pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  const comp = ac.createDynamicsCompressor();
  eq.bass.connect(eq.mid).connect(eq.treble).connect(pan).connect(comp).connect(master).connect(ac.destination);
  applySound(); return ac;
}
function applySound() {
  if (el) el.volume = Math.min(1, vol() * duck);
  if (!ac) return;
  master.gain.setTargetAtTime(vol() * duck * .9, ac.currentTime, .05);
  eq.bass.gain.value = get('snd.bass') * 1.6 + get('snd.sub') * .8; eq.mid.gain.value = get('snd.mid') * 1.4; eq.treble.gain.value = get('snd.treble') * 1.5;
  if (pan.pan) pan.pan.value = Math.max(-1, Math.min(1, get('snd.balance') / 9));
}

export const audio = () => (owner ? ctxOn() : null);
// kurzer Bedienton / Warntoene
export function beep(freq = 1800, dur = .012, g = .05, type = 'sine') {
  if (!owner) return; const c = ctxOn(); if (!c) return;
  const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = freq;
  v.gain.setValueAtTime(g, c.currentTime); v.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur + .03);
  o.connect(v).connect(c.destination); o.start(); o.stop(c.currentTime + dur + .05);
}
export const click = () => { if (get('disp.click')) beep(2100, .008, .035); if (get('disp.haptic')) navigator.vibrate?.(9); };
export function gong(kind = 'info') { const s = { info: [784, 1046], warn: [660, 660, 660], call: [659, 784, 988] }[kind] || [784]; s.forEach((f, i) => setTimeout(() => beep(f, .22, .1), i * 170)); }

// ---- Synthese ----
const mtof = m => 440 * 2 ** ((m - 69) / 12);
function voice(t, midi, len, g, type, cut = 2400) {
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain();
  o.type = type; o.frequency.value = mtof(midi); f.type = 'lowpass'; f.frequency.value = cut;
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.05, len / 4)); v.gain.setValueAtTime(g, t + len * .6); v.gain.linearRampToValueAtTime(0, t + len);
  o.connect(f).connect(v).connect(eq.bass); o.start(t); o.stop(t + len + .02);
}
function kick(t, g = .5) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(v).connect(eq.bass); o.start(t); o.stop(t + .26); }
function hiss(t, g, len = .04, hp = 7000) {
  if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hp;
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(v).connect(eq.bass); s.start(t, Math.random() * .5); s.stop(t + len + .02);
}
let nextT = 0;
function synthStart() {
  if (!ctxOn()) return; synthStop(); nextT = ac.currentTime + .06; const tr = TRACKS[get('media.index')] || TRACKS[0];
  const s16 = 60 / tr.bpm / 4; step = Math.floor(get('media.pos') / s16);
  synthTimer = setInterval(() => {
    while (nextT < ac.currentTime + .25) { note(tr, step++, nextT, s16); nextT += s16; }
  }, 60);
}
function synthStop() { clearInterval(synthTimer); synthTimer = 0; }
function note(tr, st, t, s16) {
  const bar = Math.floor(st / 16), i = st % 16, ch = tr.prog[bar % 4], r = tr.root + ch, full = bar > 3, brk = bar % 16 > 11 && bar % 16 < 14;
  if (i === 0) for (const n of tr.mode) voice(t, r + 12 + n, s16 * 15.5, tr.style === 'calm' ? .05 : .035, tr.style === 'synth' ? 'sawtooth' : 'triangle', tr.style === 'synth' ? 900 + 500 * Math.sin(bar / 3) : 1500);
  const arp = tr.mode[(st * (tr.style === 'pop' ? 3 : 5)) % 4];
  if (tr.style === 'calm') { if (i % 6 === 0 && (st * 7) % 5 < 3) voice(t, r + 24 + arp, s16 * 7, .06, 'sine', 3000); if (i === 8) voice(t, r, s16 * 8, .1, 'sine', 500); return; }
  if (i % 2 === 0 && (full || i % 4 === 0)) voice(t, r + 24 + arp + (st % 32 > 23 ? 12 : 0), s16 * 1.7, .03, tr.style === 'synth' ? 'square' : 'triangle', 2600);
  if (full && !brk) {
    if (tr.style === 'pop' ? i === 0 || i === 7 || i === 10 : i % 4 === 0) kick(t);
    if (i === 4 || i === 12) hiss(t, .12, .12, 1800);
    if (i % 4 === 2) hiss(t, .07); else if (i % 2 === 0) hiss(t, .03);
  }
  if (i % 4 !== 0 || tr.style !== 'house') { if (i % 2 === 0) voice(t, r - 12 + (i === 14 ? 7 : 0), s16 * 1.6, .11, 'sawtooth', 420); }
}

// ---- Transport ----
function ensureEl() { if (!el) { el = new Audio(); el.preload = 'none'; el.addEventListener('ended', () => cmd('next')); el.addEventListener('error', () => { if (get('media.playing') && get('media.source') !== 'usb') { patch({ 'media.playing': false }); fire('toast', { i: 'radio', t: 'Kein Empfang', s: 'Der Sender ist gerade nicht erreichbar.' }); } }); } return el; }
function stopAll() { synthStop(); if (el) el.pause(); }

function describe() {
  const s = get('media.source');
  if (s === 'radio') { const st = get('radio.station'); patch({ 'media.title': st?.name || 'Radio', 'media.artist': st?.fm ? 'UKW' : (st?.tags || 'Online Radio'), 'media.album': '', 'media.cover': 'radio', 'media.coverUrl': st?.logo || '', 'media.dur': 0, 'media.pos': 0 }); return; }
  if (s === 'files') { const f = files[get('media.index')]; patch({ 'media.title': f?.t || 'Keine Dateien', 'media.artist': f?.a || '', 'media.album': 'USB', 'media.cover': 'file', 'media.coverUrl': '', 'media.dur': f?.d || 0 }); return; }
  const t = TRACKS[get('media.index') % TRACKS.length]; patch({ 'media.title': t.t, 'media.artist': t.a, 'media.album': t.al, 'media.cover': t.c, 'media.coverUrl': '', 'media.dur': t.d });
}
function start() {
  const s = get('media.source'); stopAll(); describe();
  if (s === 'radio') {
    const st = get('radio.station');
    if (st?.url) { ensureEl().src = st.url; elSrc = 'net'; el.volume = Math.min(1, vol()); el.play().catch(() => {}); }
  } else if (s === 'files') {
    const f = files[get('media.index')]; if (!f) { set('media.playing', false); return; }
    ensureEl(); if (el.src !== f.url) el.src = f.url; el.volume = Math.min(1, vol()); el.play().catch(() => {});
  } else synthStart();
  set('media.playing', true);
}
const count = () => (get('media.source') === 'files' ? files.length : TRACKS.length);

function handle(c, a) {
  const src = get('media.source');
  if (c === 'toggle') return get('media.playing') ? handle('pause') : start();
  if (c === 'play') return start();
  if (c === 'pause') { stopAll(); return set('media.playing', false); }
  if (c === 'next' || c === 'prev') {
    const d = c === 'next' ? 1 : -1;
    if (src === 'radio') {
      const l = get('radio.fav').length > 1 ? get('radio.fav') : (stations.length ? stations : FM); const i = l.findIndex(x => x.id === get('radio.station')?.id);
      return handle('station', l[(i + d + l.length) % l.length]);
    }
    if (c === 'prev' && get('media.pos') > 4) return handle('seek', 0);
    const n = count(); if (!n) return;
    let i = get('media.index') + d; if (get('media.shuffle')) i = Math.floor(Math.random() * n); if (get('media.repeat') === 'titel' && a === 'auto') i = get('media.index');
    patch({ 'media.index': (i + n) % n, 'media.pos': 0 }); return get('media.playing') ? start() : describe();
  }
  if (c === 'index') { patch({ 'media.index': a.i, 'media.pos': 0, 'media.source': a.s || src }); return start(); }
  if (c === 'source') { patch({ 'media.source': a, 'media.index': 0, 'media.pos': 0 }); if (a === 'radio' && !get('radio.station')) set('radio.station', stations[0] || FM[0]); return get('media.playing') ? start() : describe(); }
  if (c === 'station') { patch({ 'media.source': 'radio', 'radio.station': a }); return start(); }
  if (c === 'seek') { set('media.pos', a); if (src === 'files' && el) el.currentTime = a; else if (get('media.playing') && src !== 'radio') synthStart(); return; }
  if (c === 'say') return sayNow(typeof a === 'string' ? { text: a, kind: 'assist' } : a);
  if (c === 'amb') return ambience(a);
}
export function cmd(c, a) { if (owner) handle(c, a); else fire('media', { c, a }); }

export function addFiles(list) {
  const add = [...list].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|flac|ogg|wav|aac|opus)$/i.test(f.name)).map(f => {
    const n = f.name.replace(/\.[^.]+$/, ''); const m = n.match(/^(?:\d+[ ._-]+)?(.*?) - (.*)$/);
    const o = { url: URL.createObjectURL(f), t: m ? m[2] : n, a: m ? m[1] : 'Unbekannter Interpret', d: 0 };
    const p = new Audio(); p.preload = 'metadata'; p.src = o.url; p.onloadedmetadata = () => { o.d = p.duration || 0; if (files[get('media.index')] === o) describe(); };
    return o;
  });
  files = files.concat(add); return add.length;
}

// ---- Klangwelten der Erlebniswelt (synthetisch) ----
let amb = null;
function ambience(kind) {
  if (amb) { const a = amb; amb = null; clearInterval(a.t); a.g.gain.setTargetAtTime(0, ac.currentTime, .8); setTimeout(() => a.n.forEach(x => { try { x.stop(); } catch { /* schon aus */ } }), 4000); }
  if (!kind || !ctxOn()) return; const g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.5, ac.currentTime, 1.5); g.connect(eq.bass); hiss(ac.currentTime, .0001, .01); const n = [];
  const nz = (type, f, q, v, lfo, d) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const w = ac.createGain(); w.gain.value = v; s.connect(b).connect(w).connect(g); s.start(); n.push(s); if (lfo) { const o = ac.createOscillator(), m = ac.createGain(); o.frequency.value = lfo; m.gain.value = v * d; o.connect(m).connect(w.gain); o.start(); n.push(o); } };
  const pad = (ms, type, v) => ms.forEach((m, i) => { const o = ac.createOscillator(), w = ac.createGain(), l = ac.createOscillator(), k = ac.createGain(); o.type = type; o.frequency.value = mtof(m); o.detune.value = i * 4 - 6; w.gain.value = v; l.frequency.value = .05 + i * .021; k.gain.value = v * .6; l.connect(k).connect(w.gain); o.connect(w).connect(g); o.start(); l.start(); n.push(o, l); });
  let t = 0; const bell = (p, ms, v, len = 2.6) => { t = setInterval(() => { if (Math.random() < .7) { const o = ac.createOscillator(), w = ac.createGain(); o.frequency.value = mtof(p[Math.floor(Math.random() * p.length)]); w.gain.setValueAtTime(0, ac.currentTime); w.gain.linearRampToValueAtTime(v, ac.currentTime + .04); w.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + len); o.connect(w).connect(g); o.start(); o.stop(ac.currentTime + len + .1); } }, ms); };
  if (kind === 'ent') { nz('lowpass', 520, .4, .5, .09, .8); nz('bandpass', 1500, .5, .06, .13, .9); pad([45, 52, 57], 'sine', .05); }
  if (kind === 'aus') { nz('highpass', 3200, .3, .05, .4, .3); nz('lowpass', 300, .3, .14); pad([48, 55, 60, 64], 'sine', .045); bell([72, 76, 79, 84, 88], 1700, .07); }
  if (kind === 'anr') { pad([45, 52, 57, 61], 'triangle', .04); bell([69, 73, 76, 81], 420, .08, .5); nz('highpass', 6000, .3, .02, 2, .9); }
  if (kind === 'nap') { nz('lowpass', 420, .3, .42, .06, .7); pad([41, 48, 53], 'sine', .05); }
  amb = { g, n, t };
}

// ---- Sprachausgabe ----
let sayTimer;
export function say(text, kind = 'assist') { cmd('say', { text, kind }); }
function sayNow({ text, kind }) {
  if (!('speechSynthesis' in window)) return;
  const v = get(kind === 'nav' ? 'snd.navVol' : 'snd.assistVol') / 60; if (v <= 0) return;
  const u = new SpeechSynthesisUtterance(text.replace(/(\d),(\d)/g, '$1 Komma $2')); u.lang = 'de-DE'; u.rate = 1.03; u.volume = Math.min(1, v);
  const de = speechSynthesis.getVoices().filter(x => x.lang.startsWith('de')); if (de.length) u.voice = de.find(x => /natural|neural|google/i.test(x.name)) || de[0];
  const end = () => { clearTimeout(sayTimer); duck = 1; applySound(); };
  duck = Math.max(.12, 1 - get('snd.duck') * .1); applySound(); u.onend = u.onerror = end; sayTimer = setTimeout(end, 12000);
  if (kind !== 'nav') speechSynthesis.cancel(); speechSynthesis.speak(u);
}

export function initMedia(isOwner) {
  owner = isOwner;
  if (!owner) return;
  onEvent('media', ({ c, a }) => handle(c, a));
  on(['snd.vol', 'snd.mute', 'snd.bass', 'snd.mid', 'snd.treble', 'snd.sub', 'snd.balance'], applySound, false);
  if (get('media.source') === 'files') set('media.source', 'usb');
  if (get('media.source') === 'bt') set('media.source', 'usb');
  describe();
  setInterval(() => {
    if (!get('media.playing') || get('media.source') === 'radio') return;
    const p = get('media.source') === 'files' && el ? el.currentTime : get('media.pos') + .5;
    if (get('media.dur') && p >= get('media.dur')) handle('next', 'auto'); else set('media.pos', p);
  }, 500);
}
