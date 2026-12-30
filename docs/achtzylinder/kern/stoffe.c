// ---------- Betriebsstoffe: Benzin, Öl, Kühlwasser und Strom. Was leer ist, fehlt dem Motor wirklich ----------
// Ohne ein[P_STOFFE] ist alles immer voll und nichts wird verbraucht; dann rechnet der Motor genau wie ohne diese Datei (Prüfstand, Messungen).
// Verbrauch und Öldruck folgen der Rechnung, Aufheizen und Akku laufen im Zeitraffer. Wie schnell ein Schaden wächst, ist geschätzt.
#define PASG(db) (2.83e-5f*hoch(10, (db)/20.f))
static f saugO_ = 1, sN, sN2, dampfZ, klickU, ratT, gluck, gluckZ = -1, gluckF, stN[4], stR[2], gurgX, gurgY, gurgP, quetX[2], quetY[2]; static int ratN, ratA, vollK;
static struct { f p, hz, a, d, st; } bla[14]; static int blaN; static f sX[3], sY[3], sE;
static u32 zufN = 4711u; static f zufS(void) { zufN ^= zufN << 13; zufN ^= zufN >> 17; zufN ^= zufN << 5; return (f)(int)zufN*4.656613e-10f; } // eigener Zufall: Der Ton des laufenden Motors bleibt Tonwert für Tonwert, wie er war
INL f viskos(f T) { return ex(K(NUA) + K(NUB)/(T + 95)); } // kinematische Zähigkeit in mm²/s, nach Vogel aus den beiden Normwerten bei 40 und 100 Grad
static void stoffeVoll(void) { st[ST_TANK] = K(TANKV); st[ST_OEL] = K(OELV); st[ST_WASSER] = K(WASV); st[ST_AKKU] = 1; st[ST_OELT] = 20; st[ST_WAST] = 20; st[ST_SCHAD] = st[ST_FEST] = st[ST_VERBR] = st[ST_OELP] = st[ST_LH] = st[ST_MANGEL] = st[ST_BLAU] = st[ST_DAMPF] = st[ST_AMPERE] = st[ST_GUSS] = 0; for (int k = ST_KRUMM; k < ST_ANZ; k++) st[k] = 0; st[ST_VOLT] = 12.7f; st[ST_SPRITP] = 1; leit = saugO_ = 1; mager = akF = reibF = klapF = klopF = hitzeF = hitzeT = 1; brennE = 0; }
static f klopZ;
static void montFluss(f d, int echt) { // Was ausläuft, liegt als Pfütze unter dem Motor
  if (!echt) return; const f vO = st[ST_OEL]/K(OELV), vW = K(WASV) > .1f ? st[ST_WASSER]/K(WASV) : 0; f o = mont[MO_OEL]*wurzel(maxi(0, vO)) + mont[MO_OELD]*st[ST_OELP], w = mont[MO_WASSER]*wurzel(maxi(0, vW)), b = mont[MO_BENZIN]*(st[ST_TANK] > 0 && tankN > 10 ? 1 : 0); if (mont[MO_DECKEL] > .05f && nIst > 300) o += .012f*mont[MO_DECKEL]*nIst/K(LEER);
  if (st[ST_BRUCH] > .5f) o += .25f*wurzel(maxi(0, vO)); o = mini(o*d, maxi(0, st[ST_OEL])); w = mini(w*d, maxi(0, st[ST_WASSER])); b = mini(b*d, st[ST_TANK]); st[ST_OEL] -= o; st[ST_LACHO] += o; st[ST_WASSER] -= w; st[ST_LACHW] += w; st[ST_TANK] -= b; st[ST_LACHB] += b; }
static void stoffeSteuern(f d) {
  const int an = AN_ > .5f, echt = ein[P_STOFFE] > .5f, lauf = an && nIst > .5f*K(LEER), nass = K(WASV) > .1f; const f zr = maxi(1, ein[P_STOFFE]), rel = nIst/K(ROT), last = mini(1, maxi(0, gasM)/maxi(VG*1e5f, 1)*rel*1.4f);
  sN += (zufS() - sN)*.006f; sN2 += (zufS() - sN2)*.03f;
  // Verbrauch: Energie jeder Einspritzung durch Heizwert, dazu was unverbrannt hinausgeht. Bei Vollgas spritzt das Steuergerät zum Kühlen mehr ein, als verbrennen kann
  { f l = brennE*1e-6f/K(HUL)*(1.16f + .15f*stufe(maxi(0, gasM)/maxi(VG*1e5f, 1), .70f, 1.0f)); brennE = 0; st[ST_LH] += (l/d*3600 - st[ST_LH])*d/.5f; st[ST_VERBR] += l; if (echt) st[ST_TANK] = maxi(0, st[ST_TANK] - l*zr); }
  if (mA) montFluss(d, echt);
  // Einfüllen und Ablassen
  { const int g = (int)ein[P_GIESS], b = g < 0 ? -g : g; f z = 0; if (b >= 1 && b <= 3) { f V = b == 1 ? K(TANKV) : b == 2 ? K(OELV) : K(WASV), *q = &st[b - 1]; z = g > 0 ? V/(b == 1 ? 11.f : 8.f) : -V/6; if (g > 0 && *q >= V*(b == 2 ? 2.2f : 1)) { z = 0; if (b == 1 && !vollK) { vollK = 1; ratN = 1; ratT = 0; ratA = 4; } } if (g < 0 && *q <= 0) z = 0; if (g > 0 && *q < V*.97f) vollK = 0; *q = maxi(0, *q + st[ST_GUSS]*d); if (g > 0 && b != 2) *q = mini(*q, V); }
    st[ST_GUSS] += (z - st[ST_GUSS])*d/.12f; if (betrag(st[ST_GUSS]) < 1e-3f && z == 0) st[ST_GUSS] = 0; }
  const f wT = st[ST_WAST], g_ = mini(1.3f, (aQuer + betrag(beschl))/9.81f);
  // Kühlung: Thermostat hält 90 Grad. Zu wenig Wasser kommt nicht mehr überall hin, dann kocht der Rest
  { f mang = nass && echt ? maxi(1 - stufe(st[ST_WASSER]/K(WASV), .25f, .60f), mA && mont[MO_WPUMPE] > .5f ? .45f + .55f*last : 0) : 0, ziel = nass ? (mA && mont[MO_THERMO] > .5f ? 58 + 24*last : 90) + 14*stufe(heiss, .45f, 1.15f) + mang*(70 + 130*last) : 105 + 45*last - 12*mini(1, tempo/25);
    st[ST_WAST] += lauf ? (ziel - wT)*d/(mang > .01f ? 22 - 8*last : 26 - 14*last) : (20 - wT)*d/420; f kocht = nass && echt ? maxi(0, wT - 113)/14 : 0; if (kocht > 0 && st[ST_WASSER] > 0) st[ST_WASSER] = maxi(0, st[ST_WASSER] - K(WASV)*.020f*mini(kocht, 2)*d); f da = st[ST_WASSER] > 0 ? mini(1, kocht) : 0; st[ST_DAMPF] += (da - st[ST_DAMPF])*d/.6f; }
  // Öl: Die Zahnradpumpe fördert mit der Drehzahl, die Lager lassen dünnes Öl leichter durch, ein Ventil begrenzt den Druck. Steht das Öl zu tief oder schwappt es weg, saugt sie Luft
  { f V = K(OELV), fuell_ = st[ST_OEL]/V, schaum = stufe(fuell_, 1.18f, 1.7f), sumpf = fuell_ - .10f*mini(1, rel*1.6f), neig = (K(TROCKEN) > .5f ? .12f : 1)*.26f*g_, s = stufe(sumpf + .05f*sN2*8, .17f + .5f*neig, .33f + neig)*(1 - schaum*(.35f + 2.5f*betrag(sN)));
    if (!echt) s = 1; if (mA) s *= (1 - mont[MO_OELPUMPE])*(1 - .85f*mont[MO_OELFILTER])*(1 - .45f*mont[MO_LAGER]); saugO_ += (s - saugO_)*d/.12f; f p0 = 1.4f*nIst/K(LEER)*hoch(viskos(st[ST_OELT])/13.f, .72f)*saugO_, z = 5.6f*(1 - ex(-p0/5.6f)); st[ST_OELP] += (z - st[ST_OELP])*d/(z > st[ST_OELP] ? .25f : .12f);
    f fehlt = nIst > 60 ? 1 - stufe(st[ST_OELP]/(.12f + .30e-3f*nIst), .25f, .95f) : 0; st[ST_MANGEL] += (fehlt - st[ST_MANGEL])*d/(fehlt > st[ST_MANGEL] ? 2.2f : .5f); if (!echt) st[ST_MANGEL] = 0;
    f m_ = st[ST_MANGEL]; if (m_ < .02f) m_ = 0; f ziel = lauf ? wT + 6 + 26*rel + 70*m_ : 20; st[ST_OELT] += (ziel - st[ST_OELT])*d/(lauf ? 34 - 14*last : 520);
    // Schaden: ohne Schmierfilm reibt Metall auf Metall. Am Begrenzer dauert das Sekunden, im Leerlauf Minuten
    if (echt && nIst > 100) st[ST_SCHAD] += d*(m_*m_*(.004f + .050f*rel*rel) + .02f*maxi(0, (wT - 140)/30)); f sch = st[ST_SCHAD];
    if (sch >= 1 && st[ST_FEST] < .5f) { st[ST_SCHAD] = 1; st[ST_FEST] = 1; festK = 1; klackB += 9; ruckIn += 14; }
    st[ST_BLAU] = mini(1, schaum*.9f + .8f*stufe(sch, .30f, .85f)); if (echt && lauf && schaum > 0) st[ST_OEL] -= d*schaum*V*.0025f*(.4f + rel);
    klopZ = mA ? 2.2f*mont[MO_LAGER] : 0; reibF = 1 + (mA ? mont[MO_REIB] + .25f*mont[MO_LAGER] : 0) + .9f*m_ + 2.4f*sch*sch + .35f*schaum; klapF = 1 + 2.6f*m_ + 1.2f*sch + (mA ? 1.5f*mont[MO_DECKEL] : 0); klopF = 1 + 1.6f*m_ + 5*sch + klopZ; }
  { f h = echt ? mini(1, maxi(0, wT - 118)/35) : 0; hitzeF = 1 - .35f*h; hitzeT = 1 + .13f*h; }
  // Benzin: Die Pumpe füllt Leitung und Verteiler. Ist der Tank leer oder schwappt der Rest weg, kommt Luft
  { const int pumpt = an && (lauf || zuendT < 1.6f || anlasser > .01f); f rest = st[ST_TANK]/(.10f + .006f*K(TANKV)), s = stufe(rest + 1.6f*sN*4*(rest < 1.5f), .15f + .4f*g_, .9f + .6f*g_); if (mA) s *= (1 - mont[MO_PUMPE])*(1 - mont[MO_LEITUNG]); if (pumpt) leit += (s - leit)*d/(s > leit ? .55f : .9f); if (!echt && !mA) leit = 1; mager = leit > .97f ? 1 : stufe(leit, .10f, .85f); if (mA) { f a = falschL > 0 ? falschL*1e-4f/(falschL*1e-4f + drosselA) : 0; mager *= (1 - mont[MO_MAGER])*(1 - .85f*a); } st[ST_SPRITP] = pumpt || leit < .3f ? leit : leit*.8f; }
  // Batterie: der Anlasser zieht, die Lichtmaschine lädt
  { const f cap = K(AKKU), I = (anlasser > .01f ? anlasser*(60 + .75f*K(ANLM)*maxi(0, 1 - om/K(ANLN)))*akF : 0) + (an ? 9 : 0), L = lauf && !(mA && mont[MO_LIMA] > .5f) ? mini(cap*1.3f, (1 - st[ST_AKKU])*cap*12 + 12) : 0; st[ST_AMPERE] = I - L; if (echt) st[ST_AKKU] = grenze(st[ST_AKKU] + (L - I)*d*25/(3600*cap), 0, 1);
    akF = !echt || st[ST_AKKU] > .45f ? 1 : .05f + .95f*stufe(st[ST_AKKU], .02f, .45f); if (mA) akF *= 1 - .72f*mont[MO_MASSE]; st[ST_VOLT] = mA && mont[MO_AKKU] > .5f && !lauf ? 0 : lauf && !(mA && mont[MO_LIMA] > .5f) ? 14.2f : 11.6f + 1.1f*wurzel(st[ST_AKKU]) - I*.0062f*(70/cap)*(1.6f - .6f*st[ST_AKKU]);
    if (echt && akF < .22f && anlasser > .3f && (klickU -= d) < 0) { klickU = .11f + .03f*zufS(); klackB += .9f; } } // fast leer: der Magnetschalter zieht an, die Spannung bricht zusammen, er fällt wieder ab, und das zehnmal je Sekunde
  if (ratN > 0 && (ratT -= d) < 0) { ratN--; ratT = .085f + .02f*zufS(); sE += ratA == 4 ? 2.2f : ratA == 3 ? .5f : .55f + .3f*(ratN == 0 && ratA == 2); }
}
// ---------- Klang der Flüssigkeiten: Jede Blase schwingt mit ihrer Minnaert-Frequenz (etwa 3,3 kHz geteilt durch den Radius in Millimetern) und wird beim Aufsteigen heller ----------
static void blase(f hz, f a, f st_) { int k = blaN = (blaN + 1) % 14; bla[k].hz = hz; bla[k].a = a; bla[k].p = 0; bla[k].d = ex(-(.13f*hz/3.26f + .0072f*hoch(hz/3.26f, 1.5f))/fs); bla[k].st = st_*hz/fs*(.13f*hz/3.26f)*.5f; }
static f stoffTon(f *heck) { // Rückgabe: Schall am Motor; heck: Schall am Tank
  f y = 0; const f gu = st[ST_GUSS]; const int g = (int)ein[P_GIESS], b = g < 0 ? -g : g; f fl = 0;
  if (gu != 0 || gluckZ >= 0) { const f n = zufS(), q = mini(1, betrag(gu)*(b == 1 ? 11.f/K(TANKV) : b == 2 ? 8/K(OELV) : 8/maxi(1, K(WASV)))); stN[0] += (n - stN[0])*.30f; stN[1] += (stN[0] - stN[1])*.10f; stN[2] += (n - stN[2])*.05f; stN[3] += (stN[2] - stN[3])*.02f;
    f u = zufS()*.5f + .5f, w = zufS()*.5f + .5f;
    if (b == 1) { if (u < q*170/fs) blase(700 + 2600*w*w, .30f + .5f*zufS(), .10f); const f frei = 1.03f - st[ST_TANK]/K(TANKV), hz = mini(520, 62/wurzel(maxi(frei, .012f))); fl = PASG(55)*q*(stN[0] - stN[1])*2.2f; f e_ = (n*.35f + (stN[2] - stN[3])*3)*q; gurgP = eigen(&gurgX, &gurgY, hz, .06f, e_*2*PI*hz/fs); fl += PASG(58)*gurgP; if (g > 0) { dreh(&pG2, 48.6f); fl += PASG(46)*q*(ordnung(pG2, 1) + .6f*ordnung(pG2, 2) + .35f*ordnung(pG2, 6)); } } // Zapfpistole: Je voller der Tank, desto kleiner der Luftraum und desto höher das Gurgeln
    else if (b == 2 && g > 0) { gluck -= 1/fs; if (gluck < 0 && gu > 0) { gluck = .27f + .05f*zufS(); gluckZ = 0; f rest = 1 - .5f*mini(1, st[ST_OEL]/K(OELV)); gluckF = 118/wurzel(rest); if (u < .8f) blase(260 + 240*w, .5f, .10f); } fl = PASG(60)*q*(stN[2] - stN[3])*6; } // Kanister: Für jeden Schwall Öl holt er sich einen Schwall Luft
    else { if (u < q*150/fs) blase(480 + 1900*w*w, .4f + .5f*zufS(), .12f); fl = PASG(58)*q*(stN[0] - stN[1])*2; const f hz = 210 + 260*mini(1, st[b - 1]/maxi(.1f, b == 2 ? K(OELV) : K(WASV))); gurgP = eigen(&gurgX, &gurgY, hz, .09f, (stN[2] - stN[3])*2.5f*q*2*PI*hz/fs); fl += PASG(60)*gurgP; }
    if (gluckZ >= 0) { gluckZ += 1/fs; f t = gluckZ/.16f; if (t >= 1) gluckZ = -1; else { dreh(&gurgP2, gluckF*(1 + .7f*t)); fl += PASG(82)*sinus(PI*t)*ex(-2.2f*t)*(ordnung(gurgP2, 1) + .30f*ordnung(gurgP2, 2)); } } }
  { f s = 0; for (int k = 0; k < 14; k++) if (bla[k].a > 1e-4f) { bla[k].p += bla[k].hz/fs; if (bla[k].p > 1) bla[k].p -= 1; bla[k].hz += bla[k].st*2; bla[k].a *= bla[k].d; s += bla[k].a*sinus(2*PI*bla[k].p); } else bla[k].a = 0; if (s != 0) fl += PASG(b == 2 ? 74 : b == 1 ? 65 : 62)*s; }
  if (b == 1) *heck += fl; else y += fl;
  if (sE != 0 || sX[0] != 0) { static const f hz[3] = { 1650, 3100, 5400 }; f s = 0; for (int k = 0; k < 3; k++) { s += eigen(&sX[k], &sY[k], hz[k], .035f, sE*2*PI*hz[k]/fs*(k == 1 ? 1 : .6f)); if (betrag(sX[k]) + betrag(sY[k]) < 1e-5f) sX[k] = sY[k] = 0; } sE = 0; s *= PASG(86); if (ratA == 4 || ratA == 1) *heck += s; else y += s; } // Deckel, Messstab, Zapfpistole
  if (st[ST_DAMPF] > .01f) { f n = zufS(); stR[0] += (n - stR[0])*.42f; stR[1] += (stR[0] - stR[1])*.16f; y += PASG(80)*st[ST_DAMPF]*(stR[0] - stR[1])*(1 + .5f*sN*6); }
  if (st[ST_SCHAD] > .45f && om > 5) { f a = stufe(st[ST_SCHAD], .45f, 1), h = PASG(92)*a*a*mini(1.4f, om/250)*(.45f + .55f*maxi(0, ordnung(theta/720, 2))), n = zufS(); y += h*(eigen(&quetX[0], &quetY[0], 1320 + 260*sN*8, .02f, n*.10f) + .7f*eigen(&quetX[1], &quetY[1], 2740, .02f, n*.10f)); } // Metall auf Metall: kreischt einmal je Umdrehung
  return y;
}
EXPORT(takt) f *takt_(void) { return takt; }
static void taktSchreiben(void) { for (int j = 0; j < nz; j++) { Zyl *z = &Z[j]; int i = (int)((um(theta - z->phi) + 360)*.2f); if (i == taktI[j]) continue; if (i > 143) i = 143; if (i < 0) i = 0; taktI[j] = i; f *q = takt + (j*144 + i)*6; q[0] = z->p*1e-5f; q[1] = z->T; q[2] = z->brennt || z->funke > 0 ? z->wb : 0; q[3] = z->x; q[4] = z->fI; q[5] = z->fE; } }
