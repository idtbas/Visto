// Fahrsimulation: Demo entlang der Route, manuelles Fahren, ACC, Laden, Verbrauch, Temperaturen.
// Genau ein Fenster rechnet (Web Locks); alle Displays lesen nur den gemeinsamen Zustand.
import { get, set, patch, on, onEvent, fire, announce } from './store.js';
import { geometry, limitAt, off } from './nav-engine.js';
import { at, smoothBearing, move, angDiff, bearing } from './geo.js';
import { modeInfo } from './vehicle-data.js';
import { gong } from './media.js';
import { notify } from './shell.js';

const WR = .334, FINAL = 4.06, GEAR = [3.19, 2.19, 1.52, 1.06, .738, .557, .433];
const rpmOf = (v, g) => v / (2 * Math.PI * WR) * GEAR[g - 1] * FINAL * 60;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)); const ease = (a, b, k) => a + (b - a) * k;
const S = { v: 0, a: 0, gear: 1, thr: 0, brk: 0, steer: 0, kwh: 0, vmax: null, vid: null, oil: 84, ay: 0, t: 0, dist: 0 };
const input = { thr: 0, brk: 0, steer: 0, pad: false };

// ---- Eingabe fuer manuelles Fahren: Tasten, Gamepad, Lenkrad ----
const keys = {};
addEventListener('keydown', e => { if (e.target.closest?.('input')) return; keys[e.code] = true; hot(e); });
addEventListener('keyup', e => { keys[e.code] = false; });
function hot(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || get('sim.src') !== 'manuell') return;
  const k = { KeyQ: () => patch({ 'sim.blinkL': !get('sim.blinkL'), 'sim.blinkR': false }), KeyE: () => patch({ 'sim.blinkR': !get('sim.blinkR'), 'sim.blinkL': false }), KeyF: () => fire('car', 'flash'), KeyP: () => set('sim.gear', get('sim.gear') === 'P' ? 'D' : 'P'), KeyR: () => { if (S.v < 2) set('sim.gear', get('sim.gear') === 'R' ? 'D' : 'R'); }, KeyV: () => fire('wheel', 'view', true), KeyC: () => fire('car', 'acc') }[e.code]; k?.();
}
const touch = { thr: 0, brk: 0, steer: 0 }; onEvent('pedal', e => { touch[e.k] = e.v; });
function read(dt) {
  let t = keys.ArrowUp || keys.KeyW ? 1 : 0, b = keys.ArrowDown || keys.KeyS || keys.Space ? 1 : 0, s = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  const p = [...(navigator.getGamepads?.() || [])].find(Boolean); input.pad = !!p;
  if (p) { const ax = p.axes[0] || 0; if (Math.abs(ax) > .04) s = ax; if (p.mapping === 'standard') { t = Math.max(t, p.buttons[7]?.value || 0); b = Math.max(b, p.buttons[6]?.value || 0); } else { const norm = v => (v == null || v === 0 ? 0 : (1 - v) / 2); t = Math.max(t, norm(p.axes[2])); b = Math.max(b, norm(p.axes[5] ?? p.axes[3])); } }
  t = Math.max(t, touch.thr); b = Math.max(b, touch.brk); if (touch.steer) s = touch.steer;
  const k = Math.min(1, dt * 5); input.thr = ease(input.thr, t, k); input.brk = ease(input.brk, b, Math.min(1, dt * 9)); input.steer = ease(input.steer, s, p ? 1 : Math.min(1, dt * 3.5));
}

// ---- Hoechstgeschwindigkeit entlang der Route aus Kurvenradius und Limits ----
function profile(g) {
  const n = g.c.length, v = new Float64Array(n), ay = 2.3;
  for (let i = 0; i < n; i++) { const m = g.cum[i], w = 14; const b1 = smoothBearing(g.c, g.cum, m - w, 8), b2 = smoothBearing(g.c, g.cum, m + w, 8); const d = Math.abs(angDiff(b1, b2)) * Math.PI / 180; const r = d < .01 ? 1e5 : 2 * w / d; const lim = (limitAt(m) || 50) / 3.6; const j = (get('nav.jams') || []).find(x => m > x.a && m < x.b); v[i] = Math.max(3.2, Math.min(lim * 1.0, Math.sqrt(ay * r), j ? j.v / 3.6 : 99)); }
  v[n - 1] = 0; for (const s of get('nav.stops')) { /* Zwischenziel: kurz abbremsen */ const i = g.cum.findIndex(c => c >= s.m); if (i > 0) v[i] = Math.min(v[i], 4); }
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 1.35 * (g.cum[i + 1] - g.cum[i])));
  return v;
}

let lastPatch = 0, demoT = 0, signT = 0, hold = 0;
function tick(dt) {
  const src = get('sim.src'), ign = get('sim.ign'), mode = modeInfo(), drive = get('car.drive'); S.t += dt;
  if (get('chg.charging')) charge(dt);
  if (src === 'telemetrie') { derive(dt, true); return; }
  if (!ign || src === 'aus') { S.v = Math.max(0, S.v - 4 * dt); S.thr = 0; S.brk = S.v > .2 ? .4 : 0; if (S.v < .05 && get('sim.gear') !== 'P' && src === 'aus') patch({ 'sim.gear': 'P', 'sim.handbrake': true, 'sim.accActive': false, 'sim.blinkL': false, 'sim.blinkR': false }); }
  if (get('chg.plugged') && src !== 'aus') { fire('toast', { i: 'plug', t: 'Ladestecker gesteckt', s: 'Anfahren nicht möglich' }); set('sim.src', 'aus'); return; }
  const g = get('nav.active') ? geometry() : null; let want = 0, steer = 0, aLong = 0;
  if (ign && src === 'route') {
    if (get('sim.gear') !== 'D') patch({ 'sim.gear': 'D', 'sim.handbrake': false });
    if (g) {
      if (S.vid !== g.id) { S.vid = g.id; S.vmax = profile(g); }
      const m = get('nav.prog'), i = at(g.c, g.cum, m).i; const a = S.vmax[i], b = S.vmax[Math.min(i + 1, S.vmax.length - 1)], f = (m - g.cum[i]) / (g.cum[i + 1] - g.cum[i] || 1); want = Math.max(Math.sqrt(Math.max(0, a * a + (b * b - a * a) * f)), g.len - m > 6 ? 1.2 : 0);
    } else { // ohne Ziel: abwechslungsreiche Rundfahrt
      demoT += dt; const seq = [[0, 0], [6, 50], [32, 50], [38, 30], [50, 50], [62, 100], [104, 100], [112, 130], [170, 130], [182, 70], [200, 50], [214, 0], [222, 0]]; const T = demoT % 222; let k = seq.findIndex(x => x[0] > T); if (k < 1) k = seq.length - 1; const A = seq[k - 1], B = seq[k]; want = (A[1] + (B[1] - A[1]) * (T - A[0]) / (B[0] - A[0])) / 3.6; patch({ 'sim.limit': [30, 50, 100, 130].find(l => l >= Math.max(A[1], B[1])) || 130 }); steer = Math.sin(S.t * .11) * .16 + Math.sin(S.t * .043) * .1;
    }
    const e = want - S.v; const amax = Math.min(mode.thr * 2.4, 190000 * mode.thr / 2050 / Math.max(6, S.v)); aLong = clamp(e * 1.1, -4.2, amax); S.thr = ease(S.thr, clamp(aLong > .02 ? aLong / amax * .75 + .06 : e > -.4 && S.v > 1 ? .08 : 0, 0, 1), dt * 5); S.brk = ease(S.brk, aLong < -.6 ? clamp(-aLong / 6, 0, 1) : 0, dt * 6);
  } else if (ign && src === 'manuell') {
    read(dt); const G = get('sim.gear'); if (G === 'P' && input.thr > .2) patch({ 'sim.gear': 'D', 'sim.handbrake': false });
    let thr = input.thr, brk = input.brk; const acc = get('sim.accActive');
    if (acc) { if (brk > .1 || S.v < 0) patch({ 'sim.accActive': false }); else { const lead = Math.min(get('sim.accSet') / 3.6, get('sim.lead') < 22 + get('as.accDist') * 9 ? S.v - .4 : 99); const e = lead - S.v; if (thr < .1) { thr = clamp(e * .35 + (S.v > 1 ? .12 : .05), 0, 1); brk = e < -1.5 ? clamp(-e * .06, 0, .5) : 0; } } }
    const amax = Math.min(mode.thr > 1 ? 5.6 : 4.8, 270000 / 2050 / Math.max(5, S.v)); const res = .1 + .00045 * S.v * S.v; const recup = drive !== 'verbrenner' ? get('chg.recup') === 'B' ? 1.5 : get('chg.recup') * .45 : .25;
    aLong = G === 'P' ? -6 : thr * amax * Math.min(1.25, mode.thr) - brk * 9.4 - (S.v > .1 ? res + (thr < .03 ? recup : 0) : 0); if (G === 'D' && thr < .02 && brk < .02 && S.v < 1.6 && !get('sim.hold')) aLong = .6;
    S.thr = thr; S.brk = brk; steer = input.steer * clamp(1.15 - S.v / 60, .22, 1);
    if (get('car.esc') === 'an') { const lat = S.v * S.v * Math.tan(steer * .5) / 2.9; if (Math.abs(lat) > 9) { aLong -= 3; esc(); } }
  }
  const pv = S.v; S.v = Math.max(0, S.v + aLong * dt); if (S.v < .06 && aLong < .1) S.v = 0; S.a = ease(S.a, (S.v - pv) / dt, Math.min(1, dt * 6));
  const vmaxK = 250 / 3.6; if (S.v > vmaxK) S.v = vmaxK;
  const warp = src === 'route' ? get('sim.warp') || 1 : 1; const ds = S.v * dt * warp;
  // Bewegung
  if (g) { const m = Math.min(g.len, get('nav.prog') + ds); const q = at(g.c, g.cum, m), h1 = smoothBearing(g.c, g.cum, m, 7); if (S.v > .3 || !S.set) { const dh = angDiff(get('nav.heading'), h1); steer = src === 'route' ? clamp(angDiff(h1, smoothBearing(g.c, g.cum, m + 6 + S.v * .5, 6)) / 34, -1, 1) : steer; S.set = true; patch({ 'nav.prog': m, 'nav.pos': q.p, 'nav.heading': (get('nav.heading') + dh * Math.min(1, dt * 7) + 360) % 360 }); } S.ay = ease(S.ay, S.v * S.v * steer * .055, Math.min(1, dt * 4)); }
  else if (S.v > .02) { const rev = get('sim.gear') === 'R' ? -1 : 1; const yaw = S.v * rev * Math.tan(steer * .52) / 2.9 * 57.3; const h = (get('nav.heading') + yaw * dt + 360) % 360; patch({ 'nav.heading': h, 'nav.pos': move(get('nav.pos'), h, ds * rev) }); S.ay = ease(S.ay, clamp(S.v * yaw / 57.3, -11, 11), Math.min(1, dt * 5)); } else S.ay = ease(S.ay, 0, dt * 4);
  S.steer = ease(S.steer, steer, Math.min(1, dt * 6)); S.dist = ds;
  if (g && src === 'route') { const n = get('nav.info')?.next; const near = n && n.m < Math.max(35, S.v * 4.5) && !/arrive|round/.test(n.type); const L = near && /left/.test(n.mod), Rr = near && /right/.test(n.mod); if (L !== get('sim.blinkL') || Rr !== get('sim.blinkR')) patch({ 'sim.blinkL': !!L, 'sim.blinkR': !!Rr }); }
  derive(dt, false);
}
let escT = 0; const esc = () => { if (S.t - escT > 2) { escT = S.t; patch({ 'sim.escOn': true }); setTimeout(() => patch({ 'sim.escOn': false }), 1200); } };

function derive(dt, tele) {
  const drive = get('car.drive'), mode = modeInfo(), out = {};
  if (tele) { S.v = get('sim.speed') / 3.6; S.thr = get('sim.throttle'); S.brk = get('sim.brake'); S.steer = get('sim.steer'); S.ay = (get('sim.ay') || 0) * 9.81; S.a = (get('sim.ax') || 0) * 9.81; S.dist = S.v * dt; const g = get('nav.active') && geometry(); if (!get('tele.pos')) { if (g) { const m = Math.min(g.len, get('nav.prog') + S.dist); patch({ 'nav.prog': m, 'nav.pos': at(g.c, g.cum, m).p, 'nav.heading': smoothBearing(g.c, g.cum, m, 7) }); } else if (S.v > .3) { const h = (get('nav.heading') + S.v * Math.tan(S.steer * .5) / 2.9 * 57.3 * dt + 360) % 360; patch({ 'nav.heading': h, 'nav.pos': move(get('nav.pos'), h, S.dist) }); } } }
  const kmh = S.v * 3.6, kwPos = Math.max(0, S.thr) * 1;
  // Getriebe
  let rpm = 0, gear = S.gear; const eng = drive === 'verbrenner' || (drive === 'phev' && (get('chg.ev') !== 'EV' && (kmh > 60 || S.thr > .45 || S.engOn && S.v > 8)) ); S.engOn = eng && get('sim.ign'); if (get('chg.ev') === 'EV' && drive === 'phev' && get('sim.batt') < 3) S.engOn = true;
  if (!tele) {
    if (S.engOn) { const up = mode.shift + S.thr * 3300, dn = mode.shift * .52 + S.thr * 1200; const now = S.t; if (kmh < 4) gear = 1; else if (now - (S.sh || 0) > .55) { if (rpmOf(S.v, gear) > Math.min(6700, up) && gear < 7) { gear++; S.sh = now; } else if (gear > 1 && rpmOf(S.v, gear) < dn && rpmOf(S.v, gear - 1) < 6300) { gear--; S.sh = now; } } S.gear = gear; rpm = Math.max(kmh < 5 ? 760 + S.thr * 1700 : 900, rpmOf(S.v, gear)); if (drive === 'verbrenner' && S.v < .1 && S.brk > .2 && get('sim.src') === 'route') rpm = 0; }
    S.rpm = ease(S.rpm || 0, rpm, Math.min(1, dt * (rpm < (S.rpm || 0) ? 14 : 9))); out['sim.rpm'] = Math.round(S.rpm); out['sim.gearNo'] = S.engOn && S.v > .3 ? gear : drive === 'elektro' ? 0 : S.gear;
    out['sim.speed'] = +kmh.toFixed(2); out['sim.throttle'] = +S.thr.toFixed(3); out['sim.brake'] = +S.brk.toFixed(3); out['sim.steer'] = +S.steer.toFixed(3); out['sim.ax'] = +(-S.a / 9.81 * 1).toFixed(3); out['sim.ay'] = +(S.ay / 9.81).toFixed(3);
  }
  // Leistung: Anteil in Prozent, Rekuperation negativ
  const P = 2050 * S.a * S.v + (170 + .42 * S.v * S.v) * S.v; const pk = 270000; let pw = clamp(P / pk * 100, -100, 100); if (S.thr > .7) pw = Math.max(pw, S.thr * 100 * Math.min(1, S.v / 14 + .3)); if (S.v < .1) pw = 0; S.pw = ease(S.pw || 0, pw, Math.min(1, dt * 7)); out['sim.power'] = +S.pw.toFixed(1); out['sim.kw'] = Math.round(S.pw * 2.7);
  // Limit
  if (get('nav.active')) { const l = limitAt(get('nav.prog')); if (l && !tele) out['sim.limit'] = l; } 
  if (S.t - signT > 1) { signT = S.t; const over = kmh > (get('sim.limit') || 999) + 4; if (over && get('as.isa') && !S.over && get('sim.src') === 'manuell') gong('info'); S.over = over; if (get('as.speedWarnOn') && get('as.speedWarn') && kmh > get('as.speedWarn') && !S.sw) { S.sw = true; gong('warn'); fire('vcmsg', { i: 'isa', t: `Tempowarnung ${get('as.speedWarn')} km/h` }); } else if (kmh < get('as.speedWarn') - 3) S.sw = false; }
  // Verbrauch, Wege
  const km = S.dist / 1000; if (km > 0) {
    const eShare = drive === 'elektro' ? 1 : drive === 'phev' ? (S.engOn ? (S.pw < 0 ? 1 : .15) : 1) : 0; const e = P / 3.6e6 * dt * (S.dist / Math.max(1e-6, S.v * dt)) / (P > 0 ? .88 : 1 / .68) + .9 / 3600 * dt; const cap = drive === 'elektro' ? 83 : 20.7;
    if (eShare) out['sim.batt'] = clamp(get('sim.batt') - e * eShare / cap * 100, 1, 100); if (eShare < 1) out['sim.fuel'] = clamp(get('sim.fuel') - Math.max(0, e * (1 - eShare)) / .33 / 8.9 / 56, .02, 1);
    S.kwh += e; out['sim.odo'] = +(get('sim.odo') + km).toFixed(4); out['sim.trip'] = +(get('sim.trip') + km).toFixed(4); out['sim.tripT'] = get('sim.tripT') + dt; const k = Math.min(.02, km / Math.max(5, get('sim.trip'))); out['sim.tripE'] = +clamp(ease(get('sim.tripE'), clamp(e / Math.max(1e-9, km) * 100, -20, 80), k), 4, 60).toFixed(3);
  }
  const cap = drive === 'elektro' ? 83 : 20.7; out['sim.erange'] = Math.round(get('sim.batt') / 100 * cap * (drive === 'elektro' ? .97 : .9) / (17.8 + Math.max(0, 12 - get('sim.out')) * .28) * 100); out['sim.range'] = Math.round(drive === 'elektro' ? out['sim.erange'] : get('sim.fuel') * 56 / 6.4 * 100 + (drive === 'phev' ? out['sim.erange'] : 0));
  // Temperaturen, Reifen, g-Maxima
  S.oil = ease(S.oil, S.engOn || drive === 'elektro' && S.v > 1 ? 88 + Math.abs(S.pw) * .42 : 70, dt * .012); out['sim.oil'] = +S.oil.toFixed(1); S.bt = ease(S.bt ?? 25, get('sim.out') + 10 + S.brk * S.v * 14, dt * (S.brk > .05 ? .12 : .02)); out['sim.brakeT'] = Math.round(S.bt);
  const bT = ease(get('sim.battT') ?? 21, 24 + Math.abs(S.pw) * .16, dt * .004); out['sim.battT'] = +bT.toFixed(2);
  if (S.v > 5 || !S.tyre) { S.tyre = ease(S.tyre ?? 0, clamp(kmh / 420, 0, .35), dt * .006); out['sim.tires'] = [2.5, 2.5, 2.7, 2.7].map((p, i) => +(p + S.tyre + (i % 2 ? .02 : 0)).toFixed(2)); }
  const gx = (tele ? get('sim.ax') : out['sim.ax']) || 0, gy = (tele ? get('sim.ay') : out['sim.ay']) || 0, gm = Math.hypot(gx, gy); if (gm > .06) { const i = Math.round((Math.atan2(gx, gy) * 180 / Math.PI + 90) / 45 + 8) % 8; const G = get('sim.gmax'); if (gm > G[i] + .01) { const n = [...G]; n[i] = +gm.toFixed(2); out['sim.gmax'] = n; } }
  out['sim.roll'] = +clamp(S.ay * -.35 + Math.sin(S.t * .37) * (get('car.mode') === 'offroad' ? 6 : S.v > 1 ? .4 : 0), -30, 30).toFixed(1); out['sim.pitch'] = +clamp(S.a * -.5 + Math.sin(S.t * .23 + 1) * (get('car.mode') === 'offroad' ? 8 : S.v > 1 ? .6 : 0), -30, 30).toFixed(1); out['sim.alt'] = Math.round(374 + 12 * Math.sin((get('nav.pos')[0] + get('nav.pos')[1]) * 160));
  out['sim.lead'] = +(48 + 26 * Math.sin(S.t * .13) + 8 * Math.sin(S.t * .41)).toFixed(1); out['sim.boost'] = +(S.engOn ? S.thr * Math.min(1, S.rpm / 2600) * 1.6 : 0).toFixed(2); out['sim.ready'] = !S.engOn;
  patch(out); void kwPos; void hold; void lastPatch;
}
// Laden im Zeitraffer
function charge(dt) {
  const b = get('sim.batt'), el = get('car.drive') === 'elektro'; const dc = el ? (b < 60 ? 225 : 225 - (b - 60) * 5) : 11; const kw = Math.max(4, get('chg.acLimit') === 'Reduziert' && !el ? 5.5 : dc) * (.985 + .015 * Math.sin(S.t)); const cap = el ? 83 : 20.7; const f = el ? 20 : 60;
  const n = Math.min(get('chg.target'), b + kw * dt * f / 3600 / cap * 100); patch({ 'chg.power': +kw.toFixed(1), 'sim.batt': n }); if (n >= get('chg.target')) { patch({ 'chg.charging': false, 'chg.power': 0 }); notify({ i: 'plug', t: 'Laden beendet', s: `Ladezustand ${Math.round(n)} %`, app: ['charge'] }); }
}
// ---- Wetter ----
async function weather() {
  if (passive()) return;
  if (!get('net.data')) return; const [lo, la] = get('nav.pos');
  try { const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset&timezone=auto&forecast_days=6`, { referrerPolicy: 'no-referrer' })).json(); const c = j.current.weather_code; patch({ 'sim.out': Math.round(j.current.temperature_2m * 2) / 2, 'sim.weather': kindOf(c), 'sim.wx': j }); } catch { /* ohne Netz bleibt der Demowert */ }
}
export const kindOf = c => (c <= 1 ? 'klar' : c <= 48 ? 'wolkig' : c >= 71 && c <= 77 || c >= 85 && c <= 86 ? 'schnee' : 'regen');

const passive = () => get('net.bridge') && get('net.lead') === false; // ein anderes Geraet rechnet
function lead() {
  announce();
  let last = performance.now(); setInterval(() => { const t = performance.now(), dt = Math.min(.12, (t - last) / 1000); last = t; if (!passive()) tick(dt); }, 50);
  weather(); setInterval(weather, 12 * 60000); setInterval(() => { if (S.v < 1) set('nav.saved', { p: get('nav.pos').map(x => +x.toFixed(5)), h: Math.round(get('nav.heading')) }); }, 20000);
  onEvent('trip-reset', () => patch({ 'sim.trip': 0, 'sim.tripT': 0, 'sim.tripE': 17.5 }));
  onEvent('car', c => { if (c === 'flash') { patch({ 'sim.flash': true }); setTimeout(() => patch({ 'sim.flash': false }), 350); } if (c === 'acc') { if (get('sim.accActive')) patch({ 'sim.accActive': false }); else if (S.v > 5) patch({ 'sim.accActive': true, 'sim.accSet': Math.round(S.v * 3.6 / 5) * 5 }); } if (c === 'set+') set('sim.accSet', Math.min(210, get('sim.accSet') + 5)); if (c === 'set-') set('sim.accSet', Math.max(20, get('sim.accSet') - 5)); });
  on('sim.src', () => { if (get('sim.src') === 'route') { const g = get('nav.active') && geometry(); if (g) S.vid = null; } }, false);
  on('chg.plugged', () => { if (get('chg.plugged')) { patch({ 'sim.src': 'aus' }); } }, false);
}
export function initSim() { if (navigator.locks) navigator.locks.request('mmi26-sim', () => { lead(); return new Promise(() => {}); }); else lead(); }
