// Diagramme auf Canvas: Schaltschrieb, Drehzahlplan, Kennlinien, Motor. Farben kommen aus dem CSS.
import { K, SATZ, WELLEN } from './daten.js';
import { kennlinie } from './wandler.js';
import { VERSATZ } from './motor.js';
import { IG } from './steuerung.js';
const RPM = 30/Math.PI, BAR = 1e5;
export const zahl = (x, n = 0) => (Math.abs(x) < .5*10**-n ? 0 : x).toLocaleString('de-DE', { minimumFractionDigits:n, maximumFractionDigits:n });

export const FB = {}; // Farben
export function farbenLesen(pal) { const c = getComputedStyle(document.documentElement); for (const n of ['flaeche','tinte','tinte2','linie','oel','schrift','bronze']) FB[n] = c.getPropertyValue('--' + n).trim(); FB.w = pal; }

function flaeche(c) { const d = Math.min(3, devicePixelRatio || 1), b = c.clientWidth, h = c.clientHeight; if (!b || !h) return null; if (c.width !== Math.round(b*d) || c.height !== Math.round(h*d)) { c.width = Math.round(b*d); c.height = Math.round(h*d); } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, b, h); x.font = `500 13px ${FB.schrift}`; x.lineJoin = 'round'; x.lineWidth = 1; x.setLineDash([]); x.globalAlpha = 1; return { x, b, h }; }
function stufen(a, b, n = 3) { const s = (b - a)/n, p = 10**Math.floor(Math.log10(s)), q = [1,2,2.5,5,10].find(f => f*p >= s)*p, o = []; for (let v = Math.ceil(a/q - 1e-9)*q; v <= b + 1e-9; v += q) o.push(Math.abs(v) < 1e-9 ? 0 : v); return o; }

// ---------- Messschrieb ----------
export const KAN = ['t','nM','nE','nZ','A','B','C','D','E','WK','Tab','a','gang','Td','Tm'], NKAN = KAN.length, KI = Object.fromEntries(KAN.map((k, i) => [k, i]));
export class Schreiber { // Ringspeicher, alle 2,5 ms ein Satz
  constructor(n = 6000) { this.n = n; this.d = new Float32Array(n*NKAN); this.i = 0; this.voll = 0; }
  nimm(a) { const o = (this.i % this.n)*NKAN, d = this.d, g = a.hyd.g, s = a.tcu.s; d[o] = a.t; d[o+1] = a.v[K.MOT]*RPM; d[o+2] = a.v[K.AN]*RPM; const z = s ? s.nach : a.tcu.gang; d[o+3] = z ? IG[z]*a.v[K.AB]*RPM : NaN; for (let k = 0; k < 6; k++) d[o+4+k] = g[k].p/BAR; d[o+10] = a.TabF; d[o+11] = a.auto.a; d[o+12] = a.tcu.gang; d[o+13] = a.Tdaempf; d[o+14] = a.motor.Tm; this.i++; }
  bereich(t0, t1) { const r = []; for (let q = Math.max(0, this.i - this.n); q < this.i; q++) { const o = (q % this.n)*NKAN; if (this.d[o] >= t0 && this.d[o] <= t1) r.push(this.d.slice(o, o + NKAN)); } return r; }
  letzte(dt) { if (!this.i) return []; const e = this.d[((this.i-1) % this.n)*NKAN], r = []; for (let q = this.i - 1; q >= Math.max(0, this.i - this.n); q--) { const o = (q % this.n)*NKAN; if (this.d[o] < e - dt || this.d[o] > e) break; r.push(this.d.subarray(o, o + NKAN)); } return r.reverse(); }
}
export class Schrieb {
  constructor(c, tip) { this.c = c; this.tip = tip; this.zeiger = null;
    const f = e => { const r = c.getBoundingClientRect(); this.zeiger = e.clientX - r.left; this.zy = e.clientY - r.top; }; c.addEventListener('pointermove', f); c.addEventListener('pointerdown', f); c.addEventListener('pointerleave', () => { this.zeiger = null; tip.hidden = true; }); }
  // z: { saetze, t0, t1, kommt, geht, marken:[{t,name}] }
  male(z) {
    const f = flaeche(this.c); if (!f) return; const { x, b, h } = f, S = z.saetze; if (S.length < 2) return; const sp = b > 620 ? 2 : 1, zl = 4/sp, L = 44, R = 10, U = 22, kopf = 30, fuge = 26, zb = (b - fuge*(sp - 1))/sp, hg = sp > 1 ? [1, 1] : [1.25, 1.15, 1, 1], sum = hg.reduce((q, w) => q + w), nutz = h - U - kopf*zl;
    const XC = (t, c) => c*(zb + fuge) + L + (t - z.t0)/(z.t1 - z.t0)*(zb - L - R), fein = ['A','B','C','D','E','WK'].filter(k => k !== z.kommt && k !== z.geht);
    const maxi = (k, m) => { let q = m; for (const s of S) for (const c of k) if (s[KI[c]] > q) q = s[KI[c]]; return q; }, mini = (k, m) => { let q = m; for (const s of S) for (const c of k) if (s[KI[c]] < q) q = s[KI[c]]; return q; };
    const tafeln = [
      { t:'Drehzahl', e:'1/min', k:[['nZ',FB.tinte2,[4,4],'Zielgang'],['nM',FB.tinte,[],'Motor'],['nE',FB.w[0],[],'Antriebswelle']], a:0, z:Math.max(1500, Math.min(7200, maxi(['nM','nE'], 0)*1.08)) },
      { t:'Öldruck an den Kolben', e:'bar', k:[...fein.map(k => [k,FB.tinte2,[],k,1]), ...(z.geht ? [[z.geht,FB.oel,[5,4],`${z.geht} geht`]] : []), ...(z.kommt ? [[z.kommt,FB.oel,[],`${z.kommt} kommt`]] : [])], a:0, z:Math.max(8, maxi(['A','B','C','D','E','WK'], 0)*1.08) },
      { t:'Moment am Abtrieb', e:'Nm', k:[['Tab',FB.w[7],[],'Abtrieb']], a:Math.min(0, mini(['Tab'], 0)*1.1), z:Math.max(200, maxi(['Tab'], 0)*1.1) },
      { t:'Beschleunigung', e:'m/s²', k:[['a',FB.tinte,[],'Fahrzeug']], a:Math.min(-1, mini(['a'], 0)*1.1), z:Math.max(2, maxi(['a'], 0)*1.1) },
    ];
    const lage = [], ord = sp > 1 ? [[0,0],[0,1],[1,0],[1,1]] : [[0,0],[1,0],[2,0],[3,0]], bez = z.bezug ?? z.t1, ms = z.t1 - z.t0 < 2.5;
    const y0s = []; { let y = 0; for (let i = 0; i < zl; i++) { y += kopf; y0s.push(y); y += nutz*hg[i]/sum; } }
    tafeln.forEach((q, i) => { const [zi, c] = ord[i], y0 = y0s[zi] - 3, H = nutz*hg[zi]/sum, x0 = c*(zb + fuge), re = x0 + zb - R, X = t => XC(t, c), Y = v => y0 + H - (Math.max(q.a, Math.min(q.z, v)) - q.a)/(q.z - q.a)*H; lage.push({ q, y0, H, X, Y, x0, re });
      x.fillStyle = FB.tinte; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `600 14px ${FB.schrift}`; x.fillText(q.t, x0, y0 - 10); const w = x.measureText(q.t).width; x.font = `500 13px ${FB.schrift}`; x.fillStyle = FB.tinte2; x.fillText(q.e, x0 + w + 6, y0 - 10);
      let lx = re; for (const [, col, d, na, leise] of [...q.k].reverse()) { if (leise || q.k.filter(p => !p[4]).length < 2) continue; const lw = x.measureText(na).width; x.fillStyle = FB.tinte2; x.fillText(na, lx - lw, y0 - 10); x.strokeStyle = col; x.lineWidth = 2; x.setLineDash(d.map(v => v*.6)); x.beginPath(); x.moveTo(lx - lw - 18, y0 - 14); x.lineTo(lx - lw - 4, y0 - 14); x.stroke(); lx -= lw + 28; }
      x.setLineDash([]); x.lineWidth = 1; x.textAlign = 'right'; x.textBaseline = 'middle'; for (const v of stufen(q.a, q.z, H > 60 ? 3 : 2)) { const yy = Math.round(Y(v)) + .5; x.strokeStyle = FB.linie; x.beginPath(); x.moveTo(x0 + L, yy); x.lineTo(re, yy); x.stroke(); x.fillStyle = FB.tinte2; x.fillText(zahl(v), x0 + L - 6, yy); }
      x.save(); x.beginPath(); x.rect(x0 + L, y0 - 2, zb - L - R, H + 4); x.clip(); const schritt = Math.max(1, Math.floor(S.length/(zb*1.5)));
      for (const [k, col, d, , leise] of q.k) { const ki = KI[k]; x.strokeStyle = col; x.globalAlpha = leise ? .42 : 1; x.lineWidth = leise ? 1.25 : 2; x.setLineDash(d); x.beginPath(); let auf = false; for (let s = 0; s < S.length; s += schritt) { const v = S[s][ki]; if (!isFinite(v)) { auf = false; continue; } const px = X(S[s][0]), py = Y(v); auf ? x.lineTo(px, py) : x.moveTo(px, py); auf = true; } x.stroke(); }
      x.restore(); x.globalAlpha = 1; x.setLineDash([]);
      if (i === 1) { const e = S[S.length-1], gr = {}; for (const k of ['A','B','C','D','E','WK']) { const v = e[KI[k]]; if (v > 1.2 && k !== z.kommt && k !== z.geht) (gr[Math.round(v*1.4)] ||= []).push(k); } let yv = 1e9; for (const g of Object.keys(gr).sort((p, q) => p - q)) { const yy = Math.min(Y(g/1.4) - 9, yv - 14); yv = yy; x.textAlign = 'right'; x.fillStyle = FB.flaeche; const tx = gr[g].join(' '), tw = x.measureText(tx).width; x.fillRect(re - tw - 4, yy - 7, tw + 6, 14); x.fillStyle = FB.tinte; x.fillText(tx, re - 1, yy); } }
      for (const m of z.marken || []) { const px = Math.round(X(m.t)) + .5; if (px < x0 + L || px > re) continue; x.strokeStyle = FB.tinte2; x.globalAlpha = .55; x.setLineDash([2,3]); x.beginPath(); x.moveTo(px, y0); x.lineTo(px, y0 + H); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
      if (zi === zl - 1) { x.textBaseline = 'top'; x.fillStyle = FB.tinte2; for (const v of stufen(z.t0 - bez, z.t1 - bez, 4)) { const px = X(v + bez); if (px < x0 + L + 8 || px > re - 26) continue; x.textAlign = 'center'; x.fillText(ms ? zahl(v*1000) : zahl(v, 0), px, h - U + 6); } x.textAlign = 'right'; x.fillText(ms ? 'ms' : 's', re + 4, h - U + 6); } });
    // Fadenkreuz über alle Tafeln
    const zc = this.zeiger === null ? 0 : Math.min(sp - 1, Math.floor(this.zeiger/(zb + fuge/2))), zx = this.zeiger - zc*(zb + fuge);
    if (this.zeiger !== null && zx > L && zx < zb - R) {
      const t = z.t0 + (zx - L)/(zb - L - R)*(z.t1 - z.t0); let s = S[0]; for (const q of S) if (Math.abs(q[0] - t) < Math.abs(s[0] - t)) s = q; x.lineWidth = 1;
      for (const { q, y0, H, X, Y } of lage) { const px = X(s[0]); x.strokeStyle = FB.tinte; x.beginPath(); x.moveTo(px, y0); x.lineTo(px, y0 + H); x.stroke(); for (const [k, col, , , leise] of q.k) { if (leise) continue; const v = s[KI[k]]; if (!isFinite(v)) continue; x.fillStyle = FB.flaeche; x.beginPath(); x.arc(px, Y(v), 6, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(px, Y(v), 4, 0, 7); x.fill(); } }
      const zeile = (n, v) => `<tr><td>${n}</td><td>${v}</td></tr>`, k = z.kommt, g = z.geht, px = lage[zc].X(s[0]); this.tip.innerHTML = `<b>${ms ? zahl((s[0]-bez)*1000) + ' ms' : zahl(s[0]-bez, 2) + ' s'}</b><table>` + zeile('Motor', zahl(s[1])) + zeile('Antriebswelle', zahl(s[2])) + (k ? zeile('Druck ' + k, zahl(s[KI[k]], 1) + ' bar') : '') + (g ? zeile('Druck ' + g, zahl(s[KI[g]], 1) + ' bar') : '') + zeile('Abtrieb', zahl(s[KI.Tab]) + ' Nm') + zeile('Beschl.', zahl(s[KI.a], 1) + ' m/s²') + '</table>';
      this.tip.hidden = false; const tb = this.tip.offsetWidth; this.tip.style.transform = `translate(${px + 14 + tb > b ? px - tb - 14 : px + 14}px, ${Math.max(4, Math.min(h - 190, this.zy - 60))}px)`;
    } else this.tip.hidden = true;
  }
}

// ---------- Drehzahlplan: jeder Radsatz ist ein starrer Hebel zwischen Sonne, Steg und Hohlrad ----------
export function hebelplan(c, v, st) {
  const f = flaeche(c); if (!f) return; const { x, b, h } = f, L = 46, R = 6, T = 14, U = 40; let hi = 1000, lo = 0; for (const w of WELLEN) { const n = v[w.k]*RPM; hi = Math.max(hi, n*1.08); lo = Math.min(lo, n*1.08); }
  st.hi = (st.hi ?? hi) + (hi - (st.hi ?? hi))*(hi > (st.hi ?? 0) ? .5 : .04); st.lo = (st.lo ?? lo) + (lo - (st.lo ?? lo))*(lo < (st.lo ?? 0) ? .5 : .04);
  const Y = n => T + (st.hi - n)/(st.hi - st.lo)*(h - T - U), br = (b - L - R)/4;
  x.textBaseline = 'middle'; for (const n of stufen(st.lo, st.hi, 5)) { const y = Math.round(Y(n)) + .5; x.strokeStyle = n === 0 ? FB.tinte2 : FB.linie; x.lineWidth = 1; x.beginPath(); x.moveTo(L, y); x.lineTo(b - R, y); x.stroke(); x.fillStyle = FB.tinte2; x.textAlign = 'right'; x.fillText(zahl(n), L - 6, y); }
  SATZ.forEach((s, i) => { const x0 = L + i*br + 14, x1 = L + (i+1)*br - 12, xc = x0 + (x1 - x0)*s.R/(s.S + s.R), P = [[x0, s.ks, 'S'], [xc, s.kc, 'P'], [x1, s.kr, 'H']];
    x.strokeStyle = FB.linie; x.lineWidth = 1; for (const [px] of P) { x.beginPath(); x.moveTo(px, T); x.lineTo(px, h - U); x.stroke(); }
    x.strokeStyle = FB.tinte; x.lineWidth = 2.5; x.beginPath(); x.moveTo(x0, Y(v[s.ks]*RPM)); x.lineTo(x1, Y(v[s.kr]*RPM)); x.stroke();
    for (const [px, k, n] of P) { const y = Y(v[k]*RPM), wi = WELLEN.findIndex(w => w.k === k); x.fillStyle = FB.flaeche; x.beginPath(); x.arc(px, y, 8, 0, 7); x.fill(); x.fillStyle = FB.w[wi]; x.beginPath(); x.arc(px, y, 6, 0, 7); x.fill(); x.fillStyle = FB.tinte2; x.textAlign = 'center'; x.fillText(n, px, h - U + 12); }
    x.fillStyle = FB.tinte; x.textAlign = 'center'; x.fillText('Satz ' + (i+1), (x0 + x1)/2, h - 9); });
}

// ---------- Wandlerkennfeld mit Betriebspunkt ----------
let KL = null;
export function wandlerbild(c, a, st) {
  const f = flaeche(c); if (!f) return; KL ||= kennlinie(); const { x, b, h } = f, L = 34, R = 8, T = 24, U = 34, X = n => L + n*(b - L - R), Y = m => T + (2 - m)/2*(h - T - U);
  x.textBaseline = 'middle'; for (const m of [0,.5,1,1.5,2]) { const y = Math.round(Y(m)) + .5; x.strokeStyle = FB.linie; x.beginPath(); x.moveTo(L, y); x.lineTo(b - R, y); x.stroke(); x.fillStyle = FB.tinte2; x.textAlign = 'right'; x.fillText(zahl(m, 1), L - 6, y); }
  x.textAlign = 'center'; for (const n of [0,.2,.4,.6,.8,1]) x.fillText(zahl(n, 1), Math.min(X(n), b - 12), h - U + 12); x.fillText('Turbine ÷ Motordrehzahl', (L + b - R)/2, h - 7);
  const linie = (k, col) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); KL.forEach((q, i) => i ? x.lineTo(X(q.nu), Y(q[k])) : x.moveTo(X(q.nu), Y(q[k]))); x.stroke(); }; linie('mu', FB.bronze); linie('eta', FB.tinte);
  x.fillStyle = FB.tinte; x.textAlign = 'left'; x.fillText('Drehmomentverhältnis', X(.03), Y(1.93) - 12); x.textAlign = 'left'; x.fillText('Wirkungsgrad', X(.13), Y(.12));
  const w = a.wandler, nu = Math.max(0, Math.min(1.02, a.v[K.TUR]/Math.max(20, a.v[K.MOT]))), zu = a.tcu.wk === 'zu'; if (!zu && -w.Tp > 4) { const mu = Math.max(0, Math.min(2, w.Tt/-w.Tp)); st.m = (st.m ?? mu) + .25*(mu - (st.m ?? mu)); for (const m of [st.m, Math.min(1, st.m*nu)]) { x.fillStyle = FB.flaeche; x.beginPath(); x.arc(X(nu), Y(m), 7, 0, 7); x.fill(); x.fillStyle = FB.oel; x.beginPath(); x.arc(X(nu), Y(m), 5, 0, 7); x.fill(); } }
}

// ---------- Motor: Zylinderdruck, Kurbelwellenmoment, Drehschwingung vor und hinter dem Dämpfer ----------
const Z360 = VERSATZ.findIndex(v => v === 720); // Zylinder, der im Bild in der Mitte zündet
export class Kurbel { // Ringspeicher in Schrittweite der Simulation
  constructor() { this.n = 1600; this.d = new Float32Array(this.n*6); this.i = 0; }
  nimm(a) { const o = (this.i % this.n)*6, d = this.d, m = a.motor; d[o] = m.phi/2; d[o+1] = m.druck[Z360]; d[o+2] = m.Tmom; d[o+3] = a.v[K.MOT]*RPM; d[o+4] = a.v[K.AN]*RPM; d[o+5] = a.Tdaempf; this.i++; }
  spiel() { // letztes vollständiges Arbeitsspiel, 0–720°
    const r = [], hol = q => (q % this.n)*6, e = this.i - 1; let q = e, z = 0; for (; q > Math.max(1, this.i - this.n); q--) { if (this.d[hol(q)] < this.d[hol(q-1)] - 300) { z++; if (z === 2) break; } if (z === 1) r.push(this.d.subarray(hol(q-1), hol(q-1) + 6)); } return z === 2 ? r.reverse() : null; }
}
export function motorbild(c, kurbel, st) {
  const f = flaeche(c); if (!f) return; const S = kurbel.spiel(); if (!S || S.length < 20) return; const { x, b, h } = f, L = 46, U = 26, kopf = 28, quer = b > 620, zb = quer ? (b - 48)/3 : b, R = 8, H = quer ? h - U - kopf : (h - U - 3*kopf)/3, X = p => L + p/720*(zb - L - R), mi = i => S.reduce((s, q) => s + q[i], 0)/S.length, ger = i => { let sx = 0, sy = 0, sxy = 0, sxx = 0; for (const q of S) { sx += q[0]; sy += q[i]; sxy += q[0]*q[i]; sxx += q[0]*q[0]; } const n = S.length, k = (n*sxy - sx*sy)/(n*sxx - sx*sx), c0 = (sy - k*sx)/n; return p => c0 + k*p; }, m3 = ger(3), m4 = ger(4); // Hochlauf abziehen, es bleibt die Schwingung
  const T = [ { t:'Zylinderdruck', e:'bar, ein Zylinder', k:[[q => q[1], FB.oel, 'Zylinder']], a:0, min:20 }, { t:'Moment an der Kurbelwelle', e:'Nm', k:[[q => q[2], FB.tinte, 'Augenblick'], [() => mi(2), FB.tinte2, 'Mittel', [4,4]]], min:200, sym:true }, { t:'Drehschwingung', e:'1/min', k:[[q => q[3] - m3(q[0]), FB.tinte, 'Motor'], [q => q[4] - m4(q[0]), FB.w[0], 'Antriebswelle']], min:4, sym:true } ];
  T.forEach((q, i) => { let hi = q.min, lo = q.sym ? -q.min : 0; for (const s of S) for (const [fn] of q.k) { const v = fn(s); if (v > hi) hi = v; if (v < lo) lo = v; } const z = st[i] ||= { hi, lo }; z.hi += (hi*1.08 - z.hi)*.3; z.lo += (lo*1.08 - z.lo)*.3; x.save(); if (quer) x.translate(i*(zb + 24), 0); const b = zb, y0 = (quer ? 0 : i*(H + kopf)) + kopf - 4, Y = v => y0 + (z.hi - v)/(z.hi - z.lo)*H;
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = FB.tinte; x.font = `600 14px ${FB.schrift}`; x.fillText(q.t, 0, y0 - 7); const w = x.measureText(q.t).width; x.font = `500 13px ${FB.schrift}`; x.fillStyle = FB.tinte2; x.fillText(q.e, w + 6, y0 - 7);
    if (q.k.length > 1 && (!quer || zb > 300)) { let lx = b - R; for (const [, c2, na, d] of [...q.k].reverse()) { const lw = x.measureText(na).width; x.fillText(na, lx - lw, y0 - 7); x.strokeStyle = c2; x.lineWidth = 2; x.setLineDash(d || []); x.beginPath(); x.moveTo(lx - lw - 18, y0 - 11); x.lineTo(lx - lw - 4, y0 - 11); x.stroke(); x.setLineDash([]); lx -= lw + 26; } }
    x.textBaseline = 'middle'; x.textAlign = 'right'; x.lineWidth = 1; for (const v of stufen(z.lo, z.hi, 3)) { const y = Math.round(Y(v)) + .5; x.strokeStyle = FB.linie; x.beginPath(); x.moveTo(L, y); x.lineTo(b - R, y); x.stroke(); x.fillText(zahl(v, z.hi - z.lo < 4 ? 1 : 0), L - 6, y); }
    for (const [fn, col, , d] of q.k) { x.strokeStyle = col; x.lineWidth = 2; x.setLineDash(d || []); x.beginPath(); S.forEach((s, j) => j ? x.lineTo(X(s[0]), Y(fn(s))) : x.moveTo(X(s[0]), Y(fn(s)))); x.stroke(); } x.setLineDash([]);
    if (quer || i === 2) { x.textBaseline = 'top'; x.fillStyle = FB.tinte2; for (const p of [0,180,360,540,720]) { x.textAlign = p === 0 ? 'left' : p === 720 ? 'right' : 'center'; x.fillText(p + '°', X(p), h - U + 6); } } x.restore(); });
}
