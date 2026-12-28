// Laedt beim Start wirklich alles, was die Seite je braucht: Koerper, Frisuren, Oberflaechen, Schriften, Bilder und auf dem iPad das Filmstudio.
// Der Balken zaehlt echte Bytes, danach die Schritte zum Warmlaufen der Grafik.
import { loadManifest, loadBase, loadHair, loadTex, progress } from './data.js';
import { LISTE } from './liste.js';

const at = (u) => window.KARADA?.files?.[u] || u, halte = [], drin = !!window.KARADA?.files, summe = (L) => L.reduce((a, q) => a + q[1], 0), mal = () => new Promise((r) => { let f = 0; const ok = () => { if (!f) { f = 1; r(); } }; requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 60); });
/** Bild holen und behalten, damit es spaeter ohne Nachladen da ist */
const bild = (u) => new Promise((ok) => { const i = new Image(); halte.push(i); i.onload = i.onerror = () => ok(); i.src = at(u); });

export class Lader {
  /** zeig(anteil 0-1, text) */
  constructor(zeig, film) { const vor = window.KARADA?.vor || 0; this.film = film; this.zeig = (n, t) => zeig(vor + (1 - vor) * n, t); /* vor: Anteil, der schon mit der Seite selbst kam */ this.fertig = 0; this.txt = 'Körper und Frisuren'; this.netz = summe(LISTE.daten) + summe(LISTE.flaechen) + summe(LISTE.bilder) + (film ? summe(LISTE.film) + summe(LISTE.module) : 0); this.warm = film ? .30 : .12; progress.cb = () => this.stand(); }
  stand() { this.zeig(Math.min(1, (this.fertig + progress.done) / this.netz) * (1 - this.warm), this.txt); }
  async plus(p, n) { try { await p; } catch { /* wird spaeter bei Bedarf geladen */ } this.fertig += n; this.stand(); }
  /** b, h: Grundfigur und Frisur, ohne die es nicht geht */
  async netzwerk(b, h) {
    await loadManifest(); const muss = [loadBase(b), loadHair(h)], rest = [loadBase(b === 'f' ? 'm' : 'f'), ...LISTE.daten.map(([n]) => n.match(/hair_(\w+)\.json/)?.[1]).filter(Boolean).map((n) => loadHair(n))].map((p) => p.catch(() => {})), F = document.fonts, schrift = F?.load ? Promise.race([Promise.allSettled(['400 24px "Dela Gothic One"', '500 16px "Zen Kaku Gothic New"', '700 16px "Zen Kaku Gothic New"'].map((f) => F.load(f, 'Aä0映')))  , new Promise((r) => setTimeout(r, 6000))]) : null;
    const T = LISTE.flaechen.map(([n, g]) => this.plus(loadTex(n.slice(5, -5)).userData.ready, g)); await Promise.all(muss); this.txt = 'Kleidung, Farben und Bilder'; this.stand(); const B = [...LISTE.bilder, ...(this.film ? LISTE.film : [])], los = async () => { while (B.length) { const [u, g] = B.shift(); await this.plus(drin ? null : bild(u), g); } };
    const M = this.film ? import('./eiga/ui.js').then((m) => { this.fertig += summe(LISTE.module); this.stand(); return m; }) : null; await Promise.all([...rest, ...T, los(), los(), los(), los(), los(), los(), schrift]); if (M) { this.txt = 'Filmstudio'; this.stand(); this.eiga = await M.catch(() => null); }
  }
  /** Schritte, bei denen die Grafik schon einmal alles zeichnet: [gewicht, text, arbeit(melde)] */
  async warmlauf(L) { const G = L.reduce((a, q) => a + q[0], 0); let a = 0; for (const [g, t, f] of L) { this.txt = t; const z = (k) => this.zeig(1 - this.warm + this.warm * (a + g * Math.min(1, k)) / G, t); z(0); await mal(); try { await f(z); } catch (e) { console.warn('warmlauf', t, e); } a += g; z(0); } this.zeig(1, 'Fertig'); progress.cb = null; }
}
