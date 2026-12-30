// Motororgel: Der Prüfstand hält genau die Drehzahl, bei der die Zündungen einen Ton ergeben. Töne in Halbtönen über dem tiefsten C, Dauer in Schlägen
const f = s => s.trim().split(/\s+/).map(x => { const [n, d = 1] = x.split(':'); return [n === '-' ? null : +n, +d]; });
export const LIEDER = [
  { name: 'Freude schöner Götterfunken', tempo: 138, noten: f('4 4 5 7 7 5 4 2 0 0 2 4 4:1.5 2:.5 2:2 4 4 5 7 7 5 4 2 0 0 2 4 2:1.5 0:.5 0:2') },
  { name: 'Für Elise', tempo: 132, noten: f('16:.5 15:.5 16:.5 15:.5 16:.5 11:.5 14:.5 12:.5 9:1.5 0:.5 4:.5 9:.5 11:1.5 4:.5 8:.5 11:.5 12:1.5 4:.5 16:.5 15:.5 16:.5 15:.5 16:.5 11:.5 14:.5 12:.5 9:1.5 0:.5 4:.5 9:.5 11:1.5 4:.5 12:.5 11:.5 9:2') },
  { name: 'Alle meine Entchen', tempo: 150, noten: f('0 2 4 5 7:2 7:2 9 9 9 9 7:3 -:1 9 9 9 9 7:3 -:1 5 5 5 5 4:2 4:2 2 2 2 2 0:3') },
  { name: 'Nehmt Abschied, Brüder', tempo: 104, noten: f('0 5:1.5 5:.5 5 9 7:1.5 5:.5 7 9 5:1.5 5:.5 9 12 14:3 14 12:1.5 9:.5 9 5 7:1.5 5:.5 7 9 5:1.5 2:.5 2 0 5:3') } ];
const WEISS = [0, 2, 4, 5, 7, 9, 11, 12], SCHWARZ = [1, 3, 6, 8, 10];
export class Orgel {
  constructor({ ton, stand }) { this.ton = ton; this.stand = stand; this.lied = -1; this.z = 0; }
  stimme(e, S) { // höchster Ton knapp unter der Höchstdrehzahl
    if (e.strom) { this.n = f0 => f0; this.fmax = 1060; this.leer = 110; this.basis = this.grund(12); return; } // Der Elektromotor steht still und singt den Ton selbst
    const phi = (e.folgen[S.kurbel] || e.folgen[0]).phi, z = new Set(phi.map(p => Math.round(p % 720))).size, oben = Math.min(S.grenze, e.daten.rot)*.965; this.n = f0 => f0*120/z; const fmax = oben*z/120; this.fmax = fmax; this.leer = e.daten.leer*1.05*z/120; this.basis = this.grund(12);
  }
  grund(hoch) { const m = Math.floor(12*Math.log2(this.fmax/440)) - hoch; return 440*2**(m/12); } // im Kammerton-Raster
  html() { return WEISS.map((n, i) => `<button class="w" data-n="${n}" style="grid-column:${i*2 + 1}/span 2" aria-label="Taste ${['C', 'D', 'E', 'F', 'G', 'A', 'H', 'hohes C'][i]}"></button>`).join('') + SCHWARZ.map(n => `<button class="s" data-n="${n}" style="grid-column:${{ 1: 2, 3: 4, 6: 8, 8: 10, 10: 12 }[n]}/span 2" aria-label="Taste ${{ 1: 'Cis', 3: 'Dis', 6: 'Fis', 8: 'Gis', 10: 'B' }[n]}"></button>`).join(''); }
  licht(n) { document.querySelectorAll('#tasten button').forEach(b => b.classList.toggle('an', n !== null && +b.dataset.n === (n > 12 ? n - 12 : n))); }
  spielton(n, basis) { this.jetzt = n; this.licht(n); if (n === null) this.ton(null); else { let fr = basis*2**(n/12); while (fr < this.leer) fr *= 2; this.ton(this.n(fr)); } }
  druecke(n) { if (n !== this.jetzt) this.spielton(n, this.basis); } los() { this.spielton(null); }
  halt() { clearTimeout(this.z); if (this.lied >= 0) { this.lied = -1; this.spielton(null); this.stand(); } }
  spiele(i) { this.halt(); const { noten, tempo } = LIEDER[i], basis = this.grund(Math.max(...noten.map(q => q[0] ?? 0))), s = 60000/tempo; this.lied = i; this.stand(); let k = 0, t = performance.now() + 250; const weiter = () => { if (k >= noten.length) { this.halt(); return; } const [n, d] = noten[k++]; this.spielton(n, basis); t += d*s; const kurz = Math.min(70, d*s*.18); this.z = setTimeout(() => { if (n !== null) this.ton(null); this.z = setTimeout(weiter, Math.max(0, t - performance.now())); }, Math.max(0, t - performance.now() - kurz)); }; this.z = setTimeout(weiter, 250); }
}
