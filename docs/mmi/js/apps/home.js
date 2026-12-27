// Startbildschirm: drei frei belegbare Kacheln pro Seite, mehrere Seiten.
import { register, APPS } from '../registry.js';
import { get, set, toggle, fire } from '../store.js';
import { h, ico, tap, hold, bind, scroller, toggleEl, row, clock, ampm, now, every, mmss, initials, icoBtn, svg, cleanup, fmtDur, esc, drag, segmented } from '../ui.js';
import { cmd, coverSvg } from '../media.js';
import { carSprite } from '../car3d.js';
import { DRIVE_MODES, driveLabel } from '../vehicle-data.js';

export function cover(cls = '') {
  const el = h('div.cov' + (cls ? '.' + cls : ''));
  bind(['media.cover', 'media.coverUrl'], () => {
    const u = get('media.coverUrl'); el.innerHTML = coverSvg(get('media.cover'));
    if (u) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => { if (get('media.coverUrl') === u && im.naturalWidth > 40) { im.style.objectFit = 'contain'; im.style.background = '#fff'; el.replaceChildren(im); } }; im.src = u; }
  });
  return el;
}
export const SRC_ICON = { usb: 'usb', files: 'folder', radio: 'radio', bt: 'bt' };
export const SOURCES = [['usb', 'USB – Demo-Mediathek', 'usb'], ['files', 'Eigene Dateien', 'folder'], ['radio', 'Radio', 'radio'], ['bt', 'Bluetooth-Audio', 'bt']];
export function sourcePill(ctx) {
  const el = h('button.src', { type: 'button', 'aria-label': 'Quelle' });
  bind('media.source', () => el.replaceChildren(ico(SRC_ICON[get('media.source')] || 'note'), ico('tri')));
  return tap(el, () => ctx.popup({ title: 'Quelle', items: SOURCES.map(([id, l, i]) => ({ label: l, icon: i, on: get('media.source') === id, fn: () => { if (id === 'files') return ctx.open('media', 'files'); if (id === 'bt') { if (!get('phone.connected')) return ctx.toast({ i: 'bt', t: 'Kein Gerät verbunden' }); } cmd('source', id); } })) }));
}
export function progress(cls = '') {
  const b = h('b'), el = h('div.prog.noscroll' + (cls ? '.' + cls : ''), h('i'), b);
  bind(['media.pos', 'media.dur'], () => { const d = get('media.dur'); b.style.width = d ? Math.min(100, get('media.pos') / d * 100) + '%' : '0'; });
  const go = p => { const d = get('media.dur'); if (d) set('media.pos', Math.max(0, Math.min(1, p.x / p.w)) * d); };
  drag(el, { start: go, move: go, end: () => cmd('seek', get('media.pos')) });
  return el;
}
export const playBtn = (cls = '') => { const b = h('button' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': 'Wiedergabe' }); bind('media.playing', () => b.replaceChildren(ico(get('media.playing') ? 'pause' : 'play'))); return tap(b, () => cmd('toggle')); };

// ---- Kacheln ----
export const WIDGETS = {
  phone: { label: 'Telefon Favoriten', icon: 'phone', app: 'phone', render(ctx) {
    let tab = 'fav'; const body = h('div', { style: 'flex:1;min-height:0' });
    const b1 = tap(h('button', { type: 'button', 'aria-label': 'Anrufliste' }, ico('handset')), e => { e.stopPropagation(); tab = 'log'; draw(); }), b2 = tap(h('button', { type: 'button', 'aria-label': 'Favoriten' }, ico('star')), e => { e.stopPropagation(); tab = 'fav'; draw(); });
    const draw = () => {
      b1.classList.toggle('on', tab === 'log'); b2.classList.toggle('on', tab === 'fav');
      const items = tab === 'fav' ? get('phone.favs').map(n => row(n, { icon: h('span.av', initials(n)), tap: e => { e.stopPropagation(); fire('call', n); } }))
        : get('phone.log').map(l => row(l.n, { sub: l.w, icon: ico(l.t === 'in' ? 'callIn' : l.t === 'out' ? 'callOut' : 'callMiss'), tap: e => { e.stopPropagation(); fire('call', l.n); } }));
      body.replaceChildren(h('div', { style: 'height:100%;overflow-y:auto;scrollbar-width:none;padding-top:86px' }, items));
    };
    bind(['phone.favs', 'phone.log'], draw);
    const src = tap(h('button.src', { type: 'button', 'aria-label': 'Telefon' }, ico('phone'), ico('tri')), e => { e.stopPropagation(); ctx.open('phone', 'geraete'); });
    return h('div.wid.card.fv', h('span', { style: 'position:absolute;left:30px;top:28px' }, h('span', { style: 'display:block;width:30px' }, svg('<path d="M12 5c-4 2-7 5-6 9 3 14 14 25 28 28 4 1 7-2 9-6l-9-8-6 4c-5-2-9-6-11-11l4-6z" fill="currentColor"/>'))), src, body, h('div.half', b1, b2));
  } },
  clock: { label: 'Uhr', icon: 'clock', app: 'settings', render() {
    const b = h('b'); every(1000, () => { const t = now(); b.replaceChildren(clock(t), ampm(t) && h('small', ampm(t)) || ''); });
    return h('div.wid.w-clock', b);
  } },
  media: { label: 'Medien', icon: 'note', app: 'media', render(ctx) {
    const t = h('h4'), a = h('p'); bind(['media.title', 'media.artist'], () => { t.textContent = get('media.title'); a.textContent = get('media.artist'); });
    const el = h('div.wid.card.mw', t, a, cover(), progress(), h('div.foot', icoBtn('prev', e => { e.stopPropagation(); cmd('prev'); }, '', 'Zurück'), playBtn('ib'), icoBtn('next', e => { e.stopPropagation(); cmd('next'); }, '', 'Weiter')), sourcePill(ctx));
    el.addEventListener('click', e => { if (!e.target.closest('button,.prog')) ctx.open(get('media.source') === 'radio' ? 'radio' : 'media'); }); return el;
  } },
  charging: { label: 'Laden', icon: 'charge', app: 'charge', render(ctx) {
    const km = h('b'), pc = h('b'); const el = h('div.wid.dark.w-chg', h('h4', 'Laden'), h('div.two', h('span', h('span', km, h('small', 'km')), ico('fuel')), h('span', h('span', pc, h('small', '%')), ico('batt2'))), h('div.car', carSprite('side', 380, 170)),
      h('div.ft', h('span', 'Automatische Rekuperation'), toggleEl('chg.autoRecup')));
    bind(['sim.erange', 'sim.range', 'sim.batt', 'sim.fuel', 'car.drive'], () => { const ev = get('car.drive') !== 'verbrenner'; km.textContent = Math.round(get('car.drive') === 'elektro' ? get('sim.erange') : get('sim.range')); pc.textContent = Math.round(ev ? get('sim.batt') : get('sim.fuel') * 100); });
    el.addEventListener('click', e => { if (!e.target.closest('button')) ctx.open('charge'); }); return el;
  } },
  drive: { label: 'Audi drive select', icon: 'car', app: 'vehicle', render(ctx) {
    const list = h('div.dsl', DRIVE_MODES.map(m => { const r = row(driveLabel(m), { chev: true, tap: () => { if (get('car.mode') === m) ctx.open('vehicle', 'ads'); else set('car.mode', m); } }); bind('car.mode', () => r.classList.toggle('sel', get('car.mode') === m)); return r; }));
    return h('div.wid.card', h('h4', { style: 'text-align:center;padding:30px 0 12px' }, 'Audi drive select'), h('div.inlist', { style: 'flex:1;min-height:0' }, scroller(list, { cls: 'inlist' })));
  } },
  nav: { label: 'Navigation', icon: 'nav', app: 'nav', render(ctx) {
    const box = h('div', { style: 'height:100%' });
    bind(['nav.active', 'nav.info', 'nav.home', 'nav.work', 'nav.last'], () => {
      const inf = get('nav.info');
      if (get('nav.active') && inf) box.replaceChildren(h('div.w-nav', h('div.big', APPS.nav.arrow(inf.next)), h('b', inf.next?.dist || ''), h('span', inf.next?.street || ''), h('div.ln', h('span', ico('flag'), inf.eta), h('span', inf.dist))));
      else {
        const q = (i, l, d) => row(l, { icon: i, sub: d ? d.name : 'Antippen zum Festlegen', tap: () => (d ? fire('navto', d) : ctx.open('nav', null, { search: true, setAs: i })) });
        box.replaceChildren(h('h4', { style: 'text-align:center;padding:30px 0 12px' }, 'Navigation'), h('div.dsl', q('home', 'Nach Hause', get('nav.home')), q('work', 'Zur Arbeit', get('nav.work')), ...get('nav.last').slice(0, 3).map(d => row(d.name, { icon: 'history', sub: d.sub, tap: () => fire('navto', d) }))));
      }
    });
    return h('div.wid.card', box);
  } },
  tires: { label: 'Reifendruck', icon: 'tire', app: 'vehicle', render(ctx) {
    const el = h('div.wid.dark.w-tire', h('h4', 'Reifendruck'), h('div.car', carSprite('top', 190, 420)), ...[['fl', 2.5], ['fr', 2.5], ['rl', 2.7], ['rr', 2.7]].map(([p, v], i) => { const b = h('b'), s = h('small'); bind(['unit.press', 'sim.tires', 'sim.out'], () => { const t = (get('sim.tires') || [2.5, 2.5, 2.7, 2.7])[i]; const u = get('unit.press'); b.textContent = u === 'psi' ? Math.round(t * 14.504) : u === 'kPa' ? Math.round(t * 100) : t.toFixed(1).replace('.', ','); s.textContent = u + ' · ' + Math.round(get('sim.out') + 12 + i % 2) + ' °C'; }); return h('span.' + p, b, s); }));
    return tap(el, () => ctx.open('vehicle', 'service'));
  } },
  weather: { label: 'Wetter', icon: 'cloud', app: 'weather', render(ctx) {
    const t = h('b'), s = h('span'), ic = h('div.wi'), l = h('small'); bind(['sim.out', 'sim.weather', 'nav.place'], () => { const W = { klar: ['sun', 'Klar'], wolkig: ['cloud', 'Bewölkt'], regen: ['rain', 'Regen'], schnee: ['snow', 'Schnee'] }[get('sim.weather')] || ['cloud', '']; t.textContent = Math.round(get('sim.out')) + '°'; s.textContent = W[1]; ic.replaceChildren(ico(W[0])); l.textContent = get('nav.place') || 'Ingolstadt'; });
    return tap(h('div.wid.dark.w-wx', h('h4', 'Wetter'), ic, t, s, l), () => ctx.open('weather'));
  } },
  trip: { label: 'Bordcomputer', icon: 'route', app: 'vehicle', render(ctx) {
    const rows = [['Fahrstrecke', () => `${Math.round(get('sim.trip') * (get('unit.dist') === 'mi' ? .621 : 1))} ${get('unit.dist')}`], ['Fahrzeit', () => fmtDur(get('sim.tripT'))], ['Ø Geschwindigkeit', () => `${Math.round(get('sim.trip') / Math.max(.02, get('sim.tripT') / 3600))} km/h`], ['Ø Verbrauch', () => (get('car.drive') === 'verbrenner' ? '6,4 l/100 km' : `${get('sim.tripE').toFixed(1).replace('.', ',')} kWh/100 km`)]];
    const el = h('div.wid.card', h('h4', { style: 'text-align:center;padding:30px 0 12px' }, 'Kurzzeitspeicher'), h('div.dsl', rows.map(([l, f]) => { const v = h('span.val'); bind(['sim.trip', 'sim.tripT', 'sim.tripE', 'unit.dist', 'car.drive'], () => { v.textContent = f(); }); return row(l, { right: v }); }), h('div', { style: 'padding:22px 24px' }, tap(h('button.pill.wide', { type: 'button' }, 'Zurücksetzen'), () => { fire('trip-reset'); }))));
    return el;
  } },
  radio: { label: 'Radio Favoriten', icon: 'radio', app: 'radio', render(ctx) {
    const box = h('div.dsl'); bind(['radio.fav', 'radio.station'], () => { const f = get('radio.fav'); box.replaceChildren(...(f.length ? f.slice(0, 8).map(s => row(s.name, { on: get('radio.station')?.id === s.id, icon: 'radio', tap: () => cmd('station', s) })) : [h('div.empty', 'Noch keine Favoriten. In der Senderliste lange auf einen Sender drücken.')])); });
    return h('div.wid.card', h('h4', { style: 'text-align:center;padding:30px 0 12px' }, 'Radio Favoriten'), h('div', { style: 'flex:1;min-height:0' }, scroller(box, { cls: 'inlist' })));
  } },
  light: { label: 'Ambientelicht', icon: 'bulb', app: 'vehicle', render(ctx) {
    const cols = ['#3f6bff', '#22c7ff', '#26d9a3', '#7bdc3c', '#ffd23f', '#ff8a2b', '#ff2d3f', '#e23bff', '#ffffff'];
    return h('div.wid.dark', { style: 'padding:30px' }, h('h4', { style: 'text-align:center' }, 'Ambientelicht'), h('div.swatches', { style: 'margin-top:40px' }, cols.map(c => { const b = h('button', { type: 'button', style: `background:${c}`, 'aria-label': c }); bind('light.lineColor', () => b.classList.toggle('on', get('light.lineColor') === c)); return tap(b, () => { set('light.lineColor', c); set('light.surfColor', c); set('light.profile', 'Individuell'); }); })), h('div.row-i', { style: 'position:absolute;left:30px;right:30px;bottom:34px;display:flex;justify-content:space-between;font-size:25px;align-items:center' }, 'Eingeschaltet', toggleEl('light.ambient')));
  } },
  assist: { label: 'Fahrerassistenz', icon: 'lane', app: 'assist', render(ctx) {
    return h('div.wid.card', h('h4', { style: 'text-align:center;padding:30px 0 12px' }, 'Fahrerassistenz'), h('div.dsl', [['as.lane', 'Spurverlassenswarnung'], ['as.front', 'Active Front Assist'], ['as.side', 'Audi side assist'], ['as.signs', 'Verkehrszeichen'], ['as.isa', 'Tempowarnung']].map(([k, l]) => row(l, { right: toggleEl(k), tap: () => toggle(k) }))));
  } },
};

register('home', {
  label: 'Startbildschirm', icon: 'home',
  full(ctx) {
    const pages = h('div.pages'), dots = h('div.dots');
    const draw = () => {
      const P = get('home.pages');
      pages.replaceChildren(...P.map((ws, pi) => h('div.pg', ws.map((w, i) => {
        const W = WIDGETS[w] || WIDGETS.clock; const el = W.render(ctx);
        if (w === 'clock') tap(el, () => ctx.settings('Datum & Uhrzeit', () => APPS.settings.pages.time.defs(ctx)));
        if (w === 'nav') el.addEventListener('click', e => { if (!e.target.closest('.row')) ctx.open('nav'); });
        return hold(el, () => ctx.popup({ title: 'Kachel wählen', items: Object.entries(WIDGETS).map(([id, x]) => ({ label: x.label, icon: x.icon, on: id === w, fn: () => { const n = structuredClone(get('home.pages')); n[pi][i] = id; set('home.pages', n); } })) }), 650);
      }))));
      dots.replaceChildren(...P.map(() => h('i'))); mark();
    };
    const mark = () => { const i = Math.round(pages.scrollLeft / (pages.clientWidth || 1)); [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i)); return i; };
    let t; pages.addEventListener('scroll', () => { const i = mark(); clearTimeout(t); t = setTimeout(() => set('home.page', i), 200); }, { passive: true });
    // Wischen mit der Maus
    let sx = null; pages.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') sx = e.clientX; });
    const up = e => { if (sx == null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 90) pages.scrollBy({ left: d < 0 ? pages.clientWidth : -pages.clientWidth, behavior: 'smooth' }); };
    addEventListener('pointerup', up); cleanup(() => removeEventListener('pointerup', up));
    bind('home.pages', draw);
    requestAnimationFrame(() => { pages.scrollLeft = get('home.page') * pages.clientWidth; mark(); });
    return h('div.home', pages, dots);
  },
});
