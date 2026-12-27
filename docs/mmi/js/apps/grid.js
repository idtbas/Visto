// App-Uebersicht: 5 Spalten, Ordner, Bearbeiten per langem Druck.
import { register, APPS } from '../registry.js';
import { get, set } from '../store.js';
import { h, tap, hold, bind, scroller, ico, pill, scaleOf } from '../ui.js';
import { appIcon, carplayIcon, androidAutoIcon } from '../icons.js';
import { storeApp } from './store-data.js';

const NAMES = { nav: 'Navigation', radio: 'Radio', phone: 'Telefon', aa: 'Android Auto', carplay: 'Apple CarPlay', charge: 'Laden', vehicle: 'Fahrzeug', assist: 'Fahrerassistenz', legal: 'Rechtliches', folder: 'Audi eigene Apps', manual: 'Online-Bordbuch', search: 'Suche', settings: 'Einstellungen', experience: 'Erlebniswelt', store: 'Store', media: 'Medien', dashcam: 'Dashcam', parking: 'Parkassistent', adx: 'Audi driving experience', offroad: 'Offroad', themes: 'Themes', roadside: 'Online-Pannenruf', access: 'Barrierefreiheit', weather: 'Wetter', climate: 'Klima' };
export const appName = id => NAMES[id] || storeApp(id)?.name || APPS[id]?.label || id;
export function tile(id) {
  if (id === 'carplay') return h('span.tile.cpt', carplayIcon());
  if (id === 'aa') return h('span.tile.none', androidAutoIcon());
  if (id === 'folder') return h('span.tile.fold', h('span', appIcon('roadside')), h('span', appIcon('dashcam')), h('span', appIcon('manual')));
  const s = storeApp(id); if (s) return h('span.tile', { style: `background:${s.bg}` }, h('b', { style: `font-size:${s.glyph.length > 2 ? 34 : 52}px;color:${s.fg || '#fff'};font-weight:750;letter-spacing:-.02em` }, s.glyph));
  return h('span.tile', appIcon(id));
}
const FOLDER = ['roadside', 'dashcam', 'manual'];

register('grid', {
  label: 'Apps', icon: 'grid',
  full(ctx) {
    const grid = h('div.apps'), done = pill('Fertig', () => edit(false), 'edbar'); done.style.display = 'none';
    let editing = false, moved = false;
    const list = () => { const all = [...get('grid.order'), ...get('store.installed')]; const out = [...new Set(all)].filter(id => (APPS[id] || id === 'folder' || storeApp(id))); return ctx.display === 'pax' ? out.filter(i => !['aa', 'carplay', 'charge', 'assist', 'folder', 'parking', 'offroad', 'climate'].includes(i)) : out; };
    const edit = v => { editing = v; grid.classList.toggle('edit', v); done.style.display = v ? '' : 'none'; };
    const draw = () => {
      grid.replaceChildren(...list().map(id => {
        const el = h('button.app', { type: 'button' }, tile(id), h('span', { html: appName(id).replace(/^(Audi driving) /, '$1<br>').replace(/^(Audi eigene) /, '$1 ') }));
        el._id = id;
        if (storeApp(id)) el.append(tap(h('span.rm', ico('close')), e => { e.stopPropagation(); set('store.installed', get('store.installed').filter(x => x !== id)); }));
        tap(el, () => { if (editing) return; if (id === 'folder') return ctx.popup({ title: 'Audi eigene Apps', body: close => h('div', { style: 'display:flex;gap:40px;padding:16px 10px 6px' }, FOLDER.map(f => tap(h('button.app', { type: 'button', style: 'width:210px' }, tile(f), appName(f)), () => { close(); ctx.open(f); }))) }); if (storeApp(id)) return ctx.open('extapp', null, id); ctx.open(id); });
        hold(el, () => edit(true), 700);
        return el;
      }));
    };
    // Umsortieren
    grid.addEventListener('pointerdown', e => {
      const a = e.target.closest('.app'); if (!editing || !a || e.target.closest('.rm')) return; e.preventDefault();
      const host = ctx.host, k = scaleOf(host), r = host.getBoundingClientRect(); const g = h('div.ghost', a.querySelector('.tile').cloneNode(true)); host.append(g); a.classList.add('drag'); moved = false;
      const mv = ev => { moved = true; g.style.left = (ev.clientX - r.left) / k + 'px'; g.style.top = (ev.clientY - r.top) / k + 'px'; const o = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest?.('.app')).find(x => x && x !== a && grid.contains(x)); if (o) { const c = [...grid.children]; c.indexOf(o) > c.indexOf(a) ? o.after(a) : o.before(a); } };
      const up = () => { g.remove(); a.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (moved) { const ids = [...grid.children].map(x => x._id); const inst = get('store.installed'); set('grid.order', [...new Set([...ids, ...get('grid.order')])].filter(x => !inst.includes(x) || ids.includes(x))); } };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); mv(e);
    });
    bind(['store.installed'], draw);
    const s = scroller(grid); return h('div.gridwrap', s, done);
  },
});
