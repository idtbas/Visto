// Gemeinsamer Zustand aller Displays.
// Flache Schluessel ("climate.tempL"), damit sich Aenderungen einfach
// zwischen Fenstern (BroadcastChannel) und Geraeten (WebSocket-Bruecke) spiegeln lassen.

export const DEFAULTS = {
  'adx.tracks': [], 'adx.laps': {}, 'adx.video': false, 'adx.torque': 'RS torque rear', 'app.notes': [], 'app.search': [], 'phone.msgs': null, 'park.brake': true,
  // Fahrzeug
  'car.drive': 'phev',            // verbrenner | phev | elektro
  'car.variant': 'serie',         // serie | allroad | rs
  'car.color': 'ascariblau',
  'car.user': 'FE',
  'car.userName': 'Fahrer',
  'car.locked': false,
  'car.mode': 'balanced',
  'car.dynPlus': false,
  'car.ind.antrieb': 'balanced',
  'car.ind.fahrwerk': 'comfort',
  'car.ind.lenkung': 'balanced',
  'car.ind.quattro': 'balanced',
  'car.ind.sound': 'balanced',
  'car.ind.innenraum': 'balanced',
  'car.sportdiff': true,
  'car.level': 'normal',
  'car.dsAssistant': true,
  'car.epc': false,
  'car.esc': 'an',

  // Klima
  'climate.on': true,
  'climate.tempL': 21.5,
  'climate.tempR': 21.5,
  'climate.sync': true,
  'climate.auto': true,
  'climate.profile': 'Sanft',     // Sanft | Mittel | Intensiv
  'climate.ac': true,
  'climate.acMax': false,
  'climate.eco': false,
  'climate.recirc': false,
  'climate.defrost': false,
  'climate.rear': false,
  'climate.fanL': 3,
  'climate.fanR': 3,
  'climate.flowL': ['chest'],
  'climate.flowR': ['chest'],
  'climate.vents': ['l', 'cl', 'cr', 'r'],
  'climate.seatL': 0,
  'climate.seatR': 0,
  'climate.ventL': 0,
  'climate.ventR': 0,
  'climate.wheel': 0,
  'climate.rearOn': true,
  'climate.rearLock': false,
  'climate.tempRear': 21.5,
  'climate.rearSync': true,
  'climate.rearSeatL': 0,
  'climate.rearSeatR': 0,
  'climate.ionizer': true,
  'climate.fragrance': 'Aus',
  'climate.airAuto': true,
  'climate.solar': true,
  'climate.autoSeat': false,
  'climate.autoWheel': false,
  'climate.standby': false,
  'climate.standbyTime': '07:30',
  'climate.standbyTemp': 21,

  // Licht
  'light.exterior': 'AUTO',
  'light.highbeam': true,
  'light.signature': 1,
  'light.coming': true,
  'light.leaving': true,
  'light.comingTime': 15,
  'light.greeting': true,
  'light.region': 'Rechtsverkehr',
  'light.rearfog': false,
  'light.ambient': true,
  'light.profile': 'drive select',
  'light.lineColor': '#3f6bff',
  'light.surfColor': '#3f6bff',
  'light.lineBright': 70,
  'light.surfBright': 55,
  'light.interactive': true,
  'light.speaker': true,
  'light.reading': false,

  // Displays
  'disp.brightness': 100,
  'disp.vcBrightness': 100,
  'disp.hudBrightness': 70,
  'disp.auto': true,
  'disp.theme': 'Automatisch',
  'disp.off': false,
  'disp.haptic': true,
  'disp.click': true,
  'disp.standby': 'Lichtspur',
  'disp.fill': false,
  'hud.on': true,
  'hud.height': 50,
  'hud.rotation': 0,
  'hud.nav': true, 'hud.assist': true, 'hud.signs': true, 'hud.media': false, 'hud.phone': true, 'hud.ar': true,

  // Virtual Cockpit
  'vc.view': 0,                   // 0 klassisch, 1 Navigation, 2 Fahrerassistenz, 3 dynamisch
  'vc.left': 0,
  'vc.right': 0,
  'vc.tacho': false,              // Vorgaben der Tacho-Seite schon gesetzt
  'vc.sideL': true,
  'vc.sideR': true,

  // Einheiten / Allgemein
  'unit.dist': 'km',
  'unit.temp': '°C',
  'unit.press': 'bar',
  'unit.cons': 'l/100 km',
  'unit.econs': 'kWh/100 km',
  'time.auto': true,
  'time.24': true,
  'time.offset': 0,
  'date.format': 'TT.MM.JJJJ',

  // Ton
  'snd.vol': 34,
  'snd.mute': false,
  'snd.bass': 1, 'snd.mid': 0, 'snd.treble': 1, 'snd.sub': 2,
  'snd.balance': 0, 'snd.fader': 0,
  'snd.focus': 'Alle',
  'snd.surround': 3, 'snd.3d': true, 'snd.gala': 'Mittel',
  'snd.navVol': 45, 'snd.phoneVol': 50, 'snd.assistVol': 50, 'snd.parkFront': 4, 'snd.parkRear': 4, 'snd.ringVol': 50,
  'snd.duck': 5,

  // Medien
  'media.source': 'usb',          // radio | usb | bt | files
  'media.playing': false,
  'media.index': 0,
  'media.pos': 0,
  'media.dur': 0,
  'media.shuffle': false,
  'media.repeat': 'aus',
  'media.title': '', 'media.artist': '', 'media.album': '', 'media.cover': 0, 'media.coverUrl': '',
  'media.fav': [],
  'radio.station': null,
  'radio.band': 'online',
  'radio.fav': [],
  'radio.ta': true, 'radio.tpInfo': true, 'radio.follow': true, 'radio.text': true, 'radio.logo': true,

  // Telefon
  'phone.connected': true,
  'phone.name': 'iPhone',
  'phone.battery': 82,
  'phone.signal': 4,
  'phone.call': null,
  'phone.muted': false,
  'phone.favs': ['Emma Brown', 'Sofia Garcia', 'Michael Lee', 'Liam Patel', 'Ethan Kim'],
  'phone.log': [
    { n: 'Emma Brown', t: 'in', w: 'Heute, 09:12' }, { n: 'Michael Lee', t: 'out', w: 'Heute, 08:47' },
    { n: 'Sofia Garcia', t: 'miss', w: 'Gestern, 18:30' }, { n: 'Werkstatt Audi Service', t: 'out', w: 'Gestern, 14:05' },
    { n: 'Noah Fischer', t: 'in', w: 'Freitag, 20:41' }],
  'phone.ring': true, 'phone.auto': true,

  // Navigation
  'nav.pos': [11.4258, 48.7665],
  'nav.heading': 24,
  'nav.map': 'satellit',          // satellit | dunkel | hell
  'nav.orient': '3D',             // 3D | 2D Fahrt | 2D Nord
  'nav.traffic': true, 'nav.poi': true, 'nav.autozoom': true, 'nav.buildings': true,
  'nav.voice': 'Vollständig',     // Aus | Kompakt | Vollständig
  'nav.routeType': 'schnell',
  'nav.avoidMotorway': false, 'nav.avoidToll': false, 'nav.avoidFerry': false, 'nav.avoidVignette': true, 'nav.hov': false,
  'nav.chargePlan': true, 'nav.arriveSoc': 20,
  'nav.prefAudi': true, 'nav.prefPnC': true, 'nav.prefPartner': true,
  'nav.net.Audi charging hub': 'Bevorzugen', 'nav.net.IONITY': 'Bevorzugen', 'nav.net.EnBW': 'Neutral', 'nav.net.Aral pulse': 'Neutral', 'nav.net.Allego': 'Neutral', 'nav.net.Tesla': 'Meiden',
  'nav.home': null, 'nav.work': null,
  'nav.last': [],
  'nav.favs': [],
  'nav.active': false,
  'nav.dest': null,
  'nav.stops': [],
  'nav.info': null,               // { dist, time, eta, next:{type,mod,dist,street}, ... }
  'nav.places': true,
  'nav.route': null, 'nav.away': false, 'nav.vel': 0, 'nav.yaw': 0, 'nav.prog': 0, 'nav.alts': null, 'nav.place': '', 'nav.saved': null, 'nav.mute': false, 'nav.side': true, 'nav.autodrive': true,

  // Laden / Energie
  'chg.target': 80, 'chg.reserve': 55, 'chg.ev': 'Hybrid', 'chg.acLimit': 'Maximal', 'chg.battCare': true, 'chg.unlock': true,
  'chg.plugged': false, 'chg.charging': false, 'chg.power': 0, 'chg.precond': true, 'chg.autoRecup': true, 'chg.recup': 1,
  'chg.dep': [
    { t: '07:30', d: [0, 1, 2, 3, 4], on: true, clima: true, soc: 80 },
    { t: '17:00', d: [0, 1, 2, 3], on: false, clima: true, soc: 80 },
    { t: '09:00', d: [5, 6], on: false, clima: false, soc: 100 }],
  'chg.home': { name: 'Zuhause', from: '22:00', to: '06:00', on: true, target: 80 },

  // Fahrerassistenz
  'as.acc': true, 'as.accDist': 3, 'as.accProg': 'balanced', 'as.accPredictive': true, 'as.accLimit': true, 'as.accCurve': true,
  'as.lane': true, 'as.laneLate': false, 'as.laneChange': true, 'as.guide': true, 'as.emergency': true,
  'as.front': true, 'as.frontTime': 'Mittel', 'as.evade': true, 'as.turn': true, 'as.side': true, 'as.sideBright': 60,
  'as.exit': true, 'as.cross': true, 'as.crossRear': true, 'as.signs': true, 'as.signWarn': 'Aus', 'as.speedWarn': 0, 'as.speedWarnOn': false,
  'as.isa': true, 'as.drowsy': true, 'as.distract': true, 'as.efficiency': true, 'as.effHint': true, 'as.coast': true, 'as.light': true, 'as.park': true,
  'as.swarm': true, 'as.wrong': true, 'as.local': true,
  'as.favs': ['as.acc', 'as.lane', 'as.front', 'as.signs', 'as.side', 'as.efficiency'],
  'as.preset': 'Individuell',

  // Parken
  'park.auto': true, 'park.sound': true, 'park.dist': 'Normal', 'park.speed': 'Mittel', 'park.trailer': false,
  'park.trained': [{ n: 'Zuhause', icon: 'home', m: 14 }, { n: 'Arbeit', icon: 'work', m: 36 }],

  // Dashcam
  'dc.flash': true, 'dc.hazard': true, 'dc.front': true, 'dc.brake': true, 'dc.audio': false, 'dc.park': true, 'dc.loop': '3 min', 'dc.overlay': true, 'dc.view': 'Kacheln', 'dc.source': 'Simulation',

  // Fahrzeugfunktionen
  'veh.fold': true, 'veh.foldRev': true, 'veh.unlock': 'Alle Türen', 'veh.autolock': true, 'veh.keyless': true, 'veh.tailgate': true, 'veh.tailHeight': 90,
  'veh.easyEntry': true, 'veh.wiper': true, 'veh.wiperService': false, 'veh.window': true, 'veh.roof': 60, 'veh.child': false, 'veh.horn': true, 'veh.trailerPrep': false, 'veh.seatMassage': 'Aus', 'veh.massageStrength': 3,

  // Verbindungen
  'net.bt': 'sichtbar', 'net.wifi': true, 'net.hotspot': false, 'net.hotspotName': 'Audi_MMI_1905', 'net.data': true, 'net.roaming': false,
  'net.carplay': false, 'net.androidauto': false,

  // Datenschutz
  'priv.location': true, 'priv.mode': false, 'priv.voice': true, 'priv.swarm': true, 'priv.diag': false,

  // Benachrichtigungen
  'note.center': true, 'note.msg': true, 'note.cal': true, 'note.veh': true, 'note.tips': true, 'note.traffic': true,
  'notes': [
    { id: 1, k: 'veh', i: 'service', t: 'Service', s: 'Nächster Ölservice in 12.400 km / 214 Tagen', w: '08:02' },
    { id: 2, k: 'tips', i: 'bulb', t: 'Tipp', s: 'Mit „Hey Audi“ steuern Sie viele Funktionen per Sprache.', w: '08:02' },
    { id: 3, k: 'msg', i: 'message', t: 'Sofia Garcia', s: 'Bin in 10 Minuten da!', w: '08:40' }],

  // Assistent
  'ai.hey': true, 'ai.online': true, 'ai.speak': true, 'ai.short': false, 'ai.proactive': true, 'ai.name': 'Hey Audi',

  // Startbildschirm
  'home.pages': [['phone', 'clock', 'media'], ['charging', 'drive', 'nav'], ['tires', 'weather', 'trip']],
  'home.page': 0, 'home.placeholder': 0,
  'grid.order': ['nav', 'radio', 'phone', 'aa', 'carplay', 'charge', 'vehicle', 'assist', 'legal', 'folder', 'manual', 'search', 'settings', 'experience', 'store', 'media', 'dashcam', 'parking', 'adx', 'offroad', 'themes', 'roadside', 'access'],
  'rail': ['home', 'nav', 'radio', 'phone', 'charge', 'grid'],
  'store.installed': [],
  'theme': 'Vektor',

  // Erlebniswelt
  'exp.dur': 10, 'exp.massage': true, 'exp.light': true, 'exp.sound': true, 'exp.climate': true,

  // Barrierefreiheit
  'acc.contrast': false, 'acc.big': false, 'acc.motion': false, 'acc.reader': false,

  // Beifahrer
  'pax.privacy': false, 'pax.off': false, 'pax.decor': false, 'pax.headphone': false,

  // Simulation (fluechtig)
  'sim.ign': true, 'sim.speed': 0, 'sim.rpm': 0, 'sim.power': 0, 'sim.gear': 'P', 'sim.gearNo': 0, 'sim.limit': 50, 'sim.ax': 0, 'sim.ay': 0, 'sim.steer': 0,
  'sim.fuel': 0.72, 'sim.batt': 63, 'sim.range': 640, 'sim.erange': 71, 'sim.odo': 8412, 'sim.trip': 17, 'sim.tripT': 1260, 'sim.tripE': 10.2,
  'sim.oil': 84, 'sim.out': 13, 'sim.weather': 'klar', 'sim.brake': 0, 'sim.throttle': 0, 'sim.handbrake': true, 'sim.hold': false,
  'sim.blinkL': false, 'sim.blinkR': false, 'sim.hazard': false, 'sim.flash': false, 'sim.alt': 374, 'sim.pitch': 0, 'sim.roll': 0,
  'sim.src': 'aus',               // aus | route | manuell | telemetrie
  'sim.gmax': [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
  'sim.accActive': false, 'sim.accSet': 0, 'sim.lead': 999, 'sim.leadX': 0, 'sim.leadB': false, 'sim.off': 0, 'sim.curv': 0,
  'sim.road': null, 'sim.tl': null, 'sim.lights': [], 'drv.keep': true, 'drv.sound': true, 'drv.lights': true, 'drv.traffic': true, 'drv.zeit': 'echt', 'drv.wetter': 'echt',
  'sim.trailer': false, 'sim.tires': [2.5, 2.5, 2.7, 2.7], 'sim.brakeT': 25, 'sim.battT': 21, 'sim.warp': 1, 'sim.ready': true, 'sim.boost': 0, 'sim.kw': 0, 'sim.sign': null, 'sim.consNow': 0, 'sim.water': 90, 'sim.warn': '', 'tele.shift': false, 'tele.red': 0, 'tele.top': 8, 'tele.xy': null,
  'link.code': '', 'link.via': '', 'link.hint': '', 'link.st': 'aus', // Kopplung mit BeamNG: aus | sucht | pc | spiel
};

const VOLATILE = /^(sim\.|tele\.|link\.(st|via|hint)$|media\.(pos|dur|playing|coverUrl)|nav\.(away|vel|yaw|info|active|dest|stops|route|prog|pos|heading|alts|place|jams|soc|preview)|phone\.(call|muted)|disp\.off|pax\.off|chg\.(charging|power))/;
const LS = 'mmi26.state.v1';

const state = structuredClone(DEFAULTS);
try {
  const saved = JSON.parse(localStorage.getItem(LS) || '{}');
  for (const k in saved) if (k in DEFAULTS && !VOLATILE.test(k)) state[k] = saved[k];
} catch { /* privater Modus: nur Sitzungszustand */ }

const listeners = new Map();
let pending = null, saveTimer = 0;
const transports = new Set();

export const get = k => state[k];
export const all = () => state;

function emit(changed) {
  const fns = new Set();
  for (const k of changed) { const l = listeners.get(k); if (l) for (const f of l) fns.add(f); }
  for (const f of fns) { try { f(); } catch (e) { console.error('[mmi]', e); } }
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const out = {};
    for (const k in state) if (!VOLATILE.test(k) && JSON.stringify(state[k]) !== JSON.stringify(DEFAULTS[k])) out[k] = state[k];
    try { localStorage.setItem(LS, JSON.stringify(out)); } catch { /* voll oder gesperrt */ }
  }, 250);
}

const same = (a, b) => a === b || (typeof a === 'object' && a && b && JSON.stringify(a) === JSON.stringify(b));

export function patch(obj, remote = false) {
  const changed = [];
  for (const k in obj) if (!same(state[k], obj[k])) { state[k] = obj[k]; changed.push(k); }
  if (!changed.length) return;
  if (!remote) {
    pending ||= {};
    for (const k of changed) pending[k] = state[k];
    if (transports.size) queueMicrotask(flush);
  }
  if (changed.some(k => !VOLATILE.test(k))) save();
  emit(changed);
}
export const set = (k, v) => patch({ [k]: v });
export const toggle = k => set(k, !state[k]);

function flush() {
  if (!pending) return;
  const p = pending; pending = null;
  for (const t of transports) t({ t: 'patch', d: p });
}

export function on(keys, fn, now = true) {
  const ks = [].concat(keys);
  for (const k of ks) { if (!listeners.has(k)) listeners.set(k, new Set()); listeners.get(k).add(fn); }
  if (now) fn();
  return () => { for (const k of ks) listeners.get(k)?.delete(fn); };
}

// ---- Ereignisse zwischen Displays (Route senden, Anruf, Ton ...) ----
const evl = new Map();
export function onEvent(name, fn) { if (!evl.has(name)) evl.set(name, new Set()); evl.get(name).add(fn); return () => evl.get(name).delete(fn); }
const seen = new Set(); // Ereignisse koennen ueber zwei Wege ankommen, sollen aber nur einmal wirken
const fresh = i => { if (!i) return true; if (seen.has(i)) return false; seen.add(i); if (seen.size > 400) seen.delete(seen.values().next().value); return true; };
export function fire(name, data, localOnly = false) {
  evl.get(name)?.forEach(f => f(data));
  if (localOnly || !transports.size) return; const i = Math.random().toString(36).slice(2); fresh(i);
  for (const t of transports) t({ t: 'ev', n: name, d: data, i });
}

function receive(m) {
  if (m.t === 'patch') patch(m.d, true);
  else if (m.t === 'ev') { if (fresh(m.i)) evl.get(m.n)?.forEach(f => f(m.d)); }
  else if (m.t === 'lead') patch({ 'net.lead': m.v }, true);
  else if (m.t === 'want') wsSend?.({ t: 'full', d: Object.fromEntries(Object.keys(state).filter(k => !/^net\.(bridge|lead)$/.test(k) && !same(state[k], DEFAULTS[k])).map(k => [k, state[k]])) });
  else if (m.t === 'hello') for (const t of transports) t({ t: 'full', d: volatileState() });
  else if (m.t === 'full') patch(m.d, true);
}
function volatileState() { const o = {}; for (const k in state) if (!same(state[k], DEFAULTS[k])) o[k] = state[k]; return o; }

export function reset() { try { localStorage.removeItem(LS); } catch { /* egal */ } patch(structuredClone(DEFAULTS)); }

// ---- Transporte ----
export function connect({ ws } = {}) {
  if ('BroadcastChannel' in window) {
    const bc = new BroadcastChannel('mmi26');
    bc.onmessage = e => receive(e.data);
    transports.add(m => bc.postMessage(m));
    bc.postMessage({ t: 'hello' });
  }
  if (ws) openWs(ws);
}
let wsSend = null, role = null;
/** Meldet der Bruecke, dass dieses Fenster die Fahrsimulation rechnen kann. */
export function announce() { role = { t: 'role', sim: true }; wsSend?.(role); }
function openWs(url) {
  let sock, send, alive = false;
  const go = () => {
    try { sock = new WebSocket(url); } catch { return; }
    send = m => sock.readyState === 1 && sock.send(JSON.stringify(m));
    sock.onopen = () => { alive = true; transports.add(send); wsSend = send; if (role) send(role); patch({ 'net.bridge': true }, true); };
    sock.onmessage = e => { try { receive(JSON.parse(e.data)); } catch { /* fremdes Format */ } };
    sock.onclose = () => { transports.delete(send); if (wsSend === send) wsSend = null; patch({ 'net.bridge': false }, true); if (alive) setTimeout(go, 2000); };
  };
  go();
}
