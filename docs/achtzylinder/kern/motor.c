// Verbrennungsmotor nach Bauplan: eindimensionale Gasdynamik in allen Rohren, ein bis sechzehn Zylinder, Kurbeltrieb, Steuergerät, wahlweise mit Kompressor oder Turbolader.
// Der Klang ist die Gasströmung an den Mündungen, nichts davon ist aufgenommen oder vorgegeben. Den Bauplan schreibt js/bauplan.js.
#include "gas.c"

// ---------- Bauplan: feste Kopfwerte, dann je Zylinder 5 Werte, dann Rohre, Verzweigungen, Mündungen. Reihenfolge wie KOPF in js/bauplan.js ----------
#define MZ 16
enum { K_NZ, K_BOHR, K_HUB, K_PLEUEL, K_VERD, K_DE, K_NE, K_LE, K_DA, K_NA, K_LA, K_HALBE, K_HALBA, K_E0, K_E1, K_E2, K_E3, K_A0, K_A1, K_A2, K_N1, K_N2, K_N3, K_N4,
  K_J, K_REIB, K_LEER, K_ROT, K_GAENGE, K_G1, K_G2, K_G3, K_G4, K_G5, K_G6, K_G7, K_IA, K_RAD, K_MASSE, K_LUFT, K_KUPP, K_KN0, K_KNB, K_HAFT, K_DROSSEL, K_EINZEL, K_PLV, K_KAV, K_ANLM, K_ANLN, K_BRENN,
  K_ZISCHV, K_ZISCHD, K_BLECH, K_MECH, K_MODE, K_KABMOTOR, K_OFFEN, K_KABINE, K_KETTO, K_KETTA, K_DUESEN, K_BLR0, K_BLR1, K_KLR0, K_KLR1, K_ROHRL, K_SCHN1, K_SCHN2, K_LAD1, K_LAD2, K_TU0, K_TU1, K_TU2, K_TU3, K_TA0, K_TA1, K_TA2, K_TA3,
  K_AUFL, K_TUV, K_LLV, K_TUA, K_RV, K_JL, K_NT, K_KOMPV, K_KOMPO, K_ACHSV, K_ACHSH, K_GLATT,
  K_VENTM, K_KOLBM, K_STEUT, K_FEDN, K_OKTAN, K_KLOPFR, K_ZUENDV, K_QFAKT, K_UNW1, K_UNW2, K_SCHAUF, K_LAGERT, K_WGOFFEN, K_BOVART, K_ALS, K_LADEART, K_GETRA, K_GETRH, K_SCHALTZ, K_Z1, K_Z2, K_Z3, K_Z4, K_Z5, K_Z6, K_Z7, K_ACHSZ,
  K_REIFA, K_STOLLA, K_STOLLN, K_KAVF, K_GRIFF, K_GRIFFQ, K_QUIA, K_QUIF, K_RADJ, K_BRART, K_BRLOCH, K_BRQ, K_BRF, K_BRM, K_BRKR, K_KUPPA, K_BLOCKD, K_ZWEIRAD, K_GRIFFA, K_LEERF, K_TANKV, K_OELV, K_WASV, K_AKKU, K_TROCKEN, K_NUA, K_NUB, K_HUL,
  K_KA0, K_KA1, K_KA2, K_KA3, K_KA4, K_KA5, K_QX0, K_QY0 = K_QX0 + 4, K_QZ0 = K_QY0 + 4, K_QR0 = K_QZ0 + 4, K_ZYL = 176, K_ROHRE = K_ZYL + 5*MZ };
// Zwei Kerne aus einer Quelle: ohne ELEK der Verbrenner, mit ELEK der elektrische Antrieb (strom.c)
#if ELEK
static void geraetStrom(void); static void probeStrom(void); static void stromNeu(void); static void stromStart(void); static int stromSetze(int was, f x); static void infoStrom(void);
#define GERAET_STROM geraetStrom(); return;
#define PROBE_STROM probeStrom(); return;
#define UMBAU_STROM stromNeu(); return;
#define START_STROM stromStart(); stromNeu();
#define SETZE_STROM if (stromSetze(was, x)) return;
#define INFO_STROM infoStrom(); return;
#else
#define GERAET_STROM
#define PROBE_STROM
#define UMBAU_STROM
#define START_STROM
#define SETZE_STROM
#define INFO_STROM
#endif
static f plan[4096];
EXPORT(plan) f *plan_(void) { return plan; }
#define K(x) plan[K_##x]
#define BOHR K(BOHR)
#define HUB K(HUB)
#define PLEUEL K(PLEUEL)
static f AK, VH, VC, VG, lA, lL;       // Kolbenfläche, Hubraum und Restraum je Zylinder, ganzer Hubraum, Größe gegenüber 4,2 Litern
static int nz = 8;
typedef struct { f m, U, p, T, V, x, fr; f zs, zd, qe, wb, bm, wz; f phi, cp_, sp_; int bank, brennt; f roh; f gut, lE, lI, seit, funke; f Tu, pu, ki, kv; int kl; f fI, fE; } Zyl;
static Zyl Z[MZ];
static f theta, om;                // Kurbelwinkel in Grad (0..720), Winkelgeschwindigkeit
static f einL, ausL;               // Nockenwellen: Winkel des größten Hubs, ein nach OT, aus vor OT
static int kr[MZ], sr[MZ], rohrL, schn1, schn2, lad1, lad2, tuE[4], tuA[4], blR[2], klR[2], aufl;
static f plM, plU, plP, plT, plV, kaM, kaU, kaP, kaT, kaV; // Sammler der Saugseite, Luftfilterkasten
static f llM, llU, llP, llT, llV, tuM[4], tuU[4], tuP[4], tuT[4]; // Ladeluftkühler (beim Kompressor: Raum vor dem Gebläse), Sammelstellen vor den Turbinen
static f drossel, drosselA;        // Stellung 0..1, wirksame Fläche
static f gasM, ladM, bremsW;               // Moment aus Gasdruck, Antrieb des Kompressors

// Einstellungen von außen
static f ruhe; // 0 Leerlauf bis 1 volle Strömung: Unter Last treten die Wirbel hinter die Druckstöße zurück, im Leerlauf bleiben sie lebendig. Abgestimmt nach Hörurteil
enum { P_GAS, P_BREMSE, P_AN, P_MODUS, P_GANG, P_ORT, P_RAUM, P_KURBEL, P_KLAPPE, P_WOLLE, P_KAT, P_KRUEMMER, P_KNALL, P_PEGEL, P_PRUEFN, P_ZEIT, P_GIESS, P_TEMPO, P_X, P_LAUT, P_WIRBEL, P_MX, P_MY, P_MZ, P_DREH, P_TYP, P_AUTO, P_GAIN, P_STRASSE, P_ANLAGE, P_FAECHER, P_WEITE, P_KERZEN, P_AUSFALL, P_GRENZE, P_HART, P_DRUCK, P_VENTIL, P_STUMM, P_BAHN, P_FAHRER, P_ORGEL, P_BELAG, P_SOLO, P_LACHGAS, P_PRESSLUFT, P_TCS, P_STOFFE, P_ANZ = 48 };
static f ein[P_ANZ];
EXPORT(ein) f *ein_(void) { return ein; }

static f hebung(f d, f halb) { f x = d/halb; x = 1 - x*x; return x > 0 ? x*x : 0; }
INL f um(f x) { return x - 720*boden(x/720 + .5f); } // -360..360

typedef struct { int i; f a, b, k, D, c; } Wirbel;  // Verwirbelung: Zelle, Filterzustände, Stärke, Durchmesser
static Wirbel W[72]; static int nW;
static void wirbel(int ro, f x, f k) { if (nW >= 72) return; Rohr *q = &R[ro]; int i = q->s + (int)(x*(q->n - 1)); W[nW++] = (Wirbel){ i, 0, 0, k, 2*wurzel(A[i]/PI), 0 }; }
static f vA[MZ], vB[MZ]; // Rauschen der Ventilspalte
static f zischDr, zischDE, drL[3];  // Zischen an der Drosselklappe
static f zisch[2], zischE[2], zischL[2][512], zz[2][4]; static int zischI; // Schallleistung der Ventilspalte je Strang für den Weg oberhalb der Gitterauflösung
#define NQ 7                 // Schallquellen außen: Endrohre rechts und links, Ansaugung, Motorblock rechts und links, Vorder- und Hinterachse
static f qX[NQ], qY[NQ], qZ[NQ], qR[2][3];           // Orte der Schallquellen und Richtung des Abgasstrahls
static int knAnf, muAnf;                             // wo im Plan Verzweigungen und Mündungen stehen
static void katalysator(int ro, int art) { // 1 Serie: enge Kanäle, 2 Sport: weite Kanäle
  f w = art == 1 ? 2600.f : 750.f, a = art == 1 ? .82f : .90f; R[ro].kat = art;
  for (int k = 0; k < R[ro].n; k++) { int i = R[ro].s + k; rlin[i] = w; hk[i] = 25.f; A[i] *= a; vi[i] /= a; } for (int k = 0; k <= R[ro].n; k++) Af[R[ro].s + k] *= a;
}
#ifndef ZH_
#define ZH_ 2.7f
#define ZA_ .30f
#endif
static void netz(void) {
  nR = nZ = nW = 0; nz = (int)K(NZ); AK = PI/4*BOHR*BOHR; VH = AK*HUB; VC = VH/(K(VERD) - 1); VG = VH*nz; lA = VG/4.163e-3f; lL = lA*K(LEERF); aufl = (int)K(AUFL);
  const f *q = plan + K_ROHRE; int n = (int)*q++; zA = 0;
  for (int k = 0; k < n; k++, q += 14) { int luft = (int)q[3]; if (luft && !zA) zA = nZ; int i = rohr(q[0], q[1], q[2], luft, q[4]);
    if (q[5] > .5f) katalysator(i, (int)q[5]); if (q[9] > .001f) daempfer(i, q[6], q[7], q[8], q[9]); if (q[11] > 0) wirbel(i, q[10], q[11]); if (q[13] > 0) wirbel(i, q[12], q[13]); }
  zE = nZ; knAnf = (int)(q - plan); n = (int)*q++; for (int k = 0; k < n; k++) q += 1 + 2*(int)q[0]; muAnf = (int)(q - plan);
  rohrL = (int)K(ROHRL); schn1 = (int)K(SCHN1); schn2 = (int)K(SCHN2); lad1 = (int)K(LAD1); lad2 = (int)K(LAD2); for (int b = 0; b < 4; b++) { tuE[b] = (int)plan[K_TU0 + b]; tuA[b] = (int)plan[K_TA0 + b]; } for (int b = 0; b < 2; b++) { blR[b] = (int)plan[K_BLR0 + b]; klR[b] = (int)plan[K_KLR0 + b]; for (int i = 0; i < 3; i++) qR[b][i] = plan[K_QR0 + 3*b + i]; }
  for (int i = 0; i < 4; i++) { qX[i] = plan[K_QX0 + i]; qY[i] = plan[K_QY0 + i]; qZ[i] = plan[K_QZ0 + i]; }
  { f b = K(ZWEIRAD) > .5f ? .13f : .24f; qX[4] = qX[3]; qY[4] = qY[3] + b; qY[3] -= b; qZ[4] = qZ[3]; for (int i = 5; i < 7; i++) { qX[i] = plan[i == 5 ? K_ACHSV : K_ACHSH]; qY[i] = 0; qZ[i] = .06f; } }
  for (int j = 0; j < nz; j++) { const f *y = plan + K_ZYL + 5*j; Z[j].phi = y[0]; Z[j].bank = (int)y[1]; Z[j].gut = y[2]; kr[j] = (int)y[3]; sr[j] = (int)y[4]; Z[j].cp_ = cosinus(y[0]*PI/180); Z[j].sp_ = sinus(y[0]*PI/180); }
  for (int k = 0; k < nR; k++) { f g = R[k].luft ? GF : GA, c = maxi(R[k].dx/dt*.93f - 180, 420), T = R[k].luft == 1 ? 900 : mini(2400, c*c/(g*RG)); for (int i = R[k].s - 1; i <= R[k].s + R[k].n; i++) { tmz[i] = RG*T/(g - 1); tv[i] = R[k].dx/dt*.96f; ldm[i] = dt/lm[i]; lnn[i] = 1/(1 + dt*lr[i]/lm[i]); ry[i] = Y[i] = fy[i] = gl[i] = 0; dA_[i] = i < R[k].s || i == R[k].s + R[k].n ? 0 : 2*(Af[i+1] - Af[i])/(Af[i+1] + Af[i]); { f ra = wurzel(maxi(A[i], 1e-5f)/PI), zw = R[k].luft ? .45f : 1; za_[i] = (R[k].luft ? .12f : ZA_)/ra; zh_[i] = dt*ZH_*zw/ra; um1[i] = 0; } } } zhA = 1 - ex(-2*PI*ZH_F*dt); gem = 0; for (int k = 0; k < MAXR; k++) hatY[k] = 0;
}

#include "muendung.c"

// ---------- Zylinder ----------
#define CV0 690.f
#define CV1 .16f
INL f uvonT(f T) { return T*(CV0 + .5f*CV1*T); }
INL f Tvonu(f x) { return (-CV0 + wurzel(CV0*CV0 + 2*CV1*maxi(x, 1e4f)))/CV1; }
static f sinT, cosT;                 // Kurbelwinkel
static f winkelVerst, zuendAus; static int schub, startB; static u32 zaehler;
static f stoss[MZ]; static f mechA; static f nIst;
// Betriebsstoffe (stoffe.c): Vorrat und Folgen. Die Faktoren sind genau eins, solange nichts fehlt
enum { ST_TANK, ST_OEL, ST_WASSER, ST_AKKU, ST_OELT, ST_WAST, ST_SCHAD, ST_FEST, ST_VERBR, ST_OELP, ST_VOLT, ST_LH, ST_SPRITP, ST_MANGEL, ST_BLAU, ST_DAMPF, ST_AMPERE, ST_GUSS, ST_KRUMM, ST_LACHO, ST_LACHW, ST_LACHB, ST_BRUCH, ST_PATSCH, ST_ANZ = 24 };
static f st[ST_ANZ], leit = 1, mager = 1, akF = 1, reibF = 1, klapF = 1, klopF = 1, hitzeF = 1, hitzeT = 1, brennE, pG2, gurgP2, takt[MZ*144*6], festK; static int taktI[MZ];
static f kfX[5] = { 0, 1, 1, 0, 1 }; // was die Kennfelder vom Laptop gerade verlangen, siehe montage.c
#include "teile.c"
static f klackB, ruckIn;
#define V_REL mini(1, plP/P0)
#include "montage.c"
  // Körperschall: Gasdruck, Schläge
static int brandZahl; static f restgas, fuell, kaltT, seitStart; // seitStart: so lange dreht der Anlasser schon; erst nach ein, zwei Umdrehungen weiß das Steuergerät, wo die Kurbelwelle steht

static void beginnBrand(Zyl *z) {
  f frisch = z->m*(1 - z->x), rest = z->x; restgas += .05f*(rest - restgas); fuell += .02f*(frisch/(1.2f*VH) - fuell);
  z->brennt = 0; z->fr = frisch; z->ki = 0; z->kl = 0; z->wb = 0;
  int j = (int)(z - Z), aus = schub || AN_ < .5f || zaehler < (u32)(fs*teil*.35f) || seitStart < .52f + .33f*kaltT + (mA && mont[MO_NW] > .5f ? 1.1f : 0); f wurf = zufall()*.5f + .5f, kn = ein[P_KNALL];
  z->roh = 0; if (mA && (mont[MO_KW] > .5f || mont[MO_ECU] > .5f || (MZY(j, MZ_DUESE) > .98f))) return; // ohne Impuls vom Kurbelwellengeber spritzt und zündet das Steuergerät nicht
  int knall = kn > .02f && schub && om > 200 && AN_ > .5f, als = K(ALS) > .5f && aufl == 2 && schub && nIst > 2.3f*K(LEER) && AN_ > .5f;
  if (als) { aus = wurf > .62f; knall = 1; if (wurf < .22f) { z->roh = 1; return; } } else // Anti-Lag: ein Teil zündet erst im Krümmer, ein Teil sehr spät
  if ((mA && MZY(j, MZ_FUNKE) > .5f) || ((int)ein[P_KERZEN] >> j) & 1 || zufall()*.5f + .5f < ein[P_AUSFALL]) { z->roh = aus && !knall ? 0 : 1; if (mager < .999f) z->roh *= mager; brennE += frisch*2.78e6f*z->roh; return; } // kein Funke: das Gemisch geht unverbrannt in den Auspuff
  if (zuendAus > 0 && wurf < zuendAus) { z->roh = ein[P_HART] > .5f || (startB && wurf < .6f); return; }            // Begrenzer: weich ohne Kraftstoff, hart ohne Funken
  if (knall) { aus = wurf > .20f + .55f*kn; if (!aus && zufall() < .1f) { z->roh = 1; return; } }
  if (mager < .999f && !aus && (mager < .30f || wurf < 1.15f*(1 - mager))) { z->roh = mager < .30f ? 0 : mager; brennE += frisch*2.78e6f*mager; return; } // zu wenig Benzin: zu mager zum Zünden
  if (aus) return; if (brandZahl < 1000) brandZahl++; f fang_ = mini(1, (f)brandZahl/(2.5f*nz)); if (fang_ < 1 && wurf < (.18f + .22f*kaltT)*(1 - fang_)) { z->roh = .5f; return; } // die ersten Takte: Wände kalt, Gemisch ungleich, einzelne Zylinder setzen aus und er fängt sich stotternd
  f s = .95f + 1.6f*stufe(rest, .05f, .30f); // Streuung wächst mit dem Restgas
  if (kf[0] > .5f) { kfLies(nIst, fuell); if (!als && !knall && wurf < kfX[3]) { z->roh = 1; return; } } else { kfX[0] = 0; kfX[1] = kfX[2] = kfX[4] = 1; }
  f spaet = winkelVerst - K(ZUENDV) - kfX[0] + z->kv + (als ? 46 : knall ? 38 : 0) + 7*maxi(0, plP - P0)*1e-5f; // unter Ladedruck zündet er später, damit es nicht klopft
  z->zd = K(BRENN)*(50 + 52*rest*rest*2.2f + 9*stufe(om, 300, 850))*(1 + .062f*s*glocke())*(1 + .25f*stufe(spaet, 10, 40));
  z->zd *= kfX[2]; z->zs = 8 + spaet - .518f*z->zd + 1.8f*s*glocke();
  z->qe = frisch*2.87e6f*.97f*K(QFAKT)*kfX[1]*(ein[P_LACHGAS] > .5f && hatGas > .85f && nIst > .3f*K(ROT) ? 1.38f : 1)*(1 + .017f*s*glocke())*z->gut*mini(1, 1 - (rest - .38f)*2.5f)*(fang_ < 1 ? .62f + .38f*fang_ + .16f*zufall()*(1 - fang_) : 1);
  if (mager < .999f) { z->qe *= mager; z->zd *= 1 + .9f*(1 - mager); } brennE += z->qe; z->qe *= hitzeF;
  if (mA) { f q = MZY(j, MZ_DUESE); z->qe *= (1 - q)*(1 - .12f*mont[MO_FETT]); brennE += z->qe*.45f*mont[MO_FETT]; if (fremdFunke(j, z) == 2) { z->roh = 1; return; } }
  z->brennt = 1; z->wb = 0;
}

static f vE1, vE2, vA1, vA2, seitF; // Ventilflächen je Meter Hub und am Sitz
static void ventile(void) { vE1 = K(NE)*PI*K(DE)*K(LE)*.66f; vE2 = K(NE)*PI/4*K(DE)*K(DE)*.72f; vA1 = K(NA)*PI*K(DA)*K(LA)*.66f; vA2 = K(NA)*PI/4*K(DA)*K(DA)*.74f; }
INL void zylinder(int j, f dth) {
  Zyl *z = &Z[j]; f th = um(theta - z->phi), s = sinT*z->cp_ - cosT*z->sp_, c = cosT*z->cp_ + sinT*z->sp_;
  const f a = HUB/2, l = PLEUEL; f q = wurzel(l*l - a*a*s*s);
  f V = VC + AK*(a + l - a*c - q), dV = AK*(a*s + a*a*s*c/q); // je rad
  if (mA && ohneKolben(j)) { V = VC + AK*a; dV = 0; }
  f VA = z->V; z->V = V;
  // Ventile
  f dE = um(th - (360 - ausL)), dI = um(th - (360 + einL)), hE = hebung(dE, halbA_), hI = hebung(dI, halbE_), dmE = 0, dmI = 0, dU = 0, dmx = 0; if (mA) montVentile(j, th, V, dth, &hE, &hI);
  Ende Ee = ende(kr[j], 0), Ei = ende(sr[j], 1); const f Zz = dt*GA*RG*z->T/V; // der Zylinderdruck gibt schon während des Schritts nach, sonst schwingt die Luftsäule im Stand ewig weiter
  if (hE > 1e-4f) {
    f a1 = vA1*hE, a2 = vA2, ar = a1*a2/wurzel(a1*a1 + a2*a2);
    f ZE = Ee.Z, mo; Ee.Z += Zz; mo = duese(&Ee, z->p, z->T, ar, GA); Ee.Z = ZE; const f cp = GA/(GA - 1)*RG;
    f vsp = mini(betrag(mo)/(Ee.r*ar), 750.f), ra = zufall();
    vA[j] += (ra - vA[j])*.55f; mo *= 1 + (.18f - .13f*ruhe)*vA[j]*vsp/750.f; zisch[z->bank] += betrag(mo)*vsp*vsp;                   // Wirbel im Ventilspalt
    f h = rand_(kr[j], 0, &Ee, -mo, Ee.P + Ee.Z*mo, cp*z->T);
    { int i = R[kr[j]].s - 1; Y[i] = z->roh*(1 - z->x); gl[i] = 0; if (Y[i] > .02f && mo > 1e-4f) gem = (int)(1.2f*fs*teil); }
    dmE = mo; if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; } else { f Tr = h/cp; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo; }
  } else { f ps = Ee.P; rand_(kr[j], 0, &Ee, 0, ps, 0); }
  if (hI > 1e-4f) {
    f a1 = vE1*hI, a2 = vE2, ar = a1*a2/wurzel(a1*a1 + a2*a2);
    f ZE = Ei.Z, mo; Ei.Z += Zz; mo = duese(&Ei, z->p, z->T, ar, GF); Ei.Z = ZE; const f cp = GF/(GF - 1)*RG;                 // positiv: zurück ins Saugrohr
    f vsp = mini(betrag(mo)/(Ei.r*ar), 340.f); vB[j] += (zufall() - vB[j])*.5f; mo *= 1 + (.07f - .05f*ruhe)*vB[j]*vsp/340.f;
    f h = rand_(sr[j], 1, &Ei, -mo, Ei.P + Ei.Z*mo, cp*z->T);
    dmI = -mo; if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; z->bm += dt*mo*z->x; }
    else { f Tr = h/cp, xr = z->bm > 0 ? 1 : 0; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo*xr; z->bm = maxi(0, z->bm + dt*mo); }
    z->lI = hI;
  } else {
    f ps = Ei.P; rand_(sr[j], 1, &Ei, 0, ps, 0);
    if (z->lI > 0) { z->lI = 0; beginnBrand(z); stoss[j] += (.5f + om*.0011f)*(1 + 7*flatt); }           // Einlass schließt: Ventil setzt auf
  }
  if (z->lE > 0 && hE <= 1e-4f) stoss[j] += (.5f + om*.0011f)*(1 + 7*flatt);
  z->lE = hE > 1e-4f ? hE : 0;
  z->fE = dmE; z->fI = dmI;
  if (mA) { const f A_ = MZY(j, MZ_LOCH) + MZY(j, MZ_RINGE) + MZY(j, MZ_DICHT) + (ohneKolben(j) ? 1500 : 0); if (A_ > 0) leck(z, A_, &dmE, &dU, &dmx); }
  // Verbrennung
  f dQ = 0;
  if (z->brennt && th > z->zs && th < 200) {
    f y = (th - z->zs)/z->zd; if (y < 1.25f) { f x = 1 - ex(-5*y*y*y); if (z->kl) x = maxi(x, z->wb + (1 - z->wb)*mini(1, dt*5000)); dQ = (x - z->wb)*z->qe; z->x += (x - z->wb)*(1 - z->x)*.999f; z->wb = x; z->funke = 1; } else { z->brennt = 0; z->x = 1; }
  }
  // Energie
  f m0 = z->m, mn = maxi(m0 + dt*(dmI - dmE), 1e-7f); z->x = grenze((z->x*m0 + dt*dmx)/mn, 0, 1); z->m = mn;
  z->U += dt*dU + dQ - z->p*(V - VA) - dt*z->wz*(z->T - 470);
  if (z->U < mn*1.2e5f) z->U = mn*1.2e5f;
  f T = Tvonu(z->U/mn), pn = mn*RG*T/V; z->U -= .5f*(pn - z->p)*(V - VA)*.999f; T = Tvonu(z->U/mn); pn = mn*RG*T/V; // Verdichtungsarbeit mit mittlerem Druck
  f dp_ = pn - z->p; mechA += dp_*(1 + .25f*(j & 3)); z->T = T; z->p = pn;
  if (((zaehler + j) & 3) == 0 && th > -70 && th < 70) klopfen(z, j, th, 4*dt);
  if (((zaehler + j) & 7) == 0) { f cm = 2*HUB*om/(2*PI), w = 2.28f*cm + (dQ > 0 ? 8e-6f*(pn - 1e5f) : 0) + .6f;
    z->wz = 3.26f*1.64f*hoch(pn*1e-3f, .8f)*hoch(T, -.55f)*hoch(w, .8f)*(2*AK + 4*V/BOHR); }
  // Kolbenkippen: Seitenkraft wechselt das Vorzeichen
  f sk = (pn - P0)*s; if (sk*z->seit < 0 && betrag(th) < 90) kolbS[j] += .25f*wurzel(betrag(dp_)*teil*2e-4f); z->seit = sk;
  gasM += (pn - P0)*dV;
}

// ---------- Strecke: Punkte alle ds Meter mit Ort und höchster Geschwindigkeit; der Wagen lenkt immer selbst ----------
#define BMAX 1600
static f bahn[2 + 3*BMAX]; EXPORT(bahn) f *bahn_(void) { return bahn; }
static f bS, bX, bY, bW, bV = 20;      // Weg, Ort, Blickrichtung in Grad, erlaubtes Tempo
static f winkel(f y, f x);
static void bahnOrt(void) {
  int n = (int)bahn[0]; if (n < 8) return; const f *q = bahn + 2; f x = bS/bahn[1]; x -= n*boden(x/n); int i = (int)x % n, j = (i + 1) % n, h = (i + n - 1) % n, k = (i + 2) % n; f t = x - (int)x;
  bX = mische(q[3*i], q[3*j], t); bY = mische(q[3*i+1], q[3*j+1], t);
  f ax = mische(q[3*j] - q[3*h], q[3*k] - q[3*i], t), ay = mische(q[3*j+1] - q[3*h+1], q[3*k+1] - q[3*i+1], t); bW = winkel(ay, ax);
}
static f bahnTempo(f s) { int n = (int)bahn[0]; if (n < 8) return 20; f x = s/bahn[1]; x -= n*boden(x/n); int i = (int)x % n; return mische(bahn[4 + 3*i], bahn[4 + 3*((i + 1) % n)], x - (int)x); }

// ---------- Steuergerät, Fahrer, Antriebsstrang (1000-mal je Sekunde) ----------
static f nSoll, nVor, nD, leerI, zeit, gang, tempo, kupp, wellW, wellM, schaltT, zielGang, hatGas, klappe, anlasser, begrenzt, sperrT, lastM, haft, tempoV, beschl, wastegate, wgI;
static f IG[8], fang;
static f blendeA(f x) { f d = K(DROSSEL), a = 6.f + 78.f*x; f k = PI/180; f b = 1 - cosinus(a*k)/cosinus(6*k); return PI/4*d*d*.80f*maxi(b, 0); }
static void setzeGang(f g) { zielGang = grenze(g, 1, K(GAENGE)); schaltT = (zielGang > gang ? .16f : .24f)*K(SCHALTZ); }
static void nebenSteuern(f d); static void stoffeSteuern(f d); static f zuendT_(void);
static void geraet(void) {
  GERAET_STROM
  montSteuern(.001f); nebenSteuern(.001f); teileSteuern(.001f); stoffeSteuern(.001f);
  const int einz = K(EINZEL) > .5f; const f d = .001f, IA = K(IA), RAD = K(RAD), rot = K(ROT), nL = K(LEER), skL = nL/760, skR = rot/8250; zeit += d; nIst = om*30/PI; nD += ((nIst - nVor)/d - nD)*.02f; nVor = nIst; f an = AN_, gas = grenze(ein[P_GAS], 0, 1), br = ein[P_BREMSE]; if (mA) { if (mont[MO_PEDAL] > .5f) gas = 0; br *= 1 - mont[MO_BREMSE]; } int fahrt = ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f, rennen = fahrt && ein[P_BAHN] > .5f;
  // Fahrer auf der Strecke
  if (rennen && ein[P_BAHN] > 1.5f) { bS += tempo*d; bX = bS; bY = bW = 0; } // Viertelmeile: einfach geradeaus
  else if (rennen) { bS += tempo*d; if (bS > bahn[0]*bahn[1]) bS -= bahn[0]*bahn[1]; { static f bA; bahnOrt(); f dw = bW - bA; dw -= 360*boden(dw/360 + .5f); bA = bW; f a_ = betrag(dw)*PI/180/d*tempo; aQuer += (mini(a_, 25) - aQuer)*.02f; } bV = bahnTempo(bS + tempo*.12f);
    if (ein[P_FAHRER] > .5f && an > .5f) { f e = bV - tempo; static f fg, fb; f zg = e > .4f ? grenze(.30f + e*.16f, 0, 1) : 0, zb = e < -.5f ? grenze(-e*.32f, 0, 1) : 0; if (nIst < .8f*nL) zg = zb = 0; fg += grenze(zg - fg, -14*d, 5*d); fb += grenze(zb - fb, -12*d, 12*d); gas = fg; br = fb; } }
  bremsW = br; const int dreht = !(mA && (mont[MO_ANL] > .5f || mont[MO_ANLK] > .5f || mont[MO_AKKU] > .5f || mont[MO_KURBEL] > .5f));
  // Starten
  if (an > .5f && nIst < (leit < .3f ? 2 : .553f)*nL && seitStart < 4 + (mA && mont[MO_NW] > .5f ? .9f : 0) && zuendT_() > .32f && dreht) { // erst Zündung und Benzinpumpe, dann dreht der Anlasser
     anlasser += (1 - anlasser)*.03f; seitStart += d; } else { anlasser *= .97f; if (anlasser < .01f) anlasser = 0; }
  if (an < .5f) seitStart = 0; if (nIst < 60) brandZahl = 0; if (nIst > .658f*nL && leit >= .3f) seitStart = 5; else if (nIst < 150 && an > .5f && seitStart >= 4 && (seitStart += d) > 5.8f) seitStart = 0;
  kaltT = an > .5f && nIst > .658f*nL ? maxi(kaltT - d/14, 0) : mini(kaltT + d/40, 1);
  // Fahrpedal, Gangwechsel
  f pedal = gas; startB = 0; beschl += ((tempo - tempoV)/d - beschl)*.03f; tempoV = tempo;
  if (fahrt) {
    if (schaltT > 0) {
      schaltT -= d; f ziel = radV/RAD*IG[(int)zielGang]*IA*30/PI;
      if (zielGang > gang) pedal = mini(gas, .02f); else pedal = nIst < ziel + 60 ? maxi(gas, .5f) : 0;
      kupp = 0; if (schaltT <= 0 || (zielGang < gang && nIst > ziel - 40 && schaltT < .16f)) { gang = zielGang; schaltT = 0; sperrT = .35f; }
    } else {
      sperrT -= d; f nr = radV/RAD*IG[(int)gang]*IA*30/PI, nf = 1.513f*nL, soll = nr > nf ? 1 : grenze((nIst - K(KN0) + 500*skL*gas)/K(KNB), 0, 1)*stufe(gas + tempo*.3f, .01f, .2f);
      if (gang == 1 && br > .1f && nr < 1.18f*nL) { soll = 0; startB = gas > .6f && tempo < 1; if (startB && ein[P_TCS] > .5f) { static f los; if (nIst > maxi(.45f*rot, 2.4f*nL)) los = 1; if (nIst < 1.35f*nL) los = 0; startB = 0; soll = los; } } if (gang > 1) soll = 1; // ohne Schlupfregelung: hochdrehen, Kupplung schnalzen lassen, die Räder drehen durch
      kupp += grenze(soll - kupp, -8*d, (nr > nf ? 9 : 3)*d);
      if (ein[P_GANG] < .5f && sperrT < 0) { // selbst schalten
        f hoch_ = rot*(rennen ? .60f + .375f*stufe(gas, .1f, .6f) : .2788f + .697f*gas*gas*(1.6f - .6f*gas)), runter = rot*(rennen ? .40f + .12f*gas : .1515f + .4364f*gas*gas), sch = nr*IG[(int)gang - 1]/IG[(int)gang];
        if (rennen && br > .15f) runter = rot; // beim Anbremsen so früh zurück, wie es die Drehzahl erlaubt
        if (nr > hoch_ && gang < K(GAENGE) && kupp > .9f) setzeGang(gang + 1);
        else if (gang > 1 && nr < runter && sch < rot*(rennen ? .84f : .9333f)) setzeGang(gang - 1);
      }
    }
    if (ein[P_GANG] > .5f && schaltT <= 0 && (int)ein[P_GANG] != (int)gang) { f zg = mini(ein[P_GANG], K(GAENGE)); if (zg != gang && tempo/RAD*IG[(int)zg]*IA*30/PI < 1.018f*rot) setzeGang(zg); }
    haft = grenze(haft + (beschl - K(HAFT))*d*(beschl > K(HAFT) ? 1.2f : .25f), 0, .8f); if (ein[P_TCS] > .5f) haft = 0; if (tempo > .5f) pedal = mini(pedal, 1 - haft); // Vorderrad oder Reifen am Limit: Gas etwas zurück
  } else { kupp = 0; haft = 0; radV = tempo; if (tempo > 0) tempo = maxi(0, tempo - 6*d); gang = 1; schaltT = 0; }
  if (mA && mont[MO_DK] > .5f) pedal = .045f; hatGas += (pedal - hatGas)*.035f;                     // Stellmotor der Drosselklappe
  // Leerlauf
  int rollt = fahrt && kupp > .5f && tempo > 3; nSoll = nL + 420*skL*kaltT*kaltT; if (mA && mont[MO_PEDAL] > .5f) nSoll += 480*skL; f traege = K(J)/(VG*50.4f), fehl = (nSoll - nIst - grenze(nD, -4000, 4000)*.10f*traege)/skL; // leichte Schwungmasse: dieselbe Drehzahländerung bedeutet weniger Drehmoment
  int leer = pedal < .015f && nIst < nSoll + 1.447f*nL && !rollt;
  if (leer && nIst > .526f*nL) { f roh_ = (nSoll - nIst)/skL; if (roh_ < -150) leerI -= 14e-6f*d*lL; else if (betrag(nD) < 700) leerI += grenze(roh_, -80, 80)*d*5e-8f*lL; leerI = grenze(leerI, (einz ? 1e-6f : 5e-6f)*lL, 36e-6f*lL); }
  // Abfangen: der Motor soll weich auf Leerlauf sinken, nicht hindurchfallen
  f fz = pedal < .015f && nIst < 3.816f*nL && nIst > .658f*nL && !rollt ? grenze((-(nIst - nSoll)*2.6f/skL - 120 - nD*traege/skL)*2.2e-8f, 0, 42e-6f)*lL*(1 - stufe(traege, 3, 6)) : 0; /* schwere Schwungmasse fällt von allein weich */ fang += (fz - fang)*(fz > fang ? .08f : .012f);
  f aL = leerI + lL*((leer ? grenze(fehl*7e-8f, -9e-6f, 40e-6f) : nIst < 4.21f*nL && pedal < .015f ? 14e-6f : 3e-6f) + (nIst < .592f*nL ? 45e-6f : 0) + 9e-6f*kaltT + (schub ? K(ALS) > .5f && aufl == 2 ? 150e-6f*stufe(nIst, 2.3f*nL, 3.6f*nL) : maxi(ein[P_KNALL] - .35f, 0)*120e-6f : 0)) + fang; // Knallprogramm: im Schub etwas Luft
  drosselA = (maxi(aL, .3e-6f*lL) + blendeA(hatGas))*(an > .5f ? 1 : .02f); drossel = hatGas;
  if (mA) { falschL = mont[MO_FALSCH]; if (mont[MO_DROSSEL] > .5f) { drosselA = blendeA(1); falschL = 0; } drosselA += falschL*1e-6f*(einz ? nz : 1); falschL *= .01f; } else falschL = 0;
  // Schubabschaltung
  if (pedal > .02f || nIst < 2.5f*nL || an < .5f) schub = 0; else if (nIst > 3.026f*nL && hatGas < .03f) schub = 1;
  if (schaltT > 0 && zielGang > gang) zuendAus = 1; else {
    f gr = ein[P_GRENZE] > 1000 ? ein[P_GRENZE] : rot, hy = (ein[P_HART] > .5f || startB ? 260 : 130)*skR; if (startB) gr = mini(gr, .56f*rot); if (nIst > gr) begrenzt = 1; else if (nIst < gr - hy) begrenzt = 0; zuendAus = begrenzt > 0 ? (nIst > gr + 50*skR || ein[P_HART] > .5f || startB ? 1 : .75f) : 0; }
  f spaet = leer ? grenze(13 - fehl*.07f, 0, 28) + 6*kaltT : 0; if (nIst > 1200*skR && hatGas > .6f) spaet = 2.5f*(1 - stufe(nIst, 1500*skR, 5000*skR));
  if (mA) spaet += 7*mont[MO_KLOPF]*stufe(hatGas, .1f, .5f) + 3*mont[MO_NW]; winkelVerst += (spaet - winkelVerst)*.3f;
  // Nockenwellen
  f lz = stufe(hatGas, .02f, .25f), n1 = stufe(nIst, K(N1), K(N2)), n2 = stufe(nIst, K(N3), K(N4));
  f zE_ = mische(K(E0), mische(mische(K(E1), K(E2), n1), K(E3), n2), lz), zA_ = mische(K(A0), mische(K(A1), K(A2), n2), lz);
  einL += (zE_ - einL)*.02f; ausL += (zA_ - ausL)*.02f;
  // Ladedruck: das Wastegate öffnet, sobald der Wunschdruck erreicht ist
  if (aufl > 1) { f ziel = P0 + ein[P_DRUCK]*1e5f*stufe(hatGas, .1f, .7f)*(1 - .25f*stufe(nIst, .90f*rot, 1.02f*rot)), /* kurz vor der Höchstdrehzahl nimmt das Steuergerät Druck zurück, das schont die Lader */ fe_ = (llP - ziel)*1e-5f; wgI = grenze(wgI + fe_*d*3, 0, 1); wastegate += (grenze(wgI + fe_*4, 0, 1) - wastegate)*.05f; }
  // Abgasklappen: 0 Kennfeld, 1 auf, 2 zu
  f kz = ein[P_KLAPPE] > 1.5f ? 0 : ein[P_KLAPPE] > .5f ? 1 : (nIst > .388f*rot || hatGas > .45f) ? 1 : 0; klappe += grenze(kz - klappe, -4*d, 4*d);
  if (klR[0] < 0) klappe = 1; for (int b = 0; b < 2; b++) if (klR[b] >= 0) { int i = R[klR[b]].s + R[klR[b]].n - 7; if (i < R[klR[b]].s) i = R[klR[b]].s; f zu = (1 - klappe)*(1 - klappe); rq[i+1] = rq[i+4] + zu*zu*9e3f; rlin[i+1] = zu*zu*zu*9e4f; }
}
static f reibm(void) { f cm = 2*HUB*om/(2*PI); return (.42f + .045f*cm + .0014f*cm*cm + .35f*kaltT)*K(REIB)*reibF*1e5f*VG/(4*PI); }

static void kurbel(void) {
  const f J = mA ? K(J)*(1 - .62f*mont[MO_SCHWUNG]) : K(J), IA = K(IA), RAD = K(RAD), MASSE = K(MASSE), kM = K(KUPP); f M_ = gasM - ladM - reibm()*stufe(om, 0, 6);
  if (anlasser > 0 && !(mA && mont[MO_ZAHN] > .5f)) M_ += anlasser*akF*maxi(0, K(ANLM)*(1 - om/(K(ANLN)*akF)));
  int modus = (int)ein[P_MODUS];
  if (modus == 1) {
    f i = IG[(int)gang]*IA, wr = radV/RAD*i; wellW += dt*(om - wr); f mk = kM*kupp*kupp, st = .8077f*kM, da = .01058f*kM; if (mA && (mont[MO_ABTRIEB] > .5f || (((int)mont[MO_GANG] >> (int)gang) & 1))) { mk = 0; wellW = 0; }
    f w = st*wellW + da*(om - wr); if (w > mk) { w = mk; wellW = (mk - da*(om - wr))/st; } if (w < -mk) { w = -mk; wellW = (-mk - da*(om - wr))/st; }
    wellM = w; M_ -= w; const int bel = (int)ein[P_BELAG], durch = ein[P_TCS] > .5f && ein[P_GAS] > .5f; const f mu = belagMu[bel < 0 || bel > 4 ? 0 : bel];
    f br = mini(bremsW*K(BRKR), K(GRIFFQ)*mu)*MASSE*(tempo > .05f ? 1 : tempo*20), brA = durch ? 0 : .35f*br; br -= brA; // Gas und Bremse zugleich ohne Schlupfregelung: Nur die Vorderräder halten, hinten dreht er durch
    const f mr = K(RADJ)/(RAD*RAD) + .02f*MASSE*IG[(int)gang], nen = maxi(maxi(tempo, radV), 2.0f); schlupf = (radV - tempo)/nen; const f F = reifenKraft(schlupf, (ein[P_TCS] > .5f ? mini(K(GRIFF), K(GRIFFA))*(durch && ein[P_BREMSE] > .3f ? mini(1, 5.2f/K(GRIFFA)) : 1) : K(GRIFF))*mu*MASSE);
    radV += dt*(w*i/RAD*.93f - F - (radV > .05f ? brA : brA*radV*20))/mr; if (radV < 0) radV = 0; gleit = radV - tempo; bremsF = br + brA;
    f hemmt = br + (tempo > .1f ? .128f*MASSE : 0) + K(LUFT)*tempo*tempo; if (tempo <= 0 && F < bremsW*K(BRKR)*.65f*MASSE*mu && bremsW > .02f) hemmt = maxi(hemmt, F);
    tempo += dt*(F - hemmt)/(MASSE*(1 + .02f*IG[(int)gang])); if (tempo < 0) tempo = 0;
  }
  lastM += (gasM - ladM - reibm() - lastM)*dt*3;
  if (modus == 2) { const f dN = ein[P_PRUEFN]*PI/30 - om; static f orgI; orgI = ein[P_ORGEL] > .5f ? grenze(orgI + dt*grenze(dN, -9, 9)*900, -6000, 6000) : 0; om += dt*((gasM - ladM - reibm() - lastM)/J + dN*(ein[P_ORGEL] > .5f ? 80 : 14) + orgI); if (om < 0) om = 0; } // Prüfstand hält die Drehzahl, einzelne Zündungen bleiben spürbar
  else { om += dt*M_/J; if (om < 0) om = 0; }
  if (st[ST_FEST] > .5f || (mA && mont[MO_KURBEL] > .5f)) om = 0; // Kolben gefressen: nichts dreht sich mehr
  theta += om*dt*180/PI; if (theta >= 720) theta -= 720;
}

// ---------- Gemisch im Auspuff: wandert mit dem Gas, zündet an heißen Stellen, die Flamme läuft von Zelle zu Zelle ----------
static f zuendT; static int zuendI = -1;
static void nachbrennen(void) {
  gem--; const f qF = 2.8e6f, tau = dt/3.0e-4f;
  if ((zuendT -= dt) < 0) { zuendT = .0010f; zuendI = -1; // jede Millisekunde ein Blick, ob irgendwo ein glühender Fleck zündet
    for (int v = 0; v < 6; v++) { int k = (int)((zufall()*.5f + .5f)*nR); if (k >= nR || R[k].luft || R[k].kat) continue; int i = R[k].s + (int)((zufall()*.5f + .5f)*(R[k].n - .01f)); f T = p[i]/(r[i]*RG); if (Y[i] > .15f && zufall()*.5f + .5f < .02f + .5f*stufe(T, 700, 1150)) { zuendI = i; break; } } }
  for (int k = 0; k < nR && !R[k].luft; k++) { int a = R[k].s, b = a + R[k].n - 1, kat = R[k].kat; if (!hatY[k] && fy[a] <= 0 && fy[b+1] >= 0) continue; f mehr = 0; f rx = dt/R[k].dx, gv = gl[a-1];
    for (int i = a; i <= b; i++) {
      ry[i] = maxi(0, ry[i] + vi[i]*(fy[i] - fy[i+1])); f y = ry[i]/r[i], galt = gl[i]; if (y > 1) { y = 1; ry[i] = r[i]; }
      if (y < .006f) { gl[i] = 0; Y[i] = y; gv = galt; continue; }
      f T = e[i] - .5f*m[i]*m[i]/r[i], dy = 0; T *= .33f/(r[i]*RG);
      if (kat) { gl[i] = 0; if (T > 550) dy = y*dt*(kat == 1 ? 260 : 120); }           // enge Kanäle löschen die Flamme, das Gemisch reagiert an der heißen Wand
      else { if (gl[i] < 1) { f S = 55 + .25f*betrag(u[i]); if (gv > .5f) gl[i] += rx*maxi(S + u[i], 0); if (gl[i+1] > .5f) gl[i] += rx*maxi(S - u[i], 0); if (T > 1180 || i == zuendI) gl[i] = 1; if (gl[i] > 1) gl[i] = 1; } if (gl[i] >= 1) dy = y*tau; }
      if (dy > 0) { f h = mini(dy*r[i]*qF, maxi(0, r[i]*(tmz[i] - T*RG/.33f)*.5f)); e[i] += h; f d = h/(r[i]*qF); y -= d; ry[i] = r[i]*y; }
      Y[i] = y; gv = galt; mehr += y;
    }
    hatY[k] = mehr > 0; }
  if (gem == 0) for (int i = 0; i <= zA; i++) ry[i] = Y[i] = gl[i] = 0;
  if (gem == 0) for (int k = 0; k < MAXR; k++) hatY[k] = 0;
}

#include "lader.c"

// ---------- ein Teilschritt ----------
static void schritt(void) {
  zaehler++;
  gas(1, zA, GA); gas(zA + 1, zE, GF);
  for (int k = 0; k < nR; k++) { int a = R[k].s, b = a + R[k].n - 1; // Randzellen fortsetzen
    r[a-1] = maxi(2*r[a] - r[a+1], .5f*r[a]); u[a-1] = 2*u[a] - u[a+1]; p[a-1] = maxi(2*p[a] - p[a+1], .5f*p[a]); f x = maxi(2*r[b] - r[b-1], .5f*r[b]), y = 2*u[b] - u[b-1], w = maxi(2*p[b] - p[b-1], .5f*p[b]);
    r[b+1] = x; u[b+1] = y; p[b+1] = w; }
  if (!(stTakt++ & 3)) strecken();
  ALLE(steigung) ALLE(fluss)
  sinT = sinus(theta*PI/180); cosT = cosinus(theta*PI/180); f dth = om*dt*180/PI; gasM = 0;
  for (int j = 0; j < nz; j++) zylinder(j, dth);
  { const f *q = plan + knAnf; int n = (int)*q++; for (int k = 0; k < n; k++) { int c = (int)*q++, ro[20], re[20]; for (int i = 0; i < c; i++) { ro[i] = (int)*q++; re[i] = (int)*q++; } knoten(c, ro, re); } }
  if (aufl == 2) turbinen(); else if (aufl == 3) { lader += (om*K(KOMPO) - lader)*mini(1, dt*400); ladM = verdP/maxi(om, 60)/.92f; }
  // Saugseite: Behälter Sammler und Luftfilterkasten
  const f cpF = GF/(GF - 1)*RG; f dm = 0, dh = 0; const int einzel = K(EINZEL) > .5f; f Z0; // Wie bei den Zylindern gibt der Behälterdruck schon im selben Schritt nach (NACH), sonst schwingt die Luft im Stand von selbst
#define NACH(T_, V_) (dt*GF*RG*(T_)/(V_))
  for (int j = 0; j < nz; j++) { Ende E = ende(sr[j], 0); Z0 = E.Z; E.Z += NACH(plT, plV); f a = einzel ? mini(E.A*.96f, drosselA/nz) : E.A*.96f, mo = duese(&E, plP, plT, a, GF); if (mo < 0) { f mm = (plP - E.P)/E.Z; if (einzel) { f K_ = 2*E.r*a*a; mm = -.5f*(-K_*E.Z + wurzel(K_*K_*E.Z*E.Z + 4*K_*maxi(0, E.P - plP))); } mo = maxi(mm, -1.f); }
    E.Z = Z0; f h = rand_(sr[j], 0, &E, -mo, E.P + E.Z*mo, cpF*plT); dm -= mo; dh -= mo*(mo > 0 ? cpF*plT : h); }
  { int ro = aufl >= 2 ? lad2 : rohrL; f *zP = aufl == 1 ? &llP : &plP, *zT = aufl == 1 ? &llT : &plT, d2 = 0, h2 = 0; Ende E = ende(ro, 1); Z0 = E.Z; E.Z += aufl == 1 ? NACH(llT, llV) : NACH(plT, plV); f a = einzel && aufl != 1 ? E.A*.95f : mini(drosselA, E.A*.95f), mo; // Drosselklappe, m aus dem Rohr heraus in den Sammler
    if (E.P > *zP) { f K_ = 2*E.r*a*a; mo = .5f*(-K_*E.Z + wurzel(K_*K_*E.Z*E.Z + 4*K_*(E.P - *zP))); f mm = a*E.p/wurzel(RG*T0)*.676f; if (mo > mm) mo = mm; }
    else mo = -duese(&E, *zP, *zT, a, GF);
    { f v = mini(betrag(mo)/(E.r*a + 1e-6f), 340); zischDr += betrag(mo)*v*v; } E.Z = Z0; f h = rand_(ro, 1, &E, mo, E.P - E.Z*mo, cpF**zT); d2 = mo; h2 = mo*(mo > 0 ? h : cpF**zT);
    if (aufl == 1) kompressor(d2, h2, &dm, &dh); else { dm += d2; dh += h2; } }
  plM += dt*dm; plU += dt*dh; plT = plU/(plM*RG/(GF - 1)); plT += dt*(aufl == 1 ? 30 : 2)*(310 - plT); plU = plM*RG/(GF - 1)*plT; plP = plM*RG*plT/plV;
  dm = dh = 0;
  if (aufl >= 2) verdichter(&dm, &dh);
  { Ende E = ende(rohrL, 0); Z0 = E.Z; E.Z += NACH(kaT, kaV); f mo = kaP > E.P ? duese(&E, kaP, kaT, E.A*.9f, GF) : (kaP - E.P)/E.Z; E.Z = Z0; f h = rand_(rohrL, 0, &E, -mo, E.P + E.Z*mo, cpF*kaT); dm -= mo; dh -= mo*(mo > 0 ? cpF*kaT : h); }
  f auf = stufe(nIst, .582f*K(ROT), .6545f*K(ROT)); // Leistungsklappe öffnet bei hoher Drehzahl
  for (int t = 0; t < 2; t++) { int ro = t ? schn2 : schn1; if (ro < 0) continue; Ende E = ende(ro, 1); Z0 = E.Z; E.Z += NACH(kaT, kaV); f mo = 0; // heraus in den Kasten
    f a = E.A*(t ? .02f + .9f*auf : .92f); if (E.P > kaP) { f K_ = 2*E.r*a*a; mo = .5f*(-K_*E.Z + wurzel(K_*K_*E.Z*E.Z + 4*K_*(E.P - kaP))); } else mo = -duese(&E, kaP, kaT, a, GF);
    E.Z = Z0; f h = rand_(ro, 1, &E, mo, E.P - E.Z*mo, cpF*kaT); dm += mo; dh += mo*(mo > 0 ? h : cpF*kaT); }
  kaM += dt*dm; kaU += dt*dh; kaT = kaU/(kaM*RG/(GF - 1)); kaT += dt*3*(300 - kaT); kaU = kaM*RG/(GF - 1)*kaT; kaP = kaM*RG*kaT/kaV;
  uS[0] *= 1 - dt*4000; uS[1] *= 1 - dt*4000; for (int k = 0; k < nM; k++) { f d = mund(&M[k]); quelle[M[k].seite] += d; }
  if (gem) for (int k = 0; k < nR && !R[k].luft; k++) { int a = R[k].s, b = a + R[k].n; for (int i = a; i <= b; i++) fy[i] = fm[i]*(fm[i] > 0 ? Y[i-1] : Y[i]); }
  ALLE(neu)
  for (int k = 0; k < nR; k++) for (int t = 0; t < 2; t++) { int i = t ? R[k].s + R[k].n : R[k].s - 1; r[i] = 1; m[i] = 0; e[i] = 2.8e5f; lw[i] = lpc[i] = 0; }
  // Verwirbelung: schwankende Kräfte in der Strömung, Spektrum nach Strouhal, Stärke nach Staudruck
  for (int k = 0; k < nW; k++) { Wirbel *w = &W[k]; w->c += (u[w->i] - w->c)*mini(1, dt*2200); f v = mini(betrag(w->c), 180); f g = 1 - ex(-2*PI*.45f*v/w->D*dt); w->a += (zufall() - w->a)*g; w->b += (w->a - w->b)*g;
    f sp = w->k*ein[P_WIRBEL]*(.42f - .30f*ruhe)*r[w->i]*v*v*w->b*1.7f/wurzel(g*.5f + 1e-4f); int i = w->i; f h = 2*hb[i]*sp; m[i] += h; }
  if (gem) nachbrennen();
  kurbel();
}

// ---------- Körperschall: Eigenschwingungen von Block, Deckeln und Ölwanne, angeregt von Gasdruck und Schlägen ----------
#define NM 48
static f mo1[NM], mo2[NM], mB1[NM], mB2[NM], mG[NM], mS[NM], mW[8][NM], wZ[MZ], hdZ; static f mechAus[2];
static void koerperStart(void) {
  zufallsstand = 977231u; // viele dicht liegende, gut gedämpfte Schwingungen: ein Gussblock voller Öl klingt dicht, nicht wie eine Blechdose mit wenigen Tönen
  for (int k = 0; k < NM; k++) { f h0 = mini(255*hoch(1.0815f, k)*K(MODE), 14000), w = 2*PI*h0*(1 + .035f*zufall())/fs, d = (.052f + .018f*zufall())*K(BLOCKD), a = ex(-d*w); mB1[k] = 2*a*cosinus(w); mB2[k] = -a*a; f n = w*.86f;
    f u_ = mini(1, h0/1150); mG[k] = n*u_*u_*u_*mini(1, 3000/h0); mS[k] = n*stufe(h0, 300, 2600); for (int j = 0; j < 8; j++) mW[j][k] = zufall(); }
}
#define NB 28
static f bl1[2][NB], bl2[2][NB], blA[2][NB], blB[2][NB], blG[2][NB], blech[2]; // Blech der Krümmer und Töpfe: Druckstöße lassen es klingen
static void blechStart(void) {
  zufallsstand = 5512391u;
  for (int b = 0; b < 2; b++) for (int k = 0; k < NB; k++) { f h0 = 320*hoch(1.1165f, k), w = 2*PI*h0*(1 + .05f*zufall())/fs, d = .034f + .012f*zufall(), a = ex(-d*w); blA[b][k] = 2*a*cosinus(w); blB[b][k] = -a*a; blG[b][k] = (.6f + .4f*zufall())/w*(k & 1 ? 1 : -1)*.95f*hoch(h0/1500, 1.5f)*mini(1, 5000/h0); bl1[b][k] = bl2[b][k] = 0; }
}
#define P_BLECH 0.85e-5f // Annahme: bei der Serie rund 15 dB leiser als das Endrohr
static f blM[2];
static void blechKlang(void) {
  for (int b = 0; b < 2; b++) { if (blR[b] < 0) { blech[b] = 0; continue; } Rohr *q = &R[blR[b]]; f x = p[q->s + 1] + p[q->s + q->n/2] - 2*P0, l = 0; if (aufl == 2) { blM[b] += (x - blM[b])*3e-4f; x -= blM[b]; }
    for (int k = 0; k < NB; k++) { f y = x*blG[b][k] + blA[b][k]*bl1[b][k] + blB[b][k]*bl2[b][k]; l += y - 2*bl1[b][k] + bl2[b][k]; bl2[b][k] = bl1[b][k]; bl1[b][k] = y; }
    blech[b] = l*P_BLECH*K(BLECH); }
}
static void koerper(void) {
  f g = mechA*1.1e-6f*so[T_KOLBEN]; mechA = 0; f l = 0, rr_ = 0, ein_[NM]; for (int k = 0; k < NM; k++) ein_[k] = g*mG[k]*mW[0][k];
  const f dF = .055f*K(DUESEN)*so[T_EINSPR], hF = .045f*K(DUESEN)*so[T_EINSPR]; f kl_ = 0;
  for (int j = 0; j < nz; j++) {
    f a = um(theta - Z[j].phi), v = wZ[j]; wZ[j] = a; // Einspritzdüse öffnet und schließt im Ansaugtakt
    f auf = -285, zu = -285 + mini(70, 12 + 60*fuell*om/800); f t = 0; if (AN_ > .5f && !schub && om > 20) { if (v < auf && a >= auf) t = 1; if (v < zu && a >= zu) t = -.7f; }
    f s = (stoss[j]*K(VENTM)*klapF*so[T_VENTIL] + kolbS[j]*K(KOLBM)*klopF*(1 + .9f*kaltT*(K(KOLBM) - 1))*so[T_KOLBEN])*.065f*maxi(.2f, 1 + .22f*glocke()); stoss[j] = kolbS[j] = 0; if (klX_[j] != 0) { f y = klA*klX_[j] + klB*klY_[j]; klY_[j] = klX_[j]; klX_[j] = betrag(y) + betrag(klY_[j]) < 1e-3f ? 0 : y; kl_ += y; } // kein Ventil setzt zweimal gleich auf
     if (s > 0 || t != 0) for (int k = 0; k < NM; k++) ein_[k] += s*mS[k]*mW[j & 7][k] + t*dF*mS[k]*mS[k]*2*mW[(j + 3) & 7][k];
  }
  f hp = theta/240; hp -= boden(hp); if (hp < hdZ) for (int k = 0; k < NM; k++) ein_[k] += hF*mS[k]*mW[5][k]; hdZ = hp; // Hochdruckpumpe
  for (int k = 0; k < NM; k++) { f y = ein_[k] + mB1[k]*mo1[k] + mB2[k]*mo2[k]; mo2[k] = mo1[k]; mo1[k] = y; if (k & 1) l += y; else rr_ += y; }
  const f kf = K(KETTO)*om/(2*PI), kw = theta*PI/180*K(KETTO); f kett = kf < fs*.42f ? sinus(kw)*om*om*0.9e-8f*K(KETTA)*so[T_STEUER] : 0; if (K(STEUT) > 1.5f) { kett *= 1 + .30f*sinus(theta*PI/360*nz) + .12f*sinus(theta*PI/180); if (kf < fs*.2f) kett += om*om*0.9e-8f*K(KETTA)*so[T_STEUER]*(.45f*sinus(2*kw + .5f) + (kf < fs*.13f ? .20f*sinus(3*kw + 1.2f) : 0)); } // Zahnräder heulen: Zahneingriff mit Obertönen, im Takt der Ventilkräfte
  if (festK > 0) { for (int k = 0; k < NM; k++) mo1[k] += 34*mS[k]*mW[2][k]; festK = 0; } // der Schlag, wenn er fest geht
  kett = kett*klapF + kl_*4e-4f*so[T_KOLBEN];
  // Steuerkette, bei Motorrädern auch der geradverzahnte Primärtrieb
  mechAus[0] = l*.35f + rr_*.75f + kett; mechAus[1] = l*.75f + rr_*.35f + kett;
}

#include "neben.c"
#include "stoffe.c"
static f zuendT_(void) { return zuendT; }
#include "hoeren.c"
#if ELEK
#include "felder.c"
#include "strom.c"
#endif
#define P_HISS 4.8e-3f
#ifndef GLATT_T
#define GLATT_T 9.0e-5f // Zeitkonstante bei voller Strömung, 1800 Hz; abgestimmt nach Hörurteil
#define GLATT_U 12
#endif
static f uMit[2], glP[2][2]; static f gitK[2][31], gitP[2][32]; static int gitI;
static f strN[2][2]; static f faltK[31]; static f faltP[3][32]; static int faltI;
static void probe(void) { PROBE_STROM // ein Abtastwert Schall an den Quellen, Schalldruck in 1 m Abstand
  for (int s = 0; s < teil; s++) { quelle[0] = quelle[1] = quelle[2] = 0; schritt(); for (int q = 0; q < 3; q++) faltP[q][faltI] = quelle[q]; faltI = (faltI + 1) & 31; } taktSchreiben();
  koerper(); blechKlang(); const f k0 = 1.2f/(4*PI);
  for (int q = 0; q < 3; q++) { f y = 0; if (teil == 1) y = faltP[q][(faltI - 1) & 31]; else for (int i = 0; i < 31; i++) y += faltK[i]*faltP[q][(faltI - 1 - i) & 31]; if (q < 2) { gitP[q][gitI] = y; y = 0; for (int i = 0; i < 31; i++) y += gitK[q][i]*gitP[q][(gitI - i) & 31]; } roh[q] = y*k0; } gitI = (gitI + 1) & 31;
  // Ventilzischen über 3 kHz: läuft als Rauschen durch die Anlage, Dämpfer und Klappe schwächen es
  f zk = P_HISS*(.45f + .55f*klappe)*K(ZISCHD)/wurzel(teil); int zv = (int)(K(ZISCHV)*fs);
  for (int b = 0; b < 2; b++) { zischE[b] += (zisch[b] - zischE[b])*.05f; zisch[b] = 0; zischL[b][zischI & 511] = zischE[b]; if (aS[b] <= 0) { roh[b] = 0; continue; } f w = zufall()*wurzel(zischL[b][(zischI - zv) & 511])*zk, *q = zz[b]; q[0] += (w - q[0])*.30f; w -= q[0]; q[1] += (w - q[1])*.42f; q[2] += (q[1] - q[2])*.62f; roh[b] += q[2];
    f us = mini(uS[b], 420), u4 = us/343, D = 1.128f*wurzel(aS[b]); u4 *= u4; u4 *= u4; f c1 = mini(.9f, 2*PI*.45f*us/(D*fs)), ja = 257*D*u4*2.2f/wurzel(c1 + .02f); f *J_ = strN[b]; J_[0] += (zufall() - J_[0])*c1; J_[1] += (J_[0] - J_[1])*c1*.18f; roh[b] += (J_[0] - J_[1])*ja; // Strahllärm nach Lighthill: wächst mit der vierten Potenz der Geschwindigkeit
    { f u_ = uS[b]; uMit[b] += (u_ - uMit[b])/(fs*(u_ > uMit[b] ? .035f : .09f)); f st_ = grenze((uMit[b] - GLATT_U)/42, 0, 1), ta = GLATT_T*K(GLATT)*st_, kg_ = 1/(1 + ta*fs); glP[b][0] += (roh[b] - glP[b][0])*kg_; glP[b][1] += (glP[b][0] - glP[b][1])*kg_; roh[b] = glP[b][1] + .07f*(roh[b] - glP[b][1]); ruhe += (st_ - ruhe)/(fs*.03f); } // Endtopf: Steile Druckstöße laufen auf vielen Wegen zugleich hindurch und kommen verschmiert heraus, umso mehr, je schneller das Gas strömt. Ein kleiner Teil geht gerade hindurch
    roh[b] += .5f*blech[b]; }
  zischI++;
  neben(); nBlock += stoffTon(&nHeck) + montTon(); f bl = nBlock; zischDE += (zischDr - zischDE)*.05f; zischDr = 0; { f w = zufall()*wurzel(zischDE)*(K(EINZEL) > .5f ? 1.5e-3f : 7e-4f)/wurzel(teil); drL[0] += (w - drL[0])*.20f; w -= drL[0]; drL[1] += (w - drL[1])*.62f; roh[2] += drL[1]; }
  roh[0] *= so[T_AUSPUFF]; roh[1] *= so[T_AUSPUFF]; roh[2] *= so[T_ANSAUG]; { f a_ = blech[0], b_ = blech[1]; blech[0] = a_*so[T_AUSPUFF]; blech[1] = b_*so[T_AUSPUFF]; }
  if (aufl) laderTon(&roh[2], &bl); for (int b = 0; b < 2; b++) roh[3 + b] = 1.1f*K(MECH)*mechAus[b] + blech[b] + .5f*bl; roh[5] = nVorn; roh[6] = nHeck;
  int st = (int)ein[P_STUMM]; if (st & 1) roh[0] = roh[1] = 0; if (st & 2) roh[2] = 0; if (st & 4) { roh[3] = roh[4] = 0; mechAus[0] = mechAus[1] = 0; nIV = 0; } if (st & 8) { roh[5] = roh[6] = 0; nIH = 0; } // einzelne Schallquellen weghören
  for (int q = 0; q < NQ; q++) { linie[q][lp_] = roh[q]; streuen(q, roh[q]); leise[q] = betrag(roh[q]) > 1e-6f ? 0 : leise[q] + (leise[q] < 1000000); } kabine(); lp_ = (lp_ + 1) & (LV - 1);
}

// ---------- Was das Gitter verschluckt: je Zelle verlieren kurze Wellen ein wenig, das lässt sich ausrechnen und an der Mündung zurückgeben ----------
#ifndef GITTER
#define GITTER .58f
#endif
static f zellVerlust(f k, f nu) { // Dämpfung einer Welle je Zelle in Neper, für das Verfahren in gas.c
  const f s = (1 + K3)*sinus(k) - .5f*K3*sinus(2*k), c = cosinus(k), z = sinus(k), h = .5f*(1 - nu)*s, re = 1 - c, a = 1 - nu*(re - h*z), b = -nu*(z + h*re); return -.5f*ln(maxi(a*a + b*b, 1e-6f))/nu; }
static int wegZurMuendung(int seite, int *liste) { // folgt dem Gas vom Auslassventil bis ins Freie
  for (int j = 0; j < nz; j++) { int cur = kr[j], c = 0; for (; c < 24;) { liste[c++] = cur; for (int k = 0; k < nM; k++) if (M[k].ro == cur && M[k].re == 1 && M[k].seite == seite) return c;
      int neu_ = -1; for (int b = 0; b < 2; b++) if (aufl == 2 && tuE[b] == cur) neu_ = tuA[b]; const f *q = plan + knAnf; int n = (int)*q++; for (int k = 0; k < n && neu_ < 0; k++) { int m_ = (int)*q++, da = 0, weiter = -1; for (int i = 0; i < m_; i++) { int ro = (int)q[2*i], re = (int)q[2*i+1]; if (ro == cur && re) da = 1; else if (!re && (weiter < 0 || (seite && j < nz))) weiter = ro; } if (da) neu_ = weiter; q += 2*m_; }
      if (neu_ < 0) break; cur = neu_; } }
  return 0; }
static void gitterStart(void) {
  for (int s = 0; s < 2; s++) { int li[24], c = wegZurMuendung(s, li); f G[16]; for (int m_ = 0; m_ < 16; m_++) { f fr = m_*fs/31, v = 0; if (m_) for (int i = 0; i < c; i++) { Rohr *q = &R[li[i]]; f w = 62 + wurzel(GA*RG*q->Tw*1.12f), nu = mini(w*dt/q->dx, .97f); v += q->n*zellVerlust(mini(2*PI*fr*q->dx/w, 2.6f), nu); }
      v *= 8.686f*GITTER*(1 - stufe(fr, 5500, 13000)); v = v/(1 + v/26); G[m_] = hoch(10, .05f*mini(v, 10)); }
    for (int i = 0; i < 31; i++) { f x = G[0]; for (int m_ = 1; m_ < 16; m_++) x += 2*G[m_]*cosinus(2*PI*m_*(i - 15)/31); gitK[s][i] = x/31; } }
}
#if !ELEK
#include "felder.c"
#endif
static void zylStart(void) { for (int j = 0; j < nz; j++) { Zyl *z = &Z[j]; f th = um(theta - z->phi)*PI/180, a = HUB/2, s = sinus(th), c = cosinus(th);
    z->V = VC + AK*(a + PLEUEL - a*c - wurzel(PLEUEL*PLEUEL - a*a*s*s)); z->p = P0; z->T = 330; z->m = P0*z->V/(RG*330); z->U = z->m*uvonT(330); z->x = 0; z->brennt = 0; z->roh = 0; z->bm = 0; z->wz = 1; } }
INL void fuelle(f *M_, f *U_, f *P_, f *T_, f V, f T, f g) { *P_ = P0; *T_ = T; *M_ = P0*V/(RG*T); *U_ = *M_*RG/(g - 1)*T; }
static f modeA, blockA; static void gussNeu(void) { if (modeA != K(MODE) || blockA != K(BLOCKD)) { modeA = K(MODE); blockA = K(BLOCKD); koerperStart(); } } // anderer Block, andere Eigenschwingungen
EXPORT(umbau) void umbau_(void) { // Rohrnetz nach dem Bauplan neu bauen, der Motor läuft weiter
  UMBAU_STROM netz(); ventile(); gussNeu(); halbE_ = K(HALBE)*(1 + .9f*flatt); halbA_ = K(HALBA)*(1 + .9f*flatt); zylStart(); nM = 0; aS[0] = aS[1] = nMs[0] = nMs[1] = 0; flamme[0] = flamme[1] = 0; IG[0] = 0; for (int i = 0; i < 7; i++) IG[i + 1] = plan[K_G1 + i]; teileNetz();
  const f *q = plan + muAnf; int n = (int)*q++; for (int k = 0; k < n; k++, q += 3) { int ro = (int)q[0], re = (int)q[1], s = (int)q[2]; M[nM++] = (Mund){ ro, re, s, 0, 0, 0 }; if (s < 2) { aS[s] += Af[R[ro].s + R[ro].n]; nMs[s]++; } } gitterStart();
  plV = K(PLV); kaV = K(KAV); llV = maxi(K(LLV), .0015f); fuelle(&plM, &plU, &plP, &plT, plV, 300, GF); fuelle(&kaM, &kaU, &kaP, &kaT, kaV, 295, GF); fuelle(&llM, &llU, &llP, &llT, llV, 300, GF); for (int b = 0; b < 4; b++) fuelle(&tuM[b], &tuU[b], &tuP[b], &tuT[b], maxi(K(TUV), 5e-4f), 700, GA); ladM = 0; laderStart();
}
EXPORT(zahlen) void zahlen_(void) { // neue Zahlen bei gleichem Rohrnetz: ohne Tonlücke übernehmen
  UMBAU_STROM
  AK = PI/4*BOHR*BOHR; VH = AK*HUB; VC = VH/(K(VERD) - 1); VG = VH*nz; lL = lA*K(LEERF); ventile(); gussNeu(); for (int i = 0; i < 7; i++) IG[i + 1] = plan[K_G1 + i]; f v = K(PLV)/plV; plM *= v; plU *= v; plV = K(PLV); v = K(KAV)/kaV; kaM *= v; kaU *= v; kaV = K(KAV); v = maxi(K(LLV), .0015f)/llV; llM *= v; llU *= v; llV = maxi(K(LLV), .0015f);
}
EXPORT(start) void start_(f rate, int unterteilung, f koernung) {
  fs = rate; teil = unterteilung; fein = koernung; dt = 1/(fs*teil); theta = 40; om = 0; gang = 1; zielGang = 1; tempo = 0; kaltT = 1; einL = 118; ausL = 118; klappe = 1; seitStart = 0; zeit = 0; zaehler = 0;
  umbau_(); leerI = 14e-6f*lL; blechStart(); koerperStart(); kabineStart(); nebenStart(); stoffeVoll(); montStart(); START_STROM
  f s = 0; for (int i = 0; i < 31; i++) { f x = (i - 15)*.5f*.93f, h = x == 0 ? 1 : sinus(PI*x)/(PI*x), w = .42f + .5f*cosinus(PI*(i - 15)/16) + .08f*cosinus(2*PI*(i - 15)/16); faltK[i] = h*w; s += faltK[i]; } for (int i = 0; i < 31; i++) faltK[i] /= s;
}
EXPORT(setze) void setze_(int was, f x) { SETZE_STROM if (was == 0) theta = x; if (was == 1) om = x*PI/30; if (was == 2) tempo = radV = x; if (was == 3) { kaltT = wandK = x; } if (was == 4) gang = zielGang = x; if (was == 5) { seitStart = 5; zaehler = (u32)(fs*teil); } if (was == 6) autoX = x; if (was == 7) hoerNeu = 1; if (was == 9) { stoffeVoll(); if (x > .5f) { st[ST_OELT] = 95; st[ST_WAST] = 90; } } if (was >= 20 && was < 20 + ST_ANZ) { st[was - 20] = x; if (was == 20 + ST_SPRITP) leit = x; } if (was == 50) { ratN = x == 3 ? 5 : x == 4 ? 1 : 4; ratT = 0; ratA = (int)x; } if (was == 8) { bS = x; if (ein[P_BAHN] > 1.5f) { bX = x; bY = bW = 0; } else bahnOrt(); } }
static void stillen(void) { // nach einem Rechenfehler alle Klangspeicher leeren
    for (int o = 0; o < 2; o++) { strN[o][0] = strN[o][1] = zischE[o] = strahlU[o] = uS[o] = flamme[o] = 0; for (int i = 0; i < 4; i++) zz[o][i] = 0; for (int i = 0; i < 512; i++) zischL[o][i] = 0; } ruhe = 0; for (int q = 0; q < 2; q++) { uMit[q] = glP[q][0] = glP[q][1] = 0; for (int i = 0; i < 32; i++) gitP[q][i] = 0; } for (int q = 0; q < 3; q++) { for (int i = 0; i < 32; i++) faltP[q][i] = 0; for (int i = 0; i < 1024; i++) hd_[q][i] = 0; } for (int i = 0; i < 4; i++) hs_[i] = 0; blechStart(); nebenLeer(); zischDE = drL[0] = drL[1] = 0;
}
static void mehrInfo(void) { INFO_STROM info[17] = leerI*1e6f; info[18] = winkelVerst; info[42] = lader; info[43] = plP*1e-5f; info[44] = bX; info[45] = bY; info[46] = bW; info[47] = bS; info[48] = hatGas; info[49] = bremsW; info[50] = startB; info[51] = einL; info[52] = ausL; info[53] = wastegate; info[54] = llP*1e-5f; info[55] = abblas; info[56] = zeit; info[57] = drosselA; info[58] = fang; info[59] = aufl == 2 ? tuP[0]*1e-5f : 0; info[60] = flatt; info[61] = llT; info[112] = radV; info[113] = gleit; info[114] = klopfN; info[115] = klopfJ; { f s = 0; for (int j = 0; j < nz; j++) s += Z[j].kv; info[116] = s/nz; } info[117] = kruemT; info[118] = bremsT; info[119] = quietsch; info[120] = aQuer; info[121] = turboT; info[122] = fakF1; info[123] = fakF2; info[124] = wellM; info[125] = K(UNW1)*om*om; info[126] = K(UNW2)*om*om; info[9] = anlN; info[10] = luefN; info[62] = tankN; info[63] = beschl; info[127] = heiss; info[226] = aQuer;
  for (int j = 0; j < MZ; j++) { Zyl *z = &Z[j]; info[64 + j] = j < nz ? z->p : P0; info[80 + j] = z->funke; info[96 + j] = z->T; z->funke *= .5f; if (z->brennt && z->wb > .01f && z->wb < .97f) z->funke = 1; } }
#include "schnittstelle.c"
