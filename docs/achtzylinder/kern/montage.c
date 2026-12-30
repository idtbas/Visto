// ---------- Montage: Was ausgebaut, abgezogen, vertauscht oder lose ist. Alles null heißt: alles sitzt, wie es soll; dann rechnet der Motor genau wie ohne diese Datei ----------
// Allgemein: 1 = fehlt. Nummern wie MO in js/montage.js
enum { MO_KW, MO_NW, MO_KLOPF, MO_PEDAL, MO_DK, MO_ECU, MO_AKKU, MO_ANLK, MO_ANL, MO_LIMA, MO_PUMPE, MO_LEITUNG, MO_WPUMPE, MO_THERMO, MO_LUEFTER, MO_OELPUMPE, MO_OELFILTER, MO_ZAHN, MO_SCHWUNG, MO_DROSSEL, MO_ABTRIEB, MO_BREMSE, MO_KURBEL, MO_GANG,
  MO_MAGER, MO_FETT, MO_FALSCH, MO_OEL, MO_OELD, MO_WASSER, MO_BENZIN, MO_DECKEL, MO_REIB, MO_LAGER, MO_MASSE, MO_KRAFT, MO_ZWANG, MO_ANZ = 64 };
// Je Zylinder 16 Werte. MZ_VE, MZ_VA: 1 Nockenwelle fehlt, Ventil bleibt zu; 2 Ventil fehlt, Kanal bleibt offen; 3 Steuertrieb fehlt, Nocke steht still
enum { MZ_FUNKE, MZ_KABEL, MZ_DUESE, MZ_LOCH, MZ_RINGE, MZ_DICHT, MZ_VE, MZ_VA, MZ_VERE, MZ_VERA, MZ_KOLBEN, MZ_PLEUEL, MZ_SPIEL, MZ_KRUMM };
static f mont[MO_ANZ + MZ*16]; EXPORT(montage) f *montage_(void) { return mont; }
static int mA, stromAus, mKrumm; static f nockT[MZ], nockA[MZ], leckS, leckV, leckM, leckX[3], pleuelT, falschL; // nockT: Winkel, bei dem die Nockenwelle stehen blieb
#define MZY(j, k) mont[MO_ANZ + 16*(j) + (k)]
#define AN_ (stromAus ? 0.f : ein[P_AN])
// ---------- Kennfelder vom Laptop: 8 Drehzahlen × 6 Füllungen ----------
// 0: aktiv, 1 bis 8: Drehzahlen, 9 bis 14: Füllungen, ab 16 je 48 Werte: Zündung früher um Grad, Wärme aus dem Benzin, Brenndauer, Anteil Aussetzer, Temperatur des Restgemischs
static f kf[16 + 5*48]; EXPORT(kennfeld) f *kennfeld_(void) { return kf; }
static void kfLies(f n, f l) {
  int i = 0, k = 0; while (i < 6 && n > kf[2 + i]) i++; while (k < 4 && l > kf[10 + k]) k++;
  const f a = grenze((n - kf[1 + i])/maxi(1, kf[2 + i] - kf[1 + i]), 0, 1), b = grenze((l - kf[9 + k])/maxi(.01f, kf[10 + k] - kf[9 + k]), 0, 1);
  for (int m = 0; m < 5; m++) { const f *t = kf + 16 + 48*m + 8*k + i; kfX[m] = (t[0]*(1 - a) + t[1]*a)*(1 - b) + (t[8]*(1 - a) + t[9]*a)*b; }
}
static f pv13(f pr) { return pr < .5283f ? .6847f : wurzel(maxi(0, 7*(hoch(pr, 1.42857f) - hoch(pr, 1.71429f)))); }
// Loch vom Brennraum nach außen, Fläche in mm²; positiv heraus. Herein kommt Luft ohne Benzin
INL void leck(Zyl *z, f A, f *dmE, f *dU, f *dmx) {
  f mo; A *= .75e-6f; if (z->p > P0*1.0005f) { mo = A*z->p/wurzel(RG*z->T)*pv13(P0/z->p); *dU -= mo*(uvonT(z->T) + RG*z->T); *dmx -= mo*z->x; } else if (z->p < P0*.9995f) { mo = -A*P0/wurzel(RG*300)*pv13(z->p/P0); *dU -= mo*(uvonT(300) + RG*300); } else return;
  *dmE += mo; leckM += mo; leckV += betrag(mo)*mini(betrag(z->p - P0)*1e-5f, 8);
}
// Ventile, wenn etwas an Nockenwelle, Kette oder Federn nicht stimmt. Ist die Kette übergesprungen, trifft das Ventil den Kolben und verbiegt
static void montVentile(int j, f th, f V, f dth, f *hE, f *hI) {
  const int a = (int)MZY(j, MZ_VA), e = (int)MZY(j, MZ_VE); const f vE = MZY(j, MZ_VERE), vA_ = MZY(j, MZ_VERA);
  if (vA_ != 0) *hE = hebung(um(th - vA_ - (360 - ausL)), halbA_); if (vE != 0) *hI = hebung(um(th - vE - (360 + einL)), halbE_);
  if (a == 3) *hE = hebung(um(nockT[j] - (360 - ausL)), halbA_); if (e == 3) *hI = hebung(um(nockA[j] - (360 + einL)), halbE_);
  if (a == 1) *hE = 0; if (e == 1) *hI = 0; if (a == 2) *hE = 1; if (e == 2) *hI = 1;
  if ((vE != 0 || vA_ != 0 || a == 3 || e == 3) && !((mKrumm >> j) & 1) && MZY(j, MZ_KOLBEN) < .5f && dth > 0) { const f x = (V - VC)/AK + .0050f; // Abstand vom Kolben zum oberen Totpunkt samt Ventiltaschen
    if ((a != 1 && a != 2 && *hE*K(LA) > x) || (e != 1 && e != 2 && *hI*K(LE) > x)) { mKrumm |= 1 << j; st[ST_KRUMM] = (f)mKrumm; stoss[j] += 260; ruckIn += 4; klackB += 5; om *= .93f; } }
  if ((mKrumm >> j) & 1) { *hE = maxi(*hE, .045f); *hI = maxi(*hI, .035f); }
}
// Vertauschte Zündkabel: Der Funke kommt, wenn der andere Zylinder dran wäre. Rückgabe 0: ganz normal, 1: verbrennt zur falschen Zeit, 2: zündet nicht im Zylinder
static int fremdFunke(int j, Zyl *z) { int k = (int)MZY(j, MZ_KABEL) - 1; if (k < 0 || k >= nz || k == j) return 0; f d = um(Z[k].phi - z->phi); if (betrag(d) < 1) return 0; if (d > -118 && d < 125) { z->zs += d; return 1; }
  if (d > -345 && d < -190 && z->fr > .1f*1.2f*VH && zufall() > -.2f) { plU *= 1.10f + .16f*maxi(0, 1 - V_REL); st[ST_PATSCH] = 1; leckS += 26; ruckIn += 1.2f; } // Funke bei offenem Einlass: Es patscht ins Saugrohr
  return 2; }
static void montStart(void) { for (int j = 0; j < MZ; j++) nockT[j] = nockA[j] = 1e6f; leckS = leckV = leckM = leckX[0] = leckX[1] = leckX[2] = pleuelT = falschL = 0; stromAus = 0; }
static void montSteuern(f d) { // jede Millisekunde
  f s = 0; for (int k = 0; k < MO_ANZ + MZ*16; k++) s += betrag(mont[k]); mKrumm = (int)st[ST_KRUMM]; mA = s != 0 || mKrumm || st[ST_BRUCH] > .5f; if (st[ST_PATSCH] > 0) st[ST_PATSCH] = maxi(0, st[ST_PATSCH] - 6*d);
  if (!mA) { stromAus = 0; return; }
  for (int j = 0; j < nz; j++) { f th = um(theta - Z[j].phi); if (MZY(j, MZ_VA) != 3) nockT[j] = 1e6f; else if (nockT[j] > 9e5f) nockT[j] = th; if (MZY(j, MZ_VE) != 3) nockA[j] = 1e6f; else if (nockA[j] > 9e5f) nockA[j] = th; }
  // Strom: Ohne Batterie hält nur die laufende Lichtmaschine die Zündung am Leben
  { const int lauf = nIst > .5f*K(LEER), laedt = lauf && mont[MO_LIMA] < .5f; stromAus = (mont[MO_AKKU] > .5f && !laedt) || (!laedt && ein[P_STOFFE] > .5f && st[ST_AKKU] < .02f); }
  // Pleuellager lose: Es klopft, dann reißt es
  if (st[ST_BRUCH] < .5f) { f m_ = 0; int w = -1; for (int j = 0; j < nz; j++) { f q = MZY(j, MZ_PLEUEL); if (q > m_) { m_ = q; w = j; } if (q > 0 && nIst > 60) { static f v[MZ]; f a = um(theta - Z[j].phi); if (v[j]*a < 0 && betrag(a) < 60) kolbS[j] += q*(1.4f + 2.2f*nIst/K(ROT)); v[j] = a; } }
    if (w >= 0) { f rel = nIst/K(ROT); pleuelT += d*m_*(.02f + 1.6f*rel*rel*rel); if (pleuelT > 1) { pleuelT = 0; st[ST_BRUCH] = (f)(w + 1); klackB += 12; ruckIn += 22; festK = 1; leckS += 60; om *= .8f; if (rel > .55f) st[ST_FEST] = 1; } } }
  else { int w = (int)st[ST_BRUCH] - 1; if (w >= 0 && w < MZ) { static f v; f a = um(theta - Z[w].phi); if (v*a < 0 && betrag(a) < 60 && nIst > 60) { klackB += .9f; kolbS[w] += 9; } v = a; } }
}
// Kolben ohne Verbindung: abgerissenes Pleuel oder ausgebaut
INL int ohneKolben(int j) { return MZY(j, MZ_KOLBEN) > .5f || (int)st[ST_BRUCH] == j + 1; }
// Zischen und Puffen aus Löchern, Patschen ins Saugrohr, Falschluft pfeift
static f montTon(void) { if (!mA && leckS == 0 && leckX[1] == 0) return 0; f n = zufall(), dm = (leckM/teil - leckX[2])*fs; leckX[2] = leckM/teil; f y = grenze(dm*.05f, -40, 40) + n*wurzel(leckV/teil)*3.2f; leckM = leckV = 0;
  y += leckS*(.5f + .5f*n); leckS *= 1 - 90/fs; if (leckS < 1e-3f) leckS = 0; if (falschL > 0 && nIst > 60) { f dp_ = maxi(0, P0 - plP)*1e-5f; y += falschL*dp_*n*.8f; }
  leckX[0] += (y - leckX[0])*.45f; leckX[1] += (leckX[0] - leckX[1])*.45f; if (betrag(leckX[1]) < 1e-7f) leckX[0] = leckX[1] = 0; return leckX[1]; }
