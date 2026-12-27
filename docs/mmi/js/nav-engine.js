// Suche, Routenberechnung, Zielfuehrung. Laeuft im MMI-Fenster; andere Displays senden Befehle.
import { get, set, patch, fire, onEvent, on } from './store.js';
import { dist, cumulate, at, nearest, angDiff, bearing } from './geo.js';
import { fmtKm, fmtDur, clock, now } from './ui.js';
import { say, beep } from './media.js';
import { PLACES } from './places.js';
import { smooth } from './roads.js';

const PHOTON = 'https://photon.komoot.io', OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const getJson = async (u, ms = 9000) => { if (!get('net.data')) throw new Error('offline'); const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };

// ---------- Suche ----------
const KIND = { charging_station: 'charge', fuel: 'fuel', parking: 'parking', restaurant: 'food', cafe: 'coffee', hotel: 'hotel', supermarket: 'shop', car: 'car', house: 'home', city: 'pin' };
function place(f) {
  const p = f.properties, street = [p.street, p.housenumber].filter(Boolean).join(' '), town = [p.postcode, p.city || p.town || p.village || p.county].filter(Boolean).join(' ');
  const name = p.name || street || town; return { name, sub: [name !== street && street, name !== town && town, p.country !== 'Deutschland' && p.country].filter(Boolean).join(', '), pos: f.geometry.coordinates, kind: KIND[p.osm_value] || 'pin' };
}
const norm = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const withDist = l => { const p = get('nav.pos'); return l.map(x => ({ ...x, m: dist(p, x.pos) })); };
export const CATS = [['charging_station', 'Ladestationen', 'charge', 'amenity'], ['fuel', 'Tankstellen', 'fuel', 'amenity'], ['parking', 'Parken', 'parking', 'amenity'], ['restaurant', 'Restaurants', 'food', 'amenity'], ['cafe', 'Cafés', 'coffee', 'amenity'], ['hotel', 'Hotels', 'hotel', 'tourism'], ['supermarket', 'Supermärkte', 'shop', 'shop'], ['car', 'Autohäuser', 'car', 'shop']];
export async function search(q) {
  const n = norm(q.trim()); if (!n) return [];
  const cat = CATS.find(c => norm(c[1]).startsWith(n.slice(0, 7)) && n.length > 3 || n === 'laden' && c[0] === 'charging_station' || n === 'tanken' && c[0] === 'fuel');
  if (cat) return nearby(cat[0]);
  const loc = withDist([...get('nav.favs'), ...get('nav.last'), ...PLACES].filter((x, i, a) => norm(x.name + ' ' + (x.sub || '')).includes(n) && a.findIndex(y => y.name === x.name) === i)).slice(0, 6);
  try {
    const [lo, la] = get('nav.pos'); const j = await getJson(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=10&lang=de&lat=${la.toFixed(2)}&lon=${lo.toFixed(2)}`);
    const l = withDist(j.features.map(place)); return l.length ? l : loc;
  } catch { search.offline = true; return loc; }
}
export async function nearby(kind, pos = get('nav.pos'), radius = 18, limit = 20) {
  const c = CATS.find(x => x[0] === kind);
  try {
    const j = await getJson(`${PHOTON}/reverse?lat=${pos[1].toFixed(4)}&lon=${pos[0].toFixed(4)}&radius=${radius}&limit=${limit}&lang=de&osm_tag=${c[3]}:${kind}`);
    return withDist(j.features.map(place)).map(x => ({ ...x, kind: c[2], name: x.name || c[1] })).sort((a, b) => a.m - b.m);
  } catch { return withDist(window.__mmiPoi?.(kind) || []).map(x => ({ ...x, kind: c[2] })).sort((a, b) => a.m - b.m).slice(0, limit); }
}
export async function placeAt(pos) { try { const j = await getJson(`${PHOTON}/reverse?lat=${pos[1].toFixed(5)}&lon=${pos[0].toFixed(5)}&limit=1&lang=de`); if (j.features[0]) return { ...place(j.features[0]), pos }; } catch { /* ohne Netz */ } return { name: 'Ziel auf der Karte', sub: `${pos[1].toFixed(5)} N, ${pos[0].toFixed(5)} O`, pos, kind: 'pin' }; }

// ---------- Route ----------
let geom = null;        // { id, c, cum, vmax }
export function geometry() {
  const r = get('nav.route'); if (!r) return (geom = null);
  if (geom?.id !== r.id) { const cum = cumulate(r.coords); geom = { id: r.id, c: r.coords, cum, len: cum[cum.length - 1] }; }
  return geom;
}
const LIM = (ref, spd, name) => { const k = spd * 3.6; if (/^A ?\d/.test(ref || '') && k > 55) return k > 100 ? 130 : 120; if (k > 88) return 120; if (k > 62) return 100; if (k > 50) return 70; if (k > 26) return 50; return 30; };
// Der Routendienst rechnet mit festen Abschlaegen auf das erlaubte Tempo; daraus ergibt sich das Limit je Abschnitt (0 = frei)
const DEC = [[7, 10], [16, 20], [24, 30], [32, 40], [40, 50], [48, 60], [56, 70], [64, 80], [72, 90], [80, 100], [88, 110], [96, 120], [104, 130], [112, 0]];
function decode(k, ref, name) { const A = /^A ?\d/.test(ref || ''); if (k > 53.5 && k < 55.6 && !A) return name ? 50 : 100; if (Math.abs(k - 65) < .9 && !A) return name ? 50 : 100; if (A && k > 84 && k < 94) return 0; return DEC.reduce((a, b) => (Math.abs(b[0] - k) < Math.abs(a[0] - k) ? b : a))[1]; }
function limits(rt, cum, map) {
  const sp = [], di = [], rf = []; rt.legs.forEach(l => { sp.push(...(l.annotation?.speed || [])); di.push(...(l.annotation?.distance || [])); l.steps.forEach(s => { for (let i = 1; i < (s.geometry?.coordinates.length || 1); i++) rf.push([s.ref, s.name]); }); }); if (!sp.length || Math.abs(sp.length - (map.length - 1)) > 3) return null;
  const L = []; for (let i = 0; i < sp.length; i++) { let a = i, b = i, d = di[i]; while (d < 90 && (a > 0 || b < sp.length - 1)) { if (a > 0) d += di[--a]; if (b < sp.length - 1) d += di[++b]; } const w = []; for (let j = a; j <= b; j++) w.push([sp[j] * 3.6, di[j]]); w.sort((x, y) => x[0] - y[0]); let h = 0, med = w[0][0]; for (const [v, g] of w) { h += g; med = v; if (h >= d / 2) break; } const v = decode(med, rf[i]?.[0], rf[i]?.[1]), m = Math.round(cum[map[i]]), q = L.at(-1); if (!q) L.push([0, v]); else if (q[1] !== v) { if (m - q[0] < 110 && L.length > 1) { L.pop(); if (L.at(-1)[1] !== v) L.push([q[0], v]); } else L.push([m, v]); } }
  return L;
}
function build(rt, dest, stops) {
  const raw = rt.geometry.coordinates, { c, map } = smooth(raw, true), coords = c.map(p => [+p[0].toFixed(6), +p[1].toFixed(6)]), cum = cumulate(coords); const steps = [], lim = [], tm = [[0, 0]]; let m = 0, k = 0, T = 0;
  const own = rt.legs.every(l => l.steps.every(s => s.geometry)), scale = cum[cum.length - 1] / (rt.distance || 1); let legM = [];
  rt.legs.forEach((leg, li) => {
    leg.steps.forEach((s, si) => {
      const mv = s.maneuver, last = si === leg.steps.length - 1; const lanes = s.intersections?.[0]?.lanes;
      if (!(si === 0 && li > 0)) steps.push({ m, type: last ? 'arrive' : mv.type, mod: mv.modifier || 'straight', exit: mv.exit, name: s.name || '', ref: (s.ref || '').split(';')[0].trim(), dest: (s.destinations || '').split(',')[0].replace(/^[^:]*: /, '').trim(), exits: s.exits, stop: last && li < rt.legs.length - 1 ? stops[li]?.name : undefined, lanes: lanes?.length > 1 ? lanes.map(l => ({ v: l.valid, d: l.indications })) : null, side: s.driving_side });
      const spd = s.duration > 0 ? s.distance / s.duration : 8; lim.push([m, LIM(s.ref, spd, s.name)]); if (own) { k += last ? 0 : s.geometry.coordinates.length - 1; m = cum[map[Math.min(map.length - 1, k)]]; } else m += s.distance * scale; T += s.duration; if (!last) tm.push([Math.round(m), Math.round(T)]);
    });
    legM.push(m);
  });
  let L = limits(rt, cum, map); if (!L) { L = []; for (const [a, v] of lim) if (!L.length || L.at(-1)[1] !== v) L.push([Math.round(a), v]); }
  const mw = steps.reduce((s, x, i) => s + (/^A ?\d/.test(x.ref) ? (steps[i + 1]?.m ?? m) - x.m : 0), 0);
  return { id: Math.random().toString(36).slice(2), coords, steps, lim: L, tm, dist: rt.distance, time: rt.duration, mw, legM, via: viaName(steps, m) };
}
// Restfahrzeit aus den Abschnittszeiten statt gleichmaessig ueber die Strecke
function timeAt(r, m) { const t = r.tm; if (!t || t.length < 2) return r.time * m / r.dist; let i = 0; while (i < t.length - 1 && t[i + 1][0] <= m) i++; const a = t[i], b = t[i + 1] || [r.dist, r.time]; return a[1] + (b[1] - a[1]) * Math.min(1, (m - a[0]) / Math.max(1, b[0] - a[0])); }
function viaName(st, total) { const sum = {}; st.forEach((s, i) => { const n = s.ref || s.name; if (n) sum[n] = (sum[n] || 0) + (st[i + 1]?.m ?? total) - s.m; }); return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).join(' · '); }

const KWH = () => ({ elektro: 83, phev: 20.7, verbrenner: 0 })[get('car.drive')];
export const consKwh = () => 17.8 + Math.max(0, 12 - get('sim.out')) * .28;
export const socAt = m => get('sim.batt') - (m / 1000) * consKwh() / 100 / KWH() * 100;

export async function plan(dest, stops = [], from = get('nav.pos')) {
  const pts = [from, ...stops.map(s => s.pos), dest.pos].map(p => p.map(x => x.toFixed(5)).join(',')).join(';');
  // in Fahrt die Fahrtrichtung mitgeben, damit die Route nicht mit einer Kehrtwende beginnt
  const u = `${OSRM}${pts}?overview=full&geometries=geojson&steps=true&annotations=speed,distance&alternatives=${stops.length ? 'false' : '3'}`, hd = get('sim.speed') > 3 ? `&bearings=${Math.round(get('nav.heading')) % 360},50${';'.repeat(stops.length + 1)}` : '';
  let j; try { j = await getJson(u + hd, 15000).catch(e => { if (!hd) throw e; return getJson(u, 15000); }); if (j.code !== 'Ok') throw 0; }
  catch { j = await demo(dest, from); if (!j) { const e = new Error('Keine Datenverbindung'); e.off = true; throw e; } }
  let r = j.routes.map(x => build(x, dest, stops));
  const seen = new Set(); r = r.filter(x => { const k = Math.round(x.dist / 200); if (seen.has(k)) return false; seen.add(k); return true; });
  const t = get('nav.routeType'); r.sort((a, b) => (get('nav.avoidMotorway') ? a.mw - b.mw : 0) || (t === 'kurz' ? a.dist - b.dist : t === 'effizient' ? a.dist * 1.3 + a.time * 6 - b.dist * 1.3 - b.time * 6 : a.time - b.time));
  return r;
}
async function demo(dest, from) { try { const d = globalThis.MMI_DEMO || await (await fetch('assets/demo-route.json')).json(); const c = d.routes[0].geometry.coordinates; if (dist(from, c[0]) < 1500 && dist(dest.pos, c.at(-1)) < 3000) return d; } catch { /* fehlt */ } return null; }

const PREF = n => { const k = ['Audi charging hub', 'IONITY', 'EnBW', 'Aral pulse', 'Allego', 'Tesla'].find(x => norm(n).includes(norm(x).split(' ')[0])); const v = k ? get('nav.net.' + k) : 'Neutral'; return v === 'Bevorzugen' ? 0 : v === 'Meiden' ? 40000 : 8000; };
async function withCharging(dest, stops) {
  let r = await plan(dest, stops); if (get('car.drive') !== 'elektro' || !get('nav.chargePlan')) return { r, stops };
  for (let k = 0; k < 3; k++) {
    const len = r[0].dist; let soc = get('sim.batt'), m0 = 0; const cs = stops.filter(s => s.kind === 'charge').map((s, i) => r[0].legM[stops.indexOf(s)]);
    for (const c of cs) { m0 = c; soc = 80; }
    const need = (len - m0) / 1000 * consKwh() / 83; if (soc - need >= get('nav.arriveSoc')) break;
    const reach = m0 + Math.max(4000, (soc - 14) / consKwh() * 83 * 1000); const cum = cumulate(r[0].coords); const p = at(r[0].coords, cum, Math.min(len * .92, reach)).p;
    const c = (await nearby('charging_station', p, 14, 30)).map(x => ({ ...x, s: dist(p, x.pos) + PREF(x.name) })).sort((a, b) => a.s - b.s)[0]; if (!c) break;
    stops = [...stops, { ...c, kind: 'charge', auto: true }]; r = await plan(dest, stops);
  }
  return { r, stops };
}

// ---------- Ablauf ----------
export async function preview(dest, stops = []) {
  patch({ 'nav.preview': { dest, stops, busy: true }, 'nav.alts': null });
  try { const x = await withCharging(dest, stops); patch({ 'nav.alts': x.r, 'nav.preview': { dest, stops: x.stops, sel: 0 } }); return true; }
  catch (e) { patch({ 'nav.preview': { dest, stops, err: e.off ? 'Keine Datenverbindung' : 'Route kann nicht berechnet werden' } }); return false; }
}
export function start(sel) {
  const pv = get('nav.preview'), a = get('nav.alts'); if (!a) return; const r = a[sel ?? pv.sel ?? 0];
  spoken = {}; const last = [pv.dest, ...get('nav.last').filter(x => x.name !== pv.dest.name)].slice(0, 12).map(({ name, sub, pos, kind }) => ({ name, sub, pos, kind }));
  patch({ 'nav.route': r, 'nav.jams': jams(r), 'nav.prog': 0, 'nav.dest': pv.dest, 'nav.stops': pv.stops.map((s, i) => ({ ...s, m: r.legM[i] })), 'nav.active': true, 'nav.preview': null, 'nav.alts': null, 'nav.last': last });
  geometry(); guide(); if (get('nav.autodrive') && get('sim.src') === 'aus') set('sim.src', 'route');
  setTimeout(() => speak('Die Route wird berechnet. Bitte folgen Sie dem Straßenverlauf.', 'Route gestartet.'), 300);
}
export function stop(arrived) {
  geom = null; patch({ 'nav.active': false, 'nav.away': false, 'nav.route': null, 'nav.info': null, 'nav.stops': [], 'nav.prog': 0, 'nav.dest': null, 'nav.jams': [] });
  if (arrived && get('sim.src') === 'route') set('sim.src', 'aus');
}
async function go(dest) { fire('open', ['nav', null, null]); if (await preview(dest)) start(0); }

// Zufaellige, aber stabile Verkehrslage auf der Strecke (Simulation)
function jams(r) { if (!get('nav.traffic') || r.dist < 9000) return []; let s = 0; for (const c of r.coords[Math.floor(r.coords.length / 2)]) s = (s * 31 + Math.round(c * 1e4)) >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; const o = []; const n = Math.min(4, 1 + Math.floor(r.dist / 40000)); const T = [['Stau', 25, 2], ['Zähfließender Verkehr', 45, 1], ['Baustelle', 60, 1]]; for (let i = 0; i < n; i++) { const a = r.dist * (i + .25 + rnd() * .5) / n, t = T[Math.floor(rnd() * 3)]; o.push({ a: Math.round(a), b: Math.round(a + 500 + rnd() * 1800), t: t[0], v: t[1], l: t[2] }); } return o; }

// ---------- Zielfuehrung ----------
const DIR = { left: 'links', right: 'rechts', 'slight left': 'halb links', 'slight right': 'halb rechts', 'sharp left': 'scharf links', 'sharp right': 'scharf rechts', straight: 'geradeaus', uturn: 'wenden' };
const ORD = ['', 'erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte'];
const road = s => (s.dest && /ramp|fork|motorway/.test(s.type) ? s.dest : [s.ref, s.name].filter(Boolean).join(' ') || s.dest);
export function sentence(s) {
  const d = DIR[s.mod] || 'geradeaus', on = s.name || s.ref ? ` auf ${/^[AB] ?\d/.test(s.ref) ? 'die ' + s.ref.replace(/^(\w) ?/, '$1 ') : (/(weg|platz|ring|damm)$/i.test(s.name) ? 'den ' : 'die ') + (s.name || s.ref)}` : '';
  switch (s.type) {
    case 'arrive': return s.stop ? 'erreichen Sie Ihr Zwischenziel' : 'haben Sie Ihr Ziel erreicht';
    case 'roundabout': case 'rotary': return `im Kreisverkehr die ${ORD[s.exit] || s.exit + '.'} Ausfahrt nehmen`;
    case 'exit roundabout': case 'exit rotary': return 'den Kreisverkehr verlassen';
    case 'on ramp': return 'auf die Auffahrt fahren' + (s.dest ? `, Richtung ${s.dest}` : ''); case 'off ramp': return 'die Ausfahrt nehmen' + (s.dest ? `, Richtung ${s.dest}` : '');
    case 'merge': return `einfädeln${on}`; case 'fork': return `${/left/.test(s.mod) ? 'links' : 'rechts'} halten` + (s.dest ? `, Richtung ${s.dest}` : '');
    case 'new name': case 'continue': if (s.mod === 'straight') return 'dem Straßenverlauf folgen'; // sonst wie Abbiegen
    default: return s.mod === 'uturn' ? 'bitte wenden' : s.mod === 'straight' ? 'geradeaus weiterfahren' : `${d} abbiegen${on}`;
  }
}
const relevant = s => !(['new name', 'notification', 'depart'].includes(s.type) || (s.type === 'continue' && s.mod === 'straight') || /^exit r/.test(s.type) || (s.type === 'turn' && s.mod === 'straight'));
let spoken = {};
const speak = (full, short) => { const v = get('nav.voice'); if (v === 'Aus' || get('nav.mute')) return; say(v === 'Kompakt' ? short : full, 'nav'); };
const spDist = m => (m >= 950 ? (Math.round(m / 500) / 2).toString().replace('.', ',').replace(/^1$/, 'einem') + ' Kilometer' + (m >= 1400 ? 'n' : '') : Math.max(50, Math.round(m / 50) * 50) + ' Metern');

export function guide() {
  const r = get('nav.route'); if (!get('nav.active') || !r) return; const g = geometry(), m = get('nav.prog'), rest = Math.max(0, g.len - m);
  const st = r.steps, i = st.findIndex(s => s.m > m + 2 && relevant(s)), s = st[i] || st.at(-1); const nx = st.slice(i + 1).find(relevant); const d = Math.max(0, s.m - m);
  const jm = (get('nav.jams') || []).reduce((a, j) => a + Math.max(0, j.b - Math.max(j.a, m)) * (3.6 / j.v - 3.6 / 100), 0);
  const tm = Math.max(0, r.time - timeAt(r, m)) * 1.08 + jm, eta = clock(new Date(+now() + tm * 1000)); const step = x => x && { type: x.type, mod: x.mod, exit: x.exit, street: x.type === 'arrive' ? (x.stop || get('nav.dest')?.name || 'Ziel') : road(x), ref: x.ref, dest: x.dest, lanes: x.lanes, m: Math.max(0, x.m - m), dist: fmtKm(Math.max(0, x.m - m)), side: x.side };
  patch({ 'nav.info': { m: rest, s: tm, dist: fmtKm(rest), time: fmtDur(tm), eta, next: step(s), after: nx && nx.m - s.m < 400 ? step(nx) : null, soc: get('car.drive') === 'elektro' ? Math.max(0, Math.round(socAt(rest))) : null, delay: Math.round(jm / 60), road: st.filter(x => x.m <= m + 1).at(-1) } });
  // Ansagen
  const v = get('sim.speed') / 3.6, fast = v > 24; const marks = fast ? [2000, 1000, 400, 120] : [800, 300, 60];
  for (let k = marks.length - 1; k >= 0; k--) { const near = k === marks.length - 1, tr = Math.max(marks[k], near ? v * 4.5 : 0); if (d <= tr && d > (marks[k + 1] ?? 0)) { const key = r.id + s.m + '#' + k; if (!spoken[key]) { for (let q = 0; q <= k; q++) spoken[r.id + s.m + '#' + q] = 1; if (v > 1 || near) { const t = sentence(s); const T = t[0].toUpperCase() + t.slice(1); speak(near ? (s.type === 'arrive' ? `Sie ${t.replace('haben Sie', 'haben').replace('erreichen Sie', 'erreichen')}` : `Jetzt ${t}`) : `In ${spDist(d)} ${s.type === 'arrive' ? t : 'bitte ' + t}`, near ? T : `${spDist(d)}, ${t}`); if (near) beep(1320, .09, .05); } } break; } }
  for (const w of get('nav.stops')) if (w.m && m >= w.m - 5 && !spoken['w' + w.m]) { spoken['w' + w.m] = 1; fire('stopover', w); }
  if (rest < 4) { const n = get('nav.dest'); fire('toast', { i: 'flag', t: 'Ziel erreicht', s: n?.name }); stop(true); }
}

// Verkehrsdaten, Zwischenziele, Neuberechnung
export function limitAt(m) { const l = get('nav.route')?.lim; if (!l) return null; let v = l[0][1]; for (const [a, x] of l) { if (a > m) break; v = x; } return v; }
export async function reroute() { const d = get('nav.dest'); if (!d) return; const st = get('nav.stops').filter(s => (s.m ?? 1e12) > get('nav.prog') + 20); try { const x = await plan(d, st); const r = x[0]; patch({ 'nav.route': r, 'nav.prog': 0, 'nav.away': false, 'nav.jams': jams(r), 'nav.stops': st.map((s, i) => ({ ...s, m: r.legM[i] })) }); guide(); return true; } catch { fire('toast', { i: 'route', t: 'Keine Datenverbindung', s: 'Die Route bleibt unverändert.' }); return false; } }
export async function addStop(p) { if (!get('nav.active')) return go(p); set('nav.stops', [...get('nav.stops').filter(s => (s.m ?? 1e12) > get('nav.prog')), p].map(({ m, ...x }) => x).sort((a, b) => dist(get('nav.pos'), a.pos) - dist(get('nav.pos'), b.pos))); if (await reroute()) fire('toast', { i: 'flag', t: 'Zwischenziel hinzugefügt', s: p.name }); }
export const off = m => { const g = geometry(); if (!g) return 0; return nearest(g.c, g.cum, m); };

let placeT = 0;
export function initNav() {
  if (get('nav.saved')) patch({ 'nav.pos': get('nav.saved').p, 'nav.heading': get('nav.saved').h });
  onEvent('navto', go); onEvent('nav', ({ c, a }) => ({ stop, reroute, start, preview: () => preview(a.dest, a.stops), addStop: () => addStop(a) })[c]?.(a));
  setInterval(guide, 500);
  const pl = async () => { const p = get('nav.pos'); if (Date.now() - placeT < 60000) return; placeT = Date.now(); const near = PLACES.filter(x => x.c).map(x => [dist(p, x.pos), x]).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < 25000) set('nav.place', near[1].name); else { try { const j = await getJson(`${PHOTON}/reverse?lat=${p[1].toFixed(3)}&lon=${p[0].toFixed(3)}&limit=1&lang=de`); const q = j.features[0]?.properties; if (q) set('nav.place', q.city || q.county || q.name); } catch { /* egal */ } } };
  setInterval(pl, 15000); pl();
}
