// Bildschirmtastatur im MMI-Stil. Echte Tastatur funktioniert ebenfalls.
import { h, ico, tap, scope, cleanup } from './ui.js';
const L = { de: ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß'], num: ['1234567890', '-/:;()€&@"', '.,?!\'+#%'] };
export function keys({ onkey, ondel, onok, okLabel = 'OK' }) {
  let shift = false, num = false; const el = h('div.kb.noscroll');
  const draw = () => {
    const K = (c, cls = '', fn) => tap(h('button.k' + (cls ? '.' + cls : ''), { type: 'button' }, c), fn);
    const rows = (num ? L.num : L.de).map((r, i) => h('div.kr', i === 2 && K(num ? 'ABC' : ico('chevU'), 'f' + (shift ? '.on' : ''), () => { if (num) num = false; else shift = !shift; draw(); }), [...r].map(c => { const ch = shift ? c.toUpperCase() : c; return K(ch, '', () => { onkey(ch); if (shift) { shift = false; draw(); } }); }), i === 2 && K(ico('back'), 'f', ondel)));
    el.replaceChildren(...rows, h('div.kr', K(num ? 'ABC' : '123', 'f', () => { num = !num; draw(); }), K('Leerzeichen', 'sp', () => onkey(' ')), K(okLabel, 'ok', onok)));
  };
  draw(); return el;
}
export function keyboard(ctx, { title, value = '', ok }) {
  let v = value; const out = h('span'), show = () => { out.textContent = v; };
  const s = scope(() => {
    const done = () => { close(); if (v.trim()) ok(v.trim()); };
    const el = h('div.kbo', h('div.kbh', tap(h('button.ib', { type: 'button', 'aria-label': 'Schließen' }, ico('close')), () => close()), h('b', title), h('div.kbf', out, h('i.cur'))), keys({ onkey: c => { v += c; show(); }, ondel: () => { v = v.slice(0, -1); show(); }, onok: done }));
    const kd = e => { if (e.key === 'Enter') done(); else if (e.key === 'Escape') close(); else if (e.key === 'Backspace') v = v.slice(0, -1); else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) v += e.key; else return; e.preventDefault(); e.stopPropagation(); show(); };
    addEventListener('keydown', kd, true); cleanup(() => removeEventListener('keydown', kd, true)); return el;
  });
  const close = () => { s.dispose(); s.el.remove(); }; show(); ctx.host.append(s.el);
}
