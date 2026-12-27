// Navigation: Vollbildkarte, Kopfzeile mit Ankunft, Routenleiste, Suche, Zieldetails, Einstellungen.
import { register, APPS } from '../registry.js';
import { get, set, patch, fire, on } from '../store.js';
import { h, ico, tap, hold, bind, row, scroller, roundBtn, pill, settingsList, svg, scope, cleanup, fmtKm, fmtDur, every, clock, now, drag, slot, icoBtn } from '../ui.js';
import { createMap, attribution } from '../map.js';
import { search, nearby, CATS, preview, start, stop, reroute, addStop, placeAt, geometry, socAt } from '../nav-engine.js';
import { chargingPrefs } from './settings.js';
import { keys } from '../keyboard.js';

const W = 'fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"';
const HEAD = (x, y, r) => `<path d="M-13 10 0-8 13 10" transform="translate(${x} ${y}) rotate(${r})" ${W}/>`;
const SH = { straight: `<path d="M50 92V16" ${W}/>` + HEAD(50, 18, 0), right: `<path d="M34 92V52q0-14 14-14h34" ${W}/>` + HEAD(80, 38, 90), left: `<path d="M66 92V52q0-14-14-14H18" ${W}/>` + HEAD(20, 38, -90), 'slight right': `<path d="M38 92V60L68 24" ${W}/>` + HEAD(67, 25, 40), 'slight left': `<path d="M62 92V60L32 24" ${W}/>` + HEAD(33, 25, -40), 'sharp right': `<path d="M32 92V26l36 36" ${W}/>` + HEAD(66, 60, 135), 'sharp left': `<path d="M68 92V26L32 62" ${W}/>` + HEAD(34, 60, -135), uturn: `<path d="M70 92V40a21 21 0 0 0-42 0v26" ${W}/>` + HEAD(28, 66, 180) };
export function arrow(n, cls = '') {
  if (!n) return svg(SH.straight, '0 0 100 100', cls); if (n.type === 'arrive') return svg('<path d="M30 92V14M30 16h46v36H30" ' + W.replace('"9"', '"6"') + '/><path d="M30 16h12v9H30zM53 16h12v9H53zM42 25h11v9H42zM65 25h11v9H65zM30 34h12v9H30zM53 34h12v9H53zM42 43h11v9H42zM65 43h11v9H65z" fill="currentColor"/>', '0 0 100 100', cls);
  if (/round|rotary/.test(n.type)) { const a = { right: 90, 'slight right': 45, straight: 0, 'slight left': -45, left: -90, 'sharp right': 135, 'sharp left': -135, uturn: -170 }[n.mod] ?? 0; const r = 21, t = a * Math.PI / 180, x = 50 + Math.sin(t) * r, y = 46 - Math.cos(t) * r, X = 50 + Math.sin(t) * 40, Y = 46 - Math.cos(t) * 40; const big = a < 0 || a === 0 ? (180 - a > 180 ? 1 : 0) : 0; return svg(`<circle cx="50" cy="46" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".32" stroke-width="8"/><path d="M50 94V67A${r} ${r} 0 ${big} 0 ${x} ${y}L${X} ${Y}" ${W.replace('"9"', '"8"')}/>` + HEAD(X, Y, a) + (n.exit ? `<text x="50" y="54" text-anchor="middle" font-size="23" font-weight="700" fill="currentColor">${n.exit}</text>` : ''), '0 0 100 100', cls); }
  return svg(SH[n.mod] || SH.straight, '0 0 100 100', cls);
}
export function lanes(n) { if (!n?.lanes || n.m > 1600) return null; return h('div.lanes', n.lanes.map(l => h('span' + (l.v ? '.v' : ''), arrow({ mod: (l.d || []).find(x => x === n.mod) || l.d?.[0]?.replace('none', 'straight') || 'straight' })))); }
export const batIcon = p => svg(`<rect x="3" y="14" width="38" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M44 20v8" stroke="currentColor" stroke-width="3"/><rect x="6.500" y="17.500" width="${31 * p / 100}" height="13" rx="1.500" fill="currentColor"/>`);
export const flagIcon = (c = '') => svg('<path d="M9 44V6M9 7h32v23H9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M9 7h8v6H9zM25 7h8v6h-8zM17 13h8v6h-8zM33 13h8v6h-8zM9 19h8v6H9zM25 19h8v6h-8zM17 25h8v5h-8zM33 25h8v5h-8z" fill="currentColor"/>', '0 0 48 48', c);
const KI = k => (k === 'charge' ? 'charge' : k === 'pin' ? 'pin' : k);

const MENU = {
  main: ['Navigation', (ctx, go) => [['seg', 'Kartenansicht', 'nav.map', { opts: [['satellit', 'Satellit'], ['dunkel', 'Dunkel'], ['hell', 'Hell']] }], ['seg', 'Kartenausrichtung', 'nav.orient', { opts: [['3D', '3D'], ['2D Fahrt', '2D Fahrt'], ['2D Nord', '2D Nord']] }], ['tgl', 'Verkehr', 'nav.traffic'], ['tgl', 'Sonderziele', 'nav.poi'], ['tgl', '3D-Gebäude', 'nav.buildings'], ['tgl', 'Autozoom', 'nav.autozoom'], ['nav', 'Routenoptionen', go('route')], ['nav', 'Ansagen', go('voice')], ['nav', 'Ladeplanung', go('charge')], ['nav', 'Präferenzen für Ladenetze', go('nets')], ['nav', 'Ziele verwalten', go('dest')], ['tgl', 'Fahrsimulation bei Routenstart', 'nav.autodrive', { sub: 'Nachbau-Funktion: Das Fahrzeug folgt der Route von selbst' }], ['seg', 'Zeitraffer der Fahrsimulation', 'sim.warp', { opts: [[1, '1×'], [2, '2×'], [4, '4×'], [8, '8×']] }]]],
  route: ['Routenoptionen', () => [['seg', 'Routenart', 'nav.routeType', { opts: [['schnell', 'Schnell'], ['kurz', 'Kurz'], ['effizient', 'Effizient']] }], ['tgl', 'Autobahnen vermeiden', 'nav.avoidMotorway', { sub: 'Bevorzugt die Alternative mit dem kleinsten Autobahnanteil' }], ['tgl', 'Mautstraßen vermeiden', 'nav.avoidToll'], ['tgl', 'Fähren vermeiden', 'nav.avoidFerry'], ['tgl', 'Vignettenpflichtige Straßen vermeiden', 'nav.avoidVignette'], ['act', 'Route neu berechnen', () => fire('nav', { c: 'reroute' })]]],
  voice: ['Ansagen', () => [['seg', 'Sprachansagen', 'nav.voice', { opts: ['Aus', 'Kompakt', 'Vollständig'] }], ['sld', 'Lautstärke', 'snd.navVol', {}]]],
  charge: ['Ladeplanung', () => [['tgl', 'Ladestopps automatisch planen', 'nav.chargePlan', { sub: 'Bei Elektrofahrzeugen' }], ['sld', 'Ladezustand am Ziel', 'nav.arriveSoc', { min: 5, max: 80, step: 5, fmt: v => v + ' %' }], ['tgl', 'Batterie zum Ladestopp vortemperieren', 'chg.precond']]],
  nets: ['Präferenzen für Ladenetze', () => chargingPrefs()],
  dest: ['Ziele verwalten', (ctx) => [['act', 'Heimatadresse', () => ctx.navSearch({ setAs: 'home' }), { sub: get('nav.home')?.name || 'Nicht festgelegt', icon: 'home' }], ['act', 'Arbeitsadresse', () => ctx.navSearch({ setAs: 'work' }), { sub: get('nav.work')?.name || 'Nicht festgelegt', icon: 'work' }], ['act', 'Letzte Ziele löschen', () => { set('nav.last', []); ctx.toast({ i: 'trash', t: 'Letzte Ziele gelöscht' }); }], ['act', 'Favoriten löschen', () => { set('nav.favs', []); ctx.toast({ i: 'trash', t: 'Favoriten gelöscht' }); }]]],
};

function render(ctx, params) {
  const pax = ctx.display !== 'mmi'; const box = h('div.map'), over = h('div.nov'); const root = h('div.navapp' + (pax ? '.pax' : ''), box, over);
  const center = pill([ico('nav'), 'Zentrieren'], () => map.follow(true), 'navy.cen'), scaleN = h('b'), scaleB = h('div.rnd.dark.scl', scaleN, h('i'));
  const map = createMap(box, { pad: { l: 60, t: 300 }, onfollow: v => { center.style.display = v ? 'none' : ''; }, onzoom: m => { const la = m.getCenter().lat, mpp = 78271.5 * Math.cos(la * Math.PI / 180) / 2 ** m.getZoom(); const t = mpp * 60, p = 10 ** Math.floor(Math.log10(t)), v = [1, 2, 5, 10].map(x => x * p).reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)); scaleN.textContent = v >= 1000 ? v / 1000 + ' km' : v + ' m'; scaleB.lastChild.style.width = Math.max(18, Math.min(56, v / mpp)) + 'px'; }, ontap: (pos, f) => { if (panel) return; if (get('nav.preview')) return; if (f) detail({ name: f.properties['name:de'] || f.properties.name || 'Sonderziel', sub: '', pos: f.geometry.coordinates, kind: 'pin' }); } });
  center.style.display = 'none';
  hold(box, e => { const m = map.map; if (!m) return; const r = box.getBoundingClientRect(), k = r.width / box.offsetWidth; const q = m.unproject([(e.clientX - r.left) / k, (e.clientY - r.top) / k]); placeAt([q.lng, q.lat]).then(detail); }, 700);
  // Kopfzeile
  const head = h('div.nhd'), side = h('div.nsd'); over.append(head, side);
  const drawHead = () => {
    const i = get('nav.info'), a = get('nav.active') && i; head.classList.toggle('idle', !a); side.style.display = a ? '' : 'none';
    if (!a) { head.replaceChildren(tap(h('button.sp', { type: 'button' }, ico('search'), h('span', 'Suche')), () => openSearch())); return; }
    if (!head._a) head.replaceChildren(icoBtn('search', () => openSearch(), 'mg', 'Suche'), tap(h('button.eta', { type: 'button' }, h('span', flagIcon(), h('b')), h('small')), overview), h('span.bt'), icoBtn(flagX(), () => fire('nav', { c: 'stop' }), 'fx', 'Zielführung beenden'));
    head._a = 1; head.querySelector('.eta b').textContent = i.time; head.querySelector('.eta small').textContent = `${i.eta} · ${i.dist}`; head.querySelector('.eta b').style.color = i.delay > 4 ? '#ff9a1f' : ''; const b = head.querySelector('.bt'); b.replaceChildren(...(i.soc == null ? [ico('fuel'), Math.round(get('sim.fuel') * 100) + ' %'] : [batIcon(i.soc), i.soc + ' %']));
  };
  bind(['nav.active', 'nav.info'], () => { if (!get('nav.active')) head._a = 0; drawHead(); });
  let wasOn = get('nav.active'); bind('nav.active', () => { const a = get('nav.active'); if (a && !wasOn) map.follow(true); wasOn = a; });
  // Routenleiste
  const line = h('div.rl'), man = h('div.rm'), nx = h('div.nx'); side.append(line, nx, man);
  bind(['nav.info', 'nav.stops', 'nav.side', 'nav.active'], () => {
    const i = get('nav.info'); if (!get('nav.active') || !i) return; const op = get('nav.side'); side.classList.toggle('min', !op);
    man.replaceChildren(arrow(i.next, 'ar'), h('b', i.next.dist), h('i', ico('chevL')));
    const L = lanes(i.next); nx.replaceChildren(h('span', i.next.type === 'arrive' ? i.next.street : i.next.street || ''), L || (i.after ? h('small', 'dann ', arrow(i.after)) : ''));
    if (!op) return line.replaceChildren(); const p = get('nav.prog');
    const it = [...get('nav.stops').filter(s => s.m > p).map(s => ({ m: s.m - p, i: KI(s.kind), t: s.name, s })), ...(get('nav.jams') || []).filter(j => j.b > p).map(j => ({ m: Math.max(0, j.a - p), i: 'warn', t: j.t, c: 'w' }))].sort((a, b) => b.m - a.m).slice(-4);
    line.replaceChildren(h('i.ln'), h('span.fl', flagIcon()), h('div.its', it.map(x => tap(h('div.it' + (x.c ? '.' + x.c : ''), ico(x.i), h('span', h('small', x.t), 'in ' + fmtKm(x.m))), () => (x.s ? detail(x.s) : ctx.toast({ i: 'warn', t: x.t, s: `in ${fmtKm(x.m)}` }))))), h('span.cr', svg('<path d="M24 5 40 42 24 33 8 42z" fill="#fff"/>')));
  });
  tap(man, () => set('nav.side', !get('nav.side')));
  function overview() { const g = geometry(); if (g) map.fit(g.c); ctxPanel('list'); }
  // Knoepfe rechts
  const comp = roundBtn(svg('<path d="M24 5 31 24H17z" fill="#ff3b4e"/><path d="M24 43 17 24h14z" fill="#fff"/>'), () => { const o = ['3D', '2D Fahrt', '2D Nord']; set('nav.orient', o[(o.indexOf(get('nav.orient')) + 1) % 3]); map.follow(true); ctx.toast({ i: 'compass', t: 'Kartenausrichtung', s: get('nav.orient'), ms: 1800 }); }, 'dark');
  const rot = () => { const b = map.map?.getBearing() || 0; comp.firstChild.style.transform = `rotate(${-b}deg)`; }; every(200, rot);
  const mute = roundBtn('navSound', () => { set('nav.mute', !get('nav.mute')); ctx.toast({ i: get('nav.mute') ? 'navMute' : 'navSound', t: get('nav.mute') ? 'Ansagen stumm' : 'Ansagen ein', ms: 1600 }); }, 'dark'); bind('nav.mute', () => mute.replaceChildren(ico(get('nav.mute') ? 'navMute' : 'navSound')));
  const cat = roundBtn(get('car.drive') === 'verbrenner' ? 'fuel' : 'charge', () => openSearch({ q: get('car.drive') === 'verbrenner' ? 'Tankstellen' : 'Ladestationen' }), 'dark');
  over.append(h('div.nbt', comp, roundBtn('gear', () => ctxPanel('main'), 'dark')), h('div.nbv', cat, mute, roundBtn('plus', () => map.zoom(.7), 'dark'), roundBtn('minus', () => map.zoom(-.7), 'dark')), scaleB, center, attribution());
  const lim = h('div.nlim'); over.append(lim); bind(['sim.limit', 'sim.speed', 'as.signs', 'sim.src'], () => { const l = get('sim.limit'), on = get('sim.src') !== 'aus' && l !== null; lim.style.display = get('as.signs') && on ? '' : 'none'; lim.textContent = l || ''; lim.classList.toggle('frei', !l); lim.classList.toggle('ov', l && get('sim.speed') > l + 5); });
  bind('nav.off', () => { let e = over.querySelector('.noff'); if (get('nav.off') && !e) over.append(h('div.noff', ico('globe'), 'Keine Datenverbindung')); else if (!get('nav.off')) e?.remove(); });

  // ---- Fenster rechts ----
  let panel = null; const closePanel = () => { panel?.dispose(); panel?.el.remove(); panel = null; };
  cleanup(closePanel); ctx.navSearch = o => { closePanel(); openSearch(o); };
  function sheet(title, body, { onback, cls = '' } = {}) { closePanel(); panel = scope(() => h('div.npan' + cls, h('div.h', icoBtn('close', () => { closePanel(); if (get('nav.preview')) { patch({ 'nav.preview': null, 'nav.alts': null }); map.follow(true); } }, '', 'Schließen'), onback && icoBtn('back', onback, '', 'Zurück'), h('b', title)), h('div.c', scroller(body(), { cls: 'inlist' })))); over.append(panel.el); }
  function ctxPanel(id, from) { if (id === 'list') return routeList(); const [t, f] = MENU[id]; sheet(t, () => settingsList(f(ctx, x => () => ctxPanel(x, id)), ctx), { onback: from && (() => ctxPanel(from)) }); }
  function routeList() { const r = get('nav.route'); if (!r) return; const p = get('nav.prog'); sheet('Routenliste', () => h('div.list', r.steps.filter(s => s.m > p && s.type !== 'depart' && !/^exit/.test(s.type)).slice(0, 60).map(s => { const e = row(s.type === 'arrive' ? s.stop || get('nav.dest').name : s.dest || [s.ref, s.name].filter(Boolean).join(' ') || 'Weiter', { icon: arrow(s), sub: 'in ' + fmtKm(s.m - p) }); return e; }), row('Route neu berechnen', { icon: 'route', tap: () => { fire('nav', { c: 'reroute' }); closePanel(); } }), row('Zielführung beenden', { icon: 'close', tap: () => { fire('nav', { c: 'stop' }); closePanel(); map.follow(true); } }))); }
  // Zieldetails
  function detail(d) {
    const fav = () => get('nav.favs').some(x => x.name === d.name); map.map?.easeTo({ center: d.pos, zoom: Math.max(14.5, map.map.getZoom()), pitch: 0, duration: 700 }); map.follow(false);
    sheet(d.name, () => { const f = row('Favorit', { icon: fav() ? 'starF' : 'star', tap: () => { set('nav.favs', fav() ? get('nav.favs').filter(x => x.name !== d.name) : [...get('nav.favs'), { name: d.name, sub: d.sub, pos: d.pos, kind: d.kind }]); detail(d); } }); return h('div', h('div.nd', h('p', d.sub || ''), h('small', d.m != null ? fmtKm(d.m) + ' entfernt' : '')), h('div.na', pill([ico('nav'), 'Route'], () => plan(d), 'navy.wide'), get('nav.active') && pill([ico('plus'), 'Zwischenziel'], () => { closePanel(); fire('nav', { c: 'addStop', a: d }); map.follow(true); }, 'wide')), h('div.list', f, row('Als Zuhause speichern', { icon: 'home', tap: () => { set('nav.home', { name: d.name, sub: d.sub, pos: d.pos }); ctx.toast({ i: 'home', t: 'Heimatadresse gespeichert' }); } }), row('In der Nähe suchen', { icon: 'search', tap: () => { closePanel(); openSearch({ near: d.pos }); } }))); });
  }
  // Routenvorschau mit Alternativen
  async function plan(d, stops) { sheet(d.name, () => h('div.empty', h('div.sp4', h('i'), h('i'), h('i'), h('i')), 'Route wird berechnet …')); await preview(d, stops); showPlan(); }
  function showPlan() {
    const pv = get('nav.preview'); if (!pv) return closePanel(); if (pv.err) return sheet(pv.dest.name, () => h('div', h('div.empty', { style: 'height:260px' }, pv.err), h('div.na', pill('Erneut versuchen', () => plan(pv.dest, pv.stops), 'navy.wide'))));
    const L = ['Empfohlen', 'Alternative 1', 'Alternative 2', 'Alternative 3'];
    sheet(pv.dest.name, () => h('div', h('div.list', get('nav.alts').map((r, i) => { const soc = get('car.drive') !== 'elektro' ? null : Math.max(0, Math.round(pv.stops.some(s => s.kind === 'charge') ? 80 - (r.dist - (r.legM[pv.stops.length - 1] || 0)) / 1000 * .22 : socAt(r.dist))); const e = tap(h('div.row.big.rt', h('span.row-t', h('b', fmtDur(r.time), h('em', fmtKm(r.dist))), h('small', `${L[i]} · Ankunft ${clock(new Date(+now() + r.time * 1000))}`), h('small', r.via)), soc != null && h('span.row-r', h('span.sc', batIcon(soc), soc + ' %'))), () => { set('nav.preview', { ...get('nav.preview'), sel: i }); }); bind('nav.preview', () => e.classList.toggle('sel', get('nav.preview')?.sel === i)); return e; }), pv.stops.map((s, i) => row(s.name, { icon: KI(s.kind), sub: s.auto ? 'Automatisch geplanter Ladestopp' : 'Zwischenziel', right: icoBtn('close', e => { e.stopPropagation(); plan(pv.dest, pv.stops.filter((_, j) => j !== i)); }) }))), h('div.na', pill('Zielführung starten', () => { start(get('nav.preview').sel); closePanel(); map.follow(true); }, 'white.wide'), pill([ico('plus'), 'Zwischenziel'], () => { closePanel(); openSearch({ stopFor: pv }); }, 'wide'))));
  }
  bind('nav.preview', () => { if (!get('nav.preview') && panel?.el.querySelector('.rt')) closePanel(); }, false);

  // ---- Suche ----
  function openSearch(o = {}) {
    closePanel(); let q = o.q || '', tab = 'last', t = 0, seq = 0; panel = scope(() => {
      const out = h('span'), res = h('div'), cats = h('div.cats', CATS.map(c => tap(h('button', { type: 'button' }, ico(c[2]), c[1]), () => { q = c[1]; upd(); run(true); }))), kb = keys({ onkey: c => { q += c; upd(); run(); }, ondel: () => { q = q.slice(0, -1); upd(); run(); }, onok: () => { el.classList.remove('typ'); run(true); }, okLabel: 'Suchen' });
      const upd = () => { out.textContent = q || (o.setAs ? { home: 'Heimatadresse eingeben', work: 'Arbeitsadresse eingeben' }[o.setAs] : o.stopFor ? 'Zwischenziel suchen' : 'Wohin möchten Sie fahren?'); out.classList.toggle('ph', !q); };
      const pick = d => { if (o.setAs) { set('nav.' + o.setAs, { name: d.name, sub: d.sub, pos: d.pos }); ctx.toast({ i: o.setAs, t: 'Adresse gespeichert', s: d.name }); return closePanel(); } if (o.stopFor) return plan(o.stopFor.dest, [...o.stopFor.stops, d]); closePanel(); detail(d); };
      const R = d => row(d.name, { icon: KI(d.kind || 'pin'), sub: d.sub, right: d.m != null && h('span.val', fmtKm(d.m)), tap: () => pick(d) });
      const tabs = h('div.tb', [['last', 'Letzte Ziele'], ['fav', 'Favoriten'], ['con', 'Kontakte']].map(([k, l]) => { const b = tap(h('button', { type: 'button' }, l), () => { tab = k; q = ''; upd(); idle(); }); b._k = k; return b; }));
      const idle = () => { [...tabs.children].forEach(b => b.classList.toggle('on', b._k === tab)); const l = tab === 'last' ? get('nav.last') : tab === 'fav' ? [...(get('nav.home') ? [{ ...get('nav.home'), kind: 'home' }] : []), ...(get('nav.work') ? [{ ...get('nav.work'), kind: 'work' }] : []), ...get('nav.favs')] : []; res.replaceChildren(l.length ? h('div.list', l.map(R)) : h('div.empty', { style: 'height:200px' }, { last: 'Noch keine letzten Ziele', fav: 'Noch keine Favoriten', con: 'Keine Kontakte mit Adresse' }[tab])); };
      const run = (now) => { clearTimeout(t); if (!q.trim()) return idle(); [...tabs.children].forEach(b => b.classList.remove('on')); t = setTimeout(async () => { const me = ++seq; if (now) res.replaceChildren(h('div.empty', { style: 'height:200px' }, 'Suche läuft …')); const c = CATS.find(x => x[1] === q); const l = c && o.near ? await nearby(c[0], o.near) : await search(q); if (me !== seq || !panel) return; res.replaceChildren(l.length ? h('div.list', l.map(R)) : h('div.empty', { style: 'height:200px' }, search.offline ? 'Keine Datenverbindung zur Online-Suche' : 'Keine Treffer')); }, now ? 0 : 380); };
      const kd = e => { if (e.key === 'Enter') { el.classList.remove('typ'); run(true); } else if (e.key === 'Escape') closePanel(); else if (e.key === 'Backspace') { q = q.slice(0, -1); upd(); run(); } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { q += e.key; upd(); run(); } else return; e.preventDefault(); e.stopImmediatePropagation(); }; addEventListener('keydown', kd, true); cleanup(() => removeEventListener('keydown', kd, true));
      const el = h('div.nsr' + (q ? '' : '.typ'), h('div.sh', icoBtn('back', () => { closePanel(); if (o.stopFor) showPlan(); }, '', 'Zurück'), tap(h('div.sf', ico('search'), out, h('i.cur')), () => el.classList.add('typ')), icoBtn('mic', () => { closePanel(); ctx.open('assistant'); }, '', 'Sprache'), icoBtn('close', () => { q = ''; upd(); idle(); el.classList.add('typ'); }, '', 'Löschen')), cats, h('div.sb', tabs, scroller(res, { cls: 'inlist' })), h('div.sk', kb));
      const sc = el.querySelector('.scr-in'); sc.addEventListener('scroll', () => { if (sc.scrollTop > 20) el.classList.remove('typ'); }, { passive: true }); upd(); q ? run(true) : idle(); return el;
    }); over.append(panel.el);
  }
  if (params?.search) openSearch(params); if (params?.dest) detail(params.dest); if (get('nav.preview')?.sel != null) showPlan(); if (params?.menu) ctxPanel(params.menu);
  const drv = on('nav.alts', () => { if (get('nav.preview')?.sel != null && !panel) showPlan(); }, false); cleanup(drv);
  return root;
}
const flagX = () => svg('<path d="M9 44V6M9 7h32v23H9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M18 11l14 15M32 11 18 26" stroke="#ff3148" stroke-width="4.500" stroke-linecap="round"/>');
register('nav', { label: 'Navigation', icon: 'nav', full: render, arrow });
