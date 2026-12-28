// Hydrodynamischer Drehmomentwandler nach Hrovat/Tobler: vier Zustände (Pumpe, Turbine, Leitrad, Ölstrom).
// Momente folgen aus der Drallbilanz des umlaufenden Öls, Verluste aus Stoß an den Schaufelkanten und Reibung.
import { WANDLER as W } from './daten.js';
const t = d => Math.tan(d*Math.PI/180);
let Rp, Rt, Rs, A, Lf;
export const RADIEN = {};
// Baugröße geometrisch ähnlich verändern
export function groesse(sk) { W.skala = sk; Rp = W.Rp*sk; Rt = W.Rt*sk; Rs = W.Rs*sk; A = W.A*sk*sk; Lf = W.Lf*sk; Object.assign(RADIEN, { Rp, Rt, Rs, A }); }
groesse(W.skala);
const ap = t(W.ap), at = t(W.at), as = t(W.as), ap1 = t(W.ap1), at1 = t(W.at1), as1 = t(W.as1);
const reib = W.f*(3 + ap*ap + at*at + as*as);
export class Wandler {
  constructor() { this.V = 0; this.Tp = 0; this.Tt = 0; this.Ts = 0; this.Pv = 0; }
  // schreibt die Momente auf Pumpe, Turbine, Leitrad in this und führt den Ölstrom fort
  schritt(wp, wt, ws, rho, dt) {
    const V = this.V, m = rho*A*V;              // Massenstrom im Kreislauf
    const dp = (wp*Rp + V*ap)*Rp, dT = (wt*Rt + V*at)*Rt, ds = (ws*Rs + V*as)*Rs; // Drall an den Austritten
    this.Tp = -m*(dp - ds); this.Tt = -m*(dT - dp); this.Ts = -m*(ds - dT);
    const a = Rs*(ws - wp) + V*(as - ap1), b = Rp*(wp - wt) + V*(ap - at1), c = Rt*(wt - ws) + V*(at - as1);
    // Der Stoßansatz gilt je Kilogramm Durchfluss. Ohne Durchfluss gibt es keinen Stoß, sonst käme die Strömung aus dem Stillstand nie in Gang.
    const V0 = .04*Rp*Math.max(Math.abs(wp), Math.abs(wt), 5), st = V*V/(V*V + V0*V0);
    const vl = .5*(st*(W.Cp*a*a + W.Ct*b*b + W.Cs*c*c) + reib*V*V)*Math.sign(V || 1);
    const an = wp*(dp - ds) + wt*(dT - dp) + ws*(ds - dT);
    this.Pv = Math.abs(m*vl);
    let n = V + dt/Lf*(an - vl);
    if (V > 0 && n < 0 && an <= 0) n = 0;       // kein Ruckeln um den Stillstand
    this.V = n < 0 ? Math.max(n, -20) : n;
  }
  get Q() { return this.V*A; }
}
// stationäre Kennlinie für Anzeige und Steuergerät
export function kennlinie(rho = W.rho0, wp = 200) {
  const L = [];
  for (let k = 0; k <= 48; k++) {
    const nu = k/50, w = new Wandler(); w.V = 6; let ws = 0;
    for (let i = 0; i < 9000; i++) { w.schritt(wp, nu*wp, ws, rho, 1.5e-4); ws = Math.max(0, ws + 1.5e-4*w.Ts/.006); }
    L.push({ nu, mu: Math.max(0, w.Tt/-w.Tp), lam: -w.Tp/(wp*wp), eta: Math.max(0, nu*w.Tt/-w.Tp), ws: ws/wp });
  }
  return L;
}
