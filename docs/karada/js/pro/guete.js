// Bildstufen der Windows-Fassung. Alles, was die Grafikkarte zusaetzlich leisten darf, steht hier an einer Stelle.
export const STUFEN = {
  fluessig: { l: 'Flüssig', s: 'Für Laptops ohne eigene Grafikkarte', ss: 1, sonne: 2048, figur: 1536, spiegel: .5, ao: 0, strahl: 0, bokeh: 37, fein: 0, wisch: 0, weich: 0, haar: 0, stoff: 1, gras: 1, laub: 1 },
  schoen: { l: 'Schön', s: 'Für Grafikkarten der Mittelklasse', ss: 1.5, sonne: 4096, figur: 2048, spiegel: .75, ao: 8, strahl: 20, bokeh: 61, fein: 1, wisch: 0, weich: 1, haar: 1, stoff: 2, gras: 2, laub: 1.35 },
  ultra: { l: 'Ultra', s: 'Für starke Grafikkarten (ab etwa RTX 3060)', ss: 2, sonne: 6144, figur: 3072, spiegel: 1, ao: 14, strahl: 40, bokeh: 109, fein: 2, wisch: 1, weich: 1, haar: 2, stoff: 3, gras: 4, laub: 1.8 },
};
/** Gemeinsame Werte; ohne Windows-Fassung bleibt alles, wie es war */
export const GUETE = { stufe: 'aus', ...STUFEN.fluessig };
const hoer = new Set(); export const beiGuete = (f) => { hoer.add(f); return () => hoer.delete(f); };
export function setGuete(n) { if (!STUFEN[n]) n = 'schoen'; Object.assign(GUETE, STUFEN[n], { stufe: n }); for (const f of hoer) f(GUETE); return GUETE; }
/** Innere Bildgroesse: Ueberabtastung, aber nie mehr Punkte, als eine Karte verkraftet */
export function innen(w, h, max = 8192) { let k = GUETE.ss; const p = 21e6; if (w * h * k * k > p) k = Math.max(1, Math.sqrt(p / (w * h))); k = Math.min(k, max / Math.max(w, h)); return [Math.round(w * k), Math.round(h * k)]; }
