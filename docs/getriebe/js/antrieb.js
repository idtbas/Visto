// Gesamtmodell: Motor → Wandler → Radsätze und Schaltglieder → Achsen → Räder → Fahrzeug, plus Wärme und Energiebilanz.
import { K, NK, F, NF, SATZ, GANG, J, WANDLER, AUTO, MOTOR, TEMP } from './daten.js';
import { Kern, inverse } from './kern.js';
import { Wandler, groesse } from './wandler.js';
import { Motor } from './motor.js';
import { Hydraulik, nu, rho } from './hydraulik.js';
import { Steuerung } from './steuerung.js';
export const DT = 2.5e-4, G9 = 9.81;
const KP = [K.S12, K.R1, K.AN, K.C3, K.R2S3], NAM = ['A','B','C','D','E'];

export function reibzeilen() {
  const z = () => new Array(NK).fill(0), R = Array.from({ length: NF }, z);
  R[F.A][K.S12] = 1; R[F.B][K.R1] = 1;
  R[F.C][K.AN] = 1; R[F.C][K.R3S4] = -1;
  R[F.D][K.C3] = 1; R[F.D][K.AB] = -1;
  R[F.E][K.R2S3] = 1; R[F.E][K.R3S4] = -1;
  R[F.WK][K.MOT] = 1; R[F.WK][K.TUR] = -1;
  R[F.FREI][K.LEIT] = 1; R[F.PARK][K.AB] = 1;
  R[F.BV][K.RV] = 1; R[F.BH][K.RH] = 1;
  R[F.SPERRE][K.DV] = 1; R[F.SPERRE][K.DH] = -1;
  return R;
}
export function starrzeilen(allrad = true) {
  const B = SATZ.map(s => { const r = new Array(NK).fill(0), n = s.S + s.R; r[s.ks] += s.S/n; r[s.kr] += s.R/n; r[s.kc] -= 1; return r; });
  const d = new Array(NK).fill(0), iv = AUTO.iA; d[K.AB] = 1; d[K.DV] = -iv*(allrad ? .4 : 0); d[K.DH] = -iv*(allrad ? .6 : 1); B.push(d);
  return B;
}
export function massen() {
  const M = new Float64Array(NK*NK), set = (i, x) => { M[i*NK+i] += x; };
  set(K.MOT, J.mot + WANDLER.Jp); set(K.TUR, J.tur + WANDLER.Jt); set(K.LEIT, WANDLER.Js);
  set(K.AN, J.an); set(K.AB, J.ab); set(K.S12, J.s12); set(K.R1, J.r1); set(K.C1R4, J.c1r4); set(K.R2S3, J.r2s3); set(K.C3, J.c3); set(K.R3S4, J.r3s4);
  set(K.DV, J.dv); set(K.DH, J.dh); set(K.RV, J.rv); set(K.RH, J.rh);
  for (const s of SATZ) { // Planeten: Umlauf mit dem Steg und Eigendrehung
    const rp = s.P*s.m/2, mp = 7800*Math.PI*(rp*rp - 49e-6)*s.b, Jp = .5*mp*(rp*rp + 49e-6), q = s.S/s.P;
    M[s.ks*NK+s.ks] += s.N*Jp*q*q; M[s.kc*NK+s.kc] += s.N*(Jp*(1+q)*(1+q) + mp*s.a*s.a);
    M[s.ks*NK+s.kc] -= s.N*Jp*q*(1+q); M[s.kc*NK+s.ks] -= s.N*Jp*q*(1+q);
  }
  return M;
}
// Statik: Momente der drei geschlossenen Glieder und des Abtriebs je 1 Nm Antrieb
export function statik(gang) {
  const kn = [K.AN,K.AB,K.S12,K.R1,K.C1R4,K.R2S3,K.C3,K.R3S4], B = starrzeilen(), R = reibzeilen(), gl = GANG[gang], n = 8, A = new Float64Array(64);
  kn.forEach((k, i) => {
    A[i*n] = k === K.AB ? 1 : 0; gl.forEach((g, j) => { A[i*n+1+j] = R[F[g]][k]; }); for (let s = 0; s < 4; s++) A[i*n+4+s] = B[s][k];
  });
  const I = inverse(A, n), x = []; for (let i = 0; i < n; i++) x.push(-I[i*n]);
  return { ab: x[0], gl: Object.fromEntries(gl.map((g, j) => [g, x[1+j]])), satz: x.slice(4) };
}

export class Antrieb {
  constructor() {
    this.R = reibzeilen(); this.kern = new Kern(NK, massen(), starrzeilen(), this.R);
    this.v = new Float64Array(NK); this.tau = new Float64Array(NK); this.lo = new Float64Array(NF); this.hi = new Float64Array(NF);
    this.wink = new Float64Array(NK);               // Drehwinkel aller Wellen (für die Anzeige)
    this.wandler = new Wandler(); this.motor = new Motor(); this.hyd = new Hydraulik(); this.tcu = new Steuerung(this);
    this.t = 0; this.schritte = 0; this.auto = { v:0, x:0, a:0, af:0, steig:0, mue:1.0, allrad:true, asrAn:true, nick:0, nickv:0 };
    this.uV = 0; this.uH = 0; this.dTor = 0; this.sV = 0; this.sH = 0; this.kV = 0; this.kH = 0;
    this.gas = 0; this.bremse = 0; this.satz = new Float64Array(5); this.Tdaempf = 0; this.Tab = 0; this.TabF = 0; this.Tan = 0;
    this.Toel = TEMP.oel; this.Tumg = TEMP.umg; this.Tmot = 85; this.fehler = {};
    this.P = {}; for (const k of ['motor','reibMotor','pumpe','wandler','wk','kuppl','schlepp','zahn','achse','reifen','luft','roll','steig','bremse','beschl']) this.P[k] = 0;
    this.Ezu = 0; this.Eab = 0; this.liter = 0; this.lps = 0;
    this.v[K.MOT] = MOTOR.nLeer*Math.PI/30;
    this.kern.richte(this.v);
  }
  allrad(an) { this.auto.allrad = an; const zu = this.kern.zust; this.kern.setze(massen(), starrzeilen(an), this.R); this.kern.zust.set(zu); this.kern.richte(this.v); }
  temperatur(T) { this.Toel = T; for (const g of this.hyd.g) g.T = T; this.Tmot = Math.max(T, -20); }
  // Umbau im Betrieb: { m, iA, staerke, wandler, tempo, belag }
  umbau(u) {
    if (u.m) AUTO.m = u.m; if (u.staerke) this.motor.staerke = u.staerke; if (u.tempo) this.tcu.tempo = u.tempo; if (u.wandler) groesse(u.wandler);
    if (u.belag) for (const g of this.hyd.g) g.guete = u.belag;
    if (u.iA && u.iA !== AUTO.iA) { AUTO.iA = u.iA; this.v[K.AB] = this.v[K.DH]*u.iA; this.allrad(this.auto.allrad); }
  }
  drehzahl(k) { return this.v[k]*30/Math.PI; }

  schritt() {
    const { v, tau, lo, hi, hyd, wandler, motor, kern, auto, tcu, P } = this, dt = DT, w = v;
    tau.fill(0);
    const visk = nu(this.Toel), ro = rho(this.Toel);

    // Steuergeräte alle 2,5 ms
    if (this.schritte % 10 === 0) {
      tcu.schritt(10*dt); this.asr();
      const n = w[K.MOT]*30/Math.PI, p = this.gas, voll = motor.voll(Math.max(700, n));
      let wunsch = voll*Math.pow(p, 1.25); if (tcu.zwischengas > 0) wunsch = Math.max(wunsch, tcu.zwischengas);
      if (p < .005 && !tcu.zwischengas) wunsch = 0;
      this.wunsch = wunsch; motor.eingriff = tcu.eingriff; motor.kalt = Math.max(0, Math.min(1, (60 - this.Tmot)/80));
    }
    motor.steuer(w[K.MOT], this.wunsch, dt, MOTOR.nLeer + 420*motor.kalt);
    const Tm = motor.moment(w[K.MOT], dt); tau[K.MOT] += Tm;

    // Hydraulik
    hyd.schritt(w[K.MOT], this.Toel, dt); tau[K.MOT] -= hyd.Mp;

    // Wandler und Torsionsdämpfer
    wandler.schritt(w[K.MOT], w[K.TUR], w[K.LEIT], ro, dt);
    tau[K.MOT] += wandler.Tp; tau[K.TUR] += wandler.Tt; tau[K.LEIT] += wandler.Ts;
    this.dTor += dt*(w[K.TUR] - w[K.AN]);
    const x = this.dTor, W = WANDLER, a = Math.abs(x), dw = w[K.TUR] - w[K.AN];
    const Td = Math.sign(x)*(a < W.knick ? W.k1*a : W.k1*W.knick + W.k2*(a - W.knick)) + W.d*dw + W.reib*Math.tanh(dw/.6);
    this.Tdaempf = Td; tau[K.TUR] -= Td; tau[K.AN] += Td;
    this.Tan += dt/.01*(wandler.Tt - kern.lam[F.WK] - this.Tan);

    // Schaltglieder: Reibkapazität, Schleppmoment, Wärme
    let Pk = 0, Ps = 0;
    for (let i = 0; i < 6; i++) {
      const g = hyd.g[i], s = i < 5 ? this.gleit(i) : w[K.MOT] - w[K.TUR]; g.slip = s;
      const c = g.kapazitaet(s); hi[i] = c; lo[i] = -c;
      if (i < 5) { const Ts = g.schlepp(s, visk); this.leg(i, Ts); Ps -= Ts*s; }
    }
    // Verzahnung und Lager: Verluste proportional zum übertragenen Moment
    let Pz = 0;
    for (let i = 0; i < 4; i++) {
      const s = SATZ[i], rel = w[s.ks] - w[s.kc], Mz = (.0135*Math.abs(this.satz[i]*s.S/(s.S + s.R)) + .10*Math.min(4, visk/7e-6)), T = -Mz*Math.tanh(rel/1.5);
      tau[s.ks] += T; tau[s.kc] -= T; Pz -= T*rel;
    }
    const Tl = -(.6*Math.min(4, visk/7e-6))*Math.tanh(w[K.AB]/2) - .0016*w[K.AB]; tau[K.AB] += Tl; Pz -= Tl*w[K.AB];
    this.satz4 = this.satz[4];

    // Freilauf, Parksperre, Radbremsen, Zentraldifferenzial
    lo[F.FREI] = 0; hi[F.FREI] = 1e5;
    const park = tcu.parkZu ? 6000 : 0; hi[F.PARK] = park; lo[F.PARK] = -park;
    const Bm = this.bremse*AUTO.Bmax; let bv = Bm*AUTO.bv, bh = Bm*(1 - AUTO.bv);
    if (auto.v > 2) { if (this.kV < -.11) bv *= .25; if (this.kH < -.11) bh *= .25; }
    hi[F.BV] = bv; lo[F.BV] = -bv; hi[F.BH] = bh; lo[F.BH] = -bh;
    const Ta = Math.abs(this.TabF)*AUTO.iA, sp = auto.allrad ? 25 + .16*Ta : 0; hi[F.SPERRE] = sp; lo[F.SPERRE] = -sp;

    // Achstriebe und Gelenkwellen (elastisch)
    this.sV += dt*(w[K.DV] - w[K.RV]); this.sH += dt*(w[K.DH] - w[K.RH]);
    const TV = AUTO.kv*this.sV + AUTO.dv*(w[K.DV] - w[K.RV]), TH = AUTO.kh*this.sH + AUTO.dh*(w[K.DH] - w[K.RH]);
    tau[K.DV] -= TV; tau[K.RV] += TV; tau[K.DH] -= TH; tau[K.RH] += TH;
    const vV = -(.042*Math.abs(TV) + 4 + .13*Math.abs(w[K.DV]))*Math.tanh(w[K.DV]/.8), vH = -(.045*Math.abs(TH) + 4 + .15*Math.abs(w[K.DH]))*Math.tanh(w[K.DH]/.8);
    tau[K.DV] += vV; tau[K.DH] += vH;
    const Pa = -vV*w[K.DV] - vH*w[K.DH];

    // Reifen und Fahrzeug
    const m = AUTO.m, gs = auto.steig/Math.hypot(1, auto.steig), gc = 1/Math.hypot(1, auto.steig), vf = auto.v;
    const last = m*auto.af*AUTO.h/AUTO.L, NV = Math.max(200, m*G9*gc*AUTO.vorn - last), NH = Math.max(200, m*G9*gc*(1 - AUTO.vorn) + last);
    const FV = this.reifen('uV', 'kV', w[K.RV], vf, NV), FH = this.reifen('uH', 'kH', w[K.RH], vf, NH);
    const cr = AUTO.cr0 + AUTO.cr2*vf*vf, st = Math.tanh(vf/.05);
    const MrV = -cr*NV*AUTO.r*Math.tanh(w[K.RV]/.15), MrH = -cr*NH*AUTO.r*Math.tanh(w[K.RH]/.15);
    tau[K.RV] += MrV - FV*AUTO.r; tau[K.RH] += MrH - FH*AUTO.r;
    const Fl = -.5*AUTO.rho*AUTO.cwA*vf*Math.abs(vf), ac = (FV + FH + Fl - m*G9*gs)/m;

    // Lösen
    const v0M = w[K.MOT];
    kern.schritt(v, tau, lo, hi, dt);
    if (this.schritte % 200 === 0) kern.richte(v);
    const mu = kern.zwang(tau); for (let i = 0; i < 5; i++) this.satz[i] += .06*(mu[i] - this.satz[i]);
    this.Tab = -mu[4]; this.TabF += dt/.006*(this.Tab - this.TabF);
    for (let i = 0; i < 6; i++) {
      const g = hyd.g[i], s = i < 5 ? this.gleit(i) : v[K.MOT] - v[K.TUR], T = kern.lam[i], Pg = Math.abs(T*.5*(s + g.slip)); g.moment = T; g.Tm += dt/.012*(T - g.Tm); g.slip = Math.abs(s) < .02 ? 0 : s; g.waerme(Pg, this.Toel, dt); if (i < 5) Pk += Pg; else this._wk = Pg;
    }
    auto.v += dt*ac; auto.x += dt*auto.v; auto.a = ac; auto.af += dt/.09*(ac - auto.af);
    auto.nickv += dt*(-auto.nickv*7 - auto.nick*95 + ac*.62); auto.nick += dt*auto.nickv;
    for (let k = 0; k < NK; k++) this.wink[k] += dt*v[k];

    // Energie
    const f = dt/.05, L = (k, x) => { P[k] += f*(x - P[k]); };
    L('motor', Tm*v0M); L('pumpe', hyd.Mp*v0M); L('wandler', wandler.Pv); L('wk', this._wk); L('kuppl', Pk); L('schlepp', Ps); L('zahn', Pz); L('achse', Pa);
    L('reifen', FV*(v[K.RV]*AUTO.r - auto.v) + FH*(v[K.RH]*AUTO.r - auto.v)); L('luft', -Fl*auto.v); L('roll', -MrV*v[K.RV] - MrH*v[K.RH]);
    L('steig', m*G9*gs*auto.v); L('bremse', Math.abs(kern.lam[F.BV]*v[K.RV]) + Math.abs(kern.lam[F.BH]*v[K.RH])); L('beschl', m*ac*auto.v);
    this.liter += motor.kraft/.745; this.lps += dt/.4*(motor.kraft/.745/dt - this.lps);
    // Öltemperatur: 9 l Öl plus ein Teil des Gehäuses, Wärmetauscher mit Thermostat
    const Pw = P.wandler + P.wk + P.kuppl + P.schlepp + P.zahn + P.pumpe*.9, kuehl = this.fehler.kuehler ? 0 : 420*Math.max(0, Math.min(1, (this.Toel - 78)/8));
    this.Toel += dt*(Pw - kuehl*(this.Toel - Math.min(this.Toel, 55)) - 14*(this.Toel - this.Tumg))/(9*.83*2050 + 32*900*.5);
    this.Tmot += dt*(this.Tmot < 90 ? .25 : 0);
    this.t += dt; this.schritte++;
  }
  gleit(i) { const v = this.v; return i === 0 ? v[K.S12] : i === 1 ? v[K.R1] : i === 2 ? v[K.AN] - v[K.R3S4] : i === 3 ? v[K.C3] - v[K.AB] : v[K.R2S3] - v[K.R3S4]; }
  leg(i, T) { const R = this.R[i]; for (let k = 0; k < NK; k++) if (R[k]) this.tau[k] += R[k]*T; }
  reifen(u, k, wr, vf, N) { // Pacejka mit Einlauflänge: im Stand wirkt der Reifen als Feder
    const s = AUTO.relax, rel = wr*AUTO.r - vf; this[u] += DT*(rel - Math.abs(vf)/s*this[u]);
    const lim = .5*s; if (Math.abs(this[u]) > lim) this[u] = Math.sign(this[u])*lim;
    const x = this[u]/s, B = 13/Math.max(.35, this.auto.mue)**.3, C = 1.6, E = -.2, D = this.auto.mue*1.04; this[k] = x;
    return N*(D*Math.sin(C*Math.atan(B*x - E*(B*x - Math.atan(B*x)))) + .55*rel*Math.exp(-3*Math.abs(vf)));
  }
  asr() { // Antriebsschlupfregelung greift über den Zündwinkel ein
    const s = Math.max(this.v[K.RV], this.v[K.RH])*AUTO.r - Math.abs(this.auto.v), z = .5 + .055*Math.abs(this.auto.v), m = this.motor;
    if (!this.auto.asrAn) { m.asr = 1; return; }
    const e = (s - z)/(z + .4); this._ai = Math.min(.95, Math.max(0, (this._ai || 0) + .012*e)); m.asr = Math.max(.05, 1 - this._ai - Math.max(0, Math.min(.5, .35*e)));
  }
}
