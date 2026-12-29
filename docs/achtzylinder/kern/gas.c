// Eindimensionale Gasdynamik in allen Rohren, gemeinsam für alle Motoren: Rohrnetz, Wellen, Stoßfronten, Verzweigungen, Düsen
#include "mathe.h"
#define P0 101325.f
#define T0 293.f
#define RG 288.f
#define GA 1.33f          // Abgas
#define GF 1.40f          // Frischluft
#define N 9000
#define MAXR 72
#define EXPORT(n) __attribute__((export_name(#n), used))

// ---------- Rohrnetz: alle Rohre hintereinander in einem Feld, zwischen zwei Rohren liegen je zwei Randzellen ----------
static f ry[N], Y[N], fy[N], gl[N], tmz[N], tv[N];              // unverbranntes Gemisch: Dichte, Anteil, Fluss; Flamme da (0..1); höchste Energie je Dichte; schnellste Welle, die eine Zelle auflösen kann
static char hatY[MAXR];                               // Rohre, in denen gerade Gemisch steht
static int gem;                                      // Schritte, die noch Gemisch in der Anlage sein kann
static f r[N], m[N], e[N], u[N], p[N], dr[N], du[N], dp[N];
static f rl[N], ul[N], pl[N], rr[N], ur[N], pr[N];
static f fm[N], fi[N], fe[N];                         // Flüsse mal Fläche an der linken Seite der Zelle
static f dA_[N], za_[N];                              // Flächenänderung je Zelle; Zähigkeit der Luft an der Rohrwand (Kirchhoff, unterer Wert)
static f um1[N], zh_[N], zhA;                          // träger Teil der Strömung je Zelle; Reibung schneller Schwingungen an der Rohrwand
static f k3[N];                                       // Anteil der Korrektur dritter Ordnung: innen ein Drittel, an Rohrenden null
static f A[N], Af[N], vi[N], hb[N];                   // Fläche, Seitenfläche, dt/Volumen, dt/(2 dx)
static f rq[N], rlin[N], hk[N], Tw[N];                // Reibung quadratisch und linear, Wärmeübergang, Wandtemperatur
static f lu[N], lw[N], lpc[N], lk[N], lr[N], lm[N], ldm[N], lnn[N];   // Dämpferwand: Anteil, Geschwindigkeit, Druck in der Packung
#ifndef ZF_
#define ZF_ .08f // je m/s Strömung
#define ZH_F 3500
#endif
#ifndef K3
#define K3 .3333333f
#endif
typedef struct { int s, n; f L, dx, d0, d1, Tw; int luft, kat; } Rohr;
static Rohr R[MAXR]; static int nR, nZ, zA, zE;       // Abgaszellen 1..zA, Luftzellen zA+1..zE
static f fs, dt, fein; static int teil;

typedef struct { f P, Z, r, u, p, c, A, h; } Ende;    // u, m zeigen aus dem Rohr heraus: p* = P - Z m

static int rohr(f L, f d0, f d1, int luft, f Twand) { // luft: 1 Frischluft, 2 Saugkanal am Ventil (heiße Rückströmung möglich)
  Rohr *q = &R[nR]; f tempoMax = luft == 2 ? 1050 : luft ? 480 : wurzel(GA*RG*Twand)*1.22f + (Twand > 850 ? 520 : Twand > 780 ? 330 : 210); // Zellgröße folgt der schnellsten Welle
  if (!luft) tempoMax = maxi(tempoMax, 860); // auch im kühlen Endrohr kann Gemisch brennen
  f z = tempoMax*dt*1.12f*fein; int n = (int)(L/z + .5f); if (n < 3) n = 3;
  q->s = nZ + 2; q->n = n; q->L = L; q->dx = L/n; q->d0 = d0; q->d1 = d1; q->luft = luft; q->Tw = Twand; q->kat = 0;
  for (int k = -1; k <= n; k++) {
    int i = q->s + k; f x = grenze((k + .5f)/n, 0, 1), d = mische(d0, d1, x), T = luft ? T0 : Twand;
    A[i] = PI/4*d*d; r[i] = P0/(RG*T); m[i] = 0; e[i] = P0/((luft ? GF : GA) - 1); p[i] = P0; u[i] = 0;
    rq[i] = 4*.0065f/d*.5f; rlin[i] = 0; hk[i] = 4/d*.0045f; Tw[i] = Twand; lk[i] = 0; lw[i] = 0; lpc[i] = 0; lr[i] = 0; lm[i] = 1; lu[i] = 0;
    vi[i] = dt/(A[i]*q->dx); hb[i] = dt/(2*q->dx); k3[i] = k > 0 && k < n - 1 ? K3 : 0;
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
// Teilen ist teuer: je Zelle wird nur einmal geteilt und der Rest daraus gewonnen
INL void steigung(int a, int b, const f g, const int stoss_) {
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f R0 = r[i], U0 = u[i], Q0 = p[i], x1 = R0 - r[i-1], y1 = r[i+1] - R0, x2 = U0 - u[i-1], y2 = u[i+1] - U0, x3 = Q0 - p[i-1], y3 = p[i+1] - Q0; // van Albada, kleine Wellen bleiben unangetastet
    f a1 = x1*x1 + 4e-4f, b1 = y1*y1 + 4e-4f, a2 = x2*x2 + 25.f, b2 = y2*y2 + 25.f, a3 = x3*x3 + 4e6f, b3 = y3*y3 + 4e6f, d1 = a1 + b1, d2 = a2 + b2, d3 = a3 + b3, d12 = d1*d2, dq = R0*Q0, v = 1/(d12*d3*dq), v3 = v*dq, iq = v*d12*d3;
    f kk = 2.5f - 2.5f*__builtin_fabsf(x3 + y3)*iq*R0; kk = !stoss_ ? 1 : kk > 1 ? 1 : kk < 0 ? 0 : kk;
    // Dritte Ordnung: hohe Töne laufen damit fast verlustfrei und fast gleich schnell durch das Gitter wie tiefe
    f k_ = k3[i]*kk, sr = (a1*y1 + b1*x1)*v3*d2*d3*kk + k_*(.5f*(x1 + y1) - .25f*(r[i+2] - r[i-2])), su = (a2*y2 + b2*x2)*v3*d1*d3*kk + k_*(.5f*(x2 + y2) - .25f*(u[i+2] - u[i-2])), sp = (a3*y3 + b3*x3)*v3*d12*kk + k_*(.5f*(x3 + y3) - .25f*(p[i+2] - p[i-2])), h = hb[i];
    f sf = su + U0*dA_[i], rn = R0 - h*(U0*sr + R0*sf), un = U0 - h*(U0*su + sp*iq*Q0), pn = Q0 - h*(U0*sp + g*Q0*sf);
    const f rk = .15f*R0, pk = .15f*Q0; f c1 = rn - .5f*sr, c2 = rn + .5f*sr, e1 = pn - .5f*sp, e2 = pn + .5f*sp; // auch an Explosionsfronten bleiben Dichte und Druck positiv
    ul[i] = un - .5f*su; ur[i] = un + .5f*su;
    if (stoss_) { rl[i] = c1 > rk ? c1 : rk; rr[i] = c2 > rk ? c2 : rk; pl[i] = e1 > pk ? e1 : pk; pr[i] = e2 > pk ? e2 : pk; } else { rl[i] = c1; rr[i] = c2; pl[i] = e1; pr[i] = e2; }
  }
}
INL void fluss(int a, int b, const f g, const int stoss_) {
  const f gg = g/(g - 1), ig = 1/g, i1 = 1/(g - 1);
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f ra = rr[i-1], ua = ur[i-1], pa = pr[i-1], rb = rl[i], ub = ul[i], pb = pl[i], F = Af[i];
    f rm = .5f*(ra + rb), pm = .5f*(pa + pb), v = 1/(rm*pm), ir = v*pm, ip = v*rm, c = __builtin_sqrtf(g*pm*ir), z = rm*c, ic2 = rm*ip*ig, iz = c*ip*ig;
    f ps = pm - .5f*(ub - ua)*z, us = .5f*(ua + ub) + .5f*(pa - pb)*iz, gr = .97f*c;
    us = us > gr ? gr : us < -gr ? -gr : us;
    f rs = us > 0 ? ra + (ps - pa)*ic2 : rb + (ps - pb)*ic2, q = rs*us*F;
    if (!stoss_) { fm[i] = q; fi[i] = q*us + ps*F; fe[i] = us*F*(gg*ps + .5f*rs*us*us); continue; }
    // Stoßfronten und Explosionen: wo Druck oder Geschwindigkeit von Zelle zu Zelle springen, übernimmt ein gedämpftes, immer stabiles Verfahren (Rusanov)
    f st = (__builtin_fabsf(pa - pb) + .5f*z*__builtin_fabsf(ua - ub))*ip, w = 2.5f*(st - .35f); w = w > 1 ? 1 : w < 0 ? 0 : w;
    f xa = __builtin_fabsf(ua), xb = __builtin_fabsf(ub), ts = c + (xa > xb ? xa : xb); ts = ts < tv[i] ? ts : tv[i];
    f ma = ra*ua, mb = rb*ub, ea = pa*i1 + .5f*ma*ua, eb = pb*i1 + .5f*mb*ub, a5 = .5f*F, I = q*us + ps*F, H = us*F*(gg*ps + .5f*rs*us*us);
    fm[i] = q + w*(a5*(ma + mb - ts*(rb - ra)) - q); fi[i] = I + w*(a5*(ma*ua + pa + mb*ub + pb - ts*(mb - ma)) - I); fe[i] = H + w*(a5*(ua*(ea + pa) + ub*(eb + pb) - ts*(eb - ea)) - H);
  }
}
INL void neu(int a, int b, const f g, const int stoss_) {
  const f cp = g/(g - 1)*RG, irg = 1/RG, gk = g*(g - 1);
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int i = a; i <= b; i++) {
    f v = vi[i], au = __builtin_fabsf(u[i]), R0 = r[i];
    f r1 = R0 - v*(fm[i+1] - fm[i]);
    f m1 = m[i] - v*(fi[i+1] - fi[i] - .5f*(pl[i] + pr[i])*(Af[i+1] - Af[i]));
    f e1 = e[i] - v*(fe[i+1] - fe[i]);
    // Dämpferwand: ein Teil des Gases drückt durch die Löcher in die Wolle und zurück
    f w = (lw[i] + (p[i] - P0 - lpc[i])*ldm[i])*lnn[i];
    lw[i] = w; lpc[i] += dt*lu[i]*w; f ab = dt*lk[i]*w;
    r1 -= ab*R0; m1 -= ab*m[i]; e1 -= ab*(e[i] + p[i]); r1 = r1 > .03f ? r1 : .03f;
    // Reibung und Wärme an der Wand
    um1[i] += (u[i] - um1[i])*zhA; m1 -= zh_[i]*(1 + ZF_*__builtin_fabsf(um1[i]))*(u[i] - um1[i])*r1; // die Grenzschicht wird mit der Frequenz dünner, die Reibung wächst mit ihrer Wurzel (Kirchhoff), hier durch einen festen und einen schnellen Teil angenähert. Wo das Gas schnell strömt, schlucken Wirbel, Bögen und Kanten hohe Töne zusätzlich
    f d = 1 + dt*(rq[i]*au + rlin[i] + za_[i]), iv = 1/(d*R0*r1), ir = iv*d*R0; m1 *= iv*R0*r1;
    e1 -= dt*hk[i]*cp*(au + 3)*(p[i]*irg - Tw[i]*R0);
    f v1 = m1*ir, ei = e1 - .5f*m1*v1; ei = ei > 6e3f ? ei : 6e3f; f em = r1*tmz[i]; ei = ei < em ? ei : em; // Sicherung: Vakuum und Gas, das für die Zellen zu heiß wäre
    if (!stoss_) { r[i] = r1; m[i] = r1*v1; e[i] = ei + .5f*r1*v1*v1; continue; }
    f vm = tv[i] - __builtin_sqrtf(gk*ei*ir); vm = vm > 800 ? 800 : vm < 120 ? 120 : vm; v1 = v1 > vm ? vm : v1 < -vm ? -vm : v1;
    r[i] = r1; m[i] = r1*v1; e[i] = ei + .5f*r1*v1*v1;
  }
}

// Aufeinanderfolgende Rohre gleicher Art zu Strecken zusammenfassen: ruhige rechnen schnell, solche mit Stoßfronten sicher
static struct { int a, b, hart, luft; } St[MAXR]; static int nSt; static u32 stTakt;
static void strecken(void) {
  nSt = 0; for (int k = 0; k < nR; k++) { int a = R[k].s, n = a + R[k].n; f x = 0;
    #pragma clang loop vectorize(enable) interleave(enable)
    for (int i = a + 1; i < n; i++) { f d = __builtin_fabsf(p[i] - p[i-1]) + 250*__builtin_fabsf(m[i] - m[i-1]) - .13f*p[i]; x += d > 0 ? d : 0; }
    if (gem && hatY[k]) for (int i = a; i < n; i++) x += gl[i]*Y[i];
    int hart = x > 0; if (nSt && St[nSt-1].hart == hart && St[nSt-1].luft == !!R[k].luft) St[nSt-1].b = n; else { St[nSt].a = nSt && St[nSt-1].luft == !!R[k].luft ? St[nSt-1].b + 1 : a - 1; if (St[nSt].a < 1) St[nSt].a = 1; St[nSt].b = n; St[nSt].hart = hart; St[nSt].luft = !!R[k].luft; nSt++; } }
}
#define ALLE(FN) for (int k = 0; k < nSt; k++) { int a = St[k].a, b = St[k].b; if (St[k].luft) { if (St[k].hart) FN(a, b, GF, 1); else FN(a, b, GF, 0); } else if (St[k].hart) FN(a, b, GA, 1); else FN(a, b, GA, 0); }

INL Ende ende(int ro, int rechts) {
  Rohr *q = &R[ro]; int i = rechts ? q->s + q->n - 1 : q->s; f g = q->luft ? GF : GA; Ende E;
  E.r = rechts ? rr[i] : rl[i]; E.u = rechts ? ur[i] : -ul[i]; E.p = rechts ? pr[i] : pl[i];
  E.c = wurzel(g*E.p/E.r); E.A = Af[rechts ? q->s + q->n : q->s];
  E.Z = E.c/E.A; E.P = E.p + E.r*E.c*E.u; E.h = g/(g - 1)*E.p/E.r + .5f*E.u*E.u; return E;
}
// Strom mo (heraus positiv) mit Druck ps am Rohrende eintragen, hz: Gesamtenthalpie des hereinströmenden Gases
INL f rand_(int ro, int rechts, const Ende *E, f mo, f ps, f hz) {
  Rohr *q = &R[ro]; int i = rechts ? q->s + q->n : q->s; f g = q->luft ? GF : GA, gg = g/(g - 1), rf, h;
  ps = maxi(ps, .08f*E->p); f gr = E->r*E->c*E->A*1.5f; mo = grenze(mo, -gr, gr);
  if (mo >= 0) { rf = maxi(E->r + (ps - E->p)/(E->c*E->c), .2f*E->r); f v = mo/(rf*E->A); h = gg*ps/rf + .5f*v*v; }
  else { h = hz; rf = gg*ps/h; f v = mo/(rf*E->A); rf = gg*ps/maxi(h - .5f*v*v, .5f*h); }
  f s = rechts ? 1.f : -1.f; fm[i] = s*mo; fi[i] = ps*E->A + mo*mo/(rf*E->A); fe[i] = s*mo*h; return h;
}
static void knoten(int n, const int *ro, const int *re) { // Verzweigung: gleicher Druck, Summe der Ströme null
  Ende E[20]; f a = 0, b = 0; for (int k = 0; k < n; k++) { E[k] = ende(ro[k], re[k]); a += E[k].P/E[k].Z; b += 1/E[k].Z; }
  f pj = maxi(a/b, 4e3f), mh = 0, ms = 1e-12f, mo[20];
  for (int k = 0; k < n; k++) { mo[k] = (E[k].P - pj)/E[k].Z; if (mo[k] > 0) { mh += mo[k]*E[k].h; ms += mo[k]; } }
  f h = mh/ms; if (h < 1e4f) h = E[0].h;
  for (int k = 0; k < n; k++) rand_(ro[k], re[k], &E[k], mo[k], pj, h);
  if (gem) { f ys = 0, g_ = 0; for (int k = 0; k < n; k++) { int i = re[k] ? R[ro[k]].s + R[ro[k]].n - 1 : R[ro[k]].s; if (mo[k] > 0) ys += mo[k]*Y[i]; g_ = maxi(g_, gl[i]); }
    for (int k = 0; k < n; k++) { int i = re[k] ? R[ro[k]].s + R[ro[k]].n : R[ro[k]].s - 1; Y[i] = ys/ms; gl[i] = g_; } }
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
