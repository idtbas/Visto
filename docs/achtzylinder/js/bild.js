// Zeichnung: oben Draufsicht, unten Seitenansicht. Maße in Metern, Ursprung in Fahrzeugmitte am Boden, x nach vorn, y nach links, z nach oben. Auf der Rennstrecke nur die Draufsicht
import { pfad } from './strecke.js';
export class Bild {
  constructor(cv, S, e, P) { this.cv = cv; this.c = cv.getContext('2d'); this.S = S; this.auto = 0; this.bahnOrt = [0, 0, 0]; this.flamme = [0, 0]; this.baue(e, P); this.mitte = [S.mx, S.my, S.mz]; new ResizeObserver(() => this.groesse()).observe(cv); this.farben(); this.groesse(); }
  farben() { const g = getComputedStyle(document.documentElement); this.f = {}; for (const k of ['grund', 'strich', 'wagen', 'kante', 'glas', 'tinte', 'tinte2', 'rot', 'blau', 'mik', 'flaeche']) this.f[k] = g.getPropertyValue('--' + k).trim(); this.schrift = g.getPropertyValue('--schrift'); this.neu = true; }
  groesse() { const r = Math.min(devicePixelRatio || 1, 2), b = this.cv.getBoundingClientRect(); if (!b.width) return; this.w = b.width; this.h = b.height; this.cv.width = Math.round(b.width*r); this.cv.height = Math.round(b.height*r); this.r = r; this.neu = true; }
  get kurs() { return this.S.bahn && this.S.strasse && this.S.modus === 1; } // Mikrofon steht an der Strecke
  get hO() { return this.kurs ? this.h : Math.round(this.h*.60); }
  masse(dt) { // Ausschnitt weich nachführen
    const S = this.S, z = S.zoom, k_ = this.kurs, rad = this.W.rad2, fern = k_ && z === 'weit', breit = z === 'nah' ? 1.5 : z === 'weit' ? 62 : rad ? 8.4 : 11.6, s = fern ? S.bahn === 2 ? this.w/440 : Math.min(this.w/500, this.h/285) : z === 'wagen' ? k_ ? this.w/24 : Math.min(this.w/breit, (this.h - this.hO - 50)/1.95) : this.w/breit;
    const ziel = z === 'nah' ? [S.mx, S.my, S.mz] : fern ? S.bahn === 2 ? [200, 0, 0] : [-3, 10, 0] : k_ ? [this.bahnOrt[0], this.bahnOrt[1], 0] : z === 'weit' ? [0, 0, 0] : S.strasse ? [S.mx, S.my*.5, 0] : [rad ? -1.5 : -1.9, 0, 0];
    if (!this.s) { this.s = s; this.mitte = ziel; } const k = 1 - Math.exp(-dt*9), kf = k_ && z === 'wagen' && Math.hypot(ziel[0] - this.mitte[0], ziel[1] - this.mitte[1]) < 12 ? 1 : k, alt = this.s; this.s *= Math.pow(s/this.s, k); if (!this.zieht) for (let i = 0; i < 3; i++) this.mitte[i] += (ziel[i] - this.mitte[i])*kf;
    return Math.abs(this.s/alt - 1) > 1e-4 || Math.abs(this.mitte[0] - ziel[0]) + Math.abs(this.mitte[1] - ziel[1]) + Math.abs(this.mitte[2] - ziel[2]) > 1e-3;
  }
  X(x) { return this.w/2 + (x - this.mitte[0])*this.s; } Y(y) { return this.hO/2 + 14 - (y - this.mitte[1])*this.s; }
  boden() { const u = this.h - Math.min(46, this.h*.12), m = this.hO + (this.h - this.hO)/2 + this.mitte[2]*this.s; return Math.max(u, this.S.zoom === 'nah' ? m : u); } ZY(z) { return this.boden() - z*this.s; }
  vonOben(px, py) { return [this.mitte[0] + (px - this.w/2)/this.s, this.mitte[1] - (py - this.hO/2 - 14)/this.s]; } vonSeite(px, py) { return [this.mitte[0] + (px - this.w/2)/this.s, (this.boden() - py)/this.s]; }
  griff() { const a = this.S.dreh*Math.PI/180, l = 46 + Math.max(0, this.s*.09 - 10); return [this.X(this.S.mx) + Math.cos(a)*l, this.Y(this.S.my) - Math.sin(a)*l]; }
  baue(e, P) { this.e = e; this.W = e.wagen; this.P = P; this.plan = P.rohre; this.wert = this.huelle = this.grund = null; this.neu = true; }
  welt(x, y) { // vom Fahrzeug in die Welt
    if (this.kurs) { const [bx, by, bw] = this.bahnOrt, c = Math.cos(bw*Math.PI/180), s = Math.sin(bw*Math.PI/180); return [bx + x*c - y*s, by + x*s + y*c]; } return [x + (this.S.strasse && !this.S.bahn ? this.auto : 0), y]; }
  wellen(d, rohre, echt) { // je Rohr einige Abschnitte: laufende Druckwelle in Zeitlupe, sonst Stärke der Wellen
    const p = d.p; if (rohre.length < 2*this.plan.length) return; this.huelle ??= this.plan.map(() => new Float32Array(12)); this.wert ??= this.plan.map(() => new Float32Array(12)); const lader = this.S.aufl === 2; this.grund ??= this.plan.map(() => lader ? 0 : 101325);
    this.plan.forEach((_, i) => { const s = rohre[2*i], n = rohre[2*i + 1]; if (lader) { let m = 0; for (let k = 0; k < n; k++) m += p[s + k]; m /= n; this.grund[i] = this.grund[i] ? this.grund[i] + (m - this.grund[i])*.03 : m; } // vor der Turbine herrscht ständig Überdruck, gezeigt wird die Welle darauf
      for (let j = 0; j < 12; j++) { const x = p[s + Math.min(n - 1, Math.floor((j + .5)*n/12))] - this.grund[i], h = this.huelle[i]; h[j] += (Math.abs(x) - h[j])*(Math.abs(x) > h[j] ? .25 : .05); const a = echt ? Math.abs(x) : h[j], t = Math.min(1, Math.max(0, Math.log10(Math.max(a, 1)/150)/2.6)); this.wert[i][j] = echt && x < 0 ? -t : t; } });
    this.neu = true;
  }
  zeichne(dt) {
    if (!this.w) return; if (this.masse(dt)) this.neu = true; if (!this.neu) return; this.neu = false;
    const { c, f, S, w, h, hO, W, kurs } = this, O = (x, y) => { const q = this.welt(x, y); return [this.X(q[0]), this.Y(q[1])]; }, wx = this.welt(0, 0)[0], quer = a => [...a, ...a.slice().reverse().map(([x, y]) => [x, -y])].map(q => O(...q)); c.setTransform(this.r, 0, 0, this.r, 0, 0); c.fillStyle = f.grund; c.fillRect(0, 0, w, h);
    const rast = S.zoom === 'nah' ? .1 : S.zoom === 'weit' ? kurs ? 50 : 10 : 1; c.lineWidth = 1; c.strokeStyle = f.strich; c.beginPath(); const x0 = Math.ceil((this.mitte[0] - w/2/this.s)/rast), x1 = (this.mitte[0] + w/2/this.s)/rast; for (let i = x0; i <= x1; i++) { const x = Math.round(this.X(i*rast)) + .5; c.moveTo(x, 0); c.lineTo(x, h); }
    c.save(); const y0 = this.vonOben(0, hO)[1], y1 = this.vonOben(0, 0)[1]; for (let i = Math.ceil(y0/rast); i*rast <= y1; i++) { const y = Math.round(this.Y(i*rast)) + .5; c.moveTo(0, y); c.lineTo(w, y); } const bo = this.boden(); if (!kurs) for (let i = 1; bo - i*rast*this.s > hO; i++) { const y = Math.round(bo - i*rast*this.s) + .5; c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
    // Draufsicht
    c.beginPath(); c.rect(0, 0, w, hO); c.clip(); if (kurs) this.strecke(); const wand = S.raum === 1 ? 9.5 : S.raum === 2 ? 4.6 : 0; if (wand) { c.fillStyle = f.kante; for (const s of [1, -1]) { const y = this.Y(s*wand); s > 0 ? c.fillRect(0, 0, w, Math.max(0, y)) : c.fillRect(0, y, w, Math.max(0, hO - y)); } } else if (S.raum === 3) { c.fillStyle = f.kante; c.fillRect(0, 0, w, Math.max(0, this.Y(7))); c.fillRect(0, 0, Math.max(0, this.X(-8)), hO); }
    if (this.s < 4) { const [x, y] = O(0, 0), a = -(kurs ? this.bahnOrt[2] : 0)*Math.PI/180; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = f.rot; c.strokeStyle = f.flaeche; c.lineWidth = 2; c.beginPath(); c.moveTo(13, 0); c.lineTo(-9, 8); c.lineTo(-5, 0); c.lineTo(-9, -8); c.closePath(); c.fill(); c.stroke(); c.restore(); } // aus der Ferne nur ein Pfeil
    else {
      const rad = (x, y, b, r) => this.form([[x - r, y - b], [x + r, y - b], [x + r, y + b], [x - r, y + b]].map(q => O(...q)), f.tinte2, null, .04); if (W.rad2) W.achsen.forEach((x, i) => rad(x, 0, W.breite[i], W.rad)); else if (W.frei) W.achsen.forEach((x, i) => { for (const s of [1, -1]) rad(x, s*W.spur[i], i ? .15 : .09, i ? W.radH : W.rad); });
      for (const t of W.teile || []) if (t.o) this.linie(t.o.map(q => O(...q)), t.b); this.form(quer(W.oben), f.wagen, f.kante, W.rad2 ? .05 : .16); if (W.motor?.o) this.form(quer(W.motor.o), f.glas, f.kante, .03);
      if (W.vorn) this.form(quer(W.vorn), f.glas, null, .05); if (W.hinten) this.form(quer(W.hinten), f.glas, null, .05);
      if (this.e.strom) this.antrieb((x, y) => O(x, y));
      c.fillStyle = f.kante; c.globalAlpha = .4; const S_ = this.e.block; for (const q of this.plan.slice(0, this.e.zyl.n)) { const p = q.w[0], [x, y] = O(p[0] + (W.rad2 ? -.06 : 0), p[1]*(W.rad2 ? 1 : .62) + S_[1]); c.beginPath(); c.arc(x, y, this.e.zyl.bohr*.48*this.s, 0, 7); c.fill(); } c.globalAlpha = 1;
      this.rohre(O); this.flammen(O, false); }
    if (this.s >= 4 || S.zoom !== 'weit') this.abstand(true); this.mikro(this.X(S.mx), this.Y(S.my), true); c.restore(); c.font = '500 15px ' + this.schrift; c.fillStyle = f.tinte2; c.textAlign = 'right'; if (kurs) return;
    // Seitenansicht
    const Q = (x, z) => [this.X(x + wx), this.ZY(z)]; c.save(); c.beginPath(); c.rect(0, hO, w, h - hO); c.clip(); c.fillStyle = f.kante; c.globalAlpha = .45; c.fillRect(0, bo, w, h - bo); if (S.raum === 3) { c.fillRect(0, hO, w, Math.max(0, this.ZY(2.7) - hO)); c.fillRect(0, hO, Math.max(0, this.X(-8)), h - hO); } c.globalAlpha = 1;
    const reifen = () => W.achsen.forEach((x, i) => { const r = i && W.radH || W.rad; c.beginPath(); c.arc(...Q(x, r), r*this.s, 0, 7); c.fillStyle = f.tinte2; c.fill(); c.beginPath(); c.arc(...Q(x, r), r*(W.rad2 ? .74 : .64)*this.s, 0, 7); c.fillStyle = W.rad2 ? f.grund : f.wagen; c.fill(); });
    if (W.rad2) reifen(); for (const t of W.teile || []) if (t.z) this.linie(t.z.map(q => Q(...q)), t.b); if (W.motor) this.form(W.motor.z.map(q => Q(...q)), f.glas, f.kante, .03); this.form(W.profil.map(q => Q(...q)), f.wagen, f.kante, W.rad2 ? .05 : .12); if (W.fenster) this.form(W.fenster.map(q => Q(...q)), f.glas, null, .05); if (!W.rad2) reifen(); if (this.e.strom) this.antrieb((x, y, z) => Q(x, z), true);
    this.rohre((x, y, z) => Q(x, z), true); this.flammen((x, y, z) => Q(x, z), true); this.abstand(false); this.mikro(this.X(S.mx), this.ZY(S.mz), false); c.restore();
    c.fillStyle = f.tinte; c.fillRect(0, hO - 1, w, 1.5); c.fillStyle = f.tinte2; c.textAlign = 'right'; c.fillText('von oben', w - 12, hO - 10); c.fillText('von der Seite', w - 12, hO + 21);
  }
  antrieb(P, seite_) { // elektrisch: Akku im Boden, Motor an der Achse
    const { c, f, e } = this, kiste = (x0, x1, y0, y1, z0, z1, fuell, r) => this.form((seite_ ? [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]] : [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]).map(q => P(...q)), fuell, f.kante, r); c.globalAlpha = .8; kiste(-.72, 1.02, -.66, .66, .17, .29, f.glas, .03);
    for (const [x, , z] of e.allrad ? [e.block, e.front] : [e.block]) { kiste(x - .13, x + .13, -.30, .12, z - .13, z + .13, f.tinte2, .06); kiste(x - .20, x + .20, .12, .24, z - .12, z + .10, f.kante, .04); } c.globalAlpha = 1; }
  strecke() { // Asphaltband
    const { c, f, S } = this, zug = b => { c.lineWidth = Math.max(b*this.s, b > 9 ? 9 : 6); c.stroke(); }; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath(); if (S.bahn === 2) { c.moveTo(this.X(-30), this.Y(0)); c.lineTo(this.X(900), this.Y(0)); } else { pfad.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](this.X(q[0]), this.Y(q[1]))); c.closePath(); }
    c.strokeStyle = f.kante; zug(10.6); c.strokeStyle = f.glas; zug(9.4); c.strokeStyle = f.tinte; for (const x of S.bahn === 2 ? [2.2, 100, 200, 300, 404.5] : [30]) { const y = S.bahn === 2 ? 0 : -97; c.lineWidth = x === 404.5 || x < 50 ? 3 : 1; c.beginPath(); c.moveTo(this.X(x), this.Y(y - 5.2)); c.lineTo(this.X(x), this.Y(y + 5.2)); c.stroke(); }
  }
  linie(p, b = .04) { const c = this.c; c.strokeStyle = this.f.kante; c.lineWidth = Math.max(1.5, b*this.s); c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.stroke(); }
  form(p, fuell, rand, rund) { const c = this.c, r = rund*this.s; c.beginPath(); const n = p.length, m = (a, b) => [(a[0] + b[0])/2, (a[1] + b[1])/2]; c.moveTo(...m(p[n-1], p[0])); for (let i = 0; i < n; i++) c.arcTo(...p[i], ...m(p[i], p[(i+1) % n]), r); c.closePath(); c.fillStyle = fuell; c.fill(); if (rand) { c.strokeStyle = rand; c.lineWidth = 1.5; c.stroke(); } }
  rohre(P, seite_) {
    const c = this.c; c.lineCap = 'butt'; c.lineJoin = 'round';
    this.plan.forEach((q, i) => { if (seite_ && !q.l) return; const w = q.w.map(a => P(...a)), l = [0]; for (let k = 1; k < w.length; k++) l.push(l[k-1] + Math.hypot(w[k][0] - w[k-1][0], w[k][1] - w[k-1][1])); const L = l.at(-1) || 1, d = Math.max(q.d*this.s, 2.5);
      const an = t => { let k = 1; while (k < l.length - 1 && l[k] < t*L) k++; const a = (t*L - l[k-1])/((l[k] - l[k-1]) || 1); return [w[k-1][0] + (w[k][0] - w[k-1][0])*a, w[k-1][1] + (w[k][1] - w[k-1][1])*a]; };
      c.lineWidth = d + 2; c.strokeStyle = this.f.kante; c.beginPath(); c.moveTo(...w[0]); for (const x of w) c.lineTo(...x); c.stroke(); const n = L < 14 ? 3 : 12;
      for (let j = 0; j < n; j++) { const v = this.wert ? this.wert[i][Math.floor((j + .5)*12/n)] : 0; c.strokeStyle = `color-mix(in srgb, ${v < 0 ? this.f.blau : this.f.rot} ${Math.round(Math.abs(v)*100)}%, ${this.f.flaeche})`; c.lineWidth = d; c.beginPath(); c.moveTo(...an(j/n)); c.lineTo(...an(Math.min(1, (j + 1.15)/n))); c.stroke(); } });
  }
  flammen(P, seite_) { // Gemisch, das erst vor dem Rohr verbrennt
    const c = this.c; for (const b of seite_ && !this.W.rad2 ? [1] : [0, 1]) { const F = this.flamme[b]; if (F < .04) continue; const ort = this.P.ort[b], nach = this.P.strahl[b], l = (.12 + .55*F)*(.8 + .4*Math.random()), br = .05 + .06*F;
      for (const [k, farbe] of [[1, this.f.rot], [.62, '#ff9a2e'], [.34, '#fff3c4']]) { const a = P(...ort), e = P(...ort.map((x, i) => x + nach[i]*l*k)), dx = e[0] - a[0], dy = e[1] - a[1], n = Math.hypot(dx, dy) || 1, w = Math.max(3, br*k*this.s), qx = -dy/n*w, qy = dx/n*w; c.fillStyle = farbe; c.beginPath(); c.moveTo(a[0] + qx*.5, a[1] + qy*.5); c.quadraticCurveTo(a[0] + dx*.5 + qx, a[1] + dy*.5 + qy, ...e); c.quadraticCurveTo(a[0] + dx*.5 - qx, a[1] + dy*.5 - qy, a[0] - qx*.5, a[1] - qy*.5); c.fill(); } }
  }
  naechstes() { const S = this.S; let b = null; for (const e of this.P.ort) { const [x, y] = this.welt(e[0], e[1]), d = Math.hypot(S.mx - x, S.my - y, S.mz - e[2]); if (!b || d < b.d) b = { d, x, y, z: e[2] }; } return b; }
  abstand(oben) { const c = this.c, S = this.S, e = this.naechstes(), a = [this.X(S.mx), oben ? this.Y(S.my) : this.ZY(S.mz)], b = [this.X(e.x), oben ? this.Y(e.y) : this.ZY(e.z)]; c.strokeStyle = this.f.tinte; c.lineWidth = 1; c.globalAlpha = .55; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
  mikro(x, y, oben) {
    const { c, f, S } = this, r = Math.max(11, .0875*this.s), a = -S.dreh*Math.PI/180; c.save();
    if (oben) { const [gx, gy] = this.griff(); c.strokeStyle = f.mik; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + Math.cos(a)*r, y + Math.sin(a)*r); c.lineTo(gx, gy); c.stroke(); c.beginPath(); c.arc(gx, gy, 8, 0, 7); c.fillStyle = f.flaeche; c.fill(); c.stroke(); }
    c.translate(x, y); c.fillStyle = f.mik; c.strokeStyle = f.flaeche; c.lineWidth = 2; if (oben) c.rotate(a);
    if (S.typ === 0 || S.typ === 3) { c.beginPath(); if (oben) { c.moveTo(r*.93, -r*.28); c.lineTo(r*1.28, 0); c.lineTo(r*.93, r*.28); } c.arc(0, 0, r, .3, 6.0); c.closePath(); c.fill(); c.stroke(); if (oben) for (const s of [1, -1]) { c.beginPath(); c.ellipse(-r*.05, s*r*1.05, r*.26, r*.17, 0, 0, 7); c.fill(); } }
    else if (S.typ === 1) { for (const s of oben ? [1, -1] : [1]) { c.save(); c.translate(0, s*r*(oben ? .75 : 0)); c.rotate(oben ? s*.96 : 0); c.beginPath(); c.roundRect(-r*1.3, -r*.33, r*1.9, r*.66, r*.3); c.fill(); c.stroke(); c.restore(); } }
    else { c.beginPath(); oben ? c.roundRect(-r*.35, -r*.95, r*.7, r*1.9, 3) : c.roundRect(-r*.35, -r*.8, r*.7, r*1.6, 3); c.fill(); c.stroke(); }
    c.restore();
  }
}
// kleiner Umriss für die Auswahl
export function umriss(W) { const p = a => a.map(([x, z], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${(1.5 - z).toFixed(2)}`).join('') + 'Z', r = W.achsen.map((x, i) => { const q = i && W.radH || W.rad; return `<circle cx="${x}" cy="${1.5 - q}" r="${q}" class="u-rad"/><circle cx="${x}" cy="${1.5 - q}" r="${q*.64}" class="u-nabe"/>`; }).join(''), t = (W.teile || []).filter(t => t.z).map(t => `<path d="${p(t.z).slice(0, -1)}" class="u-teil"/>`).join(''), k = `<path d="${p(W.profil)}" class="u-kasten"/>${W.fenster ? `<path d="${p(W.fenster)}" class="u-glas"/>` : ''}`, m = W.motor ? `<path d="${p(W.motor.z)}" class="u-motor"/>` : ''; return `<svg viewBox="-2.45 0 4.9 1.52" aria-hidden="true">${W.rad2 ? r + t + m + k : t + m + k + r}</svg>`; }
