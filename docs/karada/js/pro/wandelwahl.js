// Verwandlung im Studio des Windows-Programms: Art, Ziel, Tempo waehlen, der Rest ist fertig inszeniert. Dazu Koerper- und Seelentausch zu zweit.
import { PROFI, miene, at } from '../eiga/tafeln.js';
import { STILE as FRAUEN } from '../wandel.js';
import { PRESETS } from '../presets.js';
import { kopie, sauber } from '../eiga/modell.js';
import { el, knopf, abschnitt, klappe, wahl, schalter, blatt, hinweis, minuten } from '../eiga/teile.js';
import { ARTEN } from './fluss.js';
import { TEMPI } from './regie.js';
import { drehe, koerper } from './einbau.js';
import { tausche } from './befehle.js';
const EIN = Object.keys(ARTEN).filter((k) => !ARTEN[k].paar), ZWEI = Object.keys(ARTEN).filter((k) => ARTEN[k].paar);
const wunsch = (app) => (app.wunschW ??= { art: 'genetisch', paar: 'tausch', tempo: 'voll', szene: true, text: true, neu: false });

/** drehen und gleich zeigen. Rueckgaengig nimmt alles auf einmal zurueck */
async function los(app, o) {
  const W = wunsch(app); app.halten(); app.wart('Verwandlung wird inszeniert'); let R; try { const F = kopie(app.film); R = drehe(F, app.i, { ...o, tempo: W.tempo, worte: W.text ? undefined : false, hier: !W.szene, t: W.szene ? undefined : app.t, musik: !(app.sz.clips.some((c) => c.k === 'musik') && !W.szene) }); const n = sauber(F); await tausche(app, n); if (app.i !== R.i) await app.geh(R.i, 0); app.akte.merke(); app.sichereBald(); } catch (e) { app.wart(''); return hinweis(e.message.replace(': Es fehlt „mit“', '')); } app.wart('');
  app.leiste.passen(); app.tafelNeu(true); hinweis(W.szene ? `„${ARTEN[R.art].l}“: ${R.n > 1 ? R.n + ' Szenen' : 'eine Szene'}, ${minuten(R.d)}` : `„${ARTEN[R.art].l}“ ist eingefügt`, 'Rückgängig', () => app.zeitreise(-1)); app.spiele(Math.max(0, R.t - .2), Math.min(app.sz.d, R.t + R.d));
}
const mehr = (W, zu) => klappe('Feinheiten', () => [TEMPI[W.tempo], W.szene ? 'eigene Szene' : 'an dieser Stelle', W.text ? 'mit Text' : 'ohne Text'].join(', '),
  abschnitt('Tempo', wahl(Object.entries(TEMPI), () => W.tempo, (v) => { W.tempo = v; zu?.(); })), schalter('Als eigene Szene', () => W.szene, (v) => { W.szene = v; zu?.(); }, 'Sonst kommt sie an den Abspielkopf, alles danach rückt nach hinten'), schalter('Die Figur spricht dabei', () => W.text, (v) => { W.text = v; zu?.(); }, 'Jeden Satz kannst du danach ändern'));
const karte = (l, im, s, cls, f, an) => el('button', { type: 'button', class: 'e-ka ' + cls, title: s || l, ...(an === undefined ? {} : { role: 'radio', 'aria-checked': !!an }), onclick: f }, typeof im === 'string' ? el('img', { src: im, alt: '', loading: 'lazy' }) : im || el('i'), el('span', { text: l })), gi = (L, cls = 'drei') => el('div', { class: 'e-gi ' + cls }, L);

/** So saehe diese Figur in dieser Form aus: ein echtes Bild von ihr selbst, gezeichnet, waehrend das Blatt schon offen ist */
async function bildnis(app, c, k) {
  const W = app.werk, d = W.da.get(c.id); if (!d?.f.ready) return ''; const p = koerper(app.film, c, k); await d.f.vorrat(['f', 'm'], [...new Set([c.p.hair, 'stufen', p.hair])]); if (app.laeuft || app.ansicht !== 'werk' || W.da.get(c.id) !== d) return '';
  const f = W.film, i = W.i, t = W.t, K = W.K, r = { w: c.id, x: 0, z: 0, th: 0, pose: 'stand', gef: 'laecheln', blick: 'cam' }, s = { id: 'probe', set: 'leere', zeit: 'tag', wetter: 'klar', wind: 0, look: 'klar', d: 2, rollen: [r], clips: k ? [{ id: 'w', k: 'fx', n: 'wandel', w: c.id, zu: k, t: 0, d: .05 }] : [], cuts: [{ id: 'f', d: 2, roh: { e: 'nah', w: c.id, f: 'still', s: 1 } }] }; let url = '';
  try { W.film = { ...f, sz: [s], fmt: '16:9', zeichnung: undefined }; W.i = 0; W.ort(); W.frisch(); const x = W.r.domElement; for (let n = 0; n < 2; n++) { d.f.nextBlink = 9; d.f.blinkT = undefined; d.neu = true; W.sprung = true; W.zeige(.5, 0, {}); } const v = d.f.boneWorld('head', 0, .04, .04).project(W.B.cam), o = d.f.boneWorld('head', 0, .14, .04).project(W.B.cam), g = Math.min(x.width, x.height, Math.abs(v.y - o.y) * x.height / 2 * 4.6), q = document.createElement('canvas'); q.width = q.height = 220; const X = Math.min(x.width - g, Math.max(0, (v.x * .5 + .5) * x.width - g / 2)), Y = Math.min(x.height - g, Math.max(0, (.5 - v.y * .5) * x.height - g * .42)), G = q.getContext('2d'); G.imageSmoothingQuality = 'high'; G.drawImage(x, X, Y, g, g, 0, 0, 220, 220); url = q.toDataURL('image/webp', .9); } catch (e) { console.warn('Bildnis', e); } finally { W.film = f; W.i = i; W.t = t; W.K = K; W.sprung = true; } return url;
}
const BILDNIS = new Map();
/** nach und nach alle Zielkarten mit der eigenen Figur fuellen */
async function eigeneBilder(app, c, K) {
  const alt = JSON.stringify(c.p); let neu = false; for (const [k, b] of K) { const key = c.id + k + alt; let u = BILDNIS.get(key); if (!u) { await new Promise((r) => setTimeout(r, 60)); if (!b.isConnected || b.closest('.weg') || app.laeuft) break; u = await bildnis(app, c, k); neu = true; if (u) { BILDNIS.set(key, u); if (BILDNIS.size > 80) BILDNIS.delete(BILDNIS.keys().next().value); } } const m = b.querySelector('img'); if (u && m) m.src = u; }
  if (neu && app.ansicht === 'werk' && !app.laeuft) { app.werk.ort(); app.werk.frisch(); app.werk.sprung = true; app.maleJetzt(false, true); }
}
/** wer mit wem? Zwei Koerper tauschen die Plaetze */
function tauschBlatt(app, a, art) {
  const W = wunsch(app), c = app.ca(a), L = app.film.cast.filter((q) => q.id !== a && !q.off); if (art) W.paar = art; if (!L.length) return hinweis('Zum Tauschen braucht es eine zweite Figur im Film'); const satz = el('p', { class: 'e-p', text: ARTEN[W.paar].s }); for (const q of L.slice(0, 1)) { app.mN = q.id; } app.mienenBald(a, 200);
  const b = blatt(`Mit wem tauscht ${c.name}?`, [abschnitt('Wie?', wahl(ZWEI.map((k) => [k, ARTEN[k].l]), () => W.paar, (v) => { W.paar = v; satz.textContent = ARTEN[v].s; }), satz), abschnitt('Mit', gi(L.map((q) => karte(q.name, miene(app, q.id, 'staunen'), '', 'ges', () => { b.zu(); los(app, { w: a, mit: q.id, art: W.paar }); })))), mehr(W)], { cls: 'mitte' });
}
/** In wen verwandelt sich w? c: vorhandene Verwandlung aendern */
function verwandeln(app, w, c) {
  const f = app.ca(w); if (!f || !app.rolle(w)) return hinweis('Hol die Figur zuerst in die Szene'); app.halten(); const W = wunsch(app), eig = app.o.eigene?.() || [], jetzt = app.werk.formBei(w, c ? Math.max(0, c.t - .01) : W.szene ? app.sz.d : app.t).f; if (c) W.neu = /\+$/.test(c.zu || ''); let art = c ? c.wie || 'magisch' : W.art; const fest = c && ARTEN[art]?.paar, satz = el('p', { class: 'e-p', text: ARTEN[art].s });
  const form = (F, k) => { const q = k[0] === 'v' ? PRESETS.find((x) => 'v' + x.id === k) : eig.find((x) => 'e' + x.id === k); if (q) (F.formen ??= {})[k] = { l: q.name, p: { ...kopie(q.p), gw: 'ohne' } }; };
  const nimm = async (k) => { b.zu(); if (/^[ve]/.test(k)) form(f, k); else if (k) k += W.neu ? '+' : ''; if (!c) return los(app, { w, zu: k, art }); c.zu = k; c.wie = art; await app.werk.figur(f); app.neu('', { spiel: true }); app.tafelNeu(true); app.spiele(Math.max(0, c.t - .2), Math.min(app.sz.d, c.t + c.d + 1.2)); }, an = (c?.zu || '').replace(/\+$/, ''), ka = (k, l, im, s, cls) => karte(l, im, s, cls, () => nimm(k), c ? an === k : undefined);
  const ziele = f.p.base === 'f' ? [ka('gegen', 'Als Mann', at('img/z_mann.webp'), '', 'ziel')] : Object.entries(FRAUEN).map(([k, q]) => ka('gegen.' + k, q.l, at('img/z_' + k + '.webp'), q.s, 'ziel')), andere = app.film.cast.filter((q) => q.id !== w && !q.off);
  const mit = app.sz.rollen.map((r) => app.ca(r.w)).filter(Boolean), b = blatt(`${f.name} verwandelt sich`, [!c && mit.length > 1 ? abschnitt('Wer?', wahl(mit.map((q) => [q.id, q.name]), () => w, (v) => { if (v !== w) { b.zu(); verwandeln(app, v); } })) : null, fest ? null : abschnitt('Wie?', wahl(EIN.map((k) => [k, ARTEN[k].l]), () => art, (v) => { art = v; if (!c) W.art = v; satz.textContent = ARTEN[v].s; }), satz), jetzt || c && c.zu ? knopf('Zurück zum Original', 'undo', () => nimm(''), 'breit') : null, abschnitt(f.p.base === 'f' ? 'Dieselbe Person als Mann' : 'Dieselbe Person als Frau', gi(ziele, 'ziele'), schalter('Mit neuer Garderobe', () => W.neu, (v) => { W.neu = v; }, 'Sonst bleibt die alte Kleidung an und passt nicht mehr')), !c && andere.length ? abschnitt('Oder mit jemandem tauschen', el('div', { class: 'e-reihe' }, ZWEI.map((k) => knopf(ARTEN[k].l, 'leute', () => { b.zu(); tauschBlatt(app, w, k); })))) : null, c ? null : mehr(W), abschnitt('In jemand ganz anderen', gi([...eig.slice(0, 20).map((q) => ka('e' + q.id, q.name, q.img, '', 'hoch')), ...PRESETS.map((q) => ka('v' + q.id, q.name, at('img/' + q.id + '.webp'), q.note, 'hoch'))], 'ziele'))], { cls: 'breit' });
  eigeneBilder(app, f, f.p.base === 'f' ? [['gegen', ziele[0]]] : Object.keys(FRAUEN).map((k, i) => ['gegen.' + k, ziele[i]]));
}
PROFI.verwandeln = verwandeln; PROFI.tausch = tauschBlatt;
/** unter „Moment einfuegen“ statt der einfachen Verwandlung */
PROFI.momente = (app, a, b, danach) => { const K = (l, s, k1, k2, f) => el('button', { type: 'button', class: 'e-mom', onclick: () => { danach?.(); f(); } }, el('span', { class: 'ge' }, miene(app, a, k1), k2 ? miene(app, k2[0], k2[1]) : null), el('span', { class: 'tx' }, el('b', { text: l }), el('small', { text: s }))); return [K('Verwandlung …', 'Magisch, genetisch, über Nacht oder im Spiegel', 'schock', null, () => verwandeln(app, a)), ...(b ? ZWEI.map((k) => K(ARTEN[k].l, k === 'tausch' ? 'Zwei Körper wechseln die Seiten' : 'Zwei Seelen wechseln den Körper', 'schock', [b, 'staunen'], () => los(app, { w: a, mit: b, art: k }))) : [])]; };
