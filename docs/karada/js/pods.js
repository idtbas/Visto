// AirPods-Steuerung: Safari gibt die Kopfsensoren nicht an Webseiten. Die kostenlose App „Sensor Logger“ darf sie lesen und schickt sie
// ueber ihre „Sandbox“ live und direkt (WebRTC) an diese Seite. Beschreibung: github.com/tszheichoi/awesome-sensor-logger, SANDBOX.md
export const APP = 'https://apps.apple.com/app/sensor-logger/id1531582925';
/** Karada als eigene Seite. Das Artefakt selbst darf keine Verbindung nach aussen aufbauen, diese Seite schon. */
export const FENSTER = 'https://idtbas.github.io/Visto/karada/';
const G = 9.80665, wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), AX = { yaw: 'rotationRateZ', pitch: 'rotationRateX', roll: 'rotationRateY' };

/** Bringt die Messwerte in Apples Zaehlweise. Drehen und Nicken koennen je nach Fassung der App umgekehrt gezaehlt sein, die Drehrate nie:
 *  Laufen Winkel und Drehrate auseinander, wird das Vorzeichen gewechselt (turn meldet, welche Achse). */
export class Sinn {
  constructor(turn) { this.turn = turn; this.s = { yaw: -1, pitch: -1, roll: 1 }; this.k = { yaw: 0, pitch: 0, roll: 0 }; this.l = null; this.u = 1; this.q = 0; this.n = 0; }
  take(v, t) {
    const l = this.l; if (l && t <= l.t) return null; if (!['yaw', 'pitch', 'roll'].every((c) => Number.isFinite(v?.[c]))) return null; const dt = l ? (t - l.t) / 1000 : 9; this.l = { t, yaw: v.yaw, pitch: v.pitch, roll: v.roll };
    const w = Object.fromEntries(Object.entries(AX).map(([c, k]) => [c, +v[k] || 0])), top = Math.max(...Object.values(w).map(Math.abs));
    if (dt < .3 && top > .2) for (const c in AX) if (Math.abs(w[c]) > top * .7) { const d = wrap(v[c] - l[c]); if (Math.abs(d) > .6) continue; this.k[c] = Math.max(-.3, Math.min(.3, this.k[c] + d * w[c])); if (Math.abs(this.k[c]) > .02 && Math.sign(this.k[c]) !== this.s[c]) { this.s[c] *= -1; this.turn(c); } }
    const has = ['accelerationX', 'rotationRateX'].every((k) => Number.isFinite(v[k]));
    // Beschleunigung kommt laut Beschreibung in m/s², je nach Einstellung der App vielleicht in g: am Kopf liegt das Verhaeltnis zur Drehrate nie unter 0,03 g je rad/s
    const a = has && ['X', 'Y', 'Z'].map((c) => v['acceleration' + c] / G), r = has && [w.pitch, w.roll, w.yaw]; if (has) { const h = Math.hypot(...r), b = Math.hypot(...a); if (h > .1 && b > 0) { this.n++; this.q += (Math.log10(b / h) - this.q) / Math.min(this.n, 200); if (this.n > 60) this.u = this.q < -1.72 ? G : 1; } }
    return { yaw: v.yaw * this.s.yaw, pitch: v.pitch * this.s.pitch, roll: v.roll * this.s.roll, a: a && a.map((c) => c * this.u), r, t, side: v.devicelocation === 'right' ? 'right' : 'left' };
  }
}

const neu = () => 'karada-' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Wartet auf Sensor Logger und nimmt die Messwerte an. s: laden, bereit, kommt (iPhone meldet sich), da (verbunden, noch nichts gemessen), an, netz, alt */
export class Funk {
  constructor(a) { this.a = a; this.s = 'laden'; try { this.id = sessionStorage.getItem('karada.funk') || ''; } catch { this.id = ''; } if (!/^karada-\w{16}$/.test(this.id)) this.fresh(); this.sinn = new Sinn((c) => a.turn(c)); this.n = 0; this.t = 0; }
  fresh() { this.id = neu(); try { sessionStorage.setItem('karada.funk', this.id); } catch {} }
  get link() { return 'sensorlogger://sandbox/' + this.id; }
  set(s) { if (this.s !== s) { this.s = s; this.a.state(s); } }
  async open() {
    if (this.up) return; this.up = true; let M; try { M = this.M = await import('../live/funk.js'); } catch { this.up = false; return this.set('netz'); }
    if (!window.RTCPeerConnection) return this.set('alt'); this.host(); this.beat = setInterval(() => this.check(), 1000); document.addEventListener('visibilitychange', () => !document.hidden && this.wake());
  }
  host() {
    this.peer?.destroy(); const p = this.peer = new this.M.Peer(this.id, { debug: 0 }), me = () => p === this.peer;
    p.on('open', () => me() && !this.c && this.set('bereit')); p.on('connection', (c) => me() && this.take(c));
    p.on('error', (e) => { if (!me()) return; const k = e?.type; if (k === 'unavailable-id') { this.fresh(); this.set('laden'); this.host(); } else if (k === 'browser-incompatible') this.set('alt'); else if (['network', 'server-error', 'socket-error', 'socket-closed', 'ssl-unavailable'].includes(k)) this.lost(); });
    p.on('disconnected', () => me() && !this.c && this.lost());
  }
  /** Vermittlung weg: gleich noch mal versuchen, die Kennung bleibt gleich */
  lost() { if (!this.c) this.set('netz'); clearTimeout(this.again); this.again = setTimeout(() => this.wake(), 3000); }
  wake() { const p = this.peer; if (!p || !this.M || (p.open && !p.disconnected)) return; if (p.destroyed || !p.disconnected) this.host(); else try { p.reconnect(); } catch { this.host(); } }
  /** Neue Verbindung vom iPhone; die juengste gilt */
  take(c) {
    const old = this.c; this.c = c; this.at = performance.now(); if (old && old !== c) old.close(); this.set('kommt');
    c.on('open', () => { if (c !== this.c) return; this.sinn.l = null; this.t = 0; this.set('da'); this.send({ type: 'setName', playerName: 'Karada' }); this.ask(); });
    c.on('data', (m) => { if (c !== this.c || m?.sensor !== 'headphone') return; const d = this.sinn.take(m.values, +m.timestamp || performance.now()); if (!d) return; this.t = performance.now(); this.set('an'); this.a.feed(d); });
    const end = () => { if (c !== this.c) return; this.c = null; this.set(this.peer?.open ? 'bereit' : 'netz'); this.wake(); }; c.on('close', end); c.on('error', end);
  }
  send(m) { try { if (this.c?.open) this.c.send(m); } catch {} }
  ask() { this.asked = performance.now(); this.send({ type: 'start', sensors: ['headphone'] }); }
  /** kurzes Tippen am iPhone, wenn die Mitte gefunden ist */
  tap() { this.send({ type: 'vibrate', strength: 'small' }); }
  check() { const now = performance.now(); if (this.s === 'an' && now - this.t > 1600) this.set('da'); if (this.s === 'da' && now - this.asked > 5000) this.ask(); if (this.c && !this.c.open && now - this.at > 15000) { const c = this.c; this.c = null; c.close(); this.set(this.peer?.open ? 'bereit' : 'netz'); } }
  /** Code zum Abfotografieren auf eine Zeichenflaeche */
  qr(cv) { const q = this.M.qrcode(0, 'M'); q.addData(this.link); q.make(); const n = q.getModuleCount(), k = Math.floor(cv.width / (n + 8)), o = Math.floor((cv.width - k * n) / 2), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#17161c'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(o + x * k, o + y * k, k, k); }
}
