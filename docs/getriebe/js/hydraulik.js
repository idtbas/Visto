// Ölkreislauf: Pumpe, Systemdruck, je Schaltglied Magnetventil → Kolben → Lamellenpaket, dazu Reibwert und Wärme.
import { PAKET } from './daten.js';
export const NAMEN = ['A','B','C','D','E','WK'];

// ATF: kinematische Zähigkeit nach Walther aus zwei Stützpunkten (26 mm²/s bei 40 °C, 5,5 mm²/s bei 100 °C)
const L = x => Math.log10(Math.log10(x + .7)), T1 = Math.log10(313.15), T2 = Math.log10(373.15);
const mW = (L(26) - L(5.5))/(T2 - T1), bW = L(26) + mW*T1;
export const nu = T => (Math.pow(10, Math.pow(10, bW - mW*Math.log10(T + 273.15))) - .7)*1e-6;
export const rho = T => 850 - .62*(T - 15);

export const PUMPE = { V:19e-6 };                    // Fördervolumen je Umdrehung [A]
const BAR = 1e5;

export class Glied {
  constructor(n) {
    Object.assign(this, PAKET[n]); this.name = n;
    this.V = 0; this.p = 0; this.pv = 0; this.soll = 0; this.T = 80; this.Tm = 0; this.slip = 0; this.moment = 0; this.kap = 0;
    this.pk = (this.F0 + this.k*this.hub)/this.Ak; this.Vk = this.Ak*this.hub;
    this.Eh = 9*BAR/2.4e-6;                          // Federung des Pakets samt Öl: 9 bar auf 2,4 cm³
    this.verschl = 0; this.klemmt = 0; this.belag = 0; this.E = 0; this.Pw = 0;
  }
  get hubIst() { return Math.min(1, this.V/this.VkIst); }
  get VkIst() { return this.Vk*(1 + this.verschl); }
  druckAus(V) { const k = this.VkIst; return V <= 0 ? 0 : V < k ? (this.F0*Math.min(1, V/(.04*k)) + this.k*V/this.Ak)/this.Ak : (this.F0 + this.k*this.hub*(1 + this.verschl))/this.Ak + (V - k)*this.Eh; }
  // Volumenstrom durch Ventil und Bohrungen: turbulenter plus zäher Widerstand (bei kaltem Öl entscheidend)
  static q(dp, visk) { const a = Math.abs(dp), kt = 6.2e11, kl = 1.5e8*visk/7e-6; return Math.sign(dp)*(-kl + Math.sqrt(kl*kl + 4*kt*a))/(2*kt); }
  schritt(pSys, visk, dt) {
    const tau = .009*(.6 + .4*Math.min(6, visk/7e-6)), z = this.klemmt === 1 ? this.pv : this.klemmt === 2 ? 0 : Math.min(this.soll, pSys);
    this.pv += dt/tau*(z - this.pv);
    const dp = Math.min(this.pv, pSys) - this.p, q = Glied.q(dp, visk);
    const st = (this.V >= this.VkIst ? this.Eh : this.k/this.Ak/this.Ak)*Math.abs(q)/(Math.abs(dp) + 2e3);
    const dV = dt*q/(1 + dt*st);
    this.V = Math.max(0, this.V + dV); this.p = this.druckAus(this.V);
    return dV/dt;
  }
  // Reibwert Papierbelag: frisch leicht steigend über der Gleitgeschwindigkeit, verbraucht fallend (rupft)
  mue(w) {
    const v = Math.abs(w)*this.r, b = this.belag, s = 1 - Math.exp(-v/.12);
    let m = (.118 + .012*b)*(1 - s) + s*((.132 - .034*b) + (.0012 - .0016*b)*Math.min(v, 12));
    m *= 1 - 2.2e-4*(this.T - 80); if (this.T > 260) m *= Math.max(.35, 1 - (this.T - 260)/300);
    return m*(this.guete ?? 1);
  }
  kapazitaet(w) {
    const F = Math.max(0, this.V > this.VkIst ? (this.V - this.VkIst)*this.Eh*this.Ak : 0);
    return this.kap = this.mue(w)*this.z*this.r*F;
  }
  // offenes Paket: Öl im Spalt schleppt, bei hoher Drehzahl reißt der Film ab
  schlepp(w, visk) { const x = w/90; return -(.9 + .11*this.z)*Math.min(4, visk/7e-6)*2*x/(1 + x*x)*(1 - .85*Math.min(1, this.p/1e5)); }
  waerme(P, Toel, dt) { this.Pw += dt/.03*(P - this.Pw); this.E += P*dt; this.T += dt*(P - (this.slip ? 95 : 60)*(this.T - Toel))/(this.mSt*480); }
  // Umkehrung fürs Steuergerät, mit Nennwerten gerechnet
  druckFuer(M) { return this.pk + Math.max(0, M)/(.125*this.z*this.r*this.Ak); }
  momentBei(p) { return Math.max(0, p - this.pk)*.125*this.z*this.r*this.Ak; }
}

export class Hydraulik {
  constructor() {
    this.g = NAMEN.map(n => new Glied(n)); this.p = 5*BAR; this.soll = 6*BAR; this.Mp = 0; this.Q = 0; this.Qg = 0; this.leck = 0; this.verlust = 0;
  }
  schritt(wPumpe, T, dt) {
    const v = nu(T), n = Math.max(0, wPumpe)/(2*Math.PI);
    const Qth = PUMPE.V*n, sp = 4.2e-13*this.p*(7e-6/v)*(1 + 6*this.verlust); // Spaltverluste, heißes Öl leckt mehr
    let verb = 0; for (const g of this.g) verb += g.schritt(this.p, v, dt);
    const schmier = 2.0e-4*Math.min(1, this.p/(6*BAR))*Math.min(1, n/20);
    this.Q = Math.max(0, Qth - sp); this.Qg = verb;
    const netto = this.Q - verb - schmier*(.35 + .65*Math.min(1, this.Q/3e-4)) - 2.2e-13*this.p*(7e-6/v)*(1 + 9*this.verlust);
    this.p = Math.min(Math.max(0, this.p + dt*netto/1.6e-11), Math.max(this.soll, 0));
    // Antriebsmoment: Verdrängung plus Reibung
    this.Mp = this.p*PUMPE.V/(2*Math.PI)/.88 + (.35 + .0009*wPumpe*Math.min(5, v/7e-6))*Math.min(1, wPumpe/20);
    this.visk = v;
  }
}
