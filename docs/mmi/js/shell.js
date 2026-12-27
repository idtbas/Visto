// Rahmen eines Touchdisplays: Statusspalte, Leiste, Kopfzeile mit Reitern, Unterseiten, Popups.
import { get, set, on, onEvent } from './store.js';
import { h, ico, tap, hold, bind, slot, scope, cleanup, popup, scroller, settingsList, clock, ampm, now, icoBtn, drag } from './ui.js';
import { rings, carplayIcon } from './icons.js';
import { APPS, appMeta } from './registry.js';
import { gong } from './media.js';

const RAIL_ICON = { home: 'home', nav: 'nav', radio: 'radio', phone: 'phone', charge: 'charge', vehicle: 'car', grid: 'grid', assist: 'lane', media: 'note', settings: 'gear', parking: 'parkP', dashcam: 'video', adx: 'track', climate: 'fan', experience: 'massage', search: 'search', store: 'shop', offroad: 'mountain', headphone: 'headset', off: 'dispOff', manual: 'book', legal: 'info', themes: 'theme', roadside: 'wrench', access: 'acces', carplay: 'phone', aa: 'phone', weather: 'cloud' };
export const RAIL_CHOICES = Object.keys(RAIL_ICON);

export function createShell({ display, host, railItems, statusColumn = true, onRail }) {
  const stage = slot('div.stage');
  const last = {};
  let cur = { id: 'home' }, hist = [], stack = [], tabSlot = null, tabBtns = null, closers = new Set();

  const ctx = {
    display, host, open, back, push, home: () => open('home'),
    popup: o => { const p = popup(host, { ...o, onclose: () => { closers.delete(p); o.onclose?.(); } }); closers.add(p); return p; },
    toast, get app() { return cur.id; }, get tab() { return cur.tab; }, openTab,
    settings: (title, defs) => push(title, () => listCard(settingsList(typeof defs === 'function' ? defs(ctx) : defs, ctx))),
    notifications,
  };

  function toast({ i = 'info', t, s, ms = 4200, tap: fn }) {
    host.querySelectorAll('.toast').forEach(x => x.remove());
    const el = h('div.toast', ico(i), h('span', h('b', t), s && h('small', s)));
    tap(el, () => { el.remove(); fn?.(); }); host.append(el); setTimeout(() => el.remove(), ms);
  }

  function open(id, tab, params) {
    const app = APPS[id]; if (!app) return;
    closers.forEach(c => c.close()); ncClose();
    if (app.launch) return app.launch(ctx, params);
    if (cur.id !== id || stack.length) hist.push({ ...cur, stack }); if (hist.length > 30) hist.shift();
    stack = []; cur = { id, tab: tab ?? last[id] ?? visibleTabs(app)[0]?.id, params }; render();
  }
  const visibleTabs = app => (app.tabs || []).filter(t => !t.show || t.show(ctx));
  function openTab(tab, params) {
    cur.tab = tab; cur.params = params; last[cur.id] = tab;
    if (stack.length) { stack = []; return render(); }
    markTab(); showTab();
  }
  function push(title, fn, opt = {}) { stack.push({ title, fn, opt }); render(); }
  function back() {
    if (stack.length) stack.pop();
    else { const p = hist.pop(); if (!p) { cur = { id: 'home' }; } else { cur = { id: p.id, tab: p.tab, params: p.params }; stack = p.stack || []; } }
    render();
  }

  function render() {
    railMark(); host.dataset.app = cur.id;
    const app = APPS[cur.id];
    if (stack.length) {
      const s = stack.at(-1);
      stage.show(() => {
        const content = h('div.cont', s.fn(ctx));
        const el = h('div.view', h('div.hdr', icoBtn('back', back, 'bk', 'Zurück'), h('h2', s.title), s.opt.right && h('div.hx', s.opt.right(ctx))), content);
        tabSlot = null; return el;
      });
      return;
    }
    if (app.full) { stage.show(() => { tabSlot = null; return h('div.view', app.full(ctx, cur.params)); }); return; }
    stage.show(() => {
      const tabs = visibleTabs(app);
      tabBtns = tabs.map(t => { const b = tap(h('button', { type: 'button' }, t.node ? t.node() : t.label), () => openTab(t.id)); b._id = t.id; return b; });
      const bar = h('div.tabs', tabBtns); const edge = () => { bar.classList.toggle('fl', bar.scrollLeft > 4); bar.classList.toggle('fr', bar.scrollLeft < bar.scrollWidth - bar.clientWidth - 4); }; bar.addEventListener('scroll', edge, { passive: true }); requestAnimationFrame(edge);
      tabSlot = slot('div.cont');
      const el = h('div.view', h('div.hdr', app.search !== false && icoBtn('search', () => open('search'), 'srch', 'Suche'), bar, app.gear && icoBtn('gear', () => app.gear(ctx), 'gear', 'Einstellungen')), tabSlot.el);
      markTab(); showTab(); return el;
    });
  }
  function markTab() { tabBtns?.forEach(b => { const on = b._id === cur.tab; b.classList.toggle('on', on); if (on) requestAnimationFrame(() => { const p = b.parentNode; if (p) p.scrollLeft = b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2; }); }); }
  function showTab() { const t = (APPS[cur.id].tabs || []).find(x => x.id === cur.tab) || visibleTabs(APPS[cur.id])[0]; cur.tab = t.id; last[cur.id] = t.id; tabSlot.show(() => { const c = t.render(ctx, cur.params); return c; }); }

  // ---- Leiste ----
  const rail = h('div.rail');
  let railBtns = [];
  const alias = { media: 'radio', carplay: 'phone', aa: 'phone', offroad: 'vehicle', climate: '', folder: 'grid' };
  function drawRail() {
    railBtns = railItems().map(id => {
      const b = tap(h('button', { type: 'button', 'aria-label': appMeta(id)?.label || id }, id === 'cpg' ? h('span.cpg', carplayIcon()) : ico(RAIL_ICON[id] || 'grid')), () => {
        if (id === 'cpg') return open('carplay'); if (onRail?.(id, ctx)) return;
        if (cur.id === id && !stack.length && id === 'grid') return; if (cur.id === id && stack.length) { stack = []; return render(); } open(id);
      });
      if (id !== 'home' && id !== 'grid' && statusColumn) hold(b, () => ctx.popup({ title: 'Schnellzugriff belegen', items: RAIL_CHOICES.filter(x => appMeta(x) && x !== 'home' && x !== 'grid').map(x => ({ label: appMeta(x).label, icon: RAIL_ICON[x], on: x === id, fn: () => { const r = [...get('rail')]; const j = r.indexOf(x), k = r.indexOf(id); if (j >= 0) r[j] = id; r[k] = x; set('rail', r); } })) }));
      b._id = id; return b;
    });
    rail.replaceChildren(...railBtns); railMark();
  }
  function railMark() { const list = railBtns.map(b => b._id); let a = cur.id; if (!list.includes(a)) a = list.includes(alias[a]) ? alias[a] : (a === 'home' ? 'home' : 'grid'); railBtns.forEach(b => b.classList.toggle('on', b._id === a)); }

  // ---- Statusspalte ----
  if (statusColumn) {
    const cl = h('div.st-clock'), bars = h('button.st-bars', { type: 'button', 'aria-label': 'Audi Assistent' }, h('i'), h('i'), h('i'), h('i'));
    const bell = h('button.st-bell', { type: 'button', 'aria-label': 'Benachrichtigungen' }, ico('bell'), h('span.st-dots', h('i', { style: 'background:#6fd02c' }), h('i', { style: 'background:#ff8a1c' }), h('i', { style: 'background:#2f8fff' })));
    const sig = h('div.st-sig', ico('signal'));
    const priv = h('button.st-priv', { type: 'button', 'aria-label': 'Datenschutz' }, ico('privacy')), user = h('button.st-user', { type: 'button', 'aria-label': 'Benutzer' });
    tap(cl, () => ctx.settings('Datum & Uhrzeit', () => APPS.settings.pages.time.defs(ctx))); tap(bars, () => ctx.open('assistant')); tap(bell, notifications);
    tap(priv, () => ctx.settings('Datenschutz', () => APPS.settings.pages.privacy.defs(ctx))); tap(user, () => ctx.settings('Benutzer', () => APPS.settings.pages.user.defs(ctx)));
    host.append(h('div.st', cl, bars, bell, sig, priv, user));
    const tick = () => { const d = now(); cl.replaceChildren(clock(d), ampm(d) && h('small', ampm(d))); };
    setInterval(tick, 1000); on(['time.24', 'time.auto', 'time.offset'], tick);
    on(['car.user'], () => user.replaceChildren(get('car.user') ? get('car.user') : rings()));
    on(['priv.mode'], () => priv.classList.toggle('off', get('priv.mode')));
    on(['phone.connected'], () => { sig.style.display = get('phone.connected') ? '' : 'none'; });
    on(['notes'], () => { const n = get('notes'); const d = bell.querySelectorAll('i'); ['veh', 'msg', 'tips'].forEach((k, i) => { d[i].style.visibility = n.some(x => (k === 'tips' ? !['veh', 'msg'].includes(x.k) : x.k === k)) ? '' : 'hidden'; }); bell.classList.toggle('alert', n.some(x => x.alert)); });
    onEvent('assistant', s => bars.classList.toggle('listen', s === 'listen'));
    onEvent('toast', toast);
  }

  // ---- Benachrichtigungszentrum (Glocke oder von oben ziehen) ----
  let nc = null;
  function ncClose() { nc?.scope.dispose(); nc?.el.remove(); nc = null; }
  function notifications() {
    if (nc) return ncClose();
    const s = scope(() => {
      const list = h('div');
      bind('notes', () => list.replaceChildren(...(get('notes').length ? get('notes').map(n => {
        const el = h('div.note', ico(n.i), h('span', h('b', n.t), n.s), h('time', n.w), icoBtn('close', () => set('notes', get('notes').filter(x => x.id !== n.id)), '', 'Löschen'));
        el.querySelector('.ib .ic').style.cssText = 'width:26px;height:26px'; return tap(el, () => { ncClose(); if (n.app) open(...n.app); });
      }) : [h('div.empty', 'Keine neuen Benachrichtigungen')])));
      const q = (i, l, key, fn) => { const b = h('button', { type: 'button' }, ico(i), l); if (key) bind(key, () => b.classList.toggle('on', !!get(key))); return tap(b, fn || (() => set(key, !get(key)))); };
      return h('div.nc', h('div.l', h('h3', 'Benachrichtigungen', tap(h('button.ib', { type: 'button', 'aria-label': 'Alle löschen' }, ico('trash')), () => set('notes', []))), scroller(list, { cls: 'inlist' })),
        h('div.r', h('h3', 'Direktzugriff', icoBtn('close', ncClose, '', 'Schließen')), h('div.qk',
          q('bt', 'Bluetooth', null, () => { ncClose(); ctx.settings('Verbindungen', () => APPS.settings.pages.connect.defs(ctx)); }), q('wifi', 'WLAN', 'net.wifi'), q('privacy', 'Privatmodus', 'priv.mode'),
          q('dispOff', 'Display aus', null, () => { ncClose(); set('disp.off', true); }), q('mute', 'Stumm', 'snd.mute'), q('brightness', 'Helligkeit', null, () => { ncClose(); ctx.settings('Display & Helligkeit', () => APPS.settings.pages.display.defs(ctx)); }),
          q('lane', 'Spurführung', 'as.lane'), q('sign', 'Tempowarnung', 'as.isa'), q('gear', 'Einstellungen', null, () => open('settings')))));
    });
    nc = { el: s.el, scope: s }; host.append(s.el);
  }
  const pull = h('div', { style: 'position:absolute;left:640px;width:560px;top:0;height:16px;z-index:25' });
  drag(pull, { move: p => { if (p.dy > 70 && !nc) notifications(); } });
  if (statusColumn) host.append(pull);

  host.append(stage.el, rail);
  return { ctx, open, back, render, drawRail, rail, start: (id = 'home', tab, p) => { drawRail(); if (id !== 'home') cur = { id: 'home' }; else { render(); return; } open(id, tab, p); } };
}

export const listCard = (list, bar = true) => { const s = scroller(list, { bar }); const c = h('div', { style: 'position:absolute;inset:0' }, h('div.list-card', s)); if (bar) c.append(s.querySelector('.scr-bar')); return c; };

// Benachrichtigung ausloesen
let nid = 100;
export function notify(n) { const d = now(); const e = { id: Date.now() + nid++, k: 'veh', i: 'info', w: clock(d), ...n }; if (get('note.' + e.k) === false) return; set('notes', [e, ...get('notes')].slice(0, 30)); if (n.gong !== false) gong('info'); return e; }
