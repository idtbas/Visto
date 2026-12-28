// Filme fuer Claude: laeuft im unsichtbaren Zeichner-Fenster. Dreht Geschichten zu Filmen, zeigt Bildboegen, aendert und exportiert. Die Filme liegen im selben Speicher wie im Studio.
import { Lager, sauber, kopie, laenge } from '../eiga/modell.js';
import { rechne } from '../eiga/ausgabe.js';
import { DISP, TEXT, MIN } from '../eiga/titel.js';
import { verfilme, alsText, augenblicke, aendere, dauerF } from './drehbuch.js';
import { verwandle } from './einbau.js';
import { neuFilm, neuSzene } from '../eiga/modell.js';

const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms)), k = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Film nach Kennung oder Name. Ohne Angabe der zuletzt bearbeitete */
export async function findeFilm(name) { const L = await Lager.filme(); if (!L.length) throw Error('Es gibt noch keinen Film. film_drehen macht aus einer Geschichte einen.'); if (!name) return L[0].film; const f = L.find((q) => q.id === name) || L.find((q) => k(q.film.name) === k(name)) || (() => { const T = L.filter((q) => k(q.film.name).includes(k(name))); return T.length === 1 ? T[0] : null; })(); if (!f) throw Error(`Den Film „${name}“ finde ich nicht. Es gibt: ${L.map((q) => q.film.name).join(', ')}`); return f.film; }
const schriften = (F) => { const T = new Set('aA0…あア映画'); for (const s of F.sz) for (const c of s.clips) if (/titel|text/.test(c.k)) for (const x of (c.s || '') + (c.u || '')) T.add(x); const t = [...T].join(''); return Promise.race([Promise.allSettled([`400 40px ${DISP}`, `700 30px ${TEXT}`, `500 30px ${TEXT}`, `800 30px ${MIN}`, `500 30px ${MIN}`].map((f) => document.fonts?.load(f, t))), pause(2500)]); };
const lege = async (W, F, i) => { if (W.film !== F) await W.lade(F); await W.szene(i, 0); W.vorher = -9; };
/** ein Bild des Films auf eine Leinwand */
function einBild(W, t, w) { const h = Math.round(w / W.asp() / 2) * 2; if (W.w !== w || W.h !== h) W.groesse(w, h); W.still(t, { vor: .35 }); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { alpha: false }); g.drawImage(W.r.domElement, 0, 0, w, h); W.text(g, w, h, t); return c; }
/** kleines Bild fuers Regal des Studios */
async function titelbild(W, F) { let b = null; const R = ['zweier', 'gross', 'nah', 'halbnah', 'schulter', 'halbtotal', 'gruppe']; F.sz.forEach((s, i) => { let t = 0; for (const c of s.cuts) { const r = R.indexOf(c.ein || c.roh?.e); if (r >= 0 && (!b || r < b[0])) b = [r, i, t + c.d * .5]; t += c.d; } }); const [, i, t] = b || [0, 0, .5]; try { await lege(W, F, i); const ut = F.ut; F.ut = false; const c = einBild(W, t, 640); F.ut = ut; const q = document.createElement('canvas'); q.width = 480; q.height = 270; const k = Math.max(480 / c.width, 270 / c.height); q.getContext('2d').drawImage(c, 240 - c.width * k / 2, 135 - c.height * k / 2, c.width * k, c.height * k); return q.toDataURL('image/webp', .75); } catch (e) { console.warn('Titelbild', e); return ''; } }
const kurz = (F) => ({ id: F.id, name: F.name, d: dauerF(F), sz: F.sz.length, cuts: F.sz.reduce((a, s) => a + s.cuts.length, 0), texte: F.sz.reduce((a, s) => a + s.clips.filter((c) => c.k === 'text').length, 0), figuren: F.cast.map((c) => c.name) });
let abbruch = 0;

export const TUN = {
  async film_liste() { return { L: (await Lager.filme()).map((q) => ({ ...kurz(q.film), t: q.t, quelle: q.film.quelle || '' })) }; },
  /** Geschichte zu Film. Wurde der Film inzwischen im Studio von Hand geaendert, bleibt diese Fassung als Kopie erhalten */
  async film_drehen({ stand, quelle, name, antworten, zeichnung }, { W, bn, api, leseNovelle, frisch }) {
    const r = await api('fassung/' + stand); if (!r.ok) throw Error('Fassung ist weg'); const N = leseNovelle(await r.text()); await bn.bereite(N); const id = 'nov-' + k(quelle), alt = await Lager.film(id); let kopieName = ''; if (alt?.film && alt.film.gebaut && (alt.film.t || 0) > alt.film.gebaut + 50) { const c = kopie(alt.film); c.id = id + '-' + Date.now().toString(36); c.name = (c.name + ' (von Hand)').slice(0, 60); delete c.quelle; delete c.gebaut; await Lager.sichern(c, alt.img); kopieName = c.name; }
    let R; try { R = await verfilme(N, { bn, W, id, antworten, name, quelle }); } finally { frisch(); } const F = R.F; if (zeichnung) F.zeichnung = zeichnung; await schriften(F); await W.lade(F); F.gebaut = F.t = Date.now(); const img = await titelbild(W, F); if (img) F.img = img; /* Kameras gleich ausrechnen, damit das Studio nichts nachholen muss */ await Lager.sichern(F, img); return { ...kurz(F), wahl: R.wahl, warn: R.warn, ende: R.ende, kopieName, text: alsText(F, F.sz.length > 6 ? undefined : 0) };
  },
  async film_text({ film, szene }) { const F = await findeFilm(film); return { ...kurz(F), text: alsText(F, szene || (F.sz.length > 6 ? undefined : 0)) }; },
  async film_aendern({ film, A }) { const F0 = await findeFilm(film), F = sauber(kopie(F0)), B = aendere(F, A), n = sauber(F), alt = (await Lager.film(F.id))?.img || ''; n.t = Date.now(); if (F0.gebaut) n.gebaut = F0.gebaut; await Lager.sichern(n, alt); return { ...kurz(n), B }; },
  /** Verwandlung oder Tausch als fertig inszenierte Szene. Ohne Film entsteht ein neuer mit den genannten Figuren */
  async film_verwandeln({ film, neu, o }, { W, leseNovelle, frisch }) {
    let F0 = null, F; if (neu) { /* auch nur „dach, abend“ genuegt: Wer mitspielt, steht ja schon im Auftrag */ let Z = String(neu.zeilen).split('\n').map((z) => z.trim()).filter(Boolean); Z = Z.map((z) => (/^(@|figur |form |titel|\*)/i.test(z) ? z : '@ ' + z)); for (const n of [o.mit, o.figur]) if (n && !Z.some((z) => z.toLowerCase().replace(/\s+/g, ' ').startsWith('figur ' + String(n).trim().toLowerCase()))) Z.unshift(`figur ${String(n).trim().replace(/^./, (c) => c.toUpperCase())} = ${String(n).trim().toLowerCase()}`); const N = leseNovelle(Z.join('\n') + '\n* ort'); if (N.fehler.length) throw Error(N.fehler.map((q) => q.t).join('\n')); const cast = N.cast.map((c) => ({ id: c.id, name: c.name, c: c.c, p: kopie(c.p), st: { ...c.st } })); F = neuFilm({ name: neu.name, cast, sz: [neuSzene(Object.fromEntries(['set', 'zeit', 'wetter', 'look', 'luft', 'wind'].map((q) => [q, N.P[0]?.B?.[q]]).filter(([, v]) => v !== undefined)))], ...(neu.zeichnung ? { zeichnung: neu.zeichnung } : {}) }); } else { F0 = await findeFilm(film); F = sauber(kopie(F0)); }
    const R = verwandle(F, o), n = sauber(F); n.t = Date.now(); if (F0?.gebaut) n.gebaut = F0.gebaut; let alt = F0 ? (await Lager.film(n.id))?.img || '' : ''; if (!F0) { try { await schriften(n); await W.lade(n); alt = await titelbild(W, n); if (alt) n.img = alt; } finally { frisch(); } } await Lager.sichern(n, alt); return { ...kurz(n), R, text: alsText(n, R.i + 1) };
  },
  /** Bogen mit Augenblicken des Films */
  async film_bogen({ film, szene, bei, ab = 0, spalten = 4, breite = 1560, max = 24 }, { W, frisch, neuCv, alsJpg, umbruch, SANS, klarFarbe, stand }) {
    const F = sauber(kopie(await findeFilm(film))); frisch(); await schriften(F); const alle = augenblicke(F, szene, bei), L = alle.slice(ab, ab + max); if (!L.length) throw Error('Zu diesem Zeitpunkt gibt es kein Bild'); if (L.length === 1) spalten = 1; else if (L.length < 5) spalten = 2; else if (L.length < 10) spalten = 3; if (spalten < 3) breite = 1280;
    const g0 = 10, bw = Math.floor((breite - g0 * (spalten + 1)) / spalten / 2) * 2, bh = Math.round(bw / (W.film = F, W.asp())), fs = Math.max(13, Math.round(bw / 24)), th = Math.round(fs * 1.6), R = Math.ceil(L.length / spalten), c = neuCv(breite, g0 + R * (bh + th + g0)), g = c.getContext('2d'); g.fillStyle = '#131217'; g.fillRect(0, 0, c.width, c.height); let sz = -1; W.film = null;
    for (const [n, q] of L.entries()) { if (q.i !== sz) { await lege(W, F, q.i); sz = q.i; } const b = einBild(W, q.t, Math.max(640, bw)), x = g0 + (n % spalten) * (bw + g0), y = g0 + Math.floor(n / spalten) * (bh + th + g0); g.imageSmoothingQuality = 'high'; g.drawImage(b, x, y, bw, bh); g.font = `700 ${fs}px ${SANS}`; g.fillStyle = '#ffd35c'; g.fillText(q.s, x, y + bh + fs * 1.15); if (q.wer) { const nx = x + g.measureText(q.s + '  ').width; g.fillStyle = klarFarbe(q.f || '#cccccc', .6); g.fillText(q.wer, nx, y + bh + fs * 1.15); } stand?.((n + 1) / L.length, `Bild ${n + 1} von ${L.length}`); await pause(); }
    void umbruch; frisch(); return alsJpg(c, .8);
  },
  film_halt() { abbruch++; return {}; },
  /** Film als Video. Der Server bekommt die fertige Datei */
  async film_video({ film, q = 1080, szene, name, ut }, { W, api, frisch, stand }) {
    const F = sauber(kopie(await findeFilm(film))); frisch(); W.film = null; const app = { werk: W, film: F, schriften, o: { leinwand: W.r.domElement } }, nr = abbruch, alt = W.B.vorrat; await W.lade(F); if (ut !== undefined) F.ut = !!ut; let r; try { r = await rechne(app, { q, nur: szene ? szene - 1 : null, tell: (a, s) => stand?.(a, s), weg: () => abbruch !== nr }); } finally { W.B.vorrat = alt; W.film = null; W.w = 0; } if (!r) return { abgebrochen: true }; const a = await api('film/' + encodeURIComponent((name || F.name) + '.' + r.end), { method: 'PUT', body: r.b }); if (!a.ok) throw Error('Die Datei ließ sich nicht speichern'); return { ...(await a.json()), w: r.w, h: r.h, d: r.d, mb: r.b.size / 1e6 };
  },
};
void laenge;
