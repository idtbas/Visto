// Einstellungen als Daten: jede Seite ist eine Liste aus Bausteinen (siehe settingsList in ui.js).
import { register, APPS } from '../registry.js';
import { get, set, patch, reset, fire, toggle } from '../store.js';
import { h, ico, tap, bind, row, scroller, pill, settingsList, clock, now, popup, slider } from '../ui.js';
import { listCard } from '../shell.js';
import { beep, gong, say } from '../media.js';
import { COLORS } from '../vehicle-data.js';
import { linkSheet, linkText } from '../link.js';

const VERSION = 'MMI 26.52 · E3 1.2 Nachbau';
const pct = v => v + ' %';
const go = (ctx, id) => () => ctx.settings(PAGES[id].title, () => PAGES[id].defs(ctx));
const confirm = (ctx, title, text, label, fn) => ctx.popup({ title, text, actions: [{ label: 'Abbrechen' }, { label, primary: true, fn }] });

export const PAGES = {
  user: { title: 'Benutzer', icon: 'contact', defs: ctx => [
    ['sec', 'Angemeldeter Benutzer'],
    ['act', get('car.userName'), () => editText(ctx, 'Name', get('car.userName'), v => { patch({ 'car.userName': v, 'car.user': v.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() }); ctx.back(); go(ctx, 'user')(); }), null, { sub: 'Hauptnutzer · Name und Kürzel ändern', icon: 'contact' }],
    ['act', 'Als Gast fahren', () => { patch({ 'car.userName': 'Gast', 'car.user': 'GA' }); ctx.toast({ i: 'contact', t: 'Gast angemeldet' }); }, null, { icon: 'contact' }],
    ['act', 'Vier Ringe statt Kürzel anzeigen', () => { set('car.user', ''); }, null, { icon: 'eye' }],
    ['sec', 'Personalisierung'],
    ['inf', 'Gespeicherte Einstellungen', 'auf diesem Gerät'],
  ] },
  display: { title: 'Display & Helligkeit', icon: 'brightness', defs: ctx => [
    ['tgl', 'Automatische Anpassung', 'disp.auto', { sub: 'Helligkeit folgt der Tageszeit' }],
    ['sld', 'MMI-Touchdisplay', 'disp.brightness', { min: 20, max: 100, step: 5, fmt: pct }],
    ['sld', 'Audi virtual cockpit', 'disp.vcBrightness', { min: 20, max: 100, step: 5, fmt: pct }],
    ['sld', 'Head-up-Display', 'disp.hudBrightness', { min: 0, max: 100, step: 5, fmt: pct }],
    ['seg', 'Darstellung', 'theme', { opts: ['Vektor', 'Graphit', 'Warmton', 'RS'] }],
    ['sel', 'Standby-Design', 'disp.standby', { opts: ['Lichtspur', 'Ringe', 'Uhr', 'Minimal', 'Schwarz'] }],
    ['tgl', 'Haptische Rückmeldung', 'disp.haptic', { sub: 'Vibration, sofern das Gerät sie unterstützt' }],
    ['tgl', 'Akustische Rückmeldung', 'disp.click'],
    ['act', 'Display ausschalten', () => set('disp.off', true)],
  ] },
  sound: { title: 'Ton', icon: 'vol', defs: ctx => [
    ['sld', 'Lautstärke', 'snd.vol', { max: 100, fmt: v => v }],
    ['tgl', 'Stummschaltung', 'snd.mute'],
    ['sec', 'Klang'],
    ['sld', 'Höhen', 'snd.treble', { min: -9, max: 9, center: true }],
    ['sld', 'Mitten', 'snd.mid', { min: -9, max: 9, center: true }],
    ['sld', 'Bass', 'snd.bass', { min: -9, max: 9, center: true }],
    ['sld', 'Subwoofer', 'snd.sub', { min: -9, max: 9, center: true }],
    ['sec', 'Raumklang'],
    ['nav', 'Balance und Fader', () => ctx.push('Balance und Fader', faderView)],
    ['sel', 'Klangfokus', 'snd.focus', { opts: ['Alle', 'Vorne', 'Fahrer', 'Hinten'] }],
    ['tgl', '3D-Klang', 'snd.3d'],
    ['sld', 'Surround-Level', 'snd.surround', { max: 5 }],
    ['sel', 'Geschwindigkeitsabhängige Lautstärke', 'snd.gala', { opts: ['Aus', 'Niedrig', 'Mittel', 'Hoch'] }],
  ] },
  tones: { title: 'Ansagen & Signaltöne', icon: 'speaker', defs: ctx => [
    ['sld', 'Navigationsansagen', 'snd.navVol', { max: 100, fmt: pct, onchange: () => {} }],
    ['sld', 'Sprachassistent', 'snd.assistVol', { max: 100, fmt: pct }],
    ['sld', 'Telefon', 'snd.phoneVol', { max: 100, fmt: pct }],
    ['sld', 'Klingelton', 'snd.ringVol', { max: 100, fmt: pct }],
    ['sld', 'Medienabsenkung bei Ansagen', 'snd.duck', { max: 9 }],
    ['sld', 'Einparkhilfe vorne', 'snd.parkFront', { max: 9 }],
    ['sld', 'Einparkhilfe hinten', 'snd.parkRear', { max: 9 }],
    ['act', 'Beispielansage abspielen', () => say('In dreihundert Metern rechts abbiegen.', 'nav')],
  ] },
  connect: { title: 'Verbindungen', icon: 'bt', defs: ctx => [
    ['sec', 'Bluetooth'],
    ['seg', 'Bluetooth', 'net.bt', { opts: [['sichtbar', 'Sichtbar'], ['unsichtbar', 'Unsichtbar'], ['aus', 'Aus']], onchange: v => { if (v === 'aus') set('phone.connected', false); } }],
    ['nav', 'Verbundene Geräte', go(ctx, 'devices')],
    ['sec', 'WLAN'],
    ['tgl', 'WLAN', 'net.wifi'],
    ['tgl', 'WLAN-Hotspot', 'net.hotspot'],
    ['act', 'Hotspot-Name', () => editText(ctx, 'Hotspot-Name', get('net.hotspotName'), v => set('net.hotspotName', v)), { val: '' }],
    ['sec', 'Mobile Daten'],
    ['tgl', 'Datenverbindung', 'net.data', { sub: 'Steuert Karte, Zielsuche, Online-Radio und Wetter' }],
    ['tgl', 'Daten-Roaming', 'net.roaming'],
    ['inf', 'Netzstatus', navigator.onLine ? 'Verbunden' : 'Keine Datenverbindung'],
  ] },
  devices: { title: 'Verbundene Geräte', icon: 'phone', defs: ctx => [
    ['tgl', get('phone.name'), 'phone.connected', { sub: 'Telefon · Medien · simuliertes Gerät', icon: 'phone' }],
    ['act', 'Gerätename ändern', () => editText(ctx, 'Gerätename', get('phone.name'), v => set('phone.name', v))],
    ['tgl', 'Apple CarPlay', 'net.carplay', { sub: 'Drahtlos', onchange: v => v && set('net.androidauto', false) }],
    ['tgl', 'Android Auto', 'net.androidauto', { sub: 'Drahtlos', onchange: v => v && set('net.carplay', false) }],
    ['act', '+ Neues Gerät verbinden', () => ctx.popup({ title: 'Gerät verbinden', text: 'Aktivieren Sie Bluetooth an Ihrem Telefon und wählen Sie „Audi_MMI_1905“. PIN: ' + String(100000 + Math.floor(Math.random() * 899999)), actions: [{ label: 'Abbrechen' }, { label: 'Bestätigen', primary: true, fn: () => { patch({ 'phone.connected': true, 'net.bt': 'sichtbar' }); ctx.toast({ i: 'phone', t: get('phone.name'), s: 'Verbunden' }); } }] })],
  ] },
  nav: { title: 'Navigation', icon: 'nav', defs: ctx => [
    ['sec', 'Karte'],
    ['seg', 'Kartendarstellung', 'nav.map', { opts: [['dunkel', 'Nacht'], ['hell', 'Tag'], ['satellit', 'Satellit']] }],
    ['seg', 'Ausrichtung', 'nav.orient', { opts: ['3D', '2D Fahrt', '2D Nord'] }],
    ['tgl', 'Verkehrslage', 'nav.traffic'], ['tgl', 'Sonderziele', 'nav.poi'], ['tgl', '3D-Gebäude', 'nav.buildings'], ['tgl', 'Autozoom', 'nav.autozoom'],
    ['sec', 'Route'],
    ['seg', 'Routenart', 'nav.routeType', { opts: [['schnell', 'Schnell'], ['kurz', 'Kurz'], ['eco', 'Effizient']] }],
    ['tgl', 'Autobahnen meiden', 'nav.avoidMotorway'], ['tgl', 'Mautstraßen meiden', 'nav.avoidToll'], ['tgl', 'Fähren meiden', 'nav.avoidFerry'], ['tgl', 'Vignettenpflichtige Straßen meiden', 'nav.avoidVignette'],
    ['sec', 'Ansagen'],
    ['seg', 'Sprachansagen', 'nav.voice', { opts: ['Aus', 'Kompakt', 'Vollständig'] }],
    ['sec', 'Laden unterwegs'],
    ['tgl', 'Ladestopps automatisch planen', 'nav.chargePlan'],
    ['sld', 'Ladezustand am Ziel', 'nav.arriveSoc', { min: 10, max: 80, step: 5, fmt: pct }],
    ['nav', 'Präferenzen für Ladenetze', () => ctx.settings('Präferenzen für Ladenetze', () => chargingPrefs(ctx))],
    ['sec', 'Ziele'],
    ['act', 'Heimatadresse', () => ctx.open('nav', null, { search: true, setAs: 'home' }), { val: get('nav.home')?.name || 'Festlegen' }],
    ['act', 'Arbeitsadresse', () => ctx.open('nav', null, { search: true, setAs: 'work' }), { val: get('nav.work')?.name || 'Festlegen' }],
    ['act', 'Letzte Ziele löschen', () => confirm(ctx, 'Letzte Ziele löschen?', '', 'Löschen', () => set('nav.last', []))],
  ] },
  voice: { title: 'Audi Assistent', icon: 'mic', defs: ctx => [
    ['tgl', 'Aktivierungswort „Hey Audi“', 'ai.hey', { sub: 'Im Browser startet die Erkennung nach Antippen der vier Balken' }],
    ['tgl', 'Online-Spracherkennung', 'ai.online', { sub: 'Nutzt die Spracherkennung Ihres Browsers' }],
    ['tgl', 'Gesprochene Antworten', 'ai.speak'], ['tgl', 'Kurze Dialoge', 'ai.short'], ['tgl', 'Vorschläge anzeigen', 'ai.proactive'],
    ['act', 'Beispielbefehle', () => ctx.open('assistant', null, { help: true })],
  ] },
  notes: { title: 'Benachrichtigungen', icon: 'bell', defs: () => [
    ['tgl', 'Fahrzeug und Service', 'note.veh'], ['tgl', 'Nachrichten', 'note.msg'], ['tgl', 'Kalender', 'note.cal'], ['tgl', 'Tipps', 'note.tips'], ['tgl', 'Verkehr', 'note.traffic'],
  ] },
  privacy: { title: 'Datenschutz', icon: 'privacy', defs: ctx => [
    ['tgl', 'Privatmodus', 'priv.mode', { sub: 'Standort und Dienste werden nicht geteilt' }],
    ['tgl', 'Standort verwenden', 'priv.location', { sub: 'Für Wetter, Zielsuche und Verkehr' }],
    ['tgl', 'Sprachdaten online verarbeiten', 'priv.voice'], ['tgl', 'Schwarmdaten', 'priv.swarm'], ['tgl', 'Diagnosedaten', 'priv.diag'],
    ['txt', 'Dieser Nachbau hat keinen eigenen Server. Einstellungen bleiben im Browser. Zielsuche, Karte, Route, Radio und Wetter fragen freie Internetdienste direkt an (Liste im Handbuch).'],
  ] },
  time: { title: 'Datum & Uhrzeit', icon: 'clock', defs: () => [
    ['tgl', 'Automatisch einstellen', 'time.auto'],
    ['stp', 'Uhrzeit anpassen', 'time.offset', { min: -720, max: 720, step: 1, fmt: v => (v > 0 ? '+' : '') + v + ' min', show: ['time.auto', v => !v] }],
    ['tgl', '24-Stunden-Format', 'time.24'],
    ['sel', 'Datumsformat', 'date.format', { opts: ['TT.MM.JJJJ', 'MM/TT/JJJJ', 'JJJJ-MM-TT'] }],
    ['inf', 'Zeitzone', Intl.DateTimeFormat().resolvedOptions().timeZone.replace('_', ' ')],
  ] },
  units: { title: 'Maßeinheiten', icon: 'route', defs: () => [
    ['seg', 'Entfernung', 'unit.dist', { opts: [['km', 'Kilometer'], ['mi', 'Meilen']] }], ['seg', 'Temperatur', 'unit.temp', { opts: ['°C', '°F'] }],
    ['seg', 'Reifendruck', 'unit.press', { opts: ['bar', 'psi', 'kPa'] }], ['seg', 'Verbrauch', 'unit.cons', { opts: ['l/100 km', 'km/l', 'mpg'] }], ['seg', 'Stromverbrauch', 'unit.econs', { opts: ['kWh/100 km', 'km/kWh'] }],
  ] },
  general: { title: 'Allgemein', icon: 'gear', defs: ctx => [
    ['nav', 'Datum & Uhrzeit', go(ctx, 'time')], ['nav', 'Maßeinheiten', go(ctx, 'units')],
    ['inf', 'Sprache', 'Deutsch'], ['inf', 'Tastatur', 'QWERTZ'],
  ] },
  access: { title: 'Barrierefreiheit', icon: 'acces', defs: () => [
    ['tgl', 'Hoher Kontrast', 'acc.contrast'], ['tgl', 'Größere Schrift', 'acc.big'], ['tgl', 'Bewegungen reduzieren', 'acc.motion'], ['tgl', 'Eingaben vorlesen', 'acc.reader'],
  ] },
  system: { title: 'System', icon: 'update', defs: ctx => [
    ['inf', 'Softwareversion', VERSION], ['inf', 'Fahrzeug', 'A5 Avant (B10), Simulation'],
    ['act', 'Nach Softwareupdate suchen', () => { ctx.toast({ i: 'update', t: 'Suche nach Updates …' }); setTimeout(() => ctx.toast({ i: 'check', t: 'Ihr System ist auf dem neuesten Stand', s: VERSION }), 1800); }],
    ['act', 'MMI neu starten', () => confirm(ctx, 'MMI neu starten?', 'Medien und Zielführung werden unterbrochen.', 'Neu starten', () => location.reload())],
    ['act', 'Auf Werkseinstellungen zurücksetzen', () => confirm(ctx, 'Werkseinstellungen', 'Alle Einstellungen, Ziele und Favoriten auf diesem Gerät werden gelöscht.', 'Zurücksetzen', () => { reset(); setTimeout(() => location.reload(), 350); })],
    ['nav', 'Rechtliche Hinweise', () => ctx.open('legal')],
  ] },
  sim: { title: 'Simulator', icon: 'steering', defs: ctx => [
    ['txt', 'Dieser Bereich gehört nicht zum Original. Hier verbinden Sie den Nachbau mit Ihrem Simulator.'],
    ['seg', 'Antrieb', 'car.drive', { opts: [['verbrenner', 'Verbrenner'], ['phev', 'e-hybrid'], ['elektro', 'Elektro']] }],
    ['seg', 'Ausstattung', 'car.variant', { sub: 'allroad ergänzt Offroad, RS ergänzt myRS und Audi driving experience', opts: [['serie', 'Serie'], ['allroad', 'allroad'], ['rs', 'RS']], onchange: v => set('theme', v === 'rs' ? 'RS' : get('theme') === 'RS' ? 'Vektor' : get('theme')) }],
    ['sel', 'Fahrzeugfarbe', 'car.color', { opts: Object.entries(COLORS).map(([k, v]) => [k, v[0]]) }],
    ['seg', 'Fahrsignale', 'sim.src', { sub: 'Automatisch fährt selbst: mit Ziel auf der Route, sonst frei auf echten Straßen. Manuell: Pedale, Pfeiltasten, W/S oder Lenkrad/Gamepad. Telemetrie kommt aus dem Spiel.', opts: [['aus', 'Stand'], ['route', 'Automatisch'], ['manuell', 'Manuell'], ['telemetrie', 'Telemetrie']] }],
    ['nav', 'Mit BeamNG verbinden', linkSheet, { val: linkText(), sub: 'Fahrdaten aus dem Spiel, auch von einem Cloud-PC' }],
    ['tgl', 'Zündung', 'sim.ign'],
    ['tgl', 'Auf Straßen bleiben', 'drv.keep', { sub: 'Der Wagen folgt dem Straßennetz. Blinker oder Lenkrad wählen an Kreuzungen die Richtung. Aus: frei lenken.' }],
    ['tgl', 'Ampeln', 'drv.lights', { sub: 'Simulierte Ampeln an größeren Kreuzungen, mit Ampelinformation im Virtual Cockpit' }],
    ['tgl', 'Verkehr', 'drv.traffic', { sub: 'Vorausfahrende Autos, auf die Automatik, ACC und Audi pre sense reagieren' }],
    ['seg', 'Tageszeit draußen', 'drv.zeit', { sub: 'Echtzeit rechnet den Sonnenstand am Standort des Wagens aus', opts: [['echt', 'Echtzeit'], ['tag', 'Tag'], ['abend', 'Abend'], ['nacht', 'Nacht']] }],
    ['sel', 'Wetter draußen', 'drv.wetter', { opts: [['echt', 'Echtes Wetter'], ['klar', 'Klar'], ['wolkig', 'Bewölkt'], ['regen', 'Regen'], ['schnee', 'Schnee'], ['nebel', 'Nebel']] }],
    ['tgl', 'Fahrgeräusche', 'drv.sound', { sub: 'Motor, Abrollen, Wind und Blinker' }],
    ['tgl', 'Fläche des Bildschirms füllen', 'disp.fill', { sub: 'Aus: Seitenverhältnis wie im Fahrzeug' }],
    ['act', 'Vollbild', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); }],
    ['nav', 'Virtual Cockpit in neuem Fenster', () => window.open('?display=cockpit', '_blank')],
    ['nav', 'Beifahrerdisplay in neuem Fenster', () => window.open('?display=passenger', '_blank')],
    ['nav', 'Straße in neuem Fenster', () => window.open('?display=world', '_blank')],
    ['act', 'Anzeigeauswahl', () => { location.search = ''; }],
  ] },
};

export function chargingPrefs() {
  const nets = ['Audi charging hub', 'IONITY', 'EnBW', 'Aral pulse', 'Allego', 'Tesla'];
  return [['tgl', 'Audi charging bevorzugen', 'nav.prefAudi'], ['tgl', 'Plug & Charge bevorzugen', 'nav.prefPnC'], ['tgl', 'Ausgewählte Partner', 'nav.prefPartner'], ['sec', 'Ladenetze'], ...nets.map(n => ['seg', n, 'nav.net.' + n, { opts: ['Bevorzugen', 'Neutral', 'Meiden'] }])];
}

function faderView(ctx) {
  const dot = h('i.fd'), box = h('div.fader.noscroll', h('div.cab', { html: '<svg viewBox="0 0 300 420"><path d="M40 60C60 10 240 10 260 60l14 90v190c0 60-248 60-248 0V150z" fill="#ffffff14" stroke="#fff" stroke-opacity=".5" stroke-width="2"/><rect x="62" y="130" width="70" height="90" rx="16" fill="#ffffff22"/><rect x="168" y="130" width="70" height="90" rx="16" fill="#ffffff22"/><rect x="58" y="262" width="184" height="80" rx="18" fill="#ffffff22"/></svg>' }), h('b.hx'), h('b.hy'), dot);
  bind(['snd.balance', 'snd.fader'], () => { const x = (get('snd.balance') + 9) / 18 * 100, y = (get('snd.fader') + 9) / 18 * 100; dot.style.left = x + '%'; dot.style.top = y + '%'; box.style.setProperty('--x', x + '%'); box.style.setProperty('--y', y + '%'); });
  const put = p => patch({ 'snd.balance': Math.max(-9, Math.min(9, Math.round(p.x / p.w * 18 - 9))), 'snd.fader': Math.max(-9, Math.min(9, Math.round(p.y / p.h * 18 - 9))) });
  import('../ui.js').then(u => u.drag(box, { start: put, move: put }));
  return h('div', { style: 'height:100%;display:flex;gap:60px;align-items:center;justify-content:center' }, box, h('div', { style: 'width:420px;display:grid;gap:20px' }, pill('Zentrieren', () => patch({ 'snd.balance': 0, 'snd.fader': 0 })), h('p', { style: 'font-size:24px;line-height:1.4;opacity:.85' }, 'Ziehen Sie den Punkt an die gewünschte Stelle im Innenraum.')));
}

// Einfache Texteingabe ueber die eigene Bildschirmtastatur
export function editText(ctx, title, val, ok, opt = {}) {
  import('../keyboard.js').then(({ keyboard }) => keyboard(ctx, { title, value: val, ok, ...opt }));
}

const ROOT = ['user', 'display', 'sound', 'tones', 'connect', 'devices', 'nav', 'voice', 'notes', 'privacy', 'general', 'access', 'system', 'sim'];
const ROOT2 = { climateA: ['Klima', 'fan', ctx => ctx.settings('Klima', () => APPS.climate.settings(ctx))], assist: ['Fahrerassistenz', 'lane', ctx => ctx.open('assist')], park: ['Einparkhilfe', 'parkP', ctx => ctx.settings('Einparkhilfe', () => APPS.parking.settings(ctx))], light: ['Licht', 'bulb', ctx => ctx.open('vehicle', 'licht')] };

register('settings', {
  label: 'Einstellungen', icon: 'settings', pages: PAGES,
  tabs: [{ id: 'all', label: 'Einstellungen', render: ctx => listCard(h('div.list', [...ROOT.slice(0, 8).map(id => row(PAGES[id].title, { icon: PAGES[id].icon, chev: true, tap: go(ctx, id) })), ...Object.values(ROOT2).map(([t, i, f]) => row(t, { icon: i, chev: true, tap: () => f(ctx) })), ...ROOT.slice(8).map(id => row(PAGES[id].title, { icon: PAGES[id].icon, chev: true, tap: go(ctx, id) }))])) }],
});
register('access', { label: 'Barrierefreiheit', launch: ctx => { ctx.settings(PAGES.access.title, () => PAGES.access.defs(ctx)); } });
export const settingsIndex = ctx => Object.entries(PAGES).flatMap(([id, p]) => [{ t: p.title, s: 'Einstellungen', i: p.icon, fn: go(ctx, id) }, ...p.defs(ctx).filter(d => d && !['sec', 'txt', 'inf'].includes(d[0])).map(d => ({ t: d[1], s: 'Einstellungen › ' + p.title, i: p.icon, fn: go(ctx, id) }))]);
