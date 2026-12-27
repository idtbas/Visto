// Hört auf Ja und Nein, während jemand auf eine Antwort wartet. Es reicht ein einziges Nicken: runter und wieder hoch. Winkel in Grad.
// Geprüft an 30 Menschen aus EarSet, siehe werkzeug/antwort-pruefen.mjs
/** Zickzack: Schwünge zwischen Umkehrpunkten, die mindestens g Grad auseinanderliegen. Pausen am Umkehrpunkt zählen nicht zur Dauer. */
class Zack {
  constructor(g) { this.g = g; this.s = []; this.r = 0; this.hi = this.lo = null; }
  gib(t, x) {
    if (this.hi === null) { this.hi = this.lo = x; return; } const um = (r, von) => { this.r = r; this.s.unshift({ von, bis: x, ab: t, zu: t, gr: Math.abs(x - von) }); if (this.s.length > 5) this.s.pop(); }, j = this.s[0];
    if (this.r > 0 && x > j.bis || this.r < 0 && x < j.bis) { if (Math.abs(x - j.bis) > .15) j.zu = t; j.bis = x; j.gr = Math.abs(x - j.von); }
    if (this.r === 0) { this.hi = Math.max(this.hi, x); this.lo = Math.min(this.lo, x); if (this.hi - x > this.g) um(-1, this.hi); else if (x - this.lo > this.g) um(1, this.lo); } else if (this.r > 0 && j.bis - x > this.g) um(-1, j.bis); else if (this.r < 0 && x - j.bis > this.g) um(1, j.bis);
  }
  /** Schwünge der letzten n Sekunden, jüngster zuerst */
  seit(t, n) { return this.s.filter((s) => t - s.ab < n); }
}
export class Antwort {
  constructor() { this.z = [new Zack(2.4), new Zack(3.5), new Zack(3)]; }
  /** t in s; Blick seitlich und hoch, Neigung zur Schulter. Ergibt 'ja', 'nein' oder '' */
  gib(t, az, el, ro = 0) {
    this.az = this.az === undefined ? az : this.az + ((az - this.az + 540) % 360) - 180; this.z[0].gib(t, el); this.z[1].gib(t, this.az); this.z[2].gib(t, ro);
    const [X, Y, R] = this.z.map((z) => z.seit(t, 2.6)), gr = (l) => l.reduce((m, s) => Math.max(m, s.gr), 0), mx = gr(X), my = gr(Y), mr = gr(R), flott = (s, d) => s && s.zu - s.ab < d;
    // Ja: ein Schwung und gut die Hälfte zurück. Nein: hin, her und wieder zurück, oder einmal kräftig über die Mitte
    if (X[1]?.gr > 4.6 && mx > my * 1.2 && mx > mr * 1.2 && flott(X[0], 1.3) && flott(X[1], 1.3) && X[0].gr > .55 * X[1].gr) return 'ja';
    if (Y[1]?.gr > 7 && my > mx * 1.2 && my > mr * 1.2 && flott(Y[0], 1.4) && flott(Y[1], 1.4) && Y[0].gr > .5 * Y[1].gr && (Y.length > 2 || Y[0].gr > 1.2 * Y[1].gr)) return 'nein';
    return '';
  }
}
