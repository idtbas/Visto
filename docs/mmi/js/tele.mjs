// Telemetrie: liest die UDP-Pakete der Spiele und uebersetzt sie in Fahrsignale.
// Laeuft im Browser (Kopplung mit BeamNG) und in der Bruecke (Node), deshalb ohne Abhaengigkeiten.
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => (Number.isFinite(+v) ? +v : undefined);

/** OutGauge (Live for Speed, BeamNG.drive), v ist ein DataView */
export function outgauge(v) {
  if (v.byteLength < 92) return null; const f = o => v.getFloat32(o, true), L = v.getUint32(44, true);
  return { speed: Math.abs(f(12)) * 3.6, rpm: f(16), boost: f(20), water: f(24) > 1 ? f(24) : undefined, fuel: f(28), oil: f(36) > 1 ? f(36) : undefined, throttle: f(48), brake: f(52), gear: v.getUint8(10) - 1, highbeam: L & 2, handbrake: L & 4, blinkL: L & 32, blinkR: L & 64, lamps: L };
}
/** MotionSim von BeamNG.drive: Kennung "BNG1", danach Position in Metern (x Ost, y Nord, z oben) */
export function motion(v) { return v.byteLength < 88 || v.getUint32(0, true) !== 0x31474e42 ? null : { x: v.getFloat32(4, true), y: v.getFloat32(8, true), z: v.getFloat32(12, true) }; }

/** Einheitliches Format: speed km/h, rpm, gear (-1 R, 0 N, 1..), throttle/brake 0..1, steer -1..1, ax (Bremsen positiv) und ay (rechts positiv) in g, fuel 0..1 */
export function toPatch(t) {
  const d = {}, put = (k, v) => { if (v !== undefined && v === v) d[k] = v; }; const f = (k, key, a = -1e9, b = 1e9) => { if (t[k] != null && num(t[k]) !== undefined) put(key, cl(num(t[k]), a, b)); }; const b = (k, key) => { if (t[k] != null) put(key, !!t[k]); };
  f('speed', 'sim.speed', 0, 450); f('rpm', 'sim.rpm', 0, 20000); f('throttle', 'sim.throttle', 0, 1); f('brake', 'sim.brake', 0, 1); f('steer', 'sim.steer', -1, 1); f('ax', 'sim.ax', -5, 5); f('ay', 'sim.ay', -5, 5); f('fuel', 'sim.fuel', 0, 1); f('oil', 'sim.oil', -40, 250); f('water', 'sim.water', -40, 200); f('red', 'tele.red', 0, 20000); f('top', 'tele.top', 6, 20); f('limit', 'sim.limit', 0, 300); f('boost', 'sim.boost', -1, 5); f('battery', 'sim.batt', 0, 100); f('odo', 'sim.odo', 0, 1e7); f('cruiseSet', 'sim.accSet', 0, 300);
  b('handbrake', 'sim.handbrake'); b('blinkL', 'sim.blinkL'); b('blinkR', 'sim.blinkR'); b('hazard', 'sim.hazard'); b('highbeam', 'sim.flash'); b('cruise', 'sim.accActive'); b('ignition', 'sim.ign'); b('shift', 'tele.shift'); if (typeof t.warn === 'string') d['sim.warn'] = t.warn; if (Array.isArray(t.xy)) d['tele.xy'] = t.xy;
  if (t.gear != null) { const g = typeof t.gear === 'string' && !/^-?\d+$/.test(t.gear) ? t.gear.toUpperCase() : +t.gear; if (typeof g === 'number') { d['sim.gear'] = g < 0 ? 'R' : g === 0 ? 'N' : 'D'; if (g > 0) d['sim.gearNo'] = Math.min(10, g); } else if (/^[PRNDSB]$/.test(g)) d['sim.gear'] = g; }
  if (Array.isArray(t.pos) && t.pos.length === 2 && t.pos.every(v => num(v) !== undefined) && Math.abs(t.pos[1]) < 86) { d['nav.pos'] = t.pos.map(Number); d['tele.pos'] = true; } if (num(t.heading) !== undefined && t.heading != null) d['nav.heading'] = ((+t.heading % 360) + 360) % 360;
  const k = Object.keys(d); if (!k.length) return null; d['tele.k'] = k; return d; // tele.k: diese Werte misst das Spiel, die eigene Rechnung laesst sie in Ruhe
}

// Kontrollleuchten von OutGauge, die das Spiel wirklich schaltet: Regelung aktiv, Oeldruck, Ladestrom (Motor aus), ABS regelt
const LAMPS = [['esc', 16], ['oil', 256], ['batt', 512], ['abs', 1024]];

/** Fuehrt die Pakete von BeamNG.drive zusammen: Tacho aus OutGauge, Querkraft und Lenkung aus der gefahrenen Spur (MotionSim) */
export function beam() {
  let p0 = null, psi = null, kap = 0, v = 0, rev = false, hist = [], ax = 0, bl = -1e9, br = -1e9, mAt = -1e9, bad = -1e9, sh = false, red = 0, top = 8; const lit = {};
  return {
    packet(bytes, now) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), m = motion(dv);
      if (m) {
        mAt = now; if (!p0) { p0 = m; return null; } const dx = m.x - p0.x, dy = m.y - p0.y, d = Math.hypot(dx, dy);
        if (d > 60) { p0 = m; psi = null; kap = 0; } else if (d >= Math.max(1, v * .08)) { const a = Math.atan2(dx, dy) + (rev ? Math.PI : 0); if (psi !== null) { const da = Math.atan2(Math.sin(a - psi), Math.cos(a - psi)); kap += (cl(da / d * (rev ? -1 : 1), -.2, .2) - kap) * .35; } psi = a; p0 = m; }
        return null;
      }
      const t = outgauge(dv); if (!t) return null; v = t.speed / 3.6; rev = t.gear < 0;
      hist.push([now, v]); while (hist.length > 2 && now - hist[0][0] > 350) hist.shift(); const dt = (now - hist[0][0]) / 1000; if (dt > 1.5) hist = [[now, v]]; else if (dt > .12) ax += (cl(-(v - hist[0][1]) / dt / 9.81, -3, 3) - ax) * .4; t.ax = v < .3 ? 0 : +ax.toFixed(3);
      if (v < .8) kap = 0; if (now - mAt < 1500) { t.ay = +cl(v * v * kap / 9.81, -3, 3).toFixed(3); t.steer = +cl(kap * 6, -1, 1).toFixed(3); }
      // Die Blinkerlampe des Spiels geht an und aus, der Hebel dahinter bleibt an
      if (t.blinkL) bl = now; if (t.blinkR) br = now; const l = now - bl < 900, r = now - br < 900; t.hazard = l && r; t.blinkL = l && !r; t.blinkR = r && !l;
      t.warn = LAMPS.filter(([k, b]) => { if (t.lamps & b) lit[k] = now; return now - (lit[k] ?? -1e9) < 350; }).map(l => l[0]).join(' ');
      // Schaltblitz: Manche Fahrzeuge belegen das Bit mit etwas anderem, dann leuchtet es auch im Leerlauf und zaehlt nicht
      if (t.lamps & 1 && t.rpm < 2500) { bad = now; red = 0; } const s = !!(t.lamps & 1) && t.rpm >= 2500 && now - bad > 30000; if (s && !sh) red = Math.round(t.rpm / 100) * 100; sh = t.shift = s; t.red = red;
      while (t.rpm > top * 1000 + 100 && top < 20) top += 2; t.top = top; if (p0 && now - mAt < 1500) t.xy = [+p0.x.toFixed(2), +p0.y.toFixed(2), +(psi ?? 0).toFixed(4)];
      if (t.gear === 0 && t.handbrake && v < .3) t.gear = 'P'; return toPatch(t);
    },
  };
}
