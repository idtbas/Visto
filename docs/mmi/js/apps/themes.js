import { register } from '../registry.js';
import { get, set, patch } from '../store.js';
import { h, tap, bind, scroller, segmented, svg, ico } from '../ui.js';
const T = [['Vektor', 'theme-blau', 'Blaue Flächen, helle Karten'], ['Graphit', 'theme-graphit', 'Neutral und zurückhaltend'], ['Warmton', 'theme-warm', 'Warme, weiche Töne'], ['RS', 'theme-rs', 'Rot und Schwarz für RS-Modelle']];
const SB = ['Lichtspur', 'Ringe', 'Uhr', 'Minimal', 'Schwarz'];
register('themes', { label: 'Themes', icon: 'themes', tabs: [
  { id: 'th', label: 'Designs', render: () => scroller(h('div.thg', T.map(([n, c, s]) => { const b = tap(h('button', { type: 'button' }, h('span.pv.' + c, h('i'), h('i'), h('i'), h('i')), h('b', n), h('small', s)), () => set('theme', n)); bind('theme', () => b.classList.toggle('on', get('theme') === n)); return b; }))) },
  { id: 'sb', label: 'Standby', render: ctx => h('div.thg.s5', SB.map(n => { const b = tap(h('button', { type: 'button' }, h('span.pv.sb-' + n.toLowerCase()), h('b', n), h('small', n === 'Uhr' ? 'Analoge Uhr' : n === 'Schwarz' ? 'Display bleibt dunkel' : n === 'Minimal' ? 'Nur Uhrzeit' : 'Animiert')), () => { set('disp.standby', n); ctx.toast({ i: 'dispOff', t: 'Standby-Design: ' + n, s: 'Über „Display aus“ ansehen', tap: () => set('disp.off', true) }); }); bind('disp.standby', () => b.classList.toggle('on', get('disp.standby') === n)); return b; })) }] }); void segmented; void svg; void ico; void patch;
