// ---------- Einzelne Teile mit eigener Physik: Klopfen, Ventilflattern, Reifenschlupf, Bremsen, Unwucht. Jedes lässt sich im Bauplan verändern und allein anhören ----------
// Teile zum Einzelhören, Nummern wie TEILE in js/baukasten.js
enum { T_ALLE, T_AUSPUFF, T_ANSAUG, T_LADER, T_VENTIL, T_KOLBEN, T_STEUER, T_EINSPR, T_ANLASS, T_NEBEN, T_GETR, T_REIFEN, T_BREMSE, T_WIND, T_ANZ };
static f so[T_ANZ] = { 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1 };
static f tempo, hatGas;
static f halbE_ = 130, halbA_ = 130, flatt;                          // Steuerzeiten samt Flattern, wenn die Feder den Nocken nicht mehr halten kann
static f radV, schlupf, gleit, aQuer, bremsT = 293, bremsF, kruemT = 293, turboT = 293; // Umfangstempo der Antriebsräder, Schlupf, Gleittempo, Querbeschleunigung, Temperaturen
static f kolbS[MZ], klX_[MZ], klY_[MZ], klA, klB, klopfN, klopfJ;   // Kolbenkippen; Klopfen: Schwingung der Gassäule quer im Zylinder, Zähler, jüngste Stärke
static f scrM, scrQ[3], fakF1, fakF2;                                // offenes Wastegate; Unwuchtkräfte
#ifndef KLOPF_
#define KLOPF_ 4.0f
#endif
static const f belagMu[5] = { 1, .97f, .82f, .55f, .68f };           // Asphalt, rau, Kopfstein, Schotter, nass

// Klopfen: Das letzte unverbrannte Gemisch wird verdichtet und aufgeheizt. Nach Livengood und Wu zündet es von selbst, sobald die Summe dt/tau eins erreicht; tau nach Douaud und Eyzat aus Druck, Temperatur und Oktanzahl
static void klopfen(Zyl *z, int j, f th, f dts) {
  if (z->wb <= 0 && th < 0) { z->Tu = z->T; z->pu = z->p; }
  const f Tu = (z->wb > 0 ? z->Tu*hoch(maxi(z->p/z->pu, .2f), .2424f) : z->T)*hitzeT*kfX[4], pa = z->p/P0; if (Tu < 560) return;
  z->ki += dts*1000/(17.68f*KLOPF_*hoch(K(OKTAN)*.01f, 3.402f)*hoch(pa, -1.7f)*ex(3800/Tu));
  if (z->ki > 1 && !z->kl && z->wb > .02f && z->wb < .88f) { f s = 1 - z->wb; z->kl = 1; klopfN += 1; klopfJ = maxi(klopfJ, s); klX_[j] += s*mini(z->p*1e-5f, 160)*(1 + .5f*zufall()); if (K(KLOPFR) > .5f) z->kv = mini(z->kv + 2.5f, 16); }
}
static void teileNetz(void) { f w = 2*PI*mini(1.841f*960/(PI*BOHR), .42f*fs)/fs, a = ex(-1/(fs*.0016f)); klA = 2*a*cosinus(w); klB = -a*a; for (int j = 0; j < MZ; j++) klX_[j] = klY_[j] = kolbS[j] = 0; }

// Reifen: Kraft über Schlupf nach der Kurve von Pacejka
INL f atn(f x) { f a = betrag(x), y = a > 1 ? 1/a : a; y = y*(.785398f + .273f*(1 - y)); if (a > 1) y = PI/2 - y; return x < 0 ? -y : y; }
INL f reifenKraft(f s, f gr) { return gr*sinus(1.5f*atn(14*s)); }

// jede Millisekunde
static void teileSteuern(f d) {
  const int so_ = (int)ein[P_SOLO]; for (int k = 1; k < T_ANZ; k++) so[k] = so_ == 0 || so_ == k;
  const f x = grenze((nIst - K(FEDN))/K(FEDN), 0, .35f); flatt += (x - flatt)*.05f; halbE_ = K(HALBE)*(1 + .9f*flatt); halbA_ = K(HALBA)*(1 + .9f*flatt);
  for (int j = 0; j < nz; j++) Z[j].kv = maxi(0, Z[j].kv - d*.8f); klopfJ *= .995f;
  // Wärme: Bremsscheibe vorn, Krümmer, Turbinengehäuse
  const f br = bremsF*tempo*.35f; bremsT += d*(br/(K(BRM)*480) - (bremsT - 293)*(.006f + .0011f*tempo) - 5.67e-8f*.6f*.25f/(K(BRM)*480)*(hoch(bremsT, 4) - 7.4e9f)); bremsT = grenze(bremsT, 280, 1500);
  { int i = R[kr[0]].s + R[kr[0]].n/2; static f Tg = 500, fl; f T = p[i]/(r[i]*RG); Tg += (T - Tg)*.02f; fl += (betrag(m[i]) - fl)*.02f; f h = .02f + .55f*mini(1, fl/90); kruemT += d*h*(Tg*.86f - kruemT)*.25f - d*(kruemT - 293)*(.010f + 1.7e-11f*kruemT*kruemT*kruemT*.6f); kruemT = grenze(kruemT, 280, 1400); turboT += d*((aufl == 2 ? tuT[0]*.88f : 293) - turboT)*(.03f + .12f*mini(1, fl/90)); }
}
