// Was Claude am offenen Studio tun kann. Alles geht durch dieselben Wege wie bei Menschen: Rueckgaengig funktioniert auch fuer Claudes Aenderungen.
import { Lager, sauber, kopie } from '../eiga/modell.js';
import { hinweis } from '../eiga/teile.js';
import { aendere, alsText } from './drehbuch.js';
import { verwandle } from './einbau.js';

const offen = (a) => a.ansicht === 'werk' && a.film, stand = (a) => ({ ansicht: a.ansicht, ...(offen(a) ? { film: a.film.id, name: a.film.name, szene: a.i + 1, szenen: a.film.sz.length, t: Math.round(a.t * 100) / 100, spielt: !!a.laeuft, wahl: a.wahl ? { art: a.wahl.k, id: a.wahl.id } : null, figur: a.fig ? a.ca(a.fig)?.name : null } : a.ansicht === 'novelle' ? { geschichte: a.nov?.id || a.nov?.pid || '' } : {}) });
/** Film im Schneideraum austauschen, ohne den Platz zu verlieren */
export async function tausche(a, F) { const i = a.i, t = a.t; a.halten(); for (const k in a.film) delete a.film[k]; Object.assign(a.film, F); a.bilder.clear(); a.bk.clear(); await a.schriften(a.film); await a.werk.lade(a.film); await a.geh(Math.min(i, a.film.sz.length - 1), 0, true); a.springe(Math.min(t, a.sz.d - .05)); a.bilderBald(); }
export const BEFEHLE = {
  stand: (a) => stand(a),
  async sichern(a) { if (offen(a)) await a.sichere(); return stand(a); },
  async aendern(a, { id, A }) { if (!offen(a) || a.film.id !== id) throw Error('Dieser Film ist nicht offen'); const F = kopie(a.film), B = aendere(F, A), n = sauber(F); await tausche(a, n); a.akte.merke(); a.sichereBald(); hinweis(B.length === 1 ? 'Claude hat etwas geändert' : `Claude hat ${B.length} Dinge geändert`); return { B, d: a.film.sz.reduce((s, q) => s + q.d, 0) }; },
  async verwandeln(a, { id, o }) { if (!offen(a) || a.film.id !== id) throw Error('Dieser Film ist nicht offen'); const F = kopie(a.film), R = verwandle(F, o), n = sauber(F); await tausche(a, n); if (a.i !== R.i) await a.geh(R.i, 0); a.springe(R.t || 0); a.akte.merke(); a.sichereBald(); hinweis(`Claude hat gedreht: ${R.was}`); await a.sichere(); return { R, text: alsText(a.film, R.i + 1), name: a.film.name, d: a.film.sz.reduce((s, q) => s + q.d, 0) }; },
  async neuladen(a, { id }) { if (offen(a) && a.film.id === id) { const q = await Lager.film(id); if (q) { await tausche(a, sauber(kopie(q.film))); a.akte.merke(); a.akte.schmutz = false; hinweis('Claude hat den Film neu gedreht'); } } else if (a.ansicht === 'heim') await a.heim.liste(); return stand(a); },
  async oeffne(a, { id, szene }) { if (!(offen(a) && a.film.id === id)) { const q = await Lager.film(id); if (!q) throw Error('Diesen Film gibt es nicht'); if (offen(a)) await a.sichere(); for (const b of document.querySelectorAll('.e-blatt')) b.zu ? b.zu() : b.remove(); await a.bearbeite(sauber(kopie(q.film)), false, szene ? szene - 1 : 0); } else if (szene) await a.geh(szene - 1); return stand(a); },
  async springe(a, { szene, t }) { if (!offen(a)) throw Error('Im Studio ist kein Film offen'); if (szene && szene - 1 !== a.i) await a.geh(szene - 1); if (t !== undefined) a.springe(+t); return stand(a); },
  text: (a) => { if (!offen(a)) throw Error('Im Studio ist kein Film offen'); return { text: alsText(a.film, a.i + 1) }; },
};
