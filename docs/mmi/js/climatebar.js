// Dauerhaft sichtbare Klimaleiste unter dem MMI-Panel. Positionen aus entzerrten Fotos.
import { get, set, patch, toggle } from './store.js';
import { h, ico, tap, hold, repeat, bind, temp } from './ui.js';

export const levels = (key, cls) => { const el = h('span.lv.' + cls, h('i'), h('i'), h('i')); bind(key, () => { const v = get(key); el.style.visibility = v ? '' : 'hidden'; [...el.children].forEach((c, i) => c.classList.toggle('on', i < v)); }); return el; };
export const cycle = key => set(key, (get(key) + 3) % 4);   // 0 -> 3 -> 2 -> 1 -> 0, wie im Fahrzeug
export function setTemp(side, d) {
  const F = get('unit.temp') === '°F', k = side === 'L' ? 'climate.tempL' : 'climate.tempR';
  const v = Math.max(15.5, Math.min(28.5, +(get(k) + d * (F ? 5 / 9 : .5)).toFixed(3))); const vv = F ? v : Math.round(v * 2) / 2;
  if (side === 'L') patch(get('climate.sync') ? { 'climate.tempL': vv, 'climate.tempR': vv, ...(get('climate.rearSync') ? { 'climate.tempRear': vv } : {}) } : { 'climate.tempL': vv });
  else patch({ 'climate.tempR': vv, 'climate.sync': false });
  if (!get('climate.on')) set('climate.on', true);
}
export function tempLabel(key) {
  const el = h('span.t');
  bind([key, 'unit.temp'], () => {
    const v = get(key), F = get('unit.temp') === '°F';
    el.classList.toggle('hl', v < 16 || v > 28);
    if (v < 16) el.replaceChildren(h('b', 'LO')); else if (v > 28) el.replaceChildren(h('b', 'HI'));
    else if (F) el.replaceChildren(h('b', String(temp(v))), h('u', '°F'));
    else { const [a, b] = v.toFixed(1).split('.'); el.replaceChildren(h('b', a), h('i', '.' + b), h('u', '°C')); }
  });
  return el;
}

export function climateBar(shell) {
  const B = (x, content, fn, cls = '') => { const b = h('button' + (cls ? '.' + cls : ''), { type: 'button', style: `left:${x}px` }, content); return fn ? tap(b, fn) : b; };
  const off = B(173, 'OFF', () => toggle('climate.on')); bind('climate.on', () => off.classList.toggle('on-dot', !get('climate.on')));
  const rec = B(281, ico('recirc'), () => toggle('climate.recirc'), 'x'); rec.classList.add('ulx'); bind('climate.recirc', () => rec.classList.toggle('on-dot', get('climate.recirc')));
  const shL = B(414, [ico('seatHeat'), levels('climate.seatL', 'h')], () => cycle('climate.seatL')), svL = B(523, [ico('seatVent'), levels('climate.ventL', 'c')], () => cycle('climate.ventL'));
  const shR = B(1866, [ico('seatHeat'), levels('climate.seatR', 'h')], () => cycle('climate.seatR')), svR = B(1755, [ico('seatVent'), levels('climate.ventR', 'c')], () => cycle('climate.ventR'));
  shR.firstChild.style.transform = svR.firstChild.style.transform = 'scaleX(-1)';
  const auto = B(913, null, () => { if (!get('climate.auto')) patch({ 'climate.auto': true, 'climate.on': true, 'climate.defrost': false }); else { const o = ['Sanft', 'Mittel', 'Intensiv']; set('climate.profile', o[(o.indexOf(get('climate.profile')) + 1) % 3]); } }, 'ul');
  bind(['climate.auto', 'climate.profile', 'climate.on'], () => { const a = get('climate.auto') && get('climate.on'); auto.replaceChildren('AUTO', h('small', get('climate.profile'))); auto.classList.toggle('on', a); });
  const ac = B(1022, null, () => { if (get('climate.acMax')) patch({ 'climate.acMax': false }); else patch({ 'climate.ac': !get('climate.ac'), 'climate.on': true }); }, 'ul');
  bind(['climate.ac', 'climate.acMax', 'climate.on'], () => { ac.replaceChildren('A/C', get('climate.acMax') ? h('small', 'MAX') : ''); ac.classList.toggle('on', get('climate.ac') && get('climate.on')); });
  const fan = B(1137, null, () => shell.toggleClimate());
  const drawFan = () => {
    const st = !get('climate.on') ? 'OFF' : get('climate.eco') ? 'Eco' : !get('climate.ac') ? 'A/C OFF' : !get('climate.auto') ? 'Manuell' : '';
    fan.replaceChildren(...(shell.climateOpen() ? [ico('close')] : [st && h('small.up', st), ico('fan'), h('small', 'Menü')].filter(Boolean)));
  };
  bind(['climate.on', 'climate.eco', 'climate.ac', 'climate.auto'], drawFan); shell.onClimate = drawFan;
  const df = B(1252, [ico('defrost'), h('small', 'MAX')], () => { const v = !get('climate.defrost'); patch({ 'climate.defrost': v, ...(v ? { 'climate.on': true, 'climate.recirc': false } : {}) }); });
  df.classList.add('ul'); bind('climate.defrost', () => df.classList.toggle('on', get('climate.defrost')));
  const rr = B(1360, ico('rear'), () => toggle('climate.rear')); rr.classList.add('ul'); bind('climate.rear', () => rr.classList.toggle('on', get('climate.rear')));
  const T = (x, side, key) => { const w = h('button', { type: 'button', style: `left:${x}px;min-width:120px` }, tempLabel(key)); return tap(w, () => { if (side === 'R') toggle('climate.sync'); }); };
  const tL = T(727, 'L', 'climate.tempL'), tR = T(1566, 'R', 'climate.tempR');
  const step = (x, side, d) => { const b = h('button.' + (d < 0 ? 'cold' : 'hot'), { type: 'button', style: `left:${x}px`, 'aria-label': d < 0 ? 'kälter' : 'wärmer' }); return repeat(b, () => setTemp(side, d)); };
  const cR = step(1456, 'R', -1), hR = step(1659, 'R', 1);
  bind(['climate.sync', 'climate.on'], () => [cR, tR, hR].forEach(e => e.classList.toggle('dimmed', get('climate.sync') || !get('climate.on'))));
  const cL = step(617, 'L', -1), hL = step(819, 'L', 1); bind('climate.on', () => [cL, tL, hL].forEach(e => e.classList.toggle('dimmed', !get('climate.on'))));
  hold(shL, () => shell.ctx.open('climate', 'klima'));
  return h('div.clim', off, rec, shL, svL, cL, tL, hL, auto, ac, fan, df, rr, cR, tR, hR, svR, shR);
}
