// Momente: kleine, fertig inszenierte Szenenbausteine mit Text, Mimik, Gesten, Effekten und Toenen. Und das Einlesen eines ganzen Drehbuchs.
import { GEFUEHL } from './gesten.js';
import { neuId, redeDauer, dauerVon, aufBild } from './modell.js';

class Bau {
  constructor(t) { this.t = t; this.C = []; }
  dazu(c, dt = 0) { c.id = neuId(); c.t = aufBild(Math.max(0, this.t + dt)); c.d = aufBild(c.d ?? 1); this.C.push(c); return this; }
  sag(w, s, x = 'neutral', o = {}) { const d = redeDauer(s, x), { pause = .3, ...r } = o; this.dazu({ k: 'text', w, s, x, d, ...r }); this.t += d + pause; return this; }
  tu(w, n, o = {}, dt = 0) { return this.dazu({ k: 'spiel', art: 'move', w, n, d: dauerVon({ art: 'move', n }), ...o }, dt); }
  steh(w, n, d, dt = 0) { return this.dazu({ k: 'spiel', art: 'pose', w, n, d }, dt); }
  gef(w, x, d, dt = 0, o = {}) { return this.dazu({ k: 'mimik', w, x, d, ...o }, dt); }
  fx(n, o = {}, dt = 0) { return this.dazu({ k: 'fx', n, ...o }, dt); }
  ton(n, dt = 0) { return this.dazu({ k: 'ton', n, d: 1.5 }, dt); }
  warte(s) { this.t += s; return this; }
}
/** n: Figuren, g: Gesichter auf der Karte, m: Musik */
export const MOMENTE = {
  gestaendnis: { l: 'Geständnis', s: 'Jemand sagt endlich, was los ist', n: 2, g: ['verlegen', 'staunen'], m: 'romanze', bau: (B, a, b) => B.gef(a, 'verlegen', 1.2).warte(.7).sag(a, 'Ich … muss dir etwas sagen.', 'verlegen').sag(b, 'Was denn?', 'staunen', { pause: .5 }).tu(a, 'schwur').sag(a, 'Ich mag dich. Schon seit dem ersten Tag.', 'verlegen', { pause: .1 }).fx('traum', { d: 3.4 }).fx('bluete', { d: 5 }).ton('funkeln').gef(b, 'schock', 1.0, 0, { zeichen: 'aus' }).warte(1.1).gef(b, 'verlegen', 1.2).warte(.9).sag(b, 'Ich dich auch.', 'verliebt') },
  streit: { l: 'Streit', s: 'Es knallt, und keiner gibt nach', n: 2, g: ['wut', 'genervt'], m: 'spannung', bau: (B, a, b) => B.tu(a, 'zeigen').sag(a, 'Das war deine Schuld!', 'wut', { stil: 'ruf' }).sag(b, 'Meine? Du hast doch angefangen!', 'genervt').tu(a, 'abwinken', {}, .1).sag(a, 'Ach, vergiss es einfach!', 'wut', { pause: .2 }).gef(b, 'traurig', 2.4, .3).tu(b, 'seufzen', {}, .5).warte(2.2) },
  duell: { l: 'Duell', s: 'Zwei Kampfhaltungen, ein Schlag', n: 2, g: ['entschlossen', 'ernst'], m: 'kampf', bau: (B, a, b) => B.steh(a, 'wache', 2.6).steh(b, 'wache', 3.4).sag(a, 'Zeig mir, was du kannst!', 'entschlossen', { pause: .35 }).sag(b, 'Mit Vergnügen.', 'frech', { pause: .3 }).tu(a, 'hieb').tu(b, 'block', {}, .28).fx('tempo', { d: .5 }, .1).fx('schlagbild', { d: .21 }, .46).fx('wackeln', { d: .7 }, .46).warte(1.35).tu(b, 'tritt').tu(a, 'treffer', {}, .4).fx('linien', { d: .6 }, .2).fx('schlagbild', { d: .21 }, .46).warte(1.6).sag(a, 'Nicht schlecht.', 'frech') },
  versoehnung: { l: 'Versöhnung', s: 'Eine Entschuldigung und eine Hand', n: 2, g: ['traurig', 'laecheln'], m: 'weite', bau: (B, a, b) => B.gef(a, 'traurig', 1).warte(.6).sag(a, 'Es tut mir leid. Wirklich.', 'traurig', { pause: .1 }).tu(a, 'verbeugen').warte(1.9).tu(b, 'hand', { d: 3 }).sag(b, 'Schon gut. Freunde?', 'laecheln', { pause: .4 }).sag(a, 'Freunde.', 'froh').fx('staub', { d: 3 }, -1) },
  abschied: { l: 'Abschied', s: 'Eine Figur geht, eine bleibt zurück', n: 2, g: ['laecheln', 'traurig'], m: 'trauer', bau: (B, a, b, N, weg) => B.gef(a, 'laecheln', 1).warte(.5).sag(a, 'Ich muss los. Der Zug wartet nicht.', 'laecheln').sag(b, 'Kommst du wieder?', 'traurig', { pause: .5 }).tu(a, 'nicken').sag(a, 'Versprochen.', 'laecheln', { pause: .4 }).dazu({ k: 'spiel', art: 'weg', w: a, gang: 'gehen', pts: [weg], d: 4.6, halt: false }).gef(b, 'traurig', 5, .2).warte(1.6).tu(b, 'winken', { d: 2.4 }).warte(3) },
  witz: { l: 'Peinliche Stille', s: 'Ein Witz, den keiner lustig findet', n: 2, g: ['frech', 'genervt'], m: 'komisch', bau: (B, a, b) => B.sag(a, 'Kennst du den Witz vom Ninja?', 'frech').sag(b, 'Nein.', 'neutral', { pause: .3 }).tu(a, 'lachen', { d: 1.8 }, 1.4).sag(a, 'Eben. Den sieht keiner kommen!', 'lachen', { pause: .5 }).gef(b, 'genervt', 3).warte(.5).ton('kraehe').gef(a, 'verlegen', 2, .4, { zeichen: 'schweiss' }).warte(1.8).sag(b, 'Ich gehe jetzt.', 'genervt') },
  auftritt: { l: 'Großer Auftritt', s: 'Eine Figur stellt sich vor', n: 1, g: ['frech'], m: 'opening', bau: (B, a, b, N) => B.fx('blitzlicht', { d: .4 }).steh(a, 'held', 4.6).fx('glanz', { d: 2.4, w: a }, .1).ton('auftritt').dazu({ k: 'titel', n: 'karte', s: N(a), u: 'Tritt auf', d: 2.8, c: N(a, 1) }, .35).gef(a, 'frech', 1.8).warte(1.7).sag(a, 'Na, habt ihr mich vermisst?', 'frech') },
  verwandlung: { l: 'Verwandlung', s: 'Der Körper wird ein anderer', n: 1, g: ['schock'], m: 'geheimnis', bau: (B, a) => B.gef(a, 'angst', 1.4).warte(.4).ton('puls').sag(a, 'Mir ist auf einmal so heiß …', 'angst', { pause: .1 }).ton('funkeln').fx('wandel', { d: 5.2, w: a, zu: 'gegen', c: '#ffe6b8' }).tu(a, 'betrachten', { d: 3.6 }, .3).warte(1.1).sag(a, 'Meine Hände! Was passiert hier?', 'staunen', { pause: 1.5 }).ton('laden', -.8).ton('auftritt').warte(.5).gef(a, 'schock', 1.6).tu(a, 'hals', {}, .1).warte(.5).sag(a, 'Das … ist meine Stimme?!', 'schock', { stil: 'ruf', pause: .4 }).tu(a, 'straehne').sag(a, 'Das glaubt mir kein Mensch.', 'verlegen', { pause: .4 }) },
  schreck: { l: 'Schreck', s: 'Da war doch was. Oder?', n: 1, g: ['angst'], m: 'geheimnis', bau: (B, a) => B.tu(a, 'umsehen').gef(a, 'angst', 2.4).warte(1.2).sag(a, 'Hallo? Ist da jemand?', 'angst', { stil: 'fluestern', pause: .7 }).ton('puls', -.6).ton('schock').fx('schock', { d: .9 }).tu(a, 'schreck').sag(a, 'AAAH!', 'schock', { stil: 'ruf', pause: .5 }).ton('katze').warte(.5).sag(a, 'Nur eine Katze …', 'muede') },
  kraft: { l: 'Kräfte erwachen', s: 'Aufladen, Aura, Druckwelle', n: 1, g: ['ruf'], m: 'kampf', bau: (B, a) => B.gef(a, 'schmerz', 1).warte(.4).sag(a, 'Ich gebe … nicht auf!', 'entschlossen', { pause: .2 }).tu(a, 'ladung').fx('aura', { d: 3.6, w: a }).fx('blitz', { d: 2.4, w: a }, .5).fx('welle', { d: .9, w: a }, 1.7).fx('wackeln', { d: .8 }, 1.7).warte(1.2).sag(a, 'JETZT!', 'ruf', { stil: 'ruf', pause: .8 }) },
  gedanken: { l: 'Allein im Kopf', s: 'Ein ruhiger Blick in den Himmel', n: 1, g: ['traurig'], m: 'nacht', bau: (B, a) => B.gef(a, 'ernst', 1.4).warte(.6).tu(a, 'seufzen').warte(1.2).steh(a, 'himmel', 6.5).sag(a, 'Ob sie wohl denselben Himmel sieht?', 'neutral', { stil: 'gedanke', pause: .7 }).fx('federn', { d: 4 }, -2).gef(a, 'laecheln', 3).sag(a, 'Morgen frage ich sie.', 'laecheln', { stil: 'gedanke' }) },
};
/** Bausteine eines Moments ab der Zeit t. N(id): Name, N(id, 1): Farbe */
export function moment(k, t, a, b, N, weg) { const B = new Bau(t); MOMENTE[k].bau(B, a, b, N, weg); return { clips: B.C, d: B.t, m: MOMENTE[k].m }; }

const WORT = [['wut', /w[uü]t|zornig|b[oö]se|sauer/], ['weinen', /wein|schluchz/], ['lachen', /lach|kicher/], ['froh', /froh|fr[oö]hlich|gl[uü]cklich|begeistert/], ['laecheln', /l[aä]chel|freundlich/], ['traurig', /traurig|leise|bedr[uü]ckt/], ['angst', /[aä]ngst|panisch/], ['schock', /schock|entsetzt|erschr/], ['staunen', /staun|[uü]berrascht|verwundert/], ['verlegen', /verlegen|sch[uü]chtern/], ['verliebt', /verliebt|schw[aä]rm/], ['genervt', /genervt|augenroll/], ['frech', /frech|grins/], ['entschlossen', /entschlossen/], ['muede', /m[uü]de|g[aä]hn/], ['ernst', /ernst|streng/]];
const STIL = [['fluestern', /fl[uü]ster/], ['ruf', /ruf|schrei|br[uü]ll|laut/], ['gedanke', /denk|gedanke|innerlich/], ['off', /\boff\b|voice/]];
/** Ein Drehbuch lesen: „Akari (flüstert): Hallo!“ je Zeile. Ergibt [{ name, s, x, stil }] */
export function lies(text) {
  const L = []; let last = null; for (let z of String(text).split(/\r?\n/)) {
    z = z.trim(); if (!z || /^[([].*[)\]]$/.test(z) || /^(INT|EXT|INNEN|AUSSEN|SZENE|SCENE)\b/.test(z)) continue; const m = z.match(/^(?:[-–•*]\s*)?(\p{L}[\p{L}\d .'’-]{0,23}?)\s*(?:\(([^)]*)\))?\s*:\s*(.+)$/u); let n = m ? m[1].trim() : last, s = m ? m[3] : z, r = (m && m[2]) || ''; const k = s.match(/^\(([^)]*)\)\s*(.+)$/); if (k) { r += ' ' + k[1]; s = k[2]; } s = s.replace(/^[„“"»«]+|[“”"«»]+$/g, '').trim(); if (!s) continue; last = n; r = r.toLowerCase();
    const x = WORT.find(([, q]) => q.test(r))?.[0] || (/\?!|!\?/.test(s) ? 'staunen' : 'neutral'), stil = STIL.find(([, q]) => q.test(r))?.[0] || (s.length > 2 && s === s.toUpperCase() && /\p{Lu}{2}/u.test(s) ? 'ruf' : ''); for (const teil of stuecke(s)) L.push({ name: n, s: teil, x: GEFUEHL[x] ? x : 'neutral', stil });
  } return L;
}
/** lange Reden in sprechbare Stuecke teilen */
function stuecke(s) { if (s.length <= 110) return [s]; const L = []; let c = ''; for (const w of s.split(/(?<=[.!?…])\s+/)) { if (c && (c + ' ' + w).length > 110) { L.push(c); c = w; } else c = c ? c + ' ' + w : w; } if (c) L.push(c); return L.flatMap((q) => (q.length <= 240 ? [q] : q.match(/.{1,220}(\s|$)/g).map((z) => z.trim()))); }

/** Stimmungen: Licht, Wetter, Luft und Bildstil in einem */
export const STIMMUNGEN = {
  fruehling: { l: 'Frühlingstag', zeit: 'tag', wetter: 'klar', luft: 'bluete', look: 'sommer', wind: 40 }, sommer: { l: 'Sommerabend', zeit: 'gold', wetter: 'klar', luft: 'staub', look: 'sommer', wind: 20 }, herbst: { l: 'Herbstwind', zeit: 'gold', wetter: 'klar', luft: 'blatt', look: 'kino', wind: 70 },
  winter: { l: 'Stiller Schnee', zeit: 'blau', wetter: 'schnee', luft: 'aus', look: 'kino', wind: 12 }, regen: { l: 'Regentag', zeit: 'grau', wetter: 'regen', luft: 'aus', look: 'melancholie', wind: 25 }, sturm: { l: 'Vor dem Kampf', zeit: 'abend', wetter: 'klar', luft: 'funken', look: 'drama', wind: 85 },
  nacht: { l: 'Sommernacht', zeit: 'nacht', wetter: 'klar', luft: 'gluehen', look: 'traum', wind: 15 }, traum: { l: 'Im Traum', zeit: 'morgen', wetter: 'klar', luft: 'federn', look: 'traum', wind: 20 }, damals: { l: 'Damals', zeit: 'gold', wetter: 'klar', luft: 'staub', look: 'erinnerung', wind: 20 },
};
export const stimmungVon = (sz) => Object.keys(STIMMUNGEN).find((k) => { const q = STIMMUNGEN[k]; return q.zeit === sz.zeit && q.wetter === (sz.wetter || 'klar') && q.luft === (sz.luft || 'aus') && q.look === (sz.look || 'klar'); }) || null;
