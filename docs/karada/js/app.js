// Karada: verbindet Buehne, Oberflaeche und Zustand.
import * as THREE from './three.module.min.js';
import { Stage, SCENES } from './stage.js';
import { GROUPS, byId, defaults } from './params.js';
import { PRESETS } from './presets.js';
import { EXPR, EXPRESSIONS } from './figure.js';
import { POSES, GROUPS_P, HANDS, cleanPose, mirror, symmetric } from './pose.js';
import { MOVES, GROUPS_M, span, cleanClip } from './motion.js';
import { TOPS, BOTTOMS, OVERS, WAISTS } from './wear.js';
import { PARTS } from './petals.js';
import { EFFECTS, MARKS } from './fx.js';
import { HEADS, FACEW, BACKS, TAILS, ARMS } from './gear.js';
import { IRIS } from './eyes.js';
import { loadManifest, progress } from './data.js';
import { Poser, GRIPS } from './poser.js';
import { Studio, toOwn } from './studio.js';
import { Sculpt } from './sculpt.js';
import { Reel, canvas, draw, poseShape, moveShape } from './picto.js';
import { shoot, loopTime, videoType, modelSheet } from './film.js';
import * as Save from './save.js';
import { el, icon, slider, chips, toggles, colors, pad, act, buzz, ICONS } from './controls.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, copy = (o) => JSON.parse(JSON.stringify(o));
const HAIRS = { hime: 'Lang', seitlich: 'Seitenzopf', bob: 'Bob', flauschig: 'Flauschig', zoepfe: 'Neko-Zopf', stufen: 'Stufen', wolf: 'Wolfsohren', undercut: 'Undercut', kurz: 'Wild' };
const FACES = { f: ['Sanft', 'Klar', 'Kühl', 'Weich', 'Offen', 'Dunkel'], m: ['Fein', 'Kantig'] }, STYLES = ['Anime', 'Sammelfigur', 'Manga', 'Skizze'];
const FMARKS = ['Keins', 'Sommersprossen', 'Narbe', 'Kriegsbemalung', 'Schnurrhaare', 'Pflaster', 'Schönheitsfleck', 'Stern', 'Tränenlinien'], SKINP = ['Keins', 'Tribal', 'Kampfstreifen', 'Leiterbahnen', 'Schuppen'], CLOTHP = ['Glatt', 'Querstreifen', 'Längsstreifen', 'Karo', 'Punkte', 'Camouflage', 'Stern', 'Diagonal'];
const MIX = [['Brauen', [['BRW_Angry', 'Zornig'], ['BRW_Sorrow', 'Besorgt'], ['BRW_Joy', 'Froh'], ['BRW_Surprised', 'Hochgezogen']]], ['Augen', [['EYE_Joy', 'Lachend'], ['EYE_Angry', 'Scharf'], ['EYE_Surprised', 'Aufgerissen'], ['EYE_Close_L', 'Linkes Auge zu'], ['EYE_Close_R', 'Rechtes Auge zu']]], ['Mund', [['MTH_Fun', 'Lächeln'], ['MTH_Joy', 'Grinsen'], ['MTH_Angry', 'Zähne zeigen'], ['MTH_Sorrow', 'Schmollen'], ['MTH_Up', 'Mundwinkel hoch'], ['MTH_Down', 'Mundwinkel runter'], ['MTH_A', 'Offen: A'], ['MTH_I', 'Offen: I'], ['MTH_U', 'Offen: U'], ['MTH_E', 'Offen: E'], ['MTH_O', 'Offen: O'], ['HA_Fung1', 'Eckzähne']]]];
const INK = {
  skin: ['#fdeee6', '#fbe3d2', '#f6d2b6', '#eec3a0', '#dca67c', '#c48a5e', '#a36a42', '#7d4b30', '#5b3524', '#3f251b', '#b9c7e6', '#a9d3b0'],
  hair: ['#23262e', '#2a2f4a', '#4a3226', '#7a4a2a', '#b9442f', '#e8b83c', '#f5e3b0', '#e9ecf2', '#f29bb5', '#8a5fd0', '#3f6fd8', '#5fc3d8', '#4fa870'],
  eye: ['#d8622a', '#c8322a', '#d99a1f', '#5a8f2f', '#2f9a6b', '#2f7fbf', '#3f4fc8', '#7a4bc0', '#d0508a', '#6b4428', '#5b6470', '#1c1e26'],
  lip: ['#e88f8a', '#d9707a', '#c8424f', '#a3202f', '#8a1f4a', '#d0508a', '#f08a5a', '#b5654a', '#7a3a3a', '#5a3fa0', '#2f3f8a', '#23262e'],
  cloth: ['#f7f7f5', '#c9ccd3', '#5b6170', '#23262e', '#ff4b33', '#c2263a', '#f08a24', '#ffd23f', '#35a35b', '#2f6b57', '#4fb3d9', '#3553b5', '#7a4bc0', '#f29bb5', '#7a5a3a'],
};
const PART = { form: 'Gesicht', torso: 'Oberkörper', arme: 'Arme', beine: 'Hüfte & Beine' };
const MEAS = { height: 'height', bust: 'chest', chestW: 'chest', chestD: 'chest', mChest: 'chest', waist: 'waist', hip: 'hip', glute: 'hip', thigh: 'thigh', shoulder: 'shoulders', legL: 'leg' }, MEASN = { chest: 'Brust', waist: 'Taille', hip: 'Hüfte', thigh: 'Oberschenkel', shoulders: 'Schultern', leg: 'Beine' };
// Welche Aenderung welche Neuberechnung braucht
const PAINT = new Set(['gloss', 'lines', 'blush', 'lipA', 'hairG', 'hairTip', 'streak', 'irisType', 'pupil', 'hetero', 'fmark', 'pat', 'patT', 'patB', 'bones', 'vein', 'flex']), LIVE = new Set(['wind', 'windDir', 'grav', 'hairS', 'clothS', 'soft', 'expr', 'mx', 'look', 'gx', 'gy', 'talk', 'autoX', 'fx', 'mark', 'lid', 'posture']), VIEW = new Set(['scene', 'style', 'light', 'lightH', 'part', 'ruler', 'tempo', 'wucht']), REBUILD = new Set(['hair', 'waistw', 'over', 'shoes', 'hetero', 'fmark', 'pat', 'patT', 'patB', 'gh', 'gf', 'gb', 'gt', 'gw', 'look', 'fx', 'top']);
const base = () => ({ ...defaults(), scene: 'blatt', style: 0, light: -43, lightH: 62, part: 'aus', ruler: true, name: '', cp: null, mx: null, clip: null, move: '', tempo: 100, wucht: 100, endlos: false });
let p = base(), stage, dirty = 0, sel = null, selT = 0, hist = [], hi = -1, syncs = [], ready = false, tool = '', poser, studio, sculpt, tid = 'vorlagen', mid = '', shots = 0;
const reel = new Reel(), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('karada.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('karada.' + k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } } };

// ---------- Zustand
function clean(o) {
  const b = base(), r = { ...b }; for (const k in b) if (o && k in o && b[k] !== null && typeof o[k] === typeof b[k]) { const d = byId[k]; r[k] = d ? Math.min(d.max, Math.max(d.min, o[k])) : /^c[A-Z]/.test(k) ? (/^#[0-9a-f]{6}$/i.test(o[k]) ? o[k] : b[k]) : o[k]; }
  const ok = (k, m) => { if (!(r[k] in m)) r[k] = b[k]; }; if (!['f', 'm'].includes(r.base)) r.base = 'f'; ok('hair', HAIRS); ok('scene', SCENES); ok('part', PARTS); ok('fx', EFFECTS); ok('mark', MARKS); ok('gh', HEADS); ok('gf', FACEW); ok('gb', BACKS); ok('gt', TAILS); ok('gw', ARMS); ok('top', TOPS); ok('bottom', BOTTOMS); ok('over', OVERS); ok('waistw', WAISTS); if (r.base === 'f' && r.top === 'ohne') r.top = 'sport';
  for (const [k, n] of [['fmark', FMARKS.length], ['pat', SKINP.length], ['patT', CLOTHP.length], ['patB', CLOTHP.length], ['irisType', IRIS.length], ['style', 4], ['face', FACES[r.base].length]]) r[k] = Math.min(n - 1, Math.max(0, Math.round(r[k]) || 0)); for (const k of ['gx', 'gy']) r[k] = Math.min(1, Math.max(-1, r[k])); r.tempo = Math.min(200, Math.max(25, r.tempo)); r.wucht = Math.min(150, Math.max(30, r.wucht));
  r.cp = cleanPose(o?.cp); if (r.pose === 'eigen' ? !r.cp : !POSES[r.pose]) r.pose = 'stand'; r.clip = cleanClip(o?.clip, cleanPose); if (r.move === 'clip' ? !r.clip : !MOVES[r.move]) r.move = ''; if (o?.mx && typeof o.mx === 'object') { r.mx = {}; for (const [, l] of MIX) for (const [k] of l) if (Number.isFinite(o.mx[k])) r.mx[k] = Math.min(1, Math.max(0, o.mx[k])); } if (r.expr === 'eigen' ? !r.mx : !EXPRESSIONS[r.expr]) r.expr = 'neutral'; r.name = String(r.name).slice(0, 24); return r;
}
function commit() { const j = JSON.stringify(p); if (hist[hi] === j) return; hist = hist.slice(0, hi + 1); hist.push(j); if (hist.length > 60) hist.shift(); hi = hist.length - 1; store.set('letzte', p); buttons(); }
function buttons() { $('undo').disabled = hi <= 0; $('redo').disabled = hi >= hist.length - 1; }
const step = (d) => { if (!hist[hi + d]) return; hi += d; const q = JSON.parse(hist[hi]); load(q, { keep: true }); store.set('letzte', q); buttons(); };
async function load(o, how = {}) { // ganze Figur uebernehmen
  const nb = p.base; p = clean(o); const f = stage.fig; f.p = p; look(); title(); if (p.base !== nb || !f.ready) await f.setBase(p.base); if (f.hairName !== p.hair) await f.setHair(p.hair); f.apply(p, false); run(); build(); info(); if (how.keep !== true) commit();
}
const title = () => { const n = $('name'); n.textContent = p.name || 'Eigene Figur'; n.style.fontSize = ''; const k = n.clientWidth / Math.max(1, n.scrollWidth); if (k < 1) n.style.fontSize = Math.max(14, Math.floor(23 * k * 2) / 2) + 'px'; };
function look() { stage.setScene(p.scene); stage.setStyle(p.style); stage.light = p.light * Math.PI / 180; stage.lightH = .12 + p.lightH / 100 * 1.1; stage.ruler = p.ruler; stage.petals.set(p.part); stage.fig.rig.speed = p.tempo / 100; stage.fig.rig.amp = p.wucht / 100; const rs = document.documentElement.style; rs.setProperty('--on', p.style > 1 ? '#2678c8' : SCENES[p.scene]?.ink || '#fff'); rs.setProperty('--top', p.style > 1 ? '#fbfaf5' : SCENES[p.scene].sky[0]); }
/** Bewegung passend zum Zustand starten */
function run() { const f = stage.fig, q = f.mv; if (p.move === 'clip' && p.clip) { const z = tid === 'zeit'; if (!z) studio.t = 0; studio.attach(!z || studio.run, true); } else if (p.move) { if (q?.name !== p.move || !q.loop) f.setMove(p.move, { loop: true }); } else if (q) f.setMove(null); halt(); }
function halt() { const q = stage.fig.mv, b = $('halt'); b.hidden = !q || tid === 'zeit'; if (q) { const on = q.run; if (b.on !== on) { b.on = on; b.replaceChildren(icon(on ? 'pause' : 'play')); b.setAttribute('aria-label', on ? 'Bewegung anhalten' : 'Bewegung fortsetzen'); } } }
async function put(k, v, end) { await change(k, v, end); if (REBUILD.has(k)) build(); }
async function change(k, v, end) {
  p[k] = v; const f = stage.fig; f.p = p; if (k === 'base') { if (v === 'f' && p.top === 'ohne') p.top = 'sport'; p.face = 0; await f.setBase(v); f.apply(p, false); run(); build(); } else if (k === 'hair') await f.setHair(v); else if (VIEW.has(k)) look(); else if (/^c[A-Z]/.test(k) || PAINT.has(k)) dirty = Math.max(dirty, 1); else if (!LIVE.has(k)) dirty = 2; if (end) commit(); info();
}
function info() { const m = stage?.fig.measure, u = (v) => Math.round(v), n = (v) => v.toFixed(1).replace('.', ','); if (!m?.heads) return; $('sum').replaceChildren(...[[u(p.height) + ' cm', ''], [u(m.shoulders), 'Schultern'], [u(m.chest), 'Brust'], [u(m.waist), 'Taille'], [u(m.hip), 'Hüfte'], [n(m.heads), 'Köpfe']].filter((_, i) => i !== (p.base === 'f' ? 1 : 4)).map(([v, t]) => el('span', {}, el('b', { text: v }), t ? ' ' + t : ''))); }
function say(t) { const e = $('tip'); e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }

// ---------- Bausteine der Seiten
const sl = (d) => slider(d, () => p[d.id], (v, end, ph) => { sel = d; selT = 1.6; if (ph !== 'start') put(d.id, v, end); });
const G = Object.fromEntries(GROUPS.map((g) => [g.id, g.items])), sls = (g, ids) => (ids ? ids.map((i) => byId[i]) : G[g]).filter((i) => !i.base || i.base === p.base).map(sl);
const ch = (label, key, map, cls) => chips(label, Array.isArray(map) ? map : Object.entries(map).map(([k, t]) => [k, t.label || t]), () => p[key], (v) => put(key, v, true), cls);
const num = (label, key, arr) => chips(label, arr.map((t, i) => [i, t]), () => p[key], (v) => put(key, v, true));
const co = (label, key, pal) => colors(label, INK[pal], () => p[key], (v, end) => put(key, v, end));
const img = (src) => el('img', { src, alt: '', loading: 'lazy', width: 72, height: 72 }), h3 = (t) => el('h3', { text: t }), row = (...k) => el('div', { class: 'row' }, k), hint = (t) => el('p', { class: 'hint', style: { padding: '8px 0' }, text: t });
/** kleine Figuren als Vorschau, nacheinander berechnet */
const jobs = []; let jr = 0; const later = (f) => { jobs.push(f); jr ||= requestAnimationFrame(function go() { const t = performance.now(); while (jobs.length && performance.now() - t < 5) jobs.shift()(); jr = jobs.length ? requestAnimationFrame(go) : 0; }); };
const poseCard = (x) => { const cv = canvas(74, 92); later(() => cv.isConnected && draw(cv, poseShape(stage.fig, x, -.5), p, { min: 1.12 })); return cv; };
const moveCard = (n) => { const cv = canvas(74, 92), T = span(n), N = Math.min(16, Math.max(8, Math.round(T * 9))); requestAnimationFrame(() => cv.isConnected && reel.add(cv, stage.fig, p, (k) => moveShape(stage.fig, n, k, -.6), N, T)); return cv; };
function setPose(x) { if (p.move) { p.move = ''; stage.fig.setMove(null); } put('pose', x, true); halt(); syncAll(); }
function go(n) { // Bewegung starten; einmalige laufen durch und enden von selbst
  const f = stage.fig; if (!n) { p.move = ''; f.setMove(null); } else if (MOVES[n].once && !p.endlos) { p.move = ''; f.setMove(n); } else { p.move = n; f.setMove(n, { loop: true }); } studio.run = false; halt(); commit(); syncAll(); }
const syncAll = () => syncs.forEach((s) => s.sync());

// ---------- Posen-Editor
const poseEd = {
  begin() { const f = stage.fig, o = f.mv ? f.rig.bake() : toOwn(p.pose === 'eigen' ? p.cp : p.pose); if (f.mv) { p.move = ''; f.setMove(null, { instant: true }); halt(); } p.cp = o; p.pose = 'eigen'; f.setPose(p, true); return copy(o); },
  change(o) { p.cp = o; const f = stage.fig; f.poseKey = o; f.rig.setPose(o, true); }, end() { commit(); build(); },
}, edNow = () => (tid === 'zeit' && p.clip ? studio : poseEd);
const AX = { x: 'Beugen', y: 'Drehen', z: 'Neigen' };
/** Feineinstellung des gewaehlten Gelenks und der Haende */
function joint() {
  const g = GRIPS[poser.sel], ed = edNow(), now = () => (ed === studio ? studio.c.k[studio.sel]?.p : p.pose === 'eigen' ? p.cp : null) || toOwn(p.pose === 'eigen' ? p.cp : p.pose), out = []; let tmp = null;
  out.push(el('h3', { text: g.label }));
  g.bones.forEach((b) => [0, 1, 2].forEach((i) => { const right = b.startsWith('right'), s = right && i ? -1 : 1; out.push(slider({ id: b + i, label: (g.bones.length > 1 ? (b === 'spine' ? 'Bauch: ' : 'Brust: ') : '') + 'xyz'.split('').map((k) => AX[k])[i], min: -150, max: 150, def: 0, unit: '°', snap: .008 }, () => ((tmp || now()).b[b]?.[i] || 0) * s, (v, end, ph) => { if (ph === 'start') { tmp = ed.begin(); return; } tmp ??= ed.begin(); const r = (tmp.b[b] || [0, 0, 0]).slice(); r[i] = v * s; tmp = { ...tmp, b: { ...tmp.b, [b]: r } }; if (poser.sym && g.side) tmp = symmetric(tmp, g.side); ed.change(tmp); if (end) { tmp = null; ed.end(); } })); }));
  const hands = (k, t) => chips(t, Object.entries(HANDS).map(([a, q]) => [a, q.label]), () => now()[k], (v) => { const o = { ...ed.begin(), [k]: v }; if (poser.sym) o.l = o.r = v; ed.change(o); ed.end(); }), side = g.side; out.push(...(side === 'right' ? [hands('r', 'Rechte Hand'), hands('l', 'Linke Hand')] : [hands('l', 'Linke Hand'), hands('r', 'Rechte Hand')])); return out;
}
const edit = (f) => { const ed = edNow(); ed.change(f(ed.begin())); ed.end(); buzz(10); };
const symChip = () => toggles('', [['sym', 'Beide Seiten gleich']], () => poser.sym, (_, v) => { poser.sym = v; if (v && GRIPS[poser.sel].side) edit((o) => symmetric(o, GRIPS[poser.sel].side)); });

// ---------- Seiten
const mineCards = (kind, open, pic) => Save.list(kind).map((q) => el('div', { class: 'mine' }, el('button', { type: 'button', class: 'card', onclick: () => open(q) }, pic(q), el('b', { text: q.name })), el('button', { type: 'button', class: 'ic', 'aria-label': q.name + ' löschen', onclick: (e) => { const b = e.currentTarget; if (b.arm) { Save.remove(q.id); build(); return; } b.arm = 1; b.replaceChildren(icon('trash')); b.style.color = 'var(--act)'; say('Noch einmal tippen, um „' + q.name + '“ zu löschen'); setTimeout(() => { b.arm = 0; b.style.color = ''; b.replaceChildren(icon('close')); }, 2600); } }, icon('close'))));
const PAGES = {
  vorlagen: () => [el('div', { class: 'cards' }, PRESETS.map((q) => el('button', { type: 'button', class: 'card', onclick: () => pick(q) }, el('img', { src: 'img/' + q.id + '.webp', alt: '', width: 120, height: 150 }), el('b', { text: q.name }), el('span', { text: q.note })))), row(act('Zufallsfigur', dice, 'dice', 'main'), act('Leere Grundfigur', () => load({ ...base(), base: p.base, scene: p.scene }), 'reset'))],
  meine: () => { const c = mineCards('figur', (q) => { load(q.p).then(() => banner(q.name, 'Deine Figur')); }, (q) => el('img', { src: /^data:image\//.test(q.img) ? q.img : '', alt: '', width: 120, height: 150 })); return [c.length ? el('div', { class: 'cards' }, c) : hint('Hier landen deine gespeicherten Figuren.'), row(act('Diese Figur speichern', openMenu, 'plus', 'main'))]; },
  statur: () => [chips('Grundfigur', [['f', 'Frau'], ['m', 'Mann']], () => p.base, (v) => v !== p.base && put('base', v, true), 'seg'), ...sls('statur')],
  torso: () => sls('torso'), arme: () => sls('arme'), beine: () => sls('beine'),
  muskeln: () => sls('muskeln', ['mass', 'defi', ...G.muskeln.map((i) => i.id)]),
  haut: () => [co('Hautton', 'cSkin', 'skin'), ...sls('haut'), num('Körperbemalung', 'pat', SKINP), p.pat ? co('Farbe der Bemalung', 'cPat', 'cloth') : null],
  form: () => [num('Gesichtstyp', 'face', FACES[p.base]), ...sls(0, ['faceL', 'faceW', 'jawW', 'jawA', 'chin', 'chinW', 'chinZ', 'cheek', 'forehead', 'earS', 'earA', 'ear'])],
  augen: () => [co('Augenfarbe', 'cEye', 'eye'), co('Leuchten unten', 'cEye2', 'eye'), chips('Augen', [[0, 'Gleiche Farbe'], [1, 'Zwei Farben']], () => p.hetero, (v) => put('hetero', v, true), 'seg'), p.hetero ? [co('Rechtes Auge', 'cEyeB', 'eye'), co('Rechtes Leuchten', 'cEyeB2', 'eye')] : null, num('Iris', 'irisType', IRIS), ...sls('augen')],
  nase: () => [h3('Nase'), ...sls(0, ['nose', 'noseW', 'noseT', 'noseB', 'noseY']), h3('Mund'), ...sls(0, ['mouthW', 'mouthY', 'lips'])],
  brauen: () => sls(0, ['browY', 'browA', 'browT', 'browL', 'browX']),
  mimik: () => [ch('Ausdruck', 'expr', { ...EXPRESSIONS, ...(p.mx ? { eigen: 'Eigener' } : {}) }), chips('Blick', [['kamera', 'Zur Kamera'], ['frei', 'Selbst lenken']], () => p.look, (v) => put('look', v, true), 'seg'), p.look === 'frei' ? pad('Blickrichtung', () => [p.gx, p.gy], (x, y, end) => { p.gx = x; p.gy = y; if (end) commit(); }) : null, toggles('Lebendigkeit', [['talk', 'Spricht'], ['autoX', 'Mimik folgt der Bewegung']], (k) => p[k], (k, v) => put(k, v, true)), ch('Comic-Zeichen', 'mark', MARKS), ...MIX.flatMap(([t, l]) => [h3(t), ...l.map(([k, n]) => slider({ id: k, label: n, min: 0, max: 100, def: 0 }, () => ((p.expr === 'eigen' ? p.mx : EXPR[p.expr])?.[k] || 0) * 100, (v, end, ph) => { if (ph === 'start') return; if (p.expr !== 'eigen') { p.mx = split(EXPR[p.expr] || {}); p.expr = 'eigen'; later(() => build()); } p.mx = { ...p.mx, [k]: v / 100 }; if (end) commit(); }))])],
  schminke: () => [num('Zeichen im Gesicht', 'fmark', FMARKS), p.fmark > 2 && p.fmark !== 6 ? co('Farbe', 'cMark', 'cloth') : null, ...sls(0, ['blush', 'lipA']), co('Lippenfarbe', 'cLip', 'lip'), ...sls(0, ['lash', 'lineW'])],
  haare: () => [chips('Frisur', Object.entries(HAIRS).map(([k, t]) => [k, t, img('img/h_' + k + '.webp')]), () => p.hair, (v) => put('hair', v, true), 'pics'), co('Haarfarbe', 'cHair', 'hair'), co('Spitzen', 'cTip', 'hair'), co('Strähnenfarbe', 'cStreak', 'hair'), ['bob', 'flauschig', 'seitlich', 'zoepfe'].includes(p.hair) ? co('Haarschmuck', 'cAcc', 'cloth') : null, ...sls('haare')],
  oben: () => [ch('Oberteil', 'top', Object.entries(TOPS).filter(([, t]) => !t.base || t.base === p.base).map(([k, t]) => [k, t.label])), p.top === 'ohne' ? null : [co('Stoff', 'cTop', 'cloth'), co('Besatz', 'cTop2', 'cloth'), num('Muster', 'patT', CLOTHP), p.patT ? co('Musterfarbe', 'cPatT', 'cloth') : null]],
  unten: () => [ch('Hose', 'bottom', BOTTOMS), co('Hosenfarbe', 'cBottom', 'cloth'), co('Streifen', 'cBottom2', 'cloth'), num('Muster', 'patB', CLOTHP), p.patB ? co('Musterfarbe', 'cPatB', 'cloth') : null, chips('Schuhe', [[1, 'Sneaker'], [0, 'Barfuß']], () => p.shoes, (v) => put('shoes', v, true), 'seg'), p.shoes ? co('Schuhfarbe', 'cShoe', 'cloth') : null],
  stoff: () => [ch('Um die Hüfte', 'waistw', WAISTS), p.waistw !== 'ohne' ? [co('Rock und Schöße', 'cWaist', 'cloth'), co('Gürtel und Borte', 'cWaist2', 'cloth')] : null, ch('Um die Schultern', 'over', OVERS), p.over !== 'ohne' ? [co('Außenseite', 'cOver', 'cloth'), co('Innenseite', 'cOver2', 'cloth')] : null],
  extras: () => [['Auf dem Kopf', 'gh', HEADS, 'cGh'], ['Im Gesicht', 'gf', FACEW, 'cGf'], ['Flügel', 'gb', BACKS, 'cGb'], ['Schweif', 'gt', TAILS, 'cGt'], ['Waffe', 'gw', ARMS, 'cGw']].flatMap(([t, k, m, c]) => [ch(t, k, m), p[k] !== 'ohne' ? [k === 'gw' ? chips('', [[0, 'In der Hand'], [1, 'Auf dem Rücken']], () => p.gwp, (v) => put('gwp', v, true), 'seg') : null, co('Hauptfarbe', c, 'cloth'), co('Zweite Farbe', c + '2', 'cloth')] : null]),
  posen: () => GROUPS_P.map(([g, t]) => chips(t, Object.entries(POSES).filter(([, q]) => q.g === g).map(([k, q]) => [k, q.label, poseCard(k)]), () => (p.move ? null : p.pose), setPose, 'grid')),
  griffe: () => [hint('Zieh an den Punkten auf der Figur: Hände, Füße, Ellbogen, Knie, Kopf, Brust und Hüfte.'), symChip(), ...joint(), row(act('Spiegeln', () => edit(mirror), 'mirror'), act('Zurücksetzen', () => { p.cp = null; setPose('stand'); build(); }, 'reset')), row(act('Pose merken', () => { const n = Save.list('pose').length + 1; Save.add('pose', { name: 'Pose ' + n, p: copy(p.pose === 'eigen' ? p.cp : toOwn(p.pose)) }); say('Pose ' + n + ' liegt unter „Meine“'); }, 'plus', 'main'))],
  eigene: () => { const c = mineCards('pose', (q) => { const o = cleanPose(q.p); if (!o) return; p.cp = o; if (p.pose === 'eigen') stage.fig.poseKey = null; setPose('eigen'); }, (q) => { const cv = canvas(104, 130), o = cleanPose(q.p); if (o) later(() => cv.isConnected && draw(cv, poseShape(stage.fig, o, -.5), p, { min: 1.1 })); cv.style.cssText += ';background:#d6f0f8;border-radius:3px;margin-bottom:6px;max-width:100%'; return cv; }); return [c.length ? el('div', { class: 'cards' }, c) : hint('Noch keine eigenen Posen. Stell unter „Griffe“ eine ein und merk sie dir.')]; },
  moves: () => [toggles('', [['endlos', 'Sprünge und Schläge wiederholen']], () => p.endlos, (k, v) => { p.endlos = v; commit(); if (stage.fig.mv?.name) go(stage.fig.mv.name); }), slider({ id: 'tempo', label: 'Tempo', min: 25, max: 200, def: 100, step: 5, unit: ' %' }, () => p.tempo, (v, end, ph) => ph !== 'start' && put('tempo', v, end)), slider({ id: 'wucht', label: 'Schwung', min: 30, max: 150, def: 100, step: 5, unit: ' %' }, () => p.wucht, (v, end, ph) => ph !== 'start' && put('wucht', v, end)), ...GROUPS_M.map(([g, t]) => chips(t, Object.entries(MOVES).filter(([, q]) => q.g === g).map(([k, q]) => [k, q.label, moveCard(k)]), () => stage.fig.mv?.name || null, (v) => go(stage.fig.mv?.name === v ? null : v), 'grid'))],
  zeit: () => { const s = studio.page(); return p.clip ? [...s.slice(0, 3), row(act('Als Film sichern', () => openPhoto('gif'), 'film')), symChip(), ...joint(), ...s.slice(3)] : s; },
  szene: () => [chips('Hintergrund', Object.entries(SCENES).map(([k, s]) => [k, s.label, el('i', { class: 'sky', style: { background: `linear-gradient(${s.sky[0]},${s.sky[1]})` } })]), () => p.scene, (v) => put('scene', v, true)), num('Zeichenstil', 'style', STYLES), chips('Maßlinien', [[true, 'Zeigen'], [false, 'Ausblenden']], () => p.ruler, (v) => put('ruler', v, true), 'seg')],
  licht: () => [sl({ id: 'light', label: 'Licht von', min: -180, max: 180, def: -43, unit: '°' }), sl({ id: 'lightH', label: 'Lichthöhe', min: 0, max: 100, def: 62 })],
  effekte: () => [ch('Kraft', 'fx', EFFECTS), p.fx !== 'aus' ? co('Farbe der Kraft', 'cFx', 'cloth') : null, ch('In der Luft', 'part', PARTS), ch('Comic-Zeichen', 'mark', MARKS)],
  physik: () => [row(act('Windstoß', () => stage.fig.phys.blow(1), 'wind'), act('Springen', () => { const e = p.endlos; p.endlos = false; go('springen'); p.endlos = e; }), act('Pirouette', () => { const e = p.endlos; p.endlos = false; go('drehen'); p.endlos = e; })), ...sls('physik'), hint('Es schwingen mit: Haare, Weichteile, Säume, Rock, Schöße, Umhang, Schal, Stirnband, Ohren, Schweif, Flügel und Heiligenschein.')],
};
// ALL_-Mimik in Einzelteile zerlegen, damit sich jeder Teil mischen laesst
const PARTSX = { Joy: { BRW_Joy: 1, EYE_Joy: 1, MTH_Joy: 1 }, Angry: { BRW_Angry: 1, EYE_Angry: 1, MTH_Angry: 1 }, Sorrow: { BRW_Sorrow: 1, MTH_Sorrow: 1 }, Surprised: { BRW_Surprised: 1, EYE_Surprised: 1, MTH_O: .4 }, Fun: { BRW_Joy: 1, MTH_Fun: 1 } };
function split(x) { const o = {}; for (const k in x) if (k.startsWith('ALL_')) for (const [a, b] of Object.entries(PARTSX[k.slice(4)] || {})) o[a] = Math.max(o[a] || 0, b * x[k]); else o[k] = x[k]; return o; }

const MODES = [
  ['koerper', 'Körper', 'body', [['statur', 'Statur', 'full'], ['torso', 'Oberkörper', 'torso'], ['arme', 'Arme', 'arms'], ['beine', 'Beine', 'legs'], ['muskeln', 'Muskeln', 'torso'], ['haut', 'Haut', 'full']]],
  ['gesicht', 'Gesicht', 'face', [['form', 'Form', 'face'], ['augen', 'Augen', 'eyes'], ['nase', 'Nase & Mund', 'face'], ['brauen', 'Brauen', 'eyes'], ['mimik', 'Mimik', 'face'], ['schminke', 'Zeichen', 'face']]],
  ['style', 'Style', 'style', [['haare', 'Haare', 'head'], ['oben', 'Oberteil', 'torso'], ['unten', 'Hose', 'legs'], ['stoff', 'Rock & Umhang', 'full'], ['extras', 'Extras', 'full']]],
  ['pose', 'Pose', 'pose', [['posen', 'Posen', 'full'], ['griffe', 'Griffe', 'full'], ['eigene', 'Meine', 'full']]],
  ['studio', 'Studio', 'studio', [['moves', 'Bewegungen', 'full'], ['zeit', 'Zeitleiste', 'full']]],
  ['buehne', 'Bühne', 'stage', [['szene', 'Szene', 'full'], ['licht', 'Licht', 'full'], ['effekte', 'Effekte', 'full'], ['physik', 'Physik', 'full']]],
], GAL = ['', 'Figuren', '', [['vorlagen', 'Vorlagen', 'full'], ['meine', 'Meine Figuren', 'full']]], ALL = [GAL, ...MODES], modeOf = (t) => ALL.find((m) => m[3].some((q) => q[0] === t)), last = {};

function build(dir) { // Seite aufbauen; dir: Laufrichtung beim Wechsel
  const b = $('page'), y = b.scrollTop, fresh = dir !== undefined; reel.clear(); jobs.length = 0; const items = (PAGES[tid]() || []).flat(9).filter(Boolean); b.replaceChildren(...items); syncs = items.filter((i) => i.sync); b.scrollTop = fresh ? 0 : y;
  if (fresh && !calm && b.animate) items.slice(0, 14).forEach((e, i) => e.animate([{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, delay: i * 22, easing: 'cubic-bezier(.16,.9,.25,1)', fill: 'backwards' }));
}
function mark() { const t = $('t-' + tid), i = $('tabs').querySelector('i'); if (t && i) i.style.transform = `translateX(${t.offsetLeft + 10}px) scaleX(${(t.offsetWidth - 20) / 100})`; const n = $('n-' + mid), nav = $('nav'), bl = $('blob'); nav.classList.toggle('none', !n); if (n) { nav.style.setProperty('--bw', n.offsetWidth - 4 + 'px'); nav.style.setProperty('--bx', n.offsetLeft + 2 + 'px'); bl.style.transform = `translateX(${n.offsetLeft + 2}px)`; } }
function tab(id, cam = true) {
  const m = modeOf(id), old = modeOf(tid), order = ALL.flatMap((q) => q[3].map((t) => t[0])), dir = Math.sign(order.indexOf(id) - order.indexOf(tid)); tid = id; last[m[0]] = id; if (m[0] !== mid || !$('tabs').children.length) { mid = m[0]; $('tabs').replaceChildren(...m[3].map(([k, t]) => el('button', { type: 'button', role: 'tab', id: 't-' + k, 'aria-controls': 'page', onclick: () => tab(k), text: t })), el('i')); for (const b of $('nav').querySelectorAll('button')) b.setAttribute('aria-pressed', b.id === 'n-' + mid); $('who').setAttribute('aria-expanded', mid === ''); void old; }
  for (const [k] of m[3]) { const on = k === id, t = $('t-' + k); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('tabs').scrollTo({ left: t.offsetLeft - ($('tabs').clientWidth - t.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); } $('page').setAttribute('aria-labelledby', 't-' + id); sel = null; $('part').hidden = true;
  if (id === 'zeit' && p.clip && p.move !== 'clip') studio.attach(false, true); halt(); if (id === 'griffe' && stage.fig.mv) { edNow().begin(); commit(); } build(dir); mark(); if (sheet.level === 0) snap(1); if (cam) stage.focus(m[3].find((q) => q[0] === id)[2]); setTool(tool);
}
function setTool(t) { tool = t; $('hand').setAttribute('aria-pressed', t === 'hand'); $('form').setAttribute('aria-pressed', t === 'form'); }

// ---------- Bedienfeld: drei Hoehen, frei ziehbar
const sheet = { level: 1, h: 0 }, side = () => getComputedStyle($('app')).getPropertyValue('--side').trim() === '1';
const heights = () => { const H = $('app').clientHeight, nav = $('nav').offsetHeight + 21; return [nav, Math.min(384, Math.max(nav + 150, Math.round(H * .455))), Math.min(H - 190, Math.round(H * .70))]; };
function setH(h, soft) { const pn = $('panel'); sheet.h = h; pn.classList.toggle('ease', !!soft && !calm); $('app').style.setProperty('--h', h + 'px'); pn.classList.toggle('low', h < heights()[0] + 30); measure(h); }
function snap(l) { sheet.level = l; setH(heights()[l], true); }
function grip() {
  const g = $('grip'); let s = null; g.addEventListener('pointerdown', (e) => { s = { y: e.clientY, h: sheet.h, t: performance.now(), ly: e.clientY, v: 0, m: false }; g.setPointerCapture(e.pointerId); g.classList.add('on'); }); g.addEventListener('pointermove', (e) => { if (!s) return; const n = performance.now(); if (Math.abs(e.clientY - s.y) > 4) s.m = true; s.v = s.v * .5 + (s.ly - e.clientY) / Math.max(1, n - s.t) * .5; s.ly = e.clientY; s.t = n; const L = heights(); if (s.m) setH(Math.min(L[2] + 20, Math.max(L[0], s.h + s.y - e.clientY))); });
  const up = () => { if (!s) return; g.classList.remove('on'); const q = s; s = null; const L = heights(); if (!q.m) { snap(sheet.level === 1 ? 2 : 1); return; } const to = sheet.h + q.v * 160; let b = 0; L.forEach((h, i) => { if (Math.abs(h - to) < Math.abs(L[b] - to)) b = i; }); buzz(6); snap(b); }; g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  g.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { snap(Math.min(2, Math.max(0, sheet.level + d))); e.preventDefault(); } });
}

// ---------- Auftritt, Vorlage, Zufall
function banner(a, b) { if (calm) return; const c = $('cut'); c.querySelector('b').textContent = a; c.querySelector('span').textContent = b; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); clearTimeout(banner.t); banner.t = setTimeout(() => c.classList.remove('go'), 1300); }
const setup = () => ({ scene: p.scene, style: p.style, light: p.light, lightH: p.lightH, part: p.part, ruler: p.ruler, tempo: p.tempo, wucht: p.wucht, endlos: p.endlos });
function pick(q) { buzz(12); banner(q.name, q.note); if (!calm) stage.vth = 13; load({ ...base(), ...setup(), name: q.name, ...q.p }).then(() => { stage.fig.phys.blow(.7); setTimeout(() => stage.turnTo(.3), calm ? 0 : 420); }); }
const rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)], bell = (s) => Math.round((Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * s), odds = (n) => Math.random() < n;
const SYL = [['A', 'Ka', 'Mi', 'Ha', 'Yu', 'Sa', 'Re', 'To', 'Ni', 'Shi', 'Ma', 'Ao', 'Hi', 'Ki', 'Ro', 'Na'], ['ki', 'ra', 'to', 'na', 'ri', 'mi', 'ko', 'zu', 'ro', 'ya', 'sha', 'no', 'ka', 'mu']];
function dice() {
  const q = { ...base(), ...setup() }, b = any(['f', 'm']), strong = Math.random() ** 1.6; q.base = b; for (const g of GROUPS) if (!['physik', 'haut'].includes(g.id)) for (const i of g.items) if (i.min < 0) q[i.id] = Math.round(i.def * .6 + bell(g.id === 'gesicht' || g.id === 'augen' ? 50 : 40)); for (const k of ['legX', 'posture', 'shoulderH', 'lid', 'eyeZ', 'chinZ', 'faceL', 'noseT', 'hairF']) q[k] = Math.round(q[k] * .45);
  q.height = Math.round(rnd(158, 205)); q.mass = Math.round(strong * 95); q.defi = Math.round(strong * 90); q.vein = strong > .7 ? Math.round(rnd(0, 70)) : 0; q.head = Math.round(rnd(-65, -15)); q.chibi = odds(.08) ? 100 : 0; q.ear = odds(.12) ? 100 : 0; q.belly = Math.round(Math.max(-30, q.fat * .5)); q.bust = bell(50); q.blush = Math.round(rnd(5, 55)); q.lines = Math.round(rnd(25, 70)); q.wind = Math.round(rnd(12, 45));
  q.face = Math.floor(Math.random() * FACES[b].length); q.hair = any(Object.keys(HAIRS)); q.hairTip = odds(.6) ? Math.round(rnd(30, 80)) : 0; q.streak = odds(.25) ? Math.round(rnd(15, 45)) : 0; q.expr = any(Object.keys(EXPRESSIONS)); q.pose = any(['stand', 'kontra', 'held', 'kampf', 'flex', 'sieg', 'arme', 'peace', 'denker', 'zauber']); q.top = any(Object.keys(TOPS).filter((k) => !TOPS[k].base || TOPS[k].base === b)); q.bottom = any(Object.keys(BOTTOMS)); q.over = any(['ohne', 'ohne', 'umhang', 'schal']); q.waistw = any(['ohne', 'ohne', 'rock', 'mantel']); if (b === 'm' && q.waistw === 'rock') q.waistw = 'ohne'; q.irisType = Math.floor(Math.random() * 5); q.patT = odds(.3) ? 1 + Math.floor(Math.random() * 7) : 0; q.patB = odds(.15) ? 1 + Math.floor(Math.random() * 7) : 0; q.fmark = odds(.3) ? 1 + Math.floor(Math.random() * 8) : 0; q.hetero = odds(.1) ? 1 : 0;
  if (odds(.4)) q.gh = any(Object.keys(HEADS)); if (/zoepfe|wolf/.test(q.hair) && /katze|fuchs|hase/.test(q.gh)) q.gh = 'ohne'; if (odds(.2)) q.gf = any(Object.keys(FACEW)); if (q.over === 'ohne' && odds(.12)) q.gb = any(Object.keys(BACKS)); if (/katze|fuchs/.test(q.gh)) q.gt = q.gh; else if (q.gh === 'teufel' && odds(.7)) q.gt = 'teufel'; if (odds(.15)) { q.gw = any(Object.keys(ARMS)); q.gwp = q.over === 'umhang' ? 0 : +odds(.5); }
  q.cSkin = any(INK.skin.slice(0, 9)); q.cHair = any(INK.hair); q.cTip = any(INK.hair); q.cStreak = any(INK.hair); q.cEye = any(INK.eye.slice(0, 10)); q.cEye2 = any(INK.eye); q.cEyeB = any(INK.eye.slice(0, 9)); const A = any(INK.cloth), B = any(INK.cloth.filter((c) => c !== A)), C = any(INK.cloth.slice(0, 5)); Object.assign(q, { cTop: C, cTop2: A, cBottom: B, cBottom2: A, cOver: A, cOver2: C, cWaist: B, cWaist2: A, cShoe: any([A, C]), cAcc: A, cPatT: A, cPatB: A, cMark: A, cGh: /katze|fuchs|hase/.test(q.gh) ? q.cHair : A, cGh2: '#f29bb5', cGt: q.gt === 'teufel' ? A : q.cHair, cGt2: '#f7f7f5', cGf: '#23262e', cGf2: A, cGb: q.gb === 'daemon' ? '#23262e' : '#f7f7f5', cGb2: q.gb === 'daemon' ? A : '#dfe7f5', cGw: A, cGw2: '#ffd23f' });
  q.name = any(SYL[0]) + any(SYL[1]); buzz([8, 40, 8, 40, 14]); if (calm) { load(q); return; } let n = 0; clearInterval(dice.t); dice.t = setInterval(() => { $('name').textContent = any(SYL[0]) + any(SYL[1]); if (++n > 9) clearInterval(dice.t), title(); }, 55); stage.turn = null; stage.vth = 17; load(q).then(() => { stage.fig.phys.blow(.8); setTimeout(() => { stage.turnTo(.3); banner(q.name, 'Zufallsfigur'); }, 520); });
}

// ---------- Hinweislinie zur aktiven Koerperstelle
const v = new THREE.Vector3();
function note(dt) {
  selT -= dt; const f = stage.fig, box = $('note'), show = sel?.spot && selT > 0 && f.ready; box.classList.toggle('show', !!show); const pk = f.m.skin.uniforms.uPick.value, sp = sculpt.spot(), on = show || sp; pk.w += ((on ? 1 : 0) - pk.w) * Math.min(1, dt * 9); if (sp) { pk.x = sp.x; pk.y = sp.y; pk.z = sp.z; } if (!show) return; const [b, x, y, z] = sel.spot; f.boneWorld(b, x, y, z, v); if (!sp) { pk.x = v.x; pk.y = v.y; pk.z = v.z; }
  const s = stage.project(v), W = stage.w, right = s.x > W / 2, lab = $('noteT'), top = Math.max(108, Math.min(stage.h - stage.inset.bottom - 84, s.y - 30)), m = MEAS[sel.id], val = p[sel.id]; lab.firstChild.textContent = sel.label; lab.lastChild.textContent = m && m !== 'height' ? MEASN[m] + ' ' + Math.round(f.measure[m]) + ' cm' : sel.unit ? Math.round(val) + sel.unit : (val > 0 && sel.min < 0 ? '+' : '') + String(Math.round(val)).replace('-', '−');
  const w = lab.offsetWidth; lab.style.transform = `translate(${right ? W - w - 34 : 34}px,${top}px)`; const ex = right ? W - 34 - w : 34 + w; $('noteL').setAttribute('d', `M${s.x.toFixed(1)} ${s.y.toFixed(1)}L${((s.x + ex) / 2).toFixed(1)} ${(top + 20).toFixed(1)}H${ex.toFixed(1)}`); $('noteD').setAttribute('cx', s.x); $('noteD').setAttribute('cy', s.y);
}

// ---------- Gesten auf der Buehne
const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
function hit(x, y) { // Strahl gegen die Koerperkapseln
  const f = stage.fig, c = stage.cam, nx = (x / stage.w) * 2 - 1, ny = -(y / stage.h) * 2 + 1; ray.o.copy(c.position); ray.d.set(nx, ny, .5).unproject(c).sub(ray.o).normalize(); let best = null; const hd = f.spheres?.[0], list = f.phys.capW.map((w, i) => ({ w, part: i < 2 ? 'beine' : i < 6 || !f.phys.caps[i].limb ? 'torso' : /Leg/.test(f.phys.caps[i].limb) ? 'beine' : 'arme' })); if (hd) list.push({ w: [hd.c.x, hd.c.y, hd.c.z, hd.c.x, hd.c.y - hd.r * .4, hd.c.z, hd.r * 1.15, hd.r * 1.05], part: 'form' });
  for (const [s, a, b] of [[1, 'leftHand', 'leftFoot'], [-1, 'rightHand', 'rightFoot']]) { const h = f.boneWorld(a, 0, 0, 0), e = f.boneWorld(a, .1 * s, 0, 0), g = f.boneWorld(b, 0, -.02, 0), t = f.boneWorld(b, 0, -.05, .12); list.push({ w: [h.x, h.y, h.z, e.x, e.y, e.z, .04, .035], part: 'arme' }, { w: [g.x, g.y, g.z, t.x, t.y, t.z, .055, .045], part: 'beine' }); }
  for (const { w, part } of list) for (let i = 0; i <= 8; i++) { const t = i / 8; v.set(w[0] + (w[3] - w[0]) * t, w[1] + (w[4] - w[1]) * t, w[2] + (w[5] - w[2]) * t); const k = v.clone().sub(ray.o).dot(ray.d), at = ray.o.clone().addScaledVector(ray.d, k), r = (w[6] + (w[7] - w[6]) * t) * 1.25; if (at.distanceTo(v) < r && (!best || k - r < best.k)) best = { k: k - r, at: at.addScaledVector(ray.d, -r * .5), part }; } return best;
}
const plane = (x, y, k) => { const c = stage.cam; v.set((x / stage.w) * 2 - 1, -(y / stage.h) * 2 + 1, .5).unproject(c).sub(c.position).normalize(); return v.multiplyScalar(k).add(c.position).clone(); };
function gestures() {
  const s = $('stage'), ps = new Map(); let g = null, chipT = 0; const at = (e) => { const r = s.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, drop = () => { if (g?.grip) poser.end(); if (g?.form) sculpt.end(); };
  s.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button) return; const q = at(e); ps.set(e.pointerId, q); try { s.setPointerCapture(e.pointerId); } catch { /* Testumgebung */ } stage.turn = null; stage.vth = 0; $('part').hidden = true;
    if (ps.size === 1) { const k = poser.pick(q.x, q.y); g = { x: q.x, y: q.y, moved: false, lx: q.x, ly: q.y, lt: performance.now(), vx: 0 }; if (k) { if (studio.run) studio.toggle(); g.grip = k; poser.start(k, q.x, q.y); buzz(6); return; } const h = tool ? hit(q.x, q.y) : null; g.h = h; if (tool === 'form' && h && sculpt.start(q.x, q.y, h.at)) { g.form = true; buzz(6); } }
    else if (ps.size === 2) { drop(); const [a, b] = [...ps.values()]; g = { two: true, d: Math.hypot(a.x - b.x, a.y - b.y), z: stage.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, px: stage.px, py: stage.py }; }
  });
  s.addEventListener('pointermove', (e) => {
    if (!ps.has(e.pointerId) || !g) return; const q = at(e); ps.set(e.pointerId, q); if (g.two) { if (ps.size < 2) return; const [a, b] = [...ps.values()], d = Math.hypot(a.x - b.x, a.y - b.y), k = stage.span / stage.h; stage.zoom = Math.min(9, Math.max(.7, g.z * d / g.d)); stage.px = g.px - ((a.x + b.x) / 2 - g.cx) * k; stage.py = g.py + ((a.y + b.y) / 2 - g.cy) * k; return; }
    if (g.form) { sculpt.move(q.x, q.y); return; } const dx = q.x - g.lx, dy = q.y - g.ly, t = performance.now(); if (!g.moved && Math.hypot(q.x - g.x, q.y - g.y) < (g.grip ? 4 : 7)) return; g.moved = true; if (g.grip) { poser.move(q.x, q.y); g.lx = q.x; g.ly = q.y; return; }
    if (tool === 'hand') { const k = stage.span / stage.h, D = stage.cam.position.distanceTo(new THREE.Vector3(0, stage.ty, 0)); stage.fig.phys.pull(plane(q.x, q.y, g.h ? g.h.k : D - .1), dx * k, -dy * k); } else { stage.th -= dx * .0105; stage.ph = Math.min(1.1, Math.max(-.22, stage.ph + dy * .0055)); const dt = Math.max(1, t - g.lt) / 1000; g.vx = g.vx * .6 - (dx * .0105) / dt * .4; } g.lx = q.x; g.ly = q.y; g.lt = t;
  });
  const up = (e) => {
    if (!ps.delete(e.pointerId) || !g) return; if (g.two) { if (!ps.size) g = null; return; } const q = g; g = null; if (q.grip) { poser.drag && q.moved ? poser.end() : (poser.end(), build()); return; } if (q.form) { sculpt.end(); syncAll(); return; } if (q.moved) { if (tool !== 'hand' && performance.now() - q.lt < 60 && !calm) stage.vth = Math.max(-9, Math.min(9, q.vx)); return; } if (e.type === 'pointercancel') return;
    const h = hit(q.x, q.y), chip = $('part'); if (!h) return; const d = ray.d.clone(); d.x += (q.x / stage.w - .5) * -.9; stage.fig.phys.poke(h.at, d.normalize(), 1); if (mid === 'pose' || mid === 'studio' || tid === h.part) return; chip.hidden = false; chip.textContent = PART[h.part] + ' formen'; chip.onclick = () => { chip.hidden = true; tab(h.part); }; chip.style.transform = `translate(${Math.max(12, Math.min(stage.w - 162, q.x - 75))}px,${Math.max(112, q.y - 74)}px)`; clearTimeout(chipT); chipT = setTimeout(() => (chip.hidden = true), 2600);
  };
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('wheel', (e) => { e.preventDefault(); stage.zoom = Math.min(9, Math.max(.7, stage.zoom * Math.exp(-e.deltaY * .0015))); }, { passive: false });
  s.addEventListener('keydown', (e) => { const k = { ArrowLeft: -.25, ArrowRight: .25 }[e.key]; if (k) { stage.turn = null; stage.th += k; e.preventDefault(); } });
}

// ---------- Aufnahme: Foto, Modellblatt, GIF, Video
const dl = window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null), shot = { kind: 'foto', size: 0, lines: false, clear: false, spin: true, sec: 4, b: null, url: '', busy: 0 }, SIZES = [['Hoch', 1080, 1440], ['Story', 1080, 1920], ['Quadrat', 1200, 1200]];
const file = (x) => (p.name || 'karada').toLowerCase().replace(/[^a-z0-9äöüß-]+/g, '-') + '.' + x;
function openPhoto(kind) { if (kind) shot.kind = kind; else if (shot.kind !== 'blatt') shot.kind = 'foto'; if (!$('photoD').open) $('photoD').showModal(); if (!calm) { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); } photoUI(); }
function photoUI() {
  const kinds = [['foto', 'Foto'], ['blatt', 'Modellblatt'], ['gif', 'GIF'], ...(videoType() ? [['video', 'Video']] : [])], film = shot.kind === 'gif' || shot.kind === 'video', mv = stage.fig.mv; $('ph-kind').replaceChildren(chips('', kinds, () => shot.kind, (k) => { shot.kind = k; photoUI(); }, 'seg'));
  $('ph-opts').replaceChildren(...[shot.kind !== 'blatt' ? chips('', SIZES.map((q, i) => [i, q[0]]), () => shot.size, (i) => { shot.size = i; photoUI(); }, 'seg') : null, shot.kind === 'foto' ? toggles('', [['lines', 'Maßlinien'], ['clear', 'Ohne Hintergrund']], (k) => shot[k], (k, x) => { shot[k] = x; if (x) shot[k === 'lines' ? 'clear' : 'lines'] = false; photoUI(); }) : null, film ? toggles('', [['spin', 'Figur dreht sich einmal']], () => shot.spin, (_, x) => { shot.spin = x; }) : null, film && !mv ? slider({ id: 'sec', label: 'Länge', min: 2, max: shot.kind === 'gif' ? 5 : 12, step: .5, unit: ' s' }, () => Math.min(shot.sec, shot.kind === 'gif' ? 5 : 12), (x) => (shot.sec = x)) : null].filter(Boolean));
  $('ph-go').hidden = !film; $('ph-go').textContent = shot.kind === 'gif' ? 'GIF rechnen' : 'Video aufnehmen'; $('ph-save').hidden = true; $('ph-msg').textContent = film ? (mv ? 'Nimmt die laufende Bewegung als nahtlose Schleife auf.' : 'Starte vorher im Studio eine Bewegung, wenn sich die Figur bewegen soll.') : ''; show(null); if (!film) setTimeout(still, 30); else preview();
}
function show(b, type) { const i = $('ph-img'), w = $('ph-vid'); if (shot.url) URL.revokeObjectURL(shot.url); shot.b = b; shot.url = b ? URL.createObjectURL(b) : ''; i.hidden = !b || type === 'video'; w.hidden = !b || type !== 'video'; if (!b) { w.pause(); w.removeAttribute('src'); return; } if (type === 'video') { w.src = shot.url; w.play().catch(() => {}); } else { i.src = shot.url; i.classList.toggle('check', shot.kind === 'foto' && shot.clear); if (!calm) { i.classList.remove('new'); void i.offsetWidth; i.classList.add('new'); } } dl.then((d) => { $('ph-save').hidden = !d; if (!d) $('ph-msg').textContent = 'Halte das Bild gedrückt, um es zu sichern.'; }); }
const blob = (c, t = 'image/png') => new Promise((r) => c.toBlob(r, t));
async function preview() { const [, w, h] = SIZES[shot.size], n = ++shots, b = await blob(stage.photo(w / 2, h / 2, { lines: false }), 'image/jpeg'); if (n !== shots) return; show(b); shot.b = null; $('ph-save').hidden = true; dl.then(() => ($('ph-save').hidden = true)); }
async function still() { const n = ++shots, [, w, h] = SIZES[shot.size]; let c; if (shot.kind === 'blatt') { c = modelSheet(stage, p, p.name || 'Eigene Figur', [['neutral', 'Neutral'], ['froh', 'Froh'], ['wut', 'Wütend']]); run(); } else c = stage.photo(w, h, { lines: shot.lines, clear: shot.clear }); const b = await blob(c); if (n === shots) show(b); }
async function film() {
  if (shot.busy) { shot.busy = 2; return; } shot.busy = 1; const gif = shot.kind === 'gif', [, W, H] = SIZES[shot.size], k = gif ? 360 / W : 720 / W, w = Math.round(W * k / 2) * 2, h = Math.round(H * k / 2) * 2, bar = $('ph-bar'), one = loopTime(stage, span); let dur = one ? one * Math.max(1, Math.ceil((gif ? 1.6 : 4) / one)) : Math.min(shot.sec, gif ? 5 : 12); if (gif && one) dur = Math.min(dur, 6); bar.hidden = false; $('ph-go').textContent = 'Abbrechen'; $('ph-img').hidden = true;
  const tell = (q) => { bar.style.setProperty('--p', q); bar.lastElementChild.textContent = Math.round(q * 100) + ' %'; }; tell(0); await new Promise((r) => setTimeout(r, 40)); let b = null; try { b = await shoot(stage, { w, h, dur, spin: shot.spin, lines: false, video: !gif }, tell, () => shot.busy === 2 || !$('photoD').open); } catch (e) { console.error(e); $('ph-msg').textContent = 'Das hat nicht geklappt. Versuch es mit einem GIF oder einer kürzeren Bewegung.'; }
  shot.busy = 0; bar.hidden = true; $('ph-go').textContent = gif ? 'Noch einmal rechnen' : 'Noch einmal aufnehmen'; if (b) { show(b, gif ? 'gif' : 'video'); $('ph-msg').textContent = (b.size / 1e6).toFixed(1).replace('.', ',') + ' MB'; buzz(20); } else if ($('photoD').open) preview();
}
async function savePhoto() { const d = await dl, m = $('ph-msg'); if (!d || !shot.b) { m.textContent = 'Halte das Bild gedrückt, um es zu sichern.'; return; } const x = shot.kind === 'gif' ? 'gif' : shot.kind === 'video' ? (shot.b.type.includes('mp4') ? 'mp4' : 'webm') : 'png'; try { await d.save({ filename: file(x), data: shot.b }); m.textContent = 'Gesichert.'; } catch (e) { m.textContent = e?.code === 'declined' ? 'Nicht gesichert. Du kannst es noch einmal versuchen.' : e?.code === 'rate_limited' ? 'Kurz warten, dann noch einmal versuchen.' : 'Hier klappt das Sichern nicht. Halte stattdessen das Bild gedrückt.'; } }

// ---------- Speichern und Code
const pack = () => { const b = base(), o = {}; for (const k in b) if (JSON.stringify(p[k]) !== JSON.stringify(b[k])) o[k] = p[k]; return 'K1' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack = (s) => { s = s.trim(); if (!s.startsWith('K1')) throw 0; return JSON.parse(decodeURIComponent(escape(atob(s.slice(2).replace(/-/g, '+').replace(/_/g, '/'))))); };
function openMenu() { $('code').value = pack(); $('codeMsg').textContent = ''; $('slotName').value = p.name; $('menuD').showModal(); }
async function keep() { const n = $('slotName').value.trim() || p.name || 'Figur ' + (Save.list('figur').length + 1), c = stage.photo(288, 360, { lines: false }), t = document.createElement('canvas'); t.width = 144; t.height = 180; t.getContext('2d').drawImage(c, 0, 0, 144, 180); p.name = n; title(); commit(); await Save.add('figur', { name: n, p: copy(p), img: t.toDataURL('image/jpeg', .8) }); $('menuD').close(); buzz(14); tab('meine'); say('„' + n + '“ ist gespeichert'); }

// ---------- Masse und Takt
function measure(h) { const s = $('stage'), sd = side(); if (!sheet.h && !sd) { sheet.h = heights()[1]; $('app').style.setProperty('--h', sheet.h + 'px'); } stage.resize(s.clientWidth, s.clientHeight, Q.dpr); stage.goal = { top: 74, bottom: sd ? 0 : (h || sheet.h) + 34 }; }
const Q = { dpr: Math.min(2, window.devicePixelRatio || 1), t: 0, n: 0, hold: 60 };
function quality(ms) { if (Q.hold-- > 0) return; Q.t += ms; if (++Q.n < 45) return; const m = Q.t / Q.n; Q.t = Q.n = 0; if (m > 25 && Q.dpr > .9) { Q.dpr = Math.max(.9, Q.dpr * .82); Q.hold = 40; stage.resize(stage.w, stage.h, Q.dpr); } else if (m > 30) stage.skip = true; }
let lt = 0;
function frame(t) {
  requestAnimationFrame(frame); if (!ready || Q.pause || document.querySelector('dialog[open]')) { lt = t; return; } const raw = t - lt, dt = Math.min(.05, raw / 1000 || .016); lt = t; if (raw < 200) quality(raw); if (dirty === 2) { stage.fig.apply(p, false); info(); } else if (dirty === 1) stage.fig.colors(p); dirty = 0; const k = 1 - Math.exp(-dt * 10), g = stage.goal; for (const q of ['top', 'bottom']) stage.inset[q] += (g[q] - stage.inset[q]) * k;
  const had = !!stage.fig.mv; stage.render(dt); if (stage.thud) { stage.thud *= Math.exp(-dt * 9); if (stage.thud < .02) stage.thud = 0; $('gl').style.transform = stage.thud && !calm ? `translateY(${(Math.sin(t * .09) * stage.thud * 6).toFixed(1)}px)` : ''; } if (had && !stage.fig.mv) { halt(); syncAll(); } const edit = tid === 'griffe' || (tid === 'zeit' && p.clip && !studio.run); if (poser.on !== edit) poser.show(edit); poser.draw(); studio.tick(); studio.ghosts(poser.svg); note(dt);
}

async function start(state) {
  for (let i = 0; i < 8; i++) { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); for (const [k, q] of [['x1', 0], ['x2', 200], ['y1', 12 + i * 44], ['y2', 12 + i * 44]]) l.setAttribute(k, q); $('lines').append(l); setTimeout(() => l.classList.add('in'), 60 + i * 70); }
  const F = (n) => $('load').style.setProperty('--p', Math.min(1, n)); F(.05); progress.cb = (n) => F(.08 + n / 1050000); try { stage = new Stage($('gl'), $('sheet')); } catch { $('loadT').textContent = 'Dein Browser kann hier kein 3D (WebGL) anzeigen. Versuch es in einem anderen Browser.'; return; }
  const saved = state?.p || store.get('letzte', null), first = !saved; p = clean(saved || { ...PRESETS[0].p, name: PRESETS[0].name }); stage.fig.p = p; stage.idle = !calm; reel.still = calm;
  studio = new Studio({ stage, p: () => p, save: (end) => end && commit(), changed: () => { halt(); stage.fig.p = p; }, tell: say, rebuild: () => tid === 'zeit' && build(), expr: EXPRESSIONS });
  poser = new Poser(stage, $('grab'), { begin: () => edNow().begin(), change: (o) => edNow().change(o), end: () => { edNow().end(); if (tid === 'griffe' || tid === 'zeit') build(); }, select: () => {} });
  sculpt = new Sculpt(stage, { p: () => p, put: (k, x, end) => change(k, x, end), show: (x, y, a, b, n) => { const c = $('cross'); c.style.transform = `translate(${x}px,${y}px)`; c.classList.add('show'); c.classList.toggle('r', x > stage.w * .55); c.querySelector('.h').textContent = a; c.querySelector('.v').textContent = b; c.title = n; }, hide: () => $('cross').classList.remove('show') });
  look(); title(); $('nav').append(...MODES.map(([k, t, ic, tabs]) => el('button', { type: 'button', id: 'n-' + k, 'aria-pressed': 'false', onclick: () => { buzz(5); if (mid === k) snap(sheet.level === 0 ? 1 : sheet.level === 1 ? 0 : 1); else tab(last[k] || tabs[0][0]); } }, icon(ic), el('span', { text: t }))));
  for (const [id, ic] of [['undo', 'undo'], ['redo', 'redo'], ['photo', 'photo'], ['menu', 'menu'], ['form', 'shape'], ['hand', 'hand'], ['gust', 'wind']]) $(id).append(icon(ic)); for (const b of document.querySelectorAll('.shut')) b.append(icon('close'));
  $('tabs').addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; const T = modeOf(tid)[3], i = T.findIndex((q) => q[0] === tid), n = T[(i + k + T.length) % T.length][0]; tab(n); $('t-' + n).focus(); e.preventDefault(); });
  try { await loadManifest(); await stage.fig.setBase(p.base); await stage.fig.setHair(p.hair); } catch (e) { console.error(e); $('loadT').textContent = 'Das Modell konnte nicht geladen werden. Prüf deine Verbindung und lade die Seite neu.'; return; }
  F(1); await document.fonts?.ready; measure(); setH(heights()[1]); Object.assign(stage.inset, stage.goal); stage.fig.apply(p, true); stage.th = .3; const at = state?.g && PAGES[state.g] ? state.g : first ? 'vorlagen' : store.get('seite', 'statur'); tab(PAGES[at] ? at : 'statur', false); stage.focus(modeOf(tid)[3].find((q) => q[0] === tid)[2], true); run(); hist = []; hi = -1; commit(); info(); gestures(); grip();
  new ResizeObserver(() => { if (!side()) setH(heights()[sheet.level]); else measure(); mark(); }).observe($('app')); Save.onChange(() => (tid === 'meine' || tid === 'eigene') && build()); Save.connect();
  const on = (id, f) => $(id).addEventListener('click', f); on('undo', () => step(-1)); on('redo', () => step(1)); on('who', () => (mid === '' ? tab(last.zurueck || 'statur') : ((last.zurueck = tid), tab('vorlagen'))));
  for (const [id, th] of [['vorn', 0], ['seite', Math.PI / 2], ['hinten', Math.PI]]) on(id, () => stage.turnTo(th)); on('gust', () => { buzz(8); stage.fig.phys.blow(1); }); on('hand', () => { setTool(tool === 'hand' ? '' : 'hand'); say(tool ? 'Zieh an Haaren und Stoff' : 'Wischen dreht die Figur'); }); on('form', () => { setTool(tool === 'form' ? '' : 'form'); say(tool ? 'Zieh am Körper: quer macht breiter, längs macht länger' : 'Wischen dreht die Figur'); });
  on('halt', () => { if (p.move === 'clip' && p.clip) studio.toggle(); else { const q = stage.fig.mv; if (q) q.run = !q.run; } halt(); }); on('photo', () => openPhoto()); on('ph-go', film); on('ph-save', savePhoto); on('menu', openMenu); on('keep', keep); $('photoD').addEventListener('close', () => { show(null); shots++; });
  on('copy', async () => { try { await navigator.clipboard.writeText($('code').value); $('codeMsg').textContent = 'Code kopiert.'; } catch { $('code').select(); $('codeMsg').textContent = 'Markiert. Jetzt kopieren.'; } }); on('paste', () => { try { const q = unpack($('codeIn').value); $('codeIn').value = ''; $('menuD').close(); load(q).then(() => banner(p.name || 'Neue Figur', 'Aus einem Code')); } catch { $('codeMsg').textContent = 'Dieser Code passt nicht. Er beginnt mit K1.'; } });
  for (const b of document.querySelectorAll('dialog .shut')) b.addEventListener('click', () => b.closest('dialog').close()); for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => e.target === d && d.close()); addEventListener('pagehide', () => { store.set('letzte', p); store.set('seite', tid); });
  window.claude?.hot?.snapshot?.(() => ({ p, g: tid })); ready = true; window.karada = { stage, studio, poser, sculpt, Save, get p() { return p; }, get tid() { return tid; }, tab, put, load, go, snap, dice, pick, openPhoto, film, shot, Q, setTool, hist: () => [hi, hist.length], pack, unpack }; setTimeout(() => { $('app').classList.add('go'); mark(); if (first && !calm) { stage.vth = 9; setTimeout(() => { stage.turnTo(.3); stage.fig.phys.blow(.9); banner(p.name, 'Bereit zum Formen'); }, 650); setTimeout(() => say('Wischen dreht, zwei Finger zoomen, Antippen stupst an'), 2300); } }, calm ? 0 : 350); requestAnimationFrame(frame);
}
void ICONS; window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
