// Gegenstueck auf dem PC mit BeamNG.drive: Diese Seite oeffnet das Skript beamng.txt unter http://localhost.
// Sie bekommt dort die rohen UDP-Pakete und reicht sie per WebRTC an alle Geraete weiter, die den Code kennen.
import { Peer } from '../vendor/peerjs.module.js';
import { renderSVG } from '../vendor/uqr.module.js';
import { peerId, newCode, pretty } from './code.js';
import { relaisPC, kannRelais } from './relais.js';

const LS = 'mmi-code', site = new URL('../', import.meta.url).href;
let code = localStorage.getItem(LS); if (!/^[A-Z]{8}$/.test(code || '')) localStorage.setItem(LS, code = newCode());
document.body.style.cssText = 'margin:0;min-height:100vh;background:radial-gradient(80% 90% at 70% 80%,#3f4468,#12151f);color:#e8ebf2;font:18px/1.5 system-ui,sans-serif;display:grid;place-items:center';
document.body.innerHTML = `<style>main{display:grid;grid-template-columns:auto auto;gap:18px 54px;align-items:center;padding:32px;max-width:980px}h1{font-size:30px;font-weight:560;margin:0;grid-column:1/-1}.c{font:700 64px/1.1 ui-monospace,Consolas,monospace;letter-spacing:.06em;white-space:nowrap}.q{width:min(330px,60vh);background:#fff;border-radius:18px;padding:12px;box-sizing:border-box}.q svg{display:block;width:100%}ul{list-style:none;margin:0;padding:0;display:grid;gap:10px;grid-column:1/-1}li{display:flex;gap:14px;align-items:baseline;background:#0a0d17b0;border-radius:14px;padding:12px 18px}li i{flex:none;width:13px;height:13px;border-radius:50%;background:#6b7288}li.ok i{background:#45d957}li.los i{background:#ffb020}li span{color:#bcc3da}small{color:#bcc3da;grid-column:1/-1}button{font:inherit;font-size:15px;color:#e8ebf2;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer}@media(max-width:760px){main{grid-template-columns:1fr}.c{font-size:44px}}</style>
<main><h1>Mit dem Handy scannen, dann ist es der Audi-Tacho</h1><div><p>Oder auf dem anderen Gerät den MMI Simulator öffnen, <b>Mit BeamNG verbinden</b> antippen und diesen Code eingeben:</p><div class="c"></div><p>Der Code bleibt gleich. Handy und Tablet dürfen ihn auch gleichzeitig benutzen.</p></div><div class="q"></div>
<ul><li id="s1"><i></i><b>BeamNG</b><span></span></li><li id="s2"><i></i><b>Anzeige</b><span></span></li></ul>
<small>Diese Seite und das PowerShell-Fenster während der Fahrt offen lassen. Übertragen werden nur Fahrdaten wie Tempo, Drehzahl und Gang. <button>Neuen Code erzeugen</button></small></main>`;
const $ = s => document.querySelector(s), say = (id, cls, t) => { const e = $(id); if (e.className !== cls) e.className = cls; const p = e.querySelector('span'); if (p.textContent !== t) p.textContent = t; };
$('.c').textContent = pretty(code); $('.q').innerHTML = renderSVG(`${site}?display=tacho&pc=${code}`, { border: 1 }); $('button').onclick = () => { if (confirm('Neuer Code? Bereits verbundene Geräte brauchen ihn dann auch.')) { localStorage.removeItem(LS); location.reload(); } };

// ---------- Vermittlung: Peer mit fester Kennung, haelt sich selbst am Leben ----------
let peer = null, tryAt = 0, why = '', ruf = -1e9; const conns = new Set();
let relais = null; if (kannRelais()) relaisPC(code, () => show()).then(r => { relais = r; r.takt(); }).catch(() => {}); // Umweg, falls die Netze keinen direkten Weg erlauben
const neu = {}; let raus = 0; const um = b => { neu[b.length === 88 ? 'm' : 'o'] = b; const n = performance.now(); if (relais && n - raus > 45) { raus = n; relais.daten(Object.values(neu)); delete neu.m; delete neu.o; } };
function open() {
  peer = new Peer(peerId(code), { debug: 0 }); peer.on('open', () => { why = ''; });
  peer.on('connection', c => { ruf = performance.now(); c.on('open', () => { conns.add(c); show(); }); const weg = () => { conns.delete(c); show(); }; c.on('close', weg); c.on('error', weg); });
  peer.on('error', e => { why = e.type === 'unavailable-id' ? 'Der Code ist noch von der letzten Sitzung belegt, einen Moment bitte' : e.type === 'browser-incompatible' ? 'Dieser Browser kann keine Direktverbindung, bitte Edge oder Chrome nehmen' : 'Vermittlungsdienst nicht erreichbar, neuer Versuch läuft'; });
}
function keep() { const now = Date.now(); if (now < tryAt) return; if (!peer || peer.destroyed) { tryAt = now + 5000; open(); } else if (peer.disconnected) { tryAt = now + 4000; peer.reconnect(); } else try { peer.socket.send({ type: 'HEARTBEAT' }); tryAt = now + 4000; } catch { /* naechster Takt */ } }

// ---------- Strom vom Skript ----------
let gauge = -1e9, move = -1e9, alive = -1e9; const all = m => { for (const c of conns) { const d = c.dataChannel; if (c.open && d && d.bufferedAmount < 16384) c.send(m); } };
const es = new EventSource('/strom');
es.onmessage = e => { const s = atob(e.data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); if (b.length === 88) move = performance.now(); else gauge = performance.now(); all(b); um(b); };
es.addEventListener('takt', () => { alive = performance.now(); keep(); all('{"h":1}'); relais?.takt(); show(); }); // der Takt kommt vom Skript, laeuft also auch im Hintergrund weiter
function show() {
  const n = performance.now(), g = n - gauge < 2500, m = n - move < 2500, live = n - alive < 4000;
  if (!live) say('#s1', 'los', 'Das PowerShell-Fenster antwortet nicht. Bitte das Skript neu starten.'); else if (g) say('#s1', 'ok', m ? 'sendet Fahrdaten (OutGauge und MotionSim)' : 'sendet Fahrdaten. Mit MotionSim kommen Querkräfte und Lenkung dazu.'); else if (m) say('#s1', 'los', 'MotionSim kommt an, aber OutGauge fehlt noch'); else say('#s1', '', 'noch keine Daten. Im Spiel in den Optionen unter „Protokolle“ OutGauge und MotionSim einschalten, IP 127.0.0.1, Port 4444, dann losfahren.');
  const k = [...conns].filter(c => c.open).length, u = relais?.zahl() || 0; if (k + u) say('#s2', 'ok', (k + u > 1 ? k + u + ' Geräte verbunden' : 'verbunden') + (u ? ', über Umweg' : '')); else if (n - ruf < 20000) say('#s2', 'los', 'hat sich gemeldet, die Verbindung wird aufgebaut'); else say('#s2', why ? 'los' : '', why || (peer?.open ? 'wartet auf Handy oder Tablet' : 'Vermittlung wird aufgebaut'));
}
keep(); show(); setInterval(() => { show(); if (performance.now() - alive > 3000) { keep(); all('{"h":0}'); relais?.takt(); } }, 1500);
