// Getriebesteuerung (TCU). Sie kann nur, was ein echtes Steuergerät kann: Drücke vorgeben, den Motor um
// weniger oder mehr Moment bitten und Drehzahlen messen. Übersetzung und Schaltgefühl ergeben sich allein aus der Physik.
import { K, NK, F, SATZ, GANG, MOTOR, AUTO, J, WANDLER } from './daten.js';
import { Kern } from './kern.js';
import { interp } from './motor.js';
import { Glied } from './hydraulik.js';
import { starrzeilen, reibzeilen, massen, statik } from './antrieb.js';

const NUM = { A:0, B:1, C:2, D:3, E:4, WK:5 }, BAR = 1e5, RPM = 30/Math.PI;
export const GAENGE = [-1, 1, 2, 3, 4, 5, 6, 7, 8];
export const STAT = {}; export const IG = {};
let RED = null;
function vorbereiten() {
  if (RED) return; RED = {};
  for (const g of GAENGE) { STAT[g] = statik(g); IG[g] = -STAT[g].ab; }
  STAT[0] = { gl:{ A:0, B:0 } };
}
// reduzierte Dynamik während einer Schaltung: zwei Glieder zu, Abtrieb festgehalten → dω_an = a·T_an + b·T_kommend + c·T_gehend
function reduziert(zu, frei, mitMotor) {
  const key = zu.join('') + frei.join('') + mitMotor; if (RED[key]) return RED[key];
  const M = massen(), R = reibzeilen(), B = starrzeilen().slice(0, 4);
  M[K.AN*NK+K.AN] += J.tur + WANDLER.Jt + (mitMotor ? J.mot + WANDLER.Jp : 0);
  for (const z of zu) B.push(R[F[z]]); const e = new Array(NK).fill(0); e[K.AB] = 1; B.push(e);
  const k = new Kern(NK, M, B, frei.map(z => R[F[z]])), o = { a:k.P[K.AN*NK+K.AN] };
  frei.forEach((z, i) => { o[z] = k.PG[K.AN*frei.length+i]; });
  return RED[key] = o;
}
const WEICH = .85;
const glatt = x => { x = Math.min(1, Math.max(0, x)); return x*x*x*(10 + x*(-15 + 6*x)); };
const dglatt = x => x <= 0 || x >= 1 ? 0 : 30*x*x*(1 - x)*(1 - x);
const HOCH = { D:[[0,1500],[.15,1650],[.3,2050],[.45,2700],[.6,3500],[.8,5000],[.95,6400],[1,6600]], S:[[0,2300],[.15,2700],[.3,3500],[.5,4800],[.75,6200],[1,6650]] };
const RUNTER = { D:[[0,1020],[.15,1080],[.3,1300],[.45,1650],[.6,2150],[.8,2800],[.92,3450],[1,3950]], S:[[0,1450],[.15,1700],[.3,2200],[.5,2900],[.75,3550],[1,3950]] };

export class Steuerung {
  constructor(an) {
    vorbereiten(); this.x = an; this.wahl = 'P'; this.gang = 0; this.ziel = 0; this.s = null; this.parkZu = true;
    this.eingriff = 1; this.zwischengas = 0; this.wk = 'offen'; this.wkI = 0; this.warte = 0; this.hand = null; this.manuell = false;
    this.log = null; this.meld = ''; this.nr = 0; this.lange = 0; this.pMin = 5.5*BAR; this.sperre = 0; this.rest = null; this.wandler = 0;
    for (const n of ['A','B']) an.hyd.g[NUM[n]].soll = 12*BAR;
  }
  g(n) { return this.x.hyd.g[NUM[n]]; }
  get wIn() { return this.x.v[K.AN]; } get wAb() { return this.x.v[K.AB]; }
  get Tan() { return this.x.Tan; }
  mom(n, M) { const g = this.g(n); g.soll = Math.min(16.5*BAR, g.druckFuer(M)); }
  auf(n) { this.g(n).soll = 0; }
  zu(n) { this.g(n).soll = 17*BAR; }
  sync(g) { return g ? IG[g]*this.wAb : this.wIn; }

  waehle(w) {
    const v = this.x.auto.v; if (w === this.wahl) return true;
    if (w === 'P' && Math.abs(v) > 1.2) { this.meld = 'Parksperre rastet erst unter 4 km/h ein'; return false; }
    if (w === 'R' && v > 2) { this.meld = 'Rückwärtsgang erst im Stand'; return false; }
    if ((w === 'D' || w === 'S') && v < -2) { this.meld = 'Vorwärtsgang erst im Stand'; return false; }
    this.wahl = w; this.parkZu = w === 'P'; if (w !== 'D' && w !== 'S') this.manuell = false; this.meld = '';
    if (w === 'P' || w === 'N') { this.s = null; this.rest = null; this.setze(0); }
    else this.schalte(w === 'R' ? -1 : this.startgang());
    return true;
  }
  startgang() { const v = this.x.auto.v; if (v < 2) return 1; for (let g = 1; g <= 8; g++) if (IG[g]*this.wAb*RPM < 2600) return g; return 8; }
  setze(g) { // ohne Übergang (N/P): Glieder auf
    this.gang = this.ziel = g; const z = GANG[g]; for (const n of 'ABCDE') z.includes(n) ? this.zu(n) : this.auf(n); this.eingriff = 1; this.zwischengas = 0;
  }
  tipp(r) {
    if (this.wahl !== 'D' && this.wahl !== 'S') { this.meld = 'Zum Tippen erst D oder S einlegen'; return; }
    this.manuell = true; const g = Math.max(1, Math.min(8, (this.s ? this.s.nach : this.gang) + r)), n = IG[g]*this.wAb*RPM;
    if (r < 0 && n > 6700) { this.meld = `Abgelehnt: ${g}. Gang ergäbe ${Math.round(n/50)*50} 1/min`; return; }
    if (r > 0 && n < 750 && g > 1) { this.meld = 'Abgelehnt: Drehzahl wäre zu niedrig'; return; }
    this.meld = ''; this.schalte(g);
  }
  schalte(z) {
    if (this.hand) return; if (this.s) { if (z !== this.s.nach) this.rest = z; return; }
    if (z === this.gang) return;
    const von = this.gang, a = GANG[von], b = GANG[z], geht = a.filter(x => !b.includes(x)), kommt = b.filter(x => !a.includes(x));
    if (kommt.length > 1 || geht.length > 1) { // zwei Glieder müssten zugleich wechseln: über einen Zwischengang
      if (von <= 0 || z <= 0) { this.setze(0); this.schalte(z); return; }
      const r = Math.sign(z - von); for (let h = z - r; h !== von; h -= r) if (this.einfach(von, h)) { this.rest = z; this.schalte(h); return; }
      this.rest = z; this.schalte(von + r); return;
    }
    const zug = this.Tan > -8, hoch = von > 0 && IG[z] < IG[von], garage = !geht.length;
    this.ziel = z; this.nr++;
    const p = this.x.gas, sport = this.wahl === 'S' || this.manuell;
    this.s = { von, nach:z, geht:geht[0], kommt:kommt[0], zu:a.filter(x => b.includes(x)), hoch, zug, garage, t:0, ph:'fuellen', tp:0, Vb:0,
      art: garage ? 'K' : (hoch === zug ? 'K' : 'G'), w0:this.wIn, I:0, T1:0,
      tm:(sport ? .055 : .10 - .035*p)*(garage ? 1 : this.tempo ?? 1), td:(garage ? .32 : ((sport ? .16 : .34 - .14*p) + (hoch ? 0 : .02))*(this.tempo ?? 1)), dT0:this.x.TabF };
    this.x.hook?.('schaltung', this.s);
  }
  einfach(a, b) { return GANG[a].filter(x => !GANG[b].includes(x)).length === 1; }

  schritt(dt) {
    const x = this.x, hyd = x.hyd; this.eingriff += Math.min(1, dt/.03)*(1 - this.eingriff)*(this.s ? 0 : 1); if (!this.s) this.zwischengas = 0;
    // Systemdruck: was das am höchsten belastete geschlossene Glied braucht, mit Reserve
    let need = this.pMin; const T = Math.max(Math.abs(this.Tan), Math.abs(x.motor.Tm)*(this.wk === 'offen' ? 1.3 : 1), 60);
    const st = STAT[this.gang]?.gl || {}; for (const n of 'ABCDE') if (st[n]) need = Math.max(need, this.g(n).druckFuer(Math.abs(st[n])*T*1.45) + .6*BAR);
    if (this.s) need = Math.max(need, 8*BAR);
    if (this.hand) need = 14*BAR;
    hyd.soll = Math.min(16.5*BAR, Math.max(need, hyd.soll - 6*BAR*dt/.1));
    if (this.hand) { for (const n of 'ABCDE') this.hand[n] ? this.zu(n) : this.auf(n); this.wkRegel(dt); return; }
    if (this.s) this.ablauf(dt); else { for (const n of 'ABCDE') if (GANG[this.gang].includes(n)) this.zu(n); else this.auf(n); this.entscheide(dt); }
    this.wkRegel(dt);
  }

  // Füllbeobachter: das Steuergerät rechnet mit Nennmaßen mit, wie viel Öl schon hinter dem Kolben steht
  fuell(s, dt) {
    const g = this.g(s.kommt), hyd = this.x.hyd, vis = hyd.visk, pk = g.pk;
    s.pvb = (s.pvb || 0) + dt/(.009*(.6 + .4*Math.min(6, vis/7e-6)))*(Math.min(7.5*BAR, hyd.p) - (s.pvb || 0));
    const pV = (g.F0 + g.k*s.Vb/g.Ak)/g.Ak, q = Math.max(0, Glied.q(s.pvb - pV, vis)); s.Vb += dt*q;
    if (!s.vor && s.Vb + q*.010*(.6 + .4*Math.min(6, vis/7e-6)) > g.Vk*.97) s.vor = true; // Ventil und Kolben laufen nach
    if (!s.vor) { g.soll = 7.5*BAR; return false; }
    g.soll = pk + .12*BAR; s.tk = (s.tk || 0) + dt; return s.tk > .022;
  }

  ablauf(dt) {
    const s = this.s, x = this.x, T = this.Tan, wi = this.wIn, wN = this.sync(s.nach), wV = this.sync(s.von);
    s.t += dt; s.tp += dt;
    const kOn = STAT[s.nach].gl[s.kommt], kOff = s.geht ? STAT[s.von].gl[s.geht] : 0;
    const motorDran = this.wk === 'zu', rd = reduziert(s.zu, [s.kommt, s.geht || s.kommt], motorDran);
    const gK = this.g(s.kommt), gG = s.geht && this.g(s.geht), phase = p => { s.ph = p; s.tp = 0; };
    const TonNeu = Math.abs(kOn*T), Tgeht = Math.abs(kOff*T);
    s.wN = wN; s.fort = Math.abs(wN - wV) > 3 ? (wi - wV)/(wN - wV) : 1;

    // Zwischengas: genau das Moment, mit dem die Schwungmasse in der Schaltzeit auf die neue Drehzahl kommt
    const blip = s.garage ? 0 : Math.min(280, Math.max(40, (J.mot + WANDLER.Jp + J.tur + WANDLER.Jt)*Math.max(0, wN - wV)/s.td*1.25 + 10));
    if (s.ph === 'fuellen') {
      const voll = this.fuell(s, dt);
      if (gG) this.mom(s.geht, Math.max(12, Tgeht*(s.art === 'G' ? 1.12 : 1.18) + 6));
      if (voll) { if (s.hoch && s.zug) { const nm = 1.875*(J.mot + WANDLER.Jp + J.tur + WANDLER.Jt)*Math.abs(wN - wi)/((this.wahl === 'S' || this.manuell ? 1.35 : WEICH)*Math.max(120, Math.abs(T))); s.td = Math.max(s.td, Math.min(.42, nm)*Math.min(1, this.tempo ?? 1)); }
        phase(s.garage ? 'drehzahl' : s.art === 'K' ? 'moment' : 'loesen'); s.w0 = wi; s.T1 = 0; }
    }
    else if (s.ph === 'moment') { // Lastübernahme bei noch alter Übersetzung
      const u = Math.min(1, s.tp/s.tm), Tn = TonNeu*1.03 + 6; this.mom(s.kommt, Tn*u); s.T1 = Tn*u;
      this.mom(s.geht, Math.max(0, Tgeht*(1 - u)*1.03 + 4*(1 - u))); if (u >= 1) this.auf(s.geht);
      const weg = (wi - wV)*Math.sign(wN - wV);
      if (weg > 6 || u >= 1 && s.tp > s.tm + .012) { this.auf(s.geht); phase('drehzahl'); s.w0 = wi; s.w1 = wN; }
    }
    else if (s.ph === 'loesen') { // gehendes Glied vorsichtig öffnen, bis es zu gleiten beginnt
      const u = s.tp/.09; this.mom(s.geht, Math.max(0, Tgeht*(1.12 - .75*u) + 6*(1 - u)));
      gK.soll = gK.pk + .1*BAR;
      if (!s.hoch) this.zwischengas = blip;
      if ((wi - wV)*Math.sign(wN - wV) > 4 || s.tp > .2) { phase('drehzahl'); s.w0 = wi; }
    }
    else if (s.ph === 'drehzahl') { // Eingangsdrehzahl auf einer glatten Bahn zum neuen Gleichlauf führen
      const u = s.tp/s.td, uv = (s.tp + .016)/s.td, ref = wN + (s.w0 - wN)*(1 - glatt(u)), aref = -(s.w0 - wN)*dglatt(uv)/s.td; // Vorhalt für die Trägheit der Hydraulik
      const e = ref - wi; s.I = Math.max(-900, Math.min(900, s.I + dt*e*42)); const areg = aref + e*26 + s.I;
      if (s.art === 'K') {
        const sl = Math.sign(gK.slip || 1), M = Math.max(0, -sl*(areg - rd.a*T)/rd[s.kommt]);
        const Mb = Math.min(M, TonNeu*2.6 + 260); s.T1 += Math.min(1, dt/.006)*(Mb - s.T1); this.mom(s.kommt, s.T1); if (gG) this.auf(s.geht);
        if (s.hoch && s.zug) { // Motor nimmt so viel Moment zurück, wie seine Schwungmasse beim Abbremsen abgibt
          const Tm = Math.max(50, x.motor.Tsoll), q = Math.max(.3, 1 - .85*(J.mot + WANDLER.Jp)*Math.abs(-(s.w0 - wN)*dglatt(uv + .03)/s.td)/Tm); this.eingriff += dt/.012*(q - this.eingriff); }
        if (!s.hoch && !s.garage) this.zwischengas = u < .8 ? blip : 0;
      } else {
        const sl = Math.sign(gG.slip || 1), M = Math.max(0, -sl*(areg - rd.a*T)/rd[s.geht]);
        s.T1 += Math.min(1, dt/.006)*(Math.min(M, Tgeht*2 + 80) - s.T1); this.mom(s.geht, s.T1); gK.soll = gK.pk + .1*BAR;
        if (!s.hoch) this.zwischengas = u < .9 ? blip : 30;
        // Bleibt der Antrieb zu schwach, muss das kommende Glied ziehen
        if (s.tp > s.td + .28 && Math.abs(wi - wN) > 12) { s.art = 'K'; s.zwang = true; s.w0 = wi; s.I = 0; s.tp = 0; s.T1 = 0; }
      }
      const rest = Math.abs(gK.slip);
      if (rest < (s.art === 'G' ? 5 : 2.2) && s.tp > .02 || (s.art === 'G' && (wi - wN)*Math.sign(wN - s.w0) > 0 && s.tp > .02)) { phase('schluss'); s.Tz = Math.max(s.T1, 0); s.Tg = s.T1; }
      if (s.tp > Math.max(1.6, s.td*2.5)) { phase('schluss'); s.Tz = Math.max(TonNeu, 100); s.Tg = 0; }
    }
    else if (s.ph === 'schluss') {
      const d = s.art === 'G' ? .055 : .05, u = Math.min(1, s.tp/d), Tn = TonNeu*1.35 + 25;
      if (s.art === 'G') { this.mom(s.kommt, Tn*u); this.mom(s.geht, Math.max(0, s.Tg*(1 - 1.25*u))); }
      else { const h = Math.max(s.Tz, TonNeu); this.mom(s.kommt, h + (Tn - h)*u); if (gG) this.auf(s.geht); }
      this.zwischengas = 0; this.eingriff += dt/.03*(1 - this.eingriff);
      if (u >= 1 && (Math.abs(gK.slip) < 1 || s.tp > .4)) {
        this.zu(s.kommt); if (gG) this.auf(s.geht); this.gang = s.nach; this.ziel = s.nach; s.dauer = s.t; this.letzte = s; this.s = null; this.sperre = .35;
        this.x.hook?.('fertig', s);
        if (this.rest !== null && this.rest !== this.gang) { const z = this.rest; this.rest = null; this.schalte(z); } else this.rest = null;
      }
    }
    if (s && s.t > 4 && this.s) { this.setze(s.nach); this.s = null; }
  }

  entscheide(dt) {
    if (this.sperre > 0) this.sperre -= dt; this.warte = Math.max(0, this.warte - dt);
    if (this.wahl !== 'D' && this.wahl !== 'S') return;
    const g = this.gang, p = this.x.gas, br = this.x.bremse, wab = this.wAb, n = IG[g]*wab*RPM; if (g < 1) return;
    if (this.manuell) { if (g > 1 && n < 850) this.schalte(g - 1); else if (g < 8 && n > 6750) this.schalte(g + 1); return; }
    // geglättetes Pedal verhindert Hin-und-her-Schalten
    this.pf = (this.pf ?? p) + dt/(p > (this.pf ?? 0) ? .06 : .7)*(p - (this.pf ?? p));
    // Vorhalt: bis das Glied gefüllt ist, dreht der Motor weiter – im 1. Gang bei Volllast um mehrere hundert 1/min
    this.dn = (this.dn ?? 0) + dt/.05*((n - (this.nAlt ?? n))/dt*(this.gAlt === g ? 1 : 0) - (this.dn ?? 0)); this.nAlt = n; this.gAlt = g;
    const vorh = Math.max(0, Math.min(900, this.dn*.15));
    const m = this.wahl, pf = this.pf, berg = Math.max(0, this.x.auto.steig)*2600, no = interp(HOCH[m], pf) + berg, nu = interp(RUNTER[m], pf) + berg*.45 + (br > .15 && m === 'S' ? 500 : 0);
    if (this.sperre > 0 || p - pf > .06) return;                      // Pedal ist noch in Bewegung
    if (n < nu && g > 1) { let z = g - 1; while (z > 1 && IG[z]*wab*RPM < nu && IG[z-1]*wab*RPM < Math.min(6300, no*.97)) z--; if (IG[z]*wab*RPM < 6450) { this.schalte(z); return; } }
    // Bergerkennung: Zugkraft im Nachbargang vorausrechnen (Längsbeschleunigung und Steigung misst auch ein echtes Steuergerät)
    const st = this.x.auto.steig, F = q => this.Tan*IG[q]*AUTO.iA*.92/AUTO.r, am = this.am = (this.am ?? 0) + dt/.25*(this.x.auto.a - (this.am ?? 0));
    if (st > .04 && p > .1 && g < 8 && n < 5900 && am > .25 && am + (F(g+1) - F(g))/AUTO.m < .2) return;
    if (st > .04 && p > .3 && g > 1 && am < -.12 && IG[g-1]*wab*RPM < 5200) { this.schalte(g - 1); return; }
    if (n + vorh > no && g < 8 && this.x.auto.v > 2) {
      const nn = IG[g+1]*wab*RPM; if (nn < nu*1.04) return;
      if (p < .02 && this.x.auto.steig < -.04) return;                 // bergab die Motorbremse behalten
      if (this.pf - p > .25 && this.x.auto.a > -1) { this.schalte(g + 1); return; }
      this.schalte(g + 1);
    }
  }

  wkRegel(dt) { // Wandlerkupplung: offen beim Anfahren, dann geregelter Schlupf, dann zu
    const x = this.x, g = this.g('WK'), sl = x.v[K.MOT] - x.v[K.TUR], nT = x.v[K.TUR]*RPM, Te = x.motor.Tm; let soll = 'offen';
    const gang = this.hand ? 3 : this.gang;
    if (gang > 0 && !this.fehlWK) {
      const sport = this.wahl === 'S' || this.manuell, min = (gang === 1 ? (sport ? 2100 : 2500) : gang === 2 ? 1250 : 1020) + (x.motor.kalt > .4 ? 500 : 0);
      if (nT > min + (this.wk === 'offen' ? 80 : -60)) soll = this.s || nT < 1450 || (x.gas > .02 && x.gas < .35 && nT < 1700) ? 'schlupf' : 'zu';
      if (x.motor.cut && nT < 1100) soll = 'offen';
      if (x.bremse > .3 && nT < 1300) soll = 'offen';
    }
    if (soll !== this.wk) { if (this.wk === 'offen') this.wkI = -.3*Math.abs(Te); this.wk = soll === 'zu' && Math.abs(sl) > 6 && this.wk !== 'zu' ? 'schlupf' : soll; }
    if (this.wk === 'offen') { g.soll = 0; this.wkT = 0; return; }
    const ziel = soll === 'zu' ? 0 : this.s ? 6 : 3.2, e = Math.abs(sl) - ziel;
    if (this.wk === 'schlupf') {
      this.wkI = Math.max(-1.2*Math.abs(Te) - 60, Math.min(500, this.wkI + dt*e*(e > 0 ? 12 : 30))); this.wkT = Math.max(0, Math.abs(Te)*.95 + this.wkI + e*1.2);
      g.soll = Math.min(16*BAR, g.druckFuer(this.wkT)); if (soll === 'zu' && Math.abs(sl) < 2) this.wk = 'zu';
    } else g.soll = Math.min(16*BAR, g.druckFuer(Math.max(120, Math.abs(Te))*1.4 + 60));
  }
}
