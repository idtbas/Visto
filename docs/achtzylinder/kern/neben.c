// ---------- Alles, was am A6 außer dem Motor noch Geräusch macht. Jede Quelle hängt an ihrer echten Drehzahl, die Pegel sind Annahmen ----------
// Belegt (SSP 350, 324, 325): ein Riemen treibt Wasserpumpe, Flügelzellen-Servopumpe, Klimakompressor und Generator; zwei elektrische Lüfter; elektrische Vorförderpumpe im Tank; Lader- und Klappensteller elektrisch.
// Zähne des 6-Gang-Getriebes 37/71 und 31/38/85: ergeben genau die sechs Übersetzungen von Audi. Riemenübersetzungen, Lüfterschaufeln und Kompressorkolben (7) sind übliche Werte.
#define UE_KLIMA 1.45f
#define UE_GEN 2.9f
#define UE_SERVO 1.2f
#define PASC(db) (2.83e-5f*hoch(10, (db)/20.f))    // Scheitelwert eines Tons mit diesem Pegel in 1 m
static f nBlock, nVorn, nBoden, nHeck, nIH, nIV, nebenM;        // Schall am Motor, am Kühler, unter dem Wagen, am Heck, innen hinten, innen vorn; Bremsmoment an der Kurbelwelle
static f pK, pG, pS, pL[2], pT, pLF, pA, pZ[3], pSt, pGe;       // Drehwinkel als Bruchteil einer Umdrehung
static f klimaL, luefN, luefZ, tankN, luftN, luftAb, geblN, heiss = .2f, auspuffH, stellN, anlN, anlKraft, zuendT, ausT = 99, zischI, genL = .3f, ruckT, ruckX[2], ruckY[2], bremsG, regen;
static f klackB, klackI, klX[3], klY[3], tkX[3], tkY[3], tkA[3], tkB[3], tkV[3]; static int tkN, anVor, anlVor, klimaVor, luftVor, bremsVor;
static f rL[8], rG[6], rH[4], rR[10], rB[4]; static f knZeit = 1;
static f aK[4], aG[3], aV[3], aLu, aLuR, aT[3], aLF[4], aSt[4], aZ[4], aGe, aA[4];
INL f dreh(f *p_, f hz) { *p_ += hz/fs; *p_ -= boden(*p_); return *p_*2*PI; }
static f ordnung(f p_, f k) { f x = p_*k; return sinus((x - boden(x))*2*PI); }
static f eigen(f *x, f *y, f hz, f d, f ein__) { f w = 2*PI*hz/fs, a = ex(-d*w), b = 2*a*cosinus(w)**x - a*a**y + ein__; *y = *x; *x = b; return b; }
static void nebenStart(void) {
  heiss = .2f; auspuffH = 0; klimaL = luefN = tankN = luftN = geblN = stellN = anlN = 0; ausT = 99; zuendT = 0; anVor = anlVor = klimaVor = luftVor = 0;
  aK[0] = PASC(52); aK[1] = PASC(47); aK[2] = PASC(42); aG[0] = PASC(50); aG[1] = PASC(38); aV[0] = PASC(44); aV[1] = PASC(37); aLu = PASC(56); aLuR = PASC(62); aT[0] = PASC(43); aT[1] = PASC(37); aT[2] = PASC(30);
  aLF[0] = PASC(58); aLF[1] = PASC(52); aLF[2] = PASC(46); aLF[3] = PASC(44); aSt[0] = PASC(46); aSt[1] = PASC(42); aSt[2] = PASC(36); aZ[0] = PASC(54); aZ[1] = PASC(48); aZ[2] = PASC(44); aA[0] = PASC(66); aA[1] = PASC(72); aA[2] = PASC(64); aA[3] = PASC(60);
}
// jede Millisekunde: Schalter, Drehzahlen der Elektromotoren, Wärme
static int anlasserFrei(void) { return zuendT > .30f + .75f*kaltT; }   // erst Zündung und Pumpe, kalt auch kurz glühen, dann dreht der Anlasser
static void nebenSteuern(f d) {
  int an = ein[P_AN] > .5f, lauf = nIst > 480 && an, klima = ein[P_KLIMA] > .5f && lauf, luft = ein[P_LUFTF] > .5f; f last = qIst/55*nIst/4000;
  if (an) { if (!anVor) { klackI += .7f; zuendT = 0; } zuendT += d; ausT = 0; } else { if (anVor) klackI += .5f; ausT += d; zuendT = 0; } anVor = an;
  regen += ((ein[P_REGEN] > .5f && lauf ? 1 : 0) - regen)*d/1.2f;
  if (klima != klimaVor) { klackI += .15f; if (klima) zischI = 1; } klimaVor = klima; klimaL += grenze((klima ? 1 : 0) - klimaL, -d/.35f, d/1.4f); zischI *= 1 - d/2.5f; geblN += ((ein[P_KLIMA] > .5f && an ? 1 : 0) - geblN)*d/.9f;
  heiss += (lauf ? (.35f + 1.5f*last + .5f*regen - .5f*grenze(tempo/30, 0, 1) - .5f*luefN/40 - heiss)*d/35 : (0 - heiss)*d/90); heiss = grenze(heiss, 0, 1.2f);
  f z = klima ? 27*(1 - stufe(tempo, 11, 20)) : 0; if (lauf && heiss > (luefZ > 30 ? .5f : .72f)) z = maxi(z, 42); if (!lauf) z = heiss > .5f && ausT < 60 ? 34 : 0; luefZ = z; luefN += (z - luefN)*d/(z > luefN ? .9f : 2.2f);
  tankN += ((an && (lauf || zuendT < 2.5f || anlasser > .01f) ? 92 : 0) - tankN)*d/(an ? .16f : .30f);
  if (luft != luftVor && !luft) luftAb = 1; luftVor = luft; luftAb *= 1 - d/.22f; luftN += ((luft ? 46 : 0) - luftN)*d/(luft ? .12f : .20f);
  genL += (.25f + .35f*luefN/42 + .15f*geblN + .25f*(luftN > 5) + .8f*regen - genL)*d/.3f;
  auspuffH += ((lauf ? grenze((tuT - 400)/480, .06f, 1) : 0) - auspuffH)*d/(lauf ? 14 : 55);
  static const f sA[5] = { 1.2f, 1.62f, 2.2f, 2.55f, 3.3f }, sB[5] = { 1.45f, 1.80f, 2.42f, 2.98f, 3.45f }; f sz = 0; for (int k = 0; k < 5; k++) if (!an && ausT > sA[k] && ausT < sB[k]) sz = 1 + .13f*(k & 1) - .1f*(k == 3); stellN += (sz - stellN)*d/.035f; // Lader- und Klappensteller fahren nach dem Abstellen ihre Anschläge ab
  int al = anlasser > .02f; if (al != anlVor) { klackB += al ? 1.f : .45f; anlVor = al; } if (al) anlN = om*12.3f/(2*PI); else anlN *= 1 - d/.28f; anlKraft += ((al ? anlasser : 0) - anlKraft)*d/.02f;
  // Abkühlendes Blech zieht sich zusammen und springt
  f rate = an ? .25f*auspuffH*(ausT > 1) : 3.4f*auspuffH*wurzel(auspuffH); knZeit -= d*rate; if (knZeit < 0) { knZeit = -ln(.5f + .4999f*zufall()); int k = tkN = (tkN + 1) % 3; f hz = 1700*ex(.62f + .62f*zufall()), q = ex(-.012f*2*PI*hz/fs*(1 + zufall()*.4f)); tkA[k] = 2*q*cosinus(2*PI*hz/fs); tkB[k] = -q*q; tkV[k] = 2*PI*hz/fs*.0075f*ex(.75f*glocke()); }
  f br = ein[P_BREMSE]; if (bremsVor && br < .05f) klackI += .10f; bremsVor = br > .1f;
}
// jeden Abtastwert
static void neben(void) {
  f u_ = om/(2*PI), l1 = stufe(om, 8, 60), w; nBlock = nVorn = nBoden = nHeck = nIH = nIV = 0;
  // Riemen: Klimakompressor, Generator, Servopumpe
  dreh(&pK, u_*UE_KLIMA); dreh(&pG, u_*UE_GEN); dreh(&pS, u_*UE_SERVO);
  f k7 = ordnung(pK, 7), kk = klimaL*l1; nebenM = l1*(kk*(13 + 2.2f*k7) + 9*genL); w = kk*(aK[0]*k7 + aK[1]*ordnung(pK, 14) + aK[2]*ordnung(pK, 21) + aK[2]*ordnung(pK, 1)); nBlock += w; nIV += w*.020f;
  f gn = u_*UE_GEN/60, ga = gn/(1 + gn*gn*.7f)*1.6f*genL; if (u_*UE_GEN*72 < fs*.42f) nBlock += ga*aG[1]*ordnung(pG, 72); if (u_*UE_GEN*36 < fs*.42f) { w = ga*aG[0]*ordnung(pG, 36); nBlock += w; nIV += w*.012f; }
  f sr_ = grenze(u_/20, 0, 2); w = sr_*(aV[0]*ordnung(pS, 10) + aV[1]*ordnung(pS, 20)); nBlock += w; nIV += w*.02f;
  // Zwei Lüfter vor dem Kühler, leicht verschiedene Drehzahl: sie schweben gegeneinander
  if (luefN > .5f) { f q = luefN/42, a = q*q*wurzel(q); dreh(&pL[0], luefN); dreh(&pL[1], luefN*.957f); f t = a*aLu*(ordnung(pL[0], 7) + .45f*ordnung(pL[0], 14) + .8f*ordnung(pL[1], 7) + .3f*ordnung(pL[1], 14) + .5f*ordnung(pL[0], 1));
    f n = zufall(), c1 = 2*PI*mini(2600, 1700*q)/fs; rL[0] += (n - rL[0])*c1; rL[1] += (rL[0] - rL[1])*c1; rL[2] += (rL[1] - rL[2])*.018f; n = (rL[1] - rL[2])*a*aLuR*5.5f*(1 + .18f*ordnung(pL[0], 7)); nVorn += t + n; nIV += (t*.9f + n*.3f)*.030f; }
  // Kraftstoffpumpe im Tank
  if (tankN > 1) { f q = tankN/92; dreh(&pT, tankN); w = q*(aT[0]*ordnung(pT, 5) + aT[1]*ordnung(pT, 10) + aT[2]*ordnung(pT, 21) + aT[2]*ordnung(pT, 1)); nHeck += w; nIH += w*.10f; }
  // Kompressor der Luftfederung: ein Kolben am Elektromotor, am Ende bläst der Trockner ab
  if (luftN > .3f) { f q = luftN/46; w = dreh(&pLF, luftN*(1 - .05f*sinus(pLF*2*PI))); f h = maxi(0, sinus(w)); h = h*h*h; rB[0] += (h - rB[0])*.3f; f t = q*((rB[0] - .21f)*aLF[0]*2 + aLF[1]*ordnung(pLF, 2) + aLF[2]*ordnung(pLF, 11) + aLF[3]*ordnung(pLF, 22) + h*zufall()*aLF[3]); nHeck += t; nIH += t*.085f; }
  if (luftAb > .002f) { f n = zufall(); rB[1] += (n - rB[1])*.35f; rB[2] += (rB[1] - rB[2])*.08f; n = (rB[1] - rB[2])*luftAb*.05f; nHeck += n; nIH += n*.02f; }
  // Anlasser: Zahneingriff am Schwungrad (135 Zähne), Anker über das kleine Planetengetriebe; nach dem Ausspuren läuft er frei aus
  if (anlN > .5f) { dreh(&pA, anlN); f q = anlN/50, k = anlKraft*(1 + 2.0f*grenze(1 - om/28, 0, 1)); w = k*(aA[1]*ordnung(pA, 11) + aA[2]*ordnung(pA, 22) + aA[0]*ordnung(pA, 1)) + (.25f + k)*mini(q, 1.5f)*aA[3]*(ordnung(pA, 4.4f) + .5f*ordnung(pA, 17.6f)) + k*zufall()*aA[3]; nBlock += w; nIV += w*.035f; }
  // Magnetschalter und Relais
  { f s = 0, t = 0; static const f hb_[3] = { 640, 1450, 3100 }, hi_[3] = { 900, 2300, 4700 }; for (int k = 0; k < 3; k++) s += eigen(&klX[k], &klY[k], hb_[k], .055f, klackB*(k ? .035f : .05f)); klackB = 0; nBlock += s*1.6f; nIV += s*.05f;
    static f iX[3], iY[3]; for (int k = 0; k < 3; k++) t += eigen(&iX[k], &iY[k], hi_[k], .09f, klackI*.0045f); klackI = 0; nIV += t; }
  // Stellmotoren nach dem Abstellen
  if (stellN > .02f) { f q = stellN; dreh(&pSt, 118*q); w = q*(aSt[0]*ordnung(pSt, 6) + aSt[1]*ordnung(pSt, 12) + aSt[2]*ordnung(pSt, 17) + aSt[2]*ordnung(pSt, 1)*2 + aSt[2]*zufall()*.6f); nBlock += w; nIV += w*.025f; }
  // Knistern des Auspuffs
  { f s = 0; for (int k = 0; k < 3; k++) { f y = tkA[k]*tkX[k] + tkB[k]*tkY[k] + tkV[k]; tkV[k] = 0; tkY[k] = tkX[k]; tkX[k] = y; s += y; } nBoden += s; nIV += s*.012f; }
  // Fahren: Verzahnungen des Getriebes, Stöße im Antriebsstrang, Bremsen
  f abt = tempo/RAD*IA/(2*PI); if (abt > .3f) { static const f steg[7] = { 0, 85, 26.26f, 0, 12.15f, 11.29f, 26.26f }; int g = (int)gang; f nEin = tempo/RAD*iIst/(2*PI), lg = .22f + .78f*mini(1, betrag(turbM)/420), v1 = grenze(abt/18, 0, 1.6f);
    f f1 = 24.325f*nEin, f2 = steg[g]*abt, f3 = 11*abt; dreh(&pZ[0], f1); dreh(&pZ[1], f2); dreh(&pZ[2], f3); f s = 0; if (g < 6 && f1 < 9000) s += aZ[0]*(sinus(pZ[0]*2*PI) + .35f*ordnung(pZ[0], 2)); if (steg[g] > 0) s += aZ[1]*sinus(pZ[1]*2*PI); s += aZ[2]*sinus(pZ[2]*2*PI); s *= lg*v1; nBoden += s; nIV += s*.075f; }
  f M_ = turbM*iIst*(ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f), dM = M_ - ruckT; ruckT += dM*(2*PI*30/fs); dM *= 2*PI*30/fs; { f a = eigen(&ruckX[0], &ruckY[0], 27, .16f, dM), b = eigen(&ruckX[1], &ruckY[1], 63, .12f, dM); nIV += (a*.55f + b*1.0f)*1.0e-6f; nIH += (a*.75f + b*.6f)*1.0e-6f; }
  f br = ein[P_BREMSE]; if (br > .02f && tempo > .02f) { f n = zufall(), v = tempo; rR[8] += (n - rR[8])*.06f; rR[9] += (rR[8] - rR[9])*.02f; n = (rR[8] - rR[9])*br*mini(1, v/12)*.03f; f kn = br*stufe(v, .02f, .25f)*(1 - stufe(v, .5f, 1.1f)); dreh(&pGe, 46 + 60*v); w = kn*(pGe - .5f)*.012f; nBoden += n + w; nIV += (n + w*1.6f)*.05f; }
  // Innen: Gebläse und Kältemittel, das durch das Ventil zischt
  if (geblN > .01f) { f n = zufall(); rG[0] += (n - rG[0])*.085f; rG[1] += (rG[0] - rG[1])*.085f; rG[2] += (rG[1] - rG[2])*.012f; w = geblN*((rG[1] - rG[2])*.028f + rG[2]*.022f); nIV += w; f z_ = zufall(); rG[3] += (z_ - rG[3])*.5f; rG[4] += (rG[3] - rG[4])*.25f; nIV += (rG[3] - rG[4])*(zischI*.0030f + klimaL*.00035f); }
}
// Reifen außen: bei gleichmäßiger Fahrt lauter als der Motor. Rund 72 dB(A) in 7,5 m Abstand bei 80 km/h, vorn und hinten getrennt
static void reifen(f *vorn, f *hinten) {
  f v = tempo/22.2f; if (v < .05f) { *vorn = *hinten = 0; return; } f a = v*wurzel(v*wurzel(v))*2.0f; for (int k = 0; k < 2; k++) { f *q = &rR[4*k], n = zufall(); q[0] += (n - q[0])*.16f; q[1] += (q[0] - q[1])*.16f; q[2] += (q[1] - q[2])*.045f; q[3] += (q[2] - q[3])*.03f; f y = a*((q[1] - q[2])*2.6f + q[3]*1.2f); if (k) *hinten = y; else *vorn = y; }
}
