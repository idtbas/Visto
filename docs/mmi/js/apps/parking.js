// Parkassistent: 360-Grad-Umgebung, Einparkhilfe, assistiertes und trainiertes Parken.
import { register } from '../registry.js';
import { get, set, patch, fire } from '../store.js';
import { h, ico, tap, bind, row, scroller, raf, drag, svg, cleanup, popup, scope, icoBtn, roundBtn, pill, toggleEl } from '../ui.js';
import { parkScene, runner, PATHS } from '../parkscene.js';
import { tempLabel } from '../climatebar.js';
import { beep, gong } from '../media.js';

const VN = { '3d': '3D-Umgebung', front: 'Front', rear: 'Heck', left: 'Rad links', right: 'Rad rechts' };
export const parkSettings = () => [['tgl', 'Automatische Aktivierung', 'park.auto', { sub: 'Bei Annäherung an Hindernisse' }], ['seg', 'Fahrgeschwindigkeit', 'park.speed', { opts: ['Langsam', 'Mittel', 'Schnell'] }], ['seg', 'Warnabstand', 'park.dist', { opts: ['Kurz', 'Normal', 'Lang'] }], ['tgl', 'Rangierbremsassistent', 'park.brake', { value: () => get('park.brake') !== false }], ['sld', 'Signalton vorne', 'snd.parkFront', { max: 9 }], ['sld', 'Signalton hinten', 'snd.parkRear', { max: 9 }], ['tgl', 'Anhängerassistent', 'park.trailer']];
const PLACE = [['work', 'Arbeit'], ['route', 'Anderer Ort'], ['parking', 'Garage'], ['grid', 'Wohnung'], ['home', 'Zuhause']];

function render(ctx) {
  const ov = h('div.pk'); (ctx.host.closest('.disp') || ctx.host).append(ov); cleanup(() => ov.remove());
  const top = h('canvas'), cam = h('canvas.noscroll'), warn = h('span.st'), status = h('span.tx'), sens = svg('', '0 0 435 726', 'sens'), way = svg('', '0 0 435 726', 'way'), info = icoBtn('info', () => popup(ov, { title: 'Parkassistent', text: 'Beobachten Sie immer das Umfeld des Fahrzeugs. Die Assistenzsysteme unterstützen Sie, die Verantwortung bleibt beim Fahrer. Diese Ansicht ist eine Simulation und zeigt keine echten Kamerabilder.', actions: [{ label: 'OK', primary: true }] }), 'inf', 'Info');
  let mode = 'park', slot = 'quer', scene = null, run = null, state = 'found', learn = null, wait = 0, bp = 0, panelScope = null, muted = false;
  const T = (t, i) => { status.replaceChildren(i ? ico(i) : '', t); };
  // Werkzeugspalte
  const tool = (i, l, fn, on) => { const b = tap(h('button', { type: 'button', 'aria-label': l }, ico(i)), fn); if (on) b._on = on; return b; };
  const tools = [tool('parkP', 'Parkassistent', () => setMode('park'), () => mode === 'park'), tool('parkTrain', 'Trainiertes Parken', () => setMode('train'), () => mode === 'train'), tool('unpark', 'Ausparken', () => setMode('unpark'), () => mode === 'unpark'), tool('tow', 'Anhängerassistent', () => { set('park.trailer', !get('park.trailer')); T(get('park.trailer') ? 'Anhängerassistent bereit' : 'Anhängerassistent aus'); mark(); }, () => get('park.trailer')), tool('brakeCone', 'Rangierbremse', () => { set('park.brake', get('park.brake') === false); T(get('park.brake') !== false ? 'Rangierbremsassistent ein' : 'Rangierbremsassistent aus'); mark(); }), tool('gear', 'Einstellungen', () => ctx.settings('Einparkhilfe', parkSettings)), tool('speaker', 'Ton', () => { muted = !muted; mark(); })];
  const col = h('div.tc', h('div.ti', tools), h('div.tb2', tempLabel('climate.tempL'), h('div', tap(h('button', { type: 'button' }, ico('defrost'), h('small', 'MAX')), () => set('climate.defrost', !get('climate.defrost'))), tap(h('button', { type: 'button', 'aria-label': 'Heckscheibe' }, ico('rear')), () => set('climate.rear', !get('climate.rear'))))));
  const mark = () => { tools.forEach(b => b.classList.toggle('on', !!b._on?.())); tools[6].style.opacity = muted ? .4 : 1; tools[4].style.opacity = get('park.brake') === false ? .4 : 1; };
  const act = pill('', () => press(), 'act'), right = h('div.pr'), camBox = h('div.cam', cam);
  const vb = roundBtn(svg('<text x="24" y="22" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor" stroke="none">360°</text><path d="M8 27c4 9 26 9 32 1M14 34l-7-6 8-3" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>', '0 0 48 48'), () => { if (mode === 'train') showList(false); view('3d'); }, 'v360');
  const gb = roundBtn('ghostCar', () => { scene.ghost = !scene.ghost; if (scene.view !== '3d') view('3d'); scene.touch(); gb.classList.toggle('white', scene.ghost); }, 'gst'), cy = roundBtn('camera', () => { const o = ['3d', 'front', 'rear', 'left', 'right']; view(o[(o.indexOf(scene.view) + 1) % 5]); }, 'cyc');
  const topBox = h('div.tp3', top, sens, way, h('b.z1'), h('b.z2'), act, vb); right.append(camBox, gb, cy);
  tap(topBox.querySelector('.z1'), () => view('front')); tap(topBox.querySelector('.z2'), () => view('rear'));
  const view = v => { if (!scene) return; scene.view = v; T('Kameraansicht: ' + VN[v]); vb.classList.toggle('white', v === '3d'); };
  ov.append(h('div.ph', icoBtn('close', () => ctx.back(), 'x', 'Schließen'), h('span.lk', svg('<path d="M24 6 45 42H3z" fill="#fff" stroke="#e0122b" stroke-width="5" stroke-linejoin="round"/><path d="M24 19v11M24 35v1" stroke="#1b2137" stroke-width="4" stroke-linecap="round"/>'), 'Umfeld beachten!'), status, info), col, topBox, right, warn);
  const fit = () => { const k = Math.min(1.5, devicePixelRatio || 1); for (const c of [top, cam]) { const p = c.parentNode; const w = Math.round(p.clientWidth * k), hh = Math.round(p.clientHeight * k); if (w && (c.width !== w || c.height !== hh)) { c.width = w; c.height = hh; } } scene?.touch(); }; const ro = new ResizeObserver(fit); ro.observe(topBox); ro.observe(camBox); cleanup(() => ro.disconnect());
  { let a, e; drag(cam, { start: () => { if (scene.view !== '3d') view('3d'); a = scene.orb.a; e = scene.orb.e; }, move: p => { scene.orb.a = a - p.dx / 210; scene.orb.e = Math.max(.12, Math.min(1.35, e + p.dy / 260)); scene.touch(); } }); }

  const put = p => { Object.assign(scene.pose, p); scene.touch(); };
  const startPose = () => { const r = runner(slot); return { ...r.at(), steer: 0 }; };
  function setMode(m) {
    mode = m; run = null; learn = null; mark(); closeList();
    if (m === 'park') { state = 'found'; put(startPose()); act.textContent = 'Start'; T('Parklücke gefunden. Bremse treten und „Start“ antippen.'); slotPick(); }
    if (m === 'unpark') { state = 'found'; const r = runner(slot, true); put({ ...r.at(), steer: 0 }); act.textContent = 'Start'; T('Ausparken bereit. Bremse treten und „Start“ antippen.'); slotPick(); }
    if (m === 'train') { state = 'list'; put(startPose()); showList(true); }
    act.style.display = m === 'train' ? 'none' : ''; drawWay();
  }
  function slotPick() { right.querySelector('.slots')?.remove(); right.append(h('div.slots', Object.entries(PATHS).map(([k, p]) => { const b = tap(h('button' + (k === slot ? '.on' : ''), { type: 'button' }, p.name), () => { slot = k; setMode(mode); }); return b; }))); }
  function press() {
    if (learn) { gong('info'); const L = learn; learn = null; run = null; act.style.display = 'none'; chooseName(L); return; }
    if (state === 'found' || state === 'pause') { if (state === 'found') run = runner(slot, mode === 'unpark'); state = 'run'; act.textContent = 'Abbrechen'; right.querySelector('.slots')?.remove(); wait = .8; gong('info'); }
    else if (state === 'run') { state = 'pause'; act.textContent = 'Fortsetzen'; T('Parkvorgang angehalten. Bremse gedrückt halten.'); }
    else if (state === 'end') { mode === 'park' ? setMode('unpark') : setMode('park'); }
  }
  function drawWay() {
    const show = mode === 'train' && state === 'list'; topBox.classList.toggle('dark', show); way.innerHTML = ''; if (!show) return; const r = runner(slot); const all = r.parts.flatMap(p => p.pts); const xs = all.map(p => p.x), zs = all.map(p => p.z), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, k = 36; const X = p => 218 - (p.z - mz) * k * -1 * -1, Y = p => 350 + (p.x - mx) * k; const off = (d) => r.parts.map(p => p.pts.map((q, i) => `${i ? 'L' : 'M'}${(X({ z: q.z + Math.cos(q.h) * d }) ).toFixed(1)} ${(Y({ x: q.x + Math.sin(q.h) * d })).toFixed(1)}`).join('')).join(''); const car = (q, rot) => `<g transform="translate(${X(q)} ${Y(q)}) rotate(${rot})"><rect x="-15" y="-60" width="30" height="78" rx="11" fill="#eef0f4" stroke="#0b0e18" stroke-width="2"/><path d="M-11-36q11-7 22 0l-2 12h-18zM-10 6h20l1 7h-22z" fill="#1b2137"/></g>`; const a = r.at(), e = r.parts.at(-1).pts.at(-1); way.innerHTML = `<path d="${off(.75)}${off(-.75)}" fill="none" stroke="#58c43a" stroke-width="3.500"/>` + car({ x: a.x + 1.355, z: a.z }, 0) + car(e, -e.h * 180 / Math.PI * 1) + `<path d="M${X(e) - 24} ${Y(e) - 66}h48v92h-48z" fill="none" stroke="#e0122b" stroke-width="2" stroke-dasharray="6 6" transform="rotate(${-e.h * 180 / Math.PI} ${X(e)} ${Y(e)})"/>`;
  }
  function closeList() { panelScope?.dispose(); panelScope?.el.remove(); panelScope = null; }
  function showList(v) {
    closeList(); if (!v) { state = 'view'; drawWay(); return; } state = 'list'; drawWay(); T('Trainiertes Parken: Parkplatz auswählen oder neu anlernen.'); let sel = 0;
    panelScope = scope(() => { const list = h('div.list'); const d = () => list.replaceChildren(h('div.sec', 'Parkplatz in der Nähe'), ...get('park.trained').map((p, i) => row(p.n, { icon: p.icon, on: i === sel, right: i === sel ? icoBtn('trash', e => { e.stopPropagation(); set('park.trained', get('park.trained').filter((_, j) => j !== i)); d(); }, '', 'Löschen') : h('span.val', p.m + ' m'), tap: () => { sel = i; slot = p.slot || 'quer'; state = 'list'; put(startPose()); drawWay(); act.style.display = ''; act.textContent = 'Start'; T('Trainiertes Parken: bereit. Bremse treten und „Start“ antippen, um den Parkvorgang zu beginnen.'); go = p; d(); } }))); let go = null; d(); const el = h('div.trl.card', h('div.h', icoBtn('back', () => setMode('park'), '', 'Zurück'), 'Trainiertes Parken'), h('div', { style: 'flex:1;min-height:0' }, scroller(list, { cls: 'inlist' })), h('div', { style: 'padding:14px' }, pill([ico('plus'), 'Neuen Parkplatz anlernen'], startLearn, 'navy.wide'))); return el; });
    right.append(panelScope.el);
    act.onclick = null;
  }
  function startLearn() { closeList(); state = 'learn'; learn = { m: 0 }; slot = 'quer'; put(startPose()); run = runner(slot); wait = 1; act.style.display = ''; act.textContent = 'Speichern'; view('front'); drawWay(); T('Trainiertes Parken: Einparkvorgang wird aufgezeichnet.'); }
  function chooseName(L) { popup(ov, { title: 'Parkplatz speichern als', items: PLACE.map(([i, n]) => ({ label: n, icon: i, fn: () => { set('park.trained', [{ n, icon: i, m: Math.max(3, Math.round(L.m)), slot }, ...get('park.trained').filter(x => x.n !== n)]); setMode('train'); T('Trainiertes Parken: Parkplatz angelernt. Sie können jetzt das Ausparken anlernen.'); } })), onclose: () => { if (state === 'learn') setMode('train'); } }); }

  const SP = { Langsam: .8, Mittel: 1.25, Schnell: 1.8 };
  raf(dt => {
    if (!scene) return;
    if (state === 'list' && mode === 'train' && act.textContent === 'Abbrechen') state = 'run';
    if (run && (state === 'run' || state === 'learn')) {
      if (wait > 0) wait -= dt; else {
        const a = run.at(), end = run.step(SP[get('park.speed')] * dt); put(run.at()); if (learn) learn.m = run.dist;
        if (state === 'run') T(a.dir > 0 ? 'Vorwärts – Lenkung, Gas und Bremse werden übernommen' : 'Rückwärts – Lenkung, Gas und Bremse werden übernommen', 'steering');
        if (scene.view !== '3d') { const v = a.dir > 0 ? 'front' : 'rear'; if (v !== scene.view) { scene.view = v; } }
        if (end === 'gear') { wait = .9; beep(880, .06, .05); } if (end === 'end') { gong('info'); if (learn) { T('Trainiertes Parken: Ziel erreicht. Zum Sichern „Speichern“ antippen.'); state = 'learned'; } else { state = 'end'; act.textContent = mode === 'park' ? 'Ausparken' : 'Einparken'; T(mode === 'unpark' ? 'Ausparken beendet. Bitte übernehmen Sie die Lenkung.' : 'Parkvorgang beendet. Fahrzeug ist gesichert.'); set('sim.gear', 'P'); } }
      }
    } else if (get('sim.src') === 'manuell' && get('sim.speed') > .05 && state !== 'list') { const p = scene.pose, v = Math.min(3.5, get('sim.speed') / 3.6) * (get('sim.gear') === 'R' ? -1 : 1), st = get('sim.steer'); const nh = p.h - v * Math.tan(st * .55) / 2.9 * dt; const s = scene.sensors(); const near = Math.min(...(v > 0 ? s.f : s.r)); if (!(get('park.brake') !== false && near < .16)) put({ h: nh, x: p.x - Math.cos(nh) * v * dt, z: p.z + Math.sin(nh) * v * dt, steer: st, dir: v < 0 ? -1 : 1 }); else { T('Rangierbremse hat ausgelöst'); fire('car', 'stop'); } }
    scene.tick(); if ((bp -= dt) < -.05) { bp = .1; sensorsDraw(); }
  });
  let nextBeep = 0;
  function sensorsDraw() {
    if (topBox.classList.contains('dark')) { sens.innerHTML = ''; return; } const s = scene.sensors(), H = topBox.clientHeight, W = topBox.clientWidth, k = H / 8; sens.setAttribute('viewBox', `0 0 ${W} ${H}`); const cx = W / 2, cy = H / 2, c = d => (d < .35 ? '#f0202c' : d < .75 ? '#ff9a1f' : '#f4d31f'); let o = '';
    s.f.forEach((d, i) => { if (d < 1.4) { const x = cx + (i - 1.5) * k * .56, y = cy - 2.42 * k - d * k * .5 + Math.abs(i - 1.5) * k * .13; o += `<path d="M${x - k * .24} ${y}q${k * .24} ${-k * .1} ${k * .48} 0" stroke="${c(d)}" stroke-width="7" fill="none" stroke-linecap="round" transform="rotate(${(i - 1.5) * 13} ${x} ${y})"/>`; } });
    s.r.forEach((d, i) => { if (d < 1.4) { const x = cx + (i - 1.5) * k * .56, y = cy + 2.42 * k + d * k * .5 - Math.abs(i - 1.5) * k * .13; o += `<path d="M${x - k * .24} ${y}q${k * .24} ${k * .1} ${k * .48} 0" stroke="${c(d)}" stroke-width="7" fill="none" stroke-linecap="round" transform="rotate(${-(i - 1.5) * 13} ${x} ${y})"/>`; } });
    [[s.l, -1], [s.rt, 1]].forEach(([a, sd]) => a.forEach((d, i) => { if (d < .9) o += `<path d="M${cx + sd * (.98 + d * .5) * k} ${cy + (i ? .5 : -1.6) * k}v${k * 1.1}" stroke="${c(d)}" stroke-width="6" stroke-linecap="round"/>`; })); if (learn) o += `<g><rect x="${cx - 44}" y="${cy - 26}" width="88" height="64" rx="8" fill="#0b0e18d0"/><circle cx="${cx}" cy="${cy - 10}" r="7" fill="#f0202c"/><text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="25" font-weight="650" fill="#fff">${Math.round(learn.m)} m</text></g>`; sens.innerHTML = o;
    const f = Math.min(...s.f), rr = Math.min(...s.r), moving = state === 'run' && wait <= 0 || state === 'learn' || get('sim.speed') > .1, m = scene.pose.dir > 0 ? f : rr; const t = performance.now(); if (moving && !muted && m < 1.1 && get('snd.park' + (scene.pose.dir > 0 ? 'Front' : 'Rear')) && t > nextBeep) { beep(scene.pose.dir > 0 ? 1450 : 980, .05, .02 * get('snd.park' + (scene.pose.dir > 0 ? 'Front' : 'Rear')), 'square'); nextBeep = t + Math.max(90, m * 620); }
  }
  act.addEventListener('click', () => { if (mode === 'train' && state === 'list') { closeList(); run = runner(slot); state = 'run'; wait = .8; act.textContent = 'Abbrechen'; view('3d'); drawWay(); } }, true);
  let dead = false; cleanup(() => { dead = true; scene?.dispose(); }); T('Umgebung wird geladen …'); act.style.display = 'none';
  parkScene(top, cam).then(s => { if (dead) return s.dispose(); scene = s; window.__park = s; fit(); setMode('park'); view('3d'); T('Parklücke gefunden. Bremse treten und „Start“ antippen.'); }).catch(e => { console.warn(e); T('3D-Darstellung nicht verfügbar'); });
  return h('div');
}
register('parking', { label: 'Parkassistent', icon: 'parking', full: render, settings: () => parkSettings() });
