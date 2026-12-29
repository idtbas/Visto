// ---------- Mikrofon, Ausbreitung, Raum. Alles in Pascal; Wagen steht im Ursprung, x nach vorn, y nach links, z nach oben ----------
#include "ohr_klang.h"
#define LV 65536
#define BL 128
static f linie[NQ + 2][LV]; static int lp_;                     // Reihenfolge wie bei NQ in motor.c, danach Innenraum hinten und vorn
static f linS[2][NQ+2][LV], stP[2][NQ+2][3][256];          // dieselben Quellen nach einer Spiegelung an rauhem Boden oder rauher Wand, für jedes Ohr anders verstreut
typedef struct { int q, st; f d0[2], d1[2], g0[2], g1[2], k, z[2]; f h[2][64], alt[2][64]; int an; } Weg;
static Weg weg[6*NQ + 4]; static int nWeg;
static f mikX = -5.2f, mikY = .4f, mikZ = 1.2f, mikD, autoX = -60, innen; static int hoerNeu = 1;
static f hall[8][8192], hz_[8], hd_[3][1024], hv_[3], hs_[4]; static int hp_;
static const int hl[4][8] = { { 3203, 3847, 4421, 5009, 5639, 6257, 6911, 7517 }, { 1123, 1361, 1597, 1811, 2087, 2357, 2621, 2897 }, { 2311, 2753, 3167, 3559, 4001, 4513, 5021, 5623 }, { 797, 1009, 1213, 1429, 1663, 1907, 2203, 2539 } };
static const f hallT[4] = { 1.5f, .9f, 4.5f, 1.8f }, hallD[4] = { .30f, .35f, .55f, .55f }, hallG[4] = { .0065f, .030f, .070f, .20f }; // Nachhallzeit, Höhenverlust je Umlauf, Stärke
typedef struct { f a, b, c, x, y; } Reso;
static Reso kabR[6]; static f kaLP[8];
static f strahl[2], strahlU[2], wiA[2][3], fahrtW;         // Abgasstrahl am Mikrofon
static f roh[NQ];
// Eine Glasplatte würde den Schall als scharfes zweites Bild zurückwerfen und feste Töne auslöschen (klingt nach Blechdose). Asphalt und Mauern streuen:
// tiefe Töne kommen geschlossen zurück, darüber verteilt sich dieselbe Energie über einige Millisekunden
#define SPAET 48 // so viele Abtastwerte braucht die Trennung in tief und hoch; der Weg der Spiegelung wird um dasselbe Stück gekürzt
static f stX[NQ+2][64], stY[NQ+2][64]; static double st1[NQ+2], st2[NQ+2];
static void streuen(int q, f x) {
  static const int L[2][3] = { { 43, 101, 179 }, { 53, 89, 197 } }; static const f g[3] = { .60f, -.55f, .50f }; const int a = lp_ & 63, b_ = (lp_ - SPAET) & 63; f x0 = stX[q][b_];
  st1[q] += x - x0; stX[q][a] = x; f m1 = (f)(st1[q]/SPAET); st2[q] += m1 - stY[q][b_]; stY[q][a] = m1; f tief = (f)(st2[q]/SPAET), h = .85f*(stX[q][(lp_ - SPAET + 1) & 63] - tief); // zweimal gleitend gemittelt: trennt um 300 Hz, ohne die Phase zu verbiegen
  if (!a) { double u = 0, v = 0; for (int i = 0; i < SPAET; i++) { u += stX[q][(lp_ - i) & 63]; v += stY[q][(lp_ - i) & 63]; } st1[q] = u; st2[q] = v; }
  for (int o = 0; o < 2; o++) { f y = h; for (int k = 0; k < 3; k++) { f *b = stP[o][q][k], v = b[(lp_ - L[o][k]) & 255], w = y - g[k]*v; b[lp_ & 255] = w; y = v + g[k]*w; } linS[o][q][lp_] = tief + y; }
}
static int leise[NQ];             // Abtastwerte, seit eine Quelle zuletzt etwas von sich gab; stumme Quellen werden nicht gerechnet
static f boe[NQ][2][3];            // Wind und Wärme in der Luft: Pegel, Höhen und Laufzeit schwanken auf langen Wegen
#define ZWEI_OHREN(t) ((t) == 0 || (t) == 3)

static void kabineStart(void) { static const f h[6] = { 71, 118, 142, 186, 236, 305 }; for (int k = 0; k < 6; k++) { f w = 2*PI*h[k]/fs, d = ex(-w*.08f); kabR[k] = (Reso){ 2*d*cosinus(w), -d*d, w*w, 0, 0 }; } }

static f imWagen(f x0, f y0, f z0, f x1, f y1, f z1) { // Länge des Schallwegs, die durch den Wagenkörper führt
  const f *lo = plan + K_KA0, *hi = lo + 3; /* Wagenkörper, hinten rechts unten bis vorn links oben */ f a[3] = { x0, y0, z0 }, b[3] = { x1 - x0, y1 - y0, z1 - z0 }, t0 = 0, t1 = 1;
  for (int k = 0; k < 3; k++) { f d = betrag(b[k]) < 1e-5f ? 1e-5f : b[k], p_ = (lo[k] - a[k])/d, q = (hi[k] - a[k])/d; if (p_ > q) { f h = p_; p_ = q; q = h; } t0 = maxi(t0, p_); t1 = mini(t1, q); }
  return t1 > t0 ? (t1 - t0)*wurzel(b[0]*b[0] + b[1]*b[1] + b[2]*b[2]) : 0;
}
static f winkel(f y, f x) { // atan2 in Grad
  f ax = betrag(x), ay = betrag(y), q = mini(ax, ay)/maxi(maxi(ax, ay), 1e-9f), s = q*q, r_ = q*(1 + s*(-.3327f + s*(.1967f - s*(.1184f - s*.0397f))));
  r_ *= 180/PI; if (ay > ax) r_ = 90 - r_; if (x < 0) r_ = 180 - r_; return y < 0 ? -r_ : r_;
}
static void ohrFilter(f *h, f az, f el, f misch) { // Zwischenwert aus vier Messrichtungen
  az = az - 360*boden(az/360); f a = az/10, e_ = grenze((el + 40)/20, 0, 3.999f); int i = (int)a, j = (int)e_; f x = a - i, y = e_ - j; i %= 36; int i2 = (i + 1) % 36;
  f w0 = (1 - x)*(1 - y)/8192*misch, w1 = x*(1 - y)/8192*misch, w2 = (1 - x)*y/8192*misch, w3 = x*y/8192*misch; const short *p0 = OHR[j][i], *p1 = OHR[j][i2], *p2 = OHR[j+1][i], *p3 = OHR[j+1][i2];
  for (int k = 0; k < 64; k++) h[k] = h[k]*(1 - misch) + w0*p0[k] + w1*p1[k] + w2*p2[k] + w3*p3[k];
}
// Ein Rohrende strahlt tiefe Töne ringsum ab, hohe nur nach vorn: Filterwert je nach Winkel zur Rohrachse (offenes Rohr nach Levine und Schwinger, angenähert)
static f keule(int b, f co) { f x = .5f + .5f*co, a = wurzel(aS[b]/(PI*maxi(nMs[b], 1))); if (a < .004f) return 1; return 1 - ex(-343/(a*fs)*.7f*ex(x + 2.35f*x*x*x)); }
static void wege(int laenge) {
  int raum = (int)ein[P_RAUM], typ = (int)ein[P_TYP], ohren = ZWEI_OHREN(typ), strasse = ein[P_STRASSE] > .5f, bahn_ = ein[P_BAHN] > .5f && ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f; f dtB = laenge/fs;
  // Das Mikrofon wird bewegt, nicht versetzt: gleitende Fahrt, höchstens 12 m/s
  f zx = ein[P_MX], zy = ein[P_MY], zz = maxi(ein[P_MZ], .05f), s_ = hoerNeu ? 1 : 1 - ex(-dtB/.09f), m_ = 12*dtB;
  if (hoerNeu) { mikX = zx; mikY = zy; mikZ = zz; mikD = ein[P_DREH]; } else { mikX += grenze((zx - mikX)*s_, -m_, m_); mikY += grenze((zy - mikY)*s_, -m_, m_); mikZ += grenze((zz - mikZ)*s_, -m_, m_); f dd = um(ein[P_DREH] - mikD); mikD += dd*s_; }
  f ferne = strasse && !bahn_ ? 1 - stufe(betrag(autoX), 72, 88) : 1;
  f mx = mikX, my = mikY, mz = mikZ; int neu_ = hoerNeu; hoerNeu = 0;
  f kopf = mikD; static int warBahn; if (bahn_ != warBahn) { warBahn = bahn_; neu_ = 1; }
  if (bahn_ && strasse) { f c = cosinus(bW*PI/180), s = sinus(bW*PI/180), ax = mx - bX, ay = my - bY; mx = ax*c + ay*s; my = -ax*s + ay*c; kopf = um(mikD - bW); } // Strecke: das Mikrofon steht fest, gerechnet wird aus Sicht des Wagens
  else if (strasse) { autoX += tempo*dtB; if (autoX > 90 && tempo > 1) { autoX = -90; neu_ = 1; } mx -= autoX; } else autoX = -60; // Mikrofon steht an der Straße, der Wagen fährt vorbei
  innen = strasse || K(KABINE) < .5f ? 0 : stufe(mx, -1.25f, -1.05f)*(1 - stufe(mx, .85f, 1.05f))*(1 - stufe(betrag(my), .62f, .78f))*stufe(mz, .35f, .5f)*(1 - stufe(mz, 1.2f, 1.35f));
  const f *qx = qX, *qy = qY, *qz = qZ;
  f wand = raum == 2 ? 4.6f : 9.5f, rw = raum == 0 ? 0 : raum == 1 ? .72f : .93f; int spiegel = raum == 0 ? 2 : raum == 1 ? 4 : 6; const f decke = 2.7f; /* Tiefgarage: Betondecke dicht über dem Wagen */ nWeg = NQ*spiegel;
  f si = sinus(kopf*PI/180), co = cosinus(kopf*PI/180); const f oa = ohren ? .0875f : typ == 1 ? .085f : .07f;
  const f ba = dtB/.24f, bb = wurzel(2*ba);
  for (int q = 0; q < NQ; q++) { for (int o = 0; o < 2; o++) for (int i = 0; i < 3; i++) boe[q][o][i] += bb*glocke() - ba*boe[q][o][i]; if (leise[q] > LV) { for (int s = 0; s < spiegel; s++) weg[q*spiegel + s].an = 0; continue; } for (int s = 0; s < spiegel; s++) {
    Weg *w = &weg[q*spiegel + s]; f x = qx[q], y = qy[q], z = qz[q], g = 1, k = 1, ry_ = 1, rz_ = 1, rx_ = 1;
    if (s == 1) { z = -z; rz_ = -1; g = .74f; k = .70f; } else if (raum == 3 && s) { if (s == 2) { z = 2*decke - z; rz_ = -1; g = .93f; k = .75f; } else if (s == 3) { z = z + 2*decke; g = .74f*.93f; k = .5f; } else if (s == 4) { y = 14 - y; ry_ = -1; g = .9f; k = .7f; } else { x = -16 - x; rx_ = -1; g = .9f; k = .7f; } } else if (s == 2) { y = 2*wand - y; ry_ = -1; g = rw; k = .7f; } else if (s == 3) { y = -2*wand - y; ry_ = -1; g = rw; k = .7f; } else if (s == 4) { y = 4*wand + y; g = rw*rw; k = .5f; } else if (s == 5) { y = -4*wand + y; g = rw*rw; k = .5f; }
    f dx = x - mx, dy = y - my, dz = z - mz, d = wurzel(dx*dx + dy*dy + dz*dz); if (d < .05f) d = .05f;
    if (q > 4) { f sch = stufe(imWagen(qx[q], qy[q], qz[q], mx, my, mz), .3f, 2.5f); k *= 1 - .6f*sch; g *= 1 - .35f*sch; } // Reifen und Unterboden: schlüpft unter dem Wagen hervor
    else if (q < 3) { f sch = stufe(imWagen(qx[q] + (q < 2 ? .03f*qR[q][0] : .02f), qy[q] + (q < 2 ? .03f*qR[q][1] : 0), qz[q], mx, my, mz), .05f, 1.6f); k *= 1 - .86f*sch; g *= 1 - .5f*sch; }
    else if (K(OFFEN) < .5f) { f nah = 1 - stufe(d, .9f, 2.2f); k *= mische(.32f, 1, nah); g *= mische(.42f, 1, nah); } // Motorblock: unter der Haube hell, draußen dumpf
    k *= (1 - .97f*innen)/(1 + d*.006f); g *= 1 - innen; f lz0 = 0;
    if (raum < 2 && d > 2.5f) { const f *b = boe[q][s & 1], st = mini(.26f, .055f*wurzel(d*.1f)); g *= ex(st*b[0]); k *= ex(mini(0, 1.3f*st*(b[1] - .8f))); lz0 = 1.6f*st*b[2]; }
    if (q < 2) { f kd = keule(q, -(dx*qR[q][0]*rx_ + dy*qR[q][1]*ry_ + dz*qR[q][2]*rz_)/d); k = 1/(1/maxi(k, .012f) + 1/kd - 1); } // zwei Filter hintereinander: die Zeitkonstanten zählen zusammen
    // Richtung im Kopfsystem
    f vx = dx*co + dy*si, vy = -dx*si + dy*co, az = winkel(vy, vx), el = grenze(dz/d*57.3f*(1 + .17f*dz*dz/(d*d)), -40, 40);
    w->q = q; w->st = s > 0; w->k = grenze(k, .012f, 1);
    for (int o = 0; o < 2; o++) {
      f sg = o ? -1 : 1, de, ge = 1; // Weg zu jedem Ohr
      if (ohren) { f sw = grenze(vy*sg/d, -1, 1); f ex_ = vx, ey = vy - sg*oa; de = wurzel(ex_*ex_ + ey*ey + dz*dz); if (sw < 0) { f as = -sw; de += oa*(as*as*as*.16f + as*.29f); } ohrFilter(w->h[o], o ? -az : az, el, neu_ || !w->an ? 1 : .25f); }
      else { f ex_ = vx, ey = vy - sg*oa; de = wurzel(ex_*ex_ + ey*ey + dz*dz); if (typ == 1) { f c = cosinus((az - sg*55)*PI/180); ge = .5f + .5f*c; ge = mische(1, ge, .85f); } }
      if (de < .05f) de = .05f; f lz = grenze(de/343*fs + lz0 - (s ? SPAET - 1 : 0), 4, LV - BL - 8), gn = g*ge*ferne/de;
      if (neu_ || !w->an) { w->d0[o] = lz; w->g0[o] = gn; } else { w->d0[o] = w->d1[o]; w->g0[o] = w->g1[o]; } w->d1[o] = lz; w->g1[o] = gn;
    }
    w->an = 1;
  } }
  for (int s = 0; s < 2; s++) { Weg *w = &weg[6*NQ + s]; w->q = NQ + s; w->st = 0; w->k = 1; f az = um((s ? -14 : 162) - mikD); // im Innenraum: Auspuff von hinten, Motor von vorn
    for (int o = 0; o < 2; o++) { f sg = o ? -1 : 1, lz = 60 - sg*sinus(az*PI/180)*12*(ohren ? 1 : .6f), gn = innen; if (ohren) ohrFilter(w->h[o], o ? -az : az, 0, .25f); if (neu_ || !w->an) { w->d0[o] = lz; w->g0[o] = gn; } else { w->d0[o] = w->d1[o]; w->g0[o] = w->g1[o]; } w->d1[o] = lz; w->g1[o] = gn; } w->an = 1; }
  // Abgasstrahl: wie schnell ist das Gas noch, wo das Mikrofon hängt?
  for (int b = 0; b < 2; b++) { f ax = mx - qx[b], ay = my - qy[b], az = mz - qz[b], x = ax*qR[b][0] + ay*qR[b][1] + az*qR[b][2], br = .045f + .11f*maxi(x, 0), q2 = (ax*ax + ay*ay + az*az - x*x)/(br*br); strahlU[b] += (uS[b]*.6f - strahlU[b])*.08f;
    strahl[b] = x > 0 && q2 < 12 ? strahlU[b]*mini(1, .36f/maxi(x, .01f))*ex(-q2) : 0; }
  fahrtW = strasse ? 0 : tempo*(1 - innen)*so[T_WIND];
}
// Schallquellen des Innenraums je Abtastwert: Karosserie dämmt, Hohlraum dröhnt je nach Sitzplatz
static void kabine(void) {
  f x = roh[0] + roh[1], i = roh[2]; const f c1 = 1 - ex(-2*PI*210/fs), c2 = 1 - ex(-2*PI*950/fs), c3 = 1 - ex(-2*PI*1700/fs);
  kaLP[0] += (x - kaLP[0])*c1; kaLP[1] += (kaLP[0] - kaLP[1])*c1; kaLP[2] += (i - kaLP[2])*c2; kaLP[3] += (kaLP[2] - kaLP[3])*c2; kaLP[4] += ((roh[3] + roh[4])*K(KABMOTOR) - kaLP[4])*c3; kaLP[5] += (x - kaLP[5])*c2;
  f an = kaLP[1]*.026f + kaLP[3]*.14f + kaLP[4]*.03f, xi = grenze((mikX + 1.3f)/2.5f, 0, 1), r0 = 0; static const f ord[6] = { 1, 2, 0, 3, 1, 4 };
  for (int k = 0; k < 6; k++) { Reso *q = &kabR[k]; f y = an*q->c + q->a*q->x + q->b*q->y; q->y = q->x; q->x = y; r0 += y*(k == 2 ? grenze(mikY/.7f, -1, 1) : cosinus(PI*ord[k]*xi)); }
  f v = tempo/30, w = zufall(); wiA[0][2] += (w - wiA[0][2])*.02f; wiA[1][2] += (wiA[0][2] - wiA[1][2])*.05f; f rollen = v*v*wiA[1][2]*2.0f*so[T_REIFEN];
  linie[NQ][lp_] = kaLP[1]*.021f + kaLP[5]*.0125f + r0 + rollen + nIH; linie[NQ+1][lp_] = kaLP[3]*.42f + kaLP[4]*.21f + r0*.8f + mechAus[0]*.008f + rollen*.7f + nIV; if (innen > .001f) { streuen(NQ, linie[NQ][lp_]); streuen(NQ+1, linie[NQ+1][lp_]); }
}
static f ohrL[2][BL + 8], tmp[64 + BL];
INL f punkt(const f *a, const f *b) { f s = 0;
  #pragma clang loop vectorize(enable) interleave(enable)
  for (int k = 0; k < 64; k++) s += a[k]*b[k]; return s; }
static void hoere(int n) { // n neue Abtastwerte liegen vor lp_
  int typ = (int)ein[P_TYP], ohren = ZWEI_OHREN(typ), raum = (int)ein[P_RAUM], start = lp_ - n; f in_ = 1.f/n;
  for (int o = 0; o < 2; o++) for (int i = 0; i < n; i++) ohrL[o][i] = 0;
  for (int wi = 0; wi < 6*NQ + 2; wi++) { if (wi >= nWeg && wi < 6*NQ) continue; Weg *w = &weg[wi]; if (wi >= 6*NQ ? innen < .001f : innen > .999f || !w->an) continue;
    for (int o = 0; o < 2; o++) { const f *b = w->st ? linS[o][w->q] : linie[w->q];
      f d = w->d0[o], dd = (w->d1[o] - d)*in_, g = w->g0[o], dg = (w->g1[o] - g)*in_, z = w->z[o], k = w->k; f *t = tmp + 63;
      for (int i = 0; i < n; i++) { d += dd; g += dg; f po = start + i - d; int j = (int)boden(po); f x = po - j, a0 = b[(j - 1) & (LV-1)], a1 = b[j & (LV-1)], a2 = b[(j + 1) & (LV-1)], a3 = b[(j + 2) & (LV-1)];
        f c1 = .5f*(a2 - a0), c2 = a0 - 2.5f*a1 + 2*a2 - .5f*a3, c3 = .5f*(a3 - a0) + 1.5f*(a1 - a2); z += ((((c3*x + c2)*x + c1)*x + a1) - z)*k; t[i] = z*g; }
      w->z[o] = z;
      if (ohren) { for (int i = 0; i < 63; i++) tmp[i] = w->alt[o][i]; f rueck[64]; for (int i = 0; i < 64; i++) rueck[i] = w->h[o][63 - i]; for (int i = 0; i < n; i++) ohrL[o][i] += punkt(tmp + i, rueck); for (int i = 0; i < 63; i++) w->alt[o][i] = tmp[n + i]; }
      else for (int i = 0; i < n; i++) ohrL[o][i] += t[i];
    } }
  if (innen > .001f) for (int o = 0; o < 2; o++) for (int i = 0; i < n; i++) { int j = (start + i - 58 - 23*o) & (LV-1); ohrL[o][i] += .46f*innen*(linS[o][NQ][j] + (o ? -1 : 1)*linS[o][NQ+1][j]); } // Scheiben, Dach und Sitze werfen den Schall dicht gestreut zurück
  if (innen < .99f) { // Nachhall des Raums. Im freien Feld: Hauswände und Waldrand in 35 bis 90 m, die man nur hört, wenn es knallt oder der Motor verstummt
    const int *L = hl[raum]; const f da = hallD[raum], gl = hallG[raum]*(1 - innen), cs = 1 - ex(-2*PI*480/fs); f ruck[8]; for (int k = 0; k < 8; k++) ruck[k] = hoch(10, -3*L[k]/(fs*hallT[raum]));
    static const int fern[4] = { 9820, 13370, 18210, 25330 }; static const f fg[4] = { .75f, -.55f, .60f, .42f }; static const int dl[3] = { 137, 389, 811 };
    for (int i = 0; i < n; i++) { int s = start + i; f y[8], su = 0, in = 0, sx = 0, sy = 0;
      if (raum) in = (linie[0][s & (LV-1)] + linie[1][s & (LV-1)])*.5f + linie[2][s & (LV-1)]*.3f + (linie[3][s & (LV-1)] + linie[4][s & (LV-1)])*.2f + (linie[5][s & (LV-1)] + linie[6][s & (LV-1)])*.4f;
      else { for (int k = 0; k < 4; k++) in += fg[k]*(linie[k & 1][(s - fern[k]) & (LV-1)] + .5f*linie[~k & 1][(s - fern[k] - 61) & (LV-1)]); hs_[2] += (in - hs_[2])*.33f; in = hs_[2]; }
      for (int k = 0; k < 3; k++) { f v = hd_[k][(hp_ - dl[k]) & 1023], w = in + .62f*v; hd_[k][hp_ & 1023] = w; in = v - .62f*w; } // rauhe Wände streuen: aus einem Echo werden viele
      for (int k = 0; k < 8; k++) { hz_[k] += (hall[k][(hp_ - L[k]) & 8191] - hz_[k])*(1 - da*.5f); y[k] = hz_[k]; su += y[k]; }
      for (int k = 0; k < 8; k++) { hall[k][hp_ & 8191] = (y[k] - su*.25f)*ruck[k] + in; if (k & 1) sx += k & 2 ? -y[k] : y[k]; else sy += k & 2 ? -y[k] : y[k]; }
      // Tiefe Töne aus dem Raum kommen an beiden Ohren gleich an, erst über 500 Hz werden sie verschieden
      hp_++; f M_ = .5f*(sx + sy), S_ = .5f*(sx - sy); hs_[0] += (M_ - hs_[0])*cs; hs_[1] += (S_ - hs_[1])*cs; M_ += .41f*hs_[0]; S_ -= hs_[1]; ohrL[0][i] += (M_ + S_)*gl; ohrL[1][i] += (M_ - S_)*gl; } }
  // Umgebung: draußen ist es nie still (rund 38 dB(A), für jedes Ohr eigen)
  static f um_[2][4]; f ug = (1 - innen)*2.2e-3f + 3e-4f; for (int o = 0; o < 2; o++) for (int i = 0; i < n; i++) { f w = zufall(); um_[o][0] += (w - um_[o][0])*.004f; um_[o][1] += (w - um_[o][1])*.03f; um_[o][2] += (w - um_[o][2])*.2f; ohrL[o][i] += ug*(um_[o][0]*9 + um_[o][1]*2.2f + um_[o][2]*.5f); }
  // Wind: Abgasstrahl und Fahrtwind drücken unregelmäßig auf die Kapsel
  static const f schutz[4] = { .30f, .16f, .75f, 0 }; f us = (strahl[0] + strahl[1])*so[T_AUSPUFF], uf = fahrtW;
  if (schutz[typ] > 0 && (us > .5f || uf > 1)) { f qd = schutz[typ]*(.14f*.5f*.8f*us*us + .010f*1.2f*uf*uf), fc = grenze(1.3f*us + 2.2f*uf, 15, 900), c = 1 - ex(-2*PI*fc/fs), no = qd*1.7f/wurzel(c*.5f);
    for (int o = 0; o < 2; o++) for (int i = 0; i < n; i++) { wiA[o][0] += (zufall() - wiA[o][0])*c; wiA[o][1] += (wiA[o][0] - wiA[o][1])*c; ohrL[o][i] += wiA[o][1]*no; } }
}

// ---------- Kapsel, Vorverstärker, Aussteuerung ----------
static f kx[2], kg[2], hpA[2][4], pegel = .3f, spl, spitze, uebKap, uebDig, aw[2][8], res1[2], res2[2];
INL f hart(f x1, f x0) { // harte Grenze bei ±1, über die Stammfunktion gegen Spiegeltöne geglättet
  f d = x1 - x0; if (betrag(d) < 1e-4f) return grenze(.5f*(x1 + x0), -1, 1);
  f a = betrag(x1) < 1 ? .5f*x1*x1 : betrag(x1) - .5f, b = betrag(x0) < 1 ? .5f*x0*x0 : betrag(x0) - .5f; return (a - b)/d;
}
static f mikAus[2][BL + 8], vorL[2][128], spitzH, dAn = 1; static int vorI; // Begrenzer schaut 2 ms voraus
INL void messen(int o, f p_, f sk) { // Schallpegelmesser: dB(A), Zeitbewertung schnell, dazu die Spitze
  const f k1 = 1 - ex(-2*PI*20.6f/fs), k2 = 1 - ex(-2*PI*107.7f/fs), k3 = 1 - ex(-2*PI*737.9f/fs), k4 = 1 - ex(-2*PI*12194/fs);
  f *A_ = aw[o], y = p_; A_[0] += (y - A_[0])*k1; y -= A_[0]; A_[1] += (y - A_[1])*k1; y -= A_[1]; A_[2] += (y - A_[2])*k2; y -= A_[2]; A_[3] += (y - A_[3])*k3; y -= A_[3]; A_[4] += (y*1.26f - A_[4])*k4;
  spl += (A_[4]*A_[4] - spl)*sk*.5f; spitze = maxi(spitze*(1 - sk*.3f), betrag(p_)); }
// Das Mikrofon ohne Grenze: zwei Ohren, keine Kapsel, kein Anschlag. Der Regler sieht 8 ms voraus. Weil die Hüllkurve jede Spitze sofort erfasst und hält und die Verstärkung
// über genau diese 8 ms gemittelt wird, kann am Ausgang nie etwas anstoßen, und die Wellenform bleibt unverzerrt.
#define VOR 192
static struct { f v[2][512], h, halt, satt, m, r, t[2], b[2], w[2]; double s1, s2; f g1[VOR], g2[VOR]; int i, j, an; } rein;
// Im Kopfhörer hört man leiser, als es am Wagen wirklich war, und leise verliert das Ohr den Bass (ISO 226: 30 dB leiser kosten bei 63 Hz rund 8 dB, bei 125 Hz 6, bei 250 Hz 3). Das wird ausgeglichen
static void bassAusgleich(void) { f db = 4.343f*ln(maxi(spl, 1e-12f)/4e-10f); rein.satt += (1.6f*stufe(db, 68, 108) - rein.satt)*.02f; }
static void ohneGrenze(int n) {
  const f sk = 1 - ex(-1/(fs*.125f)), hc = 1 - ex(-2*PI*16/fs), hb_ = 1 - ex(-2*PI*110/fs), hw = 1 - ex(-2*PI*160/fs), k_ = 1/(fs*.5f), ml = 1/(fs*.06f), rh = 1/(fs*.08f), rr_ = 1/(fs*.75f), au = ein[P_AUTO], fest = .92f/(1.41421f*2e-5f*hoch(10, ein[P_GAIN]*.05f));
  bassAusgleich();
  for (int i = 0; i < n; i++) { f h = 0, e2 = 0; rein.i = (rein.i + 1) & 511;
    for (int o = 0; o < 2; o++) { f x = ohrL[o][i]; messen(o, x, sk); rein.t[o] += (x - rein.t[o])*hc; x -= rein.t[o]; rein.b[o] += (x - rein.b[o])*hb_; x += rein.satt*rein.b[o]; rein.v[o][rein.i] = x; h = maxi(h, betrag(x)); rein.w[o] += (x - rein.w[o])*hw; x -= .8f*rein.w[o]; e2 += .5f*x*x; }
    rein.m += (mini(e2, 60*rein.m + 1e-4f) - rein.m)*ml; rein.r += (rein.m - rein.r)*(rein.m > rein.r ? rh : rr_); // Lautheit; ein einzelner Knall zählt darin kaum, sonst wäre der Motor danach sekundenlang leise
    if (h >= rein.h) { rein.h = h; rein.halt = h*h > 90*rein.r ? .03f*fs : .13f*fs; } else if (rein.halt > 0) { rein.halt--; if (h > .9f*rein.h) rein.halt = maxi(rein.halt, 2*VOR); } else if (h > .9f*rein.h) rein.halt = 2*VOR; else { f u_ = rein.h*rein.h/(90*rein.r + 1e-6f); rein.h *= 1 - k_*(1 + 7*grenze(u_ - 1, 0, 1)); }
    f g = fest; if (au > .5f) { f w = wurzel(rein.r + 1e-7f); g = mini(.150f*hoch(w*.2f, .21f), .22f)/w; } // zehn Dezibel mehr in Wirklichkeit sind gut zwei am Ohr: Vollgas bleibt immer lauter als Leerlauf
    { f y = mini(rein.h*g/.92f, 1e6f); y *= y*y; y *= y; g *= hoch(1 + y, -.1666667f); } // Spitzen
    if (!rein.an) { rein.an = 1; rein.s1 = rein.s2 = 0; for (int k = 0; k < VOR; k++) { rein.g1[k] = rein.g2[k] = g; rein.s1 += g; rein.s2 += g; } }
    if (++rein.j >= VOR) { rein.j = 0; rein.s1 = rein.s2 = 0; for (int k = 0; k < VOR; k++) { rein.s1 += rein.g1[k]; rein.s2 += rein.g2[k]; } }
    rein.s1 += g - rein.g1[rein.j]; rein.g1[rein.j] = g; f m1 = (f)(rein.s1/VOR); rein.s2 += m1 - rein.g2[rein.j]; rein.g2[rein.j] = m1; f gr = (f)(rein.s2/VOR);
    for (int o = 0; o < 2; o++) mikAus[o][i] = rein.v[o][(rein.i - (2*VOR - 2)) & 511]*gr; }
  pegel = rein.h; uebKap = uebDig = 0;
}
static void mikrofon(int n) {
  int typ = (int)ein[P_TYP]; if (typ == 3) { ohneGrenze(n); return; } rein.an = 0; static const f grenzP[3] = { 159, 224, 36 }, rausch[3] = { 1.2e-4f, 1.0e-4f, 9e-4f }, tief[3] = { 18, 28, 95 }; // Pa am Anschlag: 135, 138 und 122 dB
  f gp = grenzP[typ], hc = 1 - ex(-2*PI*tief[typ]/fs), au = ein[P_AUTO]; const f sk = 1 - ex(-1/(fs*.125f));
  f ag = 1 - ex(-1/(fs*(typ == 2 ? .004f : .015f))), ab = 1 - ex(-1/(fs*(typ == 2 ? .35f : .7f))), expo = typ == 2 ? .50f : .55f, p0a = typ == 2 ? 2 : 8, fest = 1/(1.41421f*2e-5f*hoch(10, ein[P_GAIN]*.05f));
  const f hz60 = ex(-1/(fs*.03f)), hb_ = 1 - ex(-2*PI*110/fs); if (typ == 0) bassAusgleich();
  for (int i = 0; i < n; i++) { f v[2], h = 0;
    for (int o = 0; o < 2; o++) {
      f p_ = ohrL[o][i]; messen(o, p_, sk);
      hpA[o][0] += (p_ - hpA[o][0])*hc; f x = p_ - hpA[o][0]; if (typ == 2) { hpA[o][1] += (x - hpA[o][1])*hc; x -= hpA[o][1]; const f w = 2*PI*7800/fs; f re = x*.30f + 2*.80f*cosinus(w)*res1[o] - .64f*res2[o]; res2[o] = res1[o]; res1[o] = re; x = x*.8f + re*.7f; }
      x = x/gp; x = x/(1 + .02f*x*x) + .035f*x*x/(1 + .1f*x*x); // Membran wird bei großem Hub steifer, einseitig
      f y1 = hart(x, kx[o]); kx[o] = x; if (betrag(x) > 1) uebKap = 1; hpA[o][2] += (y1 - hpA[o][2])*.0009f; y1 -= hpA[o][2]; // Koppelkondensator lädt sich beim Übersteuern auf
      v[o] = y1*gp + rausch[typ]*glocke(); if (typ == 0) { rein.b[o] += (v[o] - rein.b[o])*hb_; v[o] += rein.satt*rein.b[o]; } h = maxi(h, betrag(v[o])); }
    f gr; if (au > .5f) { pegel += (h - pegel)*(h > pegel ? ag : ab); f q_ = maxi(pegel, .004f), s = hoch(q_/p0a, expo); gr = .9f*s/(1 + s)/q_; // leise bleibt leiser als laut, nur weniger als in Wirklichkeit
      spitzH = maxi(h*gr, spitzH*hz60); f zg = spitzH > .80f ? (.80f + .16f*(1 - .80f/spitzH))/spitzH : 1; dAn += (zg - dAn)*(zg < dAn ? .05f : .0008f); gr *= dAn; } else { gr = fest; dAn = 1; }
    vorI = (vorI + 1) & 127; for (int o = 0; o < 2; o++) { f x = v[o]; vorL[o][vorI] = x; if (au > .5f) x = vorL[o][(vorI - 96) & 127]; x *= gr; f y = hart(x, kg[o]); kg[o] = x; if (betrag(x) > 1.02f) uebDig = 1; mikAus[o][i] = y; } }
  uebKap *= .985f; uebDig *= .985f;
}
