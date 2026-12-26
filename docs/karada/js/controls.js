// Bausteine der Oberflaeche: Regler als Massband, Auswahlchips, Farbreihen.
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') Object.assign(e.style, v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((c) => c !== null && c !== undefined)); return e; };
const NS = 'http://www.w3.org/2000/svg', ICONS = {
  undo: 'M9 7H15a5 5 0 0 1 0 10H8M9 7l3.5-3.5M9 7l3.5 3.5', redo: 'M15 7H9a5 5 0 0 0 0 10h7M15 7l-3.5-3.5M15 7l-3.5 3.5', photo: 'M4 8h3.2l1.6-2.4h6.4L16.800 8H20v11H4zM12 16.600a3.600 3.600 0 1 0 0-7.200 3.600 3.600 0 0 0 0 7.200z', menu: 'M4 7h16M4 12h16M4 17h16',
  hand: 'M8.500 12V5.700a1.500 1.500 0 0 1 3 0V11m0-6.800a1.500 1.500 0 0 1 3 0V11m0-4.800a1.500 1.500 0 0 1 3 0V14c0 4-2.300 6.500-5.800 6.500-2.800 0-4.300-1.400-5.600-3.700L4 13.200c-.8-1.500 1-2.700 2.200-1.500L8.500 14', wind: 'M3 9h10.500a2.600 2.600 0 1 0-2.600-2.600M3 13h15a2.600 2.600 0 1 1-2.600 2.600M3 17h7.500a2 2 0 1 1-2 2', down: 'M6 9.500l6 6 6-6', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
};
export function icon(n) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[n]); s.append(p); return s; }

/** Regler wie ein Massband. Waagerecht wischen aendert, senkrecht wischen scrollt die Liste. */
export function slider(d, get, on) {
  const span = d.max - d.min, step = span > 150 ? 1 : 1, zero = d.min < 0 ? 0 : d.min, pc = (v) => ((v - d.min) / span) * 100;
  const fill = el('i', { class: 'fill' }), knob = el('i', { class: 'knob' }), out = el('output', { class: 'val' }), def = el('i', { class: 'def', style: { left: pc(d.def) + '%' } });
  const root = el('div', { class: 'sl', role: 'slider', tabindex: 0, 'aria-label': d.label, 'aria-valuemin': d.min, 'aria-valuemax': d.max, 'data-id': d.id }, el('div', { class: 'top' }, el('span', { text: d.label }), out), el('div', { class: 'tape' + (d.min < 0 ? ' mid' : '') }, def, fill, knob));
  const txt = (v) => (d.unit ? Math.round(v) + d.unit : d.min < 0 && v > 0 ? '+' + Math.round(v) : String(Math.round(v)).replace('-', '−'));
  const show = () => { const v = get(), a = pc(zero), b = pc(v); fill.style.left = Math.min(a, b) + '%'; fill.style.width = Math.abs(b - a) + '%'; knob.style.left = b + '%'; out.textContent = txt(v); root.setAttribute('aria-valuenow', Math.round(v)); root.setAttribute('aria-valuetext', txt(v)); };
  const set = (v, end) => { v = Math.round(Math.min(d.max, Math.max(d.min, v)) / step) * step; if (d.min < 0 && Math.abs(v) <= span * .012) v = 0; if (v !== get() || end) { on(v, end); show(); } };
  let st = null, last = 0;
  root.addEventListener('pointerdown', (e) => { if (e.button) return; st = { x: e.clientX, y: e.clientY, v: get(), go: false, id: e.pointerId, w: root.clientWidth }; });
  root.addEventListener('pointermove', (e) => { if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (!st.go) { if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(dy)) return; st.go = true; st.x = e.clientX; try { root.setPointerCapture(st.id); } catch {} root.classList.add('on'); on(get(), false, 'start'); return; } set(st.v + (dx / (st.w * .92)) * span); });
  const up = (e) => { if (!st || e.pointerId !== st.id) return; const s = st; st = null; root.classList.remove('on'); if (s.go) { set(get(), true); return; } if (e.type === 'pointercancel') return; const t = performance.now(); if (t - last < 340) { set(d.def, true); last = 0; return; } last = t; const r = root.querySelector('.tape').getBoundingClientRect(); if (e.clientY > r.top - 8) set(d.min + ((e.clientX - r.left) / r.width) * span, true); else on(get(), false, 'start'); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (k) { set(get() + k * (span > 150 ? 2 : 1), true); e.preventDefault(); } else if (e.key === 'Home') { set(d.min, true); e.preventDefault(); } else if (e.key === 'End') { set(d.max, true); e.preventDefault(); } else if (e.key === 'Delete' || e.key === 'Backspace') { set(d.def, true); e.preventDefault(); } });
  root.sync = show; show(); return root;
}

/** Auswahl aus wenigen Moeglichkeiten; items: [[Wert, Name, Extra-Element?]] */
export function chips(label, items, get, on, cls = '') {
  const row = el('div', { class: 'chips ' + cls, role: 'radiogroup', 'aria-label': label }); const bs = items.map(([v, t, x]) => { const b = el('button', { type: 'button', role: 'radio', class: 'chip', onclick: () => { on(v); root.sync(); } }, x || null, el('span', { text: t })); b.v = v; row.append(b); return b; });
  const root = el('div', { class: 'field' }, label ? el('h3', { text: label }) : null, row); root.sync = () => { const c = get(); for (const b of bs) { const on_ = b.v === c; b.setAttribute('aria-checked', on_); b.tabIndex = on_ || (!bs.some((q) => q.v === c) && b === bs[0]) ? 0 : -1; } };
  row.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; const i = bs.indexOf(document.activeElement), n = bs[(i + k + bs.length) % bs.length]; n.focus(); n.click(); e.preventDefault(); }); root.sync(); return root;
}

/** Farbreihe: Farbfelder zum Tippen und ein freier Farbwaehler */
export function colors(label, list, get, on) {
  const row = el('div', { class: 'inks', role: 'radiogroup', 'aria-label': label }); const bs = list.map((c) => { const b = el('button', { type: 'button', role: 'radio', class: 'ink', 'aria-label': label + ' ' + c, onclick: () => { on(c, true); root.sync(); } }, el('i', { style: { background: c } })); b.v = c; row.append(b); return b; });
  const inp = el('input', { type: 'color', 'aria-label': label + ' frei wählen', id: 'c-' + label.replace(/\W+/g, '') + Math.random().toString(36).slice(2, 6) }), free = el('label', { class: 'ink free' }, el('i', {}, icon('plus')), inp); row.append(free);
  inp.addEventListener('input', () => { on(inp.value, false); root.sync(); }); inp.addEventListener('change', () => on(inp.value, true));
  const root = el('div', { class: 'field color' }, el('h3', { text: label }), row); root.sync = () => { const c = get().toLowerCase(); let hit = false; for (const b of bs) { const q = b.v.toLowerCase() === c; hit ||= q; b.setAttribute('aria-checked', q); } free.classList.toggle('sel', !hit); const i = free.firstChild; i.style.background = hit ? '' : c; inp.value = c; }; root.sync(); return root;
}
