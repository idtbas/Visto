// Fahrzeug: Audi drive select, Displays, Licht, Service, Mehr – je nach Ausstattung myRS und Offroad.
import { LEFT, RIGHT } from '../cockpit.js';
import { register, APPS } from '../registry.js';
import { get, set, patch, fire, on } from '../store.js';
import { h, ico, tap, bind, row, scroller, settingsList, roundBtn, pill, drag, cleanup, toggleEl, segmented, svg, slider, scaleOf } from '../ui.js';
import { listCard } from '../shell.js';
import { renderCar, enqueue, carSprite } from '../car3d.js';
import { DRIVE_MODES, driveLabel, COLORS } from '../vehicle-data.js';

// Drehbares Fahrzeug
export function carHero(w, ht, opt = {}) {
  const c = document.createElement('canvas'); c.style.cssText = `width:${w}px;height:${ht}px;display:block`; c.className = 'car3d noscroll';
  let yaw = 0, pitch = 0, busy = false, again = false; const k = Math.min(2, Math.max(1, devicePixelRatio || 1)); c.width = w * k; c.height = ht * k;
  const draw = () => { if (busy) { again = true; return; } busy = true; enqueue(() => renderCar(c, { yaw, pitch, ...opt, ...(opt.dyn?.() || {}) })).then(() => { busy = false; if (again) { again = false; draw(); } }); };
  let y0, p0; if (opt.rotate !== false) drag(c, { start: () => { y0 = yaw; p0 = pitch; }, move: p => { yaw = y0 + p.dx / w * 4.2; pitch = Math.max(-1, Math.min(4, p0 + p.dy / 90)); draw(); } });
  bind('car.color', draw); c.draw = draw; return c;
}

const INFO = {
  balanced: 'Ausgewogene Abstimmung für jeden Tag.', dynamic: 'Direkte Gasannahme, straffes Fahrwerk, sportlicher Klang.', comfort: 'Weiche Dämpfung und leichtgängige Lenkung für entspanntes Reisen.',
  efficiency: 'Verbrauchsoptimierte Schaltpunkte, zurückhaltende Klimatisierung, frühzeitiges Segeln.', individual: 'Ihre persönliche Kombination aus Antrieb, Fahrwerk und Lenkung.', offroad: 'Erhöhtes Fahrwerk und angepasste Traktionsregelung abseits befestigter Straßen.', 'dynamic+': 'Maximale Dynamik mit ESC Sport. Virtual cockpit wechselt in die Rundenansicht.',
};
const IND = [['car.ind.antrieb', 'Antrieb', ['efficiency', 'balanced', 'dynamic']], ['car.ind.fahrwerk', 'Fahrwerk', ['comfort', 'balanced', 'dynamic']], ['car.ind.lenkung', 'Lenkung', ['comfort', 'balanced', 'dynamic']], ['car.ind.quattro', 'quattro', ['efficiency', 'balanced', 'dynamic']], ['car.ind.sound', 'Klang', ['comfort', 'balanced', 'dynamic']]];

function driveSelect(ctx) {
  const hero = carHero(1240, 520), modes = () => (get('car.variant') === 'allroad' ? [...DRIVE_MODES, 'offroad'] : DRIVE_MODES);
  const ind = h('span.ind'), bar = h('div.modes.noscroll'), plus = pill([h('span', 'dynamic'), h('i', '+')], () => set('car.mode', get('car.mode') === 'dynamic+' ? 'dynamic' : 'dynamic+'), 'white.dplus');
  const edit = pill([ico('gear'), 'Anpassen'], () => individual(ctx), 'dplus'); edit.style.visibility = get('car.mode') === 'individual' ? '' : 'hidden';
  bind('car.variant', () => { bar.style.setProperty('--n', modes().length); bar.replaceChildren(ind, ...modes().map(m => { const b = tap(h('button', { type: 'button' }, driveLabel(m)), () => { if (get('car.mode') === m && m === 'individual') return individual(ctx); if (get('car.mode') === m && m === 'offroad') return ctx.openTab('offroad'); set('car.mode', m); }); b._m = m; return b; })); });
  bind(['car.mode', 'car.variant'], () => { const m = get('car.mode'), i = modes().indexOf(m === 'dynamic+' ? 'dynamic' : m); ind.style.transform = `translateX(${Math.max(0, i) * 100}%)`; [...bar.querySelectorAll('button')].forEach(b => b.classList.toggle('on', b._m === (m === 'dynamic+' ? 'dynamic' : m))); plus.style.visibility = m.startsWith('dynamic') ? '' : 'hidden'; plus.classList.toggle('act', m === 'dynamic+'); edit.style.visibility = m === 'individual' ? '' : 'hidden'; });
  return h('div.ads', h('div.herow', hero), roundBtn('info', () => ctx.push('Audi drive select', () => listCard(h('div.list', ...modes().map(m => row(m, { sub: INFO[m] })), get('car.variant') !== 'serie' || true ? row('dynamic +', { sub: INFO['dynamic+'] }) : null, row('Audi drive select Assistent', { sub: 'Schlägt passende Modi anhand Ihrer Fahrweise vor', right: toggleEl('car.dsAssistant') })))), 'lite'), plus, edit, bar);
}
const individual = ctx => ctx.settings('individual', () => [...IND.map(([k, l, o]) => ['seg', l, k, { opts: o }]), ['act', 'Aktuelles Profil übernehmen', () => { ctx.toast({ i: 'check', t: 'individual gespeichert' }); ctx.back(); }]]);

const VC_L = () => LEFT.map((x, i) => [i, x[0]]), VC_R = () => RIGHT.map((x, i) => [i, x[0]]);
export const vcSettings = () => [['seg', 'Ansicht', 'vc.view', { opts: [[0, 'Klassisch'], [1, 'Navigation'], [2, 'Assistenz'], [3, 'Dynamisch']] }], ['tgl', 'Linke Kachel', 'vc.sideL'], ['sel', 'Inhalt links', 'vc.left', { opts: VC_L() }], ['tgl', 'Rechte Kachel', 'vc.sideR'], ['sel', 'Inhalt rechts', 'vc.right', { opts: VC_R() }], ['sld', 'Helligkeit', 'disp.vcBrightness', { min: 20, max: 100, step: 5, fmt: v => v + ' %' }]];
const displays = ctx => listCard(settingsList([
  ['nav', 'Audi virtual cockpit', () => ctx.settings('Audi virtual cockpit', vcSettings), { icon: 'steering' }],
  ['nav', 'Head-up-Display', () => ctx.push('Head-up-Display', hud), { icon: 'display' }],
  ['nav', 'MMI-Touchdisplay', () => ctx.settings('Display & Helligkeit', () => APPS.settings.pages.display.defs(ctx)), { icon: 'brightness' }],
  ['nav', 'Beifahrerdisplay', () => ctx.settings('Beifahrerdisplay', () => [['tgl', 'Privacy-Modus', 'pax.privacy', { sub: 'Bewegtbild ist während der Fahrt für den Fahrer nicht sichtbar' }], ['tgl', 'Digitales Dekor bei Nichtbenutzung', 'pax.decor'], ['tgl', 'Display ausschalten', 'pax.off']]), { icon: 'display' }],
  ['nav', 'Themes', () => ctx.open('themes'), { icon: 'theme' }],
], ctx));
function hud(ctx) {
  const pic = h('div.hudp'); const sp = h('div.hudc', h('b', '50'), h('small', 'km/h'), h('i', '50'), h('em', ico('nav'))); pic.append(sp);
  bind(['hud.on', 'hud.height', 'hud.rotation', 'disp.hudBrightness', 'hud.nav', 'hud.signs'], () => { sp.style.opacity = get('hud.on') ? .3 + get('disp.hudBrightness') / 140 : 0; sp.style.transform = `translate(-50%,${60 - get('hud.height') * 1.2}px) rotate(${get('hud.rotation')}deg)`; sp.querySelector('em').style.visibility = get('hud.nav') ? '' : 'hidden'; sp.querySelector('i').style.visibility = get('hud.signs') ? '' : 'hidden'; });
  return h('div.fond', h('div', { style: 'width:560px;position:relative' }, pic), h('div', { style: 'flex:1;position:relative' }, listCard(settingsList([['tgl', 'Head-up-Display', 'hud.on'], ['sld', 'Höhe', 'hud.height', {}], ['sld', 'Drehung', 'hud.rotation', { min: -5, max: 5, step: .5, center: true, fmt: v => v + '°' }], ['sld', 'Helligkeit', 'disp.hudBrightness', { fmt: v => v + ' %' }], ['sec', 'Inhalte'], ['tgl', 'Navigation', 'hud.nav'], ['tgl', 'Augmented Reality', 'hud.ar'], ['tgl', 'Fahrerassistenz', 'hud.assist'], ['tgl', 'Verkehrszeichen', 'hud.signs'], ['tgl', 'Medien', 'hud.media'], ['tgl', 'Telefon', 'hud.phone']], ctx))));
}

// ---- Licht ----
const SIG = ['Klassik', 'Pfeil', 'Welle', 'Doppelstrich', 'Raster', 'Schwinge', 'Takt', 'Kristall'];
export function sigSvg(n) {
  const on = [(c) => c < 7, (c, r) => (c + r) % 3 !== 0, (c, r) => Math.abs(r - 1.5 - 1.4 * Math.sin(c * .9)) < 1, (c, r) => r === 0 || r === 3, (c, r) => (c + r) % 2 === 0, (c, r) => r <= c * .5, (c, r) => c % 2 === 0, (c, r) => Math.abs(c - 3.5) + Math.abs(r - 1.5) < 3.6][n];
  let s = ''; for (let c = 0; c < 8; c++) for (let r = 0; r < 4; r++) { const x = 20 + c * 24 + r * 4, y = 24 + r * 15 - c * 2.4; s += `<path d="M${x} ${y}l6-10h12l-6 10z" fill="${on(c, r) ? '#fff' : '#ffffff1f'}"/>`; } return svg(`<path d="M6 40 24 12 236 0v40L200 84 60 90z" fill="#05070c" stroke="#ffffff30"/>${s}`, '0 0 240 96', 'sig');
}
const AMB = { 'drive select': 'Farbe folgt dem Fahrmodus', Horizont: '#3f6bff,#22c7ff', Glut: '#ff8a2b,#ff2d3f', Polar: '#26d9a3,#3f6bff', Magma: '#ff2d3f,#e23bff', Tag: '#ffffff,#cfe0ff', Individuell: '' };
const COLS = ['#3f6bff', '#22c7ff', '#26d9a3', '#7bdc3c', '#ffd23f', '#ff8a2b', '#ff2d3f', '#e23bff', '#8a5bff', '#ffffff'];
function light(ctx) {
  const views = { aussen: () => settingsList([['seg', 'Außenbeleuchtung', 'light.exterior', { opts: ['AUTO', 'Standlicht', 'Abblendlicht', 'Aus'] }], ['tgl', 'Matrix LED / Fernlichtassistent', 'light.highbeam'], ['tgl', 'Nebelschlussleuchte', 'light.rearfog'], ['tgl', 'Coming home', 'light.coming'], ['tgl', 'Leaving home', 'light.leaving'], ['sld', 'Leuchtdauer', 'light.comingTime', { min: 0, max: 60, step: 5, fmt: v => v + ' s' }], ['tgl', 'Begrüßungsinszenierung', 'light.greeting'], ['seg', 'Reiselicht', 'light.region', { opts: ['Rechtsverkehr', 'Linksverkehr'] }]], ctx),
    signatur: () => h('div.sigs', SIG.map((n, i) => { const b = h('button', { type: 'button' }, sigSvg(i), h('span', n)); bind('light.signature', () => b.classList.toggle('on', get('light.signature') === i + 1)); return tap(b, () => { set('light.signature', i + 1); }); })),
    innen: () => h('div', settingsList([['tgl', 'Ambientelicht', 'light.ambient']], ctx), h('div.sec', 'Farbprofil'), h('div.profs', Object.entries(AMB).map(([n, c]) => { const b = h('button', { type: 'button' }, h('i', { style: `background:${c.startsWith('#') ? `linear-gradient(90deg,${c})` : 'conic-gradient(#3f6bff,#26d9a3,#ffd23f,#ff2d3f,#e23bff,#3f6bff)'}` }), h('span', n)); bind('light.profile', () => b.classList.toggle('on', get('light.profile') === n)); return tap(b, () => { set('light.profile', n); if (c.startsWith('#')) { const [a, z] = c.split(','); patch({ 'light.lineColor': a, 'light.surfColor': z }); } }); })), h('div.sec', 'Individuelle Farben'), ...[['light.lineColor', 'Konturlicht'], ['light.surfColor', 'Flächenlicht']].map(([k, l]) => h('div.row.col', h('span.row-t', h('b', l)), h('div.cols', COLS.map(c => { const b = h('button', { type: 'button', style: `background:${c}`, 'aria-label': c }); bind(k, () => b.classList.toggle('on', get(k) === c)); return tap(b, () => patch({ [k]: c, 'light.profile': 'Individuell' })); })))), settingsList([['sld', 'Helligkeit Kontur', 'light.lineBright', { fmt: v => v + ' %' }], ['sld', 'Helligkeit Fläche', 'light.surfBright', { fmt: v => v + ' %' }], ['tgl', 'Interaktionslicht (IAL)', 'light.interactive', { sub: 'Blinken, Willkommen, Laden und Mediencover' }], ['tgl', 'Lautsprecherbeleuchtung', 'light.speaker']], ctx)) };
  return twoCol([['aussen', 'Außenlicht', 'sun'], ['signatur', 'Digitale Lichtsignatur', 'bulb'], ['innen', 'Innenlicht', 'theme']], views);
}
export function twoCol(items, views, first) {
  const box = h('div', { style: 'flex:1;position:relative' }); let cur = first || items[0][0], view;
  const list = h('div.list-menu.card', items.map(([id, l, i]) => { const r = row(l, { icon: i, tap: () => { cur = id; draw(); } }); r._id = id; return r; }));
  let s; const draw = () => { [...list.children].forEach(r => r.classList.toggle('sel', r._id === cur)); s?.dispose(); import('../ui.js').then(({ scope }) => { s?.dispose(); s = scope(() => listCard(views[cur]())); box.replaceChildren(s.el); }); };
  cleanup(() => s?.dispose()); draw(); return h('div.fond', list, box);
}

// ---- Service ----
export function tirePanel() {
  const V = ['fl', 'fr', 'rl', 'rr'].map((p, i) => { const b = h('b'), s = h('small'); bind(['sim.tires', 'unit.press', 'sim.out'], () => { const t = (get('sim.tires') || [2.5, 2.5, 2.7, 2.7])[i], u = get('unit.press'); b.textContent = u === 'psi' ? Math.round(t * 14.504) : u === 'kPa' ? Math.round(t * 100) : t.toFixed(1).replace('.', ','); s.textContent = `${u} · ${Math.round(get('sim.out') + 12 + i % 2)} °C`; }); return h('span.' + p, b, s); });
  return h('div.tirep', h('div.car', carSprite('top', 236, 520)), V);
}
function service(ctx) {
  const oil = h('div.oil', svg('<path d="M20 60h70v-16h60v16h70l100-46 20 24-82 74v76H140L90 128H20z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><rect x="152" y="96" width="118" height="78" fill="#ffffff30"/><rect x="152" y="118" width="118" height="56" fill="#e9b23a"/><path d="M286 98h26M286 172h26" stroke="currentColor" stroke-width="4"/><text x="322" y="106" font-size="22" fill="currentColor">max</text><text x="322" y="180" font-size="22" fill="currentColor">min</text>', '0 0 380 210'), h('p', 'Ölstand in Ordnung'), h('small', 'Gemessen bei betriebswarmem Motor auf ebener Fläche'));
  return twoCol([['tires', 'Reifendruck', 'tire'], ['service', 'Service & Wartung', 'wrench'], ['oil', 'Ölstand', 'oil'], ['info', 'Fahrzeugdaten', 'info']], {
    tires: () => h('div', { style: 'height:579px;position:relative' }, tirePanel(), h('div', { style: 'position:absolute;right:24px;bottom:24px;width:330px;display:grid;gap:14px' }, pill('Reifendruck speichern', () => ctx.popup({ title: 'Reifendruck speichern?', text: 'Speichern Sie die Drücke nur, wenn alle vier Reifen den vorgeschriebenen Fülldruck haben.', actions: [{ label: 'Abbrechen' }, { label: 'Speichern', primary: true, fn: () => ctx.toast({ i: 'tire', t: 'Reifendruck gespeichert' }) }] }), 'navy'))),
    service: () => settingsList([['inf', 'Ölwechselservice', '12.400 km / 214 Tage'], ['inf', 'Inspektion', '27.400 km / 579 Tage'], ['inf', 'Bremsflüssigkeit', '579 Tage'], ['tgl', 'Wischer in Servicestellung', 'veh.wiperService'], ['act', 'Serviceintervall zurücksetzen', () => ctx.toast({ i: 'wrench', t: 'Zurücksetzen nur durch den Servicebetrieb' })], ['nav', 'Servicepartner suchen', () => ctx.open('nav', null, { search: true, q: 'Audi Zentrum' })], ['nav', 'Online-Pannenruf', () => ctx.open('roadside')]], ctx),
    oil: () => oil,
    info: () => settingsList([['inf', 'Modell', 'A5 Avant'], ['inf', 'Antrieb', { verbrenner: '2.0 TFSI quattro', phev: '2.0 TFSI e-hybrid quattro', elektro: 'Elektroantrieb (Simulation)' }[get('car.drive')]], ['inf', 'Lack', COLORS[get('car.color')][0]], ['inf', 'Fahrzeug-Identnr.', 'SIM‑ZZZ‑FU‑000000'], ['inf', 'Kilometerstand', Math.round(get('sim.odo')).toLocaleString('de-DE') + ' km']], ctx),
  });
}

const more = ctx => listCard(settingsList([
  ['sec', 'Fahrzeug öffnen'], ['seg', 'Entriegeln', 'veh.unlock', { opts: ['Alle Türen', 'Fahrertür'] }], ['tgl', 'Automatisches Verriegeln', 'veh.autolock', { sub: 'Ab 15 km/h' }], ['tgl', 'Komfortschlüssel', 'veh.keyless'], ['tgl', 'Akustische Bestätigung', 'veh.horn'], ['tgl', 'Komfortöffnung der Fenster', 'veh.window'],
  ['tgl', 'Kindersicherung hinten', 'veh.child'], ['tgl', 'Gepäckraumklappe per Fußbewegung', 'veh.tailgate'], ['sld', 'Öffnungshöhe Gepäckraumklappe', 'veh.tailHeight', { min: 50, max: 100, step: 5, fmt: v => v + ' %' }],
  ['sec', 'Spiegel, Wischer, Dach'], ['tgl', 'Außenspiegel anklappen', 'veh.fold'], ['tgl', 'Beifahrerspiegel beim Rückwärtsfahren absenken', 'veh.foldRev'], ['tgl', 'Regensensor', 'veh.wiper'], ['sld', 'Transparenz Panoramadach', 'veh.roof', { step: 10, fmt: v => v + ' %' }],
  ['sec', 'Sitze'], ['tgl', 'Ausstiegshilfe', 'veh.easyEntry'], ['sel', 'Massage', 'veh.seatMassage', { opts: ['Aus', 'Welle', 'Klopfen', 'Stretch', 'Entspannung', 'Schulter'] }], ['sld', 'Massagestärke', 'veh.massageStrength', { min: 1, max: 5 }],
  ['sec', 'Fahrdynamik'], ['seg', 'ESC', 'car.esc', { opts: [['an', 'Ein'], ['sport', 'Sport'], ['aus', 'Aus']] }], ['tgl', 'Anhängerbetrieb', 'sim.trailer'], ['nav', 'Klimatisierung', () => ctx.settings('Klima', () => APPS.climate.settings(ctx))], ['nav', 'Zentraldisplay reinigen', () => ctx.popup({ title: 'Display reinigen', text: 'Die Toucheingabe ist 15 Sekunden gesperrt.', timeout: 15000, actions: [] })],
], ctx));

// ---- myRS ----
function tempLayer(piv, T) {
  const col = v => new T.Color(['#1e8cff', '#22c43c', '#f2c21e', '#f03030'][v]); const o = get('sim.oil'); const lv = t => (t < 55 ? 0 : t < 105 ? 1 : t < 122 ? 2 : 3);
  const M = v => new T.MeshPhysicalMaterial({ color: col(v), emissive: col(v), emissiveIntensity: .55, roughness: .4 }); const add = (g, m, x, y, z, rx = 0, rz = 0) => { const me = new T.Mesh(g, m); me.position.set(x, y, z); me.rotation.set(rx, 0, rz); piv.add(me); };
  const e = M(lv(o)), g = M(lv(o - 12)), b = M(lv(o - 25)), br = M(lv(60 + (get('sim.brakeT') || 0)));
  add(new T.BoxGeometry(.52, .34, .46), e, -1.42, .55, 0); add(new T.BoxGeometry(.06, .34, .92), e, -2.05, .50, 0); add(new T.CylinderGeometry(.13, .09, .75, 20), g, -.80, .42, 0, 0, Math.PI / 2); add(new T.CylinderGeometry(.03, .03, 1.5, 12), g, .25, .40, 0, 0, Math.PI / 2); add(new T.SphereGeometry(.15, 20, 14), b, 1.32, .40, 0);
  if (get('car.drive') !== 'verbrenner') for (let i = 0; i < 5; i++) add(new T.BoxGeometry(.14, .16, .86), b, 1.62 + i * .13 - .2, .62, 0);
  for (const [x, z] of [[-1.545, .74], [-1.545, -.74], [1.355, .74], [1.355, -.74]]) add(new T.CylinderGeometry(.18, .18, .05, 28), br, x, .352, z, Math.PI / 2);
}
function myRS(ctx) {
  let page = 0; const box = h('div', { style: 'position:absolute;inset:0' }), title = h('div.sub');
  const P = [['Temperaturmonitor', () => { const c = carHero(1000, 540, { view: 'iso', ghost: 1, shadow: true, extra: tempLayer }); bind(['sim.oil'], () => c.draw()); return h('div', h('div.herow', c), h('div.tscale', ['Überhitzt', 'Heiß', 'Warm', 'Kalt'].map(t => h('span', t)), h('i'))); }],
    ['Maximale G-Werte', () => { const p = svg('', '0 0 560 560', 'gm'); const R = [84, 168, 252]; bind('sim.gmax', () => { const g = get('sim.gmax'); const pts = g.map((v, i) => { const a = i * Math.PI / 4 - Math.PI / 2; return `${280 + Math.cos(a) * v * 168},${280 + Math.sin(a) * v * 168}`; }).join(' '); p.innerHTML = `${R.map((r, i) => `<circle cx="280" cy="280" r="${r}" fill="none" stroke="#fff" stroke-width="3" stroke-opacity="${.95 - i * .06}"/>`).join('')}<polygon points="${pts}" fill="#d3122cbb"/><g font-size="24" fill="#fff" text-anchor="middle" font-weight="600"><text x="26" y="289">1,5</text><text x="112" y="289">1</text><text x="196" y="289" fill="#ffb9c2">0,5</text></g><circle r="9" cx="${280 + get('sim.ay') * 168}" cy="${280 + get('sim.ax') * 168}" fill="#fff"/>`; }); return h('div', h('div.gmw', carSprite('top', 236, 520, { color: '#26282c', exposure: .6 }), p), pill('Werte zurücksetzen', () => set('sim.gmax', Array(8).fill(.05)), 'gres')); }],
    ['Reifendruck und -temperatur', () => h('div', { style: 'height:560px;position:relative' }, tirePanel())],
    ['Leistung', () => { const mk = (l, u, key, f) => { const b = h('b'), a = svg('', '0 0 240 240'); bind(['sim.rpm', 'sim.power', 'sim.throttle'], () => { const [v, p] = f(); b.textContent = v; const L = 2 * Math.PI * 100 * .75; a.innerHTML = `<circle cx="120" cy="120" r="100" fill="none" stroke="#ffffff2a" stroke-width="16" stroke-dasharray="${L} 999" transform="rotate(135 120 120)"/><circle cx="120" cy="120" r="100" fill="none" stroke="#f5123f" stroke-width="16" stroke-dasharray="${L * p} 999" transform="rotate(135 120 120)"/>`; }); return h('div.pw', a, b, h('small', u), h('span', l)); }; return h('div.pws', mk('Leistung', '%', 0, () => [Math.max(0, Math.round(get('sim.power'))), Math.max(0, get('sim.power')) / 100]), mk('Drehmoment', '%', 0, () => { const v = Math.round(Math.max(0, get('sim.throttle') * 100)); return [v, v / 100]; }), mk('Ladedruck', 'bar', 0, () => { const v = Math.max(0, get('sim.throttle') * Math.min(1, get('sim.rpm') / 2600) * 1.6); return [v.toFixed(1).replace('.', ','), v / 1.6]; })); }]];
  let s; const draw = () => { title.textContent = P[page][0]; s?.dispose(); import('../ui.js').then(({ scope }) => { s?.dispose(); s = scope(P[page][1]); box.replaceChildren(s.el); }); }; cleanup(() => s?.dispose()); draw();
  const mv = d => () => { page = (page + d + P.length) % P.length; draw(); };
  return h('div.rsv', box, title, roundBtn('chevL', mv(-1), 'l'), roundBtn('chev', mv(1), 'r'));
}

// ---- Offroad ----
export function offroad(ctx) {
  const car = carHero(620, 420, { view: 'rear', rotate: false, shadow: false, color: undefined }); const roll = h('span.deg'), pitch = h('span.deg'), arcs = svg('', '0 0 700 520', 'arcs'), info = h('div.oinfo');
  const lv = h('div.lvl', ico('suspension'), h('small', 'MAX'), ...['hoch', 'normal', 'tief'].map(l => { const b = h('button', { type: 'button', 'aria-label': l }, h('i')); bind('car.level', () => b.classList.toggle('on', get('car.level') === l)); return tap(b, () => { set('car.level', l); ctx.toast({ i: 'suspension', t: 'Fahrwerk', s: `Niveau: ${l}` }); }); }), h('small', 'MIN'));
  bind(['sim.roll', 'sim.pitch'], () => { const r = get('sim.roll'), p = get('sim.pitch'); roll.textContent = Math.round(Math.abs(r)) + '°'; pitch.textContent = Math.round(Math.abs(p)) + '°'; car.style.transform = `rotate(${r}deg)`; arcs.innerHTML = `<path d="M150 440A230 230 0 0 1 150 80M550 80A230 230 0 0 1 550 440" fill="none" stroke="#07080c" stroke-width="7" stroke-linecap="round"/><path d="M40 260h620" stroke="#fff" stroke-width="3" stroke-opacity=".85" transform="rotate(${r} 350 260)"/><path d="M350 60v400" stroke="#07080c" stroke-width="5"/><path d="M328 ${260 + p * 6}h44" stroke="#fff" stroke-width="4"/>`; });
  bind(['nav.pos', 'nav.heading', 'sim.alt'], () => { const [lo, la] = get('nav.pos'), d = v => { const a = Math.abs(v), g = Math.floor(a), m = (a - g) * 60; return `${g}°${Math.floor(m)}'${((m % 1) * 60).toFixed(1)}`; }; const hd = Math.round(get('nav.heading')) % 360; info.replaceChildren(h('span', ico('mountain'), Math.round(get('sim.alt')) + ' m'), h('span', ico('compass'), `${hd}° ${['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(hd / 45) % 8]}`), h('span', `${d(la)} N | ${d(lo)} E`)); });
  const st = h('div.osteer', ['VL', 'VR', 'HL', 'HR'].map((n, i) => { const v = h('b'); bind('sim.steer', () => { v.textContent = (i < 2 ? Math.round(get('sim.steer') * 32) : Math.round(-get('sim.steer') * 3)) + '°'; }); return h('span', ico('carSmall'), v); }));
  return h('div.offr', lv, h('div.ocar', arcs, car, h('div.dl', roll), h('div.dr', pitch)), st, info);
}

register('vehicle', {
  label: 'Fahrzeug', icon: 'vehicle', gear: ctx => ctx.settings('Einstellungen', () => APPS.settings.pages.sim.defs(ctx).slice(1, 5)),
  tabs: [{ id: 'ads', label: 'Audi drive select', render: driveSelect }, { id: 'myrs', label: 'myRS', show: () => get('car.variant') === 'rs', node: () => h('span.rsm', 'my', h('i.rsl', h('b', 'RS'))), render: myRS }, { id: 'offroad', label: 'Offroad', show: () => get('car.variant') === 'allroad', render: offroad }, { id: 'displays', label: 'Displays', render: displays }, { id: 'licht', label: 'Licht', render: light }, { id: 'service', label: 'Service', render: service }, { id: 'mehr', label: 'Mehr', render: more }],
});
delete APPS.vehicle.gear;
register('offroad', { label: 'Offroad', launch: ctx => { set('car.variant', 'allroad'); ctx.open('vehicle', 'offroad'); } });
