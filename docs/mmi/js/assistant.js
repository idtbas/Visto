// Sprachassistent: versteht deutsche Befehle rund ums Fahrzeug. Laeuft ohne Server; nur die Spracherkennung nutzt der Browser.
import { get, set, patch, fire, on } from './store.js';
import { clock, now, fmtKm, fmtDur } from './ui.js';
import { cmd, getStations, loadStations, say, beep, FM } from './media.js';
import { setTemp } from './climatebar.js';
import { search } from './nav-engine.js';
import { CONTACTS } from './contacts.js';
import { APPS } from './registry.js';
import { appName } from './apps/grid.js';
import { COLORS, DRIVE_MODES } from './vehicle-data.js';

const N = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[?!.,;:„“"]/g, ' ').replace(/\s+/g, ' ').trim();
const NUM = { null: 0, ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, einundzwanzig: 21, zweiundzwanzig: 22, dreiundzwanzig: 23, vierundzwanzig: 24, fuenfundzwanzig: 25 };
const num = t => { const m = t.match(/(\d+)(?:[.,](\d))?/) || (t.match(/(\d+) komma (\d)/)); if (m) return +(m[1] + (m[2] ? '.' + m[2] : '')); for (const w of t.split(' ')) if (w in NUM && w !== 'ein') return NUM[w]; return null; };
const OFF = /\b(aus|ausschalten|deaktivier\w*|stopp?\w*|beend\w*|abschalten|schliess\w*)\b/;
const COL = { blau: '#3f6bff', tuerkis: '#22c7ff', gruen: '#7bdc3c', gelb: '#ffd23f', orange: '#ff8a2b', rot: '#ff2d3f', pink: '#e23bff', lila: '#8a5bff', violett: '#8a5bff', weiss: '#ffffff' };
export const TIPS = ['Hey Audi, ich möchte ein Zwischenziel hinzufügen.', 'Hey Audi, mir ist kalt.', 'Hey Audi, navigiere zum Marienplatz in München.', 'Hey Audi, stell den Fahrmodus auf dynamic.', 'Hey Audi, ruf Emma Brown an.', 'Hey Audi, wie weit komme ich noch?', 'Hey Audi, spiele Bayern 3.', 'Hey Audi, mach das Ambientelicht rot.', 'Hey Audi, such mir eine Ladestation.', 'Hey Audi, wie wird das Wetter?', 'Hey Audi, schalte die Sitzheizung ein.', 'Hey Audi, zeig mir den Reifendruck.'];
let pend = null;

export async function interpret(raw) {
  const orig = raw.replace(/^\s*(hey|hallo|hi|ok)\s+audi[,!]?\s*/i, '').trim(), t = N(orig), off = OFF.test(t); const R = (a, fn) => { fn?.(); return a; }; if (!t) return 'Ja, bitte?';
  const seat = /beifahrer|rechts/.test(t) ? 'R' : 'L', side = seat === 'R' ? 'auf der Beifahrerseite' : '';
  if (pend) { const p = pend; pend = null; if (/^(nein|abbrechen|nichts|egal)/.test(t)) return 'Alles klar.'; const r = await p(orig, t); if (r) return r; }
  if (/^(abbrechen|vergiss es|danke|dankeschoen|tschuess)/.test(t)) return /dank/.test(t) ? 'Gern geschehen.' : 'Alles klar.';
  // Klima
  if (/mir ist (es )?(zu |sehr )?(kalt|kuehl)|zu kalt|friere/.test(t)) return R(`Ich erhöhe die Temperatur ${side} und schalte die Sitzheizung ein.`, () => { patch({ 'climate.on': true, ['climate.seat' + seat]: 2 }); setTemp(seat, 1.5); });
  if (/mir ist (es )?(zu |sehr )?(warm|heiss)|zu warm|zu heiss|schwitze/.test(t)) return R(`Ich senke die Temperatur ${side}.`, () => { patch({ 'climate.on': true, 'climate.ac': true, ['climate.seat' + seat]: 0 }); setTemp(seat, -1.5); });
  if (/sitzheizung/.test(t)) return R(off ? 'Sitzheizung ausgeschaltet.' : `Sitzheizung ${side || 'Fahrer'} auf Stufe ${Math.min(3, num(t) || 3)}.`, () => set('climate.seat' + seat, off ? 0 : Math.min(3, num(t) || 3)));
  if (/sitz(be)?lueftung/.test(t)) return R(off ? 'Sitzlüftung ausgeschaltet.' : 'Sitzlüftung eingeschaltet.', () => set('climate.vent' + seat, off ? 0 : Math.min(3, num(t) || 2)));
  if (/lenkradheizung/.test(t)) return R(off ? 'Lenkradheizung aus.' : 'Lenkradheizung ein.', () => set('climate.wheel', off ? 0 : 3));
  if (/massage/.test(t)) return R(off ? 'Massage beendet.' : 'Ich starte die Wellenmassage.', () => set('veh.seatMassage', off ? 'Aus' : 'Welle'));
  if (/beschlagen|enteis|defrost|scheibe.*(frei|heiz)|frontscheibe/.test(t)) return R(off ? 'Defrost ausgeschaltet.' : 'Ich mache die Scheibe frei.', () => set('climate.defrost', !off));
  if (/umluft/.test(t)) return R(off ? 'Umluft aus.' : 'Umluft ein.', () => set('climate.recirc', !off));
  if (/klimaanlage|klimatisierung/.test(t) && !/zeig|oeffne|menue/.test(t)) return R(off ? 'Klimatisierung ausgeschaltet.' : 'Klimatisierung eingeschaltet.', () => set('climate.on', !off));
  if (/geblaese|luefter/.test(t)) return R('Gebläse angepasst.', () => { const v = num(t), d = /mehr|staerker|hoeher|lauter/.test(t) ? 1 : -1; const n = Math.max(1, Math.min(7, v ?? get('climate.fanL') + d)); patch({ 'climate.fanL': n, 'climate.fanR': n, 'climate.auto': false }); });
  if (/temperatur|grad/.test(t) && !/aussen|draussen|wetter/.test(t)) { const v = num(t); if (v >= 16 && v <= 28) return R(`Temperatur ${side} auf ${String(v).replace('.', ',')} Grad eingestellt.`, () => patch({ 'climate.on': true, ...(seat === 'R' ? { 'climate.tempR': v, 'climate.sync': false } : { 'climate.tempL': v, ...(get('climate.sync') ? { 'climate.tempR': v } : {}) }) })); if (/waermer|hoeher/.test(t)) return R('Etwas wärmer.', () => setTemp(seat, 1)); if (/kaelter|kuehler|niedriger/.test(t)) return R('Etwas kühler.', () => setTemp(seat, -1)); }
  if (/waermer|kaelter|kuehler/.test(t)) return R(/waermer/.test(t) ? 'Etwas wärmer.' : 'Etwas kühler.', () => setTemp(seat, /waermer/.test(t) ? 1 : -1));
  // Navigation
  if (/zielfuehrung|navigation|route/.test(t) && (off || /abbrech|loesch/.test(t))) return R('Die Zielführung ist beendet.', () => fire('nav', { c: 'stop' }));
  if (/wann .*(an|da)\b|ankunft|wie lange (noch|brauche)/.test(t)) { const i = get('nav.info'); return i ? `Sie kommen um ${i.eta} Uhr an, es sind noch ${i.dist} und ${i.time}.` : 'Es ist keine Zielführung aktiv.'; }
  if (/nach hause|heim\b/.test(t)) { const d = get('nav.home'); return d ? R('Ich starte die Route nach Hause.', () => fire('navto', d)) : R('Ihre Heimatadresse ist noch nicht gespeichert. Bitte geben Sie sie ein.', () => fire('open', ['nav', null, { search: true, setAs: 'home' }])); }
  if (/zur arbeit|ins buero/.test(t)) { const d = get('nav.work'); return d ? R('Ich starte die Route zur Arbeit.', () => fire('navto', d)) : R('Ihre Arbeitsadresse ist noch nicht gespeichert.', () => fire('open', ['nav', null, { search: true, setAs: 'work' }])); }
  const zw = /zwischenziel|zwischenstopp/.test(t); if (zw && !/\b(in|nach|zum|zur|bei)\b/.test(t)) { pend = async o => dest(o, true); return 'Gern. Welches Zwischenziel möchten Sie hinzufügen?'; }
  const nm = orig.match(/(?:navigier\w*|fahr\w*|bring\w*|f[üu]hr\w*|route|ziel|zwischenziel|zwischenstopp)\b.*?\b(?:nach|zum|zur|zu|in die|in den|ins|in|an den|bei)\s+(.+)/i); if (nm && !/fahrmodus|fahrprofil/.test(t)) return dest(nm[1].replace(/\s+(hinzu\w*|navigieren|fahren|bringen)$/i, ''), zw);
  const poi = { 'ladestation|ladesaeule|laden kann|aufladen': 'Ladestationen', 'tankstelle|tanken': 'Tankstellen', 'parkplatz|parkhaus|parken kann': 'Parken', 'restaurant|essen|hunger': 'Restaurants', 'cafe|kaffee': 'Cafés', 'hotel|uebernacht': 'Hotels', 'supermarkt|einkaufen': 'Supermärkte' }; for (const k in poi) if (new RegExp(k).test(t)) return R(`Hier sind ${poi[k]} in Ihrer Nähe.`, () => fire('open', ['nav', null, { search: true, q: poi[k] }]));
  // Telefon
  const tel = orig.match(/(?:ruf\w*|anruf\w*|telefonier\w* mit)\s+(?:bitte\s+)?(?:bei\s+)?(.+?)(?:\s+an)?$/i); if (/\b(ruf|anruf|telefonier)/.test(t) && tel && !/anrufliste/.test(t)) { const q = N(tel[1].replace(/^(die|der|den|das)\s/i, '')); const c = CONTACTS.find(x => N(x.n) === q) || CONTACTS.find(x => N(x.n).split(' ').some(w => q.split(' ').includes(w))); if (c) return R(`${c.n} wird angerufen.`, () => setTimeout(() => fire('call', c.n), 1500)); return `Ich habe ${tel[1]} nicht in Ihren Kontakten gefunden.`; }
  if (/auflegen|gespraech beenden/.test(t)) return R('Aufgelegt.', () => fire('phone', 'end'));
  if (/nachricht/.test(t)) return R('Ich öffne Ihre Nachrichten.', () => fire('open', ['phone', 'nachrichten']));
  // Medien
  if (/\b(lauter|leiser)\b/.test(t)) return R(/lauter/.test(t) ? 'Lauter.' : 'Leiser.', () => patch({ 'snd.mute': false, 'snd.vol': Math.max(0, Math.min(100, get('snd.vol') + (/lauter/.test(t) ? 8 : -8))) }));
  if (/lautstaerke/.test(t) && num(t) != null) return R('Lautstärke angepasst.', () => set('snd.vol', Math.max(0, Math.min(100, Math.round(num(t))))));
  if (/stumm|ruhe\b/.test(t)) return R('', () => set('snd.mute', !/laut|aufheben|aus/.test(t)));
  if (/(naechste\w*|weiter|ueberspring\w*)/.test(t) && /titel|lied|song|sender|musik|weiter$|ueberspr/.test(t)) return R('', () => cmd('next')); if (/vorherige\w*|zurueck/.test(t) && /titel|lied|song|sender/.test(t)) return R('', () => cmd('prev'));
  if (/(musik|wiedergabe|radio)/.test(t) && (off || /pause|anhalten/.test(t)) || /^pause$/.test(t)) return R('Wiedergabe angehalten.', () => cmd('pause'));
  const st = orig.match(/(?:spiel\w*|h[öo]re\w*|mach\w*|schalt\w*)\s+(?:mir\s+)?(?:den\s+|das\s+)?(?:sender\s+|radio\s+)?(.+?)(?:\s+(?:ab|an|ein|h[öo]ren))?$/i);
  if (/\b(spiel|hoere|radio|sender)/.test(t)) { const q = N((st?.[1] || '').replace(/\b(musik|radio|sender)\b/gi, '')); if (!q || /etwas|irgend/.test(q)) return R('Viel Spaß.', () => cmd(/radio|sender/.test(t) ? 'source' : 'play', 'radio') || cmd('play')); let l = getStations(); if (!l.length) l = await loadStations(''); let s = l.find(x => N(x.name).includes(q)); if (!s) s = (await loadStations(q))?.find(x => N(x.name).includes(q)); return s ? R(`Ich spiele ${s.name}.`, () => cmd('station', s)) : `Den Sender ${st?.[1] || ''} finde ich leider nicht.`; }
  // Fahrzeug
  const md = DRIVE_MODES.concat('offroad').find(m => t.includes(m)) || (/dynami|sport/.test(t) ? 'dynamic' : /komfort/.test(t) ? 'comfort' : /effizien|spar/.test(t) ? 'efficiency' : /ausgewogen|balance/.test(t) ? 'balanced' : null); if (md && /modus|profil|drive|fahr|stell|aktivier|schalt/.test(t) || DRIVE_MODES.includes(t)) return R(`Fahrmodus ${md} ist aktiv.`, () => set('car.mode', md));
  if (/ambiente|innenlicht|beleuchtung|\blicht\b/.test(t)) { const c = Object.keys(COL).find(k => t.includes(k)); if (c) return R(`Das Ambientelicht leuchtet jetzt ${c.replace('ue', 'ü').replace('ss', 'ß')}.`, () => patch({ 'light.ambient': true, 'light.lineColor': COL[c], 'light.surfColor': COL[c], 'light.profile': 'Individuell' })); if (/ambiente|innen/.test(t)) return R(off ? 'Ambientelicht aus.' : 'Ambientelicht ein.', () => set('light.ambient', !off)); if (/abblend/.test(t)) return R('Abblendlicht eingeschaltet.', () => set('light.exterior', 'Abblendlicht')); }
  if (/reifen(druck)?/.test(t)) { const p = get('sim.tires'); return R(`Vorne ${String(p[0]).replace('.', ',')} bar, hinten ${String(p[2]).replace('.', ',')} bar. Alle Reifen sind in Ordnung.`, () => fire('open', ['vehicle', 'service'])); }
  if (/wie weit|reichweite/.test(t)) return get('car.drive') === 'verbrenner' ? `Ihre Reichweite beträgt ${get('sim.range')} Kilometer.` : `Elektrisch kommen Sie noch ${get('sim.erange')} Kilometer weit${get('car.drive') === 'phev' ? `, insgesamt ${get('sim.range')} Kilometer` : ''}.`;
  if (/akku|batterie|ladestand|ladezustand/.test(t)) return `Der Ladezustand beträgt ${Math.round(get('sim.batt'))} Prozent.`; if (/oel/.test(t)) return 'Der Ölstand ist in Ordnung.'; if (/service|inspektion|wartung/.test(t)) return R('Der nächste Ölwechsel ist in 12.400 Kilometern fällig.', () => fire('open', ['vehicle', 'service']));
  if (/fahrzeugfarbe|lackier/.test(t)) return `Ihr Fahrzeug ist lackiert in ${COLORS[get('car.color')][0]}.`; if (/spurhalte|spurverlassen|spurassist/.test(t)) return R(off ? 'Spurverlassenswarnung ausgeschaltet.' : 'Spurverlassenswarnung eingeschaltet.', () => set('as.lane', !off)); if (/tempo(limit)?warnung|geschwindigkeitswarnung/.test(t)) return R(off ? 'Tempowarnung ausgeschaltet.' : 'Tempowarnung eingeschaltet.', () => set('as.isa', !off));
  if (/head.?up/.test(t)) return R(off ? 'Head-up-Display aus.' : 'Head-up-Display ein.', () => set('hud.on', !off)); if (/einpark|parkassist|ausparken/.test(t)) return R('Ich öffne den Parkassistenten.', () => fire('open', ['parking']));
  // Wissen
  if (/wie (spaet|viel uhr)|uhrzeit/.test(t)) return `Es ist ${clock()} Uhr.`; if (/welcher tag|datum/.test(t)) return 'Heute ist ' + now().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + '.';
  if (/wetter|draussen|aussentemperatur|regen|schnee/.test(t)) return R(`In ${get('nav.place') || 'Ihrer Umgebung'} sind es ${String(get('sim.out')).replace('.', ',')} Grad, ${{ klar: 'klar', wolkig: 'bewölkt', regen: 'mit Regen', schnee: 'mit Schnee' }[get('sim.weather')]}.`, () => fire('open', ['weather']));
  if (/wo (bin|sind)/.test(t)) return `Sie sind in ${get('nav.place') || 'einem unbekannten Ort'}.`; if (/witz/.test(t)) return ['Warum hat der Audi vier Ringe? Einer reicht nicht für so viele Verehrer.', 'Mein Navi und ich haben eine Beziehung: Es sagt immer, wo es langgeht.', 'Was sagt das eine Elektroauto zum anderen? Du siehst heute aber geladen aus.'][Math.floor(Math.random() * 3)];
  if (/was kannst du|hilfe/.test(t)) return R('Ich steuere Klima, Navigation, Medien, Telefon und viele Fahrzeugfunktionen.', () => fire('asst', 'help')); if (/wer bist du|wie heisst du/.test(t)) return 'Ich bin der Assistent in diesem MMI-Nachbau. Frag mich gern nach dem Klima, der Route oder der Musik.';
  if (/startbildschirm|\bhome\b/.test(t)) return R('', () => fire('open', ['home'])); if (/display aus|bildschirm aus/.test(t)) return R('', () => set('disp.off', true));
  const ap = Object.keys(APPS).find(id => { const n = N(appName(id)); return n.length > 3 && t.includes(n); }) || { klima: 'climate', karte: 'nav', einstellung: 'settings', laden: 'charge', kontakte: 'phone', bordbuch: 'manual', handbuch: 'manual' }[Object.keys({ klima: 1, karte: 1, einstellung: 1, laden: 1, kontakte: 1, bordbuch: 1, handbuch: 1 }).find(k => t.includes(k))]; if (ap) return R(`Ich öffne ${appName(ap)}.`, () => fire('open', [ap]));
  return 'Das habe ich leider nicht verstanden. Sagen Sie zum Beispiel: Mir ist kalt.';
}
async function dest(q, stop) {
  const l = await search(q); if (!l.length) return `Zu „${q}“ habe ich leider kein Ziel gefunden.`; const d = l[0]; if (stop) fire('nav', { c: 'addStop', a: d }); else fire('open', ['nav', null, { dest: d }]) || setTimeout(() => fire('navto', d), 1400);
  return stop ? `${d.name} wurde als Zwischenziel hinzugefügt.` : `Ich habe ${d.name} gefunden und starte die Zielführung.`;
}
// ---- Spracherkennung des Browsers ----
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; export const canListen = !!SR; let rec = null, wake = null;
export function listen({ onpart, onend, onerr }) { if (!SR) return onerr?.('fehlt'); stopWake(); stopListen(); let fin = ''; rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true; rec.maxAlternatives = 1; rec.onresult = e => { let s = ''; for (const r of e.results) s += r[0].transcript; fin = s; onpart?.(s); }; rec.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') onerr?.(e.error); }; rec.onend = () => { rec = null; onend?.(fin); }; try { rec.start(); fire('assistant', 'listen'); } catch { onerr?.('start'); } }
export function stopListen() { try { rec?.abort(); } catch { /* schon aus */ } rec = null; }
function stopWake() { const w = wake; wake = null; try { w?.abort(); } catch { /* schon aus */ } }
export function startWake() { if (!SR || !get('ai.hey') || wake || rec) return; const w = wake = new SR(); w.lang = 'de-DE'; w.continuous = true; w.interimResults = true; w.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (/(hey|hei|hallo|ok)\s*(audi|audie|auto)/i.test(e.results[i][0].transcript)) { stopWake(); fire('open', ['assistant', null, { listen: true }]); return; } }; w.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { w._no = true; set('ai.hey', false); } }; w.onend = () => { if (wake === w) { wake = null; if (!w._no) setTimeout(startWake, 700); } }; try { w.start(); } catch { wake = null; } }
on('ai.hey', () => { if (!get('ai.hey')) stopWake(); }, false);
