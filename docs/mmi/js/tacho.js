// Tacho-Seite: das Audi virtual cockpit randlos auf dem Handy, waehrend das Spiel auf einem anderen Geraet laeuft
// (?display=tacho&pc=CODE). Antippen wechselt Ansicht und Kacheln, die Taste oben links oeffnet die Einstellungen.
import { get, set, patch, on } from './store.js';
import { h, ico, tap, bind } from './ui.js';
import { mountCockpit, offScreen } from './cockpit.js';
import { linkChip } from './link.js';
import { fullscreen } from './launcher.js';
import { DRIVE_MODES, driveLabel } from './vehicle-data.js';

const VW = 1640; // Breite in Zeicheneinheiten: groesser dargestellt als im Auto, weil das Handy viel kleiner ist
const ios = /iPhone|iPod|iPad/.test(navigator.userAgent), app = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

export function mountTacho(root, themed) {
  document.documentElement.classList.add('tch'); document.addEventListener('gesturestart', e => e.preventDefault());
  if (!get('vc.tacho')) patch({ 'vc.tacho': true, 'car.drive': 'verbrenner', 'vc.left': 5, 'vc.right': 7, 'vc.sideL': true, 'vc.sideR': true, 'vc.view': 0 });
  const panel = h('div.panel'); themed(panel); const wrap = h('div', { style: 'position:absolute;inset:0' }, panel), box = h('div.disp.d-cockpit.tbox', wrap, h('div.dim')), turn = h('div.tturn', box), probe = h('div.tsafe'); root.append(turn, probe);
  // ---- Groesse: hochkant gehalten (Drehsperre) steht das Bild quer; Aussparungen und Rundungen bleiben frei ----
  let was = ''; const layout = () => {
    const w0 = root.clientWidth, h0 = root.clientHeight; if (!w0 || !h0) return; const c = getComputedStyle(probe), px = s => parseFloat(c['padding' + s]) || 0, up = h0 > w0 * 1.05, [w, hh] = up ? [h0, w0] : [w0, h0]; const [l, r, b] = up ? [px('Top'), px('Bottom'), px('Left')] : [px('Left'), px('Right'), px('Bottom')];
    const s = Math.min(w / VW, hh / 640), W = w / s, H = Math.min(1000, hh / s), sig = [w, hh, up, l, r, b].join(); if (sig === was) return; was = sig;
    turn.style.cssText = `width:${w}px;height:${hh}px;` + (up ? `transform:translateX(${w0}px) rotate(90deg);transform-origin:0 0` : ''); box.style.width = W + 'px'; box.style.height = H + 'px'; box.style.transform = `scale(${s})`; box.style.top = (hh - H * s) / 2 + 'px';
    const side = Math.max(l, r) / s, bot = b / s; box.style.setProperty('--sx', Math.max(40, side) + 'px'); box.style.setProperty('--sb', bot.toFixed(1) + 'px'); panel.style.width = W + 'px'; panel.style.height = H - 172 - bot + 'px';
  };
  layout(); new ResizeObserver(layout).observe(root); addEventListener('orientationchange', () => setTimeout(layout, 300));
  mountCockpit(panel, wrap, { tacho: { only: { left: [5, 0, 2, 7], right: [7, 5, 6] } } }); offScreen(wrap); on('disp.vcBrightness', () => { box.querySelector('.dim').style.opacity = (100 - get('disp.vcBrightness')) / 130; });

  // ---- Bereitschaft: Ringe, bis das Spiel sendet; endet die Fahrt, geht der Tacho nach einer Weile wieder aus ----
  let demo = false, T; patch({ 'sim.ign': get('link.st') === 'spiel' }); on('link.st', () => { clearTimeout(T); if (get('link.st') === 'spiel') { demo = false; return; } if (!demo) T = setTimeout(() => set('sim.ign', false), 45000); }, false);
  const hint = h('p.thi'), wait = h('div.twait', linkChip(), hint, h('p', ios && !app ? 'Randlos wie im Auto: in Safari „Teilen“, dann „Zum Home-Bildschirm“. Der Code bleibt darin gespeichert.' : 'Antippen zeigt den Tacho auch ohne Spiel.')); turn.append(wait); bind('link.hint', () => { hint.textContent = get('link.hint'); wait.classList.toggle('hi', !!get('link.hint')); });
  bind(['sim.ign', 'link.st'], () => { wait.classList.toggle('on', !get('sim.ign') || get('link.st') !== 'spiel' && !demo); wait.classList.toggle('kl', get('sim.ign')); });
  tap(wrap.querySelector('.voff'), () => { if (get('sim.ign')) return; demo = true; patch({ 'sim.ign': true }); });

  // ---- Einstellungen ----
  const seg = (l, key, opts, fn) => { const b = h('div.tsg', opts.map(([v, t]) => { const e = tap(h('button', { type: 'button' }, t), () => (fn ? fn(v) : set(key, v))); e._v = v; return e; })); bind(key, () => [...b.children].forEach(e => e.classList.toggle('on', e._v === get(key)))); return h('div.trw', h('span', l), b); };
  const bright = h('input', { type: 'range', min: 25, max: 100, 'aria-label': 'Helligkeit' }); bright.addEventListener('input', () => set('disp.vcBrightness', +bright.value)); on('disp.vcBrightness', () => { bright.value = get('disp.vcBrightness'); });
  const menu = h('div.tmn', tap(h('button.tmx', { type: 'button', 'aria-label': 'Schließen' }, ico('close')), () => menu.classList.remove('on')),
    seg('Ansicht', 'vc.view', [[0, 'Rund'], [3, 'Sport'], [2, 'Assistenz'], [1, 'Strecke']]), seg('Instrument', 'car.drive', [['verbrenner', 'Drehzahl'], ['elektro', 'Leistung']]), seg('Design', 'car.variant', [['serie', 'Serie'], ['rs', 'RS']], v => patch({ 'car.variant': v, theme: v === 'rs' ? 'RS' : 'Vektor' })),
    seg('Fahrprofil', 'car.mode', DRIVE_MODES.filter(m => m !== 'offroad').slice(0, 5).map(m => [m, driveLabel(m)])), h('div.trw', h('span', 'Helligkeit'), bright),
    h('div.trw.tls', linkChip(), document.fullscreenEnabled && tap(h('button.tb', { type: 'button' }, 'Vollbild'), fullscreen), tap(h('button.tb', { type: 'button' }, 'Startseite'), () => { location.search = ''; })));
  const gear = tap(h('button.tgr', { type: 'button', 'aria-label': 'Einstellungen' }, ico('gear')), () => menu.classList.add('on')); turn.append(gear, menu); let G; const show = () => { gear.classList.add('on'); clearTimeout(G); G = setTimeout(() => gear.classList.remove('on'), 4500); }; turn.addEventListener('pointerdown', show, true); show();

  // ---- Bildschirm bleibt an, auch wenn das Handy nie beruehrt wird ----
  let lock = null; const wake = async () => { if (lock || document.visibilityState !== 'visible') return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; } }; wake(); setInterval(wake, 5000); document.addEventListener('visibilitychange', wake); addEventListener('pointerup', wake);
}
