// Klimamenue: Luftverteilung, Ausstroemer, Fond, Luftqualitaet.
import { register } from '../registry.js';
import { get, set, patch, toggle } from '../store.js';
import { h, ico, tap, bind, row, toggleEl, segmented, settingsList, repeat, svg, slider } from '../ui.js';
import { listCard } from '../shell.js';
import { cycle, levels, setTemp, tempLabel } from '../climatebar.js';

const FLOWS = [['chest', 'fChest'], ['screen', 'fScreen'], ['wide', 'fWide'], ['face', 'fFace'], [null], ['feet', 'fFeet']];
function flowPanel(side) {
  const kf = 'climate.flow' + side, kn = 'climate.fan' + side; const order = side === 'L' ? FLOWS : [FLOWS[1], FLOWS[0], FLOWS[3], FLOWS[2], FLOWS[5], FLOWS[4]];
  const btn = ([id, i]) => { if (!id) return h('span'); const b = h('button', { type: 'button' }, ico(i)); if (side === 'R') b.firstChild.style.transform = 'scaleX(-1)'; bind(kf, () => b.classList.toggle('on', get(kf).includes(id))); return tap(b, () => { const c = get(kf); let n = c.includes(id) ? c.filter(x => x !== id) : [...c.filter(x => !(['chest', 'wide'].includes(id) && ['chest', 'wide'].includes(x))), id]; if (!n.length) n = [id]; patch({ [kf]: n, 'climate.auto': false, 'climate.on': true, ...(get('climate.sync') ? { 'climate.flowL': n, 'climate.flowR': n } : {}) }); }); };
  const auto = tap(h('button.au', { type: 'button' }, 'AUTO'), () => patch({ 'climate.auto': true, 'climate.on': true })); bind(['climate.auto', 'climate.on'], () => auto.classList.toggle('on', get('climate.auto') && get('climate.on')));
  const ch = d => () => { const v = Math.max(1, Math.min(7, get(kn) + d)); patch({ [kn]: v, 'climate.auto': false, 'climate.on': true, ...(get('climate.sync') ? { 'climate.fanL': v, 'climate.fanR': v } : {}) }); };
  const n = h('small'); bind([kn, 'climate.auto'], () => { n.textContent = get('climate.auto') ? '' : get(kn); });
  return h('div.flow.card', h('div.g', order.map(btn)), auto, h('div.fn', repeat(h('button', { type: 'button', 'aria-label': 'Gebläse weniger' }, '−'), ch(-1)), h('span', ico('fan'), n), repeat(h('button', { type: 'button', 'aria-label': 'Gebläse mehr' }, '+'), ch(1))));
}
const DASH = `<defs><linearGradient id="da" x2="0" y2="1"><stop stop-color="#5d6277"/><stop offset=".5" stop-color="#1b1e29"/><stop offset="1" stop-color="#0a0b10"/></linearGradient><linearGradient id="db" x2="0" y2="1"><stop stop-color="#9aa0b6" stop-opacity=".45"/><stop offset="1" stop-color="#9aa0b6" stop-opacity="0"/></linearGradient><radialGradient id="dc"><stop stop-color="#0a0b10"/><stop offset="1" stop-color="#0a0b10" stop-opacity="0"/></radialGradient></defs>
<path d="M120 118C230 30 640 24 770 112" fill="none" stroke="#c7ccdd" stroke-opacity=".5" stroke-width="2"/><path d="M445 34v60" stroke="#c7ccdd" stroke-opacity=".4" stroke-width="2"/><path d="M120 118 40 60M770 112l84-56" stroke="#c7ccdd" stroke-opacity=".3" stroke-width="2"/>
<path d="M78 150c40-34 120-42 170-44 200-8 440-8 560 34 22 8 26 40 18 60-110-24-250-20-376-14-130 6-260 4-372-2-14-8-14-24 0-34z" fill="url(#da)" stroke="#dfe3f2" stroke-opacity=".5" stroke-width="1.500"/>
<path d="M96 186c120 8 250 10 360 4 150-8 260-10 366 14l-4 40c-120-26-240-20-366-10-120 10-240 6-346-6z" fill="#14161f" stroke="#8c92aa" stroke-opacity=".4"/>
<path d="M130 128c110-16 230-14 330-10 40 2 66 18 70 54 2 14-6 20-20 20-130 6-260 6-376-2-14-2-20-12-18-30 1-16 4-30 14-32z" fill="#05060a" stroke="#fff" stroke-opacity=".28"/><path d="M590 132c70 2 130 10 170 24 8 14 8 24 2 34-50-10-100-14-160-14-14 0-18-10-18-22s0-22 6-22z" fill="#05060a" stroke="#fff" stroke-opacity=".22"/>
<path d="M100 214c118 10 250 10 356 2 140-10 260-10 362 12" fill="none" stroke="#eef1fb" stroke-opacity=".85" stroke-width="2.500"/>
<path d="M286 262c40 50 30 110-10 170h70c40-60 40-120 10-172zM566 256c-20 60 0 120 60 176h80c-70-60-90-110-80-170z" fill="url(#db)" opacity=".34"/>
<g stroke="#e9ecf8" fill="none"><ellipse cx="232" cy="196" rx="84" ry="88" stroke-width="11" stroke="#0a0b10"/><ellipse cx="232" cy="196" rx="84" ry="88" stroke-width="2" stroke-opacity=".8"/><ellipse cx="232" cy="196" rx="75" ry="79" stroke-width="1.500" stroke-opacity=".5"/><path d="M196 172h72l-10 46h-52z" fill="#12141c" stroke-opacity=".6"/><path d="M196 178l-34 6M268 178l34 6M208 218l-18 44M256 218l18 44" stroke-width="7" stroke-opacity=".5"/><g stroke-width="2.200"><circle cx="219" cy="190" r="6"/><circle cx="228" cy="190" r="6"/><circle cx="237" cy="190" r="6"/><circle cx="246" cy="190" r="6"/></g></g>`;
function front() {
  const V = [['l', 74, 146], ['cl', 318, 196], ['cr', 548, 196], ['r', 790, 226]];
  const vents = V.map(([id, x, y]) => { const b = h('button.vent', { type: 'button', style: `left:${x}px;top:${y}px`, 'aria-label': 'Ausströmer' }, ico('vent')); bind('climate.vents', () => b.classList.toggle('on', get('climate.vents').includes(id))); return tap(b, () => { const v = get('climate.vents'); set('climate.vents', v.includes(id) ? v.filter(x => x !== id) : [...v, id]); }); });
  const streams = h('div.streams'); bind(['climate.vents', 'climate.on', 'climate.fanL', 'climate.auto'], () => { streams.innerHTML = get('climate.on') ? V.filter(v => get('climate.vents').includes(v[0])).map(([, x, y]) => `<i style="left:${x}px;top:${y + 26}px;--s:${3.6 - get('climate.fanL') * .35}s"></i>`).join('') : ''; });
  const wheel = tap(h('button', { type: 'button', 'aria-label': 'Lenkradheizung' }, ico('wheelHeat'), levels('climate.wheel', 'h')), () => cycle('climate.wheel'));
  const max = tap(h('button', { type: 'button' }, 'A/C', h('br'), 'MAX'), () => { const v = !get('climate.acMax'); patch({ 'climate.acMax': v, ...(v ? { 'climate.ac': true, 'climate.on': true, 'climate.recirc': true } : { 'climate.recirc': false }) }); }); bind('climate.acMax', () => max.classList.toggle('on', get('climate.acMax')));
  const eco = tap(h('button', { type: 'button' }), () => toggle('climate.eco')); bind('climate.eco', () => { eco.textContent = get('climate.eco') ? 'Eco' : 'Comfort'; eco.classList.add('on'); });
  const off = tap(h('button', { type: 'button' }, 'OFF'), () => toggle('climate.on')); bind('climate.on', () => off.classList.toggle('on', !get('climate.on')));
  const sync = tap(h('button', { type: 'button' }, 'SYNC'), () => { const v = !get('climate.sync'); patch({ 'climate.sync': v, ...(v ? { 'climate.tempR': get('climate.tempL') } : {}) }); }); bind('climate.sync', () => sync.classList.toggle('on', get('climate.sync')));
  return h('div.klima', flowPanel('L'), h('div.dash', svg(DASH, '0 0 890 440'), streams, vents, h('div.kbar', wheel, max, eco, sync, off)), flowPanel('R'));
}
function rear() {
  const st = h('span'); bind(['climate.tempRear'], () => { st.replaceChildren(tempLabel('climate.tempRear')); });
  const ch = d => () => patch({ 'climate.tempRear': Math.max(15.5, Math.min(28.5, get('climate.tempRear') + d * .5)), 'climate.rearSync': false });
  const seat = (k, l) => { const b = h('button', { type: 'button' }, ico('seatHeat'), h('span', l), levels(k, 'h')); return tap(b, () => cycle(k)); };
  return h('div.fond', h('div.card.fc', h('h4', 'Temperatur Fond'), h('div.ft', repeat(h('button.cm', { type: 'button', 'aria-label': 'kälter' }), ch(-1)), h('span.t', tempLabel('climate.tempRear')), repeat(h('button.hp', { type: 'button', 'aria-label': 'wärmer' }), ch(1))), h('div.fs', seat('climate.rearSeatL', 'Links'), seat('climate.rearSeatR', 'Rechts'))),
    h('div', { style: 'flex:1;position:relative' }, listCard(settingsList([['tgl', 'Klimatisierung Fond', 'climate.rearOn'], ['tgl', 'Mit Fahrerseite synchronisieren', 'climate.rearSync', { onchange: v => v && set('climate.tempRear', get('climate.tempL')) }], ['tgl', 'Bedienung im Fond sperren', 'climate.rearLock'], ['tgl', 'Seitenscheiben hinten verriegeln', 'veh.child']], {}))));
}
export const airIndex = () => Math.max(1, Math.round(9 - (get('climate.airAuto') ? 4 : 0) - (get('climate.ionizer') ? 3 : 0) + (get('climate.recirc') ? 0 : 2)));
function air() {
  const vi = h('b'), va = h('b'); bind(['climate.airAuto', 'climate.ionizer', 'climate.recirc'], () => { vi.textContent = airIndex(); va.textContent = '18'; });
  return h('div.fond', h('div.card.fc', h('h4', 'Luftqualität'), h('div.aq', h('div', h('small', 'Innenraum'), vi, h('em', 'PM 2,5 µg/m³')), h('div', h('small', 'Außen'), va, h('em', 'PM 2,5 µg/m³'))), h('div.aqb', h('i'))),
    h('div', { style: 'flex:1;position:relative' }, listCard(settingsList([['tgl', 'Automatische Luftreinigung', 'climate.airAuto', { sub: 'Feinstaubfilter und Umluft nach Sensorwert' }], ['tgl', 'Ionisator', 'climate.ionizer'], ['seg', 'Beduftung', 'climate.fragrance', { opts: ['Aus', 'Sommerbrise', 'Alpenwald'] }], ['act', 'Innenraum jetzt reinigen', () => { set('climate.recirc', true); }, { icon: 'air' }]], {}))));
}
const settings = ctx => [
  ['seg', 'AUTO-Klimaprofil', 'climate.profile', { opts: ['Sanft', 'Mittel', 'Intensiv'] }], ['tgl', 'Temperaturen synchronisieren', 'climate.sync'], ['tgl', 'Automatische Umluftschaltung', 'climate.airAuto'], ['tgl', 'Sonnenstandsgeführte Regelung', 'climate.solar'],
  ['tgl', 'Automatische Sitzheizung', 'climate.autoSeat'], ['tgl', 'Automatische Lenkradheizung', 'climate.autoWheel'], ['sec', 'Standklimatisierung'], ['tgl', 'Standklimatisierung', 'climate.standby'],
  ['sel', 'Abfahrtszeit', 'climate.standbyTime', { opts: ['06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00', '16:00', '17:00', '18:00'], show: ['climate.standby', v => v] }], ['stp', 'Zieltemperatur', 'climate.standbyTemp', { min: 16, max: 28, step: .5, fmt: v => v.toFixed(1).replace('.', ',') + ' °C', show: ['climate.standby', v => v] }],
];
register('climate', {
  label: 'Klima', icon: 'climate', search: false, settings, gear: ctx => ctx.settings('Klima', () => settings(ctx)),
  tabs: [{ id: 'klima', label: 'Klima', render: front }, { id: 'fond', label: 'Fond', render: rear }, { id: 'luft', label: 'Luftqualität', node: () => { const e = h('em'); bind(['climate.airAuto', 'climate.ionizer', 'climate.recirc'], () => { e.textContent = airIndex(); }); return h('span', 'Luftqualität ', e); }, render: air }],
});
