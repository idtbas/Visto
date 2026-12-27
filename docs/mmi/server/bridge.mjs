#!/usr/bin/env node
// MMI-Bruecke: liefert die Seite im Heimnetz aus, verbindet mehrere Geraete und nimmt Telemetrie an.
// Keine Abhaengigkeiten. Start:  node server/bridge.mjs [--port=8080] [--ets2[=URL]] [--ac=IP] [--outgauge=4444] [--forza=5300]
import http from 'node:http';
import dgram from 'node:dgram';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split(/=(.*)/s); return [k, v ?? true]; }));
const PORT = +(args.port || process.env.PORT || 8080);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.geojson': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

// ---------- Verteiler ----------
const clients = new Set(); const state = {}; let leader = null, empty = true;
const send = (c, m) => c.sock.writable && c.sock.write(frame(1, Buffer.from(typeof m === 'string' ? m : JSON.stringify(m))));
const cast = (m, except) => { const s = JSON.stringify(m); for (const c of clients) if (c !== except) send(c, s); };
function elect() { const n = [...clients].find(c => c === leader && c.sim) || [...clients].find(c => c.sim) || null; if (n === leader) return; leader = n; for (const c of clients) send(c, { t: 'lead', v: c === leader }); }
function onMessage(c, text) {
  let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
  if (m.t === 'role') { c.sim = !!m.sim; send(c, { t: 'lead', v: c === leader }); return elect(); }
  if (m.t === 'patch' || m.t === 'full') { if (m.d && typeof m.d === 'object' && !Array.isArray(m.d)) { for (const k of Object.keys(m.d)) if (/^[a-zA-Z][\w.\- ]{0,60}$/.test(k)) state[k] = m.d[k]; empty = false; cast({ t: 'patch', d: m.d }, c); } return; }
  if (m.t === 'ev') cast(m, c); // "hello" beantwortet die Bruecke selbst beim Verbinden
}

// ---------- WebSocket (RFC 6455), nur was hier gebraucht wird ----------
const MAX = 4 << 20;
function frame(op, d) { const n = d.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10); if (n >= 65536) { h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); } return Buffer.concat([h, d]); }
function accept(req, sock) {
  const key = req.headers['sec-websocket-key'], o = req.headers.origin; let same = !o; try { same = !o || new URL(o).host === req.headers.host; } catch { /* ungueltig */ }
  if (!key || !same || !/^\/ws(\?|$)/.test(req.url)) { sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const c = { sock, sim: false }; let buf = Buffer.alloc(0), parts = [], len = 0; clients.add(c); sock.setNoDelay(true); if (empty) send(c, { t: 'want' }); else send(c, { t: 'full', d: state });
  const bye = () => { if (!clients.delete(c)) return; sock.destroy(); elect(); log(); };
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]); if (buf.length > MAX + 14) return bye();
    for (;;) {
      if (buf.length < 2) return; const fin = buf[0] & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, p = 2; if (!masked) return bye();
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); p = 4; } else if (n === 127) { if (buf.length < 10) return; const b = buf.readBigUInt64BE(2); if (b > BigInt(MAX)) return bye(); n = Number(b); p = 10; }
      if (buf.length < p + 4 + n) return; const mask = buf.subarray(p, p + 4), body = Buffer.from(buf.subarray(p + 4, p + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; buf = buf.subarray(p + 4 + n);
      if (op === 8) { sock.write(frame(8, Buffer.alloc(0))); return bye(); } if (op === 9) { sock.write(frame(10, body)); continue; } if (op === 10) continue;
      parts.push(body); len += n; if (len > MAX) return bye(); if (fin) { const t = Buffer.concat(parts).toString('utf8'); parts = []; len = 0; onMessage(c, t); }
    }
  });
  sock.on('close', bye); sock.on('error', bye); log();
}
setInterval(() => { for (const c of clients) c.sock.write(frame(9, Buffer.alloc(0))); }, 25000).unref();

// ---------- Telemetrie ----------
let lastT = 0, acc = {}, flushT = null, src = ''; const num = v => (Number.isFinite(+v) ? +v : undefined), cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Einheitliches Format: speed km/h, rpm, gear (-1 R, 0 N, 1..), throttle/brake 0..1, steer -1..1, ax/ay in g, fuel 0..1 ... */
function telemetry(t, name) {
  const d = {}, put = (k, v) => { if (v !== undefined && v === v) d[k] = v; }; const f = (k, key, a = -1e9, b = 1e9) => { if (t[k] != null && num(t[k]) !== undefined) put(key, cl(num(t[k]), a, b)); }; const b = (k, key) => { if (t[k] != null) put(key, !!t[k]); };
  f('speed', 'sim.speed', 0, 450); f('rpm', 'sim.rpm', 0, 20000); f('throttle', 'sim.throttle', 0, 1); f('brake', 'sim.brake', 0, 1); f('steer', 'sim.steer', -1, 1); f('ax', 'sim.ax', -5, 5); f('ay', 'sim.ay', -5, 5); f('fuel', 'sim.fuel', 0, 1); f('oil', 'sim.oil', -40, 250); f('limit', 'sim.limit', 0, 300); f('boost', 'sim.boost', -1, 5); f('battery', 'sim.batt', 0, 100); f('odo', 'sim.odo', 0, 1e7); f('cruiseSet', 'sim.accSet', 0, 300);
  b('handbrake', 'sim.handbrake'); b('blinkL', 'sim.blinkL'); b('blinkR', 'sim.blinkR'); b('hazard', 'sim.hazard'); b('highbeam', 'sim.flash'); b('cruise', 'sim.accActive'); b('ignition', 'sim.ign');
  if (t.gear != null) { const g = typeof t.gear === 'string' && !/^-?\d+$/.test(t.gear) ? t.gear.toUpperCase() : +t.gear; if (typeof g === 'number') { d['sim.gear'] = g < 0 ? 'R' : g === 0 ? 'N' : 'D'; if (g > 0) d['sim.gearNo'] = Math.min(10, g); } else if (/^[PRNDSB]$/.test(g)) d['sim.gear'] = g; }
  if (Array.isArray(t.pos) && t.pos.length === 2 && t.pos.every(v => num(v) !== undefined) && Math.abs(t.pos[1]) < 86) { d['nav.pos'] = t.pos.map(Number); d['tele.pos'] = true; } if (num(t.heading) !== undefined && t.heading != null) d['nav.heading'] = ((+t.heading % 360) + 360) % 360;
  if (!Object.keys(d).length) return false; const now = Date.now(); if (now - lastT > 5000 || src !== name) { d['sim.src'] = 'telemetrie'; src = name; console.log('Telemetrie: ' + name); } lastT = now; Object.assign(acc, d); flushT ||= setTimeout(() => { flushT = null; Object.assign(state, acc); empty = false; cast({ t: 'patch', d: acc }); acc = {}; }, 33); return true;
}
// Live for Speed / BeamNG.drive: OutGauge
export function outgauge(b) { if (b.length < 92) return null; const f = o => b.readFloatLE(o), L = b.readUInt32LE(44), g = b[10]; return { speed: f(12) * 3.6, rpm: f(16), boost: f(20), fuel: f(28), oil: f(36), throttle: f(48), brake: f(52), gear: g - 1, highbeam: L & 2, handbrake: L & 4, blinkL: L & 32, blinkR: L & 64 }; }
// Forza Motorsport und Horizon: "Data Out"
export function forza(b) { if (b.length < 311 || b.readInt32LE(0) !== 1) return null; const o = b.length === 324 || b.length === 323 ? 12 : 0, f = i => b.readFloatLE(i); const g = b[307 + o]; return { rpm: f(16), ay: f(20) / 9.81, ax: f(28) / -9.81, speed: f(244 + o) * 3.6, boost: Math.max(0, f(272 + o) / 14.5), fuel: f(276 + o), throttle: b[303 + o] / 255, brake: b[304 + o] / 255, handbrake: b[306 + o] > 20, gear: g === 0 ? -1 : g === 11 ? 0 : g, steer: b.readInt8(308 + o) / 127 }; }
// Assetto Corsa: UDP-Telemetrie (Port 9996)
export function assetto(b) { if (b.length < 80 || b.length === 408) return null; const f = o => b.readFloatLE(o); return { speed: f(8), ay: f(32), ax: -f(36), throttle: f(56), brake: f(60), rpm: f(68), steer: f(72) / 450, gear: b.readInt32LE(76) - 1 }; }
function udp(port, name, parse) { const s = dgram.createSocket('udp4'); s.on('message', b => { try { const t = parse(b); if (t) telemetry(t, name); } catch { /* fremdes Paket */ } }); s.on('error', e => console.warn(`${name}: Port ${port} nicht verfügbar (${e.code})`)); s.bind(port); }
function assettoClient(ip) { const s = dgram.createSocket('udp4'); let last = 0; const hs = op => { const b = Buffer.alloc(12); b.writeInt32LE(1, 0); b.writeInt32LE(1, 4); b.writeInt32LE(op, 8); s.send(b, 9996, ip); }; s.on('message', b => { last = Date.now(); if (b.length === 408) return hs(1); const t = assetto(b); if (t) telemetry(t, 'Assetto Corsa'); }); s.on('error', () => {}); setInterval(() => { if (Date.now() - last > 3000) hs(0); }, 3000); hs(0); }
// Euro Truck Simulator 2 / American Truck Simulator: "ets2-telemetry-server" (HTTP, JSON)
function ets2(url) { const go = async () => { try { const j = await (await fetch(url, { signal: AbortSignal.timeout(1500) })).json(), t = j.truck || {}; if (j.game?.connected !== false) telemetry({ speed: Math.abs(t.speed), rpm: t.engineRpm, gear: t.displayedGear, throttle: t.gameThrottle, brake: t.gameBrake, steer: -t.gameSteer, fuel: t.fuelCapacity ? t.fuel / t.fuelCapacity : undefined, oil: t.oilTemperature, handbrake: t.parkBrakeOn, blinkL: t.blinkerLeftActive, blinkR: t.blinkerRightActive, highbeam: t.lightsBeamHighOn, cruise: t.cruiseControlOn, cruiseSet: t.cruiseControlSpeed || undefined, limit: j.navigation?.speedLimit || undefined, odo: t.odometer }, 'Truck Simulator'); } catch { await new Promise(r => setTimeout(r, 2000)); } setTimeout(go, 60); }; go(); }

// ---------- HTTP ----------
const server = http.createServer(async (req, res) => {
  const end = (c, t, h = {}) => { res.writeHead(c, { 'content-type': 'text/plain; charset=utf-8', ...h }); res.end(t); }; const p = decodeURIComponent((req.url || '/').split('?')[0].replace(/%(?![0-9a-f]{2})/gi, '%25'));
  if (p === '/api/telemetry' && req.method === 'POST') { if (!/^application\/json/.test(req.headers['content-type'] || '')) return end(415, 'application/json erwartet'); let s = ''; for await (const c of req) { s += c; if (s.length > 65536) return end(413, 'zu groß'); } let j; try { j = JSON.parse(s); } catch { return end(400, 'Kein gültiges JSON'); } return telemetry(j || {}, String(j?.name || 'HTTP').slice(0, 40)) ? end(204) : end(400, 'Keine bekannten Felder'); }
  if (p === '/api/state') return end(200, JSON.stringify({ clients: clients.size, telemetry: Date.now() - lastT < 3000 ? src : null }), { 'content-type': 'application/json' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Nicht erlaubt');
  const file = path.join(ROOT, path.normalize('/' + (p === '/' ? 'index.html' : p))); if (!file.startsWith(ROOT + path.sep) || file.split(path.sep).some(x => x.startsWith('.') && x.length > 1)) return end(403, 'Nicht erlaubt');
  try { const st = await stat(file); if (!st.isFile()) return end(404, 'Nicht gefunden'); let b = await readFile(file); if (file.endsWith('index.html')) b = Buffer.from(b.toString('utf8').replace('<html ', '<html data-bridge ')); res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : b); } catch { end(404, 'Nicht gefunden'); }
});
server.on('upgrade', (req, sock) => { sock.on('error', () => {}); /websocket/i.test(req.headers.upgrade || '') ? accept(req, sock) : sock.destroy(); });
const log = () => console.log(`${clients.size} Display(s) verbunden`);
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt. Anderen Port wählen: --port=8090` : e.message); process.exit(1); });
server.listen(PORT, () => {
  console.log('MMI-Brücke läuft:\n  Dieser Rechner:  http://localhost:' + PORT); for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`  Im Heimnetz:     http://${l.address}:${PORT}`);
  udp(+(args.outgauge || 4444), 'OutGauge', outgauge); udp(+(args.forza || 5300), 'Forza', forza); if (args.ac) assettoClient(args.ac === true ? '127.0.0.1' : args.ac); if (args.ets2) ets2(args.ets2 === true ? 'http://127.0.0.1:25555/api/ets2/telemetry' : args.ets2);
});
