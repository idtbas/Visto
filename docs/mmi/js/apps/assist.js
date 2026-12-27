// Fahrerassistenz: Kacheln mit gezeichneter Strassenszene, Schalter und Detailseite.
import { register } from '../registry.js';
import { get, set, patch, toggle } from '../store.js';
import { h, ico, tap, hold, bind, toggleEl, svg, settingsList, segmented, scroller, popup } from '../ui.js';
import { listCard } from '../shell.js';
import { carSprite } from '../car3d.js';

const G = '#38d63a', R = '#f2202f';
const arcs = (c, x = 105, up = true) => [0, 1, 2, 3].map(i => `<path d="M${x - 22 + i * 4} ${84 - i * 15}q${22 - i * 4} -8 ${44 - i * 8} 0" fill="none" stroke="${c}" stroke-width="${5 - i * .8}" opacity="${1 - i * .2}"/>`).join('');
const ART = {
  acc: `<path d="M83 100 98 22h14l15 78z" fill="${G}55"/>${arcs(G)}<path d="M96 12h18l4 9H92z" fill="${G}"/>`,
  lane: `<path d="M46 140 92 14M164 140 118 14" stroke="${G}" stroke-width="4"/><path d="M72 100 95 26h20l23 74z" fill="${G}44"/>`,
  warn: `<path d="M44 140 86 14" stroke="${R}" stroke-width="5"/><path d="M74 100C78 60 66 40 60 22l24-4c10 26 26 46 48 82z" fill="${R}cc"/>`,
  change: `<path d="M84 100C86 64 70 40 58 20l22-6c18 26 40 50 46 86z" fill="${G}cc"/>${arcs('#d9ffd0', 100)}`,
  guide: `<path d="M90 100 100 16h10l10 84z" fill="${G}"/><path d="M80 92h50M84 76h42M88 60h34M92 44h26" stroke="${G}" stroke-width="3"/>`,
  emerg: `<path d="M86 100 99 20h12l13 80z" fill="${R}aa"/><path d="M105 34l22 38H83z" fill="${R}" stroke="#fff" stroke-width="3"/><path d="M105 48v11M105 64v1" stroke="#fff" stroke-width="4"/>`,
  front: `<path d="M92 26h26l5 14H87z" fill="#e9ecf4"/><path d="M85 40h40v12H85z" fill="#c4c9d8"/>${arcs(R)}`,
  turn: `<path d="M105 100C105 60 90 46 40 46" fill="none" stroke="${R}" stroke-width="9"/><path d="M20 34h28v24H20z" fill="#e9ecf4"/>`,
  side: `<path d="M150 116c24-4 34-14 40-26v44h-40z" fill="${R}99"/><path d="M168 96h22l4 24h-30z" fill="#e9ecf4"/><path d="M138 96a16 16 0 0 1 6 24" stroke="${R}" stroke-width="4" fill="none"/>`,
  exit: `<path d="M60 96 34 84v26l26 8z" fill="#e9ecf4"/><path d="M24 60c-6 20-4 44 4 64" stroke="${R}" stroke-width="5" fill="none"/><circle cx="16" cy="96" r="10" fill="none" stroke="#fff" stroke-width="3"/><circle cx="16" cy="124" r="10" fill="none" stroke="#fff" stroke-width="3"/><path d="M16 96v28" stroke="#fff" stroke-width="3"/>`,
  cross: `<path d="M0 52h64M210 52h-64" stroke="${R}" stroke-width="8"/><path d="M50 38l18 14-18 14zM160 38l-18 14 18 14z" fill="${R}"/><path d="M4 40h30v22H4zM176 40h30v22h-30z" fill="#e9ecf4"/>`,
  sign: `<circle cx="150" cy="46" r="28" fill="#fff" stroke="#e0122b" stroke-width="8"/><text x="150" y="56" text-anchor="middle" font-size="27" font-weight="700" fill="#111">80</text><path d="M150 74v54" stroke="#aab0c2" stroke-width="5"/>`,
  isa: `<circle cx="105" cy="52" r="34" fill="#fff" stroke="#e0122b" stroke-width="9"/><text x="105" y="64" text-anchor="middle" font-size="33" font-weight="700" fill="#111">50</text>`,
  drowsy: `<path d="M66 46h60v28c0 14-8 22-22 22H88c-14 0-22-8-22-22zM126 52h10c14 0 14 24-2 24h-8" fill="none" stroke="#fff" stroke-width="6"/><path d="M82 36c-6-6 6-10 0-18M96 36c-6-6 6-10 0-18M110 36c-6-6 6-10 0-18" stroke="#fff" stroke-width="4" fill="none"/>`,
  eye: `<path d="M50 58c28-38 82-38 110 0-28 38-82 38-110 0z" fill="none" stroke="#fff" stroke-width="6"/><circle cx="105" cy="58" r="17" fill="#fff"/>`,
  eff: `<path d="M92 100 101 20h8l9 80z" fill="${G}77"/><path d="M60 70C60 34 84 20 126 18c2 40-14 62-50 58z" fill="${G}"/><path d="M60 76c10-24 26-36 48-44" stroke="#083" stroke-width="4" fill="none"/>`,
  coast: `<path d="M96 100 102 24h6l6 76z" fill="${G}66"/><path d="M105 22l-16 22h32z" fill="${G}"/><path d="M60 54h22M54 68h28M60 82h22" stroke="#fff" stroke-width="4"/>`,
  light: `<path d="M84 96 40 10h130l-44 86z" fill="#fff6c833"/><path d="M90 96 66 10h36v86zM120 96l24-86h-22v86z" fill="#fff6c866"/><path d="M96 24h18l4 10H92z" fill="#e9ecf4"/>`,
  dist: `<path d="M74 100h62M80 78h50M86 56h38" stroke="${G}" stroke-width="7"/><path d="M96 24h18l4 12H92z" fill="#e9ecf4"/>`,
  curve: `<path d="M105 100C104 60 130 34 176 28" fill="none" stroke="${G}" stroke-width="10" stroke-opacity=".8"/>`,
  danger: `<path d="M105 20l30 52H75z" fill="#fff" stroke="#e0122b" stroke-width="7" stroke-linejoin="round"/><path d="M105 40v15M105 62v2" stroke="#111" stroke-width="5"/>`,
  hands: `<circle cx="150" cy="40" r="24" fill="none" stroke="${G}" stroke-width="6"/><path d="M128 36h44M150 44v20" stroke="${G}" stroke-width="5"/><path d="M90 100 100 16h10l10 84z" fill="${G}"/>`,
};
// key, Name, Bild, Beschreibung, Detail-Einstellungen
const F = {
  'as.acc': ['Adaptiver Fahrassistent', 'acc', 'Hält Geschwindigkeit und Abstand und unterstützt bei der Spurmittenführung.', [['sld', 'Abstand', 'as.accDist', { min: 1, max: 5 }], ['seg', 'Fahrprogramm', 'as.accProg', { opts: ['comfort', 'balanced', 'dynamic'] }], ['tgl', 'Prädiktive Regelung', 'as.accPredictive', { sub: 'Bremst vor Kurven, Ortschaften und Kreisverkehren' }], ['tgl', 'Tempolimit übernehmen', 'as.accLimit'], ['tgl', 'Kurvenassistenz', 'as.accCurve']]],
  'as.lane': ['Spurverlassenswarnung', 'warn', 'Lenkt gegen, wenn das Fahrzeug ohne Blinken die Spur verlässt.', [['seg', 'Zeitpunkt', 'as.laneLate', { opts: [[false, 'Früh'], [true, 'Spät']] }]]],
  'as.laneChange': ['Spurwechselassistent', 'change', 'Wechselt nach Antippen des Blinkers die Spur, wenn frei ist.', []],
  'as.guide': ['Spurmittenführung', 'guide', 'Hält das Fahrzeug in der Mitte der Fahrspur.', []],
  'as.emergency': ['Notfallassistent', 'emerg', 'Bringt das Fahrzeug zum Stehen, wenn der Fahrer nicht mehr reagiert, und setzt einen Notruf ab.', []],
  'as.front': ['Active Front Assist', 'front', 'Warnt vor Kollisionen und bremst im Notfall. Bei jedem Start eingeschaltet.', [['seg', 'Vorwarnung', 'as.frontTime', { opts: ['Früh', 'Mittel', 'Spät'] }], ['tgl', 'Ausweichunterstützung', 'as.evade'], ['tgl', 'Abbiegebremsfunktion', 'as.turn']]],
  'as.side': ['Audi side assist', 'side', 'Warnt vor Fahrzeugen im toten Winkel.', [['sld', 'Helligkeit der Anzeige', 'as.sideBright', { fmt: v => v + ' %' }]]],
  'as.exit': ['Ausstiegswarnung', 'exit', 'Warnt beim Öffnen der Tür vor Fahrzeugen und Fahrrädern von hinten.', []],
  'as.cross': ['Kreuzungsassistent vorne', 'cross', 'Warnt vor kreuzendem Verkehr an unübersichtlichen Stellen.', []],
  'as.crossRear': ['Querverkehrassistent hinten', 'cross', 'Warnt beim Rückwärtsfahren vor Querverkehr.', []],
  'as.turn': ['Abbiegeassistent', 'turn', 'Überwacht beim Linksabbiegen den Gegenverkehr.', []],
  'as.signs': ['Verkehrszeichenerkennung', 'sign', 'Zeigt Tempolimits, Überholverbote und Gefahrstellen an.', []],
  'as.isa': ['Tempolimitwarnung', 'isa', 'Warnt akustisch bei Überschreitung des erkannten Limits. Nach jedem Start aktiv.', []],
  'as.speedWarnOn': ['Eigene Tempowarnung', 'isa', 'Warnt ab einer selbst gewählten Geschwindigkeit.', [['stp', 'Warnen ab', 'as.speedWarn', { min: 0, max: 250, step: 5, fmt: v => (v ? v + ' km/h' : 'Aus') }]]],
  'as.dist': ['Abstandsanzeige', 'dist', 'Weist auf zu geringen Abstand hin.', []],
  'as.drowsy': ['Müdigkeitswarnung', 'drowsy', 'Empfiehlt eine Pause, wenn das Lenkverhalten auf Müdigkeit hindeutet.', []],
  'as.distract': ['Ablenkungswarnung', 'eye', 'Erkennt über die Innenraumkamera, wenn der Blick zu lange abgewendet ist.', []],
  'as.wrong': ['Falschfahrwarnung', 'danger', 'Warnt bei Auffahrt in falscher Richtung.', []],
  'as.local': ['Lokale Gefahreninformationen', 'danger', 'Zeigt Unfälle, Pannen und Glätte aus Schwarmdaten.', []],
  'as.efficiency': ['Effizienzassistent', 'eff', 'Gibt Hinweise zum vorausschauenden, sparsamen Fahren.', [['tgl', 'Fuß-vom-Gas-Hinweis', 'as.effHint']]],
  'as.coast': ['Prädiktive Rekuperation', 'coast', 'Passt Segeln und Rekuperation an Strecke und Verkehr an.', []],
  'as.light': ['Fernlichtassistent', 'light', 'Schaltet Matrix-Fernlicht passend zum Verkehr.', []],
  'as.accCurve': ['Kurvenassistenz', 'curve', 'Reduziert das Tempo vor Kurven.', []],
  'as.park': ['Einparkhilfe plus', 'side', 'Warnt vor Hindernissen rund ums Fahrzeug.', []],
};
const TABS = { warnungen: ['as.front', 'as.side', 'as.exit', 'as.cross', 'as.crossRear', 'as.turn', 'as.drowsy', 'as.distract', 'as.wrong', 'as.local', 'as.speedWarnOn'], spur: ['as.laneChange', 'as.guide', 'as.lane', 'as.emergency'], tempo: ['as.acc', 'as.signs', 'as.isa', 'as.speedWarnOn', 'as.accCurve'], bremsen: ['as.front', 'as.turn', 'as.cross', 'as.crossRear', 'as.dist'], effizienz: ['as.efficiency', 'as.coast', 'as.accCurve', 'as.light'] };

export function scene(art) {
  const c = carSprite('rearHigh', 92, 76, { color: '#eef0f4', shadow: false }); c.style.cssText += 'position:absolute;left:59px;top:74px';
  return h('div.rd', svg(`<path d="M0 160 78 14h54l78 146z" fill="#1a1d27"/><path d="M36 160 88 14M174 160 122 14" stroke="#fff" stroke-width="3" stroke-dasharray="14 11" stroke-opacity=".9"/>${ART[art] || ''}`, '0 0 210 160'), c);
}
function cardFor(id, ctx) {
  const [name, art, txt, defs] = F[id];
  const el = h('div.asc', scene(art), h('div.b', h('b', name), h('div.f', toggleEl(id), h('span.mn', ico('menu')))));
  tap(el, () => ctx.push(name, () => h('div.fond', h('div', { style: 'width:520px' }, h('div.asd', scene(art)), h('p', { style: 'font-size:24px;line-height:1.42;margin-top:26px' }, txt)), h('div', { style: 'flex:1;position:relative' }, listCard(settingsList([['tgl', name, id], ...defs, ['act', get('as.favs').includes(id) ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen', () => { const f = get('as.favs'); set('as.favs', f.includes(id) ? f.filter(x => x !== id) : [...f, id]); ctx.toast({ i: 'star', t: 'Favoriten aktualisiert' }); ctx.back(); }, { icon: 'star' }]], ctx))))));
  return el;
}
const gridOf = (ids, ctx) => h('div.asg', scroller(h('div.asgi', ids.map(i => cardFor(i, ctx)))));
register('assist', {
  label: 'Fahrerassistenz', icon: 'assist',
  gear: ctx => ctx.settings('Einstellungen', () => [['seg', 'Voreinstellung', 'as.preset', { opts: ['Maximal', 'Individuell', 'Basis'], onchange: v => { if (v === 'Individuell') return; const keep = ['as.front', 'as.emergency', 'as.isa', 'as.distract', 'as.drowsy', 'as.lane']; patch(Object.fromEntries(Object.keys(F).map(k => [k, v === 'Maximal' || keep.includes(k)]))); } }], ['tgl', 'Schwarmdaten nutzen', 'as.swarm'], ['sld', 'Lautstärke Einparkhilfe vorne', 'snd.parkFront', { max: 9 }], ['nav', 'Einparkhilfe', () => ctx.open('parking')], ['act', 'Alle Einstellungen zurücksetzen', () => { patch(Object.fromEntries(Object.keys(F).map(k => [k, true]))); ctx.toast({ i: 'resetI', t: 'Zurückgesetzt' }); }]]),
  tabs: [{ id: 'fav', label: 'Favoriten', render: ctx => { const b = h('div', { style: 'height:100%' }); bind('as.favs', () => { const f = get('as.favs').filter(x => F[x]); b.replaceChildren(f.length ? gridOf(f, ctx) : h('div.empty', 'Fügen Sie Assistenten über das Menü ☰ zu den Favoriten hinzu.')); }); return b; } }, ...[['warnungen', 'Warnungen'], ['spur', 'Spurassistenz'], ['tempo', 'Geschwindigkeit'], ['bremsen', 'Bremsen'], ['effizienz', 'Effizienz']].map(([id, label]) => ({ id, label, render: ctx => gridOf(TABS[id], ctx) }))],
});
