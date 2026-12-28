// Achtzylinder: eindimensionale Gasdynamik in allen Rohren, acht Zylinder, Kurbeltrieb, Steuergerät.
// Der Klang ist die Gasströmung an den Mündungen, nichts davon ist aufgenommen oder vorgegeben.
#include "mathe.h"
#define P0 101325.f
#define T0 293.f
#define RG 288.f
#define GA 1.33f          // Abgas
#define GF 1.40f          // Frischluft
#define N 4200
#define MAXR 48
#define EXPORT(n) __attribute__((export_name(#n), used))

// ---------- Rohrnetz: alle Rohre hintereinander in einem Feld, zwischen zwei Rohren liegen je zwei Randzellen ----------
static f r[N], m[N], e[N], u[N], p[N], dr[N], du[N], dp[N];
static f rl[N], ul[N], pl[N], rr[N], ur[N], pr[N];
static f fm[N], fi[N], fe[N];                         // Flüsse mal Fläche an der linken Seite der Zelle
static f A[N], Af[N], vi[N], hb[N];                   // Fläche, Seitenfläche, dt/Volumen, dt/(2 dx)
static f rq[N], rlin[N], hk[N], Tw[N];                // Reibung quadratisch und linear, Wärmeübergang, Wandtemperatur
static f lu[N], lw[N], lpc[N], lk[N], lr[N], lm[N];   // Dämpferwand: Anteil, Geschwindigkeit, Druck in der Packung
typedef struct { int s, n; f L, dx, d0, d1, Tw; int luft; } Rohr;
static Rohr R[MAXR]; static int nR, nZ, zA, zE;       // Abgaszellen 1..zA, Luftzellen zA+1..zE
static f fs, dt, fein; static int teil;

typedef struct { f P, Z, r, u, p, c, A, h; } Ende;    // u, m zeigen aus dem Rohr heraus: p* = P - Z m

static int rohr(f L, f d0, f d1, int luft, f Twand) { // luft: 1 Frischluft, 2 Saugkanal am Ventil (heiße Rückströmung möglich)
  Rohr *q = &R[nR]; f tempoMax = luft == 2 ? 1050 : luft ? 480 : wurzel(GA*RG*Twand)*1.22f + (Twand > 850 ? 520 : Twand > 780 ? 330 : 210); // Zellgröße folgt der schnellsten Welle
  f z = tempoMax*dt*1.12f*fein; int n = (int)(L/z + .5f); if (n < 3) n = 3;
  q->s = nZ + 2; q->n = n; q->L = L; q->dx = L/n; q->d0 = d0; q->d1 = d1; q->luft = luft; q->Tw = Twand;
  for (int k = -1; k <= n; k++) {
    int i = q->s + k; f x = grenze((k + .5f)/n, 0, 1), d = mische(d0, d1, x), T = luft ? T0 : Twand;
    A[i] = PI/4*d*d; r[i] = P0/(RG*T); m[i] = 0; e[i] = P0/((luft ? GF : GA) - 1); p[i] = P0; u[i] = 0;
    rq[i] = 4*.0065f/d*.5f; rlin[i] = 0; hk[i] = 4/d*.0045f; Tw[i] = Twand; lk[i] = 0; lw[i] = 0; lpc[i] = 0; lr[i] = 0; lm[i] = 1; lu[i] = 0;
    vi[i] = dt/(A[i]*q->dx); hb[i] = dt/(2*q->dx);
  }
  for (int k = 0; k <= n; k++) { f d = mische(d0, d1, (f)k/n); Af[q->s + k] = PI/4*d*d; }
  nZ = q->s + n; return nR++;
}
static void daempfer(int ro, f tiefe, f wider, f masse, f anteil) { // gelochte Wand, dahinter Basaltwolle; anteil: wie viel der Wand ausgekleidet ist
  Rohr *q = &R[ro]; for (int k = 0; k < q->n; k++) { int i = q->s + k; f d = 2*wurzel(A[i]/PI);
    lk[i] = 4/d*anteil; lr[i] = wider; lm[i] = masse; lu[i] = GA*P0/(tiefe*(1 + tiefe/d)); }
}

INL void gas(int a, int b, const f g) { // ein Zeitschritt für die Zellen a..b (MUSCL-Hancock mit linearisiertem Riemann-Löser)
  const f g1 = g - 1, gg = g/g1;
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) { f v = m[i]/r[i]; u[i] = v; p[i] = g1*(e[i] - .5f*m[i]*v); }
}
INL f lim(f x, f y, f eps) { f xx = x*x + eps, yy = y*y + eps; return (xx*y + yy*x)/(xx + yy); } // van Albada, kleine Wellen bleiben unangetastet
INL void steigung(int a, int b, const f g) {
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f sr = lim(r[i] - r[i-1], r[i+1] - r[i], 4e-4f), su = lim(u[i] - u[i-1], u[i+1] - u[i], 25.f), sp = lim(p[i] - p[i-1], p[i+1] - p[i], 4e6f);
    f h = hb[i], R0 = r[i], U0 = u[i], Q0 = p[i];
    f rn = R0 - h*(U0*sr + R0*su), un = U0 - h*(U0*su + sp/R0), pn = Q0 - h*(U0*sp + g*Q0*su);
    rl[i] = rn - .5f*sr; rr[i] = rn + .5f*sr; ul[i] = un - .5f*su; ur[i] = un + .5f*su; pl[i] = pn - .5f*sp; pr[i] = pn + .5f*sp;
  }
}
INL void fluss(int a, int b, const f g) {
  const f gg = g/(g - 1);
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f ra = rr[i-1], ua = ur[i-1], pa = pr[i-1], rb = rl[i], ub = ul[i], pb = pl[i];
    f rm = .5f*(ra + rb), pm = .5f*(pa + pb), c2 = g*pm/rm, c = __builtin_sqrtf(c2), z = rm*c;
    f ps = pm - .5f*(ub - ua)*z, us = .5f*(ua + ub) + .5f*(pa - pb)/z, gr = .97f*c;
    us = us > gr ? gr : us < -gr ? -gr : us;
    f rs = us > 0 ? ra + (ps - pa)/c2 : rb + (ps - pb)/c2, q = rs*us*Af[i];
    fm[i] = q; fi[i] = q*us + ps*Af[i]; fe[i] = us*Af[i]*(gg*ps + .5f*rs*us*us);
  }
}
INL void neu(int a, int b, const f g) {
  const f cp = g/(g - 1)*RG, tm = RG*2300/(g - 1);
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f v = vi[i], au = betrag(u[i]);
    f r1 = r[i] - v*(fm[i+1] - fm[i]);
    f m1 = m[i] - v*(fi[i+1] - fi[i] - p[i]*(Af[i+1] - Af[i]));
    f e1 = e[i] - v*(fe[i+1] - fe[i]);
    // Dämpferwand: ein Teil des Gases drückt durch die Löcher in die Wolle und zurück
    f w = (lw[i] + dt*(p[i] - P0 - lpc[i])/lm[i])/(1 + dt*lr[i]/lm[i]);
    lw[i] = w; lpc[i] += dt*lu[i]*w; f ab = dt*lk[i]*w;
    r1 -= ab*r[i]; m1 -= ab*m[i]; e1 -= ab*(e[i] + p[i]);
    // Reibung und Wärme an der Wand
    m1 /= 1 + dt*(rq[i]*au + rlin[i]);
    e1 -= dt*hk[i]*cp*r[i]*(au + 3)*(p[i]/(RG*r[i]) - Tw[i]);
    r1 = r1 > .03f ? r1 : .03f; f v1 = m1/r1; v1 = v1 > 800 ? 800 : v1 < -800 ? -800 : v1; f ki = .5f*r1*v1*v1, ei = e1 - .5f*m1*m1/r1; ei = ei > 6e3f ? ei : 6e3f; f em = r1*tm; ei = ei < em ? ei : em; // Sicherung: Vakuum und Gas über 2300 K, dort wären die Zellen zu kurz für die Schallgeschwindigkeit
    r[i] = r1; m[i] = r1*v1; e[i] = ei + ki;
  }
}

INL Ende ende(int ro, int rechts) {
  Rohr *q = &R[ro]; int i = rechts ? q->s + q->n - 1 : q->s; f g = q->luft ? GF : GA; Ende E;
  E.r = rechts ? rr[i] : rl[i]; E.u = rechts ? ur[i] : -ul[i]; E.p = rechts ? pr[i] : pl[i];
  E.c = wurzel(g*E.p/E.r); E.A = Af[rechts ? q->s + q->n : q->s];
  E.Z = E.c/E.A; E.P = E.p + E.r*E.c*E.u; E.h = g/(g - 1)*E.p/E.r + .5f*E.u*E.u; return E;
}
// Strom mo (heraus positiv) mit Druck ps am Rohrende eintragen, hz: Gesamtenthalpie des hereinströmenden Gases
INL f rand_(int ro, int rechts, const Ende *E, f mo, f ps, f hz) {
  Rohr *q = &R[ro]; int i = rechts ? q->s + q->n : q->s; f g = q->luft ? GF : GA, gg = g/(g - 1), rf, h;
  if (mo >= 0) { rf = E->r + (ps - E->p)/(E->c*E->c); f v = mo/(rf*E->A); h = gg*ps/rf + .5f*v*v; }
  else { h = hz; rf = gg*ps/h; f v = mo/(rf*E->A); rf = gg*ps/maxi(h - .5f*v*v, .5f*h); }
  f s = rechts ? 1.f : -1.f; fm[i] = s*mo; fi[i] = ps*E->A + mo*mo/(rf*E->A); fe[i] = s*mo*h; return h;
}
static void knoten(int n, const int *ro, const int *re) { // Verzweigung: gleicher Druck, Summe der Ströme null
  Ende E[5]; f a = 0, b = 0; for (int k = 0; k < n; k++) { E[k] = ende(ro[k], re[k]); a += E[k].P/E[k].Z; b += 1/E[k].Z; }
  f pj = a/b, mh = 0, ms = 1e-12f, mo[5];
  for (int k = 0; k < n; k++) { mo[k] = (E[k].P - pj)/E[k].Z; if (mo[k] > 0) { mh += mo[k]*E[k].h; ms += mo[k]; } }
  f h = mh/ms; if (h < 1e4f) h = E[0].h;
  for (int k = 0; k < n; k++) rand_(ro[k], re[k], &E[k], mo[k], pj, h);
}
// Behälter (pb, Tb) speist durch die wirksame Fläche a in ein Rohrende. Rückgabe: Strom in das Rohr (negativ: zurück)
INL f duese(const Ende *E, f pb, f Tb, f a, f g) {
  const f rc = .54f; f mm = a*pb/wurzel(RG*Tb)*.676f;
  if (pb > E->P) {
    f x = (E->P/pb - rc)/(1 - rc), y = E->Z/(pb*(1 - rc)), q = mm*mm, w = 1 + q*y*y;
    if (x < -40) return mm;
    f mz = (-q*x*y + wurzel(maxi(q*q*x*x*y*y + w*q*(1 - x*x), 0)))/w;
    return x + y*mz < 0 ? mm : mz;
  }
  f K = 2*E->r*a*a, mz = .5f*(-K*E->Z + wurzel(K*K*E->Z*E->Z + 4*K*(E->P - pb)));
  return -mini(mz, a*E->p*wurzel(g/(RG*E->p/(E->r*RG)))*.58f);
}

// ---------- Motor ----------
#define BOHR .0845f
#define HUB .0928f
#define PLEUEL .154f
#define VDICHT 12.5f
#define AK (PI/4*BOHR*BOHR)
#define VH (AK*HUB)
#define VC (VH/(VDICHT - 1))
typedef struct { f m, U, p, T, V, x, fr; f zs, zd, qe, wb, bm, wz, pivc, Vivc, Tivc; f phi; int bank, zuend, brennt; f gut, me, mi, lE, lI, seit; } Zyl;
static Zyl Z[8];
static const f KREUZ[8] = { 0, 630, 450, 180, 90, 360, 540, 270 };  // Zündwinkel Zylinder 1..8: 1-5-4-8-6-3-7-2
static const f FLACH[8] = { 0, 540, 180, 360, 90, 630, 270, 450 };  // 1-5-3-7-4-8-2-6
static f theta, om, J = .21f;      // Kurbelwinkel in Grad (0..720), Winkelgeschwindigkeit
static f einL, ausL;               // Nockenwellen: Winkel des größten Hubs, ein nach OT, aus vor OT
static int kr[8], sr[8], sek[4], sammler[2], vkat[2], mr1[2], hkat[2], mr2[2], vsd[2], mr3[2], esd[2], tipA[2], tipB[2], rohrL, schn1, schn2;
static f plM, plU, plP, plT, plV, kaM, kaU, kaP, kaT, kaV; // Sammler der Saugseite, Luftfilterkasten
static f drossel, drosselA;        // Stellung 0..1, wirksame Fläche
static f gasM;                     // Moment aus Gasdruck
static f kaltF;

// Einstellungen von außen
enum { P_GAS, P_BREMSE, P_AN, P_MODUS, P_GANG, P_ORT, P_RAUM, P_KURBEL, P_KLAPPE, P_WOLLE, P_KAT, P_KRUEMMER, P_KNALL, P_PEGEL, P_PRUEFN, P_ZEIT, P_MISCH, P_TEMPO, P_X, P_LAUT, P_WIRBEL, P_MX, P_MY, P_MZ, P_DREH, P_TYP, P_AUTO, P_GAIN, P_STRASSE, P_ANZ = 32 };
static f ein[P_ANZ];
EXPORT(ein) f *ein_(void) { return ein; }

static f hebung(f d, f halb) { f x = d/halb; x = 1 - x*x; return x > 0 ? x*x : 0; }
INL f um(f x) { return x - 720*boden(x/720 + .5f); } // -360..360

typedef struct { int i; f a, b, k, D, c; } Wirbel;  // Verwirbelung: Zelle, Filterzustände, Stärke, Durchmesser
static Wirbel W[40]; static int nW;
static void wirbel(int ro, f x, f k) { Rohr *q = &R[ro]; int i = q->s + (int)(x*(q->n - 1)); W[nW++] = (Wirbel){ i, 0, 0, k, 2*wurzel(A[i]/PI), 0 }; }
static f vA[8], vB[8]; // Rauschen der Ventilspalte
static f zisch[2], zischE[2], zischL[2][512], zz[2][4]; static int zischI; // Schallleistung der Ventilspalte je Bank für den Weg oberhalb der Gitterauflösung

static void netz(void) {
  f kl = ein[P_KRUEMMER]; if (kl < .3f) kl = 1;
  nR = nZ = nW = 0;
  static const f lu1[8] = { .43f, .37f, .34f, .40f, .41f, .35f, .36f, .42f }; // ungleich lange Rohre des Fächerkrümmers
  for (int k = 0; k < 8; k++) kr[k] = rohr(.085f + lu1[k]*kl, .036f, .0405f, 0, 860);
  for (int k = 0; k < 4; k++) sek[k] = rohr(.30f*kl, .047f, .050f, 0, 820);
  for (int b = 0; b < 2; b++) {
    sammler[b] = rohr(.12f, .060f, .062f, 0, 800); vkat[b] = rohr(.09f, .098f, .098f, 0, 900); mr1[b] = rohr(b ? .36f : .33f, .062f, .062f, 0, 700);
    hkat[b] = rohr(.13f, .108f, .108f, 0, 850); mr2[b] = rohr(b ? .62f : .58f, .062f, .062f, 0, 600); vsd[b] = rohr(.48f, .062f, .062f, 0, 540);
    mr3[b] = rohr(b ? 1.02f : 1.10f, .062f, .060f, 0, 480); esd[b] = rohr(.42f, .062f, .062f, 0, 440);
    tipA[b] = rohr(.26f, .052f, .056f, 0, 400); tipB[b] = rohr(.68f, .056f, .058f, 0, 420); // freier Weg am Dämpfer vorbei, an seinem Ende sitzt die Klappe
  }
  zA = nZ;
  for (int k = 0; k < 8; k++) sr[k] = rohr(.335f, .048f, .0425f, 2, 315);
  rohrL = rohr(.62f, .092f, .086f, 1, 300); schn1 = rohr(.52f, .066f, .072f, 1, 296); schn2 = rohr(.16f, .074f, .080f, 1, 296);
  zE = nZ;
  for (int b = 0; b < 2; b++) {
    for (int t = 0; t < 2; t++) { int ro = t ? hkat[b] : vkat[b]; f da = ein[P_KAT] > .5f;
      for (int k = 0; k < R[ro].n; k++) { int i = R[ro].s + k; rlin[i] = da ? 2600.f : 4.f; hk[i] = da ? 25.f : hk[i]; if (da) { A[i] *= .82f; vi[i] /= .82f; } }
      if (da) for (int k = 0; k <= R[ro].n; k++) Af[R[ro].s + k] *= .82f; }
    f wo = ein[P_WOLLE];
    if (wo > .02f) { daempfer(vsd[b], .034f, 520.f, .035f, wo); daempfer(esd[b], .062f, 480.f, .035f, mini(1, 2.5f*wo)); }
    wirbel(sammler[b], .3f, .10f); wirbel(mr1[b], .5f, .05f); wirbel(mr2[b], .15f, .06f); wirbel(vsd[b], .5f, .05f); wirbel(mr3[b], .3f, .06f); wirbel(mr3[b], .7f, .06f);
    wirbel(esd[b], .5f, .06f); wirbel(tipA[b], .5f, .07f); wirbel(tipB[b], .5f, .07f);
  }
  for (int k = 0; k < 4; k++) wirbel(sek[k], .15f, .08f);
  wirbel(rohrL, .8f, .05f); wirbel(schn1, .5f, .06f); wirbel(schn2, .5f, .06f);
}

// ---------- Mündungen: Abstrahlung nach dem Strahler am offenen Rohrende (Reihe aus Masse und Strahlungswiderstand) ----------
typedef struct { int ro, re; f iL, uv, vol; } Mund;
static Mund M[6];
static f quelle[4];                // dQ/dt links, rechts, Ansaugung; Zwischensumme je Teilschritt
INL f mund(Mund *q) {
  Ende E = ende(q->ro, q->re); const f zr = 1.5f*1.2f*343, z = E.r*E.c, a = wurzel(E.A/PI);
  f v = (E.P - P0 + zr*q->iL)/(z + zr); if (v < 0) { f k = 1.2f*1.4f*.5f*betrag(q->uv); v = (E.P - P0 + zr*q->iL)/(z + zr + k); }
  v = grenze(v, -300, .97f*E.c); f pr_ = zr*(v - q->iL), ps = E.P - z*v; q->iL += dt*pr_/(1.2f*.6133f*a);
  f rf = v > 0 ? E.r + (ps - E.p)/(E.c*E.c) : ps/(RG*T0);
  rand_(q->ro, q->re, &E, rf*v*E.A, ps, (R[q->ro].luft ? GF/(GF - 1) : GA/(GA - 1))*RG*T0);
  f d = (v - q->uv)*E.A/dt; q->uv = v; q->vol = v*E.A; return d;
}

// ---------- Zylinder ----------
#define CV0 690.f
#define CV1 .16f
INL f uvonT(f T) { return T*(CV0 + .5f*CV1*T); }
INL f Tvonu(f x) { return (-CV0 + wurzel(CV0*CV0 + 2*CV1*maxi(x, 1e4f)))/CV1; }
static f sinT, cosT, wNm;            // Kurbelwinkel, Umfang
static f winkelVerst, lambda, zuendAus; static int schub; static f fett[2], fettZ[2];
static f knallE[2], knallT[2]; static u32 zaehler;
static f stoss[8]; static f mechA, mechB;    // Körperschall: Gasdruck, Schläge
static f mZug, brennP, restgas, fuell; static int arbeitsspiele;
static f streuK[8];

static void beginnBrand(Zyl *z) {
  f frisch = z->m*(1 - z->x), rest = z->x; restgas += .05f*(rest - restgas); fuell += .02f*(frisch/(1.2f*VH) - fuell);
  z->brennt = 0; z->fr = frisch;
  int aus = schub || ein[P_AN] < .5f || zaehler < (u32)(fs*teil*.35f);
  if (zuendAus > 0 && (zufall()*.5f + .5f) < zuendAus) aus = 1;
  f kn = ein[P_KNALL]; int knall = kn > .02f && schub && om > 230 && om < 620;
  if (knall) aus = zufall()*.5f + .5f > .60f*kn;
  if (aus) return;
  f s = .95f + 1.6f*stufe(rest, .05f, .30f); // Streuung wächst mit dem Restgas
  f spaet = winkelVerst + (knall ? 34 : 0);
  z->zd = (50 + 52*rest*rest*2.2f + 9*stufe(om, 300, 850))*(1 + .062f*s*glocke())*(1 + .25f*stufe(spaet, 10, 40));
  z->zs = 8 + spaet - .518f*z->zd + 1.8f*s*glocke();
  z->qe = frisch*2.87e6f*.97f*(1 + .017f*s*glocke())*z->gut*mini(1, 1 - (rest - .38f)*2.5f);
  if (knall && zufall() < -.25f) { int b = z->bank; fettZ[b] += frisch*2.9e6f; return; }
  z->brennt = 1; z->wb = 0;
}

static f PI_v[8], Tau_[8];
INL void zylinder(int j, f dth) {
  Zyl *z = &Z[j]; f th = um(theta - z->phi);
  int viertel = ((int)(z->phi/90 + .5f)) & 3; f s, c; // Winkel um Vielfache von 90° versetzt
  if (viertel == 0) { s = sinT; c = cosT; } else if (viertel == 1) { s = -cosT; c = sinT; } else if (viertel == 2) { s = -sinT; c = -cosT; } else { s = cosT; c = -sinT; }
  const f a = HUB/2, l = PLEUEL; f q = wurzel(l*l - a*a*s*s);
  f V = VC + AK*(a + l - a*c - q), dV = AK*(a*s + a*a*s*c/q); // je rad
  f VA = z->V; z->V = V;
  // Ventile
  f dE = um(th - (360 - ausL)), dI = um(th - (360 + einL)), hE = hebung(dE, 132), hI = hebung(dI, 138), dmE = 0, dmI = 0, dU = 0, dmx = 0;
  Ende Ee = ende(kr[j], 0), Ei = ende(sr[j], 1);
  if (hE > 1e-4f) {
    f hu = .011f*hE, a1 = 2*PI*.028f*hu*.66f, a2 = 2*PI/4*.028f*.028f*.74f, ar = a1*a2/wurzel(a1*a1 + a2*a2);
    f mo = duese(&Ee, z->p, z->T, ar, GA); const f cp = GA/(GA - 1)*RG;
    f vsp = mini(betrag(mo)/(Ee.r*ar), 750.f), ra = zufall();
    vA[j] += (ra - vA[j])*.55f; mo *= 1 + .22f*vA[j]*vsp/750.f; zisch[z->bank] += betrag(mo)*vsp*vsp;                   // Wirbel im Ventilspalt
    f h = rand_(kr[j], 0, &Ee, -mo, Ee.P + Ee.Z*mo, cp*z->T);
    dmE = mo; if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; } else { f Tr = h/cp; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo; }
  } else { f ps = Ee.P; rand_(kr[j], 0, &Ee, 0, ps, 0); }
  if (hI > 1e-4f) {
    f hu = .011f*hI, a1 = 2*PI*.03385f*hu*.66f, a2 = 2*PI/4*.03385f*.03385f*.72f, ar = a1*a2/wurzel(a1*a1 + a2*a2);
    f mo = duese(&Ei, z->p, z->T, ar, GF); const f cp = GF/(GF - 1)*RG;                 // positiv: zurück ins Saugrohr
    f vsp = mini(betrag(mo)/(Ei.r*ar), 340.f); vB[j] += (zufall() - vB[j])*.5f; mo *= 1 + .06f*vB[j]*vsp/340.f*1.6f;
    f h = rand_(sr[j], 1, &Ei, -mo, Ei.P + Ei.Z*mo, cp*z->T);
    dmI = -mo; if (mo > 0) { dU -= mo*(uvonT(z->T) + RG*z->T); dmx -= mo*z->x; z->bm += dt*mo*z->x; }
    else { f Tr = h/cp, xr = z->bm > 0 ? 1 : 0; dU -= mo*(uvonT(Tr) + RG*Tr); dmx -= mo*xr; z->bm = maxi(0, z->bm + dt*mo); }
    z->lI = hI;
  } else {
    f ps = Ei.P; rand_(sr[j], 1, &Ei, 0, ps, 0);
    if (z->lI > 0) { z->lI = 0; beginnBrand(z); stoss[j] += .5f + om*.0011f; }           // Einlass schließt: Ventil setzt auf
  }
  if (z->lE > 0 && hE <= 1e-4f) stoss[j] += .5f + om*.0011f;
  z->lE = hE > 1e-4f ? hE : 0;
  // Verbrennung
  f dQ = 0;
  if (z->brennt && th > z->zs && th < 200) {
    f y = (th - z->zs)/z->zd; if (y < 1.25f) { f x = 1 - ex(-5*y*y*y); dQ = (x - z->wb)*z->qe; z->x += (x - z->wb)*(1 - z->x)*.999f; z->wb = x; } else { z->brennt = 0; z->x = 1; }
  }
  // Energie
  f m0 = z->m, mn = maxi(m0 + dt*(dmI - dmE), 1e-7f); z->x = grenze((z->x*m0 + dt*dmx)/mn, 0, 1); z->m = mn;
  z->U += dt*dU + dQ - z->p*(V - VA) - dt*z->wz*(z->T - 470);
  if (z->U < mn*1.2e5f) z->U = mn*1.2e5f;
  f T = Tvonu(z->U/mn), pn = mn*RG*T/V; z->U -= .5f*(pn - z->p)*(V - VA)*.999f; T = Tvonu(z->U/mn); pn = mn*RG*T/V; // Verdichtungsarbeit mit mittlerem Druck
  f dp_ = pn - z->p; mechA += dp_*(1 + .25f*(j & 3)); z->T = T; z->p = pn;
  if (((zaehler + j) & 7) == 0) { f cm = 2*HUB*om/(2*PI), w = 2.28f*cm + (dQ > 0 ? 8e-6f*(pn - 1e5f) : 0) + .6f;
    z->wz = 3.26f*1.64f*hoch(pn*1e-3f, .8f)*hoch(T, -.55f)*hoch(w, .8f)*(2*AK + 4*V/BOHR); }
  // Kolbenkippen: Seitenkraft wechselt das Vorzeichen
  f sk = (pn - P0)*s; if (sk*z->seit < 0 && betrag(th) < 90) stoss[j] += .25f*wurzel(betrag(dp_)*teil*2e-4f); z->seit = sk;
  gasM += (pn - P0)*dV;
}

// ---------- Steuergerät, Fahrer, Antriebsstrang (1000-mal je Sekunde) ----------
static f nIst, nSoll, nVor, nD, leerI, zeit, seitStart, gang, tempo, kupp, wellW, wellM, schaltT, zielGang, hatGas, last, klappe, ausRollen, anlasser, kaltT, begrenzt, sperrT, lastM;
static const f IG[7] = { 0, 3.667f, 2.211f, 1.520f, 1.133f, .919f, .778f };
#define IA 4.111f
#define RAD .325f
#define MASSE 1800.f
static f blendeA(f x) { f a = 6.f + 78.f*x; f k = PI/180; f b = 1 - cosinus(a*k)/cosinus(6*k); return PI/4*.09f*.09f*.80f*maxi(b, 0); }
static void setzeGang(f g) { zielGang = grenze(g, 1, 6); schaltT = zielGang > gang ? .16f : .24f; }
static void geraet(void) {
  const f d = .001f; zeit += d; nIst = om*30/PI; nD += ((nIst - nVor)/d - nD)*.02f; nVor = nIst; f an = ein[P_AN], gas = grenze(ein[P_GAS], 0, 1); int fahrt = ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f;
  // Starten
  if (an > .5f && nIst < 420 && seitStart < 4) { anlasser += (1 - anlasser)*.03f; seitStart += d; } else { anlasser *= .97f; if (anlasser < .01f) anlasser = 0; }
  if (an < .5f) seitStart = 0; if (nIst > 500) seitStart = 5; else if (nIst < 150 && an > .5f && seitStart >= 4 && (seitStart += d) > 5.8f) seitStart = 0;
  kaltT = an > .5f && nIst > 500 ? maxi(kaltT - d/14, 0) : mini(kaltT + d/40, 1);
  // Fahrpedal, Gangwechsel
  f pedal = gas;
  if (fahrt) {
    if (schaltT > 0) {
      schaltT -= d; f ziel = tempo/RAD*IG[(int)zielGang]*IA*30/PI;
      if (zielGang > gang) pedal = mini(gas, .02f); else pedal = nIst < ziel + 60 ? maxi(gas, .5f) : 0;
      kupp = 0; if (schaltT <= 0 || (zielGang < gang && nIst > ziel - 40 && schaltT < .16f)) { gang = zielGang; schaltT = 0; sperrT = .35f; }
    } else {
      sperrT -= d; f nr = tempo/RAD*IG[(int)gang]*IA*30/PI, soll = nr > 1150 ? 1 : grenze((nIst - 900 + 500*gas)/1500, 0, 1)*stufe(gas + tempo*.3f, .01f, .2f);
      if (gang == 1 && ein[P_BREMSE] > .1f && nr < 900) soll = 0; if (gang > 1) soll = 1;
      kupp += grenze(soll - kupp, -8*d, (nr > 1150 ? 9 : 3)*d);
      if (ein[P_GANG] < .5f && sperrT < 0) { // selbst schalten
        f hoch_ = 2300 + 5750*gas*gas*(1.6f - .6f*gas), runter = 1250 + 3600*gas*gas;
        if (nr > hoch_ && gang < 6 && kupp > .9f) setzeGang(gang + 1);
        else if (gang > 1 && nr < runter && nr*IG[(int)gang - 1]/IG[(int)gang] < 7700) setzeGang(gang - 1);
      }
    }
    if (ein[P_GANG] > .5f && schaltT <= 0 && (int)ein[P_GANG] != (int)gang) { f zg = ein[P_GANG]; if (tempo/RAD*IG[(int)zg]*IA*30/PI < 8400) setzeGang(zg); }
  } else { kupp = 0; if (tempo > 0) tempo = maxi(0, tempo - 6*d); gang = 1; schaltT = 0; }
  hatGas += (pedal - hatGas)*.035f;                     // Stellmotor der Drosselklappe
  // Leerlauf
  nSoll = 760 + 420*kaltT*kaltT; f fehl = nSoll - nIst - grenze(nD, -4000, 4000)*.10f;
  int leer = pedal < .015f && nIst < nSoll + 1100 && !(fahrt && kupp > .5f && tempo > 3);
  if (leer && nIst > 400) { f roh_ = nSoll - nIst; if (roh_ < -150) leerI -= 14e-6f*d; else if (betrag(nD) < 700) leerI += grenze(roh_, -80, 80)*d*5e-8f; leerI = grenze(leerI, 9e-6f, 32e-6f); }
  // Abfangen: der Motor soll weich auf Leerlauf sinken, nicht hindurchfallen
  static f fang; f fz = pedal < .015f && nIst < 2900 && nIst > 500 && !(fahrt && kupp > .5f && tempo > 3) ? grenze((-(nIst - nSoll)*2.6f - 120 - nD)*2.2e-8f, 0, 42e-6f) : 0; fang += (fz - fang)*(fz > fang ? .08f : .012f);
  f aL = leerI + (leer ? grenze(fehl*7e-8f, -9e-6f, 40e-6f) : nIst < 3200 && pedal < .015f ? 14e-6f : 3e-6f) + fang + (nIst < 450 ? 45e-6f : 0) + 9e-6f*kaltT;
  drosselA = (aL + blendeA(hatGas))*(an > .5f ? 1 : .02f); drossel = hatGas;
  // Schubabschaltung
  if (pedal > .02f || nIst < 1900 || an < .5f) schub = 0; else if (nIst > 2300 && hatGas < .03f) schub = 1;
  if (schaltT > 0 && zielGang > gang) zuendAus = 1; else {
    if (nIst > 8250) begrenzt = 1; else if (nIst < 8120) begrenzt = 0; zuendAus = begrenzt > 0 ? (nIst > 8300 ? 1 : .75f) : 0; }
  f spaet = leer ? grenze(13 - fehl*.07f, 0, 28) + 6*kaltT : 0; if (nIst > 1200 && hatGas > .6f) spaet = 2.5f*(1 - stufe(nIst, 1500, 5000));
  winkelVerst += (spaet - winkelVerst)*.3f;
  // Nockenwellen
  f lz = stufe(hatGas, .02f, .25f), n1 = stufe(nIst, 1200, 3200), n2 = stufe(nIst, 4500, 7800);
  f zE_ = mische(126, mische(mische(114, 102, n1), 117, n2), lz), zA_ = mische(122, mische(114, 119, n2), lz);
  einL += (zE_ - einL)*.02f; ausL += (zA_ - ausL)*.02f;
  // Abgasklappen: 0 Kennfeld, 1 auf, 2 zu
  f kz = ein[P_KLAPPE] > 1.5f ? 0 : ein[P_KLAPPE] > .5f ? 1 : (nIst > 3200 || hatGas > .45f) ? 1 : 0; klappe += grenze(kz - klappe, -4*d, 4*d);
  for (int b = 0; b < 2; b++) { int i = R[tipB[b]].s + R[tipB[b]].n - 7; f zu = (1 - klappe)*(1 - klappe); rq[i+1] = rq[i+4] + zu*zu*9e3f; rlin[i+1] = zu*zu*zu*9e4f; }
}
static f reibm(void) { f cm = 2*HUB*om/(2*PI); return (.42f + .045f*cm + .0014f*cm*cm + .35f*kaltT)*1e5f*8*VH/(4*PI); }

static void kurbel(void) {
  f M_ = gasM - reibm()*stufe(om, 0, 6);
  if (anlasser > 0) M_ += anlasser*maxi(0, 330*(1 - om/33));
  int modus = (int)ein[P_MODUS];
  if (modus == 1) {
    f i = IG[(int)gang]*IA, wr = tempo/RAD*i; wellW += dt*(om - wr); f mk = 520*kupp*kupp;
    f w = 420*wellW + 5.5f*(om - wr); if (w > mk) { w = mk; wellW = (mk - 5.5f*(om - wr))/420; } if (w < -mk) { w = -mk; wellW = (-mk - 5.5f*(om - wr))/420; }
    wellM = w; M_ -= w; f br = ein[P_BREMSE]*9.5f*MASSE*(tempo > .05f ? 1 : tempo*20);
    tempo += dt*((w*i/RAD*.93f) - br - (tempo > .1f ? 230 : 0) - .40f*tempo*tempo)/(MASSE*(1 + .04f*IG[(int)gang])); if (tempo < 0) tempo = 0;
  }
  lastM += (gasM - reibm() - lastM)*dt*3;
  if (modus == 2) { om += dt*((gasM - reibm() - lastM)/J + (ein[P_PRUEFN]*PI/30 - om)*14); } // Prüfstand hält die Drehzahl, einzelne Zündungen bleiben spürbar
  else { om += dt*M_/J; if (om < 0) om = 0; }
  theta += om*dt*180/PI; if (theta >= 720) theta -= 720;
}

// ---------- ein Teilschritt ----------
#define KSV (1.33f)
static f sumPrim;
static void schritt(void) {
  zaehler++;
  gas(1, zA, GA); gas(zA + 1, zE, GF);
  for (int k = 0; k < nR; k++) { int a = R[k].s, b = a + R[k].n - 1; // Randzellen fortsetzen
    r[a-1] = maxi(2*r[a] - r[a+1], .5f*r[a]); u[a-1] = 2*u[a] - u[a+1]; p[a-1] = maxi(2*p[a] - p[a+1], .5f*p[a]); f x = maxi(2*r[b] - r[b-1], .5f*r[b]), y = 2*u[b] - u[b-1], w = maxi(2*p[b] - p[b-1], .5f*p[b]);
    r[b+1] = x; u[b+1] = y; p[b+1] = w; }
  steigung(1, zA, GA); steigung(zA + 1, zE, GF);
  fluss(1, zA, GA); fluss(zA + 1, zE, GF);
  sinT = sinus(theta*PI/180); cosT = cosinus(theta*PI/180); f dth = om*dt*180/PI; gasM = 0;
  for (int j = 0; j < 8; j++) zylinder(j, dth);
  // Krümmer 4 in 2 in 1: zusammen gehen die Zylinder, deren Stöße am weitesten auseinander liegen
  static const int paar[4][2] = { {0,2}, {1,3}, {4,5}, {6,7} };
  for (int k = 0; k < 4; k++) { int ro[3] = { kr[paar[k][0]], kr[paar[k][1]], sek[k] }, re[3] = { 1, 1, 0 }; knoten(3, ro, re); }
  for (int b = 0; b < 2; b++) {
    { int ro[3] = { sek[2*b], sek[2*b+1], sammler[b] }, re[3] = { 1, 1, 0 }; knoten(3, ro, re); }
    int kette[7] = { sammler[b], vkat[b], mr1[b], hkat[b], mr2[b], vsd[b], mr3[b] };
    for (int k = 0; k < 5; k++) { int ro[2] = { kette[k], kette[k+1] }, re[2] = { 1, 0 }; knoten(2, ro, re); }
    { int ro[3] = { mr3[b], esd[b], tipB[b] }, re[3] = { 1, 0, 0 }; knoten(3, ro, re); }
    { int ro[2] = { esd[b], tipA[b] }, re[2] = { 1, 0 }; knoten(2, ro, re); }
  }
  if (ein[P_X] > .5f) { int ro[4] = { vsd[0], vsd[1], mr3[0], mr3[1] }, re[4] = { 1, 1, 0, 0 }; knoten(4, ro, re); }
  else for (int b = 0; b < 2; b++) { int ro[2] = { vsd[b], mr3[b] }, re[2] = { 1, 0 }; knoten(2, ro, re); }
  // Saugseite: Behälter Sammler und Luftfilterkasten
  const f cpF = GF/(GF - 1)*RG; f dm = 0, dh = 0;
  for (int j = 0; j < 8; j++) { Ende E = ende(sr[j], 0); f mo = duese(&E, plP, plT, E.A*.96f, GF); if (mo < 0) mo = maxi((plP - E.P)/E.Z, -1.f);
    f h = rand_(sr[j], 0, &E, -mo, E.P + E.Z*mo, cpF*plT); dm -= mo; dh -= mo*(mo > 0 ? cpF*plT : h); }
  { Ende E = ende(rohrL, 1); f a = mini(drosselA, E.A*.95f), mo; // Drosselklappe, m aus dem Rohr heraus in den Sammler
    if (E.P > plP) { f K = 2*E.r*a*a; mo = .5f*(-K*E.Z + wurzel(K*K*E.Z*E.Z + 4*K*(E.P - plP))); f mm = a*E.p/wurzel(RG*T0)*.676f; if (mo > mm) mo = mm; }
    else mo = -duese(&E, plP, plT, a, GF);
    f h = rand_(rohrL, 1, &E, mo, E.P - E.Z*mo, cpF*plT); dm += mo; dh += mo*(mo > 0 ? h : cpF*plT); }
  plM += dt*dm; plU += dt*dh; plT = plU/(plM*RG/(GF - 1)); plT += dt*2*(310 - plT); plU = plM*RG/(GF - 1)*plT; plP = plM*RG*plT/plV;
  dm = dh = 0;
  { Ende E = ende(rohrL, 0); f mo = kaP > E.P ? duese(&E, kaP, kaT, E.A*.9f, GF) : (kaP - E.P)/E.Z; f h = rand_(rohrL, 0, &E, -mo, E.P + E.Z*mo, cpF*kaT); dm -= mo; dh -= mo*(mo > 0 ? cpF*kaT : h); }
  f auf = stufe(nIst, 4800, 5400); // Leistungsklappe öffnet ab 5000
  for (int t = 0; t < 2; t++) { int ro = t ? schn2 : schn1; Ende E = ende(ro, 1); f mo = 0; // heraus in den Kasten
    f a = E.A*(t ? .02f + .9f*auf : .92f); if (E.P > kaP) { f K = 2*E.r*a*a; mo = .5f*(-K*E.Z + wurzel(K*K*E.Z*E.Z + 4*K*(E.P - kaP))); } else mo = -duese(&E, kaP, kaT, a, GF);
    f h = rand_(ro, 1, &E, mo, E.P - E.Z*mo, cpF*kaT); dm += mo; dh += mo*(mo > 0 ? h : cpF*kaT); }
  kaM += dt*dm; kaU += dt*dh; kaT = kaU/(kaM*RG/(GF - 1)); kaT += dt*3*(300 - kaT); kaU = kaM*RG/(GF - 1)*kaT; kaP = kaM*RG*kaT/kaV;
  quelle[0] += mund(&M[0]) + mund(&M[1]); quelle[1] += mund(&M[2]) + mund(&M[3]); quelle[2] += mund(&M[4]) + mund(&M[5]);
  neu(1, zA, GA); neu(zA + 1, zE, GF);
  for (int k = 0; k < nR; k++) for (int t = 0; t < 2; t++) { int i = t ? R[k].s + R[k].n : R[k].s - 1; r[i] = 1; m[i] = 0; e[i] = 2.8e5f; lw[i] = lpc[i] = 0; }
  // Verwirbelung: schwankende Kräfte in der Strömung, Spektrum nach Strouhal, Stärke nach Staudruck
  for (int k = 0; k < nW; k++) { Wirbel *w = &W[k]; w->c += (u[w->i] - w->c)*mini(1, dt*2200); f v = mini(betrag(w->c), 180); f g = 1 - ex(-2*PI*.45f*v/w->D*dt); w->a += (zufall() - w->a)*g; w->b += (w->a - w->b)*g;
    f sp = w->k*ein[P_WIRBEL]*.5f*r[w->i]*v*v*w->b*1.7f/wurzel(g*.5f + 1e-4f); int i = w->i; f h = 2*hb[i]*sp; m[i] += h; }
  // Nachbrennen im Sammler (Schubknallen)
  for (int b = 0; b < 2; b++) if (fettZ[b] > 0 || fett[b] > 0) {
    if (fettZ[b] > 0) { knallT[b] -= dt; if (knallT[b] <= 0) { fett[b] += fettZ[b]*(.25f + .35f*(zufall()*.5f + .5f)); fettZ[b] = 0; knallT[b] = .012f + .03f*(zufall()*.5f + .5f); knallE[b] = .0006f + .0012f*(zufall()*.5f + .5f); } }
    f q = fett[b]*dt/knallE[b]; fett[b] -= fett[b]*dt*60; if (fett[b] < .5f) fett[b] = 0; int n = R[sammler[b]].n; // Gemisch verbrennt nur, wo das Gas noch unter Flammentemperatur liegt
    for (int k = 0; k < n; k++) { int i = R[sammler[b]].s + k; f V = dt/vi[i], T = p[i]/(r[i]*RG), h = maxi(0, mini(q/n, .25f*V*r[i]*RG*3.03f*(2000 - T))); e[i] += h/V; fett[b] -= h; } }
  kurbel();
}

// ---------- Körperschall: Eigenschwingungen von Block, Deckeln und Ölwanne, angeregt von Gasdruck und Schlägen ----------
#define NM 24
static f mo1[NM], mo2[NM], mB1[NM], mB2[NM], mG[NM], mS[NM], mW[8][NM], mechAl, wZ[8], hdZ; static f mechAus[2];
static void koerperStart(void) {
  static const f hz[NM] = { 265, 410, 590, 745, 930, 1120, 1290, 1480, 1710, 1930, 2210, 2480, 2790, 3120, 3510, 3890, 4320, 4790, 5360, 6020, 6790, 7650, 8700, 9900 };
  zufallsstand = 977231u;
  for (int k = 0; k < NM; k++) { f w = 2*PI*hz[k]*(1 + .03f*zufall())/fs, d = .028f + .012f*zufall(), a = ex(-d*w); mB1[k] = 2*a*cosinus(w); mB2[k] = -a*a; f n = w;
    f u_ = mini(1, hz[k]/1150); mG[k] = n*u_*u_*u_*mini(1, 3000/hz[k]); mS[k] = n*stufe(hz[k], 300, 2600); for (int j = 0; j < 8; j++) mW[j][k] = zufall(); }
}
static void koerper(void) {
  f g = mechA*1.1e-6f; mechA = 0; f l = 0, rr_ = 0, ein_[NM]; for (int k = 0; k < NM; k++) ein_[k] = g*mG[k]*mW[0][k];
  for (int j = 0; j < 8; j++) {
    f a = um(theta - Z[j].phi), v = wZ[j]; wZ[j] = a; // Einspritzdüse öffnet und schließt im Ansaugtakt
    f auf = -285, zu = -285 + mini(70, 12 + 60*fuell*om/800); f t = 0; if (ein[P_AN] > .5f && !schub && om > 20) { if (v < auf && a >= auf) t = 1; if (v < zu && a >= zu) t = -.7f; }
    f s = stoss[j]*.065f; stoss[j] = 0; if (s > 0 || t != 0) for (int k = 0; k < NM; k++) ein_[k] += s*mS[k]*mW[j][k] + t*.055f*mS[k]*mS[k]*2*mW[(j + 3) & 7][k];
  }
  f hp = theta/240; hp -= boden(hp); if (hp < hdZ) for (int k = 0; k < NM; k++) ein_[k] += .045f*mS[k]*mW[5][k]; hdZ = hp; // Hochdruckpumpe
  for (int k = 0; k < NM; k++) { f y = ein_[k] + mB1[k]*mo1[k] + mB2[k]*mo2[k]; mo2[k] = mo1[k]; mo1[k] = y; if (k & 1) l += y; else rr_ += y; }
  f kett = sinus(theta*PI/180*21)*om*om*0.9e-8f, sta = 0; // Steuerkette
  if (anlasser > .01f) { f w = theta*PI/180; sta = anlasser*(.030f*sinus(w*13) + .050f*sinus(w*39 + .4f) + .028f*sinus(w*78) + .02f*zufall())*(1 + 2.5f*grenze(1 - om/28, 0, 1)); }
  mechAus[0] = l*.75f + rr_*.35f + kett + sta; mechAus[1] = l*.35f + rr_*.75f + kett + sta;
}

#include "hoeren.c"
#define P_HISS 4.8e-3f
static f faltK[31]; static f faltP[3][32]; static int faltI;
static void probe(void) { // ein Abtastwert Schall an den Quellen, Schalldruck in 1 m Abstand
  for (int s = 0; s < teil; s++) { quelle[0] = quelle[1] = quelle[2] = 0; schritt(); for (int q = 0; q < 3; q++) faltP[q][faltI] = quelle[q]; faltI = (faltI + 1) & 31; }
  koerper(); const f k0 = 1.2f/(4*PI);
  for (int q = 0; q < 3; q++) { f y = 0; if (teil == 1) y = faltP[q][(faltI - 1) & 31]; else for (int i = 0; i < 31; i++) y += faltK[i]*faltP[q][(faltI - 1 - i) & 31]; roh[q] = y*k0; linie[q][lp_] = roh[q]; }
  // Ventilzischen über 3 kHz: läuft als Rauschen durch die Anlage, Dämpfer und Klappe schwächen es
  f zk = P_HISS*(.45f + .55f*klappe)*ex(-3.2f*ein[P_WOLLE])*(ein[P_KAT] > .5f ? 1 : 1.5f)/wurzel(teil);
  for (int b = 0; b < 2; b++) { zischE[b] += (zisch[b] - zischE[b])*.05f; zisch[b] = 0; zischL[b][zischI & 511] = zischE[b]; f w = zufall()*wurzel(zischL[b][(zischI - 330) & 511])*zk, *q = zz[b]; q[0] += (w - q[0])*.30f; w -= q[0]; q[1] += (w - q[1])*.42f; q[2] += (q[1] - q[2])*.62f; roh[b] += q[2]; linie[b][lp_] = roh[b]; }
  zischI++;
  roh[3] = 1.1f*(mechAus[0] + mechAus[1]); linie[3][lp_] = roh[3]; kabine(); lp_ = (lp_ + 1) & (LV - 1);
}

// ---------- Schnittstelle ----------
static f aus[256*2]; static f info[64]; static f zp, zl[4], zr2[4];
EXPORT(aus) f *aus_(void) { return aus; }
EXPORT(info) f *info_(void) { return info; }
EXPORT(druck) f *druck_(void) { return p; }
EXPORT(tempo) f *geschw_(void) { return u; }
static int karte[MAXR*2 + 1];
EXPORT(karte) int *karte_(void) { karte[0] = nR; for (int k = 0; k < nR; k++) { karte[1 + 2*k] = R[k].s; karte[2 + 2*k] = R[k].n; } return karte; }

static void wellen(void) { const f *w = ein[P_KURBEL] > .5f ? FLACH : KREUZ; for (int j = 0; j < 8; j++) Z[j].phi = w[j]; }
static void zylStart(void) { for (int j = 0; j < 8; j++) { Zyl *z = &Z[j]; f th = um(theta - z->phi)*PI/180, a = HUB/2, s = sinus(th), c = cosinus(th);
    z->V = VC + AK*(a + PLEUEL - a*c - wurzel(PLEUEL*PLEUEL - a*a*s*s)); z->p = P0; z->T = 330; z->m = P0*z->V/(RG*330); z->U = z->m*uvonT(330); z->x = 0; z->brennt = 0; z->bank = j >> 3 ? 1 : j/4; z->bm = 0; z->wz = 1; } }
EXPORT(umbau) void umbau_(void) { // Rohrnetz neu bauen, Motor läuft weiter
  netz(); wellen(); zylStart(); for (int k = 0; k < 6; k++) { M[k].iL = M[k].uv = 0; }
  M[0].ro = tipA[0]; M[1].ro = tipB[0]; M[2].ro = tipA[1]; M[3].ro = tipB[1]; M[0].re = M[1].re = M[2].re = M[3].re = 1; M[4].ro = schn1; M[5].ro = schn2; M[4].re = M[5].re = 0;
  plV = .0072f; plP = P0; plT = 300; plM = P0*plV/(RG*300); plU = plM*RG/(GF - 1)*300; kaV = .010f; kaP = P0; kaT = 295; kaM = P0*kaV/(RG*295); kaU = kaM*RG/(GF - 1)*295;
}
EXPORT(start) void start_(f rate, int unterteilung, f koernung) {
  fs = rate; teil = unterteilung; fein = koernung; dt = 1/(fs*teil); theta = 40; om = 0; gang = 1; zielGang = 1; tempo = 0; kaltT = 1; einL = 118; ausL = 118; klappe = 1; leerI = 14e-6f; seitStart = 0; zeit = 0; zaehler = 0;
  static const f g[8] = { 1.006f, .991f, 1.012f, .997f, .988f, 1.009f, 1.001f, .995f }; for (int j = 0; j < 8; j++) Z[j].gut = g[j]; // Streuung der Einspritzdüsen
  ein[P_KRUEMMER] = ein[P_KRUEMMER] < .3f ? 1 : ein[P_KRUEMMER]; umbau_(); koerperStart(); kabineStart();
  f s = 0; for (int i = 0; i < 31; i++) { f x = (i - 15)*.5f*.93f, h = x == 0 ? 1 : sinus(PI*x)/(PI*x), w = .42f + .5f*cosinus(PI*(i - 15)/16) + .08f*cosinus(2*PI*(i - 15)/16); faltK[i] = h*w; s += faltK[i]; } for (int i = 0; i < 31; i++) faltK[i] /= s;
}
EXPORT(setze) void setze_(int was, f x) { if (was == 0) theta = x; if (was == 1) om = x*PI/30; if (was == 2) tempo = x; if (was == 3) kaltT = x; if (was == 4) gang = zielGang = x; if (was == 5) { seitStart = 5; zaehler = (u32)(fs*teil); } if (was == 6) autoX = x; if (was == 7) hoerNeu = 1; }
static int msZ;
EXPORT(rechne) int rechne_(int n) { // höchstens 128 Abtastwerte
  f z = ein[P_ZEIT] < 1e-4f ? 1 : ein[P_ZEIT]; int neu_ = 0; f zq = zp; for (int i = 0; i < n; i++) { zq += z; while (zq >= 1) { zq -= 1; neu_++; } }
  for (int i = 0; i < neu_; i++) { if (++msZ >= (int)(fs*.001f)) { msZ = 0; geraet(); } probe(); if (ein[P_ORT] > 5.5f) { ohrL[0][i] = roh[2]; ohrL[1][i] = roh[3]; } else if (ein[P_ORT] > 4.5f) { ohrL[0][i] = roh[0]; ohrL[1][i] = roh[1]; } }
  if (neu_) { if (ein[P_ORT] > 4.5f) { for (int i = 0; i < neu_; i++) { mikAus[0][i] = ohrL[0][i]; mikAus[1][i] = ohrL[1][i]; } } else { wege(neu_); hoere(neu_); mikrofon(neu_); } }
  int k = 0; f sum = 0;
  for (int i = 0; i < n; i++) {
    zp += z; while (zp >= 1) { zp -= 1; zl[0] = zl[1]; zl[1] = zl[2]; zl[2] = zl[3]; zl[3] = mikAus[0][k]; zr2[0] = zr2[1]; zr2[1] = zr2[2]; zr2[2] = zr2[3]; zr2[3] = mikAus[1][k]; k++; }
    f a, b; if (z >= .999f) { a = zl[3]; b = zr2[3]; } else { f x = zp, *q = zl; a = b = 0; for (int o = 0; o < 2; o++) { f c1 = .5f*(q[2] - q[0]), c2 = q[0] - 2.5f*q[1] + 2*q[2] - .5f*q[3], c3 = .5f*(q[3] - q[0]) + 1.5f*(q[1] - q[2]), y = ((c3*x + c2)*x + c1)*x + q[1]; if (o) b = y; else a = y; q = zr2; } }
    aus[2*i] = a; aus[2*i+1] = b; sum += a + b;
  }
  f s = sum + plP + p[R[sammler[0]].s] + p[R[sammler[1]].s] + om; if (!(s < 1e8f && s > -1e8f)) { // Notanker, sollte nie greifen; wird gezählt und angezeigt
    f alt = om < 2000 ? om : 80; umbau_(); om = alt; for (int q = 0; q < 6; q++) for (int i = 0; i < LV; i++) linie[q][i] = 0; for (int q = 0; q < 8; q++) { hz_[q] = 0; for (int i = 0; i < 8192; i++) hall[q][i] = 0; }
    for (int q = 0; q < 4; q++) zl[q] = zr2[q] = 0; for (int q = 0; q < NM; q++) mo1[q] = mo2[q] = 0; for (int q = 0; q < 26; q++) for (int o = 0; o < 2; o++) { weg[q].z[o] = 0; for (int i = 0; i < 64; i++) weg[q].alt[o][i] = 0; }
    for (int o = 0; o < 2; o++) { kx[o] = kg[o] = res1[o] = res2[o] = 0; for (int i = 0; i < 4; i++) hpA[o][i] = 0; for (int i = 0; i < 8; i++) aw[o][i] = 0; for (int i = 0; i < 3; i++) wiA[o][i] = 0; } for (int i = 0; i < 8; i++) kaLP[i] = 0; kabineStart();
    pegel = 1; spl = 0; mechA = 0; info[31] += 1; info[19] = om*30/PI; for (int i = 0; i < 2*n; i++) aus[i] = 0; }
  info[0] = om*30/PI; info[1] = theta; info[2] = gang; info[3] = tempo; info[4] = lastM; info[5] = plP; info[6] = hatGas; info[7] = klappe; info[8] = schub; info[9] = p[R[sammler[0]].s + 2]; info[10] = p[R[sammler[1]].s + 2];
  info[11] = pegel; info[12] = kupp; info[13] = restgas; info[14] = fuell; info[15] = kaltT; info[16] = autoX; info[32] = 10*ln(maxi(spl, 1e-12f)/4e-10f)/2.302585f; info[33] = 20*ln(maxi(spitze, 1e-6f)/2.8284e-5f)/2.302585f; info[34] = uebKap; info[35] = uebDig; info[36] = innen; info[37] = strahl[0] + strahl[1]; for (int j = 0; j < 8; j++) info[20 + j] = Z[j].p; info[28] = nZ; info[29] = anlasser; info[30] = schaltT; info[17] = leerI*1e6f; info[18] = winkelVerst;
  return nZ;
}
