// Verbindung zu den AirPods: Safari gibt die Kopfsensoren nicht an Webseiten. Die kostenlose App „Sensor Logger“ darf sie lesen und schickt sie
// über ihre „Sandbox“ live und direkt (WebRTC) hierher. Beschreibung: github.com/tszheichoi/awesome-sensor-logger, SANDBOX.md
export const APP = 'https://apps.apple.com/app/sensor-logger/id1531582925';
const G = 9.80665, wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), AX = { yaw: 'rotationRateZ', pitch: 'rotationRateX', roll: 'rotationRateY' };

/** Bringt die Messwerte in eine feste Zählweise: yaw + nach links, pitch + nach oben, roll + zur rechten Schulter; x rechts, y vorn, z oben;
 *  a = wirkliche Beschleunigung in g ohne Schwerkraft. Je nach Fassung und Einstellung der App sind Vorzeichen und Einheiten verschieden,
 *  die Drehrate ist es nie. Daran werden die anderen Werte ausgerichtet. */
export class Sinn {
  constructor(turn = () => {}) { this.turn = turn; this.s = { yaw: -1, pitch: -1, roll: 1 }; this.k = { yaw: 0, pitch: 0, roll: 0 }; this.l = null; this.u = 1; this.q = 0; this.n = 0; this.v = 0; }
  take(v, t) {
    const l = this.l; if (l && t <= l.t) return null; if (!['yaw', 'pitch', 'roll'].every((c) => Number.isFinite(v?.[c]))) return null; const dt = l ? (t - l.t) / 1000 : 9; this.l = { t, yaw: v.yaw, pitch: v.pitch, roll: v.roll };
    const w = Object.fromEntries(Object.entries(AX).map(([c, k]) => [c, +v[k] || 0])), top = Math.max(...Object.values(w).map(Math.abs));
    if (dt < .3 && top > .2) for (const c in AX) if (Math.abs(w[c]) > top * .7) { const d = wrap(v[c] - l[c]); if (Math.abs(d) > .6) continue; this.k[c] = Math.max(-.3, Math.min(.3, this.k[c] + d * w[c])); if (Math.abs(this.k[c]) > .02 && Math.sign(this.k[c]) !== this.s[c]) { this.s[c] *= -1; this.turn(c); } }
    const yaw = v.yaw * this.s.yaw, pitch = v.pitch * this.s.pitch, roll = v.roll * this.s.roll, has = ['accelerationX', 'accelerationY', 'accelerationZ', 'rotationRateX'].every((k) => Number.isFinite(v[k]));
    // zeigt die gemeldete Schwerkraft nach unten (iOS) oder nach oben (vereinheitlicht)? Danach richtet sich das Vorzeichen der Beschleunigung
    const g = [+v.gravityX, +v.gravityY, +v.gravityZ], gl = Math.hypot(...g); if (gl > .1) { const cp = Math.cos(pitch), e = -cp * Math.sin(roll) * g[0] + Math.sin(pitch) * g[1] + cp * Math.cos(roll) * g[2]; this.v += (Math.sign(e) - this.v) * .1; } const vz = this.v < -.2 ? -1 : 1;
    // Beschleunigung in m/s² oder in g: am Kopf liegt das Verhältnis zur Drehrate nie unter 0,03 g je rad/s
    const a = has && ['X', 'Y', 'Z'].map((c) => v['acceleration' + c] / G), r = has && [w.pitch, w.roll, w.yaw]; if (has) { const h = Math.hypot(...r), b = Math.hypot(...a); if (h > .1 && b > 0) { this.n++; this.q += (Math.log10(b / h) - this.q) / Math.min(this.n, 200); if (this.n > 60) this.u = this.q < -1.72 ? G : 1; } }
    return { yaw, pitch, roll, a: a ? a.map((c) => c * this.u * vz) : [0, 0, 0], r: r || [0, 0, 0], t, side: v.devicelocation === 'right' ? 'right' : 'left' };
  }
}

const neu = () => 'kopfkino-' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Wartet auf Sensor Logger. s: laden, bereit, kommt (iPhone meldet sich), da (verbunden, noch nichts gemessen), an, netz, alt */
export class Funk {
  constructor(a) { this.a = a; this.s = 'laden'; try { [this.id, this.pass] = (sessionStorage.getItem('kopfkino.funk') || '').split(' '); } catch {} if (!/^kopfkino-\w{16}$/.test(this.id) || !this.pass) this.frisch(); this.sinn = new Sinn((c) => a.turn?.(c)); this.t = 0; }
  /** Kennung und Schlüssel dazu: nur mit beidem gibt die Vermittlung die alte Kennung nach einer Pause wieder heraus */
  frisch() { this.id = neu(); this.pass = neu().slice(9); this.nein = 0; try { sessionStorage.setItem('kopfkino.funk', this.id + ' ' + this.pass); } catch {} }
  get link() { return 'sensorlogger://sandbox/' + this.id; }
  set(s) { if (this.s !== s) { this.s = s; this.a.state(s); } }
  async open() { if (this.up) return; this.up = true; try { this.M = await import('./peer.js'); } catch { this.up = false; setTimeout(() => this.open(), 4000); return this.set('netz'); } if (!window.RTCPeerConnection) return this.set('alt'); this.a.code?.(); this.host(); if (this.uhr) return; this.uhr = setInterval(() => this.check(), 1000); for (const e of ['visibilitychange', 'resume', 'pageshow']) document.addEventListener(e, () => !document.hidden && this.back()); }
  host() {
    this.peer?.destroy(); const p = (this.peer = new this.M.Peer(this.id, { debug: 0, token: this.pass })), me = () => p === this.peer; p.on('open', () => { if (!me()) return; this.nein = 0; if (!this.c) this.set('bereit'); }); p.on('connection', (c) => me() && this.take(c));
    p.on('error', (e) => { if (!me()) return; const k = e?.type; if (k === 'unavailable-id') { if (++this.nein > 5) { this.frisch(); this.a.code?.(); } this.set('laden'); clearTimeout(this.again); this.again = setTimeout(() => this.host(), 3000); } else if (k === 'browser-incompatible') this.set('alt'); else if (['network', 'server-error', 'socket-error', 'socket-closed', 'ssl-unavailable'].includes(k)) this.lost(); }); p.on('disconnected', () => me() && !this.c && this.lost());
  }
  /** Vermittlung weg: gleich noch mal versuchen, die Kennung bleibt gleich */
  lost() { if (!this.c) this.set('netz'); clearTimeout(this.again); this.again = setTimeout(() => this.wake(), 3000); }
  wake() { const p = this.peer; if (!p || !this.M || (p.open && !p.disconnected)) return; if (p.destroyed || !p.disconnected) this.host(); else try { p.reconnect(); } catch { this.host(); } }
  /** Zurück aus dem Hintergrund (auf demselben Gerät war gerade Sensor Logger vorn): Fristen neu, gleich wieder nach Werten fragen */
  back() { const now = performance.now(); if (now - (this.zur || -1e9) < 500) return; this.zur = this.tick = this.at = now; if (this.c?.open) { this.t = now; setTimeout(() => this.t === now && this.ask(), 800); this.t0 = now; } this.wake(); this.a.zurueck?.(); }
  /** Neue Verbindung vom iPhone; die jüngste gilt */
  take(c) {
    const old = this.c; this.c = c; this.at = performance.now(); if (old && old !== c) old.close(); this.set('kommt');
    c.on('open', () => { if (c !== this.c) return; this.sinn.l = null; this.t = 0; this.set('da'); this.send({ type: 'setName', playerName: 'Kopfkino' }); this.ask(); });
    c.on('data', (m) => { if (c !== this.c || m?.sensor !== 'headphone') return; const d = this.sinn.take(m.values, +m.timestamp || performance.now()); if (!d) return; this.t = performance.now(); this.set('an'); this.a.feed(d); });
    const end = () => { if (c !== this.c) return; this.c = null; this.set(this.peer?.open ? 'bereit' : 'netz'); this.wake(); }; c.on('close', end); c.on('error', end);
  }
  send(m) { try { if (this.c?.open) this.c.send(m); } catch {} }
  ask() { this.asked = performance.now(); this.send({ type: 'start', sensors: ['headphone'] }); }
  /** spürbares Tippen am iPhone */
  tap(strength = 'small') { this.send({ type: 'vibrate', strength }); }
  check() { const now = performance.now(); if (document.hidden) return; if (now - (this.tick || now) > 4000) this.back(); this.tick = now; if (this.s === 'an' && now - this.t > (now - (this.t0 || -1e9) < 5000 ? 4000 : 1600)) { this.set('da'); this.ask(); } if (this.s === 'da' && now - this.asked > 5000) this.ask(); if (this.c && !this.c.open && now - this.at > 15000) { const c = this.c; this.c = null; c.close(); this.set(this.peer?.open ? 'bereit' : 'netz'); } }
  qr(cv, vorn = '#0c2b30', hinten = '#fff') { const q = this.M.qrcode(0, 'M'); q.addData(this.link); q.make(); const n = q.getModuleCount(), k = Math.floor(cv.width / (n + 6)), o = Math.floor((cv.width - k * n) / 2), g = cv.getContext('2d'); g.fillStyle = hinten; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = vorn; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(o + x * k, o + y * k, k, k); }
}
