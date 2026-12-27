// Gemeinsame Bedienteile der Buehnen: Lenkradtasten, Pedale, Waehlhebel.
import { get, set, patch, fire } from './store.js';
import { h, ico, tap, repeat } from './ui.js';
import { cmd } from './media.js';
const vol = d => patch({ 'snd.mute': false, 'snd.vol': Math.max(0, Math.min(100, get('snd.vol') + d)) });
const W = c => fire('wheel', c, true);
/** Tastenfelder des Lenkrads: links Ansicht und Fahrassistenz, rechts Medien und Telefon */
export function wheelPads() {
  const B = (c, l, fn, rp) => { const b = h('button', { type: 'button', 'aria-label': l }, c); return rp ? repeat(b, fn) : tap(b, fn); };
  const L = h('div.pwp.l', B('VIEW', 'Ansicht', () => W('view')), B(ico('chevU'), 'Kachel links zurück', () => W('left-')), B(ico('acc'), 'Fahrassistent', () => fire('car', 'acc')), B(ico('minus'), 'Tempo verringern', () => fire('car', 'set-'), true), B('OK', 'Bestätigen', () => W('left+')), B(ico('plus'), 'Tempo erhöhen', () => fire('car', 'set+'), true), B(ico('chevD'), 'Kachel links vor', () => W('left+')));
  const R = h('div.pwp.r', B(ico('wheelHeat'), 'Lenkradheizung', () => set('climate.wheel', get('climate.wheel') ? 0 : 3)), B(ico('vol'), 'Lauter', () => vol(2), true), B(ico('mic'), 'Sprachassistent', () => fire('open', ['assistant', null, { listen: true }])), B(ico('prev'), 'Vorheriger Titel', () => cmd('prev')), B(ico('mute'), 'Stumm', () => set('snd.mute', !get('snd.mute'))), B(ico('next'), 'Nächster Titel', () => cmd('next')), B('✱', 'Favorit', () => W('right+')), B(ico('minus'), 'Leiser', () => vol(-2), true), B(ico('phone'), 'Telefon', () => (get('phone.call')?.s === 'in' ? fire('phone', 'accept') : fire('open', ['phone'])))); return { L, R };
}
/** Pedal: Hoehe des Daumens = Pedalweg; mit side lenkt seitliches Ziehen */
export function pedal(k, label, { side = true, cls = 'hped' } = {}) {
  const b = h(`div.${cls}.${k}.noscroll`, { role: 'slider', 'aria-label': label, tabindex: 0 }, h('i'), h('span', label)); let id = null, x0 = 0, st = 0;
  const out = (v, s) => { b.classList.toggle('on', v > 0); b.style.setProperty('--v', v.toFixed(3)); fire('pedal', { k, v }); if (s !== st) { st = s; fire('pedal', { k: 'steer', v: s }); } };
  const mv = e => { const r = b.getBoundingClientRect(), v = Math.max(.12, Math.min(1, 1.04 - (e.clientY - r.top) / (r.height * .86))), dx = e.clientX - x0, s = !side || Math.abs(dx) < 9 ? 0 : Math.max(-1, Math.min(1, (dx - Math.sign(dx) * 9) / 46)); out(v, +s.toFixed(2)); };
  b.addEventListener('pointerdown', e => { if (id != null) return; id = e.pointerId; x0 = e.clientX; try { b.setPointerCapture(id); } catch { /* Zeiger schon weg */ } if (!get('sim.ign')) set('sim.ign', true); if (get('sim.src') !== 'manuell') patch({ 'sim.src': 'manuell', ...(get('sim.gear') === 'P' && k === 'thr' ? { 'sim.gear': 'D', 'sim.handbrake': false } : {}) }); mv(e); });
  b.addEventListener('pointermove', e => e.pointerId === id && mv(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (e.pointerId === id) { id = null; out(0, 0); } });
  b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); return b;
}
// Waehlhebel: P und R nur im Stand, sonst Hinweis wie im Fahrzeug
export function selectGear(v) { if ((v === 'P' || v === 'R') && get('sim.speed') > 4) return fire('vcmsg', { i: 'info', t: 'Zum Schalten Bremse treten und anhalten' }); const src = get('sim.src'); patch({ 'sim.gear': v, 'sim.handbrake': v === 'P', 'sim.hold': false, ...(v === 'P' && src === 'route' ? { 'sim.src': 'aus' } : v !== 'P' && (src === 'aus' || src === 'route' && v !== 'D') ? { 'sim.src': 'manuell' } : {}) }); }
