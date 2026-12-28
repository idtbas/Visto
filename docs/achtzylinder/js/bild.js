// Zeichnung: oben Draufsicht, unten Seitenansicht. Maße in Metern, Ursprung in Wagenmitte am Boden, x nach vorn, y nach links, z nach oben
const seite = b => b ? 1 : -1; // Zylinder 1-4 rechts, 5-8 links
export const ROHRE = []; { // Reihenfolge wie in kern/motor.c
  const paar = [0, 1, 0, 1, 0, 0, 1, 1], px = [1.10, 1.02], py = [.38, .47];
  for (let k = 0; k < 8; k++) { const s = seite(k > 3), x = 1.70 - .09*(k % 4) - (k > 3 ? .02 : 0), q = paar[k]; ROHRE.push({ d: .04, w: [[x, .20*s, .55], [x - .05, .34*s, .42], [px[q], py[q]*s, .30]] }); }
  for (let k = 0; k < 4; k++) { const s = seite(k > 1), q = k % 2; ROHRE.push({ d: .048, w: [[px[q], py[q]*s, .30], [.80, .42*s, .27]] }); }
  for (let b = 0; b < 2; b++) { const s = seite(b), g = (d, ...w) => ROHRE.push({ d, w: w.map(([x, y, z = .24]) => [x, y*s, z]) });
    g(.062, [.80, .42, .27], [.68, .42]); g(.098, [.68, .42], [.59, .42]); g(.062, [.59, .42], [.27, .24]); g(.108, [.27, .24], [.14, .24]); g(.062, [.14, .24], [-.46, .20]); g(.16, [-.46, .20], [-.94, .20]);
    g(.062, [-.94, .20], [-1.15, .22], [-1.35, .42, .36], [-1.80, .56, .34]); g(.20, [-1.80, .51, .34], [-2.10, .51, .32]); g(.054, [-2.10, .50, .32], [-2.32, .50, .32]); g(.057, [-1.80, .60, .34], [-2.32, .60, .32]); }
}
export const ENDROHRE = [[-2.32, -.55, .32], [-2.32, .55, .32]];
const OBEN = [[-2.22, 0], [-2.22, .70], [-2.05, .86], [-1.2, .91], [1.2, .91], [1.9, .86], [2.18, .66], [2.27, 0]];
const PROFIL = [[-2.14, .24], [-2.24, .42], [-2.24, .86], [-2.12, 1.00], [-1.62, 1.05], [-.82, 1.38], [-.15, 1.43], [.30, 1.38], [1.02, 1.00], [1.80, .90], [2.18, .74], [2.27, .50], [2.20, .22]];
const FENSTER = [[-1.42, 1.04], [-.78, 1.32], [-.15, 1.37], [.27, 1.32], [.86, 1.02]];

export class Bild {
  constructor(cv, S) { this.cv = cv; this.c = cv.getContext('2d'); this.S = S; this.auto = 0; this.huelle = null; this.mitte = [S.mx, S.my, S.mz]; new ResizeObserver(() => this.groesse()).observe(cv); this.farben(); this.groesse(); }
  farben() { const g = getComputedStyle(document.documentElement); this.f = {}; for (const k of ['grund', 'strich', 'wagen', 'kante', 'glas', 'tinte', 'tinte2', 'rot', 'blau', 'mik', 'flaeche']) this.f[k] = g.getPropertyValue('--' + k).trim(); this.schrift = g.getPropertyValue('--schrift'); this.neu = true; }
  groesse() { const r = Math.min(devicePixelRatio || 1, 2), b = this.cv.getBoundingClientRect(); if (!b.width) return; this.w = b.width; this.h = b.height; this.cv.width = Math.round(b.width*r); this.cv.height = Math.round(b.height*r); this.r = r; this.hO = Math.round(this.h*.60); this.neu = true; }
  masse(dt) { // Ausschnitt weich nachführen
    const S = this.S, z = S.zoom, breit = z === 'nah' ? 1.5 : z === 'weit' ? 62 : 11.6, s = z === 'wagen' ? Math.min(this.w/breit, (this.h - this.hO - 50)/1.95) : this.w/breit, ziel = z === 'nah' ? [S.mx, S.my, S.mz] : z === 'weit' ? [0, 0, 0] : S.strasse ? [S.mx, S.my*.5, 0] : [-1.9, 0, 0];
    if (!this.s) { this.s = s; this.mitte = ziel; } const k = 1 - Math.exp(-dt*9), alt = this.s; this.s *= Math.pow(s/this.s, k); if (!this.zieht) for (let i = 0; i < 3; i++) this.mitte[i] += (ziel[i] - this.mitte[i])*k;
    this.zO = z === 'nah' ? this.mitte[2] : null; return Math.abs(this.s/alt - 1) > 1e-4 || Math.abs(this.mitte[0] - ziel[0]) + Math.abs(this.mitte[1] - ziel[1]) + Math.abs(this.mitte[2] - ziel[2]) > 1e-3;
  }
  X(x) { return this.w/2 + (x - this.mitte[0])*this.s; } Y(y) { return this.hO/2 + 14 - (y - this.mitte[1])*this.s; }
  boden() { const u = this.h - Math.min(46, this.h*.12), m = this.hO + (this.h - this.hO)/2 + this.mitte[2]*this.s; return Math.max(u, this.S.zoom === 'nah' ? m : u); } ZY(z) { return this.boden() - z*this.s; }
  vonOben(px, py) { return [this.mitte[0] + (px - this.w/2)/this.s, this.mitte[1] - (py - this.hO/2 - 14)/this.s]; } vonSeite(px, py) { return [this.mitte[0] + (px - this.w/2)/this.s, (this.boden() - py)/this.s]; }
  griff() { const a = this.S.dreh*Math.PI/180, l = 46 + Math.max(0, this.s*.09 - 10); return [this.X(this.S.mx) + Math.cos(a)*l, this.Y(this.S.my) - Math.sin(a)*l]; }
  wellen(d, rohre, echt) { // je Rohr einige Abschnitte: laufende Druckwelle in Zeitlupe, sonst Stärke der Wellen
    this.echt = echt; const p = d.p; this.huelle ??= ROHRE.map(() => new Float32Array(12)); this.wert ??= ROHRE.map(() => new Float32Array(12));
    ROHRE.forEach((_, i) => { const s = rohre[2*i], n = rohre[2*i + 1]; let m = 0; for (let k = 0; k < n; k++) m += p[s + k]; m /= n;
      for (let j = 0; j < 12; j++) { const x = p[s + Math.min(n - 1, Math.floor((j + .5)*n/12))] - 101325, h = this.huelle[i]; h[j] += (Math.abs(x) - h[j])*(Math.abs(x) > h[j] ? .25 : .05); const a = echt ? Math.abs(x) : h[j], t = Math.min(1, Math.max(0, Math.log10(Math.max(a, 1)/150)/2.6)); this.wert[i][j] = echt && x < 0 ? -t : t; } });
    this.neu = true;
  }
  zeichne(dt) {
    if (this.masse(dt)) this.neu = true; if (!this.neu || !this.w) return; this.neu = false;
    const { c, f, S, w, h, hO } = this, wx = S.strasse ? this.auto : 0; c.setTransform(this.r, 0, 0, this.r, 0, 0); c.fillStyle = f.grund; c.fillRect(0, 0, w, h);
    const rast = S.zoom === 'nah' ? .1 : S.zoom === 'weit' ? 10 : 1; c.lineWidth = 1; c.strokeStyle = f.strich; c.beginPath(); const x0 = Math.ceil((this.mitte[0] - w/2/this.s)/rast), x1 = (this.mitte[0] + w/2/this.s)/rast; for (let i = x0; i <= x1; i++) { const x = Math.round(this.X(i*rast)) + .5; c.moveTo(x, 0); c.lineTo(x, h); }
    c.save(); const y0 = this.vonOben(0, hO)[1], y1 = this.vonOben(0, 0)[1]; for (let i = Math.ceil(y0/rast); i*rast <= y1; i++) { const y = Math.round(this.Y(i*rast)) + .5; c.moveTo(0, y); c.lineTo(w, y); } const bo = this.boden(); for (let i = 1; bo - i*rast*this.s > hO; i++) { const y = Math.round(bo - i*rast*this.s) + .5; c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
    // Draufsicht
    c.beginPath(); c.rect(0, 0, w, hO); c.clip(); const wand = S.raum === 1 ? 9.5 : S.raum === 2 ? 4.6 : 0; if (wand) { c.fillStyle = f.kante; for (const s of [1, -1]) { const y = this.Y(s*wand); s > 0 ? c.fillRect(0, 0, w, Math.max(0, y)) : c.fillRect(0, y, w, Math.max(0, hO - y)); } }
    this.form([...OBEN, ...OBEN.slice().reverse().map(([x, y]) => [x, -y])].map(([x, y]) => [this.X(x + wx), this.Y(y)]), f.wagen, f.kante, .16);
    this.form([[.98, .74], [.42, .60], [.42, -.60], [.98, -.74]].map(([x, y]) => [this.X(x + wx), this.Y(y)]), f.glas, null, .05); this.form([[-.92, .58], [-1.50, .66], [-1.50, -.66], [-.92, -.58]].map(([x, y]) => [this.X(x + wx), this.Y(y)]), f.glas, null, .05);
    c.fillStyle = f.kante; c.globalAlpha = .35; for (const s of [1, -1]) for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(this.X(1.70 - .09*k - (s > 0 ? .02 : 0) + wx), this.Y(.12*s), .04*this.s, 0, 7); c.fill(); } c.globalAlpha = 1;
    this.rohre((x, y) => [this.X(x + wx), this.Y(y)]); this.abstand(wx, true); this.mikro(this.X(S.mx), this.Y(S.my), true); c.restore();
    // Seitenansicht
    c.save(); c.beginPath(); c.rect(0, hO, w, h - hO); c.clip(); c.fillStyle = f.kante; c.globalAlpha = .45; c.fillRect(0, bo, w, h - bo); c.globalAlpha = 1;
    this.form(PROFIL.map(([x, z]) => [this.X(x + wx), this.ZY(z)]), f.wagen, f.kante, .12); this.form(FENSTER.map(([x, z]) => [this.X(x + wx), this.ZY(z)]), f.glas, null, .05);
    for (const x of [1.42, -1.23]) { c.beginPath(); c.arc(this.X(x + wx), this.ZY(.33), .33*this.s, 0, 7); c.fillStyle = f.tinte2; c.fill(); c.beginPath(); c.arc(this.X(x + wx), this.ZY(.33), .21*this.s, 0, 7); c.fillStyle = f.wagen; c.fill(); }
    this.rohre((x, y, z) => [this.X(x + wx), this.ZY(z)], true); this.abstand(wx, false); this.mikro(this.X(S.mx), this.ZY(S.mz), false); c.restore();
    c.fillStyle = f.tinte; c.fillRect(0, hO - 1, w, 1.5); c.font = '500 15px ' + this.schrift; c.fillStyle = f.tinte2; c.textAlign = 'right'; c.fillText('von oben', w - 12, hO - 10); c.fillText('von der Seite', w - 12, hO + 21);
  }
  form(p, fuell, rand, rund) { const c = this.c, r = rund*this.s; c.beginPath(); const n = p.length, m = (a, b) => [(a[0] + b[0])/2, (a[1] + b[1])/2]; c.moveTo(...m(p[n-1], p[0])); for (let i = 0; i < n; i++) c.arcTo(...p[i], ...m(p[i], p[(i+1) % n]), r); c.closePath(); c.fillStyle = fuell; c.fill(); if (rand) { c.strokeStyle = rand; c.lineWidth = 1.5; c.stroke(); } }
  rohre(P, seite_) {
    const c = this.c; c.lineCap = 'butt'; c.lineJoin = 'round';
    ROHRE.forEach((q, i) => { if (seite_ && !(i > 21 || (i > 3 && i < 8) || i === 10 || i === 11)) return; const w = q.w.map(a => P(...a)), l = [0]; for (let k = 1; k < w.length; k++) l.push(l[k-1] + Math.hypot(w[k][0] - w[k-1][0], w[k][1] - w[k-1][1])); const L = l.at(-1) || 1, d = Math.max(q.d*this.s, 2.5);
      const an = t => { let k = 1; while (k < l.length - 1 && l[k] < t*L) k++; const a = (t*L - l[k-1])/((l[k] - l[k-1]) || 1); return [w[k-1][0] + (w[k][0] - w[k-1][0])*a, w[k-1][1] + (w[k][1] - w[k-1][1])*a]; };
      c.lineWidth = d + 2; c.strokeStyle = this.f.kante; c.beginPath(); c.moveTo(...w[0]); for (const x of w) c.lineTo(...x); c.stroke(); const n = L < 14 ? 3 : 12;
      for (let j = 0; j < n; j++) { const v = this.wert ? this.wert[i][Math.floor((j + .5)*12/n)] : 0; c.strokeStyle = `color-mix(in srgb, ${v < 0 ? this.f.blau : this.f.rot} ${Math.round(Math.abs(v)*100)}%, ${this.f.flaeche})`; c.lineWidth = d; c.beginPath(); c.moveTo(...an(j/n)); c.lineTo(...an(Math.min(1, (j + 1.15)/n))); c.stroke(); } });
  }
  naechstes(wx = 0) { const S = this.S; let b = null; for (const e of ENDROHRE) { const d = Math.hypot(S.mx - e[0] - wx, S.my - e[1], S.mz - e[2]); if (!b || d < b.d) b = { d, e }; } return b; }
  abstand(wx, oben) { const c = this.c, S = this.S, { e } = this.naechstes(wx), a = [this.X(S.mx), oben ? this.Y(S.my) : this.ZY(S.mz)], b = [this.X(e[0] + wx), oben ? this.Y(e[1]) : this.ZY(e[2])]; c.strokeStyle = this.f.tinte; c.lineWidth = 1; c.globalAlpha = .55; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
  mikro(x, y, oben) {
    const { c, f, S } = this, r = Math.max(11, .0875*this.s), a = -S.dreh*Math.PI/180; c.save();
    if (oben) { const [gx, gy] = this.griff(); c.strokeStyle = f.mik; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + Math.cos(a)*r, y + Math.sin(a)*r); c.lineTo(gx, gy); c.stroke(); c.beginPath(); c.arc(gx, gy, 8, 0, 7); c.fillStyle = f.flaeche; c.fill(); c.stroke(); }
    c.translate(x, y); c.fillStyle = f.mik; c.strokeStyle = f.flaeche; c.lineWidth = 2; if (oben) c.rotate(a);
    if (S.typ === 0) { c.beginPath(); if (oben) { c.moveTo(r*.93, -r*.28); c.lineTo(r*1.28, 0); c.lineTo(r*.93, r*.28); } c.arc(0, 0, r, .3, 6.0); c.closePath(); c.fill(); c.stroke(); if (oben) for (const s of [1, -1]) { c.beginPath(); c.ellipse(-r*.05, s*r*1.05, r*.26, r*.17, 0, 0, 7); c.fill(); } }
    else if (S.typ === 1) { for (const s of oben ? [1, -1] : [1]) { c.save(); c.translate(0, s*r*(oben ? .75 : 0)); c.rotate(oben ? s*.96 : 0); c.beginPath(); c.roundRect(-r*1.3, -r*.33, r*1.9, r*.66, r*.3); c.fill(); c.stroke(); c.restore(); } }
    else { c.beginPath(); oben ? c.roundRect(-r*.35, -r*.95, r*.7, r*1.9, 3) : c.roundRect(-r*.35, -r*.8, r*.7, r*1.6, 3); c.fill(); c.stroke(); }
    c.restore();
  }
}
