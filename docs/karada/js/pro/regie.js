// Regie fuer Verwandlungen (nur Windows-Programm). Aus „wer, in was, auf welche Art“ wird eine durchinszenierte Szene: Vorahnung, Haende, Gesicht, ganzer Koerper, Stille, Entdecken.
// Schnitte liegen dort, wo die Welle den jeweiligen Koerperteil gerade erreicht (fluss.js, WELLEN in morph.js). Studio, Momente, Drehbuch, Visual Novel und Claude benutzen dieselbe Regie.
import { MOVES } from '../motion.js';
import { neuId, aufBild, redeDauer, laenge } from '../eiga/modell.js';
import { SCHUB, ARTEN, artVon } from './fluss.js';

const rd = (x) => Math.round(x * 1000) / 1000;
export const TEMPI = { kurz: 'Kurz', voll: 'Ausführlich' };
/** Was die Figur sagt, wenn niemand etwas anderes vorgibt. r: mf Mann zu Frau, fm Frau zu Mann, xx sonst */
export const WORTE = {
  genetisch: {
    mf: { vor: ['Mein Herz … warum rast es so?', 'angst'], mitte: ['Meine Hände … sie werden kleiner!', 'schock'], stimme: ['Das … ist meine Stimme?!', 'schock'], nach: ['Ich bin es. Und doch jemand ganz anderes.', 'staunen'] },
    fm: { vor: ['Mein Herz … warum rast es so?', 'angst'], mitte: ['Meine Hände … sie werden größer!', 'schock'], stimme: ['Hallo? … So tief?!', 'schock'], nach: ['Von hier oben sieht alles anders aus.', 'staunen'] },
    xx: { vor: ['Irgendetwas in mir … verändert sich.', 'angst'], mitte: ['Das sind nicht meine Hände!', 'schock'], stimme: ['Und das ist nicht meine Stimme!', 'schock'], nach: ['Wer bin ich jetzt?', 'staunen'] },
  },
  magisch: {
    mf: { vor: ['Dieses Licht … es ist ganz warm.', 'staunen'], stimme: ['Ist das … meine Stimme?', 'staunen'], nach: ['Es hat wirklich funktioniert.', 'laecheln'] },
    fm: { vor: ['Dieses Licht … es ist ganz warm.', 'staunen'], stimme: ['Ist das … meine Stimme?', 'staunen'], nach: ['Es hat wirklich funktioniert.', 'laecheln'] },
    xx: { vor: ['Dieses Licht … es ist ganz warm.', 'staunen'], stimme: ['Unglaublich …', 'staunen'], nach: ['Es hat wirklich funktioniert.', 'laecheln'] },
  },
  spiegel: {
    mf: { vor: ['Moment. Wer ist das da im Spiegel?', 'staunen'], stimme: ['Sie bewegt sich … genau wie ich.', 'schock'], nach: ['Nein. Sie IST ich.', 'verlegen'] },
    fm: { vor: ['Moment. Wer ist das da im Spiegel?', 'staunen'], stimme: ['Er bewegt sich … genau wie ich.', 'schock'], nach: ['Nein. Er IST ich.', 'verlegen'] },
    xx: { vor: ['Moment. Wer ist das da im Spiegel?', 'staunen'], stimme: ['Das Spiegelbild macht alles nach …', 'schock'], nach: ['Nein. Das bin wirklich ich.', 'verlegen'] },
  },
  schlaf: {
    mf: { vor: ['Morgen wird ein ganz normaler Tag.', 'muede'], stimme: ['Hm? Meine Haare …', 'muede'], nach: ['Das kann nicht … bin das ICH?!', 'schock'] },
    fm: { vor: ['Morgen wird ein ganz normaler Tag.', 'muede'], stimme: ['Hm? Warum ist das Bett so kurz?', 'muede'], nach: ['Das kann nicht … bin das ICH?!', 'schock'] },
    xx: { vor: ['Morgen wird ein ganz normaler Tag.', 'muede'], stimme: ['Hm? Irgendetwas ist anders …', 'muede'], nach: ['Das kann nicht … bin das ICH?!', 'schock'] },
  },
};
/** Koerper- und Seelentausch: a und b sind die beiden Koerper im Bild. Zeile 3 haengt davon ab, wie sich der eigene Koerper veraendert hat */
/** Rueckverwandlung: Wer wieder er selbst wird, freut sich, statt sich zu wundern */
export const HEIMWORTE = {
  genetisch: { vor: ['Es fängt wieder an …', 'staunen'], mitte: ['Das sind … das sind wieder meine Hände!', 'staunen'], stimme: ['Meine Stimme! Sie ist wieder da!', 'froh'], nach: ['Endlich wieder ich.', 'laecheln'] },
  magisch: { vor: ['Da ist es wieder, dieses Licht.', 'staunen'], stimme: ['Meine Stimme! Sie ist wieder da!', 'froh'], nach: ['Da bin ich wieder.', 'laecheln'] },
  spiegel: { vor: ['Moment. Da im Spiegel, das bin ja ich!', 'staunen'], stimme: ['Bleib genau so. Bitte.', 'ernst'], nach: ['Schön, dich wiederzusehen.', 'laecheln'] },
  schlaf: { vor: ['Vielleicht ist morgen alles wieder wie früher.', 'muede'], stimme: ['Hm? Meine Haare …', 'muede'], nach: ['Ich bin wieder ICH!', 'froh'] },
};
export const TAUSCHWORTE = {
  heim: { a1: ['Es geht wieder los. Bereit?', 'ernst'], b1: ['So was von bereit!', 'froh'], a2: ['Ich … ich bin wieder ICH!', 'froh'], b2: ['Meine Hände! Mein Gesicht! Alles meins!', 'froh'], a3: ['Alles genau da, wo es hingehört.', 'laecheln', 'betrachten'], b3: ['Wie habe ich dieses Gesicht vermisst.', 'laecheln', 'gesicht'], a4: ['Das machen wir nie wieder. Abgemacht?', 'laecheln'], b4: ['Abgemacht. … Obwohl, lustig war es schon.', 'zwinkern'] },
  tausch: { a1: ['Spürst du das auch?', 'staunen'], b1: ['Mein ganzer Körper … er kribbelt.', 'angst'], a2: ['Moment … du siehst aus wie ICH!', 'schock'], b2: ['Und du … du bist ich!', 'schock'], a4: ['Und wie machen wir das rückgängig?', 'ernst'], b4: ['Ich hatte gehofft, das weißt du.', 'verlegen'],
    drei: { mf: ['Meine Ärmel … warum sind die plötzlich so lang?', 'staunen', 'aermel'], fm: ['Ist die Luft hier oben immer so dünn?', 'staunen', 'groesse'], xx: ['Das sind deine Hände. An MEINEN Armen!', 'schock', 'betrachten'], mf2: ['Und wie lebst du mit so vielen Haaren?', 'verlegen', 'straehne'], fm2: ['Hallo? HALLO? … Ist DAS meine Stimme?', 'staunen', 'hals'] } },
  seelen: { a1: ['Spürst du das auch?', 'staunen'], b1: ['Als ob mich jemand … herauszieht.', 'angst'], a2: ['Wieso … sehe ich mich da drüben?!', 'schock'], b2: ['Weil du in meinem Körper steckst. Und ich in deinem!', 'schock'], a4: ['Und wie machen wir das rückgängig?', 'ernst'], b4: ['Ich hatte gehofft, das weißt du.', 'verlegen'],
    drei: { mf: ['Wie hältst du das mit diesen Haaren aus?', 'verlegen', 'straehne'], fm: ['Ist die Luft hier oben immer so dünn?', 'staunen', 'groesse'], fm2: ['Hallo? HALLO? … Ist DAS meine Stimme?', 'staunen', 'hals'], xx: ['Deine Hände fühlen sich ganz anders an.', 'staunen', 'betrachten'] } },
};
/** Plaetze, die die Regie in einer Kulisse braucht: vor dem Spiegel, im Bett, auf der Bettkante [x, z, Blickrichtung] */
export const ORT = { klasse: { mitte: [0, -1.2] }, stadt: { mitte: [0, -1.4] }, bahnsteig: { mitte: [0, .6] }, zimmer: { mitte: [.2, .45], glas: [-1.3, 1.55, 270], liegt: [-1.5, -1.0, 0], kante: [-1.02, -.45, 90], hoch: .55 } };
/** Richtung der Verwandlung aus den Koerpern davor und danach */
export const richtung = (a, b) => (a?.base === b?.base ? 'xx' : b?.base === 'f' ? 'mf' : 'fm');
/** Vorgabe der Worte: false = stumm, {vor:'…'|['…','gefuehl'], …} ersetzt einzelne Saetze, '' laesst einen weg */
function worte(art, r, W, heim) {
  if (W === false) return {}; const D = (heim && HEIMWORTE[art]) || WORTE[art]?.[r] || WORTE.genetisch.xx, o = {}; for (const k of ['vor', 'mitte', 'stimme', 'nach']) { const v = W && k in W ? W[k] : D[k]; if (!v || !v.length) continue; o[k] = Array.isArray(v) ? [String(v[0]), v[1] || D[k]?.[1] || 'neutral'] : [String(v), D[k]?.[1] || 'neutral']; } return o;
}
/** Schreibtisch der Regie: Zeiten sind relativ zum Beginn der Sequenz */
class Tisch {
  constructor() { this.t = 0; this.clips = []; this.cuts = []; }
  leg(t, c) { c.id = neuId(); c.t = rd(Math.max(0, t)); c.d = rd(Math.max(.05, c.d ?? 1)); this.clips.push(c); return c; }
  cut(d, e, w, f = 'atem', o = {}) { d = aufBild(d); this.cuts.push({ id: neuId(), d, roh: { e, w, f, ...o } }); this.t = rd(this.t + d); return this.t; }
  tu(t, w, n, d) { return this.leg(t, { k: 'spiel', art: 'move', w, n, d: d ?? MOVES[n]?.T ?? 3, weit: 0 }); }
  gef(t, w, x, d, o = {}) { return this.leg(t, { k: 'mimik', w, x, d, ...o }); }
  ton(t, n, v = 1) { return this.leg(t, { k: 'ton', n, d: 1.5, ...(v !== 1 ? { v } : {}) }); }
  sag(t, w, s, o = {}) { if (!s) return t; const d = redeDauer(s[0], s[1]); this.leg(t, { k: 'text', w, s: s[0], x: s[1], d, ...o }); return t + d; }
}
/** letzte Geste: eine neue Straehne, oder die neue Groesse */
const r2 = (r) => (r === 'fm' ? 'groesse' : 'straehne');
const rede = (s) => (s ? redeDauer(s[0], s[1]) : 0);
/** Herzschlag an den Schueben der Verwandlung und schneller werdend davor */
function herz(T, von, tW, D) { for (let t = tW - .95, a = .95; t > von; t -= a, a *= 1.12) T.ton(t, 'herz', .55); SCHUB.forEach((u, i) => T.ton(tW + u * D, 'herz', [.8, .95, 1, 1.1, 1, .8][i])); }

const ABLAUF = {
  // ---------- Genetisch: von innen, im Takt des Herzens
  genetisch(T, o, S) {
    const { w, zu, kurz, neu } = o, D = kurz ? 6.4 : 10, V = Math.max(kurz ? 1.7 : 2.8, S.vor ? rede(S.vor) + .9 : 0), tW = V;
    T.gef(0, w, 'angst', V, { zeichen: 'aus' }); T.tu(.12, w, 'herzklopfen'); T.sag(.55, w, S.vor); T.cut(V, 'halbnah', w, 'ran', { t: 1.1 });
    T.leg(tW, { k: 'fx', n: 'wandel', w, zu, d: D, wie: 'genetisch', c: '#ff9db4' }); herz(T, .25, tW, D); T.ton(tW + D * .30, 'rueck', .5);
    /* Haende */ T.tu(tW - .4, w, 'betrachten', kurz ? 2.6 : undefined); T.gef(tW, w, 'schock', D * .31, { zeichen: 'aus' }); T.sag(tW + D * (kurz ? .02 : .07), w, S.mitte, { zeichen: 'aus' }); T.cut(D * (kurz ? .37 : .31), 'haende', w, 'atem', { t: 1.2 });
    /* Gesicht und Haaransatz */ T.tu(tW + D * (kurz ? .34 : .285), w, 'gesicht'); T.gef(tW + D * (kurz ? .36 : .31), w, 'schmerz', D * (kurz ? .08 : .12)); T.gef(tW + D * .43, w, 'staunen', D * .10); T.cut(D * .16, 'gross', w, 'ran', { t: Math.min(1.35, D * .14) });
    /* der ganze Koerper: Schultern, Huefte, Groesse, Haar */ const b = kurz ? .47 : neu ? .33 : .56; T.tu(tW + D * .485, w, 'balance'); T.gef(tW + D * .53, w, 'schmerz', D * .10); T.gef(tW + D * .63, w, 'schock', D * .3, { zeichen: 'aus' }); T.ton(tW + D * .5, 'laden', .7); T.cut(D * b, 'halbtotal', w, 'atem', { t: .1, eng: .90 });
    /* neue Kleidung: die Lichtkante wandert hinauf */ if (neu) { T.ton(tW + D * .82, 'funkeln'); if (!kurz) T.cut(D * .23, 'halbtotal', w, 'bogenl', { t: .1, eng: .90 }); } T.ton(tW + D * .95, 'auftritt', .8);
    danach(T, o, S, tW + D);
  },
  // ---------- Magisch: Lichtbaender steigen auf, alles gleitet
  magisch(T, o, S) {
    const { w, zu, kurz } = o, D = kurz ? 5.6 : 8.8, V = Math.max(kurz ? 1.1 : 1.8, S.vor ? rede(S.vor) * .8 : 0), tW = V;
    T.gef(0, w, 'staunen', V + D * .16, { zeichen: 'aus' }); T.ton(.1, 'funkeln'); T.sag(.35, w, S.vor); T.leg(tW, { k: 'fx', n: 'wandel', w, zu, d: D, wie: 'magisch', c: '#ffe0a0' }); T.cut(V + D * .14, 'halbtotal', w, 'ran', { t: .3, eng: .92 });
    /* Haende im Licht */ T.tu(tW - .2, w, 'betrachten', kurz ? 2.4 : undefined); T.sag(tW + D * .18, w, S.mitte); T.cut(D * .24, 'haende', w, 'atem', { t: .5 });
    /* Gesicht, Augen geschlossen, das Haar waechst */ T.gef(tW + D * .30, w, 'augenzu', D * .26); T.gef(tW + D * .56, w, 'laecheln', D * .16); T.ton(tW + D * .38, 'rueck', .5); T.cut(D * .26, 'nah', w, kurz ? 'ran' : 'bogenl', { t: .3 });
    /* der ganze Koerper dreht das Haar in den Nacken */ T.tu(tW + D * .70, w, 'haarwurf'); T.gef(tW + D * .72, w, 'laecheln', D * .3); T.ton(tW + D * .74, 'funkeln'); T.leg(tW + D * .97, { k: 'fx', n: 'glanz', w, d: 1.6 }); T.ton(tW + D * .95, 'auftritt'); T.cut(D * .40, 'halbtotal', w, kurz ? 'atem' : 'bogenr', { t: .3, eng: .90 });
    danach(T, o, S, tW + D + .02);
  },
};
ABLAUF.spiegel = (T, o, S) => {
  if (!o.ort.glas) return ABLAUF.magisch(T, o, S); { const [x, z, th] = o.ort.glas; T.rollen = { [o.w]: { x, z, th, pose: 'stand', sitz: 0 } }; }
  // ---------- Spiegel: Das Glas kraeuselt sich, das Spiegelbild ist schon jemand anderes, dann zieht der Koerper nach
  const { w, zu, kurz } = o, D = kurz ? 6.2 : 9.6, V = kurz ? 1.0 : 2.4, tW = V;
  /* Alltag vor dem Spiegel, dann stimmt etwas nicht */ if (!kurz) T.tu(.15, w, 'haar'); T.ton(tW, 'funkeln', .7); T.ton(tW + .2, 'rueck', .5); T.leg(tW, { k: 'fx', n: 'wandel', w, zu, d: D, wie: 'spiegel', c: '#bfe4ff' }); T.gef(tW + D * .10, w, 'staunen', D * .2, { zeichen: 'aus' }); T.sag(tW + D * .13, w, S.vor, { zeichen: 'aus' }); T.cut(V + D * .30, 'spiegel', w, 'atem', { t: .2 });
  /* Erschrecken: der eigene Koerper ist noch der alte, dann greift es ueber */ T.tu(tW + D * .30, w, 'zurueckweichen', kurz ? 1.2 : 1.9); T.gef(tW + D * .30, w, 'schock', D * .14, { zeichen: 'aus' }); T.ton(tW + D * .30, 'schock', .5); T.tu(tW + D * (kurz ? .47 : .49), w, 'gesicht', kurz ? 1.9 : 2.7); T.gef(tW + D * .47, w, 'staunen', D * .2, { zeichen: 'aus' }); T.cut(D * .37, 'profil', w, 'atem', { t: D * .27 });
  /* Koerper und Spiegelbild werden eins */ T.tu(tW + D * .755, w, 'ansehen', kurz ? 2.2 : 3.2); T.gef(tW + D * .70, w, 'staunen', D * .4, { zeichen: 'aus' }); T.ton(tW + D * .94, 'auftritt', .8); T.cut(D * .33 + (kurz ? 0 : .9), 'spiegelganz', w, 'atem', { t: .1 });
  if (kurz) { const l = S.nach || S.stimme, d = Math.max(2.4, rede(l) + 1.1); T.tu(T.t, w, 'straehne'); T.sag(T.t + .5, w, l, { zeichen: 'aus' }); T.cut(d, 'spiegel', w, 'atem', { t: 1 }); return; }
  let t = T.t; if (S.stimme) { const d = Math.max(2.9, rede(S.stimme) + 1.3); T.tu(t - .2, w, 'hals'); T.gef(t, w, 'staunen', .8, { zeichen: 'aus' }); T.sag(t + .7, w, S.stimme, { zeichen: 'aus' }); T.cut(d, 'spiegel', w, 'atem', { t: 1 }); t = T.t; }
  /* dreht sich um: nun ist das Glas hinter ihr */ const d = Math.max(4.6, rede(S.nach) + 3.1); T.leg(t + .05, { k: 'spiel', art: 'dreh', w, zu: Math.round((o.ort.glas[2] + 128) % 360), d: 1 }); T.tu(t + 1.0, w, r2(o.r)); T.sag(t + 1.7, w, S.nach, { zeichen: 'aus' }); T.gef(t, w, 'staunen', 1.6, { zeichen: 'aus' }); T.gef(t + 1.8 + rede(S.nach), w, 'laecheln', Math.max(.4, d - 1.8 - rede(S.nach)), { zeichen: 'aus' }); T.cut(d, 'halbnah', w, 'ran', { t: 1.9 });
};
// ---------- Ueber Nacht: einschlafen, ein leiser Schimmer, am Morgen der Schreck. Zwei Szenen
ABLAUF.schlaf = (T, o, S) => {
  const { w, zu, kurz, ort } = o, bett = ort.liegt && ort, D = kurz ? 5.2 : 9, V = Math.max(kurz ? 1.2 : 2.6, S.vor ? rede(S.vor) + 1 : 0), tW = V; T.rollen = { [w]: bett ? { x: bett.liegt[0], z: bett.liegt[1], th: bett.liegt[2], pose: 'liegenruhig', sitz: bett.hoch } : { pose: 'liegenruhig', sitz: 0 } };
  T.gef(0, w, 'muede', V * .75, { zeichen: 'aus' }); T.gef(V * .75, w, 'augenzu', V + D, { zeichen: 'aus' }); T.sag(.6, w, S.vor, { stil: 'gedanke' }); T.leg(0, { k: 'ton', n: 'grillen', d: V + D, v: .7 }); T.cut(V, 'halbtotal', w, 'ran', { t: .3 });
  T.leg(tW, { k: 'fx', n: 'wandel', w, zu, d: D, wie: 'schlaf', c: '#cfd8ff' }); T.ton(tW + .2, 'funkeln', .5); T.cut(D * .46, 'gross', w, 'atem', { t: .3 }); T.cut(D * .54, 'vogel', w, 'weg', { t: .3 }); T.leg(tW + D - .9, { k: 'fx', n: 'ab', d: .9 });
  /* Morgen */ const M = new Tisch(); M.leg(0, { k: 'fx', n: 'auf', d: .8 }); M.leg(0, { k: 'ton', n: 'voegel', d: 30, v: .8 }); M.gef(0, w, 'augenzu', 1.5, { zeichen: 'aus' }); M.gef(1.5, w, 'muede', 2.2, { zeichen: 'aus' }); M.cut(2.4, 'gross', w, 'ran', { t: .4 });
  let t = M.t; if (bett) M.leg(t, { k: 'spiel', art: 'pose', w, n: 'bettkante', d: .5, sofort: 1, hin: bett.kante, sitz: bett.hoch, bleibt: true }); else M.leg(t, { k: 'spiel', art: 'pose', w, n: 'sitz', d: .6, bleibt: true }); M.tu(t + .7, w, r2(o.r) === 'groesse' ? 'betrachten' : 'straehne'); M.sag(t + 1.5, w, S.stimme, { zeichen: 'aus' }); M.ton(t + .1, 'stoff', .6); M.cut(Math.max(3.4, rede(S.stimme) + 2), 'halbnah', w, 'ran', { t: 1.1 });
  t = M.t; const steh = bett && ort.glas; M.leg(t, { k: 'spiel', art: 'pose', w, n: 'stand', d: .5, bleibt: true, ...(steh ? { hin: steh, sitz: 0, sofort: 1 } : {}) }); M.tu(t + .75, w, 'betrachten', 3); M.gef(t + .2, w, 'staunen', 3.4, { zeichen: 'aus' }); M.cut(1.5, steh ? 'spiegelganz' : 'halbtotal', w, 'atem', { t: .9 }); M.cut(2.1, 'haende', w, 'atem', { t: .7 });
  t = M.t; M.tu(t + .05, w, 'gesicht', 2.6); M.gef(t + .1, w, 'schock', 4, { zeichen: 'aus' }); M.ton(t + .55, 'schock', .8); const e = steh ? 'spiegel' : 'gross'; M.sag(t + .8, w, S.nach); M.cut(Math.max(3.4, rede(S.nach) + 1.6), e, w, 'ran', { t: 1.3 });
  T.weiter = { patch: { zeit: 'morgen', wetter: 'klar', name: '' }, clips: M.clips, cuts: M.cuts, d: rd(M.t), rollen: T.rollen };
};
// ---------- Zu zweit: Zwei Lichter loesen sich, umkreisen einander und wechseln die Seiten
ABLAUF.tausch = ABLAUF.seelen = (T, o) => {
  const { w: a, mit: b, kurz, art } = o, seele = art === 'seelen', W0 = TAUSCHWORTE[o.heim ? 'heim' : art], W = o.worte === false ? null : o.worte || {}, ra = seele ? richtung(o.b, o.a) : richtung(o.a, o.b), rb = seele ? richtung(o.a, o.b) : richtung(o.b, o.a), satz = (k, D) => { if (!W) return null; const v = k in W ? W[k] : D; if (!v || !v.length) return null; return Array.isArray(v) ? [String(v[0]), v[1] || D[1]] : [String(v), D[1]]; }, L = Object.fromEntries(['a1', 'b1', 'a2', 'b2', 'a4', 'b4'].map((k) => [k, satz(k, W0[k])])), nah = Math.abs((o.a.height || 170) - (o.b.height || 170)) < 9, drei = (q) => (nah && W0.drei[q + '2']) || W0.drei[q], A3 = W0.a3 || drei(ra), B3 = W0.b3 || drei(rb); /* gleich gross: dann faellt eben etwas anderes auf */ L.a3 = satz('a3', A3); L.b3 = satz('b3', B3);
  const [mx, mz] = o.ort.mitte || [0, 0]; T.rollen = { [a]: { x: rd(mx - .58), z: mz, th: 90, pose: 'stand', sitz: 0 }, [b]: { x: rd(mx + .58), z: mz, th: 270, pose: 'stand', sitz: 0 } }; const Z = { zeichen: 'aus' }, zu = (t, w, d) => T.leg(t, { k: 'blick', w, zu: w === a ? b : a, d }), D = seele ? (kurz ? 3.4 : 4.6) : kurz ? 6.4 : 10, fa = o.fa || '#8fd4ff', fb = o.fb || '#ffb08a';
  /* Vorahnung */ let t = .35; zu(0, a, 60); zu(0, b, 60); T.gef(0, a, 'staunen', 2.6, Z); t = T.sag(t, a, L.a1, Z) + .15; T.tu(Math.max(.1, t - .5), b, 'herzklopfen'); t = T.sag(t, b, L.b1, Z) + .35; const V = Math.max(kurz ? 1.4 : 2.4, t), tW = V; T.cut(V, 'zweier', a, 'ran', { zu: b, t: .3 });
  /* Die Lichter loesen sich und kreuzen */ const c = (w, mit, f) => T.leg(tW, { k: 'fx', n: 'wandel', w, mit, d: D, wie: art, c: f, ...(seele ? {} : { zu: w === a ? o.zu || (o.zuB === undefined ? 'als.' + mit : '') : o.zuB ?? 'als.' + mit }) }); c(a, b, fa); c(b, a, fb); for (const w of [a, b]) { T.tu(tW - .15 + (w === b ? .12 : 0), w, 'seelenzug', seele ? 3.4 : 2.9); T.gef(tW, w, 'schock', D * .3, Z); } T.ton(tW, 'rueck', .6); T.ton(tW + .5, 'funkeln'); T.ton(tW + D * (seele ? .84 : .30), 'auftritt', .7);
  if (seele) { T.cut(D * .52, 'gruppe', a, 'atem', { t: .6 }); T.cut(D * .48, 'zweier', a, 'bogenl', { zu: b, t: .5 }); }
  else {
    T.cut(D * .29, 'gruppe', a, 'atem', { t: .6 }); /* zwei Gesichter, die einander entgegenwachsen */ T.gef(tW + D * .29, a, 'schmerz', D * .10, Z); T.gef(tW + D * .39, a, 'staunen', D * .3, Z); T.gef(tW + D * .29, b, 'schmerz', D * .22, Z); T.gef(tW + D * .51, b, 'staunen', D * .4, Z); T.tu(tW + D * .33, a, 'gesicht', kurz ? 2 : 3.1); T.tu(tW + D * .50, b, 'gesicht', kurz ? 1.6 : 2.4); T.cut(D * .18, 'nah', a, 'ran', { t: D * .12 }); T.cut(D * .18, 'nah', b, 'ran', { t: D * .12 });
    /* der Groessenunterschied wechselt die Seite */ T.tu(tW + D * .68, a, 'balance', 3); T.tu(tW + D * .70, b, 'balance', 3); T.ton(tW + D * .66, 'laden', .7); T.ton(tW + D * .97, 'auftritt'); T.cut(D * .35 + .3, 'gruppe', a, 'atem', { t: D * .30 });
  }
  /* Stille. Zwei Leute sehen auf ihre Haende */ t = T.t; if (!kurz) { if (seele) { T.tu(t - .3, a, 'zusichkommen'); T.tu(t - .15, b, 'zusichkommen'); T.cut(2.3, 'zweier', a, 'atem', { zu: b, t: 1.2 }); } else { T.tu(t - .2, a, 'betrachten', 3); T.tu(t + .05, b, 'betrachten', 2.8); T.gef(t, a, 'staunen', 2.6, Z); T.gef(t, b, 'staunen', 2.6, Z); T.cut(2.6, 'zweier', a, 'ran', { zu: b, t: 1.1 }); } }
  /* Erkennen */ const zeig = (w, S, n, e = 'nah') => { if (!S) return; const t = T.t, d = Math.max(1.7, rede(S) + .75); if (n) T.tu(t + .1, w, n); T.sag(t + .35, w, S, e === 'nah' ? {} : Z); T.cut(d, e, w, 'ran', { t: .8 }); }; T.gef(T.t, a, 'schock', 1.2, Z); T.gef(T.t, b, 'schock', 4, Z); zeig(a, L.a2, o.heim ? 'gesicht' : 'zeigen'); zeig(b, L.b2); if (kurz) { if (!L.a2 && !L.b2) T.cut(2.4, 'zweier', a, 'ran', { zu: b }); return; }
  /* Entdecken: was ist anders? */ const entdeckt = (w, S, n) => { if (!S) return; const t = T.t, d = Math.max(3.1, rede(S) + 1.7); T.tu(t - .25, w, n); T.sag(t + .9, w, S, Z); T.cut(d, 'halbnah', w, 'atem', { t: 1.2, eng: .74 }); }; entdeckt(a, L.a3, A3[2]); entdeckt(b, L.b3, B3[2]);
  /* Ratlos */ t = T.t; T.leg(t, { k: 'blick', w: a, zu: b, d: 20 }); T.leg(t, { k: 'blick', w: b, zu: a, d: 20 }); const e = T.sag(t + .5, a, L.a4, Z) + .5, z = T.sag(e, b, L.b4, Z); T.tu(e - .1, b, 'achsel'); T.gef(z, a, 'genervt', 2, Z); T.gef(z, b, 'verlegen', 2, Z); T.cut(Math.max(2.6, z - t + 1.5), 'zweier', a, 'ran', { zu: b, t: .5 });
};
/** Stille, dann entdeckt die Figur, wer sie geworden ist. Endet immer an einem Bild, bei dem man gern verweilt */
function danach(T, o, S, ab) {
  const { w, kurz, r, art } = o, t0 = T.t; if (kurz) { const l = (o.heim && S.nach) || S.stimme || S.nach, n = l === S.stimme ? 'hals' : 'straehne', d = Math.max(2.4, rede(l) + 1.1); T.tu(t0 + .05, w, n); T.gef(t0, w, 'staunen', .6, { zeichen: 'aus' }); T.sag(t0 + .6, w, l); T.gef(t0 + .7 + rede(l), w, 'verlegen', d - rede(l) - .7, { zeichen: 'aus' }); T.cut(d, 'nah', w, 'ran', { t: 1.2 }); return; }
  /* Stille */ let t = t0; const ruh = art === 'magisch' ? 0 : 2.5; if (ruh) { T.tu(Math.max(ab, t) + .02, w, 'zusichkommen'); T.gef(t, w, 'muede', 1.1, { zeichen: 'aus' }); T.gef(t + 1.3, w, 'staunen', 1.2, { zeichen: 'aus' }); T.cut(ruh, 'nah', w, 'atem', { t: 1.6 }); t = T.t; }
  /* an sich hinuntersehen */ T.tu(t + (ruh ? .25 : .05), w, 'ansehen'); T.gef(t, w, 'staunen', 3, { zeichen: 'aus' }); T.cut(3.1, 'halbtotal', w, 'atem', { t: .5, eng: .88 }); t = T.t;
  /* die Stimme */ if (S.stimme) { const d = Math.max(2.7, rede(S.stimme) + 1.2); T.tu(t - .35, w, 'hals'); T.gef(t, w, 'staunen', .8, { zeichen: 'aus' }); T.sag(t + .75, w, S.stimme, { zeichen: 'aus' }); T.cut(d, 'gross', w, 'atem', { t: 1 }); t = T.t; }
  /* das Haar, ein kleines Laecheln */ const d = Math.max(3.8, rede(S.nach) + 2.3); T.tu(t - .3, w, r2(r)); T.sag(t + 1.5, w, S.nach); T.gef(t, w, 'staunen', 1.4, { zeichen: 'aus' }); T.gef(t + 1.6 + rede(S.nach), w, 'laecheln', Math.max(.4, d - 1.6 - rede(S.nach)), { zeichen: 'aus' }); T.cut(d, 'halbnah', w, 'ran', { t: 1.6 });
}

/** Eine Verwandlung inszenieren. o: { w, zu, art, tempo ('kurz'|'voll'), a, b (Figurenwerte davor und danach), worte }
 *  Ergebnis: { d, clips, cuts, m (Musik) }, Zeiten ab 0 */
export function inszeniere(o) {
  const art = ABLAUF[o.art] && (!ARTEN[o.art].paar || o.mit) ? o.art : ABLAUF[artVon(o.art)] ? artVon(o.art) : 'genetisch', r = richtung(o.a, o.b), T = new Tisch(), S = ARTEN[art].paar ? null : worte(art, r, o.worte, o.heim), k = (p) => ['top', 'bottom', 'over', 'shoes', 'cTop', 'cBottom'].map((q) => p?.[q] ?? '').join();
  ABLAUF[art](T, { ...o, ort: o.ort || ORT[o.set] || {}, art, r, kurz: o.tempo === 'kurz', neu: k(o.a) !== k(o.b) }, S); if (o.heim) for (const c of [...T.clips, ...(T.weiter?.clips || [])]) { if (c.k === 'mimik') c.x = { schock: 'staunen', angst: 'staunen', genervt: 'laecheln', verlegen: 'laecheln' }[c.x] || c.x; else if (c.k === 'ton' && c.n === 'schock') c.n = 'funkeln'; } const d = rd(T.t), nur = (L, d) => L.filter((c) => c.t < d - .02).map((c) => (c.t + c.d > d && !/^(musik|text)$/.test(c.k) ? { ...c, d: rd(Math.max(.05, d - c.t)) } : c)); return { d, clips: nur(T.clips, d), cuts: T.cuts, m: { magisch: 'traum', schlaf: 'nacht' }[art] || 'geheimnis', art, ...(ARTEN[art].paar ? { paar: 1 } : {}), ...(T.rollen ? { rollen: T.rollen } : {}), ...(T.weiter ? { weiter: { ...T.weiter, clips: nur(T.weiter.clips, T.weiter.d) } } : {}) };
}
/** Sequenz an der Stelle t in eine Szene einfuegen: alles danach rueckt nach hinten, Durchlaufendes (Musik, Wetter) wird laenger */
export function einfuegen(sz, R, t) {
  laenge(sz); t = aufBild(Math.max(0, Math.min(sz.d, t))); const D = R.d; for (const c of sz.clips) { if (c.t >= t - .001 && !(c.t < .06 && /musik|ton/.test(c.k) && c.d > 6)) c.t = rd(c.t + D); else if (c.t + c.d > t + .05 && (/musik|ton/.test(c.k) || c.k === 'fx' && c.d >= 5)) c.d = rd(c.d + D); else if (c.t + c.d > t + .05 && c.k !== 'text') c.d = rd(Math.max(.1, t - c.t)); }
  const L = []; let z = 0, drin = false; const rein = () => { if (!drin) { drin = true; L.push(...R.cuts); } }; for (const c of sz.cuts) { const a = z, e = z + c.d; z = e; if (e <= t + .02) { L.push(c); continue; } if (a >= t - .02) { rein(); L.push(c); continue; } L.push({ ...c, d: aufBild(t - a) }); rein(); if (e - t > .3) { const q = JSON.parse(JSON.stringify(c)); q.id = neuId(); q.d = aufBild(e - t); q.b = null; L.push(q); } } rein(); sz.cuts = L; sz.auto = false; for (const c of R.clips) sz.clips.push({ ...c, t: rd(c.t + t) }); laenge(sz); return sz;
}
export const artenListe = () => Object.entries(ARTEN).map(([k, q]) => [k, q.l, q.s]);
