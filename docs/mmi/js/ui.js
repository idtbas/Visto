// Kleiner UI-Baukasten: DOM-Helfer, Lebenszyklus und die wiederkehrenden MMI-Bausteine.
import { get, set, on as storeOn } from './store.js';
import { icon } from './icons.js';

export function h(sel, ...rest) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const r of rest) add(el, r);
  return el;
}
function add(el, r) {
  if (r == null || r === false) return;
  if (Array.isArray(r)) return r.forEach(x => add(el, x));
  if (r instanceof Node) return void el.append(r);
  if (typeof r !== 'object') return void el.append(String(r));
  for (const k in r) {
    const v = r[k];
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const s in v) s.startsWith('--') ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]);
    else if (k === 'tap') tap(el, v);
    else if (k === 'hold') hold(el, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
export const svg = (inner, vb = '0 0 48 48', cls = '') => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="${vb}" class="${cls}" aria-hidden="true">${inner}</svg>`;
  return t.content.firstChild;
};
export const ico = (name, cls = '') => { const s = icon(name); if (cls) s.classList.add(...cls.split(' ')); return s; };

// ---- Lebenszyklus: alles, was in einem Bereich registriert wird, wird beim Verlassen abgemeldet ----
let scopeStack = [];
export function scope(fn) {
  const s = { off: [] };
  scopeStack.push(s);
  let el;
  try { el = fn(s); } finally { scopeStack.pop(); }
  return { el, run: f => { scopeStack.push(s); try { return f(); } finally { scopeStack.pop(); } }, dispose: () => { s.off.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } }); } };
}
export const cleanup = f => { scopeStack.at(-1)?.off.push(f); return f; };
export const bind = (keys, fn, now = true) => cleanup(storeOn(keys, fn, now));
export const every = (ms, fn) => { const t = setInterval(fn, ms); cleanup(() => clearInterval(t)); fn(); };
export function raf(fn) { let id, live = true, last = performance.now(); const loop = t => { if (!live) return; fn(Math.min(.1, (t - last) / 1000), t); last = t; id = requestAnimationFrame(loop); }; id = requestAnimationFrame(loop); cleanup(() => { live = false; cancelAnimationFrame(id); }); }

// Ein Slot haelt genau eine Ansicht; beim Wechsel wird die alte sauber abgebaut.
export function slot(sel, anim = true) {
  const el = h(sel); let cur;
  const api = {
    el,
    show(fn) {
      cur?.dispose(); cur = scope(fn); el.replaceChildren(cur.el);
      if (anim && !get('acc.motion')) { el.firstChild?.classList?.remove('fadein'); void el.offsetWidth; el.firstChild?.classList?.add('fadein'); }
      return cur;
    },
    clear() { cur?.dispose(); cur = null; el.replaceChildren(); },
  };
  cleanup(() => cur?.dispose());
  return api;
}

// ---- Eingaben ----
let feedback = () => {};
export const setFeedback = f => { feedback = f; };
export function tap(el, fn) {
  el.classList.add('tap');
  if (!/^(BUTTON|A|INPUT)$/.test(el.tagName)) { el.setAttribute('role', 'button'); el.tabIndex = 0; el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } }); }
  el.addEventListener('click', e => { if (el._held) { el._held = false; return; } if (dragScroll.moved) return; feedback(); fn(e); });
  return el;
}
// Mehrere Finger: liegt schon einer auf (Gaspedal), erzeugt der Browser fuer den zweiten keinen Klick. Das holen wir nach.
{
  const F = new Map(); let fake = null, t0 = 0;
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; for (const f of F.values()) f.multi = true; F.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.target, at: e.timeStamp, multi: F.size > 0 }); }, true);
  addEventListener('pointercancel', e => F.delete(e.pointerId), true);
  addEventListener('pointerup', e => { const f = F.get(e.pointerId); F.delete(e.pointerId); if (!f || !f.multi || e.timeStamp - f.at > 700 || Math.hypot(e.clientX - f.x, e.clientY - f.y) > 14 || f.t.closest?.('.noscroll')) return; let real = false; const see = () => { real = true; }; addEventListener('click', see, true); setTimeout(() => { removeEventListener('click', see, true); if (real || !f.t.isConnected) return; const c = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: f.x, clientY: f.y }); fake = c; t0 = performance.now(); f.t.dispatchEvent(c); fake = f.t; }, 45); }, true);
  addEventListener('click', e => { if (e.isTrusted && fake === e.target && performance.now() - t0 < 500) { e.stopPropagation(); e.preventDefault(); fake = null; } }, true);
}
export function hold(el, fn, ms = 550) {
  let t, x, y;
  const stop = () => clearTimeout(t);
  el.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; stop(); t = setTimeout(() => { el._held = true; feedback('hold'); fn(e); }, ms); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) stop(); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => { stop(); setTimeout(() => { el._held = false; }, 60); });
  el.addEventListener('contextmenu', e => e.preventDefault());
  return el;
}
export function repeat(el, fn) {
  let t, i;
  el.classList.add('tap');
  const stop = () => { clearTimeout(t); clearInterval(i); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); feedback(); fn(); stop(); t = setTimeout(() => { i = setInterval(fn, 130); }, 450); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, stop);
  cleanup(stop);
  return el;
}
export const scaleOf = el => { const r = el.getBoundingClientRect(); return r.width / (el.offsetWidth || 1) || 1; };

export function drag(el, { start, move, end }) {
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId); const k = scaleOf(el), r = el.getBoundingClientRect();
    const p = ev => ({ x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k, dx: (ev.clientX - e.clientX) / k, dy: (ev.clientY - e.clientY) / k, w: el.offsetWidth, h: el.offsetHeight, e: ev });
    start?.(p(e));
    const mv = ev => ev.pointerId === e.pointerId && move?.(p(ev));
    const up = ev => { if (ev.pointerId !== e.pointerId) return; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end?.(p(ev)); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  return el;
}

// ---- Scrollbereich mit der schmalen Audi-Bildlaufleiste ----
const dragScroll = { moved: false };
export function scroller(content, { cls = '', bar = true, x = false } = {}) {
  const inner = h('div.scr-in' + (x ? '.x' : ''), content);
  const thumb = h('i'), track = h('div.scr-bar', thumb);
  const wrap = h('div.scr' + (cls ? '.' + cls : ''), inner, bar && !x && track);
  const upd = () => {
    const { scrollTop: t, clientHeight: c, scrollHeight: s } = inner;
    track.style.visibility = s > c + 3 ? 'visible' : 'hidden';
    const H = track.clientHeight, th = Math.max(40, H * c / s);
    thumb.style.height = th + 'px'; thumb.style.transform = `translateY(${(H - th) * (t / Math.max(1, s - c))}px)`;
  };
  inner.addEventListener('scroll', upd, { passive: true });
  const ro = new ResizeObserver(upd); ro.observe(inner); for (const c of inner.children) ro.observe(c); cleanup(() => ro.disconnect());
  // Ziehen mit der Maus wie mit dem Finger
  inner.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button || e.target.closest('.noscroll,input')) return;
    const k = scaleOf(inner), sy = e.clientY, sx = e.clientX, st = inner.scrollTop, sl = inner.scrollLeft; let on = false;
    const mv = ev => { const d = (ev.clientY - sy) / k, dx = (ev.clientX - sx) / k; if (!on && Math.abs(x ? dx : d) > 8) { on = true; dragScroll.moved = true; } if (on) x ? (inner.scrollLeft = sl - dx) : (inner.scrollTop = st - d); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setTimeout(() => { dragScroll.moved = false; }, 0); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  wrap.inner = inner; wrap.update = upd;
  return wrap;
}

// ---- Bausteine ----
export function toggleEl(key, { onchange, value } = {}) {
  const el = h('button.tgl', { type: 'button', role: 'switch' }, h('i', svg('<path d="M14 25l7 7 14-16"/>')));
  const val = () => (value ? value() : !!get(key));
  bind(key || 'x', () => { const v = val(); el.classList.toggle('on', v); el.setAttribute('aria-checked', v); });
  tap(el, e => { e.stopPropagation(); if (key) set(key, !get(key)); onchange?.(!!get(key)); });
  return el;
}
export function segmented(key, opts, { onchange, light = false } = {}) {
  const ind = h('span.ind');
  const btns = opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return Object.assign(tap(h('button', { type: 'button' }, l instanceof Node ? l : String(l)), () => { set(key, v); onchange?.(v); }), { _v: v }); });
  const el = h('div.seg.noscroll' + (light ? '.light' : ''), ind, btns);
  el.style.setProperty('--n', opts.length);
  bind(key, () => { const i = btns.findIndex(b => JSON.stringify(b._v) === JSON.stringify(get(key))); ind.style.opacity = i < 0 ? 0 : 1; ind.style.transform = `translateX(${Math.max(0, i) * 100}%)`; btns.forEach((b, j) => b.classList.toggle('on', i === j)); });
  return el;
}
export function slider(key, { min = 0, max = 100, step = 1, fmt = v => v, center = false, onchange, knob = true } = {}) {
  const fill = h('i.fill'), kn = h('i.kn'), out = h('output');
  const bar = h('div.sld-t.noscroll', h('i.base'), fill, knob && kn);
  const el = h('div.sld', bar, out);
  const pct = v => (v - min) / (max - min) * 100;
  bind(key, () => { const p = pct(get(key)); kn.style.left = p + '%'; if (center) { const c = pct(0); fill.style.left = Math.min(c, p) + '%'; fill.style.width = Math.abs(p - c) + '%'; } else fill.style.width = p + '%'; out.textContent = fmt(get(key)); });
  const put = p => { const v = Math.max(min, Math.min(max, Math.round((min + p.x / p.w * (max - min)) / step) * step)); const r = +v.toFixed(3); if (r !== get(key)) { set(key, r); onchange?.(r); } };
  drag(bar, { start: put, move: put, end: () => feedback() });
  return el;
}
export function stepper(key, { min = 0, max = 10, step = 1, fmt = v => v, onchange } = {}) {
  const out = h('b');
  const ch = d => () => { set(key, Math.max(min, Math.min(max, +(get(key) + d * step).toFixed(2)))); onchange?.(get(key)); };
  const el = h('div.stp', repeat(h('button', { type: 'button', 'aria-label': 'weniger' }, '−'), ch(-1)), out, repeat(h('button', { type: 'button', 'aria-label': 'mehr' }, '+'), ch(1)));
  bind(key, () => { out.textContent = fmt(get(key)); });
  return el;
}
export const roundBtn = (i, fn, cls = '') => tap(h('button.rnd' + (cls ? '.' + cls : ''), { type: 'button' }, typeof i === 'string' ? ico(i) : i), fn);
export const pill = (label, fn, cls = '') => tap(h('button.pill' + (cls ? '.' + cls : ''), { type: 'button' }, label), fn);

// Listenzeile
export function row(label, { sub, right, icon: ic, tap: t, hold: hd, on, cls = '', chev = false } = {}) {
  const el = h('div.row' + (cls ? '.' + cls : ''), ic && h('span.row-i', ic instanceof Node ? ic : ico(ic)), h('span.row-t', h('b', label), sub && h('small', sub)), right && h('span.row-r', right), chev && h('span.row-c', ico('chev')));
  if (on) el.classList.add('sel');
  if (t) tap(el, t);
  if (hd) hold(el, hd);
  return el;
}
export const section = (t, right) => h('div.sec', h('span', t), right);
export const card = (...c) => h('div.card', ...c);

// Popup in Dunkelblau, wie im Original
export function popup(host, { title, text, items = [], actions = [], cls = '', onclose, body, timeout }) {
  const close = () => { s.dispose(); lay.remove(); onclose?.(); };
  let lay;
  const s = scope(() => {
    lay = h('div.pop-lay', { onclick: e => { if (e.target === lay) close(); } },
      h('div.pop' + (cls ? '.' + cls : ''),
        title && h('h3', title), text && h('p', text), body && (typeof body === 'function' ? body(close) : body),
        items.length ? scroller(h('div.pop-l', items.map(it => { const el = h('div.pop-r', it.icon && ico(it.icon), h('span', it.label), it.on && h('em', ico('check'))); return tap(el, () => { close(); it.fn?.(); }); })), { cls: 'pop-s' }) : null,
        actions.length ? h('div.pop-a', actions.map(a => pill(a.label, () => { if (a.fn?.() !== false) close(); }, a.primary ? 'white' : ''))) : null));
    return lay;
  });
  host.append(lay);
  if (timeout) { const t = setTimeout(close, timeout); s.run(() => cleanup(() => clearTimeout(t))); }
  return { close, el: lay };
}
export function choose(host, title, key, opts, onchange) {
  return popup(host, { title, items: opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return { label: String(l), on: get(key) === v, fn: () => { set(key, v); onchange?.(v); } }; }) });
}

// ---- Einstellungslisten aus Beschreibungen ----
// [typ, Bezeichnung, schluessel, optionen]
export function settingsList(defs, ctx) {
  const rows = defs.filter(Boolean).map(d => {
    if (d instanceof Node) return d;
    const [type, label, key] = d, o = d[3] || {};
    const common = { sub: o.sub, icon: o.icon };
    let el;
    switch (type) {
      case 'sec': el = section(label, key); break;
      case 'tgl': { const t = toggleEl(key, o); el = row(label, { ...common, right: t, tap: () => t.click() }); break; }
      case 'sel': {
        const val = h('span.val'); const lab = v => { const f = o.opts.find(x => (Array.isArray(x) ? x[0] : x) === v); return Array.isArray(f) ? f[1] : (f ?? v); };
        bind(key, () => { val.textContent = lab(get(key)); });
        el = row(label, { ...common, right: val, chev: true, tap: () => choose(ctx.host, label, key, o.opts, o.onchange) }); break;
      }
      case 'seg': el = h('div.row.col', h('span.row-t', h('b', label), o.sub && h('small', o.sub)), segmented(key, o.opts, o)); break;
      case 'sld': el = h('div.row.col', h('span.row-t', h('b', label), o.sub && h('small', o.sub)), slider(key, o)); break;
      case 'stp': el = row(label, { ...common, right: stepper(key, o) }); break;
      case 'nav': el = row(label, { ...common, right: o.val && h('span.val', o.val), chev: true, tap: key }); break;
      case 'act': el = row(label, { ...common, right: o.val && h('span.val', o.val), tap: key }); break;
      case 'inf': el = row(label, { ...common, right: h('span.val', key) }); break;
      case 'txt': el = h('div.row.txt', h('p', label)); break;
      default: el = h('div.row', label);
    }
    if (o.show) bind(o.show[0], () => { el.style.display = o.show[1](get(o.show[0])) ? '' : 'none'; });
    return el;
  });
  return h('div.list', rows);
}

export const fmtKm = (m) => { const mi = get('unit.dist') === 'mi'; const v = mi ? m / 1609.34 : m / 1000; if (v < 1) return mi ? Math.round(v * 5280 / 50) * 50 + ' ft' : Math.max(0, Math.round(m / (m < 100 ? 10 : 50)) * (m < 100 ? 10 : 50)) + ' m'; return (v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)) + ' ' + get('unit.dist'); };
export const fmtDur = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' h'; };
export const temp = c => (get('unit.temp') === '°F' ? Math.round(c * 9 / 5 + 32) : c);
export const fmtSpeed = k => Math.round(get('unit.dist') === 'mi' ? k / 1.60934 : k);
export const speedUnit = () => (get('unit.dist') === 'mi' ? 'mph' : 'km/h');
export function now() { return new Date(Date.now() + (get('time.auto') ? 0 : get('time.offset') * 60000)); }
export function clock(d = now()) { const m = String(d.getMinutes()).padStart(2, '0'); if (get('time.24')) return d.getHours() + ':' + m; const x = d.getHours() % 12 || 12; return x + ':' + m; }
export const ampm = (d = now()) => (get('time.24') ? '' : d.getHours() < 12 ? 'AM' : 'PM');
export const pad = n => String(Math.floor(n)).padStart(2, '0');
export const mmss = s => Math.floor(s / 60) + ':' + pad(s % 60);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const icoBtn = (i, fn, cls = '', label = '') => tap(h('button.ib' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': label || (typeof i === 'string' ? i : '') }, typeof i === 'string' ? ico(i) : i), fn);
