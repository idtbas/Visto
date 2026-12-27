// Buehne fuer Tablet und grosse Bildschirme: oben der Blick durch die Scheibe, darunter die Glasleiste mit Cockpit
// und MMI, davor das Lenkrad zum Greifen, rechts unten Bremse und Gas. Alles laesst sich mit mehreren Fingern zugleich bedienen.
import { get, set, patch, on, onEvent, fire } from './store.js';
import { h, ico, tap, bind, svg } from './ui.js';
import { rings } from './icons.js';
import { selectGear, pedal, wheelPads } from './stage.js';
import { mountHud } from './hud.js';
import { fullscreen } from './launcher.js';
import { DRIVE_MODES, driveLabel } from './vehicle-data.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CW = 660 / 1920, MW = 846 / 1920;

/** Lage aller Teile fuer eine Bildschirmgroesse; mode: normal, mmi (Display gross), welt (Scheibe gross) */
export function rects(W, H, mode) {
  const g = 8, r = {}; if (H > W) { // Hochformat
    const bot = clamp(H * .25, 190, 340), mw = W - 2 * g, mh = Math.min(mw * MW, H * .4), vw = Math.min(W * .62, 640), vh = vw * CW, wh = H - bot - mh - vh - 4 * g; const y1 = wh + g, y2 = y1 + vh + g, y3 = y2 + mh + g;
    r.wind = [0, 0, W, wh]; r.vc = [g, y1, vw, vh]; r.con = [vw + 2 * g, y1, W - vw - 3 * g, vh]; r.mm = [g, y2, mw, mh]; const ph = bot - g, pw = clamp(W * .15, 84, 150); r.thr = [W - g - pw, y3, pw, ph]; r.brk = [W - 2 * g - pw * 2, y3, pw, ph]; const ww = Math.min(W - pw * 2 - 5 * g, bot * 1.6); r.whl = [g + (W - pw * 2 - 4 * g - ww) / 2, y3, ww]; return r;
  }
  if (mode === 'mmi') { const bot = clamp(H * .145, 98, 140), mh0 = H * .60, mw = Math.min(W - 2 * g, mh0 / MW), mh = mw * MW, wh = H - bot - mh - 2 * g; r.wind = [0, 0, W, wh]; r.mm = [(W - mw) / 2, wh + g, mw, mh]; const y = wh + mh + 2 * g, ph = bot - g; r.thr = [W - g - 104, y, 104, ph]; r.brk = [W - 2 * g - 104 - 124, y, 124, ph]; r.whl = [g, y + 2, 300]; r.con = [g + 308, y, r.brk[0] - g - 316, ph]; return r; }
  if (mode === 'welt') { const lo = clamp(H * .36, 236, 400), wh = H - lo, y = wh + g, vw = W * .40, vh = vw * CW, pw = clamp(W * .075, 78, 120), mw = W - vw - 2 * pw - 6 * g, mh = Math.min(mw * MW, lo - 100); r.wind = [0, 0, W, wh]; r.vc = [g, y, vw, vh]; r.mm = [vw + 2 * g, y, mw, mh]; r.con = [vw + 2 * g, y + mh + g, mw, lo - mh - 3 * g]; r.brk = [W - 2 * g - 2 * pw, y, pw, lo - 2 * g]; r.thr = [W - g - pw, y, pw, lo - 2 * g]; r.whl = [g + vw * .03, y + vh + 9, vw * .94]; return r; }
  const mw = Math.min(W * .56, H * .365 / MW), mh = mw * MW, vw = Math.min(W - mw - 3 * g, mw * .82), vh = vw * CW, bot = clamp(H * .168, 108, 176), x0 = (W - mw - vw - g) / 2, wh = H - mh - bot - 2 * g, y = wh + g, y2 = y + mh + g, ph = H - y2 - g, pw = clamp(mw * .15, 84, 130), xr = x0 + vw + g + mw;
  r.wind = [0, 0, W, wh]; r.vc = [x0, y, vw, vh]; r.mm = [x0 + vw + g, y, mw, mh]; r.thr = [xr - pw, y2, pw, ph]; r.brk = [xr - pw * 2.2 - g, y2, pw * 1.2, ph]; r.con = [x0 + vw + g, y2, mw - pw * 2.2 - 3 * g, ph]; r.whl = [x0 + vw * .03, y + vh + 9, vw * .94]; return r;
}

const VN = { fahrer: 'Fahrer', haube: 'Haube', verfolger: 'Hinten' }, ZEIT = [['echt', 'Echtzeit'], ['tag', 'Tag'], ['abend', 'Abend'], ['nacht', 'Nacht']], WETTER = [['echt', 'Wetter'], ['klar', 'Klar'], ['wolkig', 'Bewölkt'], ['regen', 'Regen'], ['schnee', 'Schnee'], ['nebel', 'Nebel']];
/** Taste, die eine Einstellung reihum weiterschaltet */
function cycle(b, key, opts, name) { tap(b, () => { const i = opts.findIndex(o => o[0] === get(key)); set(key, opts[(i + 1) % opts.length][0]); }); bind(key, () => { const o = opts.find(x => x[0] === get(key)) || opts[0]; b.querySelector('small').textContent = o[1]; b.setAttribute('aria-label', `${name}: ${o === opts[0] ? 'echt' : o[1]}`); b.classList.toggle('on', o !== opts[0]); }); return b; }
/** Blick durch die Scheibe mit Head-up-Display; keys blendet eigene Tasten fuer Kamera, Tageszeit und Wetter ein */
export function mountWorld(host, { keys = false } = {}) {
  host.classList.add('pdw'); const hud = h('div.pdhud'), msg = h('div.pdm', h('i.spn'), h('span', 'Straßen und Häuser werden geladen')), go = h('div.pdgo'), o = { world: null, view() { const v = o.world?.view(); if (v) host.dataset.v = v; return v; } }; host.append(h('div.pdsky'), hud, msg, go, h('small.pdq', '© OpenStreetMap, OpenFreeMap · Esri, Maxar')); mountHud(hud);
  const sag = t => { msg.replaceChildren(ico('info'), h('span', t)); setTimeout(() => msg.classList.add('weg'), 7000); };
  import('./world/index.js').catch(e => { window.mmiNeu?.(); throw e; }).then(m => { o.world = m.createWorld(host); host.prepend(o.world.el); window.MMI.world = o.world; const t0 = performance.now(), t = setInterval(() => { if (o.world.ready) { clearInterval(t); msg.classList.add('weg'); } else if (performance.now() - t0 > 25000) { clearInterval(t); sag('Kartendaten nicht erreichbar, die Umgebung bleibt leer'); } }, 250); }).catch(e => { console.warn('[mmi] Welt', e); sag('3D-Ansicht wird von diesem Gerät nicht unterstützt'); });
  const drive = v => patch({ 'sim.ign': true, 'sim.src': v, 'sim.gear': 'D', 'sim.handbrake': false }); go.append(tap(h('button', { type: 'button' }, ico('steering'), h('span', 'Selbst fahren')), () => drive('manuell')), tap(h('button', { type: 'button' }, ico('acc'), h('span', 'Fahren lassen')), () => drive('route'))); bind('sim.src', () => go.classList.toggle('weg', get('sim.src') !== 'aus'));
  if (keys) { const K = (i, l) => h('button', { type: 'button', 'aria-label': l }, ico(i), h('small', l)), c = K('camera', 'Kamera'); tap(c, () => { c.querySelector('small').textContent = VN[o.view()] || 'Kamera'; }); host.append(h('div.pdk', c, cycle(K('sun', ' '), 'drv.zeit', ZEIT, 'Tageszeit'), cycle(K('cloud', ' '), 'drv.wetter', WETTER, 'Wetter'))); }
  return o;
}

// ---------- Lenkrad: abgeflachter Kranz mit Naht, Speichen, Pralltopf ----------
function wheelArt() {
  const P = (rx, ry, n = 2.32) => { let d = ''; for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.28319, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** (2 / n) * rx, y = Math.sign(s) * Math.abs(s) ** (2 / n) * ry * (s > 0 ? .94 : 1); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return d + 'Z'; };
  const rim = P(219, 208), inn = P(200, 189), out = P(238, 227), hi = P(225, 215);
  const sp = s => `<path d="M${s * 78} -44C${s * 120} -50 ${s * 170} -48 ${s * 208} -40L${s * 208} 44C${s * 168} 60 ${s * 120} 62 ${s * 78} 56Z" fill="url(#pwg)"/><path d="M${s * 84} -41C${s * 124} -47 ${s * 170} -45 ${s * 200} -38" fill="none" stroke="#5d6069" stroke-width="1.6"/><path d="M${s * 84} 58C${s * 124} 64 ${s * 168} 62 ${s * 202} 47" fill="none" stroke="#a5a9b2" stroke-width="3.2"/>`;
  return `<svg viewBox="-250 -250 500 500" aria-hidden="true"><defs>
  <linearGradient id="pwl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d3e44"/><stop offset=".22" stop-color="#232429"/><stop offset=".6" stop-color="#17181b"/><stop offset="1" stop-color="#0c0c0e"/></linearGradient><linearGradient id="pwg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1c20"/><stop offset=".5" stop-color="#0a0a0c"/><stop offset="1" stop-color="#050506"/></linearGradient>
  <radialGradient id="pwh" cx=".5" cy=".2" r=".95"><stop offset="0" stop-color="#3a3b41"/><stop offset=".55" stop-color="#1f2024"/><stop offset="1" stop-color="#101114"/></radialGradient><linearGradient id="pwm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d5d8de"/><stop offset=".5" stop-color="#7f838c"/><stop offset="1" stop-color="#3f4249"/></linearGradient>
  <pattern id="pwp" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#000"/><circle cx="5.5" cy="5.5" r="1" fill="#000"/></pattern><filter id="pwb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter><filter id="pwn"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .5 -.12"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
  <path d="${rim}" fill="none" stroke="#000" stroke-width="52" opacity=".55" filter="url(#pwb)" transform="translate(0 7)"/>
  <path d="M-46 60L-34 196H-12L-16 66ZM46 60L34 196H12L16 66Z" fill="url(#pwm)"/><path d="M-60 52H60L44 74H-44Z" fill="#0b0b0d"/>${sp(-1)}${sp(1)}
  <path d="${rim}" fill="none" stroke="#050506" stroke-width="46"/><path d="${rim}" fill="none" stroke="url(#pwl)" stroke-width="42"/><path d="${rim}" fill="none" stroke="#fff" stroke-width="42" filter="url(#pwn)" opacity=".10"/>
  <g fill="none" stroke="url(#pwp)" stroke-width="40" opacity=".5"><path d="${rim}" pathLength="100" stroke-dasharray="17 33" stroke-dashoffset="8.5"/></g>
  <path d="${hi}" fill="none" stroke="#fff" stroke-width="10" opacity=".13" filter="url(#pwb)" transform="translate(0 -3)"/><path d="${out}" fill="none" stroke="#000" stroke-width="3" opacity=".8"/>
  <path d="${inn}" fill="none" stroke="#000" stroke-width="4" opacity=".7"/><path d="${inn}" fill="none" stroke="#8b8e96" stroke-width="1.7" stroke-dasharray="6.500 4.500"/>
  <g stroke="#050506" stroke-width="2.4" opacity=".9">${[[-1, -.62], [1, -.62], [-1, .66], [1, .66]].map(([a, b]) => `<path d="M${a * 187} ${b * 172}L${a * 244} ${b * 192}"/>`).join('')}</g>
  <path d="M-84 -44Q-82 -70 -52 -72Q0 -78 52 -72Q82 -70 84 -44L80 34Q74 70 38 76Q0 81 -38 76Q-74 70 -80 34Z" fill="#000"/><path d="M-81 -43Q-79 -67 -51 -69Q0 -75 51 -69Q79 -67 81 -43L77 33Q71 67 37 73Q0 78 -37 73Q-71 67 -77 33Z" fill="url(#pwh)"/><path d="M-76 -46Q-73 -64 -50 -66Q0 -72 50 -66Q73 -64 76 -46" fill="none" stroke="#6b6e77" stroke-width="1.6" opacity=".8"/></svg>`;
}
function wheel() {
  const { L, R } = wheelPads(), rot = h('div.pwr'), el = h('div.pwhl.noscroll', { role: 'slider', 'aria-label': 'Lenkrad', tabindex: 0 }, rot); rot.innerHTML = wheelArt(); rot.append(L, h('div.pwk', rings()), R);
  let id = null, a0 = 0, sum = 0, last = 0; const show = () => { rot.style.transform = `rotate(${(id != null ? sum : get('sim.steer') * 118).toFixed(1)}deg)`; }; bind('sim.steer', show);
  const ang = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.width * .47, e.clientX - r.left - r.width / 2) * 57.2958; };
  el.addEventListener('pointerdown', e => { if (id != null || e.target.closest('.pwp button')) return; id = e.pointerId; a0 = ang(e); last = 0; sum = get('sim.steer') * 118; el.classList.add('hold'); try { el.setPointerCapture(id); } catch { /* egal */ } if (get('sim.src') === 'aus' || get('sim.src') === 'route' && get('sim.speed') < 1) set('sim.src', 'manuell'); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let d = ang(e) - a0; a0 += d; if (d > 180) d -= 360; if (d < -180) d += 360; sum = clamp(sum + d, -128, 128); show(); const v = Math.abs(sum) < 5 ? 0 : (sum - Math.sign(sum) * 5) / 105; if (Math.abs(v - last) > .008 || !v) { last = v; fire('pedal', { k: 'steer', v: +clamp(v, -1, 1).toFixed(3) }); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; el.classList.remove('hold'); fire('pedal', { k: 'steer', v: 0 }); show(); });
  el.addEventListener('touchstart', e => { if (!e.target.closest('.pwp button')) e.preventDefault(); }, { passive: false }); return el;
}

export function buildPad(root, mount) {
  document.documentElement.classList.add('pad'); document.addEventListener('gesturestart', e => e.preventDefault());
  const P = { wind: h('div'), vc: h('div.pdd.pvc'), mm: h('div.pdd.pmm'), whl: wheel(), con: h('div.pdc'), brk: pedal('brk', 'Bremse', { side: false, cls: 'pped' }), thr: pedal('thr', 'Gas', { side: false, cls: 'pped' }) }, slab = h('div.pds'), slab2 = h('div.pds'), glow = h('div.pdg'); const el = h('div.pd', h('div.pdb'), glow, P.wind, slab, slab2, P.vc, P.mm, P.whl, P.con, P.brk, P.thr);
  let mode = 'normal'; const lay = () => { const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; const r = rects(W, H, mode); for (const k in P) { const q = r[k], e = P[k]; e.style.display = q ? '' : 'none'; if (!q) continue; e.style.left = q[0] + 'px'; e.style.top = q[1] + 'px'; e.style.width = q[2] + 'px'; e.style.height = (q[3] ?? q[2]) + 'px'; } const S = (e, q, p = 5) => { e.style.display = q ? '' : 'none'; if (q) { e.style.left = q[0] - p + 'px'; e.style.top = q[1] - p + 'px'; e.style.width = q[2] + 2 * p + 'px'; e.style.height = q[3] + 2 * p + 'px'; } }; S(slab, r.mm); S(slab2, r.vc); glow.style.top = r.wind[3] - 1 + 'px'; P.whl.style.setProperty('--k', (r.whl[2] / 470).toFixed(3)); el.dataset.m = mode; el.classList.toggle('hoch', H > W); P.con.classList.toggle('eng', r.con[3] < 96); }; root.append(el); new ResizeObserver(lay).observe(el);
  // ---------- Displays ----------
  const mm = h('div.pdh'), px = h('div.pdh'); P.mm.append(mm, px); lay(); mount.cockpit(P.vc); mount.mmi(mm); let pax = false, slot = 'mmi'; const show = k => { slot = k; px.classList.toggle('on', k === 'pax'); mm.classList.toggle('on', k !== 'pax'); if (k === 'pax' && !pax) { pax = true; mount.passenger(px); } sync(); }; onEvent('open', () => slot !== 'mmi' && show('mmi'));
  on('pax.privacy', () => px.classList.toggle('priv', get('pax.privacy')));
  // ---------- Blick nach draussen ----------
  const view = mountWorld(P.wind); setInterval(() => { const w = view.world; if (!w) return; const a = get('light.ambient') === false ? ['#0000', '#0000'] : w.amb; el.style.setProperty('--hell', (1 - w.night * .52).toFixed(2)); el.style.setProperty('--amb1', a[0]); el.style.setProperty('--amb2', a[1]); }, 1000);
  // ---------- Mittelkonsole ----------
  const seg = (key, opts, fn) => { const s = h('div.pcs', opts.map(([v, c]) => { const b = tap(h('button', { type: 'button' }, c), () => fn(v)); b._v = v; return b; })); bind(key, () => [...s.children].forEach(b => b.classList.toggle('on', b._v === get(key)))); return s; };
  const B = (i, l, fn, key, cls = '', kurz = l) => { const b = tap(h('button.pcb' + cls, { type: 'button', 'aria-label': l }, ico(i), h('small', kurz)), fn); if (key) bind(key, () => b.classList.toggle('on', !!get(key))); return b; };
  const cyc = (key, icon, opts, name) => cycle(h('button.pcb', { type: 'button' }, ico(icon), h('small', ' ')), key, opts, name);
  const ig = tap(h('button.pig', { type: 'button', 'aria-label': 'Start Stopp' }, 'START', h('br'), 'STOP'), () => patch({ 'sim.ign': !get('sim.ign'), 'sim.src': 'aus' })); bind('sim.ign', () => ig.classList.toggle('on', get('sim.ign')));
  const gears = seg('sim.gear', ['P', 'R', 'N', 'D'].map(g => [g, g]), selectGear); gears.classList.add('gear'); const src = seg('sim.src', [['route', 'Auto'], ['manuell', 'Selbst']], v => patch({ 'sim.ign': true, 'sim.src': get('sim.src') === v ? 'aus' : v }));
  const blk = (s, o, l) => { const b = tap(h('button.pbl' + (s === 'R' ? '.r' : ''), { type: 'button', 'aria-label': l }, svg('<path d="M22 6 4 24l18 18V31h22V17H22z" fill="currentColor"/>')), () => patch({ ['sim.blink' + s]: !get('sim.blink' + s), ['sim.blink' + o]: false })); bind(['sim.blink' + s, 'sim.hazard'], () => b.classList.toggle('on', !!(get('sim.blink' + s) || get('sim.hazard')))); return b; };
  const bM = B('expand', 'MMI groß', () => { mode = mode === 'mmi' ? 'normal' : 'mmi'; sync(); lay(); }, null, '', 'MMI'), bW = B('nav', 'Straße groß', () => { mode = mode === 'welt' ? 'normal' : 'welt'; sync(); lay(); }, null, '', 'Straße'), bP = B('user', 'Beifahrer', () => show(slot === 'pax' ? 'mmi' : 'pax')); function sync() { bM.classList.toggle('on', mode === 'mmi'); bW.classList.toggle('on', mode === 'welt'); bP.classList.toggle('on', slot === 'pax'); }
  const bV = B('camera', 'Kamera', () => { const v = view.view(); if (!v) return; bV.querySelector('small').textContent = VN[v]; bV.classList.toggle('on', v !== 'fahrer'); }, null, '', 'Fahrer');
  const more = h('div.pmo'), bE = B('gear', 'Mehr', () => more.classList.toggle('auf')); const modeB = B('steering', ' ', () => { const n = DRIVE_MODES; set('car.mode', n[(n.indexOf(get('car.mode')) + 1) % n.length]); }); bind('car.mode', () => { modeB.querySelector('small').textContent = driveLabel(get('car.mode')); });
  const tele = B('display', 'Telemetrie', () => set('sim.src', get('sim.src') === 'telemetrie' ? 'aus' : 'telemetrie')); bind('sim.src', () => tele.classList.toggle('on', get('sim.src') === 'telemetrie')); more.append(tele, modeB, B('vol', 'Fahrsound', () => set('drv.sound', !get('drv.sound')), 'drv.sound'), B('car', 'Verkehr', () => set('drv.traffic', !get('drv.traffic')), 'drv.traffic'), B('user', 'Nur Straße', () => { more.classList.remove('auf'); el.classList.add('solo'); }), ...(document.fullscreenEnabled || document.webkitFullscreenEnabled ? [B('display', 'Vollbild', fullscreen)] : []), B('home', 'Startseite', () => { location.search = ''; }), B('close', 'Schließen', () => more.classList.remove('auf')));
  const zeit = cyc('drv.zeit', 'sun', ZEIT, 'Tageszeit'), wet = cyc('drv.wetter', 'cloud', WETTER, 'Wetter');
  P.con.append(h('div.pcr', ig, gears, src), h('div.pcr.pck', blk('L', 'R', 'Blinker links'), B('hazard', 'Warnblinker', () => set('sim.hazard', !get('sim.hazard')), 'sim.hazard', '.warn', ''), blk('R', 'L', 'Blinker rechts'), B('sun', 'Lichthupe', () => fire('car', 'flash'), 'sim.flash', '', 'Licht'), bV, zeit, wet, bP, bM, bW, bE), more);
  const back = tap(h('button.pbk', { type: 'button', 'aria-label': 'Displays einblenden' }, ico('display')), () => el.classList.remove('solo')); el.append(back); show('mmi'); return { show, lay, mode(m) { mode = m; sync(); lay(); } };
}
