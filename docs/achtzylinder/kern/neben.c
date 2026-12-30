// ---------- Alles, was außer dem Motor noch Geräusch macht: Zündung, Benzinpumpe, Anlasser, Lüfter, Getriebe, Reifen, Fahrtwind, abkühlender Auspuff ----------
// Jede Quelle hängt an ihrer echten Drehzahl oder Wärme. Die Pegel sind Annahmen in üblicher Größe, Reifen in Anlehnung an die Rollgeräuschformel von CNOSSOS-EU (Zahlen nicht nachgeschlagen).
#define PASC(db) (2.83e-5f*hoch(10, (db)/20.f))    // Scheitelwert eines Tons mit diesem Pegel in 1 m
#ifndef RU_IN
#define RU_IN 1
#define RU_AUS .3f
#endif
#define BIKE (K(ZWEIRAD) > .5f) // Motorrad: alles liegt frei, der Anlasser dreht über Zahnräder statt am Schwungrad
static f quietsch, brX[4], brY[4], brGate, brPh, brZ, quX[3], quY[3], quJ[3], quP[3], stX_[3], stY_[3], stW = .05f, kuX[4], kuY[4], kuZ, kavX, kavY, hisZ[2], ruP; // Reifen, Bremsen, Straße, Kupplung
static f nBlock, nVorn, nHeck, nIH, nIV;           // Schall am Motor, an Vorder- und Hinterachse, innen hinten, innen vorn
static f pG, pL, pT, pA, pZ[2], pR;                // Drehwinkel als Bruchteil einer Umdrehung
static f luftN, pP, rP[3], luefN, luefZ, tankN, tankZ, heiss, auspuffH, anlN, anlKraft, zuendT, ausT = 99, knZeit = 1, wandK = 1, klackB, klackI, gangVor, lastVor;
static f klX[4], klY[4], inX[3], inY[3], tkX[3], tkY[3], tkA[3], tkB[3], tkV[3]; static int tkN, anVor, anlVor, fahrVor;
static f anX[8], anY[8], rA[2], anJ, pS, anlLast, huellA, spurT, aAnl, ruX[2], ruY[2], ruM, ruckIn; static int anlZ; // Anlasser: Eigenschwingungen des Gehäuses, Last, Einspuren; Ruck des Motors in seinen Lagern
static f nB[4], rL[3], rR[2][6], aT[3], aG, aLu, aLuR, aZ[2], hub_[2][2];
INL void dreh(f *p_, f hz) { *p_ += hz/fs; *p_ -= boden(*p_); }
static f ordnung(f p_, f k) { f x = p_*k; return sinus((x - boden(x))*2*PI); }
static f eigen(f *x, f *y, f hz, f d, f ein__) { f w = 2*PI*hz/fs, a = ex(-d*w), b = 2*a*cosinus(w)**x - a*a**y + ein__; *y = *x; *x = b; return b; }
static void nebenLeer(void) { for (int k = 0; k < 8; k++) anX[k] = anY[k] = 0; for (int k = 0; k < 2; k++) rA[k] = ruX[k] = ruY[k] = 0; rP[0] = rP[1] = rP[2] = 0; for (int k = 0; k < 4; k++) klX[k] = klY[k] = nB[k] = 0; for (int k = 0; k < 3; k++) inX[k] = inY[k] = tkX[k] = tkY[k] = tkV[k] = rL[k] = quX[k] = quY[k] = stX_[k] = stY_[k] = 0; for (int k = 0; k < 4; k++) brX[k] = brY[k] = kuX[k] = kuY[k] = 0; kavX = kavY = hisZ[0] = hisZ[1] = brGate = 0; for (int k = 0; k < 6; k++) rR[0][k] = rR[1][k] = 0; }
static void nebenStart(void) {
  nebenLeer(); luftN = luefN = tankN = tankZ = heiss = auspuffH = anlN = anlKraft = zuendT = klackB = klackI = lastVor = 0; wandK = 1; ausT = 99; gangVor = 1; anVor = anlVor = fahrVor = 0;
  aAnl = PASC(98); anlLast = huellA = spurT = anJ = ruM = ruckIn = 0; aT[0] = PASC(45); aT[1] = PASC(39); aT[2] = PASC(33); aG = PASC(48); aLu = PASC(55); aLuR = PASC(61); aZ[0] = PASC(58); aZ[1] = PASC(52);
}
// jede Millisekunde: Schalter, Drehzahlen der Elektromotoren, Wärme
static void nebenSteuern(f d) {
  const int an = AN_ > .5f, lauf = nIst > .6f*K(LEER) && an, bike = BIKE, fahrt = ein[P_MODUS] > .5f && ein[P_MODUS] < 1.5f; const f last = maxi(0, gasM)/maxi(VG*1e5f, 1)*nIst/K(ROT);
  if (an) { if (!anVor) { klackI += .8f; zuendT = 0; } zuendT += d; ausT = 0; } else { if (anVor) klackI += .5f; ausT += d; zuendT = 0; } anVor = an;
  tankZ = an && (lauf || zuendT < 1.6f || anlasser > .01f) && VG > 4e-4f && !(mA && mont[MO_PUMPE] > .5f) ? 92 : 0; tankN += (tankZ - tankN)*d/(tankZ > 0 ? .10f : .28f);
  { f z = lauf && !bike && wandK > .55f && ein[P_KAT] > .5f && ein[P_KAT] < 1.5f ? 235 : 0; luftN += (z - luftN)*d/(z > luftN ? .5f : .9f); } // Sekundärluftpumpe: heizt nach dem Kaltstart die Serienkats an, klingt wie ein kleiner Staubsauger
  // Wärme: Kühlwasser für den Lüfter, Rohre für den Klang und das Knistern
  heiss += (lauf ? (.35f + 1.5f*mini(last, 1) - .5f*grenze(tempo/30, 0, 1) - .012f*luefN - heiss)*d/35 : -heiss*d/90); heiss = grenze(heiss, 0, 1.2f);
  f z = lauf && heiss > (luefZ > 1 ? .45f : .70f) ? 42 : !lauf && heiss > .5f && ausT < 45 ? 34 : 0; if ((nz < 3 && bike) || (mA && mont[MO_LUEFTER] > .5f)) z = 0; luefZ = z; luefN += (z - luefN)*d/(z > luefN ? .9f : 2.2f); // der Cruiser hat keinen Lüfter
  { int i = R[kr[0]].s + R[kr[0]].n/2; f T = p[i]/(r[i]*RG); auspuffH += ((lauf ? grenze((T - 430)/650, .06f, 1) : 0) - auspuffH)*d/(lauf ? 14 : 55); }
  wandK += lauf ? -d*(.022f + .20f*mini(last, 1)) : d/150; wandK = grenze(wandK, 0, 1); static int uhr; if (++uhr >= 60) { uhr = 0; for (int k = 0; k < nR && !R[k].luft; k++) { f T = T0 + (R[k].Tw - T0)*(1 - .42f*wandK); for (int i = R[k].s; i < R[k].s + R[k].n; i++) Tw[i] = T; } }
  f rate = an ? .20f*auspuffH*(1 - auspuffH) : 3.2f*auspuffH*wurzel(auspuffH)*(ausT > 1); knZeit -= d*rate; // Abkühlendes Blech zieht sich zusammen und springt
  if (knZeit < 0) { knZeit = -ln(.5f + .4999f*zufall()); int k = tkN = (tkN + 1) % 3; f hz = 1800*ex(.62f + .62f*zufall()), w = 2*PI*hz/fs, q = ex(-.012f*w*(1 + zufall()*.4f)); tkA[k] = 2*q*cosinus(w); tkB[k] = -q*q; tkV[k] = w*(bike ? .013f : .0085f)*ex(.75f*glocke()); }
  // Anlasser: der Magnetschalter schlägt an, das Ritzel spurt ein; danach läuft er frei aus
  int al = anlasser > .02f; if (al != anlVor) { klackB += al ? .55f : .45f; if (al) { spurT = .034f; ruckIn += 1; } else ruckIn += .3f; anlVor = al; } if (spurT > 0 && (spurT -= d) <= 0) klackB += .8f; if (al && mA && mont[MO_ZAHN] > .5f) anlN += (310 - anlN)*d/.22f; else if (al) anlN = om*(bike && nz > 2 ? 21.f : 12.3f)/(2*PI); else anlN *= 1 - d/.26f; anlKraft += ((al ? anlasser : 0) - anlKraft)*d/.02f;
  // Getriebe: Klauen rasten ein, das Spiel im Antrieb schlägt beim Lastwechsel um
  if (gang != gangVor || (fahrt && !fahrVor)) { klackB += bike ? (fahrt && !fahrVor ? 1.5f : .8f) : .16f; gangVor = gang; } fahrVor = fahrt;
  if (fahrt && kupp > .4f) { f g = K(KUPP)*.03f, s = wellM > g ? 1 : wellM < -.6f*g ? -1 : 0; if (s != 0) { if (s*lastVor < 0) klackB += bike ? .40f : .14f; lastVor = s; } }
}
// Straße und Profil: Stollen schlagen im Takt auf, die Luft im Reifen schwingt mit, Pflaster und Schotter regen Reifen und Achse an
static void reifenTon(f *aus_, f v) {
  const int bel = (int)ein[P_BELAG]; const f um_ = tempo/(2*PI*K(RAD)); f y = 0, w = zufall();
  if (K(STOLLA) > 0 && um_*K(STOLLN) < .3f*fs) { f p_ = ordnung(pR, 3), q = ordnung(pR + .2f, 7), x = pR*K(STOLLN) + .35f*p_ + .22f*q; x -= boden(x); y += PASC(66)*K(STOLLA)*v*wurzel(v)*(sinus(x*2*PI) + .4f*sinus(x*4*PI)); } // ungleich lange Stollen verteilen den Ton auf ein Band
  { f h = w*v*(bel == 1 ? 2.2f : 1) , k = eigen(&kavX, &kavY, K(KAVF), .035f, h*.010f); y += k*PASC(74)*K(REIFA); nIV += so[T_REIFEN]*k*PASC(68); }
  if (bel == 1) y += PASC(70)*v*hisZ[0]; hisZ[0] += (w - hisZ[0])*.08f;
  if (bel == 2 || bel == 3) { stW -= tempo/fs; f st = 0; if (stW <= 0) { stW = bel == 2 ? .105f*(1 + .25f*zufall()) : .012f*-ln(.5f + .4999f*zufall()); st = (bel == 2 ? .9f : .22f)*(1 + .6f*zufall())*mini(1.6f, .25f + v); }
    static const f hzP[3] = { 78, 235, 640 }, hzS[3] = { 900, 2600, 5200 }; f s = 0; for (int k = 0; k < 3; k++) { f h = bel == 2 ? hzP[k] : hzS[k]; s += eigen(&stX_[k], &stY_[k], h, bel == 2 ? .16f : .10f, st*2*PI*h/fs*(k == 0 ? 1 : .7f)); } y += s*(bel == 2 ? PASC(88) : PASC(84)); nIV += so[T_REIFEN]*s*(bel == 2 ? .10f : .02f); }
  if (bel == 4) { hisZ[1] += (w - hisZ[1])*.25f; y += PASC(80)*v*v*(w - hisZ[1]); }
  *aus_ = y;
}
// Gummi klebt und reißt los, immer wieder: Das Quietschen ist die Scherschwingung der Stollen, angetrieben vom Gleiten
static void quietschen(void) {
  const int bel = (int)ein[P_BELAG]; const f laengs = betrag(gleit), quer = tempo > 3 ? stufe(aQuer/(K(GRIFFQ)*belagMu[bel < 0 || bel > 4 ? 0 : bel]), .80f, 1.10f)*tempo*.12f : 0, brems = tempo > 2 ? stufe(bremsW*K(BRKR)/(K(GRIFFQ)*belagMu[bel < 0 || bel > 4 ? 0 : bel]), .86f, 1.05f)*tempo*.10f : 0, vs = maxi(laengs*(laengs > .6f && betrag(schlupf) > .13f ? 1 : 0), maxi(quer, brems));
  const f ziel = vs > .35f ? K(QUIA)*(bel == 0 ? 1 : bel == 1 ? .8f : bel == 4 ? .16f : .05f)*stufe(vs, .35f, 3.2f) : 0; quietsch += (ziel - quietsch)*(ziel > quietsch ? 26 : 12)/fs; if (quietsch < 1e-4f && vs < .35f) return;
  static const f fk[3] = { 1, 1.115f, .82f }; f y = 0, n = zufall(); for (int k = 0; k < 3; k++) { quJ[k] += (zufall() - quJ[k])*.0022f; f h = K(QUIF)*fk[k]*(1 + 1.6f*quJ[k])*(1 - .10f*stufe(vs, 4, 22)); dreh(&quP[k], h); f x = quP[k]; y += (sinus(2*PI*x) + .55f*sinus(4*PI*x + .4f) + .35f*sinus(6*PI*x + 1) + .18f*sinus(8*PI*x))*(k ? .55f : 1)*(1 + 6*quJ[(k + 1) % 3]); }
  hisZ[0] += (n - hisZ[0])*.08f; f rauh = PASC(82)*mini(1.6f, vs*.12f)*(hisZ[0]*2.6f + (n - hisZ[0])*.18f); y = quietsch*PASC(96)*y + rauh*stufe(vs, .35f, 2)*(bel == 3 ? 1.6f : 1); y *= so[T_REIFEN]; if (laengs > quer && laengs > brems) nHeck += y; else { nVorn += y*.6f; nHeck += y*.4f; } nIV += y*.05f;
}
// Bremse: Beläge reiben, Löcher in der Scheibe brummen, bei leichtem Druck und kleinem Tempo gerät die Scheibe selbst in Schwingung und quietscht
static void bremsenTon(void) {
  if (bremsW < .02f || tempo < .02f) { brGate *= 1 - 20/fs; if (brGate < 1e-4f) return; }
  const f d = bremsW > .02f ? wurzel(mini(1, bremsW)) : 0, v = mini(tempo, 60), um_ = tempo/(2*PI*K(RAD)); f n = zufall(), y; brZ += (n - brZ)*.30f; y = PASC(K(BRART) > 2.5f ? 72 : 66)*d*mini(2.2f, v*.07f)*(brZ*1.6f + .3f*(n - brZ))*(1 + .22f*ordnung(pR, 1));
  if (K(BRLOCH) > 0 && um_*K(BRLOCH) < .3f*fs) y += PASC(K(BRART) == 2 ? 74 : 77)*d*mini(1.5f, v*.05f)*(ordnung(pR, K(BRLOCH)) + .35f*ordnung(pR, 2*K(BRLOCH)));
  static f wahl = .5f, wu; if ((wu -= 1/fs) < 0) { wu = .25f; wahl = zufall()*.5f + .5f; } f ziel = d > 0 && tempo > .25f ? K(BRQ)*stufe(tempo, .3f, 1.2f)*(1 - stufe(tempo, 7, 16))*(1 - stufe(bremsW, .45f, .9f))*(wahl < .25f + .75f*K(BRQ) ? 1 : .1f) : 0; brGate += (ziel - brGate)*7/fs;
  dreh(&brPh, K(BRF)*(1 + .004f*ordnung(pR, 2))); y += brGate*PASC(84)*(sinus(2*PI*brPh) + (K(BRF)*2 < .4f*fs ? .22f*sinus(4*PI*brPh) : 0))*(1 + .25f*ordnung(pR, 1));
  if (tempo < .5f && d > 0) { dreh(&ruP, 62 + 90*tempo); y += PASC(74)*d*stufe(tempo, .02f, .10f)*(1 - stufe(tempo, .25f, .5f))*(ruP - .5f)*2; } // kurz vor dem Stillstand knarzt es
  y *= so[T_BREMSE]; nVorn += y*.65f; nHeck += y*.35f; nIV += y*.045f;
}
// jeden Abtastwert
static void neben(void) {
  const f u_ = om/(2*PI); f w; nBlock = nVorn = nHeck = nIH = nIV = 0; const int bike = BIKE;
  if (!bike && u_ > 1) { dreh(&pG, u_*2.9f); f x = u_/25, g = aG*x/(1 + .7f*x*x)*(1 + .5f*luefN/42); if (u_*2.9f*36 < fs*.42f) { w = so[T_NEBEN]*g*ordnung(pG, 36); nBlock += w; nIV += w*.012f; } } // Lichtmaschine
  if (luefN > .5f) { f q = luefN/42, a = q*q*wurzel(q); dreh(&pL, luefN); f t = a*aLu*(ordnung(pL, 7) + .45f*ordnung(pL, 14) + .5f*ordnung(pL, 1)), n = zufall(), c1 = 2*PI*mini(2600, 1700*q)/fs; rL[0] += (n - rL[0])*c1; rL[1] += (rL[0] - rL[1])*c1; rL[2] += (rL[1] - rL[2])*.018f;
    w = so[T_NEBEN]*(t + (rL[1] - rL[2])*a*aLuR*5.5f*(1 + .18f*ordnung(pL, 7))); nBlock += w; nIV += w*.02f; }
  if (luftN > 2) { f q = luftN/235, n = zufall(); dreh(&pP, luftN); rP[0] += (n - rP[0])*.34f; rP[1] += (rP[0] - rP[1])*.34f; rP[2] += (rP[1] - rP[2])*.05f; w = so[T_NEBEN]*8*q*q*(aLuR*1.1f*(rP[1] - rP[2]) + aLu*(.30f*ordnung(pP, 1) + .22f*ordnung(pP, 2) + (luftN*11 < .4f*fs ? .28f*ordnung(pP, 11) : 0))); nBlock += w; nIV += w*.02f; }
  if (tankN > 1) { f q = tankN/92; dreh(&pT, tankN); w = so[T_EINSPR]*q*(aT[0]*ordnung(pT, 5) + aT[1]*ordnung(pT, 10) + aT[2]*ordnung(pT, 21) + aT[2]*ordnung(pT, 1)); if (bike) nBlock += w; else { nHeck += w; nIH += w*.10f; } }
  // Anlasser: Jeder Zahn des Ritzels schlägt in den Zahnkranz und lässt Glocke und Gehäuse klingen, umso härter, je mehr die Verdichtung bremst. Läuft der Motor dem Ritzel davon, hebt der Freilauf ab und es wird für einen Moment still
  if (anlN > .5f || anlKraft > .01f) { static const f zahn[11] = { .92f, 1.10f, .97f, 1.22f, .88f, 1.03f, 1.15f, .90f, 1.06f, .84f, 1.12f }, hz[8] = { 168, 282, 430, 760, 1180, 1850, 2750, 3900 }, st[8] = { 1.5f, 1.3f, 1, 1, .92f, .70f, .50f, .32f };
    dreh(&pA, anlN); int iz = (int)(pA*11); anlLast += (anlKraft*hoch(grenze((1 - om/K(ANLN))/.42f, .12f, 1.6f), .8f) - anlLast)*.004f; f L = anlLast, frei = anlKraft < .3f ? mini(1, anlN/60)*(1 - anlKraft/.3f) : 0, stoss_ = 0; huellA *= .9965f;
    if (iz != anlZ) { anlZ = iz; stoss_ = L*zahn[iz % 11]*(1 + .30f*zufall()); huellA = maxi(huellA, stoss_); }
    f s = 0, n = zufall(); for (int k = 0; k < 8; k++) { f h = hz[k]*(bike ? 1.35f : 1); s += st[k]*eigen(&anX[k], &anY[k], h, .075f, (stoss_ + .035f*huellA*n)*2*PI*h/fs); }
    anJ += (n - anJ)*.0004f; dreh(&pS, anlN*(bike ? 29.f : 37.f)*(1 + 1.1f*anJ)); f sing = ordnung(pS, 1) + .35f*ordnung(pS, 2) + .22f*ordnung(pA, 11); rA[0] += (n - rA[0])*.38f; rA[1] += (rA[0] - rA[1])*.05f; // Planetengetriebe singt, Kohlebürsten rauschen
    w = aAnl*(1 + .16f*ordnung(pA, 1))*(1.0f*s + sing*(.085f*L + .10f*frei) + (rA[0] - rA[1])*(.20f*L + .10f*frei + .12f*huellA)); if (bike) w *= .36f; else if (K(OFFEN) > .5f) w *= .45f; w *= so[T_ANLASS]; nBlock += w; nIV += w*.016f; }
  { f x = (gasM - ruM)*8e-7f*(1 - stufe(om, 60, 130))*stufe(om, .5f, 5)/maxi(VG*240, .3f); ruM += (gasM - ruM)*.002f; x += ruckIn*.006f; ruckIn = 0; static const f rw[2] = { 2*PI*13, 2*PI*47 }, rd[2] = { .30f, .16f }; f s = 0; for (int k = 0; k < 2; k++) { f w_ = rw[k]/fs; ruY[k] += w_*(x - ruX[k] - 2*rd[k]*ruY[k]); ruX[k] += w_*ruY[k]; s += (k ? 1.6f : 1)*ruY[k]; } s *= so[T_ANLASS]; nIV += s*RU_IN; nBlock += s*RU_AUS; } // Motor ruckt bei jeder Verdichtung in seinen Lagern, die Karosserie dröhnt mit
  { f s = 0, t = 0; static const f hb_[4] = { 340, 820, 1650, 3100 }, hi_[3] = { 900, 2300, 4700 }; for (int k = 0; k < 4; k++) s += eigen(&klX[k], &klY[k], hb_[k], .055f, klackB*(k == 1 ? .05f : .035f)); klackB = 0; s *= so[T_GETR]; nBlock += s*1.6f; nIV += s*.06f; for (int k = 0; k < 3; k++) t += eigen(&inX[k], &inY[k], hi_[k], .09f, klackI*.0045f); klackI = 0; nIV += t*so[T_NEBEN]; }
  { f s = 0; for (int k = 0; k < 3; k++) { f y = tkA[k]*tkX[k] + tkB[k]*tkY[k] + tkV[k]; tkV[k] = 0; tkY[k] = tkX[k]; tkX[k] = y; s += y; } s *= so[T_AUSPUFF]; if (qX[3] > .8f) nVorn += s; else nHeck += s; nIV += s*.012f; }
  // Fahren: Verzahnungen des Getriebes, Reifen und Fahrtwind an jeder Achse
  if (tempo > .3f) {
    const f abt = tempo/K(RAD)*K(IA)/(2*PI), nEin = abt*IG[(int)gang], lg = .20f + .8f*mini(1, betrag(wellM)/(.8f*K(KUPP))), v1 = grenze(nEin/90, 0, 1.4f); f zg = plan[K_Z1 + (int)gang - 1], gh = K(GETRH); dreh(&pZ[0], nEin); dreh(&pZ[1], abt/K(IA)*K(ACHSZ));
    w = lg*v1*((nEin*zg < .4f*fs ? K(GETRA)*aZ[0]*(ordnung(pZ[0], zg)*(1 + .25f*gh*ordnung(pZ[0], 1)) + (gh > 0 && nEin*zg*2 < .4f*fs ? .55f*gh*ordnung(pZ[0], 2*zg) : 0) + (gh > 0 && nEin*zg*3 < .4f*fs ? .28f*gh*ordnung(pZ[0], 3*zg) : 0)) : 0) + aZ[1]*(1 + .5f*gh)*ordnung(pZ[1], 1)*(1 + .1f*ordnung(pZ[1], .0769f))); w *= so[T_GETR]; if (bike) w *= .5f; if (qX[3] > .8f) nVorn += w; else nHeck += w; nIV += w*.07f;
    const f v = tempo/22.2f, a = v*wurzel(v)*hoch(v, .15f)*(bike ? 1.25f : 1.95f), wi = v*v*v*(bike ? .11f : .15f); dreh(&pR, tempo/(2*PI*K(RAD))); f rS = 0; reifenTon(&rS, v);
    for (int k = 0; k < 2; k++) { f *q = rR[k], n = zufall(); q[0] += (n - q[0])*.21f; q[1] += (q[0] - q[1])*.21f; q[2] += (q[1] - q[2])*.085f; q[3] += (q[1] - q[2] - q[3])*.45f; q[4] += (n - q[4])*.02f; q[5] += (q[4] - q[5])*.02f; f y = so[T_REIFEN]*(a*K(REIFA)*(1 + .09f*ordnung(pR + .37f*k, 1))*(q[3]*3.2f + q[5]*.10f) + rS*(k ? 1 : .7f)) + so[T_WIND]*wi*(q[5]*.7f + (q[1] - q[2])*.6f); if (k) nHeck += y; else nVorn += y; }
  }
  if (tempo > .02f || betrag(gleit) > .3f) { quietschen(); bremsenTon(); }
  // Trockene oder starre Kupplungsscheiben klappern, solange nichts sie zusammendrückt
  if (K(KUPPA) > 0 && om > 20) { static const f hk_[4] = { 1450, 2350, 3700, 5300 }; f st = 0; if ((kuZ -= 1/fs) < 0) { kuZ = .0045f*-ln(.5f + .4999f*zufall())*(100/maxi(om, 60) + .25f); st = (1 - kupp)*K(KUPPA)*(.6f + .5f*zufall())*(1 - .55f*stufe(om, 150, 500)); } f s = 0; for (int k = 0; k < 4; k++) s += eigen(&kuX[k], &kuY[k], hk_[k], .030f, st*2*PI*hk_[k]/fs*.8f); w = so[T_GETR]*s*PASC(87); nBlock += w; nIV += w*.02f; }
  // Freie Massenkräfte: was Gegengewichte nicht ausgleichen, schüttelt den Motor und lässt den Innenraum brummen
  { f a_ = theta*PI/180, x1 = K(UNW1)*om*om, x2 = K(UNW2)*om*om; fakF1 = x1*cosinus(a_); fakF2 = x2*cosinus(2*a_); f hz = om/(2*PI), b1 = hz*hz/(hz*hz + 900), b2 = hz*hz/(hz*hz + 225), l = 1/(1 + hz*hz*.00004f); w = so[T_KOLBEN]*(fakF1*b1 + fakF2*b2)*l*(bike ? 1 : 4.2e-5f); nIV += bike ? w*2e-5f : w; }
}
