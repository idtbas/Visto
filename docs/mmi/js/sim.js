// Fahrsimulation: Demo entlang der Route, manuelles Fahren, ACC, Laden, Verbrauch, Temperaturen.
// Genau ein Fenster rechnet (Web Locks); alle Displays lesen nur den gemeinsamen Zustand.
import { get, set, patch, on, onEvent, fire, announce } from './store.js';
import { geometry, limitAt } from './nav-engine.js';
import { move, angDiff, dist, nearest } from './geo.js';
import { createNet, fetchTile } from './roads.js';
import { createDriver } from './driver.js';
import { height } from './terrain.js';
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

// ---- Strasse, Fahrer, Verkehr ----
let simT = Date.now() / 1000; const wob = (a, b) => Math.sin(simT * a) * .5 + Math.sin(simT * b + 2) * .5;
const stau = (P, m) => { if (P.kind !== 'route') return null; const j = (get('nav.jams') || []).find(x => m > x.a && m < x.b); return j ? Math.max(4, j.v * (.8 + .45 * wob(.21, .083))) : null; };
export const net = createNet(fetchTile); export const D = createDriver(net, { clock: () => simT, jam: stau });
let gid = null, mine = null, latch = 0, wantT = 0, reT = 0, nextPub = 0, startT = 0, brisk = 0, signT = 0;

// Den passenden Weg unter die Raeder legen: Route, freie Fahrt im Strassennetz oder (ohne Netz) freies Lenken
function track() {
  const pos = get('nav.pos'), g = get('nav.active') ? geometry() : null; if (mine && dist(mine, pos) > 30) { D.path = null; gid = null; }
  if (g && gid !== g.id) { const lim = Math.min(g.c.length, 400), q = nearest(g.c.slice(0, lim), g.cum.subarray(0, lim), pos), n = get('nav.prog') > 5 ? get('nav.prog') : q.d < 60 ? q.m : 0; gid = g.id; g.stops = get('nav.stops'); D.route(g, limitAt, n); if (n !== get('nav.prog')) set('nav.prog', n); }
  if (!g && gid) { gid = null; D.path = null; } if (!D.path && get('drv.keep') && !(D.failed > simT)) { D.free(pos, get('nav.heading'), true).then(ok => { D.failed = ok ? 0 : simT + 20; }); }
}
// Blinker und Lenkrad waehlen an der naechsten Moeglichkeit die Strasse
function choose(st, bl) {
  const P = D.path; if (!P) return; const own = get('sim.src') !== 'telemetrie'; /* sonst gehoert der Blinkerhebel dem Spiel */ if (D.turned) { D.turned = false; latch = Math.sign(st); if (own) patch({ 'sim.blinkL': false, 'sim.blinkR': false }); } if (latch && Math.abs(st) < .18) latch = 0; if (D.passed) { if (own && bl === D.passed) patch({ 'sim.blinkL': false, 'sim.blinkR': false }); D.passed = 0; } // Rueckstellung nach dem Abbiegen
  const w = Math.abs(st) > .3 && !latch ? Math.sign(st) : !latch ? bl : 0; if (w === D.want || simT < wantT) return; wantT = simT + (w ? .35 : .8); if (P.kind === 'route') { if (w && D.turn(w, S.v)) patch({ 'nav.away': true }); } else if (w || !D.left) D.turn(w, S.v);
}

function tick(dt) {
  const src = get('sim.src'), ign = get('sim.ign'), mode = modeInfo(), drive = get('car.drive'); S.t += dt;
  if (get('chg.charging')) charge(dt);
  if (get('chg.plugged') && src !== 'aus') { fire('toast', { i: 'plug', t: 'Ladestecker gesteckt', s: 'Anfahren nicht möglich' }); set('sim.src', 'aus'); return; }
  if (src !== 'aus' || S.v > .05) track();
  if (src === 'telemetrie') { derive(dt, true); return; }
  const loops = src === 'route' ? Math.max(1, Math.round(get('sim.warp') || 1)) : 1; let ds = 0, q = null, steer = 0; const v0 = S.v;
  for (let i = 0; i < loops; i++) { simT += dt; const r = drive1(dt, src, ign, mode, drive); ds += Math.abs(r.ds); q = r.q; steer = r.steer; if (get('sim.src') !== src) break; }
  S.a = ease(S.a, (S.v - v0) / dt / loops, Math.min(1, dt * 7)); S.steer = ease(S.steer, steer, Math.min(1, dt * 7)); S.dist = ds;
  if (q) { const h0 = get('nav.heading'), yaw = clamp(angDiff(h0, q.h) / dt / loops, -75, 75), h = Math.abs(yaw) < 75 ? q.h : (h0 + yaw * dt * loops + 360) % 360; S.yaw = ease(S.yaw || 0, S.v > .05 ? yaw : 0, Math.min(1, dt * 9)); const o = { 'nav.pos': q.p, 'nav.heading': h, 'nav.vel': +(ds / dt * (q.rev || 1)).toFixed(3), 'nav.yaw': +(S.yaw * loops).toFixed(2) }; if (D.path?.kind === 'route') o['nav.prog'] = D.m; mine = q.p; patch(o); } else if (get('nav.vel')) { S.yaw = 0; patch({ 'nav.vel': 0, 'nav.yaw': 0 }); }
  S.ay = ease(S.ay, clamp(S.v * (S.yaw || 0) / 57.3, -10.5, 10.5), Math.min(1, dt * 6));
  if (D.offRoute) { D.offRoute = false; reT = S.t; fire('toast', { i: 'route', t: 'Route wird neu berechnet' }); fire('nav', { c: 'reroute' }); } if (get('nav.away') && S.t - reT > 15 && reT) { reT = S.t; fire('nav', { c: 'reroute' }); }
  if (src === 'route') signal(); publish(); derive(dt, false);
}

// Ein Rechenschritt des Wagens
function drive1(dt, src, ign, mode, drive) {
  let aLong = 0, steer = 0, rev = 1; const on = ign && src !== 'aus', auto = on && src === 'route', manual = on && src === 'manuell', k0 = D.path ? D.curve(D.m + S.v * .3) : 0;
  if (!on) { aLong = -clamp(S.v * .9, .6, 2.6); S.thr = ease(S.thr, 0, dt * 6); S.brk = S.v > .2 ? .3 : 0; brisk = 0; if (S.v < .05 && get('sim.gear') !== 'P' && src === 'aus') patch({ 'sim.gear': 'P', 'sim.handbrake': true, 'sim.accActive': false, 'sim.blinkL': false, 'sim.blinkR': false, 'sim.hold': false }); }
  if (auto && get('sim.gear') !== 'D') { patch({ 'sim.gear': 'D', 'sim.handbrake': false }); startT = simT + 1.1; D.reset(); }
  const opt = { auto, thrF: clamp(mode.thr, .75, 1.35), ay: clamp(1.75 + mode.thr * .5, 1.9, 2.6), dist: get('as.accDist'), traffic: get('drv.traffic'), lights: get('drv.lights'), acc: null, frei: 37 };
  if (auto) {
    let a = D.think(dt, S.v, opt); if (a == null) { a = D.path ? 0 : S.v > 8 ? -.6 : clamp((8 - S.v) * .3, 0, 1); } if (simT < startT) a = Math.min(a, 0); aLong = a; pedals(aLong, dt, mode);
  } else if (manual) {
    read(dt); const G = get('sim.gear'); if (G === 'P' && input.thr > .12) patch({ 'sim.gear': 'D', 'sim.handbrake': false }); rev = G === 'R' ? -1 : 1; let thr = input.thr, brk = input.brk; const acc = get('sim.accActive') && G === 'D';
    if (acc && brk > .06) patch({ 'sim.accActive': false }); const a0 = D.think(dt, S.v, { ...opt, acc: acc && brk <= .06 ? get('sim.accSet') / 3.6 : null });
    // Antrieb mit etwas Traegheit, Rekuperation oder Motorbremse beim Gaswegnehmen, Kriechen wie bei der Automatik
    const amax = Math.min(mode.thr > 1 ? 5.8 : 5, 270000 / 2050 / Math.max(5, S.v)), kick = thr > .92 ? 1.12 : 1; brisk = ease(brisk, thr ** 1.35 * kick, Math.min(1, dt * (S.engOn ? 4.5 : 8))); const shift = S.engOn && S.t - (S.sh || -9) < .16 ? .55 : 1; const recup = drive !== 'verbrenner' ? get('chg.recup') === 'B' ? 2.1 : .22 + get('chg.recup') * .5 : .4 + (S.rpm || 0) / 9000; const lift = S.v > .3 ? recup * Math.min(1, S.v / 4) * (1 - Math.min(1, brisk * 14)) : 0;
    aLong = G === 'P' ? -6 : G === 'N' ? -drag() : brisk * amax * Math.min(1.25, mode.thr) * shift - drag() - lift; if (G !== 'P') aLong -= brk ** 1.2 * 9.6; S.thr = thr; S.brk = brk;
    if (acc && a0 != null && thr < .1) { aLong = a0; pedals(a0, dt, mode); }
    const hold = get('sim.hold'); if ((G === 'D' || G === 'R') && S.v < .1 && brk > .25 && !hold) patch({ 'sim.hold': true }); else if (hold && (thr > .03 || G === 'P' || acc && a0 > .05)) patch({ 'sim.hold': false }); if (hold && thr <= .03 && S.v < .4 && !(acc && a0 > .05)) aLong = -2; else if ((G === 'D' || G === 'R') && thr < .02 && brk < .02 && S.v < 1.5 && !acc) aLong = .55;
    // Grenzhaftung in Kurven: das ESC bremst einzelne Raeder ab
    const grip = get('car.esc') === 'aus' ? 9.4 : 8.6, lat = S.v * S.v * Math.abs(k0); if (lat > grip) { aLong = Math.min(aLong, -5.5); if (get('car.esc') !== 'aus') esc(); }
    // Audi pre sense: warnt und bremst vor dem Vordermann
    const L = D.lead; if (L && !L.out && G === 'D') { const gap = L.m - D.m - 4.7, dv = S.v - L.v, ttc = dv > .5 ? gap / dv : 99; if (ttc < 2.6 && S.v > 5 && S.t - (S.ps || -9) > 6) { S.ps = S.t; gong('warn'); fire('vcmsg', { i: 'front', t: 'Abstand! Bitte bremsen' }); } if (ttc < 1.25 && get('as.front') || gap < 1.2) { aLong = Math.min(aLong, gap < 1.2 && dv <= 0 ? 0 : -9); S.brk = Math.max(S.brk, .9); } if (gap < .5) S.v = Math.min(S.v, L.v); }
    choose(input.steer, get('sim.blinkL') ? -1 : get('sim.blinkR') ? 1 : 0);
  } else if (D.path && S.v > .05) D.think(dt, S.v, { ...opt, auto: false });
  aLong -= 9.81 * (S.grade || 0) * (manual && S.v > .1 && !get('sim.accActive') ? 1 : 0);
  S.v = clamp(S.v + aLong * dt, 0, 250 / 3.6); if (S.v < .06 && aLong < .1) S.v = 0; const ds = S.v * dt * rev;
  // Bewegung auf der Strasse; ohne Strassendaten lenkt man frei ueber die Karte
  if (D.path && get('drv.keep') || D.path?.kind === 'route') {
    if (S.v === 0 && S.set) return { ds: 0, q: null, steer: manual ? input.steer * .8 : S.steer }; S.set = true; const q = D.advance(ds, dt, S.v); if (q.end && rev > 0 && D.path.kind === 'free' && D.path.len - D.m < .5 || D.m <= 0 && rev < 0) S.v = 0; const need = clamp(Math.sign(q.k) * Math.min(1, (Math.abs(q.k) * 7.5) ** .8), -1, 1); steer = manual ? clamp(need + input.steer * .45, -1, 1) : need + wob(.9, 2.1) * .004 * Math.min(1, S.v / 10);
    const slip = manual ? clamp(input.steer * .9, -1.15, 1.15) * Math.min(1, S.v / 4) : wob(.23, .11) * .09; S.off = ease(S.off || 0, slip, dt * (manual ? 1.6 : .5)); if (manual && Math.abs(S.off) > .05) q.p = move(q.p, q.h + 90, S.off * .8); q.rev = rev; return { ds, q, steer };
  }
  if (manual) steer = input.steer * clamp(1.15 - S.v / 60, .22, 1); if (S.v < .02) return { ds: 0, q: null, steer };
  const yaw = S.v * rev * Math.tan(steer * .52) / 2.9 * 57.3, h = (get('nav.heading') + yaw * dt + 360) % 360; return { ds, q: { p: move(get('nav.pos'), h, ds), h, rev }, steer };
}
const drag = () => .1 + .00042 * S.v * S.v;
// Pedalstellung, die zur Beschleunigung passt (Automatik, Tempomat)
function pedals(a, dt, mode) { const am = Math.min(5, 270000 / 2050 / Math.max(5, S.v)) * Math.min(1.25, mode.thr), F = (a + drag() + 9.81 * (S.grade || 0)) / am, thr = F > .004 && S.v + a > .05 ? clamp(Math.max(0, F) ** .74, 0, 1) : 0; S.thr = ease(S.thr, D.hold ? 0 : thr, Math.min(1, dt * 6)); S.brk = ease(S.brk, D.hold ? .35 : a < -.75 ? clamp((-a - .4) / 7.5, .05, 1) : 0, Math.min(1, dt * 8)); }
// Blinker setzt der Fahrer rechtzeitig vor dem Abbiegen
function signal() {
  const j = D.next(), s = j ? j.m - D.m : 1e9; let L = false, R = false; if (j && s < Math.max(30, S.v * 4.2)) { L = j.ang < 0; R = !L; } const n = D.path?.kind === 'route' && get('nav.info')?.next; if (n && !L && !R && n.m < Math.max(35, S.v * 6) && /ramp|fork|turn|end|merge/.test(n.type)) { L = /left/.test(n.mod); R = /right/.test(n.mod); }
  if (L || R) S.sig = S.t; if ((L || R || S.t - (S.sig || -9) > .9) && (L !== get('sim.blinkL') || R !== get('sim.blinkR'))) patch({ 'sim.blinkL': L, 'sim.blinkR': R });
}
// Umgebung fuer die Anzeigen: Strasse, Vordermann, Ampel, Hoehe
function publish() {
  const L = D.lead, out = { 'sim.lead': L ? +Math.max(.4, L.m - D.m - 4.7).toFixed(1) : 999, 'sim.leadX': L ? +L.x.toFixed(2) : 0, 'sim.leadB': !!L && (L.a < -.55 || L.v < .3), 'sim.off': +(S.off || 0).toFixed(2), 'sim.curv': D.path ? +((D.curve(D.m + 8) + D.curve(D.m + 16) + D.curve(D.m + 26) + D.curve(D.m + 38)) / 4).toFixed(4) : +(S.steer * .012 / (1 + S.v / 11)).toFixed(4) }; if (get('sim.src') === 'route') out['sim.hold'] = !!D.hold;
  if (S.t > nextPub) {
    nextPub = S.t + .25; const r = D.road; out['sim.road'] = r && D.path ? { k: r.k, ow: r.ow, town: r.town, br: r.br, name: r.name, ref: r.ref, ramp: r.ramp } : null; const t = D.tl; out['sim.tl'] = t && get('drv.lights') ? { s: t.s, left: Math.ceil(t.left), m: Math.round(t.m / 5) * 5, adv: t.adv } : null; out['sim.lights'] = D.path && get('drv.lights') ? D.lights().map(l => ({ p: l.p.map(x => +x.toFixed(6)), s: l.s })) : [];
    const lim = D.path && D.path.lim(D.m); if (get('sim.src') === 'telemetrie') { if (!get('tele.pos')) out['sim.tl'] = null; if (!get('tele.k')?.includes('sim.limit') && !get('tele.pos')) out['sim.limit'] = null; /* fremde Strecke: lieber kein Schild als ein falsches */ } else if (lim != null && get('sim.src') !== 'aus') out['sim.limit'] = lim;
    const h = height(get('nav.pos')); if (h != null) { if (S.h0 == null || dist(S.hp, get('nav.pos')) > 400) { S.h0 = h; S.hp = get('nav.pos'); S.grade = 0; } else { const d = dist(S.hp, get('nav.pos')); if (d > 25) { S.grade = r?.br ? 0 : ease(S.grade || 0, clamp((h - S.h0) / d, -.13, .13), .35); S.h0 = ease(S.h0, h, .7); S.hp = get('nav.pos'); } } S.alt = ease(S.alt ?? h, h, .12); out['sim.alt'] = Math.round(S.alt); }
    if (get('sim.src') === 'route') { const lim2 = out['sim.limit'], fast = r && (r.k <= 1 || lim2 === 0 || lim2 >= 70) && S.v > 12; if (fast && !S.auto) { S.auto = true; out['sim.accActive'] = true; } else if (S.auto && S.v < 7) { S.auto = false; out['sim.accActive'] = false; } if (S.auto) out['sim.accSet'] = lim2 || 130; }
  }
  patch(out);
}
let escT = 0; const esc = () => { if (S.t - escT > 2) { escT = S.t; patch({ 'sim.escOn': true }); setTimeout(() => patch({ 'sim.escOn': false }), 1200); } };

function derive(dt, tele) {
  const drive = get('car.drive'), mode = modeInfo(), out = {};
  if (tele) { S.v = get('sim.speed') / 3.6; S.thr = get('sim.throttle'); S.brk = get('sim.brake'); S.steer = get('sim.steer'); S.ay = (get('sim.ay') || 0) * 9.81; S.a = -(get('sim.ax') || 0) * 9.81; S.dist = S.v * dt; if (!get('tele.pos') && S.v > .05) { simT += dt; if (D.path && get('drv.keep') || D.path?.kind === 'route') { D.think(dt, S.v, { auto: false, thrF: 1, ay: 2.2, dist: 3, traffic: false, acc: null }); choose(S.steer * 2.2, get('sim.blinkL') ? -1 : get('sim.blinkR') ? 1 : 0); const q = D.advance(S.dist, dt, S.v), yaw = angDiff(get('nav.heading'), q.h) / dt; mine = q.p; patch({ 'nav.pos': q.p, 'nav.heading': q.h, 'nav.vel': S.v, 'nav.yaw': clamp(yaw, -75, 75), ...(D.path.kind === 'route' ? { 'nav.prog': D.m } : {}) }); } else { const yaw = S.v * Math.tan(S.steer * .5) / 2.9 * 57.3, h = (get('nav.heading') + yaw * dt + 360) % 360; patch({ 'nav.heading': h, 'nav.pos': move(get('nav.pos'), h, S.dist), 'nav.vel': S.v, 'nav.yaw': yaw }); } publish(); } else if (!get('tele.pos') && get('nav.vel')) patch({ 'nav.vel': 0, 'nav.yaw': 0 }); }
  const kmh = S.v * 3.6;
  if (kmh > 6 && !(S.k0 > 6) && get('sim.handbrake')) out['sim.handbrake'] = false; S.k0 = kmh; // Parkbremse loest beim Anfahren; meldet die Telemetrie sie weiter, gilt deren Wert
  // Getriebe
  let rpm = 0, gear = S.gear; const eng = drive === 'verbrenner' || (drive === 'phev' && (get('chg.ev') !== 'EV' && (kmh > 60 || S.thr > .45 || S.engOn && S.v > 8)) ); S.engOn = eng && get('sim.ign'); if (get('chg.ev') === 'EV' && drive === 'phev' && get('sim.batt') < 3) S.engOn = true;
  if (tele && get('tele.k')?.includes('sim.rpm')) S.engOn = drive !== 'elektro' && get('sim.rpm') > 300;
  if (!tele) {
    if (S.engOn) { const up = mode.shift + S.thr * 3300, dn = mode.shift * .52 + S.thr * 1200; const now = S.t; if (kmh < 4) gear = 1; else if (now - (S.sh || 0) > .55) { if (rpmOf(S.v, gear) > Math.min(6700, up) && gear < 7) { gear++; S.sh = now; } else if (gear > 1 && rpmOf(S.v, gear) < dn && rpmOf(S.v, gear - 1) < 6300) { gear--; S.sh = now; } } S.gear = gear; rpm = Math.max(kmh < 5 ? 760 + S.thr * 1700 : 900, rpmOf(S.v, gear)); if (drive === 'verbrenner' && S.v < .1 && (get('sim.hold') || S.brk > .2)) rpm = 0; }
    S.rpm = ease(S.rpm || 0, rpm, Math.min(1, dt * (rpm < (S.rpm || 0) ? 14 : 9))); out['sim.rpm'] = Math.round(S.rpm); out['sim.gearNo'] = S.engOn && S.v > .3 ? gear : drive === 'elektro' ? 0 : S.gear;
    out['sim.speed'] = +kmh.toFixed(2); out['sim.throttle'] = +S.thr.toFixed(3); out['sim.brake'] = +S.brk.toFixed(3); out['sim.steer'] = +S.steer.toFixed(3); out['sim.ax'] = +(-S.a / 9.81 * 1).toFixed(3); out['sim.ay'] = +(S.ay / 9.81).toFixed(3);
  }
  // Leistung: Anteil in Prozent, Rekuperation negativ
  const P = (2050 * (S.a + 9.81 * (S.grade || 0)) + 170 + .42 * S.v * S.v) * S.v; const pk = 270000; let pw = clamp(P / pk * 100, -100, 100); if (S.thr > .7) pw = Math.max(pw, S.thr * 100 * Math.min(1, S.v / 14 + .3)); if (S.v < .1) pw = 0; S.pw = ease(S.pw || 0, pw, Math.min(1, dt * 7)); out['sim.power'] = +S.pw.toFixed(1); out['sim.kw'] = Math.round(S.pw * 2.7);
  // Hinweise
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
  out['sim.roll'] = +clamp(S.ay * -.35 + Math.sin(S.t * .37) * (get('car.mode') === 'offroad' && S.v > 1 ? 4 : S.v > 1 ? .4 : 0), -30, 30).toFixed(1); out['sim.pitch'] = +clamp((S.grade || 0) * 57.3 + S.a * .3 + Math.sin(S.t * .23 + 1) * (get('car.mode') === 'offroad' && S.v > 1 ? 4 : S.v > 1 ? .3 : 0), -30, 30).toFixed(1); out['sim.boost'] = +(S.engOn ? S.thr * Math.min(1, S.rpm / 2600) * 1.6 : 0).toFixed(2); out['sim.ready'] = !S.engOn;
  if (tele) for (const k of get('tele.k') || []) if (k !== 'sim.handbrake') delete out[k];
  patch(out);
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
  try { const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset&timezone=auto&forecast_days=6`, { referrerPolicy: 'no-referrer' })).json(); const c = j.current.weather_code; patch({ 'sim.out': Math.round(j.current.temperature_2m * 2) / 2, 'sim.weather': get('drv.wetter') === 'echt' ? kindOf(c) : get('sim.weather'), 'sim.wx': j }); } catch { /* ohne Netz bleibt der Demowert */ }
}
export const kindOf = c => (c <= 1 ? 'klar' : c <= 48 ? 'wolkig' : c >= 71 && c <= 77 || c >= 85 && c <= 86 ? 'schnee' : 'regen');

const passive = () => get('net.bridge') && get('net.lead') === false; // ein anderes Geraet rechnet
function lead() {
  announce();
  let last = performance.now(); setInterval(() => { const t = performance.now(), dt = Math.min(1.2, (t - last) / 1000), n = Math.ceil(dt / .1); last = t; if (!passive()) for (let i = 0; i < n; i++) tick(dt / n); }, 50); // holt nach, wenn das Geraet stockt oder das Fenster im Hintergrund liegt
  weather(); setInterval(weather, 12 * 60000); on('drv.wetter', () => { const w = get('drv.wetter'); if (w === 'echt') { const c = get('sim.wx')?.current?.weather_code; if (c != null) set('sim.weather', kindOf(c)); } else set('sim.weather', w === 'nebel' ? 'wolkig' : w); }); setInterval(() => { if (S.v < 1) set('nav.saved', { p: get('nav.pos').map(x => +x.toFixed(5)), h: Math.round(get('nav.heading')) }); }, 20000);
  onEvent('trip-reset', () => patch({ 'sim.trip': 0, 'sim.tripT': 0, 'sim.tripE': 17.5 }));
  onEvent('car', c => { if (c === 'flash') { patch({ 'sim.flash': true }); setTimeout(() => patch({ 'sim.flash': false }), 350); } if (c === 'acc') { if (get('sim.accActive')) patch({ 'sim.accActive': false }); else if (S.v > 5) { patch({ 'sim.accActive': true, 'sim.accSet': Math.max(30, Math.round(S.v * 3.6 / 5) * 5) }); D.reset(); } } if (c === 'set+') set('sim.accSet', Math.min(210, get('sim.accSet') + 5)); if (c === 'set-') set('sim.accSet', Math.max(20, get('sim.accSet') - 5)); });
  on('sim.src', () => { D.reset(); if (get('sim.limit') === null && get('sim.src') !== 'telemetrie') set('sim.limit', 50); if (get('sim.src') !== 'route') { S.auto = false; if (get('sim.src') === 'manuell' && get('sim.accActive')) patch({ 'sim.accActive': false }); } }, false);
  on('chg.plugged', () => { if (get('chg.plugged')) { patch({ 'sim.src': 'aus' }); } }, false);
}
export function initSim() { if (navigator.locks) navigator.locks.request('mmi26-sim', () => { lead(); return new Promise(() => {}); }); else lead(); }
