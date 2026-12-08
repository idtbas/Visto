/* tv.js · a living room with one of fourteen television sets (1930–2005), a loudspeaker
   beside it and a studio microphone. Picture: tv-gl.js. Sound: tv-audio.js in an
   AudioWorklet (studio microphone → transmitter → radio path → receiver → output
   stage → loudspeaker → room). Sets, speakers and microphones: tv-models.js. */
(() => {
'use strict';
const root = document.getElementById('fernseher'); if (!root || !window.TVM) return;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt1 = v => v.toFixed(1).replace('.', ',');
const pct = v => Math.round(v * 100) + ' %';
const sgn = (v, d, u) => (v > 0.005 ? '+' : v < -0.005 ? '−' : '±') + Math.abs(v).toFixed(d).replace('.', ',') + (u ? ' ' + u : '');
const { MODELS, SPK, MIC } = window.TVM;
const ENG_SYS = [['Trichter'], ['Feldspule 20 cm'], ['Oval 13×18'], ['Rund 21 cm'], ['Rund 13 cm'], ['Rund 10 cm'], ['Rund 8 cm'], ['Rund 10 cm'], ['Winzling 3,6 cm'], ['10 cm'], ['Oval + Hochtöner'], ['Freischwinger'], ['Feldspule 25 cm'], ['Breitband 20 cm'], ['Kugel'], ['Regalbox'], ['Standbox'], ['Satellit + Sub']];
const SYS_FS = [650, 85, 105, 70, 140, 160, 220, 160, 620, 120, 110, 260, 75, 55, 120, 32, 28, 30];
const SYS_D = [3.9, 17, 13, 17, 10, 8, 6.7, 8, 3.2, 8.4, 9, 22, 20, 17, 8.7, 17, 21, 17];
const MIC_T = { kohle: 0, krist: 1, band: 2, kond: 4, dyn: 3, elek: 5 };

/* ---------- every adjustable thing ---------- */
const DEFS = [
 ['vol', 'bed', 'Lautstärke', 'k', 0.45, v => pct(v)],
 ['klang', 'bed', 'Klang', 'k', 0.7, v => v < 0.35 ? 'dunkel' : v > 0.8 ? 'hell' : 'mittel'],
 ['bri', 'bed', 'Helligkeit', 'k', 0.5, v => pct(v)],
 ['con', 'bed', 'Kontrast', 'k', 0.6, v => pct(v)],
 ['sat', 'bed', 'Farbe', 'k', 0.55, v => pct(v)],
 ['tint', 'bed', 'Farbton', 'b', 0, v => sgn(v * 45, 0, '°')],
 ['tune', 'bed', 'Feinabstimmung', 'b', 0, v => sgn(v * 1.5, 2, 'MHz')],
 ['mot', 'bed', 'Motor', 'b', 0, v => Math.round(750 * (1 + v * 0.03)) + ' U/min'],
 ['mph', 'bed', 'Bildlage', 'b', 0, v => sgn(v * 180, 0, '°')],

 ['sharp', 'bild', 'Schärfe', 'k', 0.45, v => pct(v)],
 ['chroma', 'bild', 'Farbsaum', 'k', 0.5, v => fmt1(1.6 - 1.1 * v) + ' MHz'],
 ['fmt', 'bild', 'Format', 's', 0, null, ['Ganz', 'Zoom', 'Strecken']],
 ['hpos', 'bild', 'Lage ↔', 'b', 0, v => sgn(v * 8, 0, 'mm')],
 ['vpos', 'bild', 'Lage ↕', 'b', 0, v => sgn(v * 8, 0, 'mm')],
 ['wid', 'bild', 'Breite', 'k', 0.5, v => Math.round(88 + 24 * v) + ' %'],
 ['hei', 'bild', 'Höhe', 'k', 0.5, v => Math.round(88 + 24 * v) + ' %'],
 ['pin', 'bild', 'Kissen', 'b', 0, v => sgn(v * 7, 0, '%')],
 ['pers', 'bild', 'Nachleuchten', 'k', 0.12, v => Math.round(2 + 60 * v * v) + ' ms'],
 ['temp', 'bild', 'Farbtemp.', 'k', 0.35, v => (Math.round((5000 + 4300 * v) / 100) * 100).toLocaleString('de-DE') + ' K'],
 ['il', 'bild', 'Zeilensprung', 'k', 0.4, v => pct(v)],

 ['mask', 'roehre', 'Maske', 's', 0, null, ['Lochmaske', 'Schlitzmaske', 'Streifen']],
 ['pitch', 'roehre', 'Teilung', 'k', 0.4, v => fmt1(0.4 + 0.6 * v) + ' mm'],
 ['focus', 'roehre', 'Fokus', 'k', 0.7, v => pct(v)],
 ['bloom', 'roehre', 'Überstrahlen', 'k', 0.4, v => pct(v)],
 ['curv', 'roehre', 'Wölbung', 'k', 0.5, v => pct(v)],
 ['conv', 'roehre', 'Konvergenz', 'k', 0.25, v => fmt1(v * 2) + ' mm'],
 ['halo', 'roehre', 'Streulicht', 'k', 0.4, v => pct(v)],
 ['glare', 'roehre', 'Raumlicht', 'k', 0.25, v => Math.round(v * 400) + ' lx'],
 ['breath', 'roehre', 'Bildatmen', 'k', 0.3, v => pct(v)],
 ['cam', 'roehre', 'Kamera', 's', 0, null, ['Auge', 'Zeitlupe 1:250', '1:2500']],
 ['degauss', 'roehre', 'Entmagnetisieren', 'x'],

 ['sigs', 'empfang', 'Antenne', 'k', 0.9, v => Math.round(10 + 70 * v) + ' dBµV'],
 ['ghost', 'empfang', 'Geisterbild', 'k', 0, v => pct(v)],
 ['gdel', 'empfang', 'Echo', 'k', 0.35, v => fmt1(0.4 + 3.6 * v) + ' µs'],
 ['imp', 'empfang', 'Zündfunken', 'k', 0, v => pct(v)],
 ['fade', 'empfang', 'Schwund', 'k', 0, v => pct(v)],
 ['qrm', 'empfang', 'Nachbarsender', 'k', 0, v => pct(v)],
 ['depth', 'empfang', 'Modulation', 'k', 0.8, v => pct(v)],
 ['hum', 'empfang', 'Netzbrumm', 'k', 0.15, v => pct(v)],
 ['vhold', 'empfang', 'Bildfang', 'b', 0, v => sgn(v * 4, 1, 'Hz')],
 ['hhold', 'empfang', 'Zeilenfang', 'b', 0, v => sgn(v * 500, 0, 'Hz')],

 ['amp', 'ton', 'Endstufe', 's', 1, null, ['Triode', 'Pentode', 'Gegentakt', 'Transistor', 'IC']],
 ['stereo', 'ton', 'Zweikanalton', 't', 0],
 ['bass', 'ton', 'Bässe', 'b', 0, v => sgn(v * 12, 0, 'dB')],
 ['treble', 'ton', 'Höhen', 'b', 0, v => sgn(v * 12, 0, 'dB')],
 ['nfb', 'ton', 'Gegenkopplung', 'k', 0.35, v => Math.round(v * 12) + ' dB'],
 ['supply', 'ton', 'Netzteil', 'k', 0.6, v => v < 0.3 ? 'weich' : v > 0.75 ? 'stramm' : 'normal'],
 ['buzz', 'ton', 'Bildbrumm', 'k', 0.25, v => pct(v)],
 ['whine', 'ton', 'Zeilenpfeifen', 'k', 0.35, v => pct(v)],
 ['align', 'ton', 'Demodulator', 'b', 0, v => sgn(v * 60, 0, 'kHz')],

 ['fsk', 'lsp', 'Sicke', 'k', 0.373, v => Math.round(SYS_FS[curSys()] * 0.7 * Math.pow(2.6, v)) + ' Hz'],
 ['qk', 'lsp', 'Dämpfung', 'k', 0.5, v => 'Qms ' + fmt1(3.1 * Math.pow(2.5, 1 - 2 * v))],
 ['blk', 'lsp', 'Magnet', 'k', 0.69, v => Math.round((0.45 + 0.8 * v) * 100) + ' %'],
 ['xmk', 'lsp', 'Hub', 'k', 0.45, v => Math.round((0.35 + 1.45 * v) * 100) + ' %'],
 ['breakup', 'lsp', 'Papier', 'k', 0.6, v => pct(v)],
 ['cabRes', 'lsp', 'Resonanz', 'k', 0.5, v => pct(v)],
 ['room', 'lsp', 'Raumhall', 'k', 0.35, v => pct(v)],
 ['size', 'lsp', 'Raumgröße', 'k', 0.5, v => Math.round(10 + 40 * v) + ' m²'],
 ['dist', 'lsp', 'Abstand', 'k', 0.3, v => fmt1(0.6 + 4.4 * v) + ' m'],

 ['micSrc', 'mik', 'Vor dem Mikrofon', 's', 0, null, ['Programmton', 'Aufnahme / live']],
 ['micDist', 'mik', 'Abstand', 'k', 0.3, v => Math.round(3 + 97 * v * v) + ' cm'],
 ['micGain', 'mik', 'Pegel', 'k', 0.5, v => sgn((v - 0.5) * 24, 0, 'dB')],

 ['vcol', 'werk', 'Vertikale tot', 't', 0],
 ['redlow', 'werk', 'Rot schwach', 't', 0],
 ['worn', 'werk', 'Röhre alt', 't', 0],
 ['elko', 'werk', 'Elko trocken', 't', 0],
 ['rubT', 'werk', 'Spule schleift', 't', 0],
 ['ratT', 'werk', 'Gehäuse klappert', 't', 0],
 ['looseT', 'werk', 'Wackelkontakt', 't', 0],
 ['pot', 'werk', 'Poti schmutzig', 'k', 0.3, v => pct(v)],

 ['nslow', 'neo', 'Zeit', 'k', 0, v => slowTxt(v)],
 ['nobs', 'neo', 'Wer schaut', 's', 0, null, ['Auge', 'Kamera']],
 ['nexp', 'neo', 'Belichtung', 'k', 0.3, v => expTxt(v)],
 ['nroll', 'neo', 'Rolling Shutter', 't', 1],
 ['nmode', 'neo', 'Strahl', 's', 0, null, ['Pupillen', 'Rundstrahl']],
 ['nviews', 'neo', 'Richtungen', 's', 1, null, ['1', '9', '25']],
 ['nlines', 'neo', 'Zeilen', 's', 2, null, ['180', '1080', '4K', '8K']],
 ['nstereo', 'neo', '3D für dich', 's', 0, null, ['Aus', 'Rot-Cyan', 'Kreuzblick', 'Wackeln']],
 ['nguest', 'neo', 'Gast', 't', 0],
 ['nsplit', 'neo', 'Zwei Programme', 't', 0],
 ['npriv', 'neo', 'Kamera-Sperre', 't', 1],
 ['nshade', 'neo', 'Sonnenbrille', 't', 0],
 ['nbox', 'neo', 'Strahlbreite', 'k', 0.3, v => Math.round(0.012 * Math.pow(10, v) * 619) + ' mm'],
 ['ntrk', 'neo', 'Nachführung', 'k', 0.8, v => { const f = 1 / (2 * Math.PI * 0.3 * Math.pow(10, -2.5 * v)); return (f < 10 ? fmt1(f) : Math.round(f)) + ' Hz'; }],
 ['nrpm', 'neo', 'Drehzahl', 'k', 0.75, v => Math.round((60 + 240 * v) * 60).toLocaleString('de-DE') + ' U/min'],
 ['nfoc', 'neo', 'Fleck', 'k', 0.55, v => Math.round((0.16 + 0.5 * (1 - v)) * 235) + ' % Zeile'],
 ['nbw', 'neo', 'Modulator', 'k', 0.825, v => { const b = Math.pow(10, 4 * v); return b < 1 ? Math.round(b * 1000) + ' kHz' : b < 1000 ? (b < 10 ? fmt1(b) : Math.round(b)) + ' MHz' : fmt1(b / 1000) + ' GHz'; }],
 ['nrel', 'neo', 'Video-Relief', 'k', 0.35, v => pct(v)],
 ['nspk', 'neo', 'Entspeckeln', 't', 1],
 ['nach', 'neo', 'Farbabgleich', 't', 1],
 ['nbow', 'neo', 'Bogenkorrektur', 't', 1],
 ['nsync', 'neo', 'Phasenregelung', 't', 1],
 ['nretro', 'neo', 'wie 1930', 't', 0],
 ['nsway', 'neo', 'Wiegen', 't', 1],
 ['npic', 'neo', 'Bildmodus', 's', 0, null, ['Natürlich', 'Kino', 'Lebendig']],
 ['nuiown', 'neo', 'Menü nur für mich', 't', 1],
 ['nblink', 'neo', 'Zwinkern = OK', 't', 1],
 ['nuiz', 'neo', 'Menü schwebt', 'k', 0.5, v => Math.round(1.9 + 26 * v) + ' cm']
];
const SLOWX = 7;
function slowS(v) { return Math.pow(10, -SLOWX * v); }
function slowTxt(v) { if (v < 0.004) return 'Echtzeit'; const r = 1 / slowS(v), d = Math.pow(10, Math.floor(Math.log10(r)) - 1); return '1 : ' + (Math.round(r / d) * d).toLocaleString('de-DE'); }
function slowMini(s) { const r = 1 / s; return '1:' + (r >= 1e6 ? Math.round(r / 1e5) / 10 + 'M' : r >= 1e3 ? Math.round(r / 100) / 10 + 'k' : Math.round(r)); }
function expS(v, cam) { return cam ? Math.pow(10, -4 + 4.3 * v) : 0.035 * Math.pow(10, 3 * (v - 0.3)); }
const SHUT = [8000, 4000, 2000, 1000, 500, 250, 125, 60, 30, 15, 8, 4, 2];
function expTxt(v) { const cam = P.nobs === 1, t = expS(v, cam); if (cam) { if (t >= 0.4) return fmt1(t) + ' s'; const r = 1 / t; let b = SHUT[0]; for (const x of SHUT) if (Math.abs(Math.log(x / r)) < Math.abs(Math.log(b / r))) b = x; return '1/' + b + ' s'; } return t < 1 ? Math.round(t * 1000) + ' ms' : fmt1(t) + ' s'; }
const D = {}; for (const d of DEFS) D[d[0]] = { id: d[0], tab: d[1], label: d[2], kind: d[3], def: d[4], fmt: d[5], opts: d[6] };
const P = {}; for (const d of DEFS) if (d[3] !== 'x') P[d[0]] = d[4];
const TABS = [['neo', 'Λ-Labor'], ['bed', 'Bedienung'], ['bild', 'Bild'], ['roehre', 'Röhre'], ['empfang', 'Empfang'], ['ton', 'Ton'], ['lsp', 'Lautsprecher'], ['mik', 'Mikrofon'], ['werk', 'Werkstatt']];

/* ---------- state ---------- */
let mi = MODELS.length - 1, M = MODELS[mi], ext = 0, mic = 0;
let on = false, prog = 1, ab = false, tool = 0, visible = true, mute = false, txt = false;
let audDirty = true, AC = null, node = null, anIn = null, anOut = null, inG = null, micG = null, srcV = null, srcA = null, srcM = null, srcLive = null, liveStream = null, meter = null, meterT = 0;
const pend = [];
const vid = $('tvVid'), aud = $('tvAud'), micM = $('tvMicM');
let hasVid = false, hasAud = false, hasMicF = false;
const V = { tOn: 0, tOff: 99, heat: 0, heatOff: 0, degT: 99, swT: 99, roll: 0, audPh: 0, drop: 1, dropT: 0, magS: 0, magOn: false, magX: 0.5, magY: 0.5, lp: 0, lpX: 0, lpY: 0, lpOn: false, scanB: 0, scanF: 0, seed: 0, t: 0, aplS: 0.4, white: 0, motSpd: 0, mph: 0, osdT: 0, osdK: '', osdV: 0, vis: new Array(32).fill(0.4) };
function curSys() { return ext > 0 ? SPK[ext].sys : M.snd.sysI; }
// Televisor Λ: disc phase, modulator phase, observer
const NV = { t: 0, ph: 0, sph: 0, rps: 0, del: 0, laser: 0, near: false, lock: false, th: 0, idle: 99, drag: null, Nl: 0, Nn: 0, B: 1, rev: 0, q: 1, K: 0, oledT: 0, s: 1, jaw: 0, slowPaused: null, osc: null, oscG: null };
let NEO = null, OS = null;

/* ---------- knobs in the service panel ---------- */
const shows = {};
function fmtVal(id) { const d = D[id]; return d.fmt ? d.fmt(P[id]) : ''; }
function dragValue(el, id, onSet, opts) {
 const d = D[id], lo = d.kind === 'b' ? -1 : 0; let sy = 0, sx = 0, sv = 0, pid = null, lastT = 0, lastV = 0, moved = 0;
 el.addEventListener('pointerdown', e => { pid = e.pointerId; el.setPointerCapture(pid); sy = e.clientY; sx = e.clientX; sv = opts && opts.get ? opts.get() : P[id]; lastT = performance.now(); lastV = sv; moved = 0; el.classList.add('on'); e.preventDefault(); e.stopPropagation(); ensureAudio(); wake(); });
 el.addEventListener('pointermove', e => {
  if (e.pointerId !== pid) return;
  const fine = e.shiftKey ? 0.25 : 1, dv = ((sy - e.clientY) + (e.clientX - sx) * 0.6) / 200 * (1 - lo) * fine;
  moved = Math.max(moved, Math.abs(sy - e.clientY) + Math.abs(e.clientX - sx));
  onSet(clamp(sv + dv, lo, 1));
  const t = performance.now(); if (id === 'vol' && t - lastT > 16) { sendEv('pot', Math.abs(P.vol - lastV) / ((t - lastT) / 1000) * 0.5); lastT = t; lastV = P.vol; }
 });
 const end = e => { if (e.pointerId !== pid) return; pid = null; el.classList.remove('on'); if (moved < 4 && opts && opts.tap) opts.tap(); };
 el.addEventListener('pointerup', end); el.addEventListener('pointercancel', e => { if (e.pointerId === pid) { pid = null; el.classList.remove('on'); } });
 el.addEventListener('keydown', e => {
  const st = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key];
  const cur = opts && opts.get ? opts.get() : P[id];
  if (st) { onSet(clamp(cur + st * (1 - lo) / (lo ? 2 : 1), lo, 1)); if (id === 'vol') sendEv('pot', 0.4); e.preventDefault(); }
  else if ((e.key === 'Enter' || e.key === ' ') && opts && opts.tap) { opts.tap(); e.preventDefault(); }
 });
 el.addEventListener('wheel', e => { e.preventDefault(); const cur = opts && opts.get ? opts.get() : P[id]; onSet(clamp(cur - e.deltaY / 1500 * (1 - lo), lo, 1)); if (id === 'vol') sendEv('pot', 0.3); }, { passive: false });
 el.addEventListener('dblclick', () => onSet(d.def));
}
function addShow(id, f) { (shows[id] = shows[id] || []).push(f); f(); }
function mkKnob(id, host) {
 const d = D[id], bip = d.kind === 'b';
 const w = document.createElement('div'); w.className = 'knob'; w.dataset.id = id;
 w.innerHTML = `<div class="kc" role="slider" tabindex="0" aria-label="${d.label}" aria-valuemin="${bip ? -100 : 0}" aria-valuemax="100"><i></i></div><span class="kl">${d.label}</span><output class="kv"></output>`;
 host.appendChild(w);
 const kc = w.firstChild, kv = w.lastChild, lo = bip ? -1 : 0;
 addShow(id, () => { const v = P[id], u = (v - lo) / (1 - lo); kc.style.setProperty('--a', (-135 + 270 * u) + 'deg'); kv.textContent = fmtVal(id); kc.setAttribute('aria-valuenow', Math.round(v * 100)); kc.setAttribute('aria-valuetext', kv.textContent); });
 dragValue(kc, id, v => setP(id, v));
}
function mkSeg(id, host) {
 const d = D[id], w = document.createElement('div'); w.className = 'sopt'; w.dataset.id = id;
 w.innerHTML = `<span>${d.label}</span><div class="seg" role="group" aria-label="${d.label}">${d.opts.map((o, i) => `<button type="button" data-v="${i}">${o}</button>`).join('')}</div>`;
 host.appendChild(w);
 const g = w.lastChild;
 addShow(id, () => { for (const b of g.children) b.setAttribute('aria-pressed', String(+b.dataset.v === P[id])); });
 g.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setP(id, +b.dataset.v); sendEv('click'); } });
}
function mkTog(id, host) {
 const d = D[id], b = document.createElement('button'); b.type = 'button'; b.className = 'tog'; b.dataset.id = id;
 b.innerHTML = `<span class="sw"></span>${d.label}`; host.appendChild(b);
 addShow(id, () => b.setAttribute('aria-pressed', String(!!P[id])));
 b.addEventListener('click', () => { setP(id, P[id] ? 0 : 1); sendEv('click'); });
}
function refresh(id) { for (const f of shows[id] || []) f(); }
function setP(id, v) {
 if (P[id] === v) return; P[id] = v; refresh(id); refreshFront(); audDirty = true;
 if (id === 'vol' && M.osd && on) { V.osdT = 2; V.osdK = 'vol'; }
 wake();
}
const tabBar = $('tvTabs'), panel = $('tvKnobs'), pages = {};
for (const [t, name] of TABS) {
 const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.t = t; b.textContent = name; tabBar.appendChild(b);
 const pg = document.createElement('div'); pg.className = 'page'; pg.setAttribute('role', 'tabpanel'); pg.hidden = true; panel.appendChild(pg); pages[t] = { b, pg };
 for (const d of DEFS) if (d[1] === t) {
  if (d[3] === 'k' || d[3] === 'b') mkKnob(d[0], pg);
  else if (d[3] === 's') mkSeg(d[0], pg);
  else if (d[3] === 't') mkTog(d[0], pg);
  else if (d[3] === 'x') { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn dg'; bt.dataset.id = d[0]; bt.textContent = d[2]; pg.appendChild(bt); bt.addEventListener('click', () => { wake(); degauss(true); }); }
 }
 if (t === 'mik') { const r = document.createElement('div'); r.className = 'mikrow'; r.innerHTML = '<label class="btn file">Aufnahme<input type="file" id="tvFileM" accept="audio/*,video/*"></label><button type="button" class="btn" id="tvLive" aria-pressed="false">Live</button><span class="micm" id="tvMicMeter"><i></i></span>'; pg.appendChild(r); }
}
let tabNow = 'bed';
function showTab(t) { tabNow = t; for (const k in pages) { const on2 = k === t; pages[k].pg.hidden = !on2; pages[k].b.setAttribute('aria-selected', String(on2)); } }
tabBar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.t); });
showTab('bed');
// which controls make sense on the current set
function relevance() {
 const mono = !!M.tube.mono, col = M.std.col, mech = !!M.std.mech;
 const hide = { sat: mono || mech, tint: col !== 2 || mono, mot: !mech, mph: !mech, chroma: mono, temp: mono || mech, mask: mono || mech, pitch: mono || mech, conv: mono || mech, degauss: !M.snd.deg, stereo: !M.snd.stereo, depth: M.std.mod !== 1, fade: M.std.mod !== 1, qrm: M.std.mod !== 1, align: M.std.mod === 1, whine: !M.std.lineHz || M.std.lineHz > 20000, il: !M.std.il, cam: mech, vhold: mech, hhold: mech, focus: mech, bloom: mech, curv: mech, breath: mech, pin: mech, halo: mech, vcol: mech, redlow: mono || mech };
 if (M.neo) { for (const d of DEFS) if (['bild', 'roehre', 'empfang'].includes(d[1])) hide[d[0]] = true; Object.assign(hide, { tint: 1, tune: 1, whine: 1, buzz: 1, align: 1, vcol: 1, redlow: 1, worn: 1, degauss: 1, nretro: 1 }); }
 else for (const d of DEFS) if (d[1] === 'neo') hide[d[0]] = true;
 for (const el of panel.querySelectorAll('[data-id]')) el.hidden = !!hide[el.dataset.id];
 for (const t in pages) pages[t].b.hidden = ![...pages[t].pg.querySelectorAll('[data-id]')].some(e => !e.hidden);
 if (pages[tabNow].b.hidden || (M.neo && tabNow === 'bed')) showTab(M.neo ? 'neo' : 'bed');
}
const pre = $('tvPresets');
for (const [k, l] of [['werk', 'Werkszustand'], ['alt', 'Alt und müde']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = l; b.dataset.k = k; pre.appendChild(b); }
pre.addEventListener('click', e => {
 const b = e.target.closest('button'); if (!b) return;
 applyParams();
 if (b.dataset.k === 'alt') { const o = { worn: 1, pers: 0.3, conv: Math.min(1, P.conv + 0.4), focus: P.focus * 0.7, pot: 0.85, supply: 0.3, hum: 0.35, breakup: 0.8, fsk: 0.62, blk: 0.45, temp: 0.22, sat: 0.42, bri: 0.56, ratT: 1, sigs: 0.72, ghost: 0.18, nfb: P.nfb * 0.6, whine: 0.55 }; for (const id in o) setP(id, o[id]); }
 sendEv('click');
});
const svcBtn = $('tvSvcBtn'), svc = $('tvSvc');
svcBtn.addEventListener('click', () => { const open = svc.hidden; svc.hidden = !open; svcBtn.setAttribute('aria-expanded', String(open)); if (open) svc.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); wake(); });

/* ---------- audio ---------- */
function AP() {
 const src = M.neo ? (prog === 3 && !hasAud && NV.s > 0.9 ? 1 : 0) : (prog === 1 && !hasAud ? 1 : 0);
 const sigEff = M.neo ? (prog === 0 && !hasVid ? 0 : P.sigs) : (prog === 3 || (prog === 0 && !hasVid)) ? 0 : P.sigs;
 const s = M.snd, st = M.std, micEntry = mic > 0 ? MIC[mic - 1] : null;
 return {
  src, vol: mute ? 0 : P.vol, klang: P.klang, bass: P.bass, treble: P.treble,
  mod: st.mod, dev: st.dev || 50000, tau: st.tau || 50e-6, bwA: st.bwA || 9000, ifBw: st.ifBw || 9000, depth: P.depth, pos: st.pos, lineHz: st.lineHz || 0, fieldHz: st.field, visX: s.visX || 0, motor: s.motor || 0, motorSet: V.motSpd,
  warm: s.warm, deg: s.deg ? 1 : 0, crt: s.crt ? 1 : 0, clickT: s.clickT,
  sig: sigEff, tune: P.tune, imp: P.imp, buzz: P.buzz, apl: V.aplS, white: V.white, align: P.align, fade: st.mod === 1 ? P.fade : 0, qrm: st.mod === 1 ? P.qrm : 0,
  amp: P.amp, nfb: P.nfb, supply: P.supply, hum: P.hum, whine: P.whine, pot: P.pot, loose: P.looseT ? 0.8 : 0, elko: P.elko ? 1 : 0,
  sysI: s.sysI, sysE: ext > 0 ? SPK[ext].sys : 0, out: ext > 0 ? 1 : 0, stereo: s.stereo && P.stereo ? 1 : 0,
  fsMul: 0.7 * Math.pow(2.6, P.fsk), qMul: Math.pow(2.5, 1 - 2 * P.qk), xmMul: 0.35 + 1.45 * P.xmk, blMul: 0.45 + 0.8 * P.blk,
  breakup: P.breakup, rub: P.rubT ? 0.8 : 0, rattle: P.ratT ? 0.85 : 0, cabRes: P.cabRes, room: P.room, size: P.size, dist: 0.6 + 4.4 * P.dist, bypass: ab ? 1 : 0,
  micOn: micEntry ? 1 : 0, micT: micEntry ? MIC_T[micEntry.id] : 0, micSrc: P.micSrc === 0 ? 1 : 0, micDist: 0.03 + 0.97 * P.micDist * P.micDist, micGain: Math.pow(10, (P.micGain - 0.5) * 24 / 20) * 0.5,
  vis: V.vis
 };
}
function post(msg) { if (!node) { pend.push(msg); return; } if (node.port) node.port.postMessage(msg); else { if (msg.p) node.eng.setParams(msg.p); if (msg.ev) node.eng.event(msg.ev, msg.v); } }
function sendEv(ev, v) { if (AC) post({ ev, v }); }
function pushAudio() { if (AC) post({ p: AP() }); audDirty = false; }
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function connectMedia() {
 if (!AC) return;
 try { if (hasVid && !srcV) { srcV = AC.createMediaElementSource(vid); srcV.connect(inG); } } catch (e) { console.warn(e); }
 try { if (hasAud && !srcA) { srcA = AC.createMediaElementSource(aud); srcA.connect(inG); } } catch (e) { console.warn(e); }
 try { if (hasMicF && !srcM) { srcM = AC.createMediaElementSource(micM); srcM.connect(micG); } } catch (e) { console.warn(e); }
}
function ensureAudio() {
 if (AC) { if (AC.state !== 'running') AC.resume(); return; }
 try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
 const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
 AC = new C({ latencyHint: 'interactive' });
 AC.resume();
 inG = AC.createGain(); inG.channelCount = 2; inG.channelCountMode = 'explicit'; inG.channelInterpretation = 'speakers';
 micG = AC.createGain(); micG.channelCount = 1; micG.channelCountMode = 'explicit'; micG.channelInterpretation = 'speakers';
 anIn = AC.createAnalyser(); anOut = AC.createAnalyser();
 anIn.fftSize = anOut.fftSize = 2048; anIn.smoothingTimeConstant = anOut.smoothingTimeConstant = 0.55;
 inG.connect(anIn);
 const spl = AC.createChannelSplitter(2), mrg = AC.createChannelMerger(3);
 inG.connect(spl); spl.connect(mrg, 0, 0); spl.connect(mrg, 1, 1); micG.connect(mrg, 0, 2);
 connectMedia();
 const fin = () => {
  mrg.connect(node); node.connect(anOut); anOut.connect(AC.destination); root.dataset.audio = node.port ? 'worklet' : 'script';
  post({ p: AP() }); if (on) post({ ev: 'power', v: 1 });
  for (const m of pend.splice(0)) post(m);
 };
 const fallback = () => loadScript('tv-audio.js').then(() => {
  const eng = new window.TVAudioEngine(AC.sampleRate); eng.onMeter = m => { meter = m; meterT = performance.now(); };
  node = AC.createScriptProcessor(1024, 3, 2); node.channelInterpretation = 'discrete'; node.eng = eng;
  node.onaudioprocess = ev => { const ib = ev.inputBuffer, ob = ev.outputBuffer; eng.process(ib.getChannelData(0), ib.getChannelData(1), [ob.getChannelData(0), ob.getChannelData(1)], ob.length, ib.numberOfChannels > 2 ? ib.getChannelData(2) : null); };
  fin();
 });
 if (AC.audioWorklet && window.AudioWorkletNode) {
  AC.audioWorklet.addModule('tv-audio.js').then(() => {
   node = new AudioWorkletNode(AC, 'tv-audio', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 3, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
   node.port.onmessage = e => { meter = e.data; meterT = performance.now(); };
   fin();
  }).catch(e => { console.warn('worklet', e); fallback(); });
 } else fallback();
}
root.addEventListener('pointerdown', () => { if (AC && AC.state !== 'running') AC.resume(); }, { passive: true });

/* ---------- toast ---------- */
const toastEl = $('tvToast'); let toastT = 0;
function toast(t, ms) { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms || 4200); }

/* ---------- media ---------- */
const tPlay = $('tvPlay'), tSeek = $('tvSeek'), tTime = $('tvTime'), bVid = $('tvVidBtn');
function cur() { return prog === 0 && hasVid ? vid : (M.neo ? prog > 0 : (prog === 1 || prog === 2)) && hasAud ? aud : null; }
function mmss(s) { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); }
function syncTransport() {
 const m = cur(); tPlay.disabled = tSeek.disabled = !m;
 const playing = m && !m.paused; tPlay.setAttribute('aria-label', playing ? 'Pause' : 'Abspielen'); tPlay.classList.toggle('pl', !!playing);
 if (m && isFinite(m.duration)) { tSeek.max = m.duration; tSeek.value = m.currentTime; tTime.textContent = mmss(m.currentTime) + ' / ' + mmss(m.duration); }
 else tTime.textContent = m ? mmss(m.currentTime) : '–:––';
 bVid.classList.toggle('hint', prog === 0 && !hasVid && on);
}
function playCur() { const m = cur(); if (m && on) { const pr = m.play(); if (pr && pr.catch) pr.catch(() => { }); } syncTransport(); }
function pauseAll() { vid.pause(); aud.pause(); }
for (const m of [vid, aud]) for (const ev of ['play', 'pause', 'timeupdate', 'durationchange', 'ended']) m.addEventListener(ev, syncTransport);
tPlay.addEventListener('click', () => { ensureAudio(); const m = cur(); if (!m) return; if (!on) setPower(true); if (m.paused) playCur(); else m.pause(); });
tSeek.addEventListener('input', () => { const m = cur(); if (m) m.currentTime = +tSeek.value; });
function loadFile(inp, el, kind) {
 const f = inp.files && inp.files[0]; if (!f) return;
 ensureAudio();
 if (el.dataset.url) URL.revokeObjectURL(el.dataset.url);
 const u = URL.createObjectURL(f); el.dataset.url = u; el.src = u; el.load();
 if (kind === 'v') hasVid = true; else if (kind === 'a') hasAud = true; else hasMicF = true;
 connectMedia(); inp.value = ''; audDirty = true;
 if (kind === 'm') { setP('micSrc', 1); if (!mic) setMic(5); stopLive(); micM.play().catch(() => { }); toast('Die Aufnahme spricht jetzt ins Studiomikrofon.'); return; }
 if (!on) setPower(true);
 const target = kind === 'v' ? 0 : M.neo ? (prog === 0 ? 1 : prog) : (prog === 2 ? 2 : 1);
 if (prog !== target) setProg(target); else { pauseAll(); playCur(); }
 if (M.neo && OS && NV.booted) { if (kind === 'v') OS.close(); else { OS.toast('Musik läuft', f.name.length > 34 ? f.name.slice(0, 32) + '…' : f.name); OS.touch(); } }
}
$('tvFileV').addEventListener('change', e => loadFile(e.target, vid, 'v'));
$('tvFileA').addEventListener('change', e => loadFile(e.target, aud, 'a'));
$('tvFileM').addEventListener('change', e => loadFile(e.target, micM, 'm'));
const bLive = $('tvLive');
function stopLive() { if (liveStream) { for (const t of liveStream.getTracks()) t.stop(); liveStream = null; } if (srcLive) { try { srcLive.disconnect(); } catch (e) { } srcLive = null; } bLive.setAttribute('aria-pressed', 'false'); }
bLive.addEventListener('click', async () => {
 ensureAudio();
 if (liveStream) { stopLive(); return; }
 try {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('none');
  liveStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  srcLive = AC.createMediaStreamSource(liveStream); srcLive.connect(micG); micM.pause();
  bLive.setAttribute('aria-pressed', 'true'); setP('micSrc', 1); if (!mic) setMic(5);
  toast('Live: Kopfhörer aufsetzen, sonst pfeift es.');
 } catch (e) { stopLive(); toast('Das echte Mikrofon ist in dieser Ansicht gesperrt. Nimm mit „Aufnahme“ etwas auf, das klingt dann durchs Studiomikrofon.', 6500); }
});
const bAB = $('tvAB');
bAB.addEventListener('click', () => { ab = !ab; bAB.setAttribute('aria-pressed', String(ab)); audDirty = true; });
const segTool = $('tvTool');
segTool.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tool = +b.dataset.v; for (const x of segTool.children) x.setAttribute('aria-pressed', String(x === b)); });

/* ---------- power, programmes, OSD ---------- */
function setPower(v) {
 if (on === v) return;
 on = v; V.osdT = 0;
 if (v) { V.tOn = 0; V.tOff = 99; V.degT = M.snd.deg ? -0.06 : 99; playCur(); if (mic && P.micSrc === 1 && hasMicF && !liveStream) micM.play().catch(() => { }); }
 else { V.tOff = 0; V.heatOff = V.heat; pauseAll(); micM.pause(); txt = false; }
 sendEv('power', v ? 1 : 0); syncTransport(); refreshFront(); hintPower(); wake(); audDirty = true;
 root.classList.toggle('poweron', v);
}
function setProg(n) {
 const np = M.neo ? 5 : 4; n = ((n % np) + np) % np;
 if (n === prog) { refreshFront(); return; }
 prog = n; pauseAll(); V.swT = 0; if (!M.neo) sendEv('chan'); audDirty = true; progDirty = true; txt = false;
 if (M.osd && on) { V.osdT = 3; V.osdK = 'prog'; }
 if (M.neo && OS && on && NV.booted) OS.toast(appName(n), n === 0 && !hasVid ? 'Noch kein Video · Start → Mediathek' : null);
 playCur(); refreshFront(); wake();
}
function degauss(manual) { V.degT = 0; if (manual) sendEv('degauss'); }
const PROGN = ['VIDEO', 'TEST', 'UHR', 'LEER'];

/* ---------- the set's own controls ---------- */
const cab = $('cab'), ctlHost = $('tvCtl'), stage = $('stage');
let frontShow = [];
function refreshFront() { for (const f of frontShow) f(); }
function pct2(v, of) { return (v / of * 100) + '%'; }
function buildFront() {
 ctlHost.innerHTML = ''; frontShow = [];
 for (const c of M.ctl) {
  const t = c[0];
  if (t === 'k') {
   const [, id, x, y, d, st, flag] = c, pw = flag === 'pw', def = D[id], bip = def.kind === 'b', lo = bip ? -1 : 0;
   const el = document.createElement('div'); el.className = 'fc fk st-' + st; el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', def.label + (pw ? ' und Netzschalter' : ''));
   el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(d, M.W);
   el.innerHTML = '<i></i><output></output>'; ctlHost.appendChild(el);
   const out = el.lastChild;
   const get = () => pw && !on ? 0 : P[id];
   frontShow.push(() => { const v = get(), u = (v - lo) / (1 - lo); el.style.setProperty('--a', (-135 + 270 * u) + 'deg'); out.textContent = pw && !on ? 'aus' : fmtVal(id); el.setAttribute('aria-valuetext', out.textContent); });
   dragValue(el, id, v => {
    if (pw) { if (v < 0.03) { if (on) { setPower(false); sendEv('click'); } refreshFront(); return; } if (!on) { setPower(true); } }
    if (id === 'mot' || id === 'mph') audDirty = true;
    setP(id, v); refreshFront();
   }, { get, tap: pw ? () => { if (on) setPower(false); else { if (P.vol < 0.05) setP('vol', 0.35); setPower(true); } } : null });
  } else if (t === 'sel') {
   const [, x, y, d, st] = c;
   const el = document.createElement('div'); el.className = 'fc fk sel st-' + st; el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Programmwahl'); el.setAttribute('aria-valuemin', '1'); el.setAttribute('aria-valuemax', '4');
   el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(d, M.W);
   el.innerHTML = '<i></i>' + [1, 2, 3, 4].map((n, i) => `<b style="--p:${-60 + i * 40}deg">${n}</b>`).join('');
   ctlHost.appendChild(el);
   frontShow.push(() => { el.style.setProperty('--a', (-60 + prog * 40) + 'deg'); el.setAttribute('aria-valuenow', prog + 1); el.setAttribute('aria-valuetext', 'Programm ' + (prog + 1) + ', ' + PROGN[prog]); });
   let pid = null, sx = 0, sy = 0, sp = 0, mv = 0;
   el.addEventListener('pointerdown', e => { pid = e.pointerId; el.setPointerCapture(pid); sx = e.clientX; sy = e.clientY; sp = prog; mv = 0; e.preventDefault(); e.stopPropagation(); ensureAudio(); });
   el.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const dv = (e.clientX - sx) - (e.clientY - sy); mv = Math.max(mv, Math.abs(dv)); const n = clamp(sp + Math.round(dv / 34), 0, 3); if (n !== prog) { setProg(n); sendEv('click'); } });
   el.addEventListener('pointerup', e => { if (e.pointerId !== pid) return; pid = null; if (mv < 6) { setProg((prog + 1) % 4); sendEv('click'); } });
   el.addEventListener('keydown', e => { const st2 = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (st2) { setProg(clamp(prog + st2, 0, 3)); sendEv('click'); e.preventDefault(); } });
  } else if (t === 'keys') {
   const [, x, y, w, h, st, lab] = c;
   const el = document.createElement('div'); el.className = 'fc0 fkeys st-' + st + (lab ? ' ' + lab : ''); el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Programmtasten');
   el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(w, M.W); el.style.height = pct2(h, M.H);
   if (M.keysn) {
    el.setAttribute('aria-label', 'Tasten'); el.innerHTML = M.keysn.map(q => `<button type="button" data-k="${q[0]}" data-n="${q[2]}" aria-label="${q[1]}">${q[1]}</button>`).join(''); ctlHost.appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (e.detail) b.blur(); ensureAudio(); sendEv('click'); if (!on) { setPower(true); return; } neoKey(b.dataset.k); });
    continue;
   }
   const pn = M.progn || PROGN; el.innerHTML = [0, 1, 2, 3].map(n => `<button type="button" data-p="${n}" data-n="${n + 1}" data-l="${pn[n]}" aria-label="Programm ${n + 1}, ${pn[n]}">${st === 'neo' ? pn[n] : n + 1}</button>`).join('');
   ctlHost.appendChild(el);
   frontShow.push(() => { for (const b of el.children) b.setAttribute('aria-pressed', String(+b.dataset.p === prog)); });
   el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ensureAudio(); setProg(+b.dataset.p); sendEv('click'); });
  } else if (t === 'pwr') {
   const [, x, y, w, h, st, lab] = c;
   const el = document.createElement('button'); el.type = 'button'; el.className = 'fc0 fpw st-' + st; el.setAttribute('aria-label', 'Netzschalter'); if (lab) el.dataset.l = lab;
   el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(w, M.W); el.style.height = pct2(h, M.H);
   el.innerHTML = '<span></span>'; ctlHost.appendChild(el);
   frontShow.push(() => el.setAttribute('aria-pressed', String(on)));
   el.addEventListener('click', e => { ensureAudio(); setPower(!on); if (M.neo && e.detail) el.blur(); });
  } else if (t === 'led') {
   const [, x, y, d] = c; const el = document.createElement('span'); el.className = 'fled' + (M.neo ? ' neo' : ''); el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(d, M.W); ctlHost.appendChild(el);
   if (M.neo) NV.led = el; frontShow.push(() => el.classList.toggle('on', M.neo ? NV.lock : on));
  } else if (t === 'oled') {
   const [, x, y, w, h] = c; const el = document.createElement('div'); el.className = 'foled'; el.setAttribute('role', 'status'); el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(w, M.W); el.style.height = pct2(h, M.H); ctlHost.appendChild(el); NV.oled = el; NV.oledTxt = '';
  } else if (t === 'pm' || t === 'vm') {
   const [, x, y, w, h] = c; const el = document.createElement('div'); el.className = 'fc0 fpm';
   el.style.left = pct2(x, M.W); el.style.top = pct2(y, M.H); el.style.width = pct2(w, M.W); el.style.height = pct2(h, M.H);
   el.innerHTML = t === 'pm' ? '<button type="button" data-d="-1" aria-label="Programm zurück">P−</button><button type="button" data-d="1" aria-label="Programm vor">P+</button>' : '<button type="button" data-d="-1" aria-label="Leiser">−</button><button type="button" data-d="1" aria-label="Lauter">+</button>';
   ctlHost.appendChild(el);
   el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ensureAudio(); const d = +b.dataset.d; if (!on) { setPower(true); return; } if (t === 'pm') setProg(prog + d); else setP('vol', clamp(P.vol + d * 0.05, 0, 1)); sendEv('click'); });
  }
 }
 refreshFront();
 hintPower();
}
function hintPower() { const p = ctlHost.querySelector('.fpw') || ctlHost.querySelector('.fk:not(.sel)'); for (const x of ctlHost.querySelectorAll('.hint')) x.classList.remove('hint'); if (p && !on) p.classList.add('hint'); }

/* ---------- remote control ---------- */
const remote = $('tvRemote');
remote.addEventListener('click', e => {
 const b = e.target.closest('button'); if (!b) return; ensureAudio(); const a = b.dataset.a;
 if (a === 'pw') setPower(!on);
 else if (!on) { setPower(true); return; }
 else if (a === 'p') setProg(+b.dataset.v);
 else if (a === 'pm') setProg(prog + (+b.dataset.v));
 else if (a === 'vm') { mute = false; setP('vol', clamp(P.vol + (+b.dataset.v) * 0.05, 0, 1)); }
 else if (a === 'mute') { mute = !mute; audDirty = true; if (M.osd) { V.osdT = 2; V.osdK = mute ? 'mute' : 'vol'; } }
 else if (a === 'txt') { txt = !txt; progDirty = true; }
 sendEv('click'); wake();
});

const remoteL = $('tvRemoteL');
remoteL.addEventListener('click', e => {
 const b = e.target.closest('button'); if (!b) return; if (e.detail) b.blur(); ensureAudio(); const k = b.dataset.k;
 if (k === 'pw') { setPower(!on); sendEv('click'); return; }
 if (!on) { setPower(true); return; }
 neoKey(k);
});

/* ---------- choosing set, speaker and microphone ---------- */
const navM = $('tvModels'), spkChips = $('tvSpk'), micChips = $('tvMic');
MODELS.forEach((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.innerHTML = `<b>${m.y}</b><span>${m.n}</span>`; b.setAttribute('aria-label', `${m.y}, ${m.n}`); navM.appendChild(b); });
SPK.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.innerHTML = s.y ? `${s.n} <small>${s.y}</small>` : s.n; spkChips.appendChild(b); });
['Aus'].concat(MIC.map(m => m.n)).forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.innerHTML = i ? `${n} <small>${MIC[i - 1].y}</small>` : n; micChips.appendChild(b); });
function pressChips(host, i) { for (const b of host.children) b.setAttribute('aria-pressed', String(+b.dataset.i === i)); }
navM.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ensureAudio(); selectModel(+b.dataset.i); } });
spkChips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ext = +b.dataset.i; pressChips(spkChips, ext); audDirty = true; refresh('fsk'); layout(); sendEv('click'); } });
function setMic(i) { const was = mic; mic = i; pressChips(micChips, mic); audDirty = true; if (!was !== !mic) layout(); drawMic(); if (!mic) micM.pause(); else if (on && P.micSrc === 1 && hasMicF && !liveStream) micM.play().catch(() => { }); }
micChips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ensureAudio(); setMic(+b.dataset.i); } });
function applyParams() {
 for (const d of DEFS) if (d[3] !== 'x' && d[1] !== 'mik') P[d[0]] = d[4];
 const t = M.tube, s = M.snd;
 const map = { mask: t.mask, pitch: t.pitch, curv: t.curv, focus: t.focus, bloom: t.bloom, conv: t.conv, temp: t.temp, amp: s.amp, nfb: s.nfb, fade: s.fade, qrm: s.qrm, depth: s.depth, hum: s.hum, buzz: s.buzz, stereo: s.stereo };
 for (const k in map) if (map[k] !== undefined) P[k] = map[k];
 Object.assign(P, M.pre || {});
 for (const id in shows) refresh(id);
 audDirty = true;
}
function selectModel(i) {
 if (on) setPower(false);
 V.heat = 0; V.heatOff = 0; V.tOff = 99; V.motSpd = 0; V.mph = 0; txt = false; mute = false;
 mi = i; M = MODELS[i]; pressChips(navM, i);
 if (!M.neo && window.TVCAM && TVCAM.on) { TVCAM.stop(); $('camBox').hidden = true; }
 applyParams(); relevance();
 if (G) { G.setLines(M.std.SW, activeLines(M.std.lines)); G.magF.fill(0); G.magDirty = true; }
 remote.hidden = !M.remote; remoteL.hidden = !M.neo;
 demoStop(); const neo = !!M.neo; lab.hidden = !neo; hero.hidden = !neo; if (!neo) { labCap.hidden = true; if (window.TVXPL) TVXPL.close(); } segTool.hidden = neo; NV.led = null; NV.oled = null;
 Object.assign(NV, { t: 0, ph: 0, sph: 0, rps: 0, del: 0, laser: 0, near: false, lock: false, Nl: 0, K: 0 });
 if (neo && !OS && window.LOS) OS = window.LOS(osApi);
 if (OS) OS.reset(); NV.booted = false; NV.op = 0;
 if (!neo && prog > 3) prog = 1;
 if (neo && G && !NEO) { try { NEO = window.TVNEO(G); } catch (e) { console.error('Λ shader', e); msg.hidden = false; msg.textContent = 'Der Televisor Λ braucht WebGL2.'; } }
 scr.style.boxShadow = ''; NV.glow = 0;
 if (neo) { if (prog === 2 && !hasAud) prog = 1; } else { if (NV.oscG) { NV.oscG.gain.value = 0; NV.oscG2.gain.value = 0; } camOv.hidden = true; for (const m of [vid, aud]) { m.playbackRate = 1; m.preservesPitch = true; } NV.slowPaused = null; }
 cv.setAttribute('aria-label', neo ? 'Bildschirm des Televisor Λ. Antippen bedient das Menü, waagrecht ziehen bewegt deinen Kopf vor dem Gerät. Pfeiltasten, Eingabe und Escape steuern das Menü.' : 'Bildschirm. Antippen zeigt eine Lupe, im Modus Magnet verbiegt der Finger den Strahl.');
 $('tvPlate').textContent = `${M.y} · ${M.n} · ${M.d}`;
 root.classList.toggle('isneo', neo); buildFront(); layout(); progDirty = true;
 const sb = navM.children[i]; if (sb && sb.scrollIntoView) sb.scrollIntoView({ block: 'nearest', inline: 'center' });
 wake();
}
function activeLines(n) { return { 30: 30, 405: 377, 441: 410, 525: 483, 625: 575, 819: 737 }[n] || n; }

/* ---------- the room: layout and drawings ---------- */
const cvDisc = $('cvDisc'), cvRoom = $('cvRoom'), cvCab = $('cvCab'), cvExt = $('cvExt'), cvMic = $('cvMic'), studio = $('studio'), scr = $('tvScr'), cv = $('glTv');
const L = { W: 0, H: 0, k: 1, ek: 1, mk: 1, d: 1 };
function layout() {
 const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
 const d = Math.min(window.devicePixelRatio || 1, 2); L.W = W; L.H = H; L.d = d;
 const narrow = W < 640, m = M, neo = !!m.neo, floorY = Math.round(H * (neo ? 0.93 : narrow ? 0.9 : 0.89));
 const table = m.stand === 'table', tableH = table ? Math.round(H * (m.tableH || (narrow ? 0.18 : 0.21))) : 0;
 const diag = Math.hypot(m.W, m.H), sf = clamp(Math.pow(diag / 120, 0.32), 0.56, 1);
 const wMax = W * (neo ? (narrow ? 0.97 : 0.9) : narrow ? 0.66 : 0.54), hMax = floorY - tableH - H * (neo ? 0.03 : 0.05);
 const k = Math.min(wMax / m.W, hMax / m.H) * sf; L.k = k;
 const cw = m.W * k, ch = m.H * k, cx = W * (narrow && !neo ? 0.47 : 0.5) - cw / 2, cy = floorY - tableH - ch;
 Object.assign(cab.style, { left: cx + 'px', top: cy + 'px', width: cw + 'px', height: ch + 'px' });
 cvCab.width = Math.round(cw * d); cvCab.height = Math.round(ch * d);
 const s = m.scr; Object.assign(scr.style, { left: pct2(s.x, m.W), top: pct2(s.y, m.H), width: pct2(s.w, m.W), height: pct2(s.h, m.H) });
 scr.className = 'scr sh-' + s.shape + (scr.classList.contains('full') ? ' full' : '');
 scr.style.borderRadius = s.shape === 'round' || s.shape === 'lens' ? '50%' : `${(s.rr || 0.1) * 100 * s.h / s.w}% / ${(s.rr || 0.1) * 100}%`;
 scr.style.setProperty('--asp', s.w / s.h);
 const c = cvCab.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvCab.width, cvCab.height);
 if (s.shape !== 'neo') TVM.tubeRim(c, k * d, s, s.shape); m.draw.call(m, c, k * d);
 if (m.neo) { const ch3 = m.chamber; Object.assign(cvDisc.style, { display: 'block', left: pct2(ch3.x, m.W), top: pct2(ch3.y, m.H), width: pct2(ch3.w, m.W), height: pct2(ch3.h, m.H) }); cvDisc.width = Math.round(ch3.w * k * d); cvDisc.height = Math.round(ch3.h * k * d); NV.discDirty = true; }
 else cvDisc.style.display = 'none';
 // loudspeaker beside
 const sp = ext > 0 ? SPK[ext] : (m.id === 't30' ? SPK[1] : null);
 const sx0 = cx + cw + W * 0.025, sx1 = W - W * 0.02, slotW = Math.max(0, sx1 - sx0);
 let er = null;
 if (sp && slotW > 30) {
  const ssf = clamp(Math.pow(Math.hypot(sp.W, sp.H) / 110, 0.4), 0.55, 1);
  const ek = Math.min(slotW / sp.W, (floorY - H * 0.06) / sp.H) * ssf; L.ek = ek;
  const ew = sp.W * ek, eh = sp.H * ek, ex = sx0 + (slotW - ew) / 2, ey = floorY - eh + 2;
  Object.assign(cvExt.style, { display: 'block', left: ex + 'px', top: ey + 'px', width: ew + 'px', height: eh + 'px' });
  cvExt.width = Math.round(ew * d); cvExt.height = Math.round(eh * d); er = { ex, ey, ew, eh, sp };
  cvExt.setAttribute('aria-label', `Lautsprecher: ${sp.n}`);
 } else cvExt.style.display = 'none';
 L.er = er; drawExt(0);
 // studio
 const stW = cx - W * 0.045;
 if (stW > 70) { const sw = Math.min(stW * 0.82, H * 0.3, 190), sh2 = mic ? Math.min(floorY - H * 0.14, sw * 2.25) : Math.min(floorY - H * 0.14, sw * 1.15); Object.assign(studio.style, { display: 'block', left: (cx - sw) / 2 + 'px', top: H * 0.06 + 'px', width: sw + 'px', height: sh2 + 'px' }); }
 else studio.style.display = 'none';
 drawMic();
 // room canvas
 cvRoom.width = Math.round(W * d); cvRoom.height = Math.round(H * d);
 const r = cvRoom.getContext('2d'); r.setTransform(d, 0, 0, d, 0, 0);
 const era = TVM.room(r, W, H, m.y, floorY);
 if (er) { // speaker cable from the back of the set
  r.strokeStyle = '#111'; r.lineWidth = 2.2; r.beginPath(); r.moveTo(cx + cw * 0.92, cy + ch * 0.8); r.bezierCurveTo(cx + cw * 1.02, floorY + 4, er.ex - 20, floorY + 10, er.ex + er.ew * 0.5, floorY - 3); r.stroke();
  TVM.shadowBelow(r, er.ex + er.ew * 0.08, floorY, er.ew * 0.84, Math.max(8, er.ew * 0.12));
 }
 if (table) { const tw = Math.max(cw * 1.3, W * 0.3), tx = cx + cw / 2 - tw / 2; TVM.shadowBelow(r, tx, floorY, tw, 14); TVM.sideboard(r, tx, floorY - tableH, tw, tableH, era); TVM.shadowBelow(r, cx + cw * 0.06, floorY - tableH, cw * 0.88, Math.max(5, ch * 0.05)); }
 else TVM.shadowBelow(r, cx + cw * 0.04, floorY, cw * 0.92, Math.max(10, ch * 0.06));
 $('tvPlate').style.top = (floorY + (H - floorY) * 0.5) + 'px';
 for (const el of ctlHost.querySelectorAll('.sel')) el.classList.toggle('tiny', el.offsetWidth < 40);
 for (const el of ctlHost.querySelectorAll('.fkeys.dymo')) el.classList.toggle('tiny', el.offsetWidth < 150);
 for (const el of ctlHost.querySelectorAll('.fkeys.st-neo')) el.classList.toggle('tiny', el.offsetWidth < 150);
 if (NV.oled) NV.oled.style.fontSize = Math.max(3.5, Math.min(11, k * 1.1)) + 'px';
 resizeGL();
}
function drawExt(x) {
 const er = L.er; if (!er) return;
 const c = cvExt.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvExt.width, cvExt.height);
 er.sp.draw(c, L.ek * L.d, x || 0);
}
function drawMic() {
 if (studio.style.display === 'none') return;
 const W = studio.clientWidth, H = studio.clientHeight - 26, d = L.d || 1; if (W < 2 || H < 2) return;
 cvMic.width = Math.round(W * d); cvMic.height = Math.round(H * d); cvMic.style.height = H + 'px';
 const c = cvMic.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvMic.width, cvMic.height);
 const mm = mic > 0 ? MIC[mic - 1] : null;
 studio.classList.toggle('empty', !mm);
 cvMic.setAttribute('aria-label', mm ? `Studiomikrofon: ${mm.n}, ${mm.d}` : 'Kein Studiomikrofon');
 if (!mm) return;
 const k = Math.min(W * 0.8 / mm.W, H * 0.95 / mm.H) * d;
 c.save(); c.translate((W * d - mm.W * k) / 2, H * d - mm.H * k); mm.draw(c, k); c.restore();
}
new ResizeObserver(() => layout()).observe(stage);

/* ---------- programme pictures ---------- */
const PC = document.createElement('canvas'); PC.width = 768; PC.height = 576; const pcx = PC.getContext('2d');
let progDirty = true, lastSec = -1;
function testCard(c, colour) {
 const W = 768, H = 576;
 c.fillStyle = '#6e6e6e'; c.fillRect(0, 0, W, H);
 c.strokeStyle = '#f2f2f2'; c.lineWidth = 3;
 for (let x = 18; x < W; x += 52) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
 for (let y = 14; y < H; y += 52) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
 const cx = W / 2, cy = H / 2, R = 250;
 c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
 c.fillStyle = '#101010'; c.fillRect(0, 0, W, H);
 if (colour) { const bars = ['#bfbfbf', '#bfbf00', '#00bfbf', '#00bf00', '#bf00bf', '#bf0000', '#0000bf', '#000000']; bars.forEach((b, i) => { c.fillStyle = b; c.fillRect(cx - R + i * (2 * R / 8), cy - R, 2 * R / 8 + 1, 165); }); }
 else { c.fillStyle = '#e8e8e8'; c.fillRect(cx - R, cy - R, 2 * R, 165); c.fillStyle = '#101010'; for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(cx, cy - 140); const a0 = Math.PI + i * Math.PI / 18; c.arc(cx, cy - 140, 160, a0, a0 + Math.PI / 36); c.closePath(); c.fill(); } }
 for (let i = 0; i < 6; i++) { const g = Math.round(255 * i / 5); c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(cx - R + i * (2 * R / 6), cy - 85, 2 * R / 6 + 1, 55); }
 c.fillStyle = '#000'; c.fillRect(cx - R, cy - 30, 2 * R, 60);
 c.fillStyle = '#fff'; c.fillRect(cx - 120, cy - 22, 240, 44); c.fillStyle = '#000'; c.font = '700 34px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TESTBILD', cx, cy + 1);
 const per = [12, 8, 6, 4, 3], bw = 2 * R / per.length;
 per.forEach((pp, i) => { const x0 = cx - R + i * bw; c.fillStyle = '#202020'; c.fillRect(x0, cy + 30, bw, 70); c.fillStyle = '#e8e8e8'; for (let x = x0; x < x0 + bw; x += pp) c.fillRect(x, cy + 30, pp / 2, 70); });
 if (colour) { c.fillStyle = '#c02020'; c.fillRect(cx - R, cy + 100, R, 60); c.fillStyle = '#2040c0'; c.fillRect(cx, cy + 100, R, 60); }
 else { c.fillStyle = '#404040'; c.fillRect(cx - R, cy + 100, R, 60); c.fillStyle = '#b0b0b0'; c.fillRect(cx, cy + 100, R, 60); }
 c.fillStyle = '#d8d8d8'; c.fillRect(cx - R, cy + 160, 2 * R, 100);
 c.fillStyle = '#000'; c.fillRect(cx - 3, cy + 160, 6, 100); c.fillRect(cx - R, cy + 208, 2 * R, 5);
 c.restore();
 c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
 for (const [x, y] of [[0, 0], [W - 70, 0], [0, H - 66], [W - 70, H - 66]]) { c.fillStyle = (x + y) % 2 ? '#fff' : '#000'; c.fillRect(x, y, 70, 66); c.fillStyle = (x + y) % 2 ? '#000' : '#fff'; c.fillRect(x + 18, y + 16, 34, 34); }
}
function face(c) { // what the 30-line pioneers sent: a head, big and contrasty
 const W = 768, H = 576; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
 const cx = W / 2, cy = H / 2 + 20;
 c.fillStyle = '#e8e8e8'; c.beginPath(); c.ellipse(cx, cy, 150, 200, 0, 0, 7); c.fill();
 c.fillStyle = '#222'; c.beginPath(); c.ellipse(cx, cy - 170, 170, 80, 0, Math.PI, 0); c.fill();
 c.fillStyle = '#000'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * 60, cy - 40, 28, 22, 0, 0, 7); c.fill(); }
 c.fillRect(cx - 12, cy - 10, 24, 70); c.beginPath(); c.ellipse(cx, cy + 105, 70, 22, 0, 0, 7); c.fill();
 c.fillStyle = '#fff'; c.font = '800 54px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('LONDON', cx, H - 26);
}
function clockFace(c) {
 const W = 768, H = 576, cx = W / 2, cy = H / 2 - 6, R = 230, d = new Date(), ms = d.getMilliseconds();
 const s = d.getSeconds() + ms / 1000, mi2 = d.getMinutes() + s / 60, h = (d.getHours() % 12) + mi2 / 60;
 c.fillStyle = '#05070c'; c.fillRect(0, 0, W, H);
 c.fillStyle = '#f4f4f4';
 for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, big = i % 5 === 0; c.save(); c.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R); c.rotate(a); if (big) c.fillRect(-7, -6, 14, 42); else { c.beginPath(); c.arc(0, 8, 6, 0, 7); c.fill(); } c.restore(); }
 const hand = (a, len, wd, back) => { c.save(); c.translate(cx, cy); c.rotate(a); c.fillRect(-wd / 2, -len, wd, len + back); c.restore(); };
 hand(h / 12 * Math.PI * 2, 130, 20, 26); hand(mi2 / 60 * Math.PI * 2, 196, 14, 26);
 for (let i = 0; i <= Math.floor(s); i++) { const a = i / 60 * Math.PI * 2; c.fillStyle = '#ff5040'; c.beginPath(); c.arc(cx + Math.sin(a) * (R + 26), cy - Math.cos(a) * (R + 26), 5, 0, 7); c.fill(); }
 c.fillStyle = '#f4f4f4'; c.beginPath(); c.arc(cx, cy, 13, 0, 7); c.fill();
}
function teletext(c) { // 40 × 25 characters, the set's own character generator
 const W = 768, H = 576, cw = W / 40, chh = H / 25, d = new Date();
 c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
 const COL = { w: '#fff', y: '#ff0', c: '#0ff', g: '#0f0', r: '#f00', b: '#00f', m: '#f0f' };
 const put = (row, col, s, fg, bg, dbl) => { c.font = `700 ${dbl ? chh * 1.75 : chh * 0.9}px "Courier New", ui-monospace, monospace`; c.textBaseline = 'top'; c.textAlign = 'left'; for (let i = 0; i < s.length; i++) { const x = (col + i) * cw; if (bg) { c.fillStyle = COL[bg]; c.fillRect(x, row * chh, cw + 0.5, chh * (dbl ? 2 : 1) + 0.5); } c.fillStyle = COL[fg]; c.save(); c.translate(x, row * chh + (dbl ? 1 : 2)); c.scale(cw / (chh * (dbl ? 1.05 : 0.54)), 1); c.fillText(s[i], 0, 0); c.restore(); } };
 const p2 = n => String(n).padStart(2, '0');
 put(0, 0, ' P100  VISTEXT   ', 'w'); put(0, 17, ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + ' ' + p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.', 'w'); put(0, 31, ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()), 'y');
 put(2, 0, '                                        ', 'w', 'b'); put(3, 0, '                                        ', 'w', 'b'); put(2, 3, 'VISTEXT', 'y', null, true); put(2, 22, 'Übersicht', 'c', null, true);
 // mosaic blocks
 for (let i = 0; i < 40; i++) { const h = 0.3 + 0.7 * Math.abs(Math.sin(i * 0.7)); c.fillStyle = ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f'][i % 6]; c.fillRect(i * cw + 2, 5 * chh + chh * (1 - h), cw - 4, chh * h); }
 const rows = [['Nachrichten', '110', 'w'], ['Sport', '200', 'g'], ['Wetter', '170', 'c'], ['Programm heute', '300', 'y'], ['Röhrenkunde', '480', 'm'], ['Lautsprecher', '520', 'w'], ['Mikrofone', '530', 'w'], ['Untertitel', '150', 'g']];
 rows.forEach(([t, p, f], i) => { put(7 + i * 2, 2, t.padEnd(30, '.'), f); put(7 + i * 2, 33, p, 'y'); });
 put(24, 0, ' Nachr.  ', 'w', 'r'); put(24, 10, ' Sport   ', 'w', 'g'); put(24, 20, ' Wetter  ', 'w', 'b'); put(24, 30, ' Index  ', 'w', 'm');
}
const OSD = document.createElement('canvas'); OSD.width = 360; OSD.height = 288; const ocx = OSD.getContext('2d'); let osdKey = '';
function drawOsd() {
 const key = V.osdT > 0 ? V.osdK + prog + (mute ? 'm' : '') + Math.round(P.vol * 40) + M.osd : '';
 if (key === osdKey) return; osdKey = key;
 const c = ocx; c.clearRect(0, 0, 360, 288);
 if (key && G) {
  if (M.osd === 'g') {
   c.font = '700 34px "Courier New", ui-monospace, monospace'; c.fillStyle = '#20ff40'; c.textBaseline = 'top';
   if (V.osdK === 'prog') c.fillText('P' + (prog + 1), 28, 22);
   else if (V.osdK === 'mute') c.fillText('STUMM', 28, 22);
   else { c.fillText('VOL', 28, 236); const n = Math.round(P.vol * 20); for (let i = 0; i < 20; i++) c.fillRect(110 + i * 11, 242, 7, i < n ? 22 : 4); }
  } else {
   c.fillStyle = 'rgba(20,40,120,0.82)';
   if (V.osdK === 'prog') { c.fillRect(20, 18, 150, 46); c.fillStyle = '#fff'; c.font = '600 26px Barlow, Arial, sans-serif'; c.textBaseline = 'middle'; c.fillText((prog + 1) + '  ' + PROGN[prog], 32, 42); }
   else { c.fillRect(40, 228, 280, 34); c.fillStyle = '#fff'; c.font = '600 20px Barlow, Arial, sans-serif'; c.textBaseline = 'middle'; c.fillText(V.osdK === 'mute' ? 'Ton aus' : 'Lautstärke', 50, 245); if (V.osdK !== 'mute') { c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(160, 238, 150, 14); c.fillStyle = '#7fd0ff'; c.fillRect(160, 238, 150 * P.vol, 14); } }
  }
 }
 if (G) G.uploadOsd(OSD);
}
const APC = document.createElement('canvas'); APC.width = 32; APC.height = 24; const apx = APC.getContext('2d', { willReadFrequently: true });
function measureAPL(src) {
 try {
  apx.drawImage(src, 0, 0, 32, 24); const d = apx.getImageData(0, 0, 32, 24).data; let s = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) { const y = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; s += y; if (y > 0.85) w++; }
  if (M.std.mech) for (let j = 0; j < 32; j++) { const row = Math.min(23, Math.floor(j * 24 / 32)), q = (row * 32 + 16) * 4; V.vis[j] = (0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]) / 255; }
  return [s / 768, w / 768];
 } catch (e) { return [0.4, 0]; }
}

/* ---------- WebGL ---------- */
const msg = $('tvMsg');
let G = null;
try { G = window.TVGL ? window.TVGL(cv) : null; } catch (e) { console.error('CRT shader', e); G = null; }
if (!G) { msg.hidden = false; msg.textContent = 'Dieses Gerät kann kein WebGL2. Der Ton funktioniert trotzdem.'; }
let cw2 = 0, ch2 = 0;
function resizeGL() { const r = scr.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cw2 = Math.max(2, Math.round(r.width * d)); ch2 = Math.max(2, Math.round(r.height * d)); if (cv.width !== cw2) cv.width = cw2; if (cv.height !== ch2) cv.height = ch2; wake(); }
new ResizeObserver(resizeGL).observe(scr);
new IntersectionObserver(es => { for (const e of es) visible = e.isIntersecting; if (visible) wake(); }, { rootMargin: '100px' }).observe(stage);
// full screen view of the picture
const bFull = $('tvFull'), xFull = $('tvXFull');
/* The picture takes the whole display: the browser's own full screen where it has one (not on an
   iPhone, and not always inside another page), and in any case every pixel of the window. Call it
   from a tap or a click, browsers allow it only then. */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
let wakeL = null, idleT = 0;
function setFull(f) {
 f = !!f; const was = scr.classList.contains('full');
 scr.classList.toggle('full', f); root.classList.toggle('isfull', f); document.documentElement.classList.toggle('tvfs', f); xFull.hidden = !f; bFull.setAttribute('aria-pressed', String(f));
 const hf = $('heroFull'); if (hf) hf.setAttribute('aria-pressed', String(f));
 if (f && !was) {
  const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
  if (rq && !fsEl()) { try { const p = rq.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the window fills up anyway */ } }
  if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l => { wakeL = l; if (!scr.classList.contains('full')) { l.release(); wakeL = null; } }).catch(() => {});
  fullPoke();
 } else if (!f && was) {
  if (fsEl()) { try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* already out */ } }
  if (wakeL) { wakeL.release().catch(() => {}); wakeL = null; }
  root.classList.remove('idle'); clearTimeout(idleT);
 }
 requestAnimationFrame(resizeGL); setTimeout(resizeGL, 350); wake();
}
// in full screen everything but the picture steps back after a moment
function fullPoke() { if (!scr.classList.contains('full')) return; root.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (scr.classList.contains('full')) root.classList.add('idle'); }, 2600); }
for (const ev of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(ev, fullPoke, { passive: true });
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!fsEl() && scr.classList.contains('full')) setFull(false); else requestAnimationFrame(resizeGL); });
bFull.addEventListener('click', () => setFull(!scr.classList.contains('full')));
xFull.addEventListener('click', e => { e.stopPropagation(); setFull(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && scr.classList.contains('full') && !(M.neo && OS && OS.open && on)) setFull(false); });

/* ---------- pointer tools on the screen: loupe and magnet ---------- */
let scrPid = null;
function scrPos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
cv.addEventListener('pointerdown', e => {
 if (M.neo) {
  scrPid = e.pointerId; cv.setPointerCapture(scrPid); NV.idle = 0; e.preventDefault(); wake();
  const u = OS && OS.open && on && osMine() ? scrUi(e) : null;
  if (u && OS.down(u)) { NV.drag = null; NV.uiDrag = true; }
  else { NV.uiDrag = false; NV.drag = { x: e.clientX, y: e.clientY, th: NV.th, t: performance.now(), mv: 0 }; }
  return;
 } scrPid = e.pointerId; cv.setPointerCapture(scrPid); const [x, y] = scrPos(e); if (tool === 0) { V.lpOn = true; V.lpX = x; V.lpY = y; V.lpTouch = e.pointerType !== 'mouse'; } else { V.magOn = true; V.magX = x; V.magY = y; } e.preventDefault(); wake(); });
cv.addEventListener('pointermove', e => {
 if (M.neo) {
  const r = cv.getBoundingClientRect();
  if (e.pointerId === scrPid && NV.uiDrag) { const u = scrUi(e); if (u) OS.drag(u); }
  else if (e.pointerId === scrPid && NV.drag) {
   NV.drag.mv = Math.max(NV.drag.mv, Math.hypot(e.clientX - NV.drag.x, e.clientY - NV.drag.y));
   if (NV.drag.mv > 6) { if (NV.lp.on) loupeTo(e, r); else if (!camLive()) NV.th = clamp(NV.drag.th + (e.clientX - NV.drag.x) / r.width * 0.9, -0.5, 0.5); }
  }
  else if (e.pointerType === 'mouse' && scrPid === null) {
   if (NV.lp.on) loupeTo(e, r);
   else if (!camLive()) NV.th += (clamp(((e.clientX - r.left) / r.width - 0.5) * (OS && OS.open ? 0.45 : 0.8), -0.5, 0.5) - NV.th) * 0.35;
   if (OS && OS.open && on && osMine()) { const u = scrUi(e); if (u) OS.hover(u); }
  }
  NV.idle = 0; wake(); return;
 } const [x, y] = scrPos(e); if (e.pointerId === scrPid) { if (tool === 0) { V.lpX = x; V.lpY = y; } else { V.magX = x; V.magY = y; } } else if (e.pointerType === 'mouse' && tool === 0 && scrPid === null) { V.lpX = x; V.lpY = y; } });
const scrEnd = e => {
 if (e.pointerId !== scrPid) return; scrPid = null;
 if (M.neo) { if (NV.uiDrag) { OS.up(); NV.uiDrag = false; } else if (NV.drag && e.type === 'pointerup' && NV.drag.mv < 8 && performance.now() - NV.drag.t < 700) neoTap(e); }
 NV.drag = null; V.lpOn = false; V.magOn = false;
};
// the loupe follows the mouse, or sits a little above the finger so that the finger does not cover it
function loupeTo(e, r) { NV.lp.follow = false; NV.lp.x = clamp((e.clientX - r.left) / r.width, 0, 1); NV.lp.y = clamp((e.clientY - r.top) / r.height - (e.pointerType === 'mouse' ? 0 : 0.2), 0.02, 1); }
/* ---------- Televisor Λ: its operating surface (tv-os.js) and how one reaches it ---------- */
const APPIDS = ['media', 'studio', 'room', 'test', 'window'];
function appName(n) { const a = LOS.APPS.find(x => x.id === APPIDS[n]); return a ? a.n : ''; }
const osApi = {
 info() { const T = NV.top || {}, m = T.mode, S = T.slots ? T.slots.length : 0, ok = m === 'pup'; return { ok, short: !NV.lock ? 'Scheibe läuft an' : ok ? S + (S === 1 ? ' Ziel' : ' Pupillen') + ' · ' + mwTxt(T.mw) : m === 'bc' ? 'Rundstrahl · ' + mwTxt(T.mw) : m === 'block' ? 'Kamera gesperrt' : 'Suche Pupillen …', who: (P.nuiown && ok ? 'Menü nur für: ' : 'Bedient: ') + PPL[NV.op].n, long: Math.round(NV.rps * 60).toLocaleString('de-DE') + ' U/min · ' + NV.Nl.toLocaleString('de-DE') + ' Zeilen · ' + (m === 'pup' || m === 'bc' ? mwTxt(T.mw) : '–'), takt: (() => { const n = m === 'pup' ? Math.max(1, S) : m === 'bc' ? Math.max(1, T.K || 1) : 0; if (!NV.lock || !n || !(NV.rps > 0)) return '–'; const mhz = NV.rps * NV.Nn * neoNs() / 0.85 / 1e6; return Math.round(NV.rps / n) + ' Bilder/s je ' + (m === 'pup' ? 'Auge' : 'Richtung') + ' · ' + NV.B + (NV.B === 1 ? ' Strahl' : ' Strahlen') + ' · ' + (mhz >= 100 ? Math.round(mhz) : fmt1(mhz)) + ' MHz'; })(), rim: Math.round(NV.rps * 2 * Math.PI * 0.15 * 3.6) + ' km/h' }; },
 app() { return APPIDS[prog]; },
 appState(id) { return id === 'music' ? hasAud : id === APPIDS[prog]; },
 launch(id) {
  if (id === 'music') { $('tvFileA').click(); return false; }
  if (id === 'media' && !hasVid) { $('tvFileV').click(); return false; }
  const n = APPIDS.indexOf(id); if (n === prog && on) OS.toast(appName(n)); setProg(n); return true;
 },
 get(id) { return P[id]; }, opts(id) { return D[id].opts; },
 fmt(id) { return D[id].fmt ? D[id].fmt(P[id]) : pct(P[id]); },
 set(id, v) { setP(id, v); if (id === 'vol') { mute = false; refreshFront(); } wake(); }
};
function osMine() { return !P.nuiown || NV.op === NV.sel; }
// from a point of this screen to the point of the menu sheet that the eye sees through it
function scrUi(e) {
 const R = NV.rend; if (!R || !OS) return null;
 const r = cv.getBoundingClientRect(); let qx = (e.clientX - r.left) / r.width, im = R.img, ex = R.ex; const qy = (e.clientY - r.top) / r.height;
 if (R.sbs) { if (qx < 0.5) { qx *= 2; ex = R.exR; } else { qx = qx * 2 - 1; ex = R.exL; } im = R.im2; }
 const px = ((qx - im[0]) / im[2] - 0.5) * R.asp, py = 0.5 - (qy - im[1]) / im[3], ka = R.uiZ * 0.3 / ND, kb = R.uiZ / ND;
 return [((px + (ex - px) * ka) / R.asp + 0.5) * OS.UW, (0.5 - py * (1 - ka)) * OS.UH, ((px + (ex - px) * kb) / R.asp + 0.5) * OS.UW, (0.5 - py * (1 - kb)) * OS.UH];   // on the back sheet, on the front sheet
}
function uiTick(f) { if (!AC || mute) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f || 1250; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022 * (0.3 + P.vol), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.08); }
function neoChime() { if (!AC || mute) return; const t = AC.currentTime; [[523.25, 0], [783.99, 0.16], [1046.5, 0.34]].forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.05 * (0.3 + P.vol), t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.3); o.connect(g); g.connect(AC.destination); o.start(t + d); o.stop(t + d + 1.4); }); }
// the menu belongs to whoever reaches for it
function osTake() { if (NV.op !== NV.sel) { NV.op = NV.sel; OS.touch(); return P.nuiown && OS.open; } return false; }
function neoTap(e) {
 if (!on || !OS || !NV.booted || OS.screen === 'boot') return;
 if (osTake()) { uiTick(900); return; }
 const u = scrUi(e); if (!u) return; OS.tap(u); uiTick(); wake();
}
function neoKey(k) {
 if (!on || !OS || !NV.booted || OS.screen === 'boot') return;
 if (k === 'blink') { if (NV.blk < 0) { NV.blk = 0; wake(); } return; }
 if (k === 'pm-' || k === 'pm+') { setProg(prog + (k === 'pm+' ? 1 : -1)); }
 else if (k === 'vol-' || k === 'vol+') { mute = false; setP('vol', clamp(P.vol + (k === 'vol+' ? 0.05 : -0.05), 0, 1)); refreshFront(); }
 else if (k === 'ok' && !OS.open && prog === 0 && hasVid) { if (vid.paused) { playCur(); OS.toast('▶  Weiter'); } else { vid.pause(); OS.toast('❚❚  Pause', 'OK setzt fort · ⌂ öffnet das Menü'); } }
 else if (!osTake()) OS.key(k);
 uiTick(k === 'back' || k === 'home' ? 900 : 1250); wake();
}
const PICM = [[0.5, 0.6, 0.6], [0.4, 0.66, 0.5], [0.64, 0.68, 0.78]];
let picReady = false;
addShow('npic', () => { if (!M.neo || !picReady) return; const m = PICM[P.npic]; setP('bri', m[0]); setP('con', m[1]); setP('sat', m[2]); if (OS) OS.touch(); });
addShow('vol', () => { if (M.neo && OS && on && NV.booted && OS.screen !== 'set') OS.toast('Lautstärke', null, P.vol); });
document.addEventListener('keydown', e => {
 if (!M.neo || !OS || e.metaKey || e.ctrlKey || e.altKey) return;
 const t = e.target, tag = t && t.tagName;
 if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (t && t.getAttribute && t.getAttribute('role') === 'slider')) return;
 const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', ' ': 'ok', Escape: 'back', Backspace: 'back', Home: 'home', h: 'home', m: 'home' }[e.key];
 if (!k || (k === 'ok' && tag === 'BUTTON') || !on || !NV.booted) return;
 if (!OS.open && k !== 'home' && k !== 'ok') return;   // without a menu the arrows scroll the page as usual
 e.preventDefault(); neoKey(k);
});
cv.addEventListener('pointerup', scrEnd); cv.addEventListener('pointercancel', scrEnd);

/* ---------- service panel: speaker cut-away and oscilloscope ---------- */
function mk2d(id) { const c = $(id), x = c.getContext('2d'); const f = { c, x, w: 0, h: 0, d: 1 }; new ResizeObserver(() => { const r = c.parentElement.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); f.w = r.width; f.h = r.height; f.d = d; c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d)); }).observe(c.parentElement); return f; }
const fs2 = mk2d('cvSpk'), fsc = mk2d('cvScope');
const FONT = '600 11px Barlow, system-ui, sans-serif';
let pkHold = 0, flashB = 0, waveBuf = null, waveIn = null, specBuf = null, specIn = null, wavePh = 0;
function drawSpeaker(dt) {
 const f = fs2; if (!f.w) return;
 const c = f.x, s = Math.min(f.w / 320, f.h / 220); c.setTransform(f.d, 0, 0, f.d, 0, 0); c.clearRect(0, 0, f.w, f.h);
 c.setTransform(f.d * s, 0, 0, f.d * s, f.d * (f.w - 320 * s) / 2, f.d * (f.h - 220 * s) / 2);
 const m = meter && performance.now() - meterT < 300 ? meter : null;
 let x = 0, lo = 0, hi = 0;
 if (m && m.h) { const h = m.h, n = h.length, ph = Math.floor(((performance.now() - meterT) / 33) * n) % n; x = h[(m.hi + ph) % n]; for (let i = 0; i < n; i++) { lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]); } }
 pkHold = Math.max(pkHold * Math.exp(-dt * 1.5), m ? m.xpk : 0);
 if (m && m.bot) flashB = 1; flashB *= Math.exp(-dt * 8);
 const SC = 15, cy = 108, dx = clamp(x, -2.6, 2.6) * SC, dia = SYS_D[curSys()];
 const rad = clamp(30 + dia * 3.1, 34, 96), mr = clamp(rad * 0.42, 16, 40);
 c.fillStyle = '#3b3f46'; c.fillRect(40, cy - mr - 8, 10, 2 * mr + 16);
 c.fillStyle = '#5d554c'; c.fillRect(50, cy - mr - 8, 34, mr - 4); c.fillRect(50, cy + 12, 34, mr - 4);
 c.fillStyle = '#3b3f46'; c.fillRect(84, cy - mr - 8, 8, mr - 2); c.fillRect(84, cy + 10, 8, mr - 2); c.fillRect(50, cy - 7, 46, 14);
 if (flashB > 0.02) { c.fillStyle = `rgba(255,90,70,${flashB})`; c.fillRect(44, cy - 9, 6, 18); }
 const T = m ? m.T : 0, hot = clamp(T / 120, 0, 1);
 c.fillStyle = `rgb(${200 + 55 * hot},${117 - 40 * hot},${51 - 20 * hot})`; c.fillRect(88 + dx, cy - 12, 16, 4); c.fillRect(88 + dx, cy + 8, 16, 4);
 if (m && m.rub > 0.05) { c.fillStyle = 'rgba(255,220,140,.8)'; for (let i = 0; i < 4; i++) c.fillRect(100 + dx + Math.random() * 8, cy - 14 + Math.random() * 4, 1.5, 1.5); }
 c.strokeStyle = '#6b7079'; c.lineWidth = 2; c.beginPath(); c.moveTo(92, cy - mr + 4); c.lineTo(205, cy - rad - 6); c.moveTo(92, cy + mr - 4); c.lineTo(205, cy + rad + 6); c.stroke();
 c.fillStyle = '#6b7079'; c.fillRect(203, cy - rad - 10, 6, 10); c.fillRect(203, cy + rad, 6, 10);
 c.strokeStyle = '#c9b48a'; c.lineWidth = 1.5;
 for (const sg of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 10; i++) { const t = i / 10, xx = 104 + dx * (1 - t) + 6 * t, yy = cy + sg * (12 + 26 * t); c.lineTo(xx + (i % 2 ? 3 : -3), yy); } c.stroke(); }
 const cone = (dd, col, wd) => { c.strokeStyle = col; c.lineWidth = wd; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(104 + dd, cy + sg * 12); c.quadraticCurveTo(150 + dd * 0.8, cy + sg * (rad * 0.42), 200 + dd * 0.12, cy + sg * (rad - 2)); c.stroke(); } };
 if (hi - lo > 0.02) { cone(clamp(lo, -2.6, 2.6) * SC, 'rgba(214,190,140,.22)', 3); cone(clamp(hi, -2.6, 2.6) * SC, 'rgba(214,190,140,.22)', 3); }
 cone(dx, '#d8c08e', 3);
 c.strokeStyle = '#d8c08e'; c.lineWidth = 2.5; c.beginPath(); c.arc(104 + dx - 2, cy, 13, -1.05, 1.05); c.stroke();
 c.strokeStyle = '#2b2d31'; c.lineWidth = 4; for (const sg of [-1, 1]) { c.beginPath(); c.arc(203 + dx * 0.06, cy + sg * (rad - 1), 5, sg < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, sg < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, true); c.stroke(); }
 const out = m ? m.outPk : 0; wavePh = (wavePh + dt * 0.9) % 1;
 for (let i = 0; i < 4; i++) { const r = ((i + wavePh) / 4); c.strokeStyle = `rgba(52,226,124,${clamp(out * 3, 0, .6) * (1 - r)})`; c.lineWidth = 2; c.beginPath(); c.arc(190, cy, 30 + r * 110, -0.45, 0.45); c.stroke(); }
 const gx = 30, gw = 260, gy = 204, xmFrac = 1 / 2.6;
 c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(gx, gy - 3, gw, 6);
 c.fillStyle = 'rgba(255,255,255,.45)'; for (const u of [-xmFrac, 0, xmFrac]) c.fillRect(gx + gw / 2 + u * gw / 2 - 0.5, gy - 7, 1, 14);
 const pk = clamp(pkHold / 2.6, 0, 1);
 c.fillStyle = pkHold > 1 ? '#ff5a4d' : '#34e27c'; c.fillRect(gx + gw / 2 - pk * gw / 2, gy - 2, pk * gw, 4);
 c.fillStyle = '#fff'; c.fillRect(gx + gw / 2 + clamp(x / 2.6, -1, 1) * gw / 2 - 1.5, gy - 6, 3, 12);
 const ox = (f.w - 320 * s) / 2, oy = (f.h - 220 * s) / 2;
 c.setTransform(f.d, 0, 0, f.d, 0, 0); c.font = FONT; c.fillStyle = 'rgba(232,235,240,.8)'; c.textBaseline = 'middle';
 const Lb = (t, x2, y2, a) => { c.textAlign = a; c.fillText(t, ox + x2 * s, oy + y2 * s); };
 Lb(ENG_SYS[curSys()][0], 6, 12, 'left'); Lb('Hub', gx, gy - 16, 'left');
 if (m) Lb(`${Math.round(20 + T)} °C`, 314, 12, 'right');
 if (m && m.clip > 0.002) { c.fillStyle = '#ff8a7c'; Lb('übersteuert', 314, 30, 'right'); }
}
function drawScope() {
 const f = fsc; if (!f.w) return;
 const c = f.x, W = f.w, H = f.h; c.setTransform(f.d, 0, 0, f.d, 0, 0); c.clearRect(0, 0, W, H);
 c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1;
 for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(W * i / 8, 0); c.lineTo(W * i / 8, H * 0.55); c.stroke(); }
 c.beginPath(); c.moveTo(0, H * 0.275); c.lineTo(W, H * 0.275); c.moveTo(0, H * 0.55); c.lineTo(W, H * 0.55); c.stroke();
 c.font = FONT; c.textBaseline = 'top';
 if (!anOut) { c.fillStyle = 'rgba(232,235,240,.5)'; c.textAlign = 'center'; c.fillText('einschalten', W / 2, H * 0.24); return; }
 const n = anOut.fftSize; if (!waveBuf) { waveBuf = new Float32Array(n); waveIn = new Float32Array(n); specBuf = new Float32Array(anOut.frequencyBinCount); specIn = new Float32Array(anIn.frequencyBinCount); }
 anOut.getFloatTimeDomainData(waveBuf); anIn.getFloatTimeDomainData(waveIn);
 let tr = 0; for (let i = 1; i < n / 2; i++) if (waveBuf[i - 1] < 0 && waveBuf[i] >= 0) { tr = i; break; }
 const span = Math.min(n - tr, 960), yc = H * 0.275, ya = H * 0.25;
 const trace = (b, col, g, wd) => { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); for (let i = 0; i < span; i += 2) c.lineTo(i / span * W, yc - clamp(b[tr + i] * g, -1, 1) * ya); c.stroke(); };
 let pi = 0, po = 0; for (let i = 0; i < n; i++) { pi = Math.max(pi, Math.abs(waveIn[i])); po = Math.max(po, Math.abs(waveBuf[i])); }
 trace(waveIn, 'rgba(200,205,215,.55)', 0.9 / Math.max(pi, 0.05), 1.2);
 trace(waveBuf, '#34e27c', 0.9 / Math.max(po, 0.02), 1.8);
 anOut.getFloatFrequencyData(specBuf); anIn.getFloatFrequencyData(specIn);
 const sr = AC.sampleRate, bins = specBuf.length, y0 = H * 0.6, hh = H * 0.36;
 const fx = fq => Math.log(fq / 30) / Math.log(16000 / 30) * W;
 const spec = (b, col, fill) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 2) { const fq = 30 * Math.pow(16000 / 30, x / W), i = Math.min(bins - 1, Math.round(fq / (sr / 2) * bins)); const v = clamp((b[i] + 100) / 80, 0, 1); c.lineTo(x, y0 + hh - v * hh); } if (fill) { c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill(); } else { c.strokeStyle = col; c.lineWidth = 1.2; c.stroke(); } };
 spec(specBuf, 'rgba(52,226,124,.45)', true); spec(specIn, 'rgba(200,205,215,.6)', false);
 c.fillStyle = 'rgba(232,235,240,.6)'; c.textAlign = 'left';
 for (const fq of [100, 1000, 10000]) { c.fillRect(fx(fq), y0 + hh, 1, 4); c.fillText(fq >= 1000 ? fq / 1000 + 'k' : String(fq), fx(fq) + 3, y0 + hh - 12); }
 c.fillStyle = 'rgba(200,205,215,.8)'; c.fillText('Daten', 6, 4); c.fillStyle = '#34e27c'; c.fillText('Schall', 50, 4);
}

/* ---------- Televisor Λ: lab strip, scan clock, pupil tracker, observers ---------- */
const lab = $('tvLab'), labSlow = $('labSlow'), labSlowV = $('labSlowV'), labExp = $('labExp'), labExpV = $('labExpV'), labExpL = $('labExpL'), labObs = $('labObs'), labPre = $('labPre');
const camOv = $('tvCamOv'), camT = $('tvCamT'), cvTop = $('cvTop');
addShow('nslow', () => { labSlow.value = P.nslow; labSlowV.textContent = slowTxt(P.nslow); });
addShow('nexp', () => { labExp.value = P.nexp; labExpV.textContent = expTxt(P.nexp); });
addShow('nobs', () => { for (const b of labObs.children) b.setAttribute('aria-pressed', String(+b.dataset.v === P.nobs)); labExpL.textContent = P.nobs ? 'Verschluss' : 'Nachbild'; labExp.setAttribute('aria-label', labExpL.textContent); labExpV.textContent = expTxt(P.nexp); refresh('nexp'); });
labSlow.addEventListener('input', () => { ensureAudio(); setP('nslow', +labSlow.value); });
labExp.addEventListener('input', () => setP('nexp', +labExp.value));
labObs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setP('nobs', +b.dataset.v); sendEv('click'); } });
for (const g of lab.querySelectorAll('[data-seg]')) { const id = g.dataset.seg; addShow(id, () => { for (const b of g.children) b.setAttribute('aria-pressed', String(+b.dataset.v === P[id])); }); g.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ensureAudio(); setP(id, +b.dataset.v); sendEv('click'); } }); }
addShow('nsplit', () => { if (P.nsplit && !P.nguest) setP('nguest', 1); });
addShow('nguest', () => { if (!P.nguest && P.nsplit) setP('nsplit', 0); });
for (const b of lab.querySelectorAll('[data-tog]')) { const id = b.dataset.tog; addShow(id, () => b.setAttribute('aria-pressed', String(!!P[id]))); b.addEventListener('click', () => { ensureAudio(); setP(id, P[id] ? 0 : 1); sendEv('click'); }); }
for (const b of lab.querySelectorAll('[data-act=blink]')) b.addEventListener('click', () => { ensureAudio(); if (on && NV.blk < 0) { NV.blk = 0; wake(); } });
function slowFor(s) { return clamp(-Math.log10(s) / SLOWX, 0, 1); }
function labPreset(k) {
 if (k !== 'rt') neoSettle();
 // in the slowest slow motion the loupe rides on the brush, so the single beams can be told apart
 if (k === 'dot' && !P.nstereo) { setLoupe(2); NV.lp.follow = true; } else if (NV.lp.follow) { NV.lp.follow = false; setLoupe(0); }
 if (k === 'rt') { setP('nslow', 0); setP('nobs', 0); setP('nexp', 0.3); }
 else if (k === 'dot') { setP('nobs', 0); setP('nexp', 0.3); setP('nslow', slowFor(1 / (neoRps() * neoNn()) / 1.6)); }
 else if (k === 'paint') { setP('nobs', 0); setP('nexp', 0.92); setP('nslow', slowFor(1 / neoRps() / 5)); }
 else if (k === 'hop') { setP('nobs', 0); setP('nexp', 0.8); setP('nslow', slowFor(1 / neoRps() / 2.4)); }
 else if (k === 'cam') { setP('nslow', 0); setP('nobs', 1); setP('nexp', 0.372); setP('nroll', 1); }
}
labPre.addEventListener('click', e => {
 const b = e.target.closest('button'); if (!b) return; ensureAudio(); if (!on) setPower(true);
 labPreset(b.dataset.k); sendEv('click');
});
/* the big buttons under the set: what one would want to try first */
const hero = $('neoHero'), heroDemo = $('heroDemo'), heroLoupe = $('heroLoupe');
heroDemo.addEventListener('click', () => {
 ensureAudio(); if (!on) setPower(true);
 if (demo) demoStop(); else { heroDemo.setAttribute('aria-pressed', 'true'); heroDemo.firstElementChild.textContent = '■ Stopp'; demoGo(0); }
 sendEv('click');
});
$('heroFull').addEventListener('click', () => { ensureAudio(); if (!on) setPower(true); setFull(!scr.classList.contains('full')); });
$('heroHow').addEventListener('click', () => { if (window.TVXPL) TVXPL.open(); });
NV.lp = { on: false, lv: 1, x: 0.5, y: 0.42 };
/* the loupe has two steps: close enough to see what 4K is good for, then so close that single lines show */
function setLoupe(v) {
 NV.lp.on = !!v; if (v) NV.lp.lv = v === 2 ? 2 : 1; else NV.lp.follow = false;
 heroLoupe.setAttribute('aria-pressed', String(NV.lp.on)); heroLoupe.lastElementChild.textContent = !NV.lp.on ? '4K aus der Nähe' : NV.lp.lv > 1 ? 'Ganz nah: einzelne Zeilen' : 'Nah · noch mal: ganz nah';
 cv.style.cursor = NV.lp.on ? 'zoom-in' : ''; wake();
}
heroLoupe.addEventListener('click', () => {
 ensureAudio(); if (!on) setPower(true); setLoupe(!NV.lp.on ? 1 : NV.lp.lv > 1 ? 0 : 2);
 if (NV.lp.on && NV.lp.lv === 1) { if (P.nstereo) setP('nstereo', 0); if (OS && on && NV.booted) OS.toast('Lupe', 'Zieh sie übers Bild. Unter Bild · Zeilen stellst du von 180 bis 8K um.', undefined, 4); }
 sendEv('click');
});
/* a guided run through the experiments: each step sets the lab up and says in one line what to look at */
var demo = null;
const labCap = $('labCap'), labCapT = $('labCapT'), labCapB = $('labCapB');
const DEMO = [
 [6.5, 'Die Glasscheibe läuft im Vakuum hoch, auf 240 Umdrehungen in der Sekunde. Ein unsichtbarer Suchstrahl tastet den Raum ab.', () => {
  for (const [id, v] of [['nslow', 0], ['nobs', 0], ['nexp', 0.3], ['nretro', 0], ['nmode', 0], ['nsplit', 0], ['nguest', 0], ['nstereo', 0], ['nshade', 0], ['nach', 1], ['nsync', 1], ['nlines', 2], ['nrpm', 0.75], ['nuiown', 1], ['nuiz', 0.5], ['nbox', 0.3], ['nbw', 0.825]]) setP(id, v);
  setLoupe(false); neoSel(0); NV.op = 0; NV.booted = true; OS.close(); setProg(1); NV.th = 0; NV.idle = 0; NV.rps = Math.min(NV.rps, 6); NV.near = false; NV.lock = false; NV.laser = 0; }],
 [5, 'Pupillen werfen Licht zurück wie Katzenaugen. Das Echo verrät, wo sie sind: zwei Zacken unten.', null, () => { NV.idle = 0; }],
 [4, 'Ohne dieses Echo müsste das Gerät in alle Richtungen strahlen: 1,3 Watt Laserlicht.', () => setP('nmode', 1), () => { NV.idle = 0; }],
 [5, 'Mit Echo trifft es nur die Pupillen: 31 Milliwatt, schärfer, und niemand sonst sieht mit.', () => setP('nmode', 0), () => { NV.idle = 0; }],
 [5, 'Unter der Lupe, mit einem Strahl je Linse: 180 Zeilen. So grob wäre eine Scheibe von früher.', () => { NV.lp.x = 0.5; NV.lp.y = 0.4; setLoupe(true); setP('nlines', 0); }, t => { NV.idle = 0; NV.lp.x = 0.5 + 0.06 * Math.sin(t * 0.9); }],
 [6, 'Jetzt zwölf Strahlen je Linse, wie ein Pinsel: 2160 Zeilen, also 4K. Mit 24 Strahlen wird es 8K.', () => setP('nlines', 2), t => { NV.idle = 0; NV.lp.x = 0.5 + 0.06 * Math.sin((t + 5) * 0.9); }],
 [7, 'Jedes Auge bekommt genau seine Perspektive: Der Schirm wird zum Fenster.', () => { setLoupe(false); setProg(4); }, t => { NV.th = 0.3 * Math.sin(t * 1.1); NV.idle = 0; }],
 [7, 'Das Menü ist kein Bild auf dem Glas. Es hängt davor im Raum, die gewählte Kachel noch weiter vorn.', () => OS.home(), t => { NV.th = 0.3 * Math.sin(t * 1.1 + 1.5); NV.idle = 0; }],
 [6, 'Alles wird am Gerät selbst eingestellt. Auch das Menü malt die Scheibe, Zeile für Zeile.', () => { NV.th = 0.04; OS.settings(1); OS.key('right'); }, t => { NV.idle = 0; if (t > 2 && t < 2.1) OS.key('down'); if (t > 3.6 && t < 3.7) OS.key('down'); }],
 [5, 'Ein Gast setzt sich dazu: vier Pupillen. Jede bekommt reihum eine Umdrehung, 60 Bilder in der Sekunde.', () => { OS.home(); NV.th = 0.1; setP('nguest', 1); }, () => { NV.idle = 0; }],
 [7, 'Das Menü geht nur an deine Pupillen. So sieht es der Gast: sein eigenes Programm, kein Menü.', () => { PPL[1].prog = 2; setP('nsplit', 1); neoSel(1); }, () => { NV.idle = 0; }],
 [6, 'Ein Handy? Eine Linse blitzt heller zurück als ein Auge: Kameras bekommen kein Bild.', () => { neoSel(0); OS.close(); setP('npriv', 1); setP('nobs', 1); }, () => { NV.idle = 0; }],
 [6.5, 'Zeitlupe, 70 000-mal langsamer: Jede Linse zieht ihren Pinsel aus zwölf Strahlen einmal quer übers Glas.', () => { setP('nsplit', 0); labPreset('dot'); }, () => { NV.idle = 0; }],
 [8, 'Etwas schneller: Eine Umdrehung malt ein ganzes Bild für ein Auge, die nächste das Bild fürs nächste.', () => labPreset('hop'), () => { NV.idle = 0; }],
 [6, 'Zweimal zwinkern öffnet das Menü. Auch das hört das Gerät am Echo, ganz ohne Kamera.', () => { setP('nguest', 0); labPreset('rt'); setP('nblink', 1); NV.th = 0.05; }, t => { NV.idle = 0; if (t > 1.2 && t < 1.3 && NV.blk < 0 && !OS.open) NV.blk = 0; }],
 [6, 'Jetzt du: Tippe auf den Schirm, wische für deinen Kopf, stell im Menü alles um.', () => { OS.home(); NV.idle = 0; }]
];
function demoGo(i) { demo = { i, t: 0 }; const st = DEMO[i]; labCap.hidden = false; labCapT.textContent = st[1]; if (st[2]) st[2](); wake(); }
function demoStop(keep) { if (!demo) return; demo = null; heroDemo.setAttribute('aria-pressed', 'false'); heroDemo.firstElementChild.textContent = '▶ Vorführung'; if (!keep) labCap.hidden = true; }
function demoTick(dt) {
 if (!demo) return; const st = DEMO[demo.i]; demo.t += dt; if (st[3]) st[3](demo.t);
 labCapB.style.transform = `scaleX(${(demo.i + Math.min(1, demo.t / st[0])) / DEMO.length})`;
 if (demo.t >= st[0]) { if (demo.i + 1 < DEMO.length) demoGo(demo.i + 1); else { demoStop(true); setTimeout(() => { if (!demo) labCap.hidden = true; }, 7000); } }
}
root.addEventListener('pointerdown', e => { if (demo && !(e.target.closest && e.target.closest('#heroDemo'))) demoStop(); }, true);
/* who sits in front of the set: you, and a guest if you like. NV.th is the head angle of the
   person whose eyes this screen shows; tapping the other one in the top view swaps. */
const ND = 3.2, IPD = 0.105, Z3 = [0, 0, 0];   // in screen heights (62 cm): you sit 2 m away, eyes 65 mm apart
const PPL = [{ th: 0, prog: 1, n: 'Du' }, { th: -0.3, base: -0.3, prog: 3, n: 'Gast' }];
const EYES = [0, 1, 2, 3].map(i => ({ p: i >> 1, e: i & 1 ? 1 : -1, xt: 0, xe: 0, tr: 0, acq: 0, lost: 0, echo: 0, open: true, cam: false, blocked: false, on: false }));
const SLOTHUE = [190, 300, 45, 130];
NV.sel = 0; NV.srchT = 0; NV.top = null; NV.snap = false; NV.blk = -1; NV.msgT = 0; NV.msg = null;
function neoSel(i) {
 if (i === NV.sel || (i === 1 && !P.nguest)) return;
 PPL[NV.sel].th = NV.th; if (NV.sel === 1) PPL[1].base = NV.th;
 NV.sel = i; NV.th = PPL[i].th; NV.idle = 0;
 if (P.nsplit) setProg(PPL[i].prog);
 wake();
}
const fTop = mk2d('cvTop');
function topGeo() { const W = fTop.w, H = fTop.h, sy = 30, uy = (H - sy - 48) / ND; return { W, H, sx: W / 2, sy, ux: W / 4.1, uy, ey: sy + ND * uy }; }
let topPid = null, topOff = 0;
function topX(e) { const r = cvTop.getBoundingClientRect(), g = topGeo(); return (e.clientX - r.left - g.sx) / g.ux; }
cvTop.addEventListener('pointerdown', e => {
 topPid = e.pointerId; cvTop.setPointerCapture(topPid); e.preventDefault(); ensureAudio();
 const x = topX(e), xs = ND * Math.tan(NV.th);
 if (P.nguest) { const o = 1 - NV.sel, xo = ND * Math.tan(PPL[o].th); if (Math.abs(x - xo) < Math.abs(x - xs) && Math.abs(x - xo) < 0.5) { neoSel(o); topOff = x - xo; return; } }
 topOff = Math.abs(x - xs) < 0.5 ? x - xs : 0;
 NV.th = clamp(Math.atan((x - topOff) / ND), -0.5, 0.5); NV.idle = 0; wake();
});
cvTop.addEventListener('pointermove', e => { if (e.pointerId === topPid) { NV.th = clamp(Math.atan((topX(e) - topOff) / ND), -0.5, 0.5); NV.idle = 0; wake(); } });
cvTop.addEventListener('pointerup', e => { if (e.pointerId === topPid) topPid = null; });
cvTop.addEventListener('pointercancel', () => { topPid = null; });
// tilting the iPad also moves the head, where the browser lets us
let tiltOK = false, tilt0 = null;
window.addEventListener('deviceorientation', e => { if (!M.neo || e.gamma === null || camLive()) return; if (tilt0 === null) tilt0 = e.gamma; tiltOK = true; const g = clamp((e.gamma - tilt0) / 40, -0.5, 0.5); if (Math.abs(g) > 0.02) { NV.th += (g - NV.th) * 0.3; NV.idle = 0; wake(); } });
root.addEventListener('pointerdown', () => { if (M.neo && !tiltOK && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') { DeviceOrientationEvent.requestPermission().then(r => { tiltOK = r === 'granted'; }).catch(() => { tiltOK = true; }); tiltOK = true; } }, { passive: true });
/* your real head, seen by the front camera (only where the page may use it: https, not inside a sandbox).
   The camera gives your head in metres (tv-cam.js). The set lives in screen heights, so a step to the
   side becomes that many heights of the picture you really see; the strength slider scales it. */
const camBox = $('camBox'), camBtn = $('camBtn'), camGain = $('camGain'), camFull = $('camFull'), camMidB = $('camMid');
let camHello = false;
function camLive() { return !!(window.TVCAM && TVCAM.on && TVCAM.face); }
/* Which device is this? For a true window three things must be known in millimetres: how large a CSS pixel is,
   where the camera sits, and how wide it sees. The 11″ iPad Pro (M4, M5) is known exactly: 2420 × 1668 points at
   264 per inch, the camera in the middle of a long edge, 84.5 mm from the centre of the glass. Others are guessed. */
const DEV = (() => {
 const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), dpr = window.devicePixelRatio || 1;
 const touch = (navigator.maxTouchPoints || 0) > 1 || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
 // 2420 x 1668 points of light on 160.5 mm: no other tablet has this shape, whatever display zoom is set
 if (touch && Math.abs(b / a - 2420 / 1668) < 0.003 && a >= 700 && a <= 1100) return { n: 'iPad Pro 11″', mm: 1668 / 264 * 25.4 / a, edge: 'long', cam: 84.5, focal: 0.7, a, b, touch };
 if (touch && a === 1032 && b === 1376) return { n: 'iPad Pro 13″', mm: 25.4 / 132, edge: 'long', cam: 103.6, focal: 0.7, a, b, touch };
 if (touch && b <= 1400) return a >= 700 ? { n: /iPad|Macintosh/.test(navigator.userAgent) ? 'iPad' : 'Tablet', mm: 0.192, edge: 'top', cam: 0, focal: 0.7, a, b, touch } : { n: 'Telefon', mm: 0.157, edge: 'short', cam: 0, focal: 0.68, a, b, touch };
 return { n: '', mm: dpr >= 2 && screen.width <= 1800 ? 0.205 : 0.265, edge: 'top', cam: 0, focal: 0.85, a: screen.width, b: screen.height, touch: false };
})();
DEV.apple = DEV.touch && /iPad|iPhone|Macintosh/.test(navigator.userAgent);
const MMPX = DEV.mm;
// the screen as it lies now, in CSS pixels (a tablet reports its upright size whichever way it is turned)
/* how the device is turned: 0 upright, 90 turned to the left, -90 to the right, 180 on its head. A window that
   shares the screen with another app can be tall on a tablet that lies flat, so the device is asked, not the window */
function oriNow() { return typeof window.orientation === 'number' ? window.orientation : screen.orientation ? (screen.orientation.angle === 270 ? -90 : screen.orientation.angle) : null; }
function isLand() { const o = DEV.apple ? oriNow() : null; return o !== null ? Math.abs(o) === 90 : innerWidth > innerHeight; }
function scrSize() { return !DEV.touch ? [screen.width, screen.height] : isLand() ? [DEV.b, DEV.a] : [DEV.a, DEV.b]; }
// where the camera sits, seen from the centre of the screen: metres to the right and up
function camAt() {
 const o = DEV.apple || DEV.edge === 'short' ? oriNow() : null, sz = scrSize();
 if (DEV.edge === 'long') {   // the edge that is on the right when the tablet stands upright; turned to the left it is on top
  const d = DEV.cam / 1000, land = isLand();
  return o === 90 ? [0, d] : o === -90 ? [0, -d] : o === 180 ? [-d, 0] : o === 0 ? [d, 0] : land ? [0, d] : [d, 0];
 }
 if (DEV.edge === 'short') { const d = (DEV.b * DEV.mm / 2 + 4) / 1000; return o === 90 ? [-d, 0] : o === -90 ? [d, 0] : o === 180 ? [0, -d] : [0, d]; }
 return [0, (sz[1] * DEV.mm / 2 + 6) / 1000];   // in the frame above the picture
}
// where the centre of the picture sits, seen from the centre of the screen: metres to the right and up
function picAt() {
 const r = cv.getBoundingClientRect(), sz = scrSize(), fs = !!fsEl();
 let vx = fs ? 0 : DEV.touch ? (sz[0] - innerWidth) / 2 : (window.screenX || 0) + ((window.outerWidth || innerWidth) - innerWidth) / 2;
 let vy = fs ? 0 : DEV.touch ? sz[1] - innerHeight : (window.screenY || 0) + ((window.outerHeight || innerHeight) - innerHeight);   // the browser's bars are on top
 const x = (vx + r.left + r.width / 2 - sz[0] / 2) * DEV.mm / 1000, y = -(vy + r.top + r.height / 2 - sz[1] / 2) * DEV.mm / 1000;
 return Math.abs(x) < sz[0] * DEV.mm / 1000 && Math.abs(y) < sz[1] * DEV.mm / 1000 ? [x, y] : [0, 0];   // a window on a second monitor tells nothing
}
let camRead = 0, camGeo = null, camGeoT = 0;
function camStep() {
 if (!camLive() || !M.neo) return;
 /* The screen as a real window: your eye is put where it really is, measured in heights of the picture
    you see, from the centre of that picture. Not where the camera saw it, but where it will be when this
    frame lights up (TVCAM.at). The camera tells where the eye is seen from the camera; the device tells
    where the camera is seen from the picture. */
 const now = performance.now(), full = camFull.checked, g = +camGain.value, p = TVCAM.at(now);
 if (!camGeo || now - camGeoT > 500) { const c = camAt(), q = picAt(); camGeo = [c[0] - q[0], c[1] - q[1]]; camGeoT = now; }
 const hm = Math.max(0.03, cv.clientHeight * (scr.classList.contains('full') ? 1 : 0.96) * MMPX / 1000);
 const ex = p[0] + (TVCAM.centred ? 0 : camGeo[0]), ey = p[1] + (TVCAM.centred ? 0 : camGeo[1]);
 NV.th = clamp(Math.atan(ex / hm * g / ND), -0.62, 0.62);
 NV.ey = full ? clamp(ey / hm * g, -2.2, 2.2) : 0;
 NV.dz = full ? clamp(p[3] / hm / ND, 0.3, 3) : 1;
 NV.ipdL = 0.063 / hm;   // your own eyes, in heights of this picture
 NV.idle = 0;
 if (++camRead % 8 === 0) {
  const cm = v => { const r = Math.round(v * 100); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + ' cm'; };
  $('camPos').textContent = cm(ex) + ' seitlich · ' + cm(ey) + ' hoch · ' + Math.round(p[3] * 100) + ' cm weit · ' + Math.round(TVCAM.fps) + ' Bilder/s · gleicht ' + Math.round((TVCAM.lag + 0.022) * 1000) + ' ms aus';
  camMidB.setAttribute('aria-pressed', String(!!TVCAM.centred));
 }
}
if (window.TVCAM) {
 TVCAM.attach(camBox); TVCAM.focal = DEV.focal;
 { const h = $('camHint'); if (h) { h.textContent = DEV.n.startsWith('iPad') ? (DEV.cam ? DEV.n + ' erkannt · ' : '') + 'Folgemodus (Center Stage) im Kontrollzentrum ausschalten, sonst schwenkt die Kamera mit' : ''; h.hidden = !h.textContent; } }
 TVCAM.onState = C => {
  $('camMsg').textContent = C.msg || (C.on ? 'Kamera an' : 'Kamera aus'); camBtn.setAttribute('aria-pressed', String(C.on));
  if (C.state === 'err') camBox.hidden = false;
  if (C.msg === 'Kopf erkannt' && !camHello && OS && on && NV.booted) { camHello = true; OS.toast('Kamera folgt deinem Kopf', 'Am schönsten: Raum 3D im Vollbild. Zweimal blinzeln ist OK.', undefined, 5); }
 };
 // you really blink twice: the set takes it as OK, just as it would hear it in the echo of your pupils
 TVCAM.onBlink2 = () => { if (!M.neo || !on || !OS || !NV.booted || OS.screen === 'boot' || !P.nblink) return; if (!osTake()) OS.key('ok'); uiTick(); NV.msg = ['BLINZELN ×2', 'OK']; NV.msgT = 1.6; wake(); };
 TVCAM.onPose = C => { if (!C.on) { NV.ey = 0; NV.dz = 1; NV.th = 0; $('camPos').textContent = ''; } wake(); };
 camBtn.addEventListener('click', e => { if (TVCAM.on) { TVCAM.stop(); camBox.hidden = true; } else { ensureAudio(); if (!on) setPower(true); camBox.hidden = false; camHello = false; TVCAM.start(); if (!scr.classList.contains('full')) scr.scrollIntoView({ block: 'center', behavior: 'smooth' }); } if (e.detail) camBtn.blur(); });
 // inside another page (the artifact viewer) the camera is refused: do not offer it there
 if (window.self !== window.top || !navigator.mediaDevices) camBtn.hidden = true;
 $('camOff').addEventListener('click', () => { TVCAM.stop(); camBox.hidden = true; });
 camMidB.addEventListener('click', e => { TVCAM.recenter(); camMidB.setAttribute('aria-pressed', String(!!TVCAM.centred)); if (e.detail) camMidB.blur(); });
 window.addEventListener('orientationchange', () => { camGeo = null; }); window.addEventListener('resize', () => { camGeo = null; });
 $('camFs').addEventListener('click', e => { setFull(!scr.classList.contains('full')); if (e.detail) e.currentTarget.blur(); });
 camFull.addEventListener('change', () => { if (!camFull.checked) { NV.ey = 0; NV.dz = 1; } wake(); });
}
function mwTxt(p) { return p >= 1000 ? fmt1(p / 1000) + ' W' : p >= 100 ? Math.round(p / 10) * 10 + ' mW' : p >= 10 ? Math.round(p) + ' mW' : fmt1(p) + ' mW'; }
/* the room seen from above: the screen, the beams it sends, who sits there, and the echo it hears */
function drawTop() {
 const f = fTop; if (!f.w) return;
 const c = f.x, T = NV.top, g = topGeo(), W = g.W, H = g.H, sx = g.sx, sy = g.sy, uy = g.uy, ey = g.ey;
 c.setTransform(f.d, 0, 0, f.d, 0, 0); c.clearRect(0, 0, W, H);
 if (!T) return;
 const X = x => sx + x * g.ux, a2 = T.asp / 2, lit = NV.laser > 0.01, res = T.spotX !== undefined, Z = ND * 1.1;
 const band = (th, x0, x1) => { c.beginPath(); c.moveTo(X(x0), sy); c.lineTo(X(x1), sy); c.lineTo(X(x1 + Math.tan(th) * Z), sy + Z * uy); c.lineTo(X(x0 + Math.tan(th) * Z), sy + Z * uy); c.closePath(); c.fill(); };
 const ray = (x0, x1, y1) => { c.beginPath(); c.moveTo(X(x0), sy); c.lineTo(X(x1), y1); c.stroke(); };
 c.save(); c.beginPath(); c.rect(0, sy, W, H - sy - 14); c.clip();
 c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.6; c.lineCap = 'round';
 if (lit && T.mode === 'pup') {
  T.slots.forEach((sl, j) => {
   if (T.curSlot >= 0 && T.curSlot !== j) return;
   const hue = SLOTHUE[sl.i];
   if (res) { if (T.spotX === null) return; c.strokeStyle = `hsla(${hue},95%,66%,.95)`; ray(T.spotX, sl.x, ey); }
   else { c.fillStyle = `hsla(${hue},90%,58%,.32)`; c.beginPath(); c.moveTo(X(-a2), sy); c.lineTo(X(a2), sy); c.lineTo(X(sl.x), ey); c.closePath(); c.fill(); }
  });
  // the invisible search beam rides along through the same lens all the time and keeps listening
  if (res && T.spotX !== null && T.curSlot >= 0) { const th = -0.5 + (T.slotFrac * 7) % 1; c.strokeStyle = 'rgba(255,40,24,.6)'; ray(T.spotX, T.spotX + Math.tan(th) * Z, sy + Z * uy); }
  else if (T.curSlot < 0 && !T.blank) { c.fillStyle = 'rgba(255,30,20,.045)'; for (const th of [-0.4, -0.2, 0, 0.2, 0.4]) band(th, -a2, a2); }
 } else if (lit && (T.mode === 'search' || T.mode === 'block')) {
  const th = -0.5 + ((V.t * 1.7) % 1); c.fillStyle = 'rgba(255,40,24,.3)'; band(th, -a2, a2);
  c.fillStyle = 'rgba(255,30,20,.05)'; for (const t2 of [-0.4, -0.2, 0, 0.2, 0.4]) band(t2, -a2, a2);
 } else if (lit && T.mode === 'bc') {
  const K = T.K;
  for (let v = 0; v < K; v++) {
   const th = K > 1 ? T.th0 + v * T.dth : 0, hue = K > 1 ? 190 + 150 * v / (K - 1) : 205;
   if (K === 1) { c.fillStyle = 'hsla(205,80%,62%,.05)'; for (const t2 of [-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4]) band(t2, res && T.spotX !== null ? T.spotX - 0.02 : -a2, res && T.spotX !== null ? T.spotX + 0.02 : a2); break; }
   if (T.curSlot >= 0 && T.curSlot !== v) continue;
   if (res) { if (T.spotX === null) break; c.strokeStyle = `hsla(${hue},90%,64%,${T.curSlot >= 0 ? 0.95 : K > 9 ? 0.4 : 0.6})`; ray(T.spotX, T.spotX + Math.tan(th) * Z, sy + Z * uy); }
   else { c.fillStyle = `hsla(${hue},85%,60%,${K > 9 ? 0.035 : 0.08})`; band(th, -a2, a2); }
  }
 } else if (lit && T.mode === 'retro') {
  const gr = c.createRadialGradient(sx, sy, 2, sx, sy, H); gr.addColorStop(0, 'rgba(255,122,40,.5)'); gr.addColorStop(1, 'rgba(255,122,40,0)'); c.fillStyle = gr; c.fillRect(0, sy, W, H);
 }
 c.restore(); c.globalCompositeOperation = 'source-over';
 // the screen, and the menu that hangs in front of it
 c.fillStyle = '#d5dade'; c.fillRect(X(-a2), sy - 3, X(a2) - X(-a2), 3);
 if (T.ui > 0.02 && lit) { c.globalAlpha = T.ui; c.fillStyle = '#8dffb8'; const zy = sy + Math.max(3, T.uiZ * uy); c.fillRect(X(-a2 * 0.92), zy, X(a2 * 0.92) - X(-a2 * 0.92), 1.6); c.font = '600 10px Barlow, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(T.uiFor, 6, 16); c.globalAlpha = 1; }
 if (res && T.spotX !== null && lit) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(T.spotX), sy - 1.5, 2.4, 0, 7); c.fill(); }
 // people
 c.textAlign = 'center'; c.textBaseline = 'top';
 for (let i = 0; i < (P.nguest ? 2 : 1); i++) {
  const xh = ND * Math.tan(PPL[i].th), px = X(xh), sel = i === NV.sel, hy = ey + 8.5, ed = IPD / 2 * g.ux;
  c.fillStyle = i ? '#7a5433' : '#3b2f29'; c.beginPath(); c.arc(px, hy, 8.5, 0, 7); c.fill();
  c.fillStyle = i ? '#e2b792' : '#e8c3a2'; c.beginPath(); c.moveTo(px - 2.6, hy - 7.6); c.lineTo(px, hy - 11.5); c.lineTo(px + 2.6, hy - 7.6); c.closePath(); c.fill();
  if (T.cam && sel) { c.fillStyle = '#0c0d10'; c.strokeStyle = '#aeb6bf'; c.lineWidth = 1; c.beginPath(); c.roundRect(px - 8, ey - 5, 16, 7, 2); c.fill(); c.stroke(); c.fillStyle = '#6fd0ff'; c.beginPath(); c.arc(px, ey - 1.5, 1.6, 0, 7); c.fill(); }
  else for (const sgn of [-1, 1]) {
   const exx = px + sgn * ed, E = EYES[i * 2 + (sgn > 0 ? 1 : 0)];
   if (!E.open) { c.strokeStyle = '#e8c3a2'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(exx - 2.4, ey); c.lineTo(exx + 2.4, ey); c.stroke(); }
   else { c.fillStyle = '#fff'; c.beginPath(); c.arc(exx, ey, 2.5, 0, 7); c.fill(); c.fillStyle = E.tr && T.mode === 'pup' ? `hsl(${SLOTHUE[i * 2 + (sgn > 0 ? 1 : 0)]},90%,45%)` : '#111'; c.beginPath(); c.arc(exx, ey, 1.25, 0, 7); c.fill(); }
  }
  if (i === 0 && P.nshade && !(T.cam && sel)) { c.fillStyle = '#05070a'; c.beginPath(); c.roundRect(px - ed - 4, ey - 3.2, ed * 2 + 8, 6.4, 2); c.fill(); }
  if (sel) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.2; c.beginPath(); c.arc(px, hy, 11.5, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke(); }
  c.font = (sel ? '700' : '500') + ' 10px Barlow, system-ui, sans-serif'; c.fillStyle = sel ? '#fff' : 'rgba(230,236,242,.6)';
  const lbl = PPL[i].n + (P.nsplit && P.nguest && T.mode === 'pup' ? ' · ' + appName(i === NV.sel ? prog : PPL[i].prog) : '');
  let lx = clamp(px, 26, W - 26);
  if (P.nguest) { const po = X(ND * Math.tan(PPL[1 - i].th)), need = (c.measureText(lbl).width + c.measureText(PPL[1 - i].n + (lbl.length > 4 ? ' · Mediathek' : '')).width) / 2 + 8; if (Math.abs(px - po) < need) { c.textAlign = px < po ? 'right' : 'left'; lx = (px + po) / 2 + (px < po ? -4 : 4); } }
  c.fillText(lbl, lx, hy + 11); c.textAlign = 'center';
 }
 // the echo the photodiode hears, over direction
 const by = H - 4;
 c.strokeStyle = lit && T.mode !== 'retro' ? 'rgba(110,255,170,.85)' : 'rgba(110,255,170,.25)'; c.lineWidth = 1; c.beginPath();
 for (let px = 0; px <= W; px += 2) {
  let v = lit && T.mode !== 'retro' ? Math.random() * 0.9 : 0;
  if (lit && T.mode !== 'retro') for (const E of EYES) if (E.on && E.echo) { const d = (px - X(E.xt)) / 2.1; v += E.echo * 7.5 * Math.exp(-d * d); }
  px ? c.lineTo(px, by - Math.min(v, 12)) : c.moveTo(px, by - v);
 }
 c.stroke();
 // labels
 c.font = '600 10px Barlow, system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(230,236,242,.72)';
 const S = T.slots.length;
 c.fillText(!lit ? 'Laser aus' : T.mode === 'pup' ? S + (S === 1 ? ' Ziel' : ' Pupillen') + ' im Strahl' : T.mode === 'search' ? 'Suche Pupillen …' : T.mode === 'block' ? 'Kamera erkannt · gesperrt' : T.mode === 'retro' ? 'Neonlampe: strahlt überallhin' : T.K > 1 ? 'Rundstrahl · ' + T.K + ' Richtungen' : 'Rundstrahl · ein Bild für alle', 6, 4);
 c.textAlign = 'right';
 if (lit && (T.mode === 'pup' || T.mode === 'bc')) { c.fillStyle = T.mode === 'pup' ? '#8dffb8' : 'rgba(255,200,130,.9)'; c.fillText('Laser ' + mwTxt(T.mw), W - 6, 4); }
 if (lit && T.mode === 'pup' && T.lam !== null) { c.fillStyle = 'rgba(230,236,242,.6)'; c.fillText('λ 520 ' + (T.lam < 0 ? '−' : '+') + Math.abs(T.lam).toFixed(2).replace('.', ',') + ' nm', W - 6, 16); }
 c.textAlign = 'left'; c.fillStyle = 'rgba(110,255,170,.6)'; c.font = '600 9px Barlow, system-ui, sans-serif'; c.fillText('Echo', 6, H - 26);
 if (lit && T.mode === 'bc' && T.K > 1) { const edge = (T.K / 2) * T.dth, a = Math.abs(NV.th); if (a > edge - 0.2) { c.textAlign = 'center'; const out = a > edge + 0.12; c.font = '600 10px Barlow, system-ui, sans-serif'; c.fillStyle = out ? '#ffb347' : 'rgba(255,190,110,.85)'; c.shadowColor = '#000'; c.shadowBlur = 5; c.fillText(out ? 'außerhalb der Sichtzone' : 'Rand der Sichtzone', sx, sy + 8); c.shadowBlur = 0; } }
}
/* the signal path as a living diagram: lasers whose wavelength is chosen slot by slot, the disc
   with the lens that is in the beam, the fan of directions, the pupils, and their echo that
   closes the loop. It runs on the same clock as the picture, so slow motion slows it too. */
const fCut = mk2d('cvCut');
function drawCut() {
 const f = fCut; if (!f.w) return;
 const c = f.x, T = NV.top, W = f.w, H = f.h; c.setTransform(f.d, 0, 0, f.d, 0, 0); c.clearRect(0, 0, W, H);
 if (!T) return;
 const lit = NV.laser > 0.01, retro = T.mode === 'retro', pup = T.mode === 'pup', srch = T.mode === 'search' || T.mode === 'block';
 const wide = W >= 620, yA = Math.round(H * 0.42), yB = H - 22, xL = 10, xC = 98, xD = Math.max(190, W * (wide ? 0.27 : 0.36)), xS = Math.max(xD + 110, W * (wide ? 0.5 : 0.66)), xE = wide ? W * 0.71 : W - 34, sp = Math.min(40, yA - 20);
 const act = EYES.filter(E => E.on).sort((a, b) => a.xt - b.xt), yRow = E => yA + (act.indexOf(E) - (act.length - 1) / 2) * 17, FONT9 = '600 9.5px Barlow, system-ui, sans-serif';
 const lab2 = (t, x, y, al, col) => { c.font = FONT9; c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.fillStyle = col || 'rgba(230,236,242,.62)'; c.fillText(t, x, y); };
 const line = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
 c.lineCap = 'round'; c.lineJoin = 'round';
 // which wavelength offset is on the wire right now
 const S = T.slots.length, cs = T.curSlot, lamOf = x => Math.atan(x / ND) / 0.133;
 let lamNow = null;
 if (lit && pup) lamNow = cs >= 0 && cs < S ? lamOf(T.slots[cs].x) : null;
 else if (lit && T.mode === 'bc' && T.K > 1) lamNow = cs >= 0 ? (T.th0 + cs * T.dth) / 0.133 : null;
 else if (lit && srch) lamNow = -3 + 6 * ((V.t * 1.7) % 1);
 // lasers, or the neon lamp of 1930
 if (retro) {
  c.fillStyle = lit ? 'rgba(255,122,40,.9)' : '#3a2a22'; c.beginPath(); c.roundRect(xL + 6, yA - 14, 44, 28, 8); c.fill();
  if (lit) { const gr = c.createRadialGradient(xL + 28, yA, 2, xL + 28, yA, 60); gr.addColorStop(0, 'rgba(255,122,40,.5)'); gr.addColorStop(1, 'rgba(255,122,40,0)'); c.fillStyle = gr; c.fillRect(0, yA - 60, 120, 120); }
  lab2('Neonlampe', xL + 28, yA + 24);
 } else {
  const cols = ['#ff4b3a', '#39e06a', '#4a7dff'], nm = [638, 520, 450];
  for (let i = 0; i < 3; i++) {
   const y = yA + (i - 1) * 21;
   c.fillStyle = '#12151a'; c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1; c.beginPath(); c.roundRect(xL, y - 8, 62, 16, 4); c.fill(); c.stroke();
   c.fillStyle = cols[i]; c.globalAlpha = lit ? 1 : 0.3; c.fillRect(xL + 3, y - 5, 4, 10); c.globalAlpha = 1;
   // the tuning scale: ± 3 nm, with the slots as ticks and the present wavelength as a needle
   const x0 = xL + 12, x1 = xL + 57; c.strokeStyle = 'rgba(255,255,255,.2)'; line(x0, y + 3, x1, y + 3);
   const xn = l => x0 + (x1 - x0) * clamp((l + 3) / 6, 0, 1);
   if (lit && pup) { c.strokeStyle = 'rgba(255,255,255,.45)'; for (const sl of T.slots) { const xx = xn(lamOf(sl.x)); line(xx, y, xx, y + 5); } }
   if (lit && T.mode === 'bc' && T.K > 1) { c.strokeStyle = 'rgba(255,255,255,.3)'; for (let v = 0; v < T.K; v += T.K > 9 ? 3 : 1) { const xx = xn((T.th0 + v * T.dth) / 0.133); line(xx, y + 1, xx, y + 5); } }
   if (lamNow !== null) { c.fillStyle = cols[i]; c.beginPath(); c.arc(xn(lamNow), y - 1, 2.4, 0, 7); c.fill(); }
   if (lit) { c.strokeStyle = cols[i]; c.globalAlpha = 0.85; c.lineWidth = 1.4; line(xL + 62, y, xC, yA); c.globalAlpha = 1; }
  }
  lab2('Laser, abstimmbar ±3 nm', xL, yA - 40, 'left');
  if (lamNow !== null) lab2('520 ' + (lamNow < 0 ? '−' : '+') + Math.abs(lamNow).toFixed(2).replace('.', ',') + ' nm', xL, yA + 41, 'left', '#8dffb8');
  c.fillStyle = '#c9d2da'; c.beginPath(); c.moveTo(xC - 5, yA); c.lineTo(xC, yA - 5); c.lineTo(xC + 5, yA); c.lineTo(xC, yA + 5); c.closePath(); c.fill();
 }
 // beam to the disc
 const bcol = retro ? 'rgba(255,122,40,' : srch ? 'rgba(255,60,40,' : 'rgba(240,246,255,';
 if (lit) { c.strokeStyle = bcol + '.9)'; c.lineWidth = 1.8; line(retro ? xL + 50 : xC + 5, yA, xD, yA); }
 // the disc, seen at a slant; its lenses run past the beam
 const rx = 54, ry = 15, dcx = xD - rx + 4, nL = 20, ang = NV.ph * Math.PI * 2 * (T.fast ? 0 : 1);
 c.fillStyle = 'rgba(150,185,215,.10)'; c.strokeStyle = 'rgba(210,235,255,.5)'; c.lineWidth = 1; c.beginPath(); c.ellipse(dcx, yA, rx, ry, 0, 0, 7); c.fill(); c.stroke();
 c.fillStyle = '#30353d'; c.beginPath(); c.ellipse(dcx, yA, 9, 2.6, 0, 0, 7); c.fill();
 if (T.fast) { c.strokeStyle = 'rgba(200,225,255,.35)'; c.lineWidth = 3; c.beginPath(); c.ellipse(dcx, yA, rx - 6, ry - 2, 0, 0, 7); c.stroke(); }
 else for (let i = 0; i < nL; i++) { const a = -ang + i / nL * Math.PI * 2, px = dcx + Math.cos(a) * (rx - 6), py = yA + Math.sin(a) * (ry - 2); c.fillStyle = `hsla(${190 + 150 * i / nL},85%,75%,.9)`; c.beginPath(); c.arc(px, py, 1.7, 0, 7); c.fill(); }
 lab2(retro ? 'Lochscheibe' : 'Scheibe im Vakuum', dcx, yA + ry + 11);
 lab2((retro ? 'Loch ' : 'Linse ') + (Math.floor(NV.ph * NV.Nn) % NV.Nn + 1) + ' von ' + NV.Nn + (NV.B > 1 ? ' · ' + NV.B + ' Strahlen' : ''), dcx, yA + ry + 23, 'center', 'rgba(230,236,242,.4)');
 // the lens: it bends by wavelength
 const xl = xD + 4;
 c.fillStyle = 'rgba(190,225,255,.85)'; c.beginPath(); c.ellipse(xl, yA, 3.2, 9, 0, 0, 7); c.fill();
 if (!retro) lab2('Metalinse: λ → Richtung', xl + 6, yA - 40, 'left');
 // the screen
 c.strokeStyle = 'rgba(213,218,222,.8)'; c.lineWidth = 2.2; line(xS, yA - sp - 12, xS, yA + sp + 12);
 lab2('Schirm', xS, wide ? yA - sp - 20 : yA + sp + 21);
 // rays to where the light goes
 c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.5;
 if (T.blank) { /* between two lenses the laser is dark */ }
 else if (lit && pup) {
  T.slots.forEach((sl, j) => { if (cs >= 0 && cs !== j) return; c.strokeStyle = `hsla(${SLOTHUE[sl.i]},95%,64%,${cs >= 0 ? 0.95 : 0.6})`; line(xl, yA, xE - 7, yRow(EYES[sl.i])); });
  if (cs >= 0) { c.strokeStyle = 'rgba(255,40,24,.55)'; line(xl, yA, xE - 7, yA + (-1 + 2 * ((T.slotFrac * 7) % 1)) * sp); }
 } else if (lit && srch) { c.strokeStyle = 'rgba(255,40,24,.85)'; line(xl, yA, xE - 7, yA + (-1 + 2 * ((V.t * 1.7) % 1)) * sp); }
 else if (lit && T.mode === 'bc') {
  if (T.K === 1) { c.fillStyle = 'hsla(205,80%,62%,.16)'; c.beginPath(); c.moveTo(xl, yA); c.lineTo(xE - 7, yA - sp); c.lineTo(xE - 7, yA + sp); c.closePath(); c.fill(); }
  else for (let v = 0; v < T.K; v++) { if (cs >= 0 && cs !== v) continue; const th = T.th0 + v * T.dth; c.strokeStyle = `hsla(${190 + 150 * v / (T.K - 1)},90%,62%,${cs >= 0 ? 0.95 : T.K > 9 ? 0.3 : 0.5})`; line(xl, yA, xE - 7, yA + (v / (T.K - 1) * 2 - 1) * sp); }
 } else if (lit && retro) { c.fillStyle = 'rgba(255,122,40,.2)'; c.beginPath(); c.moveTo(xl, yA); c.lineTo(xE - 7, yA - sp - 8); c.lineTo(xE - 7, yA + sp + 8); c.closePath(); c.fill(); }
 c.globalCompositeOperation = 'source-over';
 // eyes, and what comes back from them
 const pdx = xl, pdy = yB;
 for (const E of EYES) {
  if (!E.on) continue;
  const y = yRow(E), heard = lit && !retro && E.echo > 0 && T.mode !== 'bc';
  if (E.cam) { c.fillStyle = '#0c0d10'; c.strokeStyle = '#aeb6bf'; c.lineWidth = 1; c.beginPath(); c.roundRect(xE - 5, y - 6, 9, 12, 2); c.fill(); c.stroke(); c.fillStyle = '#6fd0ff'; c.beginPath(); c.arc(xE - 3, y, 1.8, 0, 7); c.fill(); }
  else if (!E.open) { c.strokeStyle = '#e8c3a2'; c.lineWidth = 1.5; line(xE - 4, y - 3.5, xE - 4, y + 3.5); }
  else { c.fillStyle = '#fff'; c.beginPath(); c.arc(xE, y, 4.6, 0, 7); c.fill(); c.fillStyle = E.tr && pup ? `hsl(${SLOTHUE[EYES.indexOf(E)]},90%,42%)` : '#1b2530'; c.beginPath(); c.arc(xE - 2.4, y, 2.1, 0, 7); c.fill(); if (E.p === 0 && P.nshade) { c.fillStyle = '#05070a'; c.fillRect(xE - 7.5, y - 5.5, 2.4, 11); } }
  if (heard) {
   c.strokeStyle = 'rgba(110,255,170,.5)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.lineDashOffset = -V.t * 40; c.beginPath(); c.moveTo(xE - 8, y + 3); c.lineTo(xl + 3, yA + 6); c.lineTo(pdx + 3, pdy - 9); c.stroke(); c.setLineDash([]);
  }
  if (wide && pup && E.tr && !E.blocked) lab2((lamOf(E.xe) < 0 ? '−' : '+') + Math.abs(lamOf(E.xe)).toFixed(2).replace('.', ',') + ' nm', xE + 10, y, 'left', `hsl(${SLOTHUE[EYES.indexOf(E)]},80%,70%)`);
  else if (wide && E.blocked) lab2('Linse: gesperrt', xE + 10, y, 'left', '#ffb347');
 }
 lab2(T.cam ? 'Pupillen / Kamera' : 'Pupillen', xE, yA - sp - 20);
 if (!retro) {
  // photodiode and controller: the loop that aims
  const box = (x, w, t, on2) => { c.fillStyle = '#12151a'; c.strokeStyle = on2 ? 'rgba(110,255,170,.7)' : 'rgba(255,255,255,.16)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x, pdy - 9, w, 18, 5); c.fill(); c.stroke(); lab2(t, x + w / 2, pdy + 0.5, 'center', on2 ? '#8dffb8' : 'rgba(230,236,242,.6)'); };
  const loop = lit && T.mode !== 'bc', xR = xC - 16;
  box(pdx - 34, 74, 'Photodiode', loop); box(xR, 58, 'Regler', loop && pup);
  c.strokeStyle = loop ? 'rgba(110,255,170,.6)' : 'rgba(255,255,255,.14)'; c.lineWidth = 1.2;
  line(pdx - 34, pdy, xR + 58, pdy); line(xR + 20, pdy - 9, xL + 30, yA + 31);
  c.beginPath(); c.moveTo(xL + 30, yA + 31); c.lineTo(xL + 35, yA + 37); c.lineTo(xL + 27, yA + 38); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
  lab2(pup ? 'Echo → wählt λ je Pupille' : srch ? 'horcht auf Pupillen …' : 'Echo ungenutzt', xR + 66, pdy - 15, 'left', loop ? 'rgba(141,255,184,.75)' : 'rgba(230,236,242,.35)');
 }
 // the light budget, on a logarithmic scale
 if (wide && !retro) {
  const bx = W * 0.84, bw = W - bx - 10, rows = [['LCD heute', 5100, 'rgba(230,236,242,.35)'], ['Rundstrahl', T.mode === 'bc' ? T.mw : 1250, 'rgba(255,200,130,.8)'], ['Pupillen', pup ? T.mw : 31, '#8dffb8']], act = pup ? 2 : T.mode === 'bc' ? 1 : -1;
  lab2('Laserlicht für dasselbe Bild', bx, 12, 'left');
  lab2('ins Auge: 2 µW · Klasse 1 erlaubt 39 µW', W - 10, H - 18, 'right', 'rgba(230,236,242,.45)');
  rows.forEach((r, i) => { const y = 30 + i * 30, wv = bw * clamp(Math.log10(r[1] / 1) / 3.8, 0.03, 1); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(bx, y + 9, bw, 7); c.fillStyle = r[2]; c.globalAlpha = i === act || i === 0 ? 1 : 0.4; c.fillRect(bx, y + 9, wv, 7); c.globalAlpha = 1; lab2(r[0], bx, y + 2, 'left', i === act ? '#fff' : 'rgba(230,236,242,.55)'); lab2(mwTxt(r[1]), bx + bw, y + 2, 'right', i === act ? '#fff' : 'rgba(230,236,242,.55)'); });
 }
}
const PCOL = [235, 242, 255], NEON = [255, 122, 40], IRCOL = [255, 70, 50];
/* The disc is a part, not a setting: 180 lenses of 4.5 mm on a 30 cm disc of toughened glass. What can
   be set is how many beams go through each lens side by side (a brush of 1, 6, 12 or 24 points), and how
   fast it turns: 14,400 rpm by default, its rim then moves at 226 m/s. */
const NLENS = 180, BEAMS = [1, 6, 12, 24];
function neoRps() { return P.nretro ? 12.5 : 60 + 240 * P.nrpm; }
function neoNn() { return P.nretro ? 30 : NLENS; }
function neoB() { return P.nretro ? 1 : BEAMS[P.nlines]; }
function neoNl() { return neoNn() * neoB(); }
function neoNs() { return P.nretro ? 72 : Math.round(neoNl() * 16 / 9); }
function neoBw() { return Math.pow(10, 4 * P.nbw) * 1e6; }
function neoSettle() { // as if one had waited for the disc to come up to speed, lock, and find the pupils
 NV.rps = neoRps(); NV.near = true; NV.sph = NV.ph; NV.del = 0; NV.laser = 1; NV.snap = true; NV.srchT = 9; NV.booted = true;
}
/* keep the frame rate: a device that cannot draw the pictures this finely gets them a little coarser,
   and is asked again later, with growing patience */
const QG = { acc: 0, n: 0, hold: 0, back: 15 };
function qGov(raw) {
 if (window.__Q) { NV.q = window.__Q; return; }
 if (!(raw > 0) || raw > 0.25) return;
 QG.acc += raw; QG.n++; QG.hold -= raw;
 if (QG.n < 24) return;
 const avg = QG.acc / QG.n; QG.acc = 0; QG.n = 0;
 if (avg > 0.03 && NV.q > 0.4) { NV.q = Math.max(0.4, NV.q * 0.8); QG.hold = QG.back; QG.back = Math.min(240, QG.back * 2); }
 else if (avg < 0.0195 && NV.q < 1 && QG.hold <= 0) { NV.q = Math.min(1, NV.q / 0.8); QG.hold = 5; }
}
function neoStep(dt) {
 demoTick(dt);
 const retro = !!P.nretro, Nn = neoNn(), B = neoB(), Nl = Nn * B, Ns = neoNs(), Kb = retro ? 1 : [1, 9, 25][P.nviews];
 if (Nn !== NV.Nn) { NV.Nn = Nn; NV.near = false; NV.lock = false; NV.discDirty = true; }
 NV.Nl = Nl; NV.B = B;
 const s = slowS(P.nslow), dts = dt * s, cam = P.nobs === 1; NV.s = s;
 const rpsT = neoRps(), tgt = on ? rpsT : 0;
 // the motor gives constant power: quick off the mark, slower towards the top. In vacuum nothing but the motor brakes the disc
 NV.rps = NV.rps < tgt ? Math.min(tgt, NV.rps + (retro ? 30 : 9600 / Math.max(30, NV.rps)) * dts) : Math.max(tgt, NV.rps - (retro ? 20 : 120) * dts);
 const near = on && Math.abs(NV.rps - rpsT) < 0.004 * rpsT;
 if (near && !NV.near) NV.sph = NV.ph + 0.15 + Math.random() * 0.5;
 NV.near = near;
 let ph = NV.ph + NV.rps * (1 + (near && !P.nsync ? 0.15 / Math.max(10, NV.rps) : 0)) * dts;
 NV.sph = (NV.sph + rpsT * dts) % 1;
 let dp = NV.sph - ph; dp -= Math.round(dp);
 if (near && P.nsync) { const k = 1 - Math.exp(-dts * 6); ph += dp * k; dp *= 1 - k; }
 const wr = Math.floor(ph); NV.ph = ph - wr; NV.rev = (((NV.rev || 0) + wr) % 3600 + 3600) % 3600;   // whole turns, counted: every pupil owns one
 NV.del = near ? dp * Nn : 0;
 const lock = near && P.nsync && Math.abs(NV.del) < 0.25;
 if (lock !== NV.lock) { NV.lock = lock; if (lock) sendEv('click'); if (NV.led) NV.led.classList.toggle('on', lock); }
 // laser interlock: no light unless the disc spins at speed
 const lt = on && NV.rps > 0.9 * rpsT ? 1 : 0; NV.laser += (lt - NV.laser) * Math.min(1, dt * 18); if (NV.laser < 0.002 && !lt) NV.laser = 0;
 NV.t += dts;
 // who sits where
 if (!P.nguest && NV.sel === 1) neoSel(0);
 NV.idle += dt;
 camStep();
 if (P.nsway && NV.sel === 0 && NV.idle > 6 && !NV.drag && topPid === null) NV.th += (0.16 * Math.sin(V.t * 0.5) - NV.th) * Math.min(1, dt * 1.5);
 PPL[NV.sel].th = NV.th; PPL[NV.sel].prog = prog;
 if (NV.sel !== 1) PPL[1].th = PPL[1].base + 0.05 * Math.sin(V.t * 0.33); else PPL[1].base = NV.th;
 const gblink = NV.sel !== 1 && ((V.t + 1.3) / 3.7) % 1 < 0.04;
 // blinking twice on purpose: the echo drops out twice, and the set takes that as a command
 let myBlink = false, blinkDone = false;
 if (NV.blk >= 0) { NV.blk += dt; myBlink = NV.blk < 0.16 || (NV.blk > 0.34 && NV.blk < 0.5); if (NV.blk > 0.62) { NV.blk = -1; blinkDone = true; } }
 NV.msgT = Math.max(0, NV.msgT - dt);
 // slow time also slows the programme: pitch drops, then it stands still
 const m = cur();
 if (m) {
  if (s < 0.0625) { if (!m.paused) { m.pause(); NV.slowPaused = m; } }
  else { if (Math.abs(m.playbackRate - s) > 1e-3) { m.preservesPitch = false; m.webkitPreservesPitch = false; m.playbackRate = s; } if (NV.slowPaused === m && on) { NV.slowPaused = null; playCur(); } }
 }
 // jaw follows the programme sound
 let lvl = 0; if (anIn && on && frameN % 2 === 0) { if (!waveIn) { waveIn = new Float32Array(anIn.fftSize); } anIn.getFloatTimeDomainData(waveIn); let q = 0; for (let i = 0; i < waveIn.length; i += 8) q += waveIn[i] * waveIn[i]; lvl = Math.sqrt(q / (waveIn.length / 8)); NV.jaw += (clamp(lvl * 7 - 0.08, 0, 1) - NV.jaw) * 0.5; }
 // the motor's whine (BLDC, 8 poles), heard straight from the set
 if (AC && !NV.osc) { NV.osc = AC.createOscillator(); NV.osc2 = AC.createOscillator(); NV.oscG = AC.createGain(); NV.oscG2 = AC.createGain(); NV.oscG.gain.value = NV.oscG2.gain.value = 0; NV.osc.connect(NV.oscG); NV.osc2.connect(NV.oscG2); NV.oscG.connect(AC.destination); NV.oscG2.connect(AC.destination); NV.osc.start(); NV.osc2.start(); }
 if (NV.osc) { const fq = NV.rps * s * (retro ? 8 : 2), a = fq > 30 && !mute ? 0.006 * Math.min(1, NV.rps / 50) * (0.4 + P.vol) * (NV.lock && !retro ? 0.3 : 1) : 0, tt = AC.currentTime; NV.osc.frequency.setTargetAtTime(Math.max(1, fq), tt, 0.03); NV.osc2.frequency.setTargetAtTime(Math.max(1, fq * 3.02), tt, 0.03); NV.oscG.gain.setTargetAtTime(a, tt, 0.08); NV.oscG2.gain.setTargetAtTime(a * 0.25, tt, 0.08); }
 /* the pupil tracker. An eye throws the light that enters it straight back; the photodiode
    hears that as a peak at the eye's direction. A lens does the same, only stronger: a camera. */
 const pupWanted = !retro && P.nmode === 0, lightOK = NV.laser > 0.5;
 const tauT = 0.3 * Math.pow(10, -2.5 * P.ntrk), boxW = 0.012 * Math.pow(10, P.nbox), invS = 1 / (2 * (boxW / 2) * (boxW / 2));
 if (pupWanted && lightOK) NV.srchT += dt; else NV.srchT = 0;
 let nServed = 0, nAcq = 0, camBlocked = false; const live = camLive();
 for (const E of EYES) {
  const present = E.p === 0 || !!P.nguest, isCam = cam && E.p === NV.sel;
  if (E.cam !== isCam) { E.tr = 0; E.acq = 0; }
  E.cam = isCam; E.on = present && !(isCam && E.e > 0);
  E.xt = ND * Math.tan(PPL[E.p].th) + (isCam ? 0 : E.e * IPD / 2);
  E.open = !((E.p === 1 && gblink) || (E.p === NV.sel && myBlink && !isCam));
  E.echo = !E.on ? 0 : isCam ? 2.2 : (E.p === 0 && P.nshade) || !E.open ? 0 : 1;
  E.blocked = false;
  if (!pupWanted || !lightOK || !E.on) { E.tr = 0; E.acq = 0; E.lost = 0; continue; }
  if (NV.snap && E.echo) { E.tr = 1; E.xe = E.xt; }
  if (!E.tr) { if (E.echo) { E.acq += dt; nAcq++; if (E.acq > 0.55) { E.tr = 1; E.xe = E.xt; E.lost = 0; nAcq--; } } else E.acq = 0; }
  else if (E.echo) { E.xe = live ? E.xt : E.xe + (E.xt - E.xe) * (1 - Math.exp(-dt / tauT)); E.lost = 0; }   // with your real head the lag of the real camera is all there is
  else { E.lost += dt; if (E.lost > 1.2) { E.tr = 0; E.acq = 0; } }
  E.blocked = !!E.tr && isCam && !!P.npriv;
  if (E.tr && !E.blocked) nServed++; if (E.blocked) camBlocked = true;
 }
 NV.snap = false;
 const searching = pupWanted && lightOK && nServed === 0 && !camBlocked && (nAcq > 0 || NV.srchT < 0.55);
 const pup = pupWanted && lightOK && nServed > 0;
 const dark = pupWanted && lightOK && !pup && (searching || camBlocked);
 const bc = !pup && !dark, K = bc ? Kb : 1;
 // Λ OS: it comes up once the disc is locked and the set knows where to send its light
 if (!P.nguest && NV.op === 1) NV.op = 0;
 if (OS) {
  if (!on) { if (NV.booted || OS.open) { OS.reset(); NV.booted = false; } }
  else if (!NV.booted && NV.lock && Math.abs(NV.del) < 0.02 && (pup || bc) && !retro) { NV.booted = true; OS.boot(); neoChime(); }
  // after the splash it greets and says what it found in the room
  if (NV.wasBoot && on && NV.booted && OS.screen !== 'boot') { const h = new Date().getHours(); OS.toast(h >= 5 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 ? 'Guten Tag' : 'Guten Abend', pup ? nServed + (nServed === 1 ? ' Ziel' : ' Pupillen') + ' gefunden · Licht nur dorthin' : 'Kein Echo · Rundstrahl in alle Richtungen', undefined, 4.5); }
  NV.wasBoot = on && OS.screen === 'boot';
  // the set tells its viewer what the echo just told it: someone sat down, a lens appeared, the echo is gone
  const rk = !on || !NV.booted || OS.screen === 'boot' ? '' : (pup ? 'p' + nServed : bc ? 'b' : 's') + (camBlocked ? 'c' : '');
  if (rk !== NV.roomK) {
   const o = NV.roomK || ''; NV.roomK = rk;
   if (o && rk && rk[0] !== 's') {
    const n0 = o[0] === 'p' ? parseInt(o.slice(1), 10) : 0, n1 = pup ? nServed : 0, cnt = n1 + (n1 === 1 ? ' Ziel' : ' Pupillen') + ' im Strahl';
    if (camBlocked && !o.endsWith('c')) OS.toast('Kamera erkannt', 'Sie bekommt kein Bild', undefined, 3);
    else if (pup && n1 > n0) OS.toast(n0 === 0 ? 'Pupillen gefunden' : P.nguest && n1 - n0 === 2 ? 'Gast erkannt' : 'Neues Ziel erkannt', cnt, undefined, 3);
    else if (pup && n1 < n0) OS.toast(!P.nguest && n0 - n1 === 2 ? 'Gast ist gegangen' : 'Strahl angepasst', cnt, undefined, 3);
    else if (bc && pupWanted && o[0] !== 'b') OS.toast('Kein Echo', 'Rundstrahl in alle Richtungen', undefined, 3);
   }
  }
  if (blinkDone && pup && !cam && P.nblink && NV.booted && OS.screen !== 'boot') { if (!osTake()) OS.key('ok'); uiTick(); NV.msg = ['ZWINKERN ×2', 'OK']; NV.msgT = 1.6; }
  if (OS.tick(dt) && NEO) NEO.setUi(OS.A, OS.B);
 }
 const uiA = OS && on && NV.booted && !retro ? OS.alpha : 0, uiZ = 0.03 + 0.42 * P.nuiz, uiKey = uiA > 0.003 ? 'u' + OS.ver + '.' + uiA.toFixed(2) + '.' + P.nuiz.toFixed(2) : 'u';
 const slots = pup ? EYES.filter(E => E.tr && !E.blocked) : [], S = slots.length, nSlot = pup ? Math.max(1, S) : K, turn = NV.rev % nSlot;
 // programme pictures
 const vready = hasVid && vid.readyState >= 2 && vid.videoWidth;
 const sceneOf = pr => pr === 0 ? (vready ? 0 : 5) : pr, progOf = pi => P.nsplit && pup && pi !== NV.sel ? PPL[pi].prog : prog;
 const Ac = cw2 / Math.max(1, ch2), IM = scr.classList.contains('full') ? [0, 0, 1, 1] : [0.015, 0.02, 0.97, 0.96], asp = retro ? 3 / 7 : Ac * IM[2] / IM[3];
 const img = retro ? (() => { const h = 0.86, w = h * (3 / 7) / Ac; return [(1 - w) / 2, 0.07, w, h]; })() : IM;
 let vmap = [0, 0, 1, 1];
 if (G && NEO) {
  if (vready && (prog === 0 || (P.nsplit && P.nguest && PPL[1 - NV.sel].prog === 0))) {
   if (!vid.paused || G.vidT !== vid.currentTime || G.srcEl !== vid) { G.upload(vid, vid.videoWidth, vid.videoHeight); G.vidT = vid.currentTime; G.srcEl = vid; }
   const a = G.srcW / G.srcH; if (P.fmt === 1 ? a < asp : a > asp) { const hh = asp / a; vmap = [0, (1 - hh) / 2, 1, 1 / hh]; } else { const ww = a / asp; vmap = [(1 - ww) / 2, 0, 1 / ww, 1]; }
  }
  if (!NEO.hasTest()) { testCard(pcx, true); NEO.setTest(PC); progDirty = true; }
 }
 const stampOf = sc => sc === 0 ? 'v' + G.vidT : sc === 1 || sc === 2 || sc === 4 ? 'c' + (live ? frameN : Math.floor(NV.t * 30)) : sc === 3 ? 't' : 'b';
 const cardW = (4 / 3) / asp, cmap = [(1 - cardW) / 2, 0, 1 / cardW, 1], mapOf = sc => sc === 0 ? vmap : sc === 3 ? cmap : [0, 0, 1, 1];
 const keyOf = (sc, x) => sc + '|' + asp.toFixed(3) + '|' + stampOf(sc) + '|' + (retro ? 1 : 0) + '|' + P.nrel.toFixed(2) + '|' + (sc === 0 ? vmap.map(v => v.toFixed(3)).join() : '') + '|' + x + '|' + (NV.ey || 0).toFixed(live ? 5 : 3) + ',' + (NV.dz || 1).toFixed(live ? 5 : 3);
 const tC = NV.t, bl = (tC / 4.3) % 1;
 // the clock on the wall of the room shows your own time of day (seconds since the last noon or midnight)
 const dNow = new Date(), clockS = window.__CLK !== undefined ? window.__CLK : (dNow.getHours() % 12) * 3600 + dNow.getMinutes() * 60 + dNow.getSeconds() + dNow.getMilliseconds() / 1000;
 // the eyes this screen shows: one eye, both (3D for you), or a phone
 const selX = ND * Math.tan(NV.th), stereo = !retro && !cam ? P.nstereo : 0;
 const obs = cam ? [{ x: selX }] : stereo ? [{ x: selX - IPD / 2 }, { x: selX + IPD / 2 }] : [{ x: selX + IPD / 2 }];
 const dth = K === 9 ? 0.085 : K === 25 ? 0.03 : 0, th0 = -(K - 1) / 2 * dth, disp = retro || P.nach ? 0 : 1;
 const views = []; let tiles = NV.tiles || 4;
 if (pup) {
  tiles = P.nguest ? 4 : 2; const need = new Set();
  for (const o of obs) {
   const n3 = slots.map(E => ({ E, d: Math.abs(o.x - E.xe) })).sort((a, b) => a.d - b.d).slice(0, 3);
   o.sx = [0, 0, 0]; o.se = [0, 0, 0]; o.st = [0, 0, 0]; o.sa = [0, 0, 0];
   o.ss = [0, 0, 0];
   n3.forEach((q, i) => { const ti = EYES.indexOf(q.E); o.sx[i] = q.E.xe; o.se[i] = o.x - q.E.xe; o.st[i] = ti; o.ss[i] = slots.indexOf(q.E); o.sa[i] = 1; if (disp || Math.exp(-q.d * q.d * invS) > 0.002) need.add(ti); });
  }
  /* with your real head the picture is drawn for your real eyes: for the point between them, or with 3D glasses
     for each eye where it really is (they are further apart, in heights of a tablet, than in heights of a big set) */
  const mine = E => live && E.p === NV.sel && !E.cam && stereo !== 3 ? E.e * ((stereo ? (NV.ipdL || IPD) : 0) - IPD) / 2 : 0;
  for (const ti of need) { const E = EYES[ti], sc = sceneOf(progOf(E.p)), qz = live ? 40000 : 400, exq = Math.round((E.xe + mine(E)) * qz) / qz, ui = !P.nuiown || E.p === NV.op ? uiA : 0; views.push({ tile: ti, per: 1, ex: exq, scene: sc, map: mapOf(sc), rel: P.nrel, ui, key: keyOf(sc, 'p' + exq + (ui ? uiKey : '')) }); }
 } else if (bc) {
  tiles = K; const sc = sceneOf(prog);
  let v0 = 0, v1 = K - 1;
  if (K > 1) {
   const xa = obs[0].x, xb = obs[obs.length - 1].x, a1 = Math.atan((xa - asp / 2) / ND), a2 = Math.atan((xb + asp / 2) / ND), dl = 1 + disp * (0.865 - 1), dh = 1 + disp * (1.227 - 1);
   const c4 = [a1 / dl, a1 / dh, a2 / dl, a2 / dh].map(a => (a - th0) / dth);
   v0 = Math.max(0, Math.floor(Math.min(...c4)) - 2); v1 = Math.min(K - 1, Math.ceil(Math.max(...c4)) + 2);
  }
  for (let v = v0; v <= v1; v++) views.push({ tile: v, per: K === 1, ex: 0, th: th0 + v * dth, scene: sc, map: mapOf(sc), rel: P.nrel, ui: uiA, key: keyOf(sc, 'b' + K + '.' + v + uiKey) });
 }
 NV.tiles = tiles; NV.K = K;
 // the integration window of the eye (or the camera), in line periods
 const lensRate = NV.rps * Nn, tauR = cam ? 0 : expS(P.nexp, false), shut = expS(P.nexp, true);
 const dtv = clamp(dt, 1 / 130, 1 / 20);   // what this screen shows per frame: never less than a 120 Hz frame, whatever the timer says
 const win = cam ? shut * lensRate : dtv * s * lensRate, tau = tauR * s * lensRate;
 NV.lpf = dtv * s * lensRate;
 const sigOf = im => Math.max(0.16 + 0.5 * (1 - P.nfoc), 0.42 * Nl / Math.max(1, im[3] * ch2));
 /* time is shared out by whole turns: one revolution for each pupil (or each direction). The laser only
    has to change its wavelength in the gap between two lenses, a few microseconds, not within a picture point.
    Rise time of the modulator against the time one picture point lasts: */
 const tL = 0.85 / Math.max(1, rpsT * Nn), blur = 0.35 / neoBw() / tL * Ns * (retro ? 0.4 : 1);
 const integ = cam ? shut : (dtv + tauR) * s, dwell = tL / Ns;
 // speckle: the chirp inside a picture point gives about 185 independent patterns, and every further pass of the line a fresh set
 const spk = retro || (live && P.nspk) ? 0 : P.nspk ? 1 / Math.sqrt(1 + 185 * Math.min(1, integ / dwell) * Math.max(1, integ * NV.rps / nSlot)) : 0.72;
 const glare = clamp(0.5 / Math.max(win, 0.02), 0, 1.4) * (win < 30 ? 1 : 0);
 // where the brush is right now, and whose turn it is
 const curL = (turn + NV.ph) * Nn, cl1 = NV.ph * Nn, cf = cl1 - Math.floor(cl1), cu = cf / 0.85, onLine = cu < 1, spotX = (cu - 0.5) * asp;
 const seen = w => w[turn] || 0;   // does the brush paint for this eye right now
 for (const o of obs) {
  let w, tile = 0;
  if (pup) { w = slots.map(E => Math.exp(-(o.x - E.xe) * (o.x - E.xe) * invS)); w.push(0); tile = o.st[0]; }
  else if (K > 1) { const vc = (Math.atan((o.x - spotX) / ND) - th0) / dth; w = []; for (let v = 0; v < K; v++) w.push(Math.exp(-(vc - v) * (vc - v) * 2) / 1.2533); tile = clamp(Math.round(vc), 0, K - 1); }
  else w = [1];
  o.gl = [tile, onLine && !dark ? Math.min(4, seen(w)) : 0];
 }
 // what the laser has to deliver for 300 cd/m² on 0.68 m², spread ±14° vertically
 const hAng = pup ? S * boxW * 1.25 / ND : K > 1 ? K * dth : 0.8, mw = 1634 * hAng;
 const curSlot = nSlot > 1 && NV.lpf < Nn * 0.45 ? turn : -1;   // shown one by one only when a frame of this screen is shorter than half a turn
 const mineE = slots.find(E => E.p === NV.sel && (E.cam || E.e > 0)) || null;
 NV.top = { fast: NV.lpf > 0.2 * Nn / 20, blank: NV.lpf < 0.5 && !onLine, mode: retro ? 'retro' : pup ? 'pup' : dark ? (camBlocked ? 'block' : 'search') : 'bc', K, th0, dth, asp: retro ? 0.5 : asp, cam, nSlot, curSlot, slotFrac: NV.ph, fps: NV.rps / nSlot,
  spotX: NV.lpf < 0.5 ? (onLine ? (retro ? 0 : spotX) : null) : undefined, slots: slots.map(E => ({ x: E.xe, i: EYES.indexOf(E) })), mw, lam: mineE ? Math.atan(mineE.xe / ND) / 0.133 : null,
  ui: dark ? 0 : uiA, uiZ, uiFor: pup && P.nuiown ? 'Menü: nur ' + PPL[NV.op].n : 'Menü: für alle' };
 if (NV.lp.follow && NV.lp.on && NV.lpf < 0.5 && onLine && !retro) { NV.lp.x = IM[0] + cu * IM[2]; NV.lp.y = IM[1] + ((Math.floor(cl1) % Nn + 0.5) / Nn) * IM[3]; }
 if (NEO && G && visible && cw2 > 2) {
  const full = [0, 0, cw2, ch2], scan = searching ? NV.laser : 0;
  const mk = (o, vp, mask, im) => ({ vp, mask, img: im, ex: o.x, mode: pup ? 1 : 0, sx: o.sx || Z3, se: o.se || Z3, st: o.st || Z3, ss: o.ss || Z3, sa: o.sa || Z3, gl: o.gl, sig: sigOf(im), spkS: o.x * 20 + 1000, holo: Math.atan(o.x / ND), scan });
  let passes;
  if (stereo === 1) passes = [mk(obs[0], full, [1, 0, 0], img), mk(obs[1], full, [0, 1, 1], img)];
  else if (stereo === 2) { const hw = Math.floor(cw2 / 2), ih = Math.min(0.96, 0.96 * hw / asp / ch2), im = [0.02, (1 - ih) / 2, 0.96, ih]; passes = [mk(obs[1], [0, 0, hw, ch2], [1, 1, 1], im), mk(obs[0], [hw, 0, cw2 - hw, ch2], [1, 1, 1], im)]; }
  else passes = [mk(obs[stereo === 3 ? Math.floor(V.t * 5) % 2 : 0], full, [1, 1, 1], img)];
  NV.rend = { asp, img, uiZ, ex: stereo && stereo !== 3 ? selX : passes[0].ex, sbs: stereo === 2, im2: passes[0].img, exR: obs[obs.length - 1].x, exL: obs[0].x };
  /* the pictures are drawn as finely as the set writes them or as this screen can show them, whichever is
     less; NV.q takes that back a little on a device that cannot keep up */
  let pw = 0, phh = 0; for (const e of passes) { pw = Math.max(pw, e.vp[2] * e.img[2]); phh = Math.max(phh, e.vp[3] * e.img[3]); }
  const q = NV.q || 1, tw = retro ? Ns : Math.max(96, Math.min(Math.round(Nl * asp), Math.ceil(pw * q))), th = retro ? Nl : Math.max(54, Math.min(Nl, Math.ceil(phh * q)));
  NV.tile = [tw, th];
  /* the loupe: a patch of the picture, drawn as finely as the set writes it, seen so much closer that
     the lines of 4K can be told apart on this screen */
  let loupe = null;
  if (NV.lp.on && !retro && !stereo && on) {
   const e0 = passes[0], im = e0.img, r = Math.round(Math.min(cw2, ch2) * 0.23), ih = Math.max(1, ch2 * im[3]), zoom = NV.lp.lv > 1 ? clamp(Math.round(9000 / ih), 8, 24) : clamp(Math.round(2600 / ih), 4, 8), LS = clamp(2 * r, 256, 640);
   const pcx = (NV.lp.x - im[0]) / im[2], pcy = (NV.lp.y - im[1]) / im[3], hx = r / zoom / (cw2 * im[2]), hy = r / zoom / (ch2 * im[3]);
   const crop = [pcx - hx, pcy - hy, 2 * hx, 2 * hy];
   let tv = 0; if (pup) tv = obs[0].st[0]; else if (K > 1) tv = clamp(Math.round((Math.atan((obs[0].x - (pcx - 0.5) * asp) / ND) - th0) / dth), 0, K - 1);
   const v0 = views.find(v => v.tile === tv) || NV.lpView;
   if (v0) {
    if (v0.tile === tv) NV.lpView = v0;
    const sp = 0.16 + 0.5 * (1 - P.nfoc), sT = sp * LS / (crop[3] * Nl), bT = blur * LS / (crop[2] * Ns);
    // riding on the brush: a finer focus tells the single beams apart, and dark glasses keep the point from blinding
    const ride = NV.lp.follow && NV.lpf < 0.5, per = nSlot * Nn;
    // the glass looks at the spot (sx, sy); riding on the brush it stays whole on the screen even when the brush is at the edge
    const sx = NV.lp.x * cw2, sy = (1 - NV.lp.y) * ch2;
    loupe = { sx, sy, x: ride ? clamp(sx, r + 2, cw2 - r - 2) : sx, y: ride ? clamp(sy, r + 2, ch2 - r - 2) : sy, r, zoom, crop, S: LS, v: tv, exp: ride ? clamp(1.6 * Math.max(tau, win) / per, 0.004, 1) : 1, sig: Math.max(ride ? Math.min(sp, 0.26) : sp, 0.42 * Nl * crop[3] / (2 * r)), lod: Math.max(0, Math.log2(1.25 * Math.hypot(sT, bT))),
     view: Object.assign({}, v0, { key: v0.key + '|L' + LS + crop.map(x => x.toFixed(4)).join() }) };
    NV.lpZoom = zoom;
   }
  }
  NEO.render({
   loupe,
   uiZ, cw: cw2, ch: ch2, tC, clk: clockS, ey: NV.ey || 0, Dsc: ND * (NV.dz || 1), jaw: NV.jaw, yaw: 0.34 * Math.sin(tC * 0.37), blink: bl < 0.035 ? Math.sin(bl / 0.035 * Math.PI) : 0,
   tw, th, Nl, Nn, B, per: nSlot * Nn, tiles, views, K, asp, D: ND, th0, dth, retro: retro ? 1 : 0, duty: 0.85, invS,
   cur: curL, win, tau, rs: cam && P.nroll ? 0.033 * lensRate : 0, del: NV.del, bow: P.nbow ? 0 : 0.1, disp, blur: blur * tw / Ns,
   spk, glare, on: dark || (myBlink && !cam) ? 0 : NV.laser, bri: 0.55 + 0.9 * P.bri, sat: P.sat * 1.8, con: 0.5 + 0.83 * P.con, t: V.t, monoC: [1.15, 0.42, 0.13], passes
  });
 }
 // the chamber with the spinning disc
 if (L.d && (NV.rps > 0 || NV.laser > 0 || NV.discDirty)) {
  NV.discDirty = false;
  TVNEO.drawChamber(cvDisc.getContext('2d'), { k: L.k * L.d, laser: NV.laser * (dark ? 0.35 : pup ? 0.7 : 1), ang: -NV.ph * Math.PI * 2, smear: NV.rps * dtv * s * Math.PI * 2, Nn, K: 1, cur: cl1, lensPerFrame: NV.lpf, th: NV.th, col: retro ? NEON : dark ? IRCOL : PCOL });
 }
 // little screen on the base
 NV.oledT -= dt;
 if (NV.oled && NV.oledT <= 0) {
  NV.oledT = 0.12; const rpm = Math.round(NV.rps * 60);
  let a = '', b = '';
  if (!on && NV.rps < 0.05) a = '';
  else if (!on) { a = 'BREMSEN'; b = rpm + ' U/min'; }
  else if (!near) { a = 'HOCHLAUF'; b = rpm + ' U/min'; }
  else if (!NV.lock) { a = P.nsync ? 'PHASE …' : 'FREILAUF'; b = rpm + ' U/min'; }
  else if (retro) { a = '<b>' + rpm + '</b> U/min'; b = '30 Z · NEON'; }
  else if (NV.msgT > 0 && NV.msg) { a = NV.msg[0]; b = NV.msg[1]; }
  else if (searching) { a = 'SUCHE …'; b = 'IR 850 nm'; }
  else if (dark) { a = 'KAMERA'; b = 'GESPERRT'; }
  else { a = pup ? '<b>' + S + '</b> ' + (S === 1 ? 'ZIEL' : 'PUPILLEN') : 'RUNDSTRAHL'; b = s < 0.996 ? slowMini(s) : (pup ? '' : K + '× ') + mwTxt(mw); }
  const t = (a ? '<span>' + a + '</span>' : '') + (b ? '<span>' + b + '</span>' : '');
  if (t !== NV.oledTxt) { NV.oledTxt = t; NV.oled.innerHTML = t; }
 }
 const glow = Math.round((bc && !dark ? NV.laser : pup ? 0.05 * NV.laser : 0) * 20) / 20;
 if (glow !== NV.glow) { NV.glow = glow; scr.style.boxShadow = glow > 0.02 ? `0 0 ${Math.round(L.k * 14)}px ${Math.round(L.k * 3)}px rgba(170,200,255,${(glow * 0.34).toFixed(3)})` : ''; }
 camOv.hidden = !(cam && on); if (cam && on) camT.textContent = camBlocked ? 'erkannt · kein Bild' : expTxt(P.nexp) + (P.nroll ? ' · Rolling' : ' · Global');
 if (!lab.hidden) { drawTop(); drawCut(); }
}

/* ---------- main loop ---------- */
let raf = 0, last = performance.now(), frameN = 0, sleepT = 0, extX = 0;
function wake() { sleepT = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
const onAir = $('onAir'), micMeter = $('tvMicMeter');
studio.addEventListener('click', () => { if (mic) return; ensureAudio(); setMic(M.y < 1945 ? 1 : M.y < 1962 ? 3 : M.y < 1985 ? 5 : 6); });
function frame(now) {
 raf = 0;
 const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, raw)); last = now; frameN++;
 V.t += dt; if (M.neo && on) qGov(raw);
 const st = M.std, tb = M.tube, mech = !!st.mech, warm = M.snd.warm || 4;
 let dot = 0, deg = 0;
 if (M.neo) neoStep(dt);
 else {
 // power, warm-up, collapse
 if (mech) {
  V.heat += ((on ? 1 : 0) - V.heat) * Math.min(1, dt * (on ? 12 : 30));
  const tgt = on ? 1 + P.mot * 0.03 : 0; V.motSpd += (tgt - V.motSpd) * Math.min(1, dt / (on ? 0.8 : 4));
  const e = V.motSpd - 1;
  if (on && Math.abs(e) < 0.008) { let dp = P.mph * 0.5 - V.mph; dp -= Math.round(dp); V.mph += dp * Math.min(1, dt * 2.5); }
  else V.mph += e * 12.5 * dt;
  if (frameN % 4 === 0) audDirty = true;
 } else if (on) { V.tOn += dt; const wt = (P.worn ? 1.8 : 1) * (0.35 + warm * 0.12), hmax = P.worn ? 0.62 : 1; V.heat = hmax * Math.pow(clamp((V.tOn - 2.2 * wt) / (3.4 * wt), 0, 1), 1.4); }
 else { V.tOff += dt; V.heat = V.heatOff * Math.exp(-V.tOff / 6); }
 let powX = 1, powY = 1;
 if (!mech) {
  if (on) { const hv = clamp(V.tOn / 0.7, 0, 1); powX = powY = 0.92 + 0.08 * hv; }
  else { powY = Math.max(0.003, Math.exp(-V.tOff / 0.045)); powX = V.tOff < 0.1 ? 1 : Math.max(0.003, Math.exp(-(V.tOff - 0.1) / 0.07)); dot = V.tOff > 0.16 ? V.heatOff * Math.exp(-(V.tOff - 0.16) / 1.6) : 0; }
 }
 if (V.degT < 2) { V.degT += dt; if (V.degT > 0) { deg = Math.exp(-V.degT / 0.35); const k = Math.exp(-dt * 5); if (G) { for (let i = 0; i < G.magF.length; i++) G.magF[i] *= k; G.magDirty = true; } } }
 V.magS += ((V.magOn ? 1 : 0) - V.magS) * Math.min(1, dt * (V.magOn ? 5 : 12));
 if (G && V.magS > 0.05 && !tb.mono) {
  const F = G.magF, as = M.scr.w / M.scr.h;
  for (let j = 0; j < 24; j++) for (let i = 0; i < 32; i++) { const dx = ((i + 0.5) / 32 - V.magX) * as, dy = (j + 0.5) / 24 - V.magY, r2 = dx * dx + dy * dy, w = V.magS * Math.exp(-r2 / 0.04) * dt * 3.2, r = Math.sqrt(r2) + 1e-3, k = (j * 32 + i) * 2; F[k] = clamp(F[k] + w * dx / r, -1, 1); F[k + 1] = clamp(F[k + 1] + w * dy / r, -1, 1); }
  G.magDirty = true;
 }
 V.lp += ((V.lpOn ? 1 : 0) - V.lp) * Math.min(1, dt * 14);
 // reception and hold circuits
 const sig = (prog === 3 || (prog === 0 && !hasVid)) && !txt ? 0 : P.sigs;
 const snr = -10 + 80 * sig - Math.abs(P.tune) * 18 - (st.mod === 1 ? P.fade * 10 * (0.5 + 0.5 * Math.sin(V.t * 0.7)) : 0);
 let snow = Math.pow(clamp((45 - snr) / 45, 0, 1), 1.3);
 let kill = clamp((26 - snr) / 8, 0, 1); kill = Math.max(kill, clamp((P.tune - 0.35) / 0.3, 0, 1));
 if (V.swT < 0.4) { V.swT += dt; if (V.swT < 0.18) { snow = Math.max(snow, 0.85); V.roll += dt * 3; } }
 const vh = P.vhold, lock = Math.abs(vh) < 0.08 && sig > 0.18 * (st.pos ? 1.3 : 1);
 if (lock) { V.roll -= Math.round(V.roll); V.roll *= Math.exp(-dt * 6); } else V.roll += dt * (vh * 1.6 + (sig < 0.18 ? 0.35 : 0)) + (sig < 0.3 ? (Math.random() - 0.5) * dt * 0.4 : 0);
 V.roll -= Math.floor(V.roll);
 const hhE = Math.abs(P.hhold) < 0.1 ? 0 : (P.hhold - Math.sign(P.hhold) * 0.1) * 1.2;
 const jit = snow * 0.9 + (sig === 0 ? 1 : 0) + (st.pos ? P.imp * 0.4 : 0);
 if (P.looseT) { V.dropT -= dt; if (V.dropT <= 0) { V.drop = Math.random() < 0.18 ? 0.15 + 0.5 * Math.random() : 1; V.dropT = V.drop < 1 ? 0.04 + 0.2 * Math.random() : 0.2 + 1.5 * Math.random(); } } else V.drop = 1;
 // picture source
 let has = 0, map = [0, 0, 1, 1], lod = 0, rgb = 0;
 const NL = G ? G.NL : 575;
 if (G) {
  let el = null, w = 768, h = 576;
  if (txt) { const s = Math.floor(Date.now() / 1000); if (s !== lastSec || progDirty || G.srcEl !== 'txt') { lastSec = s; teletext(pcx); G.upload(PC, 768, 576); progDirty = false; } el = PC; G.srcEl = 'txt'; rgb = 1; }
  else if (prog === 0 && hasVid && vid.readyState >= 2 && vid.videoWidth) { el = vid; w = vid.videoWidth; h = vid.videoHeight; }
  else if (prog === 1 || prog === 2) {
   if (prog === 2) { const s = Math.floor(Date.now() / 100); if (s !== lastSec) { lastSec = s; progDirty = true; } }
   if (progDirty || G.srcEl !== PC) { if (prog === 1) { if (mech) face(pcx); else testCard(pcx, st.col > 0 && !tb.mono); } else clockFace(pcx); G.upload(PC, 768, 576); progDirty = false; }
   el = PC;
  }
  if (el === vid && (!vid.paused || G.vidT !== vid.currentTime || G.srcEl !== vid)) { G.upload(vid, w, h); G.vidT = vid.currentTime; }
  if (!txt) G.srcEl = el;
  if (el) {
   has = 1; const a = G.srcW / G.srcH, A = M.scr.shape === 'wide' ? 16 / 9 : mech ? 3 / 7 : 4 / 3;
   if (P.fmt === 0 && !mech) { if (a > A) { const hh = A / a; map = [0, (1 - hh) / 2, 1, 1 / hh]; } else { const ww = a / A; map = [(1 - ww) / 2, 0, 1 / ww, 1]; } }
   else if (P.fmt === 1 || mech) { if (a > A) { const ww = a / A; map = [(1 - ww) / 2, 0, 1 / ww, 1]; } else { const hh = A / a; map = [0, (1 - hh) / 2, 1, 1 / hh]; } }
   lod = mech ? Math.max(0, Math.log2(G.srcH / 40)) : Math.max(0, Math.log2(G.srcH / NL * (P.fmt === 1 && a < A ? A / a : 1)));
   if (frameN % 6 === 0) { const r = measureAPL(el); V.aplS += (r[0] - V.aplS) * 0.5; V.white = r[1]; audDirty = true; }
  } else if (frameN % 6 === 0) { V.aplS += (0.45 - V.aplS) * 0.5; V.white = 0; }
 }
 if (anOut && P.tune > 0.05 && frameN % 2 === 0) { if (!waveBuf) waveBuf = new Float32Array(anOut.fftSize); anOut.getFloatTimeDomainData(waveBuf); let q = 0; for (let i = 0; i < waveBuf.length; i += 8) q += waveBuf[i] * waveBuf[i]; V.audPh += Math.sqrt(q / (waveBuf.length / 8)) * 6; }
 const camSlow = mech ? 0 : P.cam === 1 ? 1 / 250 : P.cam === 2 ? 1 / 2500 : 0;
 if (camSlow) { V.scanB += dt * st.field * camSlow; if (V.scanB >= 1) { V.scanB -= 1; V.scanF = 1 - V.scanF; } }
 if (V.osdT > 0) V.osdT -= dt;
 drawOsd();
 // ---- render
 if (G && visible && cw2 > 2) {
  V.seed = Math.random();
  const s = M.scr, canA = s.w / s.h, rastA = s.shape === 'wide' ? 16 / 9 : 4 / 3;
  const col = st.col, fsc = col === 2 ? 188.5 : 230.55;
  const Lm = V.mph * st.lines;
  const U1 = {
   uMap: map, uT: V.t, uSeed: V.seed, uSharp: P.sharp, uBw: st.bw, uCbw: P.chroma, uSat: P.sat * 2, uBri: (P.bri - 0.5) * 0.5, uCon: 0.45 + 1.15 * P.con,
   uGhA: P.ghost * 0.6, uGhD: (0.4 + 3.6 * P.gdel) / 52, uSnow: snow, uKill: kill, uTune: P.tune, uImp: P.imp * (0.4 + 0.6 * Math.abs(Math.sin(V.t * 0.7))), uHum: P.hum + (P.elko ? 0.6 : 0),
   uRoll: mech ? ((Math.floor(Lm) % st.lines) + st.lines) % st.lines / st.lines : V.roll, uHH: mech ? 0 : hhE, uXS: mech ? Lm - Math.floor(Lm) : 0, uJit: mech ? 0 : jit, uPers: camSlow ? 0 : 0.35 + 0.6 * P.pers * (mech ? 0.2 : 1),
   uRed: P.redlow ? 0.28 : 1, uWorn: P.worn ? 1 : 0, uDrop: V.drop, uAud: V.audPh, uHas: has, uLod: lod, uMech: mech ? 1 : 0, uPos: st.pos, uRGB: rgb, uOsdA: V.osdT > 0 && M.osd ? 1 : 0,
   uCol: col, uRx: st.rx, uFsc: fsc, uLOff: col === 2 ? 0.5 : 0.7516, uFOff: col === 2 ? 0.5 : 0.75, uFrame: Math.floor(V.t * st.field / 2), uHue: col === 2 ? P.tint * 0.8 + 0.06 * Math.sin(V.t * 0.31) : 0.12,
   uVB: st.vb, uHB: st.hb, uDots: st.dots || 0, uMono: tb.mono ? 1 : 0
  };
  const lpR = Math.min(cw2, ch2) * 0.2, off = V.lpTouch ? lpR * 1.15 : 0;
  const tk = P.temp, ph = tb.phos || [1, 1, 1];
  const pitchPx = (2.2 + 4.8 * P.pitch) * Math.min(window.devicePixelRatio || 1, 2) / 2 * Math.max(1, cw2 / 900);
  const U2 = {
   uGeo: [(rastA / canA) * (0.88 + 0.24 * P.wid) * 1.04 * (s.shape === 'round' ? 0.96 : 1), (0.88 + 0.24 * P.hei) * 1.04 * (s.shape === 'round' ? 0.96 : 1), P.hpos * 0.06, P.vpos * 0.06],
   uLp: [V.lpX * cw2, Math.max(lpR * 0.4, V.lpY * ch2 - off), lpR * V.lp, V.lp > 0.02 ? 1 + 5 * V.lp : 1], uMg: [V.magX, V.magY, tb.mono ? V.magS * 0.6 : V.magS, 0], uScan: [camSlow ? 1 : 0, V.scanB, V.scanF, 6],
   uTemp: [1.08 - 0.22 * tk, 1, 0.78 + 0.4 * tk], uPhos: ph, uCurv: P.curv, uPitch: pitchPx, uMask: P.mask, uFocus: P.focus, uBloom: P.bloom, uConv: tb.mono ? 0 : P.conv, uHalo: P.halo, uGlare: 0.15 + 1.6 * P.glare,
   uPowX: powX, uPowY: powY, uDot: dot, uHeat: V.heat, uDeg: deg, uT: V.t, uPin: P.pin, uBreath: P.breath * 2, uVcol: P.vcol ? 1 : 0,
   uShape: s.shape === 'round' ? 1 : s.shape === 'wide' ? 2 : 0, uMono: tb.mono ? 1 : 0, uIl: st.il ? P.il * 0.35 : 0, uField: frameN % 2, uFlick: tb.flick || 0, uIon: tb.ion || 0, uDamp: tb.damp || 0, uFres: tb.fres || 0, uKey: tb.key || 0, uMech: mech ? 1 : 0, uAsp: canA, uGrain: tb.grain || 0
  };
  G.render(cw2, ch2, U1, U2);
 }
 }
 // loudspeaker beside the set breathes with the music
 const mt = meter && performance.now() - meterT < 300 ? meter : null;
 if (L.er && L.er.sp.live) { const tx = mt ? clamp(mt.x * 1.6, -1, 1) : 0; if (Math.abs(tx - extX) > 0.01 || frameN % 30 === 0) { extX = tx; drawExt(tx); } }
 onAir.classList.toggle('on', on && mic > 0);
 if (micMeter && !svc.hidden) micMeter.firstChild.style.width = clamp((mt ? mt.micPk : 0) * 120, 0, 100) + '%';
 if (visible && !svc.hidden) { drawSpeaker(dt); drawScope(); }
 if (frameN % 10 === 0) syncTransport();
 if (audDirty && AC) pushAudio();
 const busy = on || NV.rps > 0.001 || NV.laser > 0.001 || dot > 0.002 || V.heat > 0.01 || V.magS > 0.01 || V.lp > 0.01 || deg > 0.01 || V.motSpd > 0.01 || V.osdT > 0 || (AC && AC.state === 'running');
 sleepT = busy ? 0 : sleepT + dt;
 if (sleepT < 0.5) raf = requestAnimationFrame(frame);
}
/* the menu is drawn on a canvas: redraw it once a web font has arrived, a canvas does not do that by itself */
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (OS) { OS.touch(); wake(); } });
if (window.__DBG) window.__neo = { demoGo, settle: neoSettle, NV, P, os: () => OS, setProg, setP, sel: neoSel, st: () => ({ del: +NV.del.toFixed(4), lock: NV.lock, booted: NV.booted, scr: OS && OS.screen, f: frameN, t: +V.t.toFixed(2), prog, mode: NV.top && NV.top.mode }) };
pressChips(spkChips, ext); pressChips(micChips, mic);
picReady = true;
selectModel(mi);
wake();
})();
