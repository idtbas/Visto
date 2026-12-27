// Schaerfe nach Tempo. Kommt die Grafik nicht mit, sinkt die Aufloesung; ist wieder Luft, steigt sie.
// Handys drosseln Seiten aber auch absichtlich auf 30 Bilder (Stromsparmodus, unberuehrte Rahmen): dann braechte weniger Schaerfe nichts, also bleibt sie.
const N = 40, STUFE = .82, MIN = .9, LANG = 25;
export class Takt {
  /** max: volle Schaerfe, set(dpr, halb): anwenden. halb: Schatten nur jedes zweite Bild */
  constructor(max, set) { Object.assign(this, { max, dpr: max, set, halb: false, l: [], warte: 60, gut: 0, probe: null, kappe: false, beruehrt: false, geduld: 4, hoch: false }); }
  stelle(dpr, halb = this.halb) { dpr = Math.min(this.max, Math.max(MIN, dpr)); if (dpr === this.dpr && halb === this.halb) return; this.dpr = dpr; this.halb = halb; this.warte = 12; this.set(dpr, halb); }
  /** Jemand hat die Figur angefasst: ab jetzt duerfte der Rahmen mit vollem Takt laufen */
  touch() { if (!this.beruehrt) { this.beruehrt = true; this.l = []; this.warte = Math.max(this.warte, 20); } }
  /** ms: Abstand zum vorigen Bild, form: darin steckte Rechenarbeit (Regler), das sagt nichts ueber die Grafik */
  bild(ms, form) {
    if (form || ms > 200) return; if (this.warte-- > 0) return; this.l.push(ms); if (this.l.length < (this.probe ? 24 : N)) return;
    const s = this.l.sort((a, b) => a - b), at = (f) => s[Math.floor((s.length - 1) * f)], m = at(.5), regel = at(.1) > 28 && at(.9) < 39 && m < 36; this.l = [];
    if (this.probe) { const q = this.probe; this.probe = null; if (m > q.m * .85) { this.kappe = true; this.stelle(q.dpr, q.halb); } return; } // hilft weniger Schaerfe nicht, war es Absicht
    if (at(.1) < LANG) this.kappe = false;
    if (regel && (this.kappe || !this.beruehrt)) return;
    if (m > LANG) {
      this.gut = 0; if (this.hoch) { this.hoch = false; this.geduld = Math.min(400, this.geduld * 4); } // die Stufe war eine zu viel: zurueck, und bis zum naechsten Versuch viel laenger warten
      if (regel) { this.probe = { m, dpr: this.dpr, halb: this.halb }; if (this.dpr > MIN) this.stelle(this.dpr * STUFE * STUFE); else this.kappe = true, this.probe = null; return; }
      if (this.dpr > MIN) this.stelle(this.dpr * STUFE); else if (m > 30) this.stelle(this.dpr, true); return;
    }
    if (this.hoch && ++this.haelt > 3) this.hoch = false; if (m > 20 || ++this.gut < this.geduld) return; this.gut = 0; if (!this.halb && this.dpr >= this.max) return; this.hoch = true; this.haelt = 0; if (this.halb) this.stelle(this.dpr, false); else this.stelle(this.dpr / STUFE);
  }
}
