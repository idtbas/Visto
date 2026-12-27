// Laden / Energie, Abfahrtszeiten, Ladeort, Tipps.
import { register } from '../registry.js';
import { get, set, patch, fire } from '../store.js';
import { h, ico, tap, bind, row, settingsList, roundBtn, pill, drag, toggleEl, svg, segmented, cleanup } from '../ui.js';
import { listCard, notify } from '../shell.js';
import { carHero } from './vehicle.js';
import { carSprite } from '../car3d.js';
import { chargingPrefs, editText } from './settings.js';

const battLayer = (piv, T) => { const m = new T.MeshPhysicalMaterial({ color: '#7ae02c', emissive: '#6ad41c', emissiveIntensity: .8, roughness: .3 }); const g = get('car.drive') === 'elektro' ? [[0, .24, 0, 2.2, .12, 1.36]] : [0, 1, 2, 3].map(i => [1.55 + i * .16, .60, 0, .12, .16, .86]); for (const [x, y, z, a, b, c] of g) { const e = new T.Mesh(new T.BoxGeometry(a, b, c), m); e.position.set(x, y, z); piv.add(e); } };
function targetSlider(key, { label, icon, min = 20, max = 100, step = 10, cur }) {
  const v = h('span'), left = h('span.l'), fill = h('i.f'), fill2 = h('i.f2'), kn = h('i.k'), tr = h('div.tr.noscroll', h('i.b'), fill2, fill, kn);
  bind([key, 'sim.batt'], () => { const t = get(key), b = Math.round(get('sim.batt')); v.replaceChildren(`${label}: `, h('b', String(t)), h('small', ' %')); kn.style.left = t + '%'; if (cur) { left.replaceChildren(ico('batt2'), h('b', String(b)), h('small', ' %')); fill.style.width = b + '%'; fill2.style.left = b + '%'; fill2.style.width = Math.max(0, t - b) + '%'; } });
  const put = p => set(key, Math.max(min, Math.min(max, Math.round(p.x / p.w * 100 / step) * step))); drag(tr, { start: put, move: put });
  return h('div.tsl.card', h('div.h', left, h('span.r', icon && ico(icon), v)), tr);
}
function energy(ctx) {
  const phev = get('car.drive') === 'phev';
  const car = carHero(980, 440, { view: 'frontHigh', ghost: .85, extra: battLayer }), st = h('div.cst');
  bind(['chg.plugged', 'chg.charging', 'chg.power', 'sim.batt', 'chg.target', 'sim.erange'], () => {
    const p = get('chg.plugged'), c = get('chg.charging'), b = get('sim.batt'), t = get('chg.target'), kwh = get('car.drive') === 'elektro' ? 83 : 20.7; const h1 = c ? Math.max(0, (t - b) / 100 * kwh / Math.max(1, get('chg.power'))) : 0;
    st.replaceChildren(h('b', c ? `${get('chg.power').toFixed(get('chg.power') < 20 ? 1 : 0).replace('.', ',')} kW` : Math.round(get('sim.erange')) + ' km'), h('small', c ? `Fertig in ${h1 >= 1 ? Math.floor(h1) + ' h ' : ''}${Math.round(h1 % 1 * 60)} min` : p ? 'Ladevorgang beendet' : 'Elektrische Reichweite'));
  });
  const plug = pill('', () => { if (get('sim.speed') > 1) return ctx.toast({ i: 'plug', t: 'Nur im Stand möglich' }); if (!get('chg.plugged')) patch({ 'chg.plugged': true, 'chg.charging': get('sim.batt') < get('chg.target') }); else if (get('chg.charging')) patch({ 'chg.charging': false, 'chg.power': 0 }); else patch({ 'chg.plugged': false, 'chg.power': 0 }); }, 'plugb');
  bind(['chg.plugged', 'chg.charging'], () => plug.replaceChildren(ico('plug'), get('chg.charging') ? 'Laden stoppen' : get('chg.plugged') ? 'Stecker entriegeln' : 'Ladestecker verbinden'));
  const ev = phev ? tap(h('button.evb', { type: 'button' }), () => { const o = ['EV', 'Hybrid', 'Charge']; set('chg.ev', o[(o.indexOf(get('chg.ev')) + 1) % 3]); ctx.toast({ i: 'ev', t: { EV: 'EV-Modus', Hybrid: 'Hybrid-Modus', Charge: 'Ladung halten' }[get('chg.ev')], s: { EV: 'Rein elektrisches Fahren', Hybrid: 'Bestes Zusammenspiel beider Antriebe', Charge: 'Ladezustand wird für später reserviert' }[get('chg.ev')] }); }) : null;
  if (ev) bind('chg.ev', () => { ev.replaceChildren(ico('ev'), h('span', { EV: 'EV', Hybrid: 'HYBRID', Charge: 'HOLD' }[get('chg.ev')])); ev.classList.toggle('on', get('chg.ev') === 'EV'); });
  return h('div.nrg', h('div.herow', car), ev, st, h('div.sls', targetSlider('chg.target', { label: 'Ladeziel', icon: 'plug', cur: true }), phev ? targetSlider('chg.reserve', { label: 'Reserve elektr. Fahren', min: 0, max: 95, step: 5 }) : null), plug);
}
const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
function departures(ctx) {
  const box = h('div'); const upd = (i, o) => set('chg.dep', get('chg.dep').map((d, j) => (j === i ? { ...d, ...o } : d)));
  bind('chg.dep', () => box.replaceChildren(...get('chg.dep').map((d, i) => { const t = h('button.tgl' + (d.on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': d.on }, h('i', svg('<path d="M14 25l7 7 14-16"/>'))); tap(t, e => { e.stopPropagation(); upd(i, { on: !d.on }); }); return h('div.row.big.dep', h('b.tm', d.t), h('div.dys', DAYS.map((n, k) => tap(h('button' + (d.d.includes(k) ? '.on' : ''), { type: 'button' }, n), e => { e.stopPropagation(); upd(i, { d: d.d.includes(k) ? d.d.filter(x => x !== k) : [...d.d, k].sort() }); }))), tap(h('button.ib' + (d.clima ? '.on' : ''), { type: 'button', 'aria-label': 'Klimatisieren' }, ico('fan')), e => { e.stopPropagation(); upd(i, { clima: !d.clima }); }), tap(h('button.soc', { type: 'button' }, d.soc + ' %'), e => { e.stopPropagation(); upd(i, { soc: d.soc >= 100 ? 50 : d.soc + 10 }); }), t); })));
  box.addEventListener('click', e => { const tm = e.target.closest('.tm'); if (!tm) return; const i = [...box.children].indexOf(tm.parentNode); editText(ctx, 'Abfahrtszeit (Stunden:Minuten)', get('chg.dep')[i].t, v => { const m = v.match(/^(\d{1,2})[:.]?(\d{2})$/); if (m && +m[1] < 24 && +m[2] < 60) upd(i, { t: m[1].padStart(2, '0') + ':' + m[2] }); }); });
  return listCard(h('div', box, h('div.row', h('span.row-t', h('b', 'Klimatisierung zur Abfahrt'), h('small', 'Innenraum und Batterie werden vorkonditioniert')), toggleEl('chg.precond')), tap(h('div.row', h('span.row-t', h('b', '+ Neue Abfahrtszeit'))), () => set('chg.dep', [...get('chg.dep'), { t: '08:00', d: [0, 1, 2, 3, 4], on: false, clima: true, soc: 80 }]))));
}
function place(ctx) {
  const set1 = o => set('chg.home', { ...get('chg.home'), ...o }); const box = h('div');
  const times = ['20:00', '21:00', '22:00', '23:00', '00:00', '04:00', '05:00', '06:00', '07:00', '08:00'];
  bind('chg.home', () => { const c = get('chg.home'); box.replaceChildren(row('Bevorzugte Ladezeit', { sub: 'Günstige Zeiten zuerst nutzen', right: h('span.val', c.on ? 'Ein' : 'Aus'), tap: () => set1({ on: !c.on }) }), row('Beginn', { right: h('span.val', c.from), chev: true, tap: () => ctx.popup({ title: 'Beginn', items: times.map(t => ({ label: t, on: t === c.from, fn: () => set1({ from: t }) })) }) }), row('Ende', { right: h('span.val', c.to), chev: true, tap: () => ctx.popup({ title: 'Ende', items: times.map(t => ({ label: t, on: t === c.to, fn: () => set1({ to: t }) })) }) }), row('Ladeziel zu Hause', { right: h('span.val', c.target + ' %'), tap: () => set1({ target: c.target >= 100 ? 50 : c.target + 10 }) })); });
  return h('div.fond', h('div.card.fc', h('h4', ico('home'), 'Zuhause'), h('p', { style: 'font-size:23px;line-height:1.4' }, 'An gespeicherten Ladeorten gelten eigene Ladeziele und bevorzugte Ladezeiten.'), pill([ico('charge'), 'Ladestationen suchen'], () => ctx.open('nav', null, { search: true, q: 'Ladestation' }), 'navy'), pill('Präferenzen für Ladenetze', () => ctx.settings('Präferenzen für Ladenetze', () => chargingPrefs(ctx)))), h('div', { style: 'flex:1;position:relative' }, listCard(box)));
}
const TIPS = [
  ['Ladeleistung', () => { const c = carSprite('rear34', 330, 214, { color: '#17191e', exposure: 1.1 }); c.style.cssText += 'position:absolute;left:-60px;top:30px'; return h('div.tp', c, svg('<rect x="0" y="16" width="56" height="190" rx="4" fill="#1a1d26" stroke="#3a4052"/><path d="M12 16c0-22 32-22 32 0" fill="none" stroke="#e7eaf4" stroke-width="9"/><path d="M30 84 18 108h12l-6 20 18-28H30z" fill="#8be04a"/><path d="M0 160c-24 10-40-4-50-22" fill="none" stroke="#7b8296" stroke-width="4"/>', '-60 -10 130 220', 'st')); }, 'Die Ladeleistung hängt von Ladezustand, Batterietemperatur und Ladestation ab. Am schnellsten lädt die Batterie bei niedrigem Ladezustand und warmen Zellen. Planen Sie den Ladestopp über die Navigation, dann temperiert das Fahrzeug die Batterie rechtzeitig vor.'],
  ['Batterieschonung und Effizienz', () => h('div.tp', svg(`<defs><linearGradient id="tb" x2="0" y2="1"><stop stop-color="#5c8a2e"/><stop offset=".3" stop-color="#8fdc4d"/><stop offset="1" stop-color="#b6f07c"/></linearGradient></defs>${[0, 1, 2, 3].map(i => `<g transform="translate(${18 + i * 78} 40)"><path d="M12 0h46l12 12-6 130-10 12H14L2 142 0 12z" fill="#2c3245" stroke="#8a93ae" stroke-width="2"/>${i < 3 ? '<path d="M14 4h42l10 10-6 126-8 10H16L6 140 4 14z" fill="url(#tb)"/>' : '<path d="M14 4h14L18 150h-2L6 140 4 14z" fill="url(#tb)"/>'}</g>`).join('')}`, '0 0 340 230')), 'Für den Alltag empfiehlt sich ein Ladeziel von 80 %. Laden Sie nur vor langen Strecken auf 100 % und lassen Sie das Fahrzeug nicht längere Zeit voll geladen oder nahezu leer stehen.'],
  ['Rekuperation', () => { const c = carSprite('side', 760, 330, { color: '#15171b', exposure: 1.15 }); c.style.cssText += 'position:absolute;left:-94px;top:-14px'; return h('div.tp', c, svg('<path d="M10 196h140a66 66 0 0 0 28-126" fill="none" stroke="#9cf04a" stroke-width="7" stroke-linecap="round" style="filter:drop-shadow(0 0 7px #8be04a)"/>', '0 0 340 230', 'rg')); }, 'Beim Verzögern arbeitet der Elektromotor als Generator und speist Energie in die Batterie zurück. Mit den Wippen am Lenkrad stellen Sie die Schubrekuperation in Stufen ein, die automatische Rekuperation nutzt zusätzlich Streckendaten und Sensoren.'],
];
const tips = ctx => h('div.tips', TIPS.map(([t, art, txt]) => tap(h('div.tip', art(), h('span', t)), () => ctx.push(t, () => h('div.tipd', h('div.tip.xl', art()), h('p', txt), t === 'Rekuperation' ? h('div.card', { style: 'padding:26px;margin-top:30px' }, segmented('chg.recup', [[0, 'Stufe 0'], [1, 'Stufe 1'], [2, 'Stufe 2'], ['B', 'Fahrstufe B']])) : null)))));

register('charge', {
  label: 'Laden', icon: 'charge',
  gear: ctx => ctx.settings('Einstellungen', () => [['seg', 'AC-Ladestrom', 'chg.acLimit', { opts: ['Reduziert', 'Maximal'] }], ['tgl', 'Batterieschonendes Laden', 'chg.battCare', { sub: 'Begrenzt das Ladeziel auf 80 %' }], ['tgl', 'Stecker nach Ladeende entriegeln', 'chg.unlock'], ['tgl', 'Automatische Rekuperation', 'chg.autoRecup'], ['tgl', 'Ladestopps automatisch planen', 'nav.chargePlan'], ['nav', 'Präferenzen für Ladenetze', () => ctx.settings('Präferenzen für Ladenetze', () => chargingPrefs(ctx))]]),
  tabs: [{ id: 'energie', label: 'Laden', node: () => { const s = h('span'); bind('car.drive', () => { s.textContent = get('car.drive') === 'phev' ? 'Energie' : 'Laden'; }); return s; }, render: energy }, { id: 'zeiten', label: 'Abfahrtszeiten', render: departures }, { id: 'ort', label: 'Ladeort', render: place }, { id: 'tipps', label: 'Tipps', render: tips }],
});
