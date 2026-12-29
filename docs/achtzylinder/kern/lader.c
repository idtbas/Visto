// ---------- Aufladung: 1 Schraubenkompressor am Riemen, 2 Turbolader mit Wastegate, Ladeluftkühler und Abblasventil ----------
static f lader, laderPh, laderPh2, laderPh3, laderPh4, // bis zu vier Lader, jeder läuft eine Spur anders
   mVd, psiL, verdP, abblas, bovA, bovM, pumpN, ldZ[8], riemen;
static void laderStart(void) { mVd = 0; bovA = bovM = pumpN = 0; psiL = .5f; lader = maxi(lader, 1200); wastegate = 0; wgI = 0; }
INL void rohrInBehaelter(int ro, int re, f pb, f Tb, f a, f g, f *dm, f *dh, f rl) { // rl: linearer Strömungswiderstand, etwa Kühlerlamellen, samt dem Nachgeben des Behälters im selben Schritt; a: Anteil der Rohrfläche
  Ende E = ende(ro, re); const f Z0 = E.Z; E.Z += rl; f mo, ar = E.A*a; if (E.P > pb) { f K_ = 2*E.r*ar*ar; mo = .5f*(-K_*E.Z + wurzel(K_*K_*E.Z*E.Z + 4*K_*(E.P - pb))); }
  else mo = -duese(&E, pb, Tb, ar, g);
  E.Z = Z0; const f cp = g/(g - 1)*RG; f h = rand_(ro, re, &E, mo, E.P - E.Z*mo, cp*Tb); *dm += mo; *dh += mo*(mo > 0 ? h : cp*Tb); }
INL void behaelter(f *M_, f *U_, f *P_, f *T_, f dm, f dh, f V, f g, f Tw_, f kw) { *M_ = maxi(*M_ + dt*dm, 1e-6f); *U_ += dt*dh; f T = *U_/(*M_*RG/(g - 1)); T += dt*kw*(Tw_ - T); T = grenze(T, 220, 1500); *T_ = T; *U_ = *M_*RG/(g - 1)*T; *P_ = *M_*RG*T/V; }
static void turbinen(void) { // Sammelstelle, dahinter die Turbine als Düse, der Arbeit entzogen wird; das Wastegate lässt Gas an ihr vorbei
  const f cp = GA/(GA - 1)*RG; f leist = 0; int n = 0;
  for (int b = 0; b < 4; b++) { if (tuE[b] < 0) continue; n++; f dm = 0, dh = 0; rohrInBehaelter(tuE[b], 1, tuP[b], tuT[b], .92f, GA, &dm, &dh, dt*GA*RG*tuT[b]/K(TUV));
    Ende E = ende(tuA[b], 0); const f aT = K(TUA), aO = K(TUA)*1.6f*wastegate, frei = K(WGOFFEN), aW = aO*(1 - frei), ar = mini(aT + aW, .9f*E.A); f Z0 = E.Z; E.Z += dt*GA*RG*tuT[b]/K(TUV); f mo = duese(&E, tuP[b], tuT[b], ar, GA), an = aT/(aT + aW), pv = grenze(E.P/tuP[b], .15f, 1), dT = mo > 0 ? tuT[b]*.70f*(1 - ex(.248f*ln(pv))) : 0;
    // Screamer Pipe: Bei offenem Wastegate bläst es ungedämpft ins Freie
    leist += mo*an*cp*dT; E.Z = Z0; if (frei > .5f && aO > 0 && tuP[b] > P0) { f pv0 = P0/tuP[b], mw = .8f*aO*tuP[b]/wurzel(RG*tuT[b])*(pv0 < .54f ? .673f : wurzel(maxi(0, 8.06f*(ex(1.5038f*ln(pv0)) - ex(1.7519f*ln(pv0)))))); dm -= mw; dh -= mw*cp*tuT[b]; scrM += mw; } f h = rand_(tuA[b], 0, &E, -mo, E.P + E.Z*mo, cp*(tuT[b] - dT*an)); dm -= mo; dh -= mo*(mo > 0 ? cp*tuT[b] : h);
    behaelter(&tuM[b], &tuU[b], &tuP[b], &tuT[b], dm, dh, K(TUV), GA, 800, .6f); }
  leist += ein[P_PRESSLUFT]*n*9000*(1 - lader/14000); lader = grenze(lader + dt*((leist - verdP)/(maxi(lader, 300)*K(JL)*n) - lader*(K(LAGERT) > .5f ? .022f : .05f) - 250*stufe(lader, 60, 400)*(K(LAGERT) > .5f ? .3f : 1)), 60, 24000);
}
static void verdichter(f *dmK, f *dhK) { // Kennfeld mit Pumpgrenze: Fällt die Strömung zu weit, bricht der Druck zusammen und die Luft schwingt zurück
  const f cpF = GF/(GF - 1)*RG, RV = K(RV), nT = K(NT); f dm = 0, dh = 0;
  const f rl = 5000/nT + dt*GF*RG*llT/llV; rohrInBehaelter(lad1, 1, llP, llT, .9f, GF, &dm, &dh, rl); rohrInBehaelter(lad2, 0, llP, llT, .9f, GF, &dm, &dh, rl);
  const f ueb = aufl == 3 ? grenze((llP - P0 - ein[P_DRUCK]*1e5f)*2e-5f, 0, 1) : 0; // Am Riemen gibt es kein Wastegate: Zu viel Druck lässt das Ventil ab
  // Abblasventil: öffnet, wenn die Drosselklappe zufällt und der Ladedruck nicht weiß wohin
  f zu = ein[P_VENTIL] < .5f && llP - plP > 3.0e4f && hatGas < .25f ? 1 : llP < P0 + 6e3f || hatGas > .3f ? 0 : bovA > .5f ? 1 : 0; zu = maxi(zu, ueb); bovA += (zu - bovA)*mini(1, dt*(zu > bovA ? 260 : 45)); bovM = 0;
  if (bovA > .01f && llP > P0) { f pv = P0/llP, fl = pv < .528f ? .684f : wurzel(maxi(0, 7*(ex(1.42857f*ln(pv)) - ex(1.71429f*ln(pv))))); bovM = bovA*4.5e-4f*wurzel(nT)*llP/wurzel(RG*llT)*fl; dm -= bovM; dh -= bovM*cpF*llT; }
  behaelter(&llM, &llU, &llP, &llT, dm, dh, llV, GF, 312, 9);
  Ende E1 = ende(rohrL, 1), E2 = ende(lad1, 0); f U_ = lader*RV, T1 = E1.p/(E1.r*RG), ph = mVd/nT/(E1.r*maxi(U_, 20)*4*RV*RV), x = (ph - .055f)/.165f, y = grenze((.040f - ph)/.055f, 0, 1.4f);
  f psi = .72f*(1 - (x > 0 ? x*x : 0) - .62f*y*y*(3 - 2*mini(y, 1))); if (psi < .05f) psi = .05f; psiL += (psi - psiL)*dt*220; psi = psiL;
  f hs = .74f*psi*U_*U_/(1005*T1), Pi = ex(3.5f*ln(1 + hs)), p1 = E1.P - E1.Z*mVd, p2 = E2.P + E2.Z*mVd; mVd = grenze(mVd + dt*.0040f*nT*(p1*Pi - p2), -.10f*nT, .5f*nT);
  f T2 = T1 + psi*U_*U_/1005; verdP = maxi(mVd, 0)*psi*U_*U_; rand_(rohrL, 1, &E1, mVd, maxi(E1.P - E1.Z*mVd, 3e4f), cpF*T2); rand_(lad1, 0, &E2, -mVd, E2.P + E2.Z*mVd, cpF*T2);
  pumpN += (y*stufe(U_, 90, 260) - pumpN)*dt*300; laderPh += lader*dt; if (laderPh > 2*PI*64) laderPh -= 2*PI*64; laderPh2 += lader*1.013f*dt; if (laderPh2 > 2*PI*64) laderPh2 -= 2*PI*64;
  if (nT > 2.5f) { laderPh3 += lader*.991f*dt; if (laderPh3 > 2*PI*64) laderPh3 -= 2*PI*64; laderPh4 += lader*1.024f*dt; if (laderPh4 > 2*PI*64) laderPh4 -= 2*PI*64; }
}
static void kompressor(f d2, f h2, f *dmP, f *dhP) { // verdrängt je Umdrehung ein festes Volumen; die Kammern schieben stoßweise aus, das ist das Jaulen
  const f cpF = GF/(GF - 1)*RG; laderPh += om*K(KOMPO)*dt; if (laderPh > 2*PI*16) laderPh -= 2*PI*16; f fr = om*K(KOMPO)/(2*PI), we = fr < .4f*fs ? sinus(laderPh) : 0, w2 = fr < .2f*fs ? sinus(2*laderPh + .6f) : 0; const f roots = K(LADEART);
  f Vd = VG*.5f*(1 + ein[P_DRUCK]*.95f)/.92f, pr = grenze(plP/maxi(llP, 5e3f), .5f, 4), ev = maxi(0, .97f - .04f*(pr - 1) - (pr > 1 ? (pr - 1)*14/(om + 20) : 0)), m1 = maxi(0, llP/(RG*llT)*Vd*om/(2*PI)*ev*(1 + (.20f + .16f*roots)*we + (.07f + .06f*roots)*w2));
  f by = 9e-4f*lA*maxi(1 - stufe(hatGas, .12f, .5f), grenze((plP - P0)*2e-5f - 2*(1.3f*ein[P_DRUCK] + .05f), 0, 1)), // Umluftklappe: im Teillastbereich offen, bei zu viel Druck Überdruckventil
    dp_ = llP - plP, mB = (dp_ > 0 ? 1 : -1)*by*wurzel(2*(dp_ > 0 ? llP/(RG*llT) : plP/(RG*plT))*betrag(dp_)), Tb = mB > 0 ? llT : plT, T2 = llT*(1 + (pr > 1 ? (ex(.2857f*ln(pr)) - 1)/(.62f - .12f*roots) : 0));
  mB = grenze(mB, -.2f*plM/(dt*400), .2f*llM/(dt*400));
  *dmP += m1 + mB; *dhP += m1*cpF*T2 + mB*cpF*Tb; behaelter(&llM, &llU, &llP, &llT, d2 - m1 - mB, h2 - m1*cpF*llT - mB*cpF*Tb, llV, GF, 300, 3);
  riemen = maxi(plP - llP, 0); ladM += (riemen*Vd/(2*PI)/(.84f - .20f*roots) + 2.5f*lA - ladM)*dt*400; lader = om*K(KOMPO)/4;
}
static void laderTon(f *saug, f *block) { // Schall am Gehäuse und in der Ansaugung, Pa in 1 m
  f n = zufall(); ldZ[0] += (n - ldZ[0])*.62f; ldZ[1] += (ldZ[0] - ldZ[1])*.10f; n = ldZ[0] - ldZ[1];
  const f s_ = so[T_LADER]; if (aufl == 1) { f x = om/628, d = riemen*1e-5f, fr = om*K(KOMPO)/(2*PI); if (fr > .42f*fs) return; f g = s_*(1 + .5f*K(LADEART))*(.03f + .42f*d)*x*wurzel(x), to = sinus(laderPh) + (fr < .2f*fs ? .45f*sinus(2*laderPh + .4f) : 0) + (fr < .14f*fs ? .22f*sinus(3*laderPh + 1.1f) : 0); to *= 1 + .16f*sinus(laderPh*.125f) + .10f*sinus(laderPh*.25f + .9f);
    *block += g*to + .05f*g*n; *saug += .55f*g*to; return; }
  f U_ = lader*K(RV), x = U_/400, x2 = x*x, w1 = laderPh, w2 = laderPh2, un = (K(LAGERT) > .5f ? .35f : 1)*.012f*(sinus(w1) + (K(NT) > 1.5f ? .8f*sinus(w2) : 0)) + .004f*sinus(2*w1 + 1), sb = K(SCHAUF), sch = lader*sb < PI*fs*.92f ? x*(K(NT) > 2.5f ? .006f : .014f)*(sinus(sb*w1 + .3f*sinus(w1)) + (K(NT) > 1.5f ? .8f*sinus(sb*w2) : 0) + (K(NT) > 2.5f ? .7f*sinus(sb*laderPh3) + .7f*sinus(sb*laderPh4) : 0)) : 0;
  f fl = maxi(mVd, 0)/(.2f*K(NT)), rs = n*x2*(.018f*fl + .32f*pumpN); ldZ[2] += (rs - ldZ[2])*.35f; f to = x2*(un + sch*(.4f + .6f*fl)); *saug += s_*(to*1.6f + ldZ[2]); *block += s_*(to + .3f*ldZ[2]);
  if (K(WGOFFEN) > .5f) { f q = scrM/teil; scrM = 0; scrQ[0] += (q - scrQ[0])*.35f; f dq = (scrQ[0] - scrQ[1])*fs; scrQ[1] = scrQ[0]; *block += s_*(grenze(dq*.16f, -60, 60) + 26*scrQ[0]*n); } else scrM = 0;
  ldZ[3] += (bovM - ldZ[3])*.03f; f bl = ldZ[3], dbl = (ldZ[3] - ldZ[4])*fs/(4*PI); ldZ[4] = ldZ[3]; n = zufall(); ldZ[5] += (n - ldZ[5])*.70f; ldZ[6] += (ldZ[5] - ldZ[6])*.16f; ldZ[7] += ((ldZ[5] - ldZ[6]) - ldZ[7])*(.25f + .5f*mini(1, bl/.12f)); // Pschhh: Strahl aus dem Ventil, wird mit fallendem Druck dumpfer
  *block += s_*K(BOVART)*(22*bl*ldZ[7] + .8f*grenze(dbl, -3, 3)); abblas = bl;
}
