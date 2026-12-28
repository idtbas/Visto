// Sechszylinder-Viertakt, kurbelwinkelaufgelöst: Verdichtung, Wiebe-Verbrennung, Ausdehnung, Ladungswechsel
// und Massenkräfte ergeben ein pulsierendes Moment. Der Turbolader baut Druck verzögert auf.
import { MOTOR as M } from './daten.js';
const PI = Math.PI, GR = PI/180, N = 1440;       // Tabellen in 0,5° über 720° KW, 0 = Zünd-OT
const Ak = PI/4*M.B*M.B, r = M.H/2, la = r/M.l, Vh = Ak*M.H, Vc = Vh/(M.eps - 1);
const hubweg = f => r*(1 - Math.cos(f) + (1 - Math.sqrt(1 - la*la*Math.sin(f)**2))/la);
const dhub = f => r*(Math.sin(f) + la*Math.sin(f)*Math.cos(f)/Math.sqrt(1 - la*la*Math.sin(f)**2));
export const VH = Vh*M.z;

function kreis(zund, dauer, feuer) { // Druckverlauf im geschlossenen Teil für 1 bar Saugrohrdruck
  const T = new Float64Array(N), P = new Float64Array(N), k0 = -150*2, k1 = 140*2, g = 1.30;
  const Vi = Vc + Ak*hubweg(150*GR), mK = 1e5*Vi/(287*325)/(14.6), Qz = feuer ? mK*42.5e6*.80 : 0;
  let p = 1e5, xb = 0;
  for (let i = k0; i < k1; i++) {
    const f = i/2*GR, f2 = (i+1)/2*GR, V = Vc + Ak*hubweg(Math.abs(f)), V2 = Vc + Ak*hubweg(Math.abs(f2));
    const s = (i/2 - zund)/dauer, x = s <= 0 ? 0 : 1 - Math.exp(-5*Math.pow(Math.min(1, s), 3));
    const dQ = Qz*(x - xb); xb = x;
    const j = (i + N) % N; P[j] = p; T[j] = p*Ak*dhub(f);
    p = p*Math.pow(V/V2, g) + (g - 1)*dQ/V2;
  }
  return { T, P, m: mK };
}
const Frueh = kreis(-18, 52, true), Spaet = kreis(14, 60, true), Schlepp = kreis(0, 50, false);
export const mK1 = Frueh.m;                        // Kraftstoff je Arbeitsspiel und Zylinder bei 1 bar
const Ein = new Float64Array(N), Aus = new Float64Array(N), Rueck = new Float64Array(N), Osz = new Float64Array(N);
for (let j = 0; j < N; j++) {
  const f = j/2*GR, h = Ak*dhub(f); Rueck[j] = -1e5*h;           // Kurbelraumdruck von unten
  const g = j/2;
  if (g >= 140 && g < 180) { const u = (g - 140)/40; Aus[j] = 1e5*h*(1 + 1.6*(1 - u)); }
  else if (g >= 180 && g < 360) Aus[j] = 1e5*h;
  else if (g >= 360 && g < 570) Ein[j] = 1e5*h;
  const e = 1e-3, s1 = dhub(f), s2 = (dhub(f + e) - dhub(f - e))/(2*e); Osz[j] = -M.mosz*s1*s2; // × ω²
}
const mittel = T => { let s = 0; for (const x of T) s += x; return s/N*M.z; };
const mF = mittel(Frueh.T), mS = mittel(Spaet.T), mL = mittel(Schlepp.T), mE = mittel(Ein), mA = mittel(Aus), mR = mittel(Rueck);
export const KENN = { mF, mS, mL, mE, mA, mR };
export const VERSATZ = [0,1,2,3,4,5].map(z => z*240);     // Zündabstand 120° KW

export function interp(T, x) {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i-1], b = T[i]; return a[1] + (b[1]-a[1])*(x-a[0])/(b[0]-a[0]); }
  return T[T.length-1][1];
}

export class Motor {
  constructor() {
    this.phi = 0; this.p = .4; this.lade = 0; this.an = true; this.starter = 0;
    this.pz = new Float64Array(6).fill(.4); this.feuer = new Uint8Array(6).fill(1); this.spaet = new Float64Array(6);
    this.Iidle = 30; this.Tsoll = 0; this.cut = false; this.Tm = 0; this.Tmom = 0; this.kraft = 0; this.mf = 0;
    this.eingriff = 1; this.asr = 1; this.kalt = 0; this.pAus = 1.05; this.zuend = 0; this.druck = new Float64Array(6); this.aussetz = 0;
  }
  reibung(w) { const n = Math.abs(w)*30/PI; return (13 + .0031*n + 4.2e-7*n*n)*(1 + 1.6*this.kalt); }
  voll(n) { return interp(M.voll, n)*(this.staerke || 1); }
  // indiziertes Moment ↔ Saugrohrdruck (Mittelwerte)
  pFuer(Tind, s = 0) { const a = mF*(1-s) + mS*s; return (Tind - mA*this.pAus - mR)/(a + mE); }
  steuer(w, wunsch, dt, leerZiel) {
    // Motorsteuergerät: Fahrerwunsch, Leerlaufregler, Schubabschaltung, Begrenzer, Eingriffe von Getriebe und ASR
    const n = w*30/PI, Tr = this.reibung(w);
    if (!this.an) { this.cut = true; this.p += dt/.05*(.95 - this.p); this.Tsoll = 0; return; }
    const e = leerZiel - n;
    if (n < leerZiel + 350) this.Iidle = Math.min(150, Math.max(-12, this.Iidle + dt*e*.55)); else this.Iidle += dt*2*(8 - this.Iidle);
    const leer = n < leerZiel + 600 ? Math.max(-20, this.Iidle + e*.34) : 0;
    let T = Math.max(wunsch, 0) + Math.max(-15, leer*(1 - Math.min(1, wunsch/140)));
    this.Tsoll = T;
    if (wunsch < 1 && n > leerZiel + 620) this.cut = true;
    else if (wunsch > 3 || n < leerZiel + 300) this.cut = false;
    if (n > M.nMax) this.begr = true; else if (n < M.nMax - 90) this.begr = false;
    const Tmax = this.voll(n); T = Math.min(T, Tmax);
    // Luftpfad: Saugrohr schnell, Ladedruck mit Turboloch
    let ps = this.pFuer(T + Tr); if (this.cut) ps = .28; ps = Math.min(3.4, Math.max(.16, ps)); // p zählt nur die Frischladung, ohne Restgas
    // Leerlauf: Unter der kleinsten sinnvollen Füllung wird das Moment über späte Zündung geregelt
    this.spL = this.cut || ps > .25 ? 1 : Math.max(mS/mF, Math.min(1, (T + Tr - mE*ps - mA*this.pAus - mR)/(mF*ps)));
    const ziel = Math.max(0, ps - .98), bmax = Math.max(0, this.pFuer(Tmax + Tr) - .98);
    const tauL = ziel > this.lade ? .10 + 520/Math.max(700, n) : .16;
    this.lade += dt/tauL*(Math.min(ziel*1.02, bmax) - this.lade);
    const pz = Math.min(ps, .98 + Math.max(0, this.lade)), tm = .022 + 45/Math.max(500, n);
    this.p += dt/tm*(pz - this.p);
    this.pAus += dt/.08*(1.03 + .42*Math.max(0, this.p - 1) + 2.2e-9*n*n*this.p - this.pAus);
    this.soll = Math.min(this.eingriff, this.asr, this.spL);
  }
  // Moment an der Kurbelwelle in diesem Augenblick
  moment(w, dt) {
    const alt = this.phi; let phi = alt + w*dt*(180/PI)*2; if (phi >= N) phi -= N; if (phi < 0) phi += N; this.phi = phi;
    let T = 0, mitt = 0; this.kraft = 0;
    const s = Math.min(1, Math.max(0, (1 - this.soll)*mF/(mF - mS))), grenz = mS/mF; // erst Zündwinkel nach spät, dann einzelne Zylinder aus
    const dreht = w > 24;
    for (let z = 0; z < 6; z++) {
      let j = phi + VERSATZ[z]; if (j >= N) j -= N;
      let ja = alt + VERSATZ[z]; if (ja >= N) ja -= N;
      const i = j|0;
      if (ja < 1140 && j >= 1140) { // Einlass schließt: Ladung und Zündung dieses Zylinders stehen fest
        this.pz[z] = this.p; this.spaet[z] = s;
        let mager = false; if (this.soll < grenz) { this.luecke = (this.luecke || 0) + 1 - this.soll/grenz; if (this.luecke >= 1) { this.luecke -= 1; mager = true; } }
        const aus = this.aussetz && z === 2;
        this.feuer[z] = !this.cut && !this.begr && !mager && !aus && dreht ? 1 : 0; this.zuend++;
        if (this.feuer[z]) this.kraft += mK1*this.p*1.02;
      }
      const u = this.spaet[z], pz = this.pz[z];
      const g = this.feuer[z] ? Frueh.T[i]*(1-u) + Spaet.T[i]*u : Schlepp.T[i];
      T += pz*g + this.p*Ein[i] + this.pAus*Aus[i] + Rueck[i] + w*w*Osz[i];
      mitt += this.feuer[z] ? (mF*(1-u) + mS*u)*pz : mL*pz;
      this.druck[z] = pz*(this.feuer[z] ? Frueh.P[i]*(1-u) + Spaet.P[i]*u : Schlepp.P[i])/1e5 || (i < 1000 ? this.pAus : this.p);
    }
    const st = Math.max(-1, Math.min(1, w/3));
    const Tr = this.reibung(w)*st, start = this.starter && w < 32 ? 190*(1 - w/40) : 0;
    this.Tm = mitt/6 + mE*this.p + mA*this.pAus + mR - Tr;  // Mittelwert über ein Arbeitsspiel
    this.Tmom = T - Tr + start;
    return this.Tmom;
  }
}
