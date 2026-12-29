// Kopplung mit BeamNG.drive auf einem anderen PC, auch ueber das Internet (Cloud-PC): sucht den PC mit dem Code,
// haelt die Verbindung und macht aus seinen Paketen Fahrsignale.
import { get, set, patch, on, fire } from './store.js';
import { h, ico, tap, bind } from './ui.js';
import { beam } from './tele.mjs';
import { norm, pretty, peerId } from './code.js';
import { relaisHandy, kannRelais } from './relais.js';

let lib = null, peer = null, conn = null, dialAt = -1e9, heard = -1e9, game = -1e9, B = beam(), on1 = false, seit = 0, fehlt = 0, gefunden = false, relais = null;
const now = () => performance.now(), st = v => { if (get('link.st') !== v) { if (v === 'sucht') seit = now(); patch({ 'link.st': v }); } if (v === 'pc' || v === 'spiel') { if (get('link.hint')) set('link.hint', ''); } else if (get('link.via')) set('link.via', ''); };
function drop() { const c = conn; conn = null; try { c?.close(); } catch { /* schon zu */ } }
function halt(v = 'sucht') { if (get('link.st') === 'spiel' || get('link.st') === 'pc') { if (get('sim.src') === 'telemetrie') patch({ 'sim.src': 'aus', 'sim.speed': 0, 'sim.throttle': 0, 'sim.brake': 0, 'sim.rpm': 0, 'sim.steer': 0, 'sim.ax': 0, 'sim.ay': 0, 'sim.blinkL': false, 'sim.blinkR': false, 'sim.hazard': false, 'sim.warn': '', 'tele.shift': false, 'tele.xy': null, 'tele.k': null }); if (v === 'sucht') fire('toast', { i: 'info', t: 'Verbindung zu BeamNG unterbrochen', s: 'Wird automatisch wieder aufgebaut' }); } st(v); }
function still() { if (now() - game < 2500) return; if (get('link.st') === 'spiel' && get('sim.src') === 'telemetrie') patch({ 'sim.speed': 0, 'sim.throttle': 0, 'sim.brake': 0, 'sim.ax': 0, 'sim.ay': 0 }); st('pc'); } // Spiel pausiert oder beendet: nicht einfrieren
function data(d) {
  heard = now(); if (typeof d === 'string') return still();
  const p = B.packet(d instanceof Uint8Array ? d : new Uint8Array(d), heard); if (!p) return; game = heard;
  if (get('link.st') !== 'spiel') { st('spiel'); patch({ 'sim.ign': true, 'sim.src': 'telemetrie', 'chg.plugged': false }); } if (get('sim.src') === 'telemetrie') patch(p);
}
// ---------- Umweg ueber einen Vermittler, wenn die Direktverbindung nicht zustande kommt ----------
function ohneRelais() { relais?.then(r => r?.zu()); relais = null; }
function mitRelais() {
  if (!kannRelais()) return; const code = get('link.code'); const da = () => { if (conn?.open || get('link.code') !== code) return false; if (get('link.st') === 'sucht') { game = -1e9; B = beam(); } set('link.via', 'relais'); if (get('link.st') === 'sucht') { heard = now(); st('pc'); } return true; };
  const mein = relais = relaisHandy(code, d => mein === relais && da() && data(d), () => mein === relais && da() && data('')).catch(() => null);
}
/** Sagt, woran es haengt, statt nur zu suchen */
function hinweis() {
  if (get('link.st') !== 'sucht') return; const t = now() - seit, c = pretty(get('link.code')); let x = '';
  if (t > 7000) { if (gefunden) x = t > 40000 ? 'Der PC ist da, aber beide Netze lassen keine Verbindung zu. Hilft oft: am Handy WLAN und Mobilfunk tauschen.' : 'PC gefunden. Der direkte Weg ist gesperrt, der Umweg wird aufgebaut.'; else if (fehlt) x = `Unter dem Code ${c} meldet sich kein PC. Ist auf dem Cloud-PC die Seite mit dem QR-Code noch offen, und steht dort derselbe Code?`; else if (!peer?.open) x = 'Der Vermittlungsdienst antwortet nicht. Ist das Handy im Internet?'; else x = 'Der PC antwortet noch nicht.'; }
  if (get('link.hint') !== x) set('link.hint', x);
}
function dial() { drop(); const c = conn = peer.connect(peerId(get('link.code')), { serialization: 'raw', reliable: false }); const pc = c.peerConnection; pc?.addEventListener('signalingstatechange', () => { if (c === conn && pc.signalingState === 'stable' && pc.remoteDescription) { gefunden = true; fehlt = 0; } }); c.on('open', () => { if (c !== conn) return c.close(); heard = now(); ohneRelais(); set('link.via', 'direkt'); if (get('link.st') === 'sucht') { game = -1e9; B = beam(); st('pc'); } }); c.on('data', d => c === conn && data(d)); c.on('close', () => { if (c === conn) { conn = null; halt(); } }); }
async function care() {
  if (!norm(get('link.code'))) return; const t = now(); if (conn?.open) { if (t - heard < 6500) return get('link.st') === 'spiel' && still(); drop(); halt(); }
  const um = get('link.via') === 'relais'; if (um) { if (t - heard < 6500) { if (get('link.st') === 'spiel') still(); } else halt(); } hinweis();
  if (!relais && t - seit > 2000 && get('link.st') === 'sucht') mitRelais(); relais?.then(r => r?.takt());
  if (t - dialAt < (um ? 45000 : conn ? 14000 : 4500)) return; dialAt = t; // eine Verbindung ueber zwei Netze darf dauern
  lib ||= import('../vendor/peerjs.module.js').catch(e => { lib = null; throw e; }); const { Peer } = await lib;
  if (!peer || peer.destroyed) { const p = peer = new Peer({ debug: 0 }); p.on('open', () => p === peer && dial()); p.on('error', e => { if (e.type === 'peer-unavailable') { fehlt = now(); gefunden = false; if (p === peer && !conn?.open) { drop(); dialAt = now() - 1500; } } if (p.destroyed && peer === p) peer = null; }); } else if (peer.disconnected) peer.reconnect(); else if (peer.open) dial();
}
/** Startet die Kopplung; bei mehreren Fenstern im selben Browser uebernimmt sie genau eines */
export function initLink(code) {
  if (norm(code).length === 8) set('link.code', norm(code)); const run = () => { if (on1) return; on1 = true;
    on('link.code', () => { dialAt = -1e9; seit = now(); fehlt = 0; gefunden = false; ohneRelais(); drop(); if (get('link.code')) { halt('sucht'); care().catch(() => {}); } else { halt('aus'); peer?.destroy(); peer = null; } }); setInterval(() => care().catch(() => {}), 1000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { heard = Math.max(heard, now() - 4500); care().catch(() => {}); } }); };
  if (navigator.locks) navigator.locks.request('mmi26-link', () => { run(); return new Promise(() => {}); }); else run();
}

// ---------- Anleitung und Eingabe ----------
export const linkText = () => (get('link.st') === 'spiel' && get('link.via') === 'relais' ? 'BeamNG verbunden, über Umweg' : {  aus: 'Nicht verbunden', sucht: 'PC wird gesucht', pc: 'PC verbunden, wartet auf BeamNG', spiel: 'BeamNG verbunden' }[get('link.st')]);
let sheet = null;
export function linkSheet() {
  if (sheet) return; const cmd = 'irm https://idtbas.github.io/Visto/mmi/beamng.txt | iex'; const inp = h('input', { type: 'text', 'aria-label': 'Code vom PC', placeholder: 'ABCD-EFGH', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 9, enterkeyhint: 'go', value: pretty(get('link.code')) }), ok = h('button.lkb', { type: 'button' }, 'Verbinden'), state = h('p.lks', h('i'), h('span')), copy = tap(h('button.lkk', { type: 'button' }, 'Kopieren'), async () => { try { await navigator.clipboard.writeText(cmd); copy.textContent = 'Kopiert'; } catch { copy.textContent = 'Bitte markieren'; } setTimeout(() => { copy.textContent = 'Kopieren'; }, 2000); });
  const go = () => { const c = norm(inp.value); if (c.length < 8) { inp.focus(); return; } inp.blur(); if (c === get('link.code')) { dialAt = -1e9; care().catch(() => {}); } else set('link.code', c); }; inp.addEventListener('input', () => { inp.value = pretty(norm(inp.value)); }); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); }); tap(ok, go);
  const close = () => { off(); off2(); sheet.remove(); sheet = null; }; const x = tap(h('button.lkx', { type: 'button', 'aria-label': 'Schließen' }, ico('close')), close), del = tap(h('button.lkd', { type: 'button' }, 'Verbindung trennen'), () => { set('link.code', ''); inp.value = ''; });
  const off = on(['link.st', 'link.hint', 'link.via'], () => { state.dataset.s = get('link.st'); state.lastChild.textContent = get('link.hint') || linkText(); }), off2 = on('link.code', () => { del.style.display = get('link.code') ? '' : 'none'; });
  sheet = h('div.lks0', h('div.lkp', x, h('h2', 'Mit BeamNG verbinden'), h('p', 'Tacho, Drehzahl, Gang und Blinker kommen dann aus dem Spiel. Das klappt auch, wenn BeamNG auf einem Cloud-PC läuft.'), h('ol', h('li', h('b', 'Auf dem PC mit BeamNG'), ' die PowerShell öffnen, diese Zeile einfügen und Enter drücken:', h('div.lkz', h('code', cmd), copy)), h('li', h('b', 'In BeamNG'), ' in den Optionen unter „Protokolle“ OutGauge und MotionSim einschalten, beide mit IP 127.0.0.1 und Port 4444.'), h('li', h('b', 'Den QR-Code scannen,'), ' den der PC im Browser zeigt, oder den Code hier eingeben. Das ist nur einmal nötig.')), h('div.lki', inp, ok), state, del));
  sheet.addEventListener('pointerdown', e => { if (e.target === sheet) close(); }); document.body.append(sheet);
}
/** Kleine Statustaste */
export function linkChip() { const b = tap(h('button.lkc', { type: 'button' }, h('i'), h('span')), linkSheet); bind('link.st', () => { b.dataset.s = get('link.st'); b.lastChild.textContent = get('link.st') === 'aus' ? 'Mit BeamNG verbinden' : linkText(); }); return b; }
