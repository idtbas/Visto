// Sechszylinder-Diesel nach dem Vorbild des Audi 3.0 TDI (A6 4F): Gasdynamik, Einspritzung, Zündverzug, VTG-Lader, Partikelfilter, Wandlerautomatik.
// Der Klang entsteht aus Zylinderdruck und Gasströmung, nichts davon ist aufgenommen.
// Werksangaben (SSP 325 und 350): 90°-V6, 83,0 x 91,4 mm, 17,0:1, Zündfolge 1-4-3-6-2-5, Hubzapfen 30° versetzt, 450 Nm bei 1400 bis 3250, 171 kW bei 4000.
// Rohrmaße, Pleuellänge, Lader- und Dämpferdaten sind Annahmen in üblicher Größe.
#include "gas.c"

#define NZYL 6
#define BOHR .083f
#define HUB .0914f
#define PLEUEL .160f
#define VDICHT 17.0f
#define AK (PI/4*BOHR*BOHR)
#define VH (AK*HUB)
#define VC (VH/(VDICHT - 1))
#define HU 42.6e6f        // Heizwert
typedef struct { f m, U, p, T, V, x; f wz, phi, cp_, sp_; int bank; f gut, lE, lI, seit; f soi[4], rest[4], fl[4], vor[4], br[4], reif[4]; int nE, plan; f verbr, tz, rx, ry_, rk; } Zyl; // tz: Zündverzug, rx, ry_, rk: Nachklingen der Gassäule
static Zyl Z[NZYL];
static const f FOLGE[NZYL] = { 0, 480, 240, 120, 600, 360 };   // Zündwinkel Zylinder 1..6
static f theta, om, J = .30f;
static int kr[6], sr[6], sammler[2], abg0, oxi, abg1, dpf, abg2, msd, abg3, seit_[2], ka1[2], zwi[2], ka2[2], tip[2], anS, ansR, lad1, lad2;
static f plM, plU, plP, plT, plX;                              // Saugverteiler
static f tuM, tuU, tuP, tuT;                                   // Sammelstelle vor der Turbine
static f llM, llU, llP, llT;                                   // Ladeluftkühler
static f kaM, kaU, kaP, kaT;                                   // Luftfilterkasten
#define PLV .0050f
#define TUV .0009f
#define LLV .0065f
#define KAV .0110f
static f pumpL, psiL = .7f, lader, vtg, vtgI, mVd, laderPh, turbP, verdP;         // Lader: Winkelgeschwindigkeit, Leitschaufeln 0 zu .. 1 auf
static f gasM, agr, klappeS = 1, abstell;                      // Moment, Abgasrückführung, Drosselklappe
#define RV .0290f         // Radius Verdichterrad
#define JL 4.2e-5f

enum { P_GAS, P_BREMSE, P_AN, P_MODUS, P_GANG, P_ORT, P_RAUM, P_KURBEL, P_KLAPPE, P_WOLLE, P_KAT, P_KRUEMMER, P_KNALL, P_PEGEL, P_PRUEFN, P_ZEIT, P_MISCH, P_TEMPO, P_X, P_LAUT, P_WIRBEL, P_MX, P_MY, P_MZ, P_DREH, P_TYP, P_AUTO, P_GAIN, P_STRASSE, P_ANLAGE, P_FAECHER, P_WEITE, P_KERZEN, P_AUSFALL, P_GRENZE, P_HART, P_VOR, P_KLIMA, P_LUFTF, P_REGEN, P_ANZ = 48 };
static f ein[P_ANZ];
EXPORT(ein) f *ein_(void) { return ein; }

static f hebung(f d, f halb) { f x = d/halb; x = 1 - x*x; return x > 0 ? x*x : 0; }
INL f um(f x) { return x - 720*boden(x/720 + .5f); } // -360..360
typedef struct { int i; f a, b, k, D, c; } Wirbel;
static Wirbel W[40]; static int nW;
static void wirbel(int ro, f x, f k) { Rohr *q = &R[ro]; int i = q->s + (int)(x*(q->n - 1)); W[nW++] = (Wirbel){ i, 0, 0, k, 2*wurzel(A[i]/PI), 0 }; }
#define NQ 5              // Quellen: Endrohr rechts, links, Ansaugung und Kühler, Motorblock, Unterboden
static f qX[NQ], qY[NQ], qZ[NQ], qR[2][3];

// ---------- Rohrnetz. Anlage 0: Serie, 1: gerade Rohre hinter dem Filter, 2: ohne Filter und Dämpfer, 3: hinter dem Lader ist Schluss ----------
static int anl;
static void einsatz(int ro, f w, f a, int art) { R[ro].kat = art; for (int k = 0; k < R[ro].n; k++) { int i = R[ro].s + k; rlin[i] = w; hk[i] = 22.f; A[i] *= a; vi[i] /= a; } for (int k = 0; k <= R[ro].n; k++) Af[R[ro].s + k] *= a; }
static void netz(void) {
  anl = (int)ein[P_ANLAGE]; f wo = ein[P_WOLLE], w = ein[P_WEITE]; if (w < .5f) w = 1; nR = nZ = nW = 0;
  static const f lk_[6] = { .205f, .150f, .110f, .105f, .155f, .200f }; // Krümmer im Innen-V, luftspaltisoliert; der Lader sitzt hinten
  for (int k = 0; k < 6; k++) kr[k] = rohr(.070f + lk_[k], .030f, .034f, 0, 700);
  for (int b = 0; b < 2; b++) sammler[b] = rohr(b ? .15f : .13f, .038f, .042f, 0, 720);
  abg0 = rohr(anl == 3 ? .55f : .20f, .060f, .063f*w, 0, 640); wirbel(abg0, .3f, .10f);
  if (anl < 3) {
    oxi = rohr(.12f, .118f, .118f, 0, 640); if (anl < 2) einsatz(oxi, 2300, .74f, 1);
    abg1 = rohr(.26f, .063f*w, .063f*w, 0, 600); wirbel(abg1, .5f, .06f);
    dpf = rohr(.26f, anl == 2 ? .063f : .144f, anl == 2 ? .063f : .144f, 0, 590); if (anl < 2) einsatz(dpf, 3400, .52f, 2);
    abg2 = rohr(1.25f, .063f*w, .063f*w, 0, 520); wirbel(abg2, .3f, .055f); wirbel(abg2, .8f, .055f);
    msd = rohr(.52f, anl ? .063f*w : .072f, anl ? .063f*w : .072f, 0, 470); if (!anl && wo > .02f) daempfer(msd, .050f, 500.f, .035f, mini(1, 3.5f*wo));
    abg3 = rohr(.70f, .063f*w, .063f*w, 0, 450); wirbel(abg3, .5f, .055f);
    for (int b = 0; b < 2; b++) { // geteilt nach rechts und links, je ein Endtopf mit zwei Kammern
      seit_[b] = rohr(b ? .98f : 1.16f, .048f*w, .048f*w, 0, 430); wirbel(seit_[b], .5f, .055f);
      ka1[b] = rohr(.23f, anl ? .048f*w : .165f, anl ? .048f*w : .165f, 0, 410); zwi[b] = rohr(.15f, .048f*w, .048f*w, 0, 400); ka2[b] = rohr(.20f, anl ? .048f*w : .165f, anl ? .048f*w : .165f, 0, 390);
      if (!anl && wo > .02f) { daempfer(ka1[b], .020f, 600.f, .035f, mini(1, 5*wo)); daempfer(ka2[b], .020f, 600.f, .035f, mini(1, 5*wo)); }
      tip[b] = rohr(.24f, .050f*w, .058f*w, 0, 385); wirbel(tip[b], .4f, .06f);
    }
  } else oxi = abg1 = dpf = abg2 = msd = abg3 = seit_[0] = seit_[1] = ka1[0] = ka1[1] = zwi[0] = zwi[1] = ka2[0] = ka2[1] = tip[0] = tip[1] = abg0;
  for (int b = 0; b < 2; b++) { f s = b ? 1 : -1; int o = anl == 3; qX[b] = o ? 1.10f : -2.52f; qY[b] = o ? .03f*s : s*.60f; qZ[b] = o ? .24f : .31f; qR[b][0] = o ? -.9f : -1; qR[b][1] = 0; qR[b][2] = o ? -.42f : 0; }
  qX[2] = 2.30f; qY[2] = -.35f; qZ[2] = .62f; qX[3] = 1.78f; qY[3] = 0; qZ[3] = .68f; qX[4] = .85f; qY[4] = -.10f; qZ[4] = .18f;
  zA = nZ;
  for (int k = 0; k < 6; k++) sr[k] = rohr(.27f, .040f, .037f, 2, 325);
  lad2 = rohr(.85f, .055f, .055f, 2, 320); lad1 = rohr(.75f, .047f, .052f, 2, 380); ansR = rohr(.42f, .066f, .052f, 1, 300); anS = rohr(.48f, .072f, .076f, 1, 296);
  zE = nZ; wirbel(ansR, .7f, .06f); wirbel(anS, .5f, .05f);
  for (int k = 0; k < nR; k++) { f g = R[k].luft ? GF : GA, c = maxi(R[k].dx/dt*.93f - 180, 420), T = R[k].luft == 1 ? 900 : mini(2400, c*c/(g*RG)); for (int i = R[k].s - 1; i <= R[k].s + R[k].n; i++) { tmz[i] = RG*T/(g - 1); tv[i] = R[k].dx/dt*.96f; ldm[i] = dt/lm[i]; lnn[i] = 1/(1 + dt*lr[i]/lm[i]); ry[i] = Y[i] = fy[i] = gl[i] = 0; dA_[i] = i < R[k].s || i == R[k].s + R[k].n ? 0 : 2*(Af[i+1] - Af[i])/(Af[i+1] + Af[i]); za_[i] = .12f/wurzel(maxi(A[i], 1e-5f)/PI); } } gem = 0;
}
#include "muendung.c"

// ---------- Zylinder ----------
#define CV0 690.f
#define CV1 .16f
INL f uvonT(f T) { return T*(CV0 + .5f*CV1*T); }
INL f Tvonu(f x) { return (-CV0 + wurzel(CV0*CV0 + 2*CV1*maxi(x, 1e4f)))/CV1; }
static f sinT, cosT; static u32 zaehler;
static f stoss[8], tick[8], druckS[6];       // Schläge, Klicken der Piezo-Injektoren, Druckänderung je Zylinder
static f qSoll, qIst, soiH, rail = 300, nVorE, kaltT, luftKg = 5e-4f, lambda = 3, restgas; static int schub; // Menge in mg je Hub, Beginn Haupteinspritzung, Raildruck in bar
static f regenP; // Partikelfilter wird freigebrannt
static f nIst, drehW, nSeg, segT, segW; // nSeg: Drehzahl gemittelt über 120° Kurbelwinkel, so misst auch das echte Steuergerät

static void planen(Zyl *z) { // Steuergerät legt kurz vor OT die Einspritzungen dieses Zylinders fest
  int j = (int)(z - Z); f q = qIst; z->nE = 0; for (int k = 0; k < 4; k++) z->rest[k] = z->fl[k] = z->vor[k] = z->br[k] = z->reif[k] = 0; z->verbr = 0;
  luftKg += .05f*(z->m*(1 - z->x) - luftKg); restgas += .05f*(z->x - restgas);
  if (q < .5f || ein[P_AN] < .5f || drehW < 900) return; // erst nach zweieinhalb Umdrehungen kennt das Steuergerät die Kurbelstellung
  if (((int)ein[P_KERZEN] >> j) & 1) return; // Injektor abgesteckt
  f gdms = 6*nIst*1e-3f, v = ein[P_VOR]; // Grad je Millisekunde
  int nv = v > 2.5f ? 0 : v > 1.5f ? 1 : v > .5f ? 2 : regenP > .5f ? mini(nVorE, 1) : nVorE; f qv = grenze(1.0f + .035f*q, 1.f, 1.9f), soi = soiH;
  static const f ab[2] = { 1.05f, 2.15f }; // Abstand der Voreinspritzungen in ms
  for (int k = nv - 1; k >= 0; k--) { int e_ = z->nE++; z->soi[e_] = soi - ab[k]*gdms - 1.5f + .25f*glocke(); z->rest[e_] = qv*(1 + .07f*glocke())*(.96f + .04f*z->gut); q -= qv*.85f; }
  int e_ = z->nE++; z->soi[e_] = soi + .12f*glocke(); z->rest[e_] = maxi(q, 1.5f)*z->gut*(1 + .010f*glocke());
  if (regenP > .5f && z->nE < 4 && q < 40) { int n_ = z->nE++; z->soi[n_] = 34 + glocke(); z->rest[n_] = 3.5f*z->gut; } // späte Einspritzung heizt den Partikelfilter auf
}

INL void zylinder(int j, f dth) {
  Zyl *z = &Z[j]; f th = um(theta - z->phi), s = sinT*z->cp_ - cosT*z->sp_, c = cosT*z->cp_ + sinT*z->sp_;
  const f a = HUB/2, l = PLEUEL; f q = wurzel(l*l - a*a*s*s), V = VC + AK*(a + l - a*c - q), dV = AK*(a*s + a*a*s*c/q), VA = z->V; z->V = V;
  f dE = um(th - 249), dI = um(th - 466), hE = hebung(dE, 126), hI = hebung(dI, 118), dmE = 0, dmI = 0, dU = 0, dmx = 0;
  Ende Ee = ende(kr[j], 0), Ei = ende(sr[j], 1); const f Zz = dt*GA*RG*z->T/V; // der Zylinderdruck gibt schon während des Schritts nach, sonst facht sich die Luftsäule selbst an
  if (hE > 1e-4f) {
    f hu = .0085f*hE, a1 = 2*PI*.026f*hu*.66f, a2 = 2*PI/4*.026f*.026f*.72f, ar = a1*a2/wurzel(a1*a1 + a2*a2), ZE = Ee.Z, mo; Ee.Z += Zz; mo = duese(&Ee, z->p, z->T, ar, GA); Ee.Z = ZE; const f cp = GA/(GA - 1)*RG;
    f h = rand_(kr[j], 0, &Ee, -mo, Ee.P + Ee.Z*mo, cp*z->T);
    dmE = mo; if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; } else { f Tr = h/cp; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo*.7f; }
  } else rand_(kr[j], 0, &Ee, 0, Ee.P, 0);
  if (hI > 1e-4f) {
    f hu = .0085f*hI, a1 = 2*PI*.0287f*hu*.64f, a2 = 2*PI/4*.0287f*.0287f*.62f, ar = a1*a2/wurzel(a1*a1 + a2*a2), ZE = Ei.Z, mo; Ei.Z += Zz; mo = duese(&Ei, z->p, z->T, ar, GF); Ei.Z = ZE; const f cp = GF/(GF - 1)*RG;
    f h = rand_(sr[j], 1, &Ei, -mo, Ei.P + Ei.Z*mo, cp*z->T); dmI = -mo;
    if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; } else { f Tr = h/cp; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo*plX; }
    z->lI = hI;
  } else { rand_(sr[j], 1, &Ei, 0, Ei.P, 0); if (z->lI > 0) { z->lI = 0; stoss[j] += .22f + om*.0010f; z->plan = 1; } }
  if (z->lE > 0 && hE <= 1e-4f) stoss[j] += .22f + om*.0010f; z->lE = hE > 1e-4f ? hE : 0;
  if (z->p > P0) { f bl = 5e-8f*(z->p - P0)/wurzel(RG*z->T); dmE += bl; dU -= bl*(uvonT(z->T) + RG*z->T); dmx -= bl*z->x; } // an den Kolbenringen vorbei
  // Einspritzung und Verbrennung: Kraftstoff verdampft, wartet den Zündverzug ab, das Vorbereitete brennt schlagartig, der Rest so schnell er sich mischt
  if (z->plan && th > -60 && th < 0) { z->plan = 0; planen(z); }
  f dQ = 0;
  if (z->nE && th > -55 && th < 150) {
    f o2 = maxi(0, 1 - z->verbr*14.5e-6f/(z->m*maxi(.05f, 1 - z->x*.9f)))*(1 - .5f*z->x), pb = z->p*1e-5f, frei = 0; int lebt = 0;
    f wuT = wurzel(maxi(rail, 200)/1600.f), rate = 50e3f*wuT;                         // mg je Sekunde durch die Düse
    f tv_ = (.60e-3f - .20e-3f*wuT)/maxi(o2, .06f), tz = 0; if (((zaehler + j) & 3) == 0 || z->tz <= 0) { tz = 2.4e-3f*1.25f*hoch(pb, -1.02f)*ex(2100/z->T)*(1 + 1.3f*z->x); z->tz = tz; } else tz = z->tz;
    for (int k = 0; k < z->nE; k++) {
      if (z->rest[k] > 0 && th >= z->soi[k]) { f d = mini(rate*dt, z->rest[k]); if (z->fl[k] == 0 && z->vor[k] == 0) tick[j] += .7f; z->rest[k] -= d; if (z->rest[k] <= 0) tick[j] -= .5f; z->fl[k] += d; }
      f F = z->fl[k]; if (F + z->vor[k] + z->br[k] < 1e-5f) { lebt |= z->rest[k] > 0; continue; } lebt = 1;
      f ve = F*dt/tv_; z->fl[k] = F - ve; z->vor[k] += ve;
      if (z->reif[k] < 1) { z->reif[k] += dt/tz; if (k && z->reif[k-1] >= 1 && z->reif[k] > .25f) z->reif[k] = 1; continue; } // die Flamme der Voreinspritzung zündet die nächste
      const f tc = 1/1.15e-4f; f x1 = z->vor[k]*dt*tc, x2 = z->br[k]*dt*tc*1.6f; z->vor[k] -= x1; z->br[k] += x1 - x2; frei += x2;
    }
    dQ = frei*1e-6f*HU*.98f; z->verbr += frei; z->x += frei*1e-6f*14.5f/z->m; if (z->x > 1) z->x = 1; if (!lebt) z->nE = 0;
  }
  f m0 = z->m, mn = maxi(m0 + dt*(dmI - dmE), 1e-7f); z->x = grenze((z->x*m0 + dt*dmx)/mn, 0, 1); z->m = mn;
  z->U += dt*dU + dQ - z->p*(V - VA) - dt*z->wz*(z->T - 440 + 60*kaltT);
  if (z->U < mn*1.2e5f) z->U = mn*1.2e5f;
  f T = Tvonu(z->U/mn), pn = mn*RG*T/V; z->U -= .5f*(pn - z->p)*(V - VA)*.999f; T = Tvonu(z->U/mn); pn = mn*RG*T/V;
  f dp_ = pn - z->p; z->T = T; z->p = pn;
  // Die Gassäule in der Brennraummulde klingt nach, wenn das vorbereitete Gemisch zündet (6 bis 7 kHz)
  if (z->nE) { f w = 1.84f*2/BOHR*wurzel(1.35f*RG*T), dps = RG*T/V*dQ/(T*900); z->ry_ += (dps - z->rk)*.05f - dt*w*z->rx; z->rk = dps; z->rx += dt*w*(z->ry_ - .10f*z->rx); dp_ += z->rx*w*dt; } else z->rx = z->ry_ = z->rk = 0;
  druckS[j] += dp_;
  if (((zaehler + j) & 7) == 0) { f cm = 2*HUB*om/(2*PI), w = 2.28f*cm + (z->nE ? 5e-6f*(pn - 1e5f) : 0) + 1.2f; z->wz = 3.26f*1.15f*hoch(pn*1e-3f, .8f)*hoch(T, -.55f)*hoch(w, .8f)*(2*AK + 4*V/BOHR); }
  f sk = (pn - P0)*s; if (sk*z->seit < 0 && betrag(th) < 90) stoss[j] += (.10f + .05f*wurzel(pn*1e-5f))*(1 + 1.6f*kaltT); z->seit = sk; // Kolbenkippen kurz nach OT
  gasM += (pn - P0)*dV;
}

// ---------- Steuergerät, Fahrer, Automatikgetriebe ----------
static f nVor, nD, leerI, zeit, seitStart, gang = 1, gangZ = 1, iIst, iVon, iNach, schaltT, tempo, kupp, hatGas, klappe = 1, anlasser, sperrT, lastM, turbM, wk, wkPh, mMess;
static const f IG[7] = { 0, 4.171f, 2.340f, 1.521f, 1.143f, .867f, .691f }; // 6-Gang-Tiptronic, Datenblatt A6 3.0 TDI quattro
#define IA 3.088f
#define RAD .327f
#define MASSE 1850.f
#include "neben.c"
static f linr(f x, const f *X, const f *Y_, int n) { if (x <= X[0]) return Y_[0]; for (int i = 1; i < n; i++) if (x < X[i]) return mische(Y_[i-1], Y_[i], (x - X[i-1])/(X[i] - X[i-1])); return Y_[n-1]; }
static const f KN[9] = { 700, 1000, 1400, 1750, 2500, 3250, 4000, 4500, 4900 }, KQ[9] = { 30, 42, 62, 60, 62, 66, 65.5f, 54, 0 }, KP[9] = { 1.10f, 1.35f, 2.05f, 2.40f, 2.45f, 2.45f, 2.40f, 2.25f, 2.0f }; // Volllast: Menge und Ladedruck
#define SCHALT .38f
static void setzeGang(f g) { g = grenze(g, 1, 6); if (g == gangZ) return; iVon = iIst; gangZ = g; iNach = IG[(int)g]*IA; schaltT = SCHALT; }
static void geraet(void) {
  const f d = .001f; zeit += d; nIst = om*30/PI; nebenSteuern(d); nD += ((nSeg - nVor)/d - nD)*.02f; nVor = nSeg; f an = ein[P_AN], gas = grenze(ein[P_GAS], 0, 1); int fahrt = ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f;
  if (an > .5f && !anlasserFrei()) anlasser = 0; else if (an > .5f && nIst < 520 && seitStart < 4) { anlasser += (1 - anlasser)*.03f; seitStart += d; } else { anlasser *= .97f; if (anlasser < .01f) anlasser = 0; }
  if (an < .5f) seitStart = 0; if (nIst > 560) seitStart = 5; else if (nIst < 150 && an > .5f && seitStart >= 4 && (seitStart += d) > 5.8f) seitStart = 0;
  kaltT = an > .5f && nIst > 500 ? maxi(kaltT - d/25, 0) : mini(kaltT + d/60, 1);
  // Getriebe
  f pedal = gas;
  if (fahrt) {
    f nT = tempo/RAD*iIst*30/PI, nr = tempo/RAD*IG[(int)gangZ]*IA*30/PI; sperrT -= d;
    if (schaltT > 0) { schaltT -= d; f x = 1 - maxi(schaltT, 0)/SCHALT; iIst = mische(iVon, iNach, stufe(x, .15f, 1)); if (schaltT <= 0) { iIst = iNach; gang = gangZ; sperrT = .5f; } }
    else { iIst = IG[(int)gang]*IA;
      if (ein[P_GANG] < .5f && sperrT < 0) { f ho = 1550 + 2850*hoch(gas, 1.3f), ru = 1050 + 1500*gas*gas; if (nr > ho && gang < 6) setzeGang(gang + 1); else if (gang > 1 && nr < ru && nr*IG[(int)gang-1]/IG[(int)gang] < 4300) setzeGang(gang - 1); }
      if (ein[P_GANG] > .5f && (int)ein[P_GANG] != (int)gang && tempo/RAD*IG[(int)ein[P_GANG]]*IA*30/PI < 4700) setzeGang(ein[P_GANG]); }
    f wz = gangZ > 1.5f && nT > 1150 && !(gas > .85f && nT < 1500) ? 1 : 0; if (schaltT > 0) wz *= .45f; wk += grenze(wz - wk, -6*d, 1.6f*d); kupp = wk;
  } else { wk = 0; kupp = 0; if (tempo > 0) tempo = maxi(0, tempo - 6*d); gang = gangZ = 1; schaltT = 0; iIst = IG[1]*IA; }
  // Fahrerwunsch: das Steuergerät glättet, damit nichts ruckt
  f rampe = pedal > hatGas ? 5.5f : 8.f; hatGas += grenze(pedal - hatGas, -rampe*d, rampe*d);
  f qVoll = linr(nIst, KN, KQ, 9), qf = qVoll*hoch(maxi(hatGas, 1e-3f), 1.15f); if (hatGas < .01f) qf = 0;
  f nSoll = 750 + maxi(130*kaltT, maxi(45*klimaL, 230*regen)), fehl = nSoll - nSeg, rauch = luftKg*1e6f/(14.5f*1.18f); // Rauchgrenze
  if (nIst < nSoll + 350 && nIst > 450) leerI = grenze(leerI + grenze(fehl, -160, 120)*d*.030f, 0, 26); else if (nIst >= nSoll + 350) leerI += (5.f - leerI)*d*2;
  f ql = nIst < 520 ? 24 : grenze(leerI + fehl*.020f - grenze(nD, -4000, 4000)*.0060f, 0, 34); { static f fang; f fz = pedal < .015f && nIst < 1500 && nIst > 450 ? grenze((-(nSeg - nSoll)*3.2f - 260 - nD)*.011f, 0, 24) : 0; fang += (fz - fang)*(fz > fang ? .10f : .02f); ql = maxi(ql, fang); } // Abfangen aus dem Schub
  schub = 0; if (fehl < -320 && nD > -300) { ql = 0; if (hatGas < .01f) schub = 1; }
  qSoll = mini(maxi(qf + (pedal > .02f ? mini(ql, 5) : ql), 0), maxi(rauch, 14)); if (schaltT > 0 && gangZ > gang) qSoll *= .55f; if (schaltT > 0 && gangZ < gang && gas < .1f) qSoll = maxi(qSoll, 9);
  f gr = ein[P_GRENZE] > 1000 ? mini(ein[P_GRENZE], 4700) : 4700; qSoll *= 1 - stufe(nIst, gr - 60, gr + 140);
  qIst += (qSoll - qIst)*(an > .5f ? .12f : .5f); if (an < .5f) qIst = 0;
  regenP = regen;
  // Kennfelder: zwei Voreinspritzungen kalt und nahe Leerlauf, dann eine, bei Volllast keine
  f last = qIst/55; f grenz1 = nIst < 1500 ? 21 : nIst < 2100 ? 12 : -1, grenz2 = nIst < 2400 ? 40 : nIst < 3000 ? 27 : 12; if (nIst > 3500) grenz2 = 0; f hy = 2.5f;
  if (nVorE > 1.5f) { if (qIst > grenz1 + hy) nVorE = 1; } else if (nVorE > .5f) { if (qIst < grenz1 - hy || kaltT > .5f) nVorE = 2; else if (qIst > grenz2 + hy) nVorE = 0; } else if (qIst < grenz2 - hy) nVorE = 1;
  soiH = 2.f - 13.f*grenze((nIst - 800)/3200, 0, 1.15f) - .8f*last - 1.5f*kaltT + 5*regen; rail += (grenze(270 + 23*qIst + .20f*(nIst - 750), 250, 1600) - rail)*.02f;
  // Ladedruck über die Leitschaufeln, Abgasrückführung bei Teillast
  f pS = (1.f + (linr(nIst, KN, KP, 9) - 1)*hoch(grenze(last, .02f, 1), .85f))*1e5f + 1.5e3f, vor = grenze(nIst/4000*(.35f + .65f*last)*1.05f - .02f, .0f, 1), dpL = (llP - pS)*1e-5f; vtgI = grenze(vtgI + dpL*d*1.6f, -.6f, .7f);
  f vz = grenze(vor + dpL*.9f + vtgI, 0, 1); if (nIst < 1150 && last < .3f) vz = .04f; if (schub) vz = maxi(vz, .30f + nIst/7000); vz = maxi(vz, mini(1, (tuP - 2.9e5f)*1.1e-5f)); vtg += grenze(vz - vtg, -7*d, 12*d);
  f az = schub || an < .5f || nIst < 600 ? 0 : (1 - stufe(last, .25f, .55f))*(1 - stufe(nIst, 2400, 3000))*(1 - regen); agr += (az - agr)*.01f;
  klappeS += grenze((an > .5f ? 1 : 0) - klappeS, -5*d, 5*d);
  // Rohrwände werden langsam so warm wie ihr Gas
  if (((int)(zeit*1000) & 7) == 0) for (int k = 0; k < nR && !R[k].luft; k++) for (int i = R[k].s; i < R[k].s + R[k].n; i++) { f Tg = p[i]/(r[i]*RG), z_ = mische(T0, Tg, .82f); Tw[i] += (z_ - Tw[i])*.008f/14; }
}
static f reibm(void) { f cm = 2*HUB*om/(2*PI); return (.86f + .052f*cm + .0012f*cm*cm + .0002f*rail + .6f*kaltT)*1e5f*NZYL*VH/(4*PI) + 9.f; }
static void kurbel(void) {
  f M_ = gasM - reibm()*stufe(om, 0, 6) - nebenM; if (anlasser > 0) M_ += anlasser*maxi(0, 640*(1 - om/34));
  int modus = (int)ein[P_MODUS];
  if (modus == 1) { // Drehmomentwandler mit Überbrückungskupplung, danach Planetengetriebe
    f wt = tempo/RAD*iIst, nu = grenze(wt/maxi(om, 5), 0, 1.4f), n2 = nu*nu, k = nu < 1 ? .0072f*(1 - n2*n2*n2*n2)*(1 - .12f*nu) : -.0040f*(nu - 1)*4, tp = k*om*om, mu = maxi(1.88f - 1.0f*nu, .985f);
    f sl = om - wt; wkPh = grenze(wkPh + dt*sl, -.30f, .30f); f tk = wk*(1500*wkPh + 9*sl), mk = 620*wk; tk = grenze(tk, -mk, mk); if (wk < .01f) wkPh = 0;
    f steh = tempo < .4f && ein[P_BREMSE] > .1f ? .35f : 1; tp *= steh; M_ -= tp + tk; turbM = tp*mu + tk; f br = ein[P_BREMSE]*9.5f*MASSE*(tempo > .05f ? 1 : tempo*20);
    tempo += dt*(turbM*iIst/RAD*.93f - br - (tempo > .1f ? 200 : tempo*2000) - .40f*tempo*tempo)/(MASSE*(1 + .02f*IG[(int)gang])); if (tempo < 0) tempo = 0;
  }
  lastM += (gasM - reibm() - nebenM - lastM)*dt*3;
  if (modus == 2) om += dt*((gasM - reibm() - lastM)/J + (ein[P_PRUEFN]*PI/30 - om)*14); else { f vz = om; om += dt*M_/J; if (om < 0) { f halt = 26*dt/J; om = ein[P_AN] > .5f || modus == 1 ? 0 : vz > 0 ? 0 : maxi(om, -14); om = om < -halt ? om + halt : om < 0 && betrag(gasM) < 26 ? 0 : om; } }
  if (om < 1) drehW = 0; else if (drehW < 1e4f) drehW += om*dt*180/PI;
  segT += dt; segW += om*dt*180/PI; if (segW >= 120) { nSeg = segW/segT/6; segW = segT = 0; } else if (segT > .2f) { nSeg = om*30/PI; segW = segT = 0; }
  theta += om*dt*180/PI; if (theta >= 720) theta -= 720; else if (theta < 0) theta += 720;
}

// ---------- ein Teilschritt ----------
INL void behaelter(f *M_, f *U_, f *P_, f *T_, f dm, f dh, f V, f g, f Tk, f k) { *M_ = maxi(*M_ + dt*dm, 1e-5f); *U_ += dt*dh; f T = *U_/(*M_*RG/(g - 1)); T += dt*k*(Tk - T); T = grenze(T, 200, 1500); *U_ = *M_*RG/(g - 1)*T; *T_ = T; *P_ = *M_*RG*T/V; }
// aus einem Rohrende (heraus positiv) in einen Behälter
INL f rohrInBehaelter(int ro, int re, f pb, f Tb, f a, f g, f *dm, f *dh, f rl) { // rl: linearer Strömungswiderstand, etwa Filterpapier oder Kühlerlamellen
  const f cp = g/(g - 1)*RG; Ende E = ende(ro, re); const f Z0 = E.Z; E.Z += rl; f mo, ar = E.A*a; if (E.P > pb) { f K = 2*E.r*ar*ar; mo = .5f*(-K*E.Z + wurzel(K*K*E.Z*E.Z + 4*K*(E.P - pb))); } else mo = -duese(&E, pb, Tb, ar, g);
  E.Z = Z0;
  f h = rand_(ro, re, &E, mo, E.P - E.Z*mo, cp*Tb); *dm += mo; *dh += mo*(mo > 0 ? h : cp*Tb); return mo;
}
// Verzweigung mit Verlusten: strömt Gas aus einem weiten Topf in ein enges Rohr, fällt der Druck um den Staudruck, sonst facht sich die Säule selbst an
static f altM[MAXR][2];
static void uebergang(int n, const int *ro, const int *re) {
  Ende E[4]; f a = 0, b = 0, Zw[4], weit = 0; for (int k = 0; k < n; k++) { E[k] = ende(ro[k], re[k]); weit = maxi(weit, E[k].A); }
  for (int k = 0; k < n; k++) { f mo = altM[ro[k]][re[k]], v = E[k].A/weit, K = mo < 0 ? 1 - v*v + .45f*(1 - v) + (n > 2 ? .35f : .02f) : (n > 2 ? .2f : 0); Zw[k] = E[k].Z + K*betrag(mo)/(2*E[k].r*E[k].A*E[k].A); a += E[k].P/Zw[k]; b += 1/Zw[k]; }
  f pj = maxi(a/b, 4e3f), mh = 0, ms = 1e-12f, mo[4]; for (int k = 0; k < n; k++) { mo[k] = (E[k].P - pj)/Zw[k]; altM[ro[k]][re[k]] = mo[k]; if (mo[k] > 0) { mh += mo[k]*E[k].h; ms += mo[k]; } }
  f h = mh/ms; if (h < 1e4f) h = E[0].h; for (int k = 0; k < n; k++) rand_(ro[k], re[k], &E[k], mo[k], E[k].P - E[k].Z*mo[k], h);
}
static f zischT, vTurb;
static void schritt(void) {
  zaehler++; gas(1, zA, GA); gas(zA + 1, zE, GF);
  for (int k = 0; k < nR; k++) { int a = R[k].s, b = a + R[k].n - 1;
    r[a-1] = maxi(2*r[a] - r[a+1], .5f*r[a]); u[a-1] = 2*u[a] - u[a+1]; p[a-1] = maxi(2*p[a] - p[a+1], .5f*p[a]); f x = maxi(2*r[b] - r[b-1], .5f*r[b]), y = 2*u[b] - u[b-1], w = maxi(2*p[b] - p[b-1], .5f*p[b]); r[b+1] = x; u[b+1] = y; p[b+1] = w; }
  if (!(stTakt++ & 3)) strecken(); ALLE(steigung) ALLE(fluss)
  sinT = sinus(theta*PI/180); cosT = cosinus(theta*PI/180); f dth = om*dt*180/PI; gasM = 0; for (int j = 0; j < NZYL; j++) zylinder(j, dth);
  const f cpF = GF/(GF - 1)*RG, cpA = GA/(GA - 1)*RG; f dm, dh;
  for (int b = 0; b < 2; b++) { int ro[4] = { kr[3*b], kr[3*b+1], kr[3*b+2], sammler[b] }, re[4] = { 1, 1, 1, 0 }; uebergang(4, ro, re); }
  // Sammelstelle vor der Turbine, Turbine als Düse mit Arbeitsentnahme
  dm = dh = 0; for (int b = 0; b < 2; b++) rohrInBehaelter(sammler[b], 1, tuP, tuT, .92f, GA, &dm, &dh, 0);
  { Ende E = ende(abg0, 0); f ar = mische(1.75e-4f, 7.9e-4f, vtg), mo = duese(&E, tuP, tuT, ar, GA), pv = grenze(E.P/tuP, .15f, 1), eta = .56f + .12f*stufe(vtg, 0, .4f), dT = mo > 0 ? tuT*eta*(1 - ex(.248f*ln(pv))) : 0;
    turbP = mo*cpA*dT; f h = rand_(abg0, 0, &E, -mo, E.P + E.Z*mo, cpA*(tuT - dT)); dm -= mo; dh -= mo*(mo > 0 ? cpA*tuT : h); f vj2 = 2*cpA*tuT*(1 - ex(.248f*ln(pv))); zischT += betrag(mo)*vj2; vTurb += (mo - vTurb)*dt*20; }
  // Abgasrückführung gekühlt in den Saugverteiler
  f mA = 0; if (agr > .01f && tuP > plP) { f ar = .75e-4f*agr; mA = ar*wurzel(2*tuP/(RG*tuT)*(tuP - plP)); dm -= mA; dh -= mA*cpA*tuT; }
  behaelter(&tuM, &tuU, &tuP, &tuT, dm, dh, TUV, GA, 700, .6f);
  if (anl < 3) {
    int k1[8] = { abg0, oxi, abg1, dpf, abg2, msd, abg3 }; for (int k = 0; k < 6; k++) { int ro[2] = { k1[k], k1[k+1] }, re[2] = { 1, 0 }; uebergang(2, ro, re); }
    { int ro[3] = { abg3, seit_[0], seit_[1] }, re[3] = { 1, 0, 0 }; uebergang(3, ro, re); }
    for (int b = 0; b < 2; b++) { int q[5] = { seit_[b], ka1[b], zwi[b], ka2[b], tip[b] }; for (int k = 0; k < 4; k++) { int ro[2] = { q[k], q[k+1] }, re[2] = { 1, 0 }; uebergang(2, ro, re); } }
  }
  // Saugverteiler
  dm = mA; dh = mA*cpF*390; f dx = mA*.75f;
  for (int j = 0; j < NZYL; j++) { Ende E = ende(sr[j], 0); f mo = duese(&E, plP, plT, E.A*.93f, GF); if (mo < 0) mo = maxi((plP - E.P)/E.Z, -1.f); f h = rand_(sr[j], 0, &E, -mo, E.P + E.Z*mo, cpF*plT); dm -= mo; dh -= mo*(mo > 0 ? cpF*plT : h); if (mo > 0) dx -= mo*plX; }
  rohrInBehaelter(lad2, 1, plP, plT, .02f + .84f*klappeS, GF, &dm, &dh, 1500);
  plX = grenze((plX*plM + dt*dx)/maxi(plM + dt*dm, 1e-5f), 0, .8f); behaelter(&plM, &plU, &plP, &plT, dm, dh, PLV, GF, 320, 1.5f);
  // Ladeluftkühler
  dm = dh = 0; rohrInBehaelter(lad1, 1, llP, llT, .9f, GF, &dm, &dh, 9000); rohrInBehaelter(lad2, 0, llP, llT, .9f, GF, &dm, &dh, 9000); behaelter(&llM, &llU, &llP, &llT, dm, dh, LLV, GF, 313, 9.f);
  // Verdichter: Druckaufbau aus der Umfangsgeschwindigkeit, träge Luftsäule dazwischen
  { Ende E1 = ende(ansR, 1), E2 = ende(lad1, 0); f U_ = lader*RV, T1 = E1.p/(E1.r*RG), ph = mVd/(E1.r*maxi(U_, 20)*4*RV*RV), x = maxi(ph - .055f, -.05f)/.165f, psi = .72f*(1 - x*x*(x < 0 ? .5f : 1)); if (psi < .05f) psi = .05f; psiL += (psi - psiL)*dt*350; psi = psiL; // das Rad reagiert träge auf Schwankungen der Strömung

    pumpL += (grenze((.050f - ph)/.03f, 0, 1.5f) - pumpL)*dt*60; f hs = .74f*psi*U_*U_/(1005*T1), Pi = ex(3.5f*ln(1 + hs)), p1 = E1.P - E1.Z*mVd, p2 = E2.P + E2.Z*mVd; mVd = grenze(mVd + dt*.0065f*(p1*Pi - p2), -.04f, .5f);
    f T2 = T1 + psi*U_*U_/1005; verdP = maxi(mVd, 0)*psi*U_*U_; rand_(ansR, 1, &E1, mVd, maxi(E1.P - E1.Z*mVd, 3e4f), cpF*T2); rand_(lad1, 0, &E2, -mVd, E2.P + E2.Z*mVd, cpF*T2); }
  lader = grenze(lader + dt*((turbP - verdP)/(maxi(lader, 300)*JL) - lader*.055f - 330*stufe(lader, 60, 400)), 60, 19500);
  // Luftfilterkasten
  dm = dh = 0; rohrInBehaelter(ansR, 0, kaP, kaT, .9f, GF, &dm, &dh, 7000); rohrInBehaelter(anS, 1, kaP, kaT, .55f, GF, &dm, &dh, 2500); behaelter(&kaM, &kaU, &kaP, &kaT, dm, dh, KAV, GF, 298, 3);
  uS[0] *= 1 - dt*4000; uS[1] *= 1 - dt*4000; for (int k = 0; k < nM; k++) { f d = mund(&M[k]); quelle[M[k].seite] += d; }
  ALLE(neu)
  for (int k = 0; k < nR; k++) for (int t = 0; t < 2; t++) { int i = t ? R[k].s + R[k].n : R[k].s - 1; r[i] = 1; m[i] = 0; e[i] = 2.8e5f; lw[i] = lpc[i] = 0; }
  for (int k = 0; k < nW; k++) { Wirbel *w = &W[k]; w->c += (u[w->i] - w->c)*mini(1, dt*2200); f v = mini(betrag(w->c), 180), g = 1 - ex(-2*PI*.45f*v/w->D*dt); w->a += (zufall() - w->a)*g; w->b += (w->a - w->b)*g; m[w->i] += 2*hb[w->i]*w->k*ein[P_WIRBEL]*.5f*r[w->i]*v*v*w->b*1.7f/wurzel(g*.5f + 1e-4f); }
  laderPh += lader*dt; if (laderPh > 2*PI*64) laderPh -= 2*PI*64;
  kurbel();
}

// ---------- Körperschall: der Gasdruck jedes Zylinders drückt auf den Block, dessen Struktur unter 1 und über 3 kHz dämmt ----------
#define NM 24
static f mo1[NM], mo2[NM], mB1[NM], mB2[NM], mG[NM], mS[NM], mW[8][NM], mH[NM], hdZ, mechA, mechAus[2];
#define D_BLOCK 1.5e-5f   // Annahme: günstigste Frequenzen kommen 96 dB leiser in 1 m Abstand an, als der Druck im Zylinder ist
static void koerperStart(void) {
  static const f hz[NM] = { 340, 520, 690, 830, 980, 1130, 1290, 1470, 1650, 1850, 2080, 2310, 2570, 2850, 3160, 3510, 3900, 4350, 4900, 5500, 6200, 7000, 8000, 9200 };
  zufallsstand = 440231u;
  for (int k = 0; k < NM; k++) { f w = 2*PI*hz[k]*(1 + .035f*zufall())/fs, d = .034f + .012f*zufall(), a = ex(-d*w), H = D_BLOCK*hoch(mini(1, hz[k]/1050), 2.f)*hoch(mini(1, 3300/hz[k]), 1.5f); mB1[k] = 2*a*cosinus(w); mB2[k] = -a*a;
    f w2 = 2 - 2*cosinus(w); mG[k] = 2*d*sinus(w)*H/w2; mS[k] = 2*d*sinus(w)*stufe(hz[k], 300, 2600); mH[k] = 1/w2; for (int j = 0; j < 8; j++) { f z_ = zufall(); mW[j][k] = j == 7 ? stufe(hz[k], 1500, 5000)*2.5f : (z_ < 0 ? -1 : 1)*(.55f + .85f*betrag(z_)); } }
}
static void koerper(void) {
  f l = 0, rr_ = 0, ein_[NM]; for (int k = 0; k < NM; k++) ein_[k] = 0;
  for (int j = 0; j < NZYL; j++) { f g = druckS[j], s = stoss[j]*.24f, t = tick[j]*.22f; druckS[j] = stoss[j] = tick[j] = 0; const f *W_ = mW[j]; for (int k = 0; k < NM; k++) ein_[k] += (g*mG[k] + (s + t*mW[7][k])*mS[k]*mH[k])*W_[k]; }
  f hp = theta/120 + .3f; hp -= boden(hp); if (hp < hdZ) { f a = .05f + .15f*rail/1600; for (int k = 0; k < NM; k++) ein_[k] += a*mS[k]*mH[k]*mW[6][k]; } hdZ = hp; // Hochdruckpumpe fördert im Takt der Einspritzungen
  for (int k = 0; k < NM; k++) { f y = ein_[k] + mB1[k]*mo1[k] + mB2[k]*mo2[k], b_ = y - 2*mo1[k] + mo2[k]; mo2[k] = mo1[k]; mo1[k] = y; if (k & 1) l += b_; else rr_ += b_; } // Schall kommt von der Beschleunigung der Oberfläche
  f w = theta*PI/180, kett = om*om*(.35e-8f*sinus(w*21) + .22e-8f*sinus(w*19 + .7f)); // Ketten und die geradverzahnten Räder der Nockenwellen
  mechAus[0] = l*.8f + rr_*.4f + kett; mechAus[1] = l*.4f + rr_*.8f + kett;
}

#define KABMOTOR .17f
#define KASTEN { -2.40f, -.90f, .20f }, { 2.28f, .90f, 1.25f }
#include "hoeren.c"
static int nurNeben;
static f strN[2][2], faltK[31], faltP[3][32], tz_[2][4], luZ[4], zT; static int faltI;
static f pumpP;
static f laderTon(void) { // Pfeifen des Laders: Restunwucht, Schaufeln des Verdichters, Rauschen im Spalt
  pumpP += 2*PI*23/fs; if (pumpP > 2*PI) pumpP -= 2*PI; f U_ = lader*RV, x = U_/400, w1 = laderPh, un = x*x*(.0065f*sinus(w1) + .0020f*sinus(2*w1 + 1) + .0011f*stufe(x, .1f, .4f)*(1 - .6f*stufe(x, .6f, 1))*sinus(w1*.46875f)), /* der Ölfilm im Lager läuft knapp halb so schnell mit um */ sch = lader*6 < PI*fs*.92f ? x*x*x*.0105f*sinus(6*w1 + .3f*sinus(w1)) : 0;
  f n = zufall(); luZ[0] += (n - luZ[0])*.55f; n = luZ[0]; luZ[1] += (n - luZ[1])*.22f; n -= luZ[1]; f fl = maxi(mVd, 0)/.2f; luZ[2] += (zufall() - luZ[2])*.09f; luZ[3] += (luZ[2] - luZ[3])*.02f; // Schaufelton, Strömung und Rauschen an der Pumpgrenze beim Gaswegnehmen
  return un + sch*(.5f + .5f*fl) + n*x*x*fl*.020f + (luZ[2] - luZ[3])*x*x*pumpL*.055f*(.6f + .4f*sinus(pumpP));
}
static void probe(void) {
  for (int s = 0; s < teil; s++) { quelle[0] = quelle[1] = quelle[2] = 0; schritt(); for (int q = 0; q < 3; q++) faltP[q][faltI] = quelle[q]; faltI = (faltI + 1) & 31; }
  koerper(); const f k0 = 1.2f/(4*PI);
  for (int q = 0; q < 3; q++) { f y = 0; if (teil == 1) y = faltP[q][(faltI - 1) & 31]; else for (int i = 0; i < 31; i++) y += faltK[i]*faltP[q][(faltI - 1 - i) & 31]; roh[q] = y*k0; }
  // Rauschen der Turbine: Filter und Dämpfer lassen davon wenig übrig
  static const f durch[4] = { .010f, .05f, .16f, .9f }; zT += (zischT/teil - zT)*.02f; zischT = 0; f zk = 1.1e-3f*durch[anl]*wurzel(maxi(zT, 0));
  for (int b = 0; b < 2; b++) { f w = zufall()*zk, *q = tz_[b]; q[0] += (w - q[0])*.10f; w -= q[0]; q[1] += (w - q[1])*(anl > 1 ? .5f : .18f); roh[b] += q[1];
    f us = mini(uS[b], 420), u4 = us/343, D = 1.128f*wurzel(aS[b]); u4 *= u4; u4 *= u4; f c1 = mini(.9f, 2*PI*.45f*us/(D*fs)), ja = 257*D*u4*2.2f/wurzel(c1 + .02f), *J_ = strN[b]; J_[0] += (zufall() - J_[0])*c1; J_[1] += (J_[0] - J_[1])*c1*.18f; roh[b] += (J_[0] - J_[1])*ja; }
  f lt = laderTon(); neben(); if (nurNeben) { roh[0] = roh[1] = roh[2] = mechAus[0] = mechAus[1] = lt = 0; } roh[0] += nHeck*.7f; roh[1] += nHeck*.7f; roh[2] += lt*.9f + nVorn; roh[3] = .42f*(mechAus[0] + mechAus[1]) + lt*.55f; /* Dämmhaube und Unterbodenverkleidung */ roh[4] = nBoden;
  { f h = nHeck*.7f, b = roh[3], v_, h_; roh[0] -= h; roh[1] -= h; roh[2] -= nVorn; kabine(); roh[0] += h; roh[1] += h; roh[2] += nVorn; roh[3] = b + nBlock; reifen(&v_, &h_); // innen kommen Aggregate und Reifen über die Karosserie, nicht durch die Luft
    linie[0][lp_] = roh[0] + h_*.35f; linie[1][lp_] = roh[1] + h_*.35f; linie[2][lp_] = roh[2]; linie[3][lp_] = roh[3]; linie[4][lp_] = roh[4] + v_ + h_*.8f; linie[NQ][lp_] += nIH; linie[NQ+1][lp_] += nIV; } lp_ = (lp_ + 1) & (LV - 1);
}

#include "felder.c"
static void wellen(void) { for (int j = 0; j < NZYL; j++) { Z[j].phi = FOLGE[j]; Z[j].cp_ = cosinus(FOLGE[j]*PI/180); Z[j].sp_ = sinus(FOLGE[j]*PI/180); } }
static void zylStart(void) { for (int j = 0; j < NZYL; j++) { Zyl *z = &Z[j]; f th = um(theta - z->phi)*PI/180, a = HUB/2, s = sinus(th), c = cosinus(th);
    z->V = VC + AK*(a + PLEUEL - a*c - wurzel(PLEUEL*PLEUEL - a*a*s*s)); z->p = P0; z->T = 330; z->m = P0*z->V/(RG*330); z->U = z->m*uvonT(330); z->x = 0; z->nE = z->plan = 0; z->bank = j/3; z->wz = 1; z->rx = z->ry_ = z->rk = z->tz = 0; } }
INL void fuelle(f *M_, f *U_, f *P_, f *T_, f V, f T, f g) { *P_ = P0; *T_ = T; *M_ = P0*V/(RG*T); *U_ = *M_*RG/(g - 1)*T; }
EXPORT(umbau) void umbau_(void) {
  netz(); wellen(); zylStart(); nM = 0; for (int k = 0; k < MAXR; k++) altM[k][0] = altM[k][1] = 0; aS[0] = aS[1] = 0; flamme[0] = flamme[1] = 0;
  #define MUND(ROHR, ENDE, SEITE) { M[nM] = (Mund){ ROHR, ENDE, SEITE, 0, 0, 0 }; if (SEITE < 2) aS[SEITE] += Af[R[ROHR].s + R[ROHR].n]; nM++; }
  if (anl == 3) { MUND(abg0, 1, 0) aS[1] = aS[0]; } else for (int b = 0; b < 2; b++) MUND(tip[b], 1, b)
  MUND(anS, 0, 2)
  fuelle(&plM, &plU, &plP, &plT, PLV, 315, GF); fuelle(&tuM, &tuU, &tuP, &tuT, TUV, 600, GA); fuelle(&llM, &llU, &llP, &llT, LLV, 313, GF); fuelle(&kaM, &kaU, &kaP, &kaT, KAV, 298, GF); plX = 0; mVd = 0; lader = maxi(lader, 800); vtg = .3f;
}
EXPORT(start) void start_(f rate, int unterteilung, f koernung) {
  fs = rate; teil = unterteilung; fein = koernung; dt = 1/(fs*teil); theta = 40; om = 0; gang = gangZ = 1; iIst = IG[1]*IA; tempo = 0; kaltT = 1; leerI = 8; seitStart = 0; zeit = 0; zaehler = 0; nVorE = 2; lader = 800; qIst = 0; vtgI = 0;
  static const f g[6] = { 1.018f, .986f, 1.007f, .981f, 1.012f, .996f }; for (int j = 0; j < NZYL; j++) Z[j].gut = g[j]; // Streuung der Injektoren
  umbau_(); koerperStart(); nebenStart(); kabineStart();
  f s = 0; for (int i = 0; i < 31; i++) { f x = (i - 15)*.5f*.93f, h = x == 0 ? 1 : sinus(PI*x)/(PI*x), w = .42f + .5f*cosinus(PI*(i - 15)/16) + .08f*cosinus(2*PI*(i - 15)/16); faltK[i] = h*w; s += faltK[i]; } for (int i = 0; i < 31; i++) faltK[i] /= s;
}
EXPORT(setze) void setze_(int was, f x) { if (was == 0) theta = x; if (was == 1) { om = x*PI/30; nSeg = nVor = x; zylStart(); lader = maxi(lader, 300 + x*1.6f); } if (was == 2) tempo = x; if (was == 3) kaltT = x; if (was == 4) { gang = gangZ = x; iIst = IG[(int)x]*IA; } if (was == 5) { seitStart = 5; drehW = 1e4f; zuendT = 9; anVor = 1; tankN = 92; } if (was == 6) autoX = x; if (was == 7) hoerNeu = 1; }
static void stillen(void) {
  for (int o = 0; o < 2; o++) { strN[o][0] = strN[o][1] = strahlU[o] = uS[o] = 0; for (int i = 0; i < 4; i++) tz_[o][i] = 0; } for (int i = 0; i < 4; i++) luZ[i] = hs_[i] = 0; zT = zischT = 0; if (!(lader < 2e4f && lader > 0)) lader = 2000; if (!(qIst < 100)) qIst = 5; if (!(leerI < 100)) leerI = 6; if (!(luftKg < .01f)) luftKg = 5e-4f; wkPh = 0;
  for (int q = 0; q < 3; q++) { for (int i = 0; i < 32; i++) faltP[q][i] = 0; for (int i = 0; i < 1024; i++) hd_[q][i] = 0; } for (int j = 0; j < 6; j++) druckS[j] = stoss[j] = tick[j] = 0; for (int k = 0; k < 3; k++) klX[k] = klY[k] = tkX[k] = tkY[k] = 0; for (int k = 0; k < 2; k++) ruckX[k] = ruckY[k] = 0; ruckT = 0;
}
#define fuell (luftKg*1e3f)
static void mehrInfo(void) { info[17] = qIst; info[18] = nVorE; info[42] = lader*.03f/PI; info[43] = llP*1e-5f; info[44] = vtg; info[45] = rail; info[46] = agr; info[47] = tuP*1e-5f; info[48] = tuT; info[49] = soiH; info[50] = luefN*60; info[51] = klimaL; info[52] = auspuffH; info[53] = stellN; info[54] = tankN; info[55] = heiss; }
#include "schnittstelle.c"
