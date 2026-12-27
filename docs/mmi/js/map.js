// Karte: MapLibre mit eigenem Stil (OpenFreeMap-Vektordaten, Esri-Luftbild) im Look des MMI.
import { get, set, on, patch } from './store.js';
import { bind, cleanup, raf, h, svg } from './ui.js';
import { geometry } from './nav-engine.js';
import { slice, angDiff, dist, at } from './geo.js';

let libP; const load = () => (libP ||= globalThis.maplibregl ? Promise.resolve(globalThis.maplibregl) : new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre-gl.css'; const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; s.onload = () => ok(window.maplibregl); s.onerror = no; document.head.append(l, s); }));

const F = ['Encode Sans MMI']; const NAME = ['coalesce', ['get', 'name:de'], ['get', 'name']];
const C = {
  dunkel: { bg: '#11172a', wood: '#13232a', grass: '#14202c', res: '#171e35', ind: '#1b2139', water: '#0b2850', wline: '#0f3262', build: '#232b47', rail: '#2c3452', minor: '#2f3858', sec: '#43507a', pri: '#5a6a9b', mot: '#7387c4', cas: '#0c1122', txt: '#e9ecfa', halo: '#0b0f1d', bnd: '#8791b8' },
  hell: { bg: '#e9ebf2', wood: '#c9dcc8', grass: '#d9e6d3', res: '#e1e3ec', ind: '#dcdde8', water: '#a5c6ec', wline: '#a5c6ec', build: '#cfd2e0', rail: '#b9bdce', minor: '#ffffff', sec: '#ffffff', pri: '#ffe9a8', mot: '#f6b65a', cas: '#b8bed2', txt: '#1a2036', halo: '#ffffffdd', bnd: '#6d759a' },
  satellit: { minor: '#c9cfe655', sec: '#7f8bc0', pri: '#7481c4', mot: '#5e6cb4', cas: '#0a0e1cb0', txt: '#ffffff', halo: '#0a0d18d8', bnd: '#ffffffa0' },
};
const w = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
function style(kind, opt) {
  const c = C[kind], sat = kind === 'satellit'; const L = [];
  const cls = (...x) => ['match', ['get', 'class'], x, true, false], line = { 'line-cap': 'round', 'line-join': 'round' }; const O = (id, layer, type, o) => L.push({ id, source: 'omt', 'source-layer': layer, type, ...o });
  L.push({ id: 'bg', type: 'background', paint: { 'background-color': sat ? '#1a2416' : c.bg } });
  L.push({ id: 'base-land', source: 'base', type: 'fill', filter: ['==', ['get', 'k'], 'land'], paint: { 'fill-color': sat ? '#202b1b' : c.bg, 'fill-opacity': .6 } }, { id: 'base-road', source: 'base', type: 'line', maxzoom: 11, filter: ['==', ['get', 'k'], 'road'], layout: line, paint: { 'line-color': c.mot, 'line-opacity': .5, 'line-width': w(5, 1, 11, 4) } });
  if (sat) L.push({ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': .06, 'raster-contrast': .05, 'raster-brightness-max': .93 } });
  else {
    O('wood', 'landcover', 'fill', { filter: cls('wood'), paint: { 'fill-color': c.wood } }); O('grass', 'landcover', 'fill', { filter: cls('grass', 'farmland'), paint: { 'fill-color': c.grass, 'fill-opacity': .7 } });
    O('res', 'landuse', 'fill', { filter: cls('residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': c.res } }); O('ind', 'landuse', 'fill', { filter: cls('industrial', 'commercial', 'retail', 'school', 'hospital'), paint: { 'fill-color': c.ind } });
    O('water', 'water', 'fill', { paint: { 'fill-color': c.water } }); O('wway', 'waterway', 'line', { paint: { 'line-color': c.wline, 'line-width': w(8, .5, 16, 6) } });
    O('rail', 'transportation', 'line', { filter: cls('rail', 'transit'), minzoom: 11, paint: { 'line-color': c.rail, 'line-width': w(11, .7, 17, 3) } });
    O('bflat', 'building', 'fill', { minzoom: 14, paint: { 'fill-color': c.build, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, .8] } });
  }
  O('bnd', 'boundary', 'line', { filter: ['<=', ['get', 'admin_level'], 4], paint: { 'line-color': c.bnd, 'line-width': ['match', ['get', 'admin_level'], 2, 2, .8], 'line-opacity': .6, 'line-dasharray': [3, 2] } });
  const R = [['minor', ['minor', 'service', 'track', 'busway'], c.minor, [12, .4, 14, 2.4, 18, 14], 12], ['sec', ['secondary', 'tertiary'], c.sec, [8, .5, 12, 2, 14, 5, 18, 24], 8], ['pri', ['primary', 'trunk'], c.pri, [6, .8, 10, 2.4, 14, 7.5, 18, 32], 6], ['mot', ['motorway'], c.mot, [5, 1, 9, 2.8, 12, 5, 15, 11, 18, 38], 4]];
  if (!sat || true) for (const [id, cl, col, ww, mz] of R) O(id + '-c', 'transportation', 'line', { filter: cls(...cl), minzoom: mz + 1, layout: line, paint: { 'line-color': c.cas, 'line-width': w(...ww.map((v, i) => (i % 2 ? v * 1.22 + 1 : v))), 'line-opacity': sat ? .5 : 1 } });
  for (const [id, cl, col, ww, mz] of R) O(id, 'transportation', 'line', { filter: cls(...cl), minzoom: mz, layout: line, paint: { 'line-color': col, 'line-width': w(...ww.map((v, i) => (i % 2 && sat ? v * .72 : v))), 'line-opacity': sat ? .85 : 1 } });
  O('traffic', 'transportation', 'line', { filter: ['all', cls('motorway', 'trunk', 'primary'), ['!=', ['get', 'ramp'], 1]], minzoom: 7, layout: { ...line, visibility: get('nav.traffic') && opt.traffic !== false ? 'visible' : 'none' }, paint: { 'line-color': '#3fc43f', 'line-width': w(7, 1, 12, 2.2, 16, 4), 'line-offset': w(10, 1.2, 14, 4, 17, 12), 'line-opacity': .85 } });
  if (!sat && get('nav.buildings') && opt.buildings !== false) O('b3', 'building', 'fill-extrusion', { minzoom: 15, paint: { 'fill-extrusion-color': c.build, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .82 } });
  L.push({ id: 'alt', source: 'alts', type: 'line', layout: line, paint: { 'line-color': '#7f8fc9', 'line-width': w(6, 3, 12, 7, 17, 16), 'line-opacity': .9 } });
  L.push({ id: 'rt-c', source: 'route', type: 'line', filter: ['==', ['get', 'k'], 'r'], layout: line, paint: { 'line-color': '#0a3f9e', 'line-width': w(6, 6, 12, 11, 17, 25) } }, { id: 'rt', source: 'route', type: 'line', filter: ['==', ['get', 'k'], 'r'], layout: line, paint: { 'line-color': '#1f86ff', 'line-width': w(6, 4, 12, 8, 17, 19) } }, { id: 'rt-j', source: 'route', type: 'line', filter: ['==', ['get', 'k'], 'j'], layout: line, paint: { 'line-color': ['match', ['get', 'l'], 2, '#e3122e', '#ff9a1f'], 'line-width': w(6, 4, 12, 8, 17, 19) } });
  O('road-n', 'transportation_name', 'symbol', { minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': F, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 15, 17, 21], 'text-max-angle': 30, 'symbol-spacing': 420 }, paint: { 'text-color': c.txt, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } });
  O('shield', 'transportation_name', 'symbol', { minzoom: 7, filter: ['all', ['has', 'ref'], cls('motorway', 'trunk', 'primary'), ['<=', ['length', ['get', 'ref']], 6]], layout: { 'symbol-placement': ['step', ['zoom'], 'point', 10, 'line'], 'icon-image': ['match', ['slice', ['get', 'ref'], 0, 2], ['A ', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'], 'shA', ['B ', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9'], 'shB', 'shX'], 'icon-text-fit': 'both', 'icon-text-fit-padding': [1, 6, 1, 6], 'text-field': ['match', ['slice', ['get', 'ref'], 0, 2], ['A ', 'B '], ['slice', ['get', 'ref'], 2], ['get', 'ref']], 'text-font': F, 'text-size': 17, 'icon-rotation-alignment': 'viewport', 'text-rotation-alignment': 'viewport', 'symbol-spacing': 520 }, paint: { 'text-color': ['match', ['slice', ['get', 'ref'], 0, 1], 'B', '#14161f', '#ffffff'] } });
  if (get('nav.poi')) O('poi', 'poi', 'symbol', { minzoom: 14, filter: ['match', ['get', 'class'], ['fuel', 'charging_station', 'parking', 'restaurant', 'fast_food', 'cafe', 'lodging', 'hospital', 'grocery', 'car'], ['<=', ['get', 'rank'], 26], false], layout: { 'icon-image': ['concat', 'p-', ['get', 'class']], 'icon-size': .5, 'text-field': ['step', ['zoom'], '', 16, NAME], 'text-font': F, 'text-size': 15, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 8, 'text-optional': true }, paint: { 'text-color': c.txt, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } });
  L.push({ id: 'hz', source: 'hazard', type: 'symbol', layout: { 'icon-image': ['get', 'i'], 'icon-size': .6, 'icon-allow-overlap': true } });
  const pl = (id, cl, mn, mx, sz, up) => O(id, 'place', 'symbol', { minzoom: mn, maxzoom: mx, filter: cls(...cl), layout: { 'text-field': NAME, 'text-font': F, 'text-size': sz, 'text-max-width': 9, 'text-letter-spacing': .02, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], ...(up || {}) }, paint: { 'text-color': c.txt, 'text-halo-color': c.halo, 'text-halo-width': 2 } });
  pl('pl-s', ['suburb', 'neighbourhood', 'quarter', 'hamlet'], 12, 16, 17); pl('pl-v', ['village'], 10, 15, 18); pl('pl-t', ['town'], 7, 14, ['interpolate', ['linear'], ['zoom'], 7, 17, 13, 25]); pl('pl-c', ['city'], 4, 14, ['interpolate', ['linear'], ['zoom'], 5, 19, 12, 32]); pl('pl-l', ['country'], 2, 7, 24);
  L.push({ id: 'base-p', source: 'base', type: 'symbol', maxzoom: 9, filter: ['==', ['get', 'k'], 'place'], layout: { 'text-field': ['get', 'n'], 'text-font': F, 'text-size': 19, 'text-optional': true }, paint: { 'text-color': c.txt, 'text-halo-color': c.halo, 'text-halo-width': 2 } });
  return { version: 8, sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18 }, base: { type: 'geojson', data: globalThis.MMI_BASE || 'assets/basis.geojson' }, route: empty(), alts: empty(), hazard: empty() }, layers: L, light: { anchor: 'viewport', intensity: .25 } };
}
const FC = f => ({ type: 'FeatureCollection', features: f }), LS = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: c } }), PT = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: c } });
const empty = () => ({ type: 'geojson', data: FC([]) });

// Symbole werden bei Bedarf gezeichnet
function image(m, id) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); const add = (o = {}) => { if (!m.hasImage(id)) m.addImage(id, x.getImageData(0, 0, c.width, c.height), { pixelRatio: 2, ...o }); };
  if (id.startsWith('sh')) { c.width = c.height = 40; x.beginPath(); x.roundRect(1, 1, 38, 38, 9); x.fillStyle = { shA: '#1d57c4', shB: '#f5dc2c', shX: '#3a4367' }[id]; x.fill(); x.lineWidth = 3; x.strokeStyle = id === 'shB' ? '#1b1b14' : '#ffffffd0'; x.beginPath(); x.roundRect(4, 4, 32, 32, 6); x.stroke(); return add({ stretchX: [[14, 26]], stretchY: [[14, 26]], content: [7, 7, 33, 33] }); }
  c.width = c.height = 76; x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (id.startsWith('hz')) { if (id === 'hz-stop') { x.fillStyle = '#e0122b'; x.beginPath(); x.arc(38, 38, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(20, 33, 36, 10); } else { x.beginPath(); x.moveTo(38, 8); x.lineTo(70, 64); x.lineTo(6, 64); x.closePath(); x.fillStyle = '#fff'; x.strokeStyle = '#e0122b'; x.lineWidth = 9; x.fill(); x.stroke(); x.fillStyle = '#111'; if (id === 'hz-2') { for (const y of [32, 42, 52]) x.fillRect(29, y, 18, 6); } else { x.beginPath(); x.moveTo(30, 56); x.lineTo(38, 34); x.lineTo(46, 56); x.fill(); } } return add(); }
  const P = { fuel: ['#d4362b', '⛽'], charging_station: ['#2f9e3c', '⚡'], parking: ['#1d57c4', 'P'], restaurant: ['#e07a1b', 'R'], fast_food: ['#e07a1b', 'F'], cafe: ['#9a6a3a', 'C'], lodging: ['#6b4bc0', 'H'], hospital: ['#d4362b', '+'], grocery: ['#2b8f83', 'S'], car: ['#454f78', 'K'] }[id.slice(2)]; if (!P) return add();
  x.fillStyle = P[0]; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.roundRect(6, 6, 64, 64, 15); x.fill(); x.stroke(); x.fillStyle = '#fff';
  if (P[1] === '⚡') { x.beginPath(); x.moveTo(43, 14); x.lineTo(23, 42); x.lineTo(36, 42); x.lineTo(31, 62); x.lineTo(53, 33); x.lineTo(39, 33); x.closePath(); x.fill(); } else if (P[1] === '⛽') { x.fillRect(22, 18, 22, 40); x.clearRect(26, 23, 14, 11); x.fillStyle = P[0]; x.fillRect(26, 23, 14, 11); x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(45, 28); x.lineTo(54, 36); x.lineTo(54, 52); x.stroke(); } else { x.font = '700 42px "Encode Sans MMI",sans-serif'; x.fillText(P[1], 38, 41); } add();
}

export const carMark = (s = 74) => h('div.mk-car', { style: `width:${s}px;height:${s}px` }, svg('<circle cx="50" cy="50" r="46" fill="#0b0e18" stroke="#9cc8ff" stroke-width="5"/><path d="M50 18 72 74 50 62 28 74z" fill="#fff"/>', '0 0 100 100'));
const flagMark = () => h('div.mk-flag', svg('<path d="M40 96C40 84 8 66 8 40a32 32 0 1 1 64 0c0 26-32 44-32 56z" fill="#fff" stroke="#0b0e18" stroke-width="3"/><g fill="#0b0e18"><path d="M24 22h32v28H24z" fill="none" stroke="#0b0e18" stroke-width="3"/><path d="M24 22h8v7h-8zM40 22h8v7h-8zM32 29h8v7h-8zM48 29h8v7h-8zM24 36h8v7h-8zM40 36h8v7h-8zM32 43h8v7h-8zM48 43h8v7h-8z"/></g>', '0 0 80 100'));
const stopMark = n => h('div.mk-stop', String(n));

/** Karte in einen Behaelter setzen. opts: interactive, pad {l,r,t,b}, zoomOff, traffic, mark, ontap, onfollow, oncam */
export function createMap(box, { interactive = true, pad = {}, zoomOff = 0, pitch = 56, mark = 74, onready, ontap, onfollow, onzoom, fps = 60, forceOrient, kind, traffic, follow = true } = {}) {
  const st = { follow, z: 15.5, dead: false, pad: { left: pad.l || 0, right: pad.r || 0, top: pad.t || 0, bottom: pad.b || 0 } }; let m, car, dest, marks = [];
  const api = { get map() { return m; }, state: st, follow(v) { st.follow = v; onfollow?.(v); }, fit, setPad(p) { Object.assign(st.pad, p); }, north() { m?.easeTo({ bearing: 0 }); }, zoom(d) { st.userZ = (st.userZ || 0) + d; if (!st.follow) m?.zoomTo(m.getZoom() + d); }, orient: null };
  function fit(coords, p = 90) { if (!m || !coords?.length) return; const b = coords.reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])], [180, 90, -180, -90]); api.follow(false); m.setPadding(st.pad); /* MapLibre rechnet den Kartenrand selbst dazu */ m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { left: p, right: p, top: p * .7, bottom: 120 }, bearing: 0, pitch: 0, duration: get('acc.motion') ? 0 : 900, maxZoom: 16 }); }
  cleanup(() => { st.dead = true; m?.remove(); });
  const K = () => kind || get('nav.map');
  load().then(gl => {
    if (st.dead) return;
    m = new gl.Map({ container: box, style: style(K(), { traffic }), center: get('nav.pos'), zoom: 15.5, bearing: get('nav.heading'), pitch, interactive, attributionControl: false, maxPitch: 70, fadeDuration: 120, pixelRatio: Math.min(2, devicePixelRatio || 1), refreshExpiredTiles: false, dragRotate: true, keyboard: false, localIdeographFontFamily: '"Encode Sans MMI"' });
    window.__mmiMap = m; api.gl = gl;
    m.on('styleimagemissing', e => image(m, e.id)); m.on('error', e => { const s = e.sourceId; if (s && !st['e' + s]) { st['e' + s] = 1; if (s === 'omt') patch({ 'nav.off': true }); } }); m.on('sourcedata', e => { if (e.sourceId === 'omt' && e.isSourceLoaded && get('nav.off')) patch({ 'nav.off': false }); if (e.sourceId === 'omt' && e.tile && m.getLayer('base-p')) { m.setLayoutProperty('base-p', 'visibility', 'none'); m.setLayoutProperty('base-road', 'visibility', 'none'); } });
    car = new gl.Marker({ element: carMark(mark), rotationAlignment: 'map', pitchAlignment: 'viewport' }).setLngLat(get('nav.pos')).addTo(m);
    m.on('dragstart', () => { if (st.follow) api.follow(false); clearTimeout(st.t); }); m.on('dragend', () => { clearTimeout(st.t); st.t = setTimeout(() => !get('nav.preview') && api.follow(true), 25000); }); m.on('zoomend', () => onzoom?.(m)); m.on('move', () => onzoom?.(m));
    if (ontap) m.on('click', e => ontap([e.lngLat.lng, e.lngLat.lat], m.queryRenderedFeatures(e.point, { layers: ['poi'].filter(x => m.getLayer(x)) })[0], m, e)); 
    m.on('style.load', () => { st.ok = true; draw(); drawAlts(); }); onready?.(m, api);
  }).catch(() => { box.append(h('div.empty', 'Karte nicht verfügbar')); });
  const src = (id, d) => { const s = st.ok && m.getSource(id); s && s.setData(d); };
  function draw() {
    if (!st.ok) return; const g = geometry(); if (!g) { src('route', FC([])); src('hazard', FC([])); marks.forEach(x => x.remove()); marks = []; return; }
    const p = get('nav.prog'), J = (get('nav.jams') || []).filter(j => j.b > p); const seg = (a, b) => { const A = at(g.c, g.cum, a), B = at(g.c, g.cum, b); return [A.p, ...g.c.slice(A.i + 1, B.i + 1), B.p]; };
    src('route', FC([LS(slice(g.c, g.cum, p), { k: 'r' }), ...J.map(j => LS(seg(Math.max(p, j.a), j.b), { k: 'j', l: j.l }))])); src('hazard', FC(J.map(j => PT(at(g.c, g.cum, Math.max(p, j.a)).p, { i: j.t === 'Baustelle' ? 'hz-1' : 'hz-2' }))));
  }
  function drawMarks() { marks.forEach(x => x.remove()); marks = []; if (!api.gl) return; const pv = get('nav.preview'), d = pv?.dest || get('nav.dest'), s = pv?.stops || get('nav.stops'); const M = (e, p, a = 'bottom') => marks.push(new api.gl.Marker({ element: e, anchor: a }).setLngLat(p).addTo(m)); s?.forEach((x, i) => M(x.kind === 'charge' ? h('div.mk-stop.ch', svg('<path d="M26 6 12 27h9l-3 15 15-22h-9z" fill="currentColor"/>')) : stopMark(i + 1), x.pos, 'center')); if (d) M(flagMark(), d.pos); }
  function drawAlts() { if (!st.ok) return; const a = get('nav.alts'), pv = get('nav.preview'); if (!a || !pv) { src('alts', FC([])); return draw(); } src('alts', FC(a.map((r, i) => i !== pv.sel && LS(r.coords, { i })).filter(Boolean))); src('route', FC([LS(a[pv.sel].coords, { k: 'r' })])); }
  let rid = null, lastD = 0;
  bind(['nav.route', 'nav.jams'], () => { draw(); }, false); bind(['nav.prog'], () => { const t = performance.now(); if (t - lastD > 700 && get('nav.active')) { lastD = t; draw(); } }, false);
  bind(['nav.alts', 'nav.preview'], () => { drawAlts(); drawMarks(); if (get('nav.alts') && get('nav.preview')?.sel != null && rid !== get('nav.alts')) { rid = get('nav.alts'); fit(rid[0].coords, 110); } }, false); bind(['nav.stops', 'nav.dest'], drawMarks, false);
  if (!kind) bind(['nav.map', 'nav.traffic', 'nav.buildings', 'nav.poi'], () => { if (m) { st.ok = false; m.setStyle(style(K(), { traffic }), { diff: false }); } }, false);
  // Kamera folgt weich interpoliert
  const cur = { p: null, b: get('nav.heading'), z: 15.5, pi: pitch }; let acc = 0, idle = 0;
  raf(dt => {
    if (!m || !car) return; acc += dt; if (acc < 1 / fps - .003) return; const k = acc; acc = 0; const T = get('nav.pos'), v = get('sim.speed');
    if (!cur.p || dist(cur.p, T) > 400) cur.p = [...T]; const f = Math.min(1, k * 9); const mv = dist(cur.p, T); cur.p = [cur.p[0] + (T[0] - cur.p[0]) * f, cur.p[1] + (T[1] - cur.p[1]) * f];
    const o = forceOrient || get('nav.orient'); const tb = o === '2D Nord' ? 0 : get('nav.heading'), db = angDiff(cur.b, tb); cur.b += db * Math.min(1, k * 4); const n = get('nav.info')?.next; let tz = get('nav.autozoom') ? 17.2 - Math.min(3.1, v / 42) : 16.2; if (get('nav.active') && n && n.m < 260 && get('nav.autozoom')) tz = Math.max(tz, 17.3); tz += zoomOff + (st.userZ || 0); const dz = tz - cur.z; cur.z += dz * Math.min(1, k * 1.6); const tp = o === '3D' ? pitch : 0, dp = tp - cur.pi; cur.pi += dp * Math.min(1, k * 3);
    car.setLngLat(cur.p); car.setRotation(get('nav.heading'));
    const still = mv < .03 && Math.abs(db) < .05 && Math.abs(dz) < .004 && Math.abs(dp) < .05; if (st.follow && (!still || idle < 6 || st.was !== st.follow)) { idle = still ? idle + 1 : 0; m.jumpTo({ center: cur.p, bearing: cur.b, zoom: cur.z, pitch: cur.pi, padding: st.pad }); } st.was = st.follow;
  });
  return api;
}
// Sonderziele aus geladenen Kacheln, falls die Suche nicht erreichbar ist
window.__mmiPoi = k => { const m = window.__mmiMap; if (!m) return []; const cl = { charging_station: 'charging_station', fuel: 'fuel', parking: 'parking', restaurant: 'restaurant', cafe: 'cafe', hotel: 'lodging', supermarket: 'grocery', car: 'car' }[k]; try { const s = new Set(); return m.querySourceFeatures('omt', { sourceLayer: 'poi', filter: ['any', ['==', ['get', 'class'], cl], ['==', ['get', 'subclass'], k]] }).map(f => ({ name: f.properties['name:de'] || f.properties.name || { fuel: 'Tankstelle', parking: 'Parkplatz', charging_station: 'Ladestation' }[k], sub: f.properties.subclass === 'charging_station' ? 'Ladestation' : '', pos: f.geometry.coordinates })).filter(x => x.name && !s.has(x.name + x.pos[0].toFixed(3)) && s.add(x.name + x.pos[0].toFixed(3))); } catch { return []; } };
export const attribution = () => { const e = h('span.att'); bind(['nav.map'], () => { e.textContent = (get('nav.map') === 'satellit' ? 'Esri, Maxar, Earthstar Geographics · ' : '') + '© OpenStreetMap · OpenMapTiles · OpenFreeMap'; }); return e; };
