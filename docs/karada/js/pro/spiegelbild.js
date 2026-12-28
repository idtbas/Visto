// Das Spiegelbild geht voraus (nur Windows-Programm): Bei der Art „spiegel“ zeigt das Glas schon den neuen Koerper, waehrend davor noch der alte steht.
// Dafuer spielt ein zweiter Darsteller dieselbe Rolle. Er ist nur sichtbar, waehrend das Bild im Glas gerechnet wird (buehne.js, glas()).
import { Spiel } from '../eiga/spiel.js';
import { Fluss } from './fluss.js';
export const VORAUS = .28, NACH = .30;
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** Anteil der Verwandlung vor dem Glas und im Glas */
export const davor = (s) => cl((s - NACH) / (1 - NACH)), imGlas = (s) => cl(s / VORAUS);
export class Spiegelbild {
  constructor(W, Darsteller) { this.W = W; this.D = Darsteller; this.S = new Spiel(W.B); this.d = null; this.w = ''; this.an = false; }
  /** Welche Verwandlung laeuft gerade vor dem Spiegel? */
  clip(t) { const sz = this.W.sz; return this.W.B.set?.glas ? sz.clips.find((c) => c.k === 'fx' && c.n === 'wandel' && c.wie === 'spiegel' && c.zu !== undefined && c.w === this.w && t >= c.t && t < c.t + c.d) : null; }
  static braucht(film, id) { return (film?.sz || []).some((s) => s.set === 'zimmer' && s.clips.some((c) => c.k === 'fx' && c.n === 'wandel' && c.wie === 'spiegel' && c.w === id)); }
  /** Doppelgaenger ankleiden */
  async bereit(c, p, Z) { this.w = c.id; const d = (this.d ??= new this.D(this.W.B.scene)), g = JSON.stringify(p); if (d.grund !== g || !d.sicht) { d.fluss?.raus(); await d.kleide(p); d.grund = g; d.form = ''; } if (Z.length) await d.f.vorrat(['f', 'm'], [...new Set([p.hair, 'stufen', ...Z.map((q) => q.hair)])]); d.g.visible = false; }
  plane(sz) { const r = this.d && sz.rollen.find((x) => x.w === this.w); this.da = !!r; if (!r) return; const q = Object.create(sz, { rollen: { value: [r], enumerable: true } }); this.S.plane(q, new Map([[this.w, this.d]]), this.W.film.cast); }
  /** Zustand fuer das Bild zur Zeit t. forme(d, fluss, F): Koerper auf den Stand F bringen */
  zeige(t, da, spr, forme, F) {
    const B = this.W.B, G = B.set?.glas?.userData.glas; B.zwilling = null; if (G?.uWel) G.uWel.value = 0; const c = this.da && this.d?.sicht && this.clip(t); if (!c) { this.an = false; return; }
    const d = this.d, u = (t - c.t) / c.d; forme(d, (d.fluss ??= new Fluss(d)), { ...F, s: imGlas(F.s ?? 0) }); const neu = spr || !this.an; d.g.visible = true; d.zeig(true); if (neu) this.S.stelle(t, 0, true); else if (da > 0) { const n = Math.max(1, Math.min(4, Math.round(da * 26))); for (let i = 1; i <= n; i++) this.S.stelle(t - da + da * i / n, da / n, false); } d.g.visible = false; this.an = true;
    B.zwilling = { echt: this.W.da.get(this.w), bild: d }; if (G?.uWel) { G.uWel.value = Math.sin(Math.PI * cl(u / (VORAUS + .10))) ** .8 * (c.licht ?? 1); G.uWt.value = t - c.t; }
  }
  weg() { this.W.B.zwilling = null; this.d?.weg(); this.d = null; this.da = false; }
}
