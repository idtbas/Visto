// Beifahrerdisplay: eigene Leiste, App-Raster 5 x 2, Privacy-Modus, digitales Dekor.
import { get, set, on } from './store.js';
import { h, ico, tap } from './ui.js';
import { createShell } from './shell.js';
import { standby } from './standby.js';
export function mountPassenger(panel, opt = {}) {
  const act = { headphone: ctx => ctx.popup({ title: 'Bluetooth-Kopfhörer', items: [{ label: 'Kopfhörer verbunden', icon: 'headset', on: get('pax.headphone'), fn: () => { set('pax.headphone', !get('pax.headphone')); ctx.toast({ i: 'headset', t: get('pax.headphone') ? 'Ton auf Kopfhörer' : 'Ton auf Lautsprecher' }); } }, { label: 'Neues Gerät suchen', icon: 'bt', fn: () => ctx.toast({ i: 'bt', t: 'Kein Gerät gefunden', s: 'Die Kopplung ist in diesem Nachbau simuliert.' }) }] }), off: ctx => ctx.popup({ title: 'Beifahrerdisplay', items: [{ label: 'Display ausschalten', icon: 'dispOff', fn: () => set('pax.off', true) }, { label: 'Digitales Dekor', icon: 'theme', fn: () => set('pax.decor', true) }, { label: 'Privacy-Modus', icon: 'privacy', on: get('pax.privacy'), fn: () => set('pax.privacy', !get('pax.privacy')) }] }) };
  const shell = createShell({ display: 'pax', host: panel, statusColumn: false, railItems: () => ['home', 'nav', 'radio', 'phone', 'grid', 'headphone', 'off'], onRail: (id, ctx) => (act[id] ? (act[id](ctx), true) : false) }); shell.climateOpen = () => false; shell.onClimate = () => {};
  const p = tap(h('button.ppv', { type: 'button', 'aria-label': 'Privacy-Modus' }, ico('privacy')), () => set('pax.privacy', !get('pax.privacy'))); panel.append(p); on('pax.privacy', () => p.classList.toggle('on', get('pax.privacy'))); standby(panel, 'pax.off', { decor: 'pax.decor' }); shell.start(opt.app || 'grid', opt.tab); return shell;
}
