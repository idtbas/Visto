// Telefonzustand (Simulation): ein Gespraech, optional ein zweites gehaltenes; Klingeln, Anrufliste.
import { get, set, patch, onEvent, fire } from './store.js';
import { clock } from './ui.js';
import { gong, beep, cmd, say } from './media.js';
import { numberOf } from './contacts.js';
let t1, t2, was = false;
const log = (n, t) => set('phone.log', [{ n, t, w: 'Heute, ' + clock() }, ...get('phone.log')].slice(0, 40));
function dial(n) {
  if (!get('phone.connected')) return fire('toast', { i: 'phone', t: 'Kein Telefon verbunden' }); if (get('phone.call')) return;
  was = get('media.playing'); if (was) cmd('pause'); patch({ 'phone.call': { n, num: numberOf(n), s: 'dial', t: Date.now() }, 'phone.muted': false }); log(n, 'out'); fire('open', ['phone', 'call']);
  const ring = () => { if (get('phone.call')?.s === 'dial') { beep(425, .8, .035); t1 = setTimeout(ring, 2600); } }; ring(); t2 = setTimeout(() => { const c = get('phone.call'); if (c?.s === 'dial') set('phone.call', { ...c, s: 'on', t: Date.now() }); }, 4200);
}
function incoming(n) { if (get('phone.call')) return; was = get('media.playing'); if (was) cmd('pause'); patch({ 'phone.call': { n, num: numberOf(n), s: 'in', t: Date.now() }, 'phone.muted': false }); const ring = () => { if (get('phone.call')?.s === 'in') { if (get('phone.ring')) gong('call'); t1 = setTimeout(ring, 2400); } }; ring(); t2 = setTimeout(() => { if (get('phone.call')?.s === 'in') end(true); }, 26000); }
function accept() { const c = get('phone.call'); if (c?.s === 'in') { log(c.n, 'in'); clearTimeout(t2); set('phone.call', { ...c, s: 'on', t: Date.now() }); } }
function end(missed) { const c = get('phone.call'); clearTimeout(t1); clearTimeout(t2); if (!c) return; if (c.s === 'in') log(c.n, missed === true ? 'miss' : 'in'); set('phone.call', null); beep(480, .12, .04); if (was) cmd('play'); was = false; }
export function initPhone() { onEvent('call', dial); onEvent('phone', c => ({ accept, end, hang: end })[c]?.()); onEvent('ringin', incoming); void say; }
