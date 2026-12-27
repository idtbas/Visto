// Einstieg: waehlt Display, skaliert es auf den Bildschirm und startet die Module.
import { get, set, patch, on, onEvent, connect, fire } from './store.js';
import { h, tap, setFeedback, ico } from './ui.js';
import { initMedia, click } from './media.js';
import { createShell } from './shell.js';
import { climateBar } from './climatebar.js';
import './apps/home.js';
import './apps/grid.js';
import './apps/settings.js';
import './apps/climate.js';
import './apps/vehicle.js';
import './apps/charge.js';
import './apps/assist.js';
import './apps/nav.js';
import './apps/parking.js';
import './apps/radio.js';
import './apps/media.js';
import './apps/assistant.js';
import { initDashcam } from './apps/dashcam.js';
import './apps/experience.js';
import './apps/adx.js';
import './apps/weather.js';
import './apps/store.js';
import './apps/themes.js';
import './apps/manual.js';
import './apps/search.js';
import './apps/projection.js';
import { startWake } from './assistant.js';
import { callBar } from './apps/phone.js';
import { initPhone } from './phone.js';
import { initNav } from './nav-engine.js';
import { initSim } from './sim.js';
import { initLink } from './link.js';
import { mountCockpit, offScreen } from './cockpit.js';
import { mountPassenger } from './passenger.js';
import { standby } from './standby.js';
import { buildPad, mountWorld } from './pad.js';
import { buildHand, isHand } from './hand.js';
import { mountTacho } from './tacho.js';
import { initSound } from './sound.js';
import { mountHud } from './hud.js';
import { mountLauncher, fullscreen } from './launcher.js';

const q = new URLSearchParams(location.search);
const root = document.getElementById('root');
const THEMES = { Vektor: 'theme-blau', Graphit: 'theme-graphit', Warmton: 'theme-warm', RS: 'theme-rs' };

// ---- Logische Groessen der drei Displays ----
export const SIZE = { mmi: [1920, 846], cockpit: [1920, 660], passenger: [1920, 760] };

export function frame(kind, el, { host = root, fit = true, fill = false } = {}) {
  const box = h('div.disp.d-' + kind, el, h('div.dim')); host.append(box);
  const layout = () => {
    const [W, H0] = SIZE[kind], w = host.clientWidth, hh = host.clientHeight; let H = H0; if (!w || !hh) return;
    if (fill || get('disp.fill')) H = Math.max(kind === 'mmi' && fill ? H0 : H0 * .92, Math.min(kind === 'cockpit' ? 900 : fill ? 1060 : 1240, W * hh / w));
    const s = Math.min(w / W, hh / H); box.style.width = W + 'px'; box.style.height = H + 'px';
    box.style.transform = `scale(${s}) translate(-50%,-50%)`; box.style.setProperty('--H', H); box.dispatchEvent(new CustomEvent('fit', { detail: { H, s } }));
  };
  if (fit) { new ResizeObserver(layout).observe(host); on('disp.fill', layout, false); }
  return { box, layout };
}

function themed(el) { on('theme', () => { for (const c of Object.values(THEMES)) el.classList.remove(c); el.classList.add(THEMES[get('theme')] || 'theme-blau'); }); }

// ---- MMI-Touchdisplay ----
export function mountMMI(host, opt) {
  const panel = h('div.panel'); themed(panel);
  const shell = createShell({ display: 'mmi', host: panel, railItems: () => { const r = [...get('rail')]; if (get('net.carplay') || get('net.androidauto')) r.splice(4, 1, 'cpg'); return r; } });
  on(['rail', 'net.carplay', 'net.androidauto'], () => shell.drawRail(), false);
  shell.climateOpen = () => shell.ctx.app === 'climate';
  shell.toggleClimate = () => { if (shell.climateOpen()) shell.back(); else shell.open('climate'); shell.onClimate(); };
  const bar = climateBar(shell); const wrap = h('div', { style: 'position:absolute;inset:0' }, panel, bar);
  new MutationObserver(() => shell.onClimate()).observe(panel, { attributes: true, attributeFilter: ['data-app'] });
  const { box, layout } = frame('mmi', wrap, { host, ...opt });
  box.addEventListener('fit', e => { const H = e.detail.H; panel.style.height = H - 144 + 'px'; bar.style.top = H - 144 + 'px'; panel.style.setProperty('--ph', H - 144); });
  layout(); on('disp.brightness', () => { box.querySelector('.dim').style.opacity = (100 - get('disp.brightness')) / 130; });
  onEvent('open', ([a, t, p]) => shell.open(a, t, p)); callBar(panel, shell); standby(panel, 'disp.off'); offScreen(wrap);
  shell.start(q.get('app') || 'home', q.get('tab') || undefined);
  return shell;
}

// ---- Virtual Cockpit ----
export function mountVC(host, opt) {
  const panel = h('div.panel'); themed(panel); const wrap = h('div', { style: 'position:absolute;inset:0' }, panel); const { box, layout } = frame('cockpit', wrap, { host, ...opt });
  box.addEventListener('fit', e => { panel.style.height = e.detail.H - 208 + 'px'; }); layout(); mountCockpit(panel, wrap); offScreen(wrap); on('disp.vcBrightness', () => { box.querySelector('.dim').style.opacity = (100 - get('disp.vcBrightness')) / 130; });
}

// ---- Beifahrerdisplay ----
export function mountPax(host, opt = {}) { const panel = h('div.panel'); themed(panel); const { layout } = frame('passenger', panel, { host, fill: opt.fill }); layout(); return mountPassenger(panel, opt); }

on(['acc.contrast', 'acc.motion'], () => { document.body.classList.toggle('contrast', get('acc.contrast')); document.body.classList.toggle('nomo', get('acc.motion')); });
on('acc.big', () => { document.documentElement.style.setProperty('--fs', get('acc.big') ? 1.1 : 1); });

// ---- Start ----
connect({ ws: q.get('ws') || (document.documentElement.hasAttribute('data-bridge') ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : null) });
setFeedback(click);
const kind = q.get('display') || (q.get('app') ? 'mmi' : 'start'), main = kind === 'mmi' || kind === 'stage';
const hand = isHand() && kind !== 'tacho'; document.documentElement.classList.toggle('hand', hand); initMedia(main); if (main) initSound(); window.MMI = { get, set, patch, fire };
const lead = () => { initNav(); initPhone(); initDashcam(); addEventListener('pointerup', () => setTimeout(startWake, 800), { once: true }); };
if (main) { lead(); onEvent('main-who', () => fire('main-here')); setTimeout(() => fire('main-here'), 900); }
else if (kind === 'passenger') { // ohne MMI-Fenster uebernimmt das Beifahrerdisplay Medien, Telefon und Navigation
  let here = false, own = false; onEvent('main-here', () => { here = true; if (own) location.reload(); });
  setTimeout(() => fire('main-who'), 700); setTimeout(() => { if (!here) { own = true; initMedia(true); lead(); } }, 2200);
}
if (kind !== 'start') initSim();
initLink(q.get('pc'));
const opt1 = { fill: hand || matchMedia('(pointer:coarse)').matches };
if (kind === 'mmi') window.MMI.shell = mountMMI(root, opt1);
else if (kind === 'cockpit') mountVC(root, opt1);
else if (kind === 'tacho') mountTacho(root, themed);
else if (kind === 'passenger') window.MMI.shell = mountPax(root, { ...opt1, app: q.get('app'), tab: q.get('tab') });
else if (kind === 'stage' && hand) buildHand(root, { mmi: el => { window.MMI.shell = mountMMI(el, { fill: true }); }, cockpit: el => mountVC(el, { fill: true }), passenger: el => mountPax(el, { fill: true }), world: el => mountWorld(el, { keys: true }) })(q.get('zeige') || 'mmi');
else if (kind === 'stage') buildPad(root, { mmi: el => { window.MMI.shell = mountMMI(el, { fill: true }); }, cockpit: el => mountVC(el, { fill: true }), passenger: el => mountPax(el, { fill: true }) });
else if (kind === 'world') { const el = h('div.d-welt'); root.append(el); mountWorld(el, { keys: true }); }
else if (kind === 'hud') mountHud(root, q.has('mirror'));
else mountLauncher(root);

// Bildschirm wach halten; Tippen mit drei Fingern schaltet Vollbild um
if (kind !== 'start' && kind !== 'tacho') {
  const wake = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); }; addEventListener('pointerdown', wake, { once: true }); document.addEventListener('visibilitychange', wake);
  addEventListener('touchstart', e => { if (e.touches.length === 3 && !hand) fullscreen(); }, { passive: true });
}
