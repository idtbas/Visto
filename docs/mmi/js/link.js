// Kopplung mit BeamNG.drive auf einem anderen PC, auch ueber das Internet (Cloud-PC): sucht den PC mit dem Code,
// haelt die Verbindung und macht aus seinen Paketen Fahrsignale.
import { get, set, patch, on, fire } from './store.js';
import { h, ico, tap, bind } from './ui.js';
import { beam } from './tele.mjs';
import { norm, pretty, peerId } from './code.js';

let lib = null, peer = null, conn = null, dialAt = -1e9, heard = -1e9, game = -1e9, B = beam(), on1 = false;
const now = () => performance.now(), st = v => get('link.st') !== v && patch({ 'link.st': v });
function drop() { const c = conn; conn = null; try { c?.close(); } catch { /* schon zu */ } }
function halt(v = 'sucht') { if (get('link.st') === 'spiel' || get('link.st') === 'pc') { if (get('sim.src') === 'telemetrie') patch({ 'sim.src': 'aus', 'sim.speed': 0, 'sim.throttle': 0, 'sim.brake': 0, 'sim.rpm': 0, 'sim.steer': 0, 'sim.ax': 0, 'sim.ay': 0, 'sim.blinkL': false, 'sim.blinkR': false, 'sim.hazard': false, 'sim.warn': '', 'tele.shift': false, 'tele.xy': null, 'tele.k': null }); if (v === 'sucht') fire('toast', { i: 'info', t: 'Verbindung zu BeamNG unterbrochen', s: 'Wird automatisch wieder aufgebaut' }); } st(v); }
function still() { if (now() - game < 2500) return; if (get('link.st') === 'spiel' && get('sim.src') === 'telemetrie') patch({ 'sim.speed': 0, 'sim.throttle': 0, 'sim.brake': 0, 'sim.ax': 0, 'sim.ay': 0 }); st('pc'); } // Spiel pausiert oder beendet: nicht einfrieren
function data(d) {
  heard = now(); if (typeof d === 'string') return still();
  const p = B.packet(d instanceof Uint8Array ? d : new Uint8Array(d), heard); if (!p) return; game = heard;
  if (get('link.st') !== 'spiel') { st('spiel'); patch({ 'sim.ign': true, 'sim.src': 'telemetrie', 'chg.plugged': false }); } if (get('sim.src') === 'telemetrie') patch(p);
}
function dial() { drop(); const c = conn = peer.connect(peerId(get('link.code')), { serialization: 'raw', reliable: false }); c.on('open', () => { if (c !== conn) return c.close(); heard = now(); game = -1e9; B = beam(); st('pc'); }); c.on('data', d => c === conn && data(d)); c.on('close', () => { if (c === conn) { conn = null; halt(); } }); }
async function care() {
  if (!norm(get('link.code'))) return; const t = now(); if (conn?.open) { if (t - heard < 6500) return get('link.st') === 'spiel' && still(); drop(); halt(); } if (t - dialAt < 5500) return; dialAt = t;
  lib ||= import('../vendor/peerjs.module.js').catch(e => { lib = null; throw e; }); const { Peer } = await lib;
  if (!peer || peer.destroyed) { const p = peer = new Peer({ debug: 0 }); p.on('open', () => p === peer && dial()); p.on('error', () => { if (p.destroyed && peer === p) peer = null; }); } else if (peer.disconnected) peer.reconnect(); else if (peer.open) dial();
}
/** Startet die Kopplung; bei mehreren Fenstern im selben Browser uebernimmt sie genau eines */
export function initLink(code) {
  if (norm(code).length === 8) set('link.code', norm(code)); const run = () => { if (on1) return; on1 = true;
    on('link.code', () => { dialAt = -1e9; drop(); if (get('link.code')) { halt('sucht'); care().catch(() => {}); } else { halt('aus'); peer?.destroy(); peer = null; } }); setInterval(() => care().catch(() => {}), 1000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { heard = Math.max(heard, now() - 4500); care().catch(() => {}); } }); };
  if (navigator.locks) navigator.locks.request('mmi26-link', () => { run(); return new Promise(() => {}); }); else run();
}

// ---------- Anleitung und Eingabe ----------
export const linkText = () => ({ aus: 'Nicht verbunden', sucht: 'PC wird gesucht', pc: 'PC verbunden, wartet auf BeamNG', spiel: 'BeamNG verbunden' })[get('link.st')];
let sheet = null;
export function linkSheet() {
  if (sheet) return; const cmd = 'irm https://idtbas.github.io/Visto/mmi/beamng.txt | iex'; const inp = h('input', { type: 'text', 'aria-label': 'Code vom PC', placeholder: 'ABCD-EFGH', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 9, enterkeyhint: 'go', value: pretty(get('link.code')) }), ok = h('button.lkb', { type: 'button' }, 'Verbinden'), state = h('p.lks', h('i'), h('span')), copy = tap(h('button.lkk', { type: 'button' }, 'Kopieren'), async () => { try { await navigator.clipboard.writeText(cmd); copy.textContent = 'Kopiert'; } catch { copy.textContent = 'Bitte markieren'; } setTimeout(() => { copy.textContent = 'Kopieren'; }, 2000); });
  const go = () => { const c = norm(inp.value); if (c.length < 8) { inp.focus(); return; } inp.blur(); if (c === get('link.code')) { dialAt = -1e9; care().catch(() => {}); } else set('link.code', c); }; inp.addEventListener('input', () => { inp.value = pretty(norm(inp.value)); }); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); }); tap(ok, go);
  const close = () => { off(); off2(); sheet.remove(); sheet = null; }; const x = tap(h('button.lkx', { type: 'button', 'aria-label': 'Schließen' }, ico('close')), close), del = tap(h('button.lkd', { type: 'button' }, 'Verbindung trennen'), () => { set('link.code', ''); inp.value = ''; });
  const off = on('link.st', () => { state.dataset.s = get('link.st'); state.lastChild.textContent = linkText(); }), off2 = on('link.code', () => { del.style.display = get('link.code') ? '' : 'none'; });
  sheet = h('div.lks0', h('div.lkp', x, h('h2', 'Mit BeamNG verbinden'), h('p', 'Tacho, Drehzahl, Gang und Blinker kommen dann aus dem Spiel. Das klappt auch, wenn BeamNG auf einem Cloud-PC läuft.'), h('ol', h('li', h('b', 'Auf dem PC mit BeamNG'), ' die PowerShell öffnen, diese Zeile einfügen und Enter drücken:', h('div.lkz', h('code', cmd), copy)), h('li', h('b', 'In BeamNG'), ' in den Optionen unter „Protokolle“ OutGauge und MotionSim einschalten, beide mit IP 127.0.0.1 und Port 4444.'), h('li', h('b', 'Den QR-Code scannen,'), ' den der PC im Browser zeigt, oder den Code hier eingeben. Das ist nur einmal nötig.')), h('div.lki', inp, ok), state, del));
  sheet.addEventListener('pointerdown', e => { if (e.target === sheet) close(); }); document.body.append(sheet);
}
/** Kleine Statustaste */
export function linkChip() { const b = tap(h('button.lkc', { type: 'button' }, h('i'), h('span')), linkSheet); bind('link.st', () => { b.dataset.s = get('link.st'); b.lastChild.textContent = get('link.st') === 'aus' ? 'Mit BeamNG verbinden' : linkText(); }); return b; }
