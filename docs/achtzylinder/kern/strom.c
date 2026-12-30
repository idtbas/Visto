// ---------- Elektrischer Antrieb: Akku, Wechselrichter, eine oder zwei Drehfeldmaschinen, Getriebe mit fester Übersetzung ----------
// Der Klang entsteht wie beim Verbrenner aus der Rechnung: Der Wechselrichter schaltet die Zwischenkreisspannung mit 192000 Schritten je Sekunde auf die drei Wicklungen, daraus folgen Ströme,
// aus Strömen und Magneten die Flussdichte an jedem Statorzahn, daraus nach Maxwell die Zugkraft. Die Kräfte lassen Statorring und Gehäuse schwingen. Dazu kommen Zahneingriffe, Lager, Pumpen und Schütze.
// Maße in Anlehnung an veröffentlichte Zerlegungen (54 Nuten, 6 Pole, Zähne 31/81 und 24/83). Eigenschwingungen, Dämpfung und Schallpegel sind Annahmen in üblicher Größe.
enum { E_P, E_NUT, E_PSI, E_LD, E_LQ, E_SAT, E_RS, E_IMAX, E_MMAX, E_PMAX, E_ART, E_BOG, E_SCHR, E_RI, E_LA, E_BM, E_BA, E_RR, E_LM, E_STAB, E_J, E_Z1, E_Z2, E_Z3, E_Z4, E_RING, E_SCHLITZ, E_NMAX, E_WERTE }; // je Maschine, Reihenfolge wie MASCHINE in js/strom.js
enum { F_ANZ, F_ZELLEN, F_KAP, F_RIB, F_PAKKU, F_PLAD, F_TOT, F_GUETE, F_SPIEL, F_STEIF, F_GEHM, F_GEHD, F_KUEHL, F_CHEMIE, F_ZWK, F_KAPSEL, F_LAGERG, F_WASSER, F_OEL, F_STROMV, F_HEIZ }; // gemeinsam
#define FW(x) plan[K_ZYL + 2*E_WERTE + F_##x]
enum { MA_IPM, MA_ASM, MA_SPM, MA_REL }; // Dauermagnete im Blech, Kurzschlussläufer, Magnete auf dem Läufer, reine Reluktanz
// Was fehlt oder falsch steckt; Nummern wie ME in js/strommontage.js
enum { ME_U, ME_V, ME_W, ME_TAUSCH, ME_LAGEG, ME_PILOT, ME_SICHER, ME_SCHUETZ, ME_KOND, ME_GATE, ME_HIRN, ME_PUMPE, ME_WASSER, ME_LUEFTER, ME_OELP, ME_OEL, ME_ROTOR, ME_LAGER, ME_ZWISCHEN, ME_DIFF, ME_WELLEL, ME_WELLER, ME_LOSE, ME_HALTER, ME_BREMSE, ME_PEDAL, ME_AKKU12, ME_MODUL, ME_STATOR, ME_UNWUCHT, ME_FUEHLER, ME_ZWEITER, ME_DECKEL, ME_MAGNET };
#define OS_ 4
#define NTAB 512
#define NZM 36
typedef struct { const f *q; f satt; int nz_, stab; f la, lb, ra, rb, ia, ib, id, iq, the, thr, om, radV, well, wellM, ud, uq, Iud, Iuq, fw, soll, ist, M, wE, wr, duty[3], strom[3], T, kM, mxT, tief, unw; f br[NTAB + 1], lam[NTAB + 1], wf[3][NZM]; f cT[NZM], sT[NZM]; f gleit, schl, F; int an; } Masch;
static Masch me[2];
static int eBereit, eFehler, eSchuetz; static f eT, uZk, iAkku, eSoc, uSoc, uRc, tEntl, traeg, traegF, fTakt, Twi[2], Tro[2], Tum, Twas, Takk, Tgetr, eWh, eZurueck, eWeg, pMech, pVerl, nPumpe, nOelp, nLuefter, eSing, avasA, avasP[5], haltA, hAkku, eBremsReg, ueberI;
static f eKnall, eKlackN, eAmp, trocken, eLadeA; static int eReku, eLaedt; // Schläge von Schützen und Zahnspiel
#define NG 44
static f gA[2][NG], gB[2][NG], gX[2][NG], gY[2][NG], gW[2][5][NG], gR[2][NG]; // Eigenschwingungen: Ring, Ringform 2p, danach das Gehäuse. Kopplung an Atemkraft, Drehmoment, zwei Eingriffe, Lager
static f rF[2][3][2]; static f eH[2][5][32], hH[32]; static int hI; 
#define EMO(k) mont[ME_##k]
INL f tab(const f *t, f th) { f x = th*(NTAB/(2*PI)); x -= NTAB*boden(x*(1.f/NTAB)); int i = (int)x; f a = x - i; return t[i] + (t[i+1] - t[i])*a; }
static void glatt(f *t, f breite) { // gleitendes Mittel über einen elektrischen Winkel: Zahnbreite und Schrägung
  static f h[NTAB]; int n = (int)(breite*NTAB/(2*PI) + .5f); if (n < 2) return; for (int i = 0; i < NTAB; i++) { f s = 0; for (int k = 0; k < n; k++) s += t[(i + k - n/2 + NTAB) & (NTAB - 1)]; h[i] = s/n; } for (int i = 0; i < NTAB; i++) t[i] = h[i]; t[NTAB] = t[0]; }
static void maschBau(int k) {
  Masch *m = &me[k]; const f *q = m->q = plan + K_ZYL + E_WERTE*k; if (q[E_P] < 1) return; int nz1 = m->nz_ = (int)(q[E_NUT]/q[E_P] + .5f); if (nz1 > NZM) nz1 = m->nz_ = NZM; m->stab = (int)q[E_STAB]; const f teilung = 2*PI/nz1, art = q[E_ART];
  for (int i = 0; i <= NTAB; i++) { f th = 2*PI*i/NTAB, c = cosinus(th), w = q[E_BOG]*PI/2, b = 0; // Feld des Läufers über einer Polteilung: über dem Magnetbogen fast eben, dazwischen Lücke
    f a = th > PI ? 2*PI - th : th; if (art == MA_IPM || art == MA_SPM) { f r_ = art == MA_IPM ? .30f : .12f; if (a < PI/2) b = 1 - stufe(a, w - r_, w + r_*.5f); else b = -(1 - stufe(PI - a, w - r_, w + r_*.5f)); if (art == MA_IPM) b *= .86f + .14f*betrag(c); }
    m->br[i] = b; f kap = art == MA_ASM ? 1 : q[E_LD]/maxi(q[E_LQ], 1e-7f); m->lam[i] = art == MA_ASM ? 1 : .5f*(1 + kap) - .5f*(1 - kap)*cosinus(2*th); }
  { f a1 = 0; for (int i = 0; i < NTAB; i++) a1 += m->br[i]*cosinus(2*PI*i/NTAB); a1 *= 2.f/NTAB; if (a1 > .01f) for (int i = 0; i <= NTAB; i++) m->br[i] *= q[E_BM]/a1; } glatt(m->br, teilung*.72f); glatt(m->br, teilung*q[E_SCHR]); glatt(m->lam, teilung*.72f); glatt(m->lam, teilung*q[E_SCHR]);
  for (int z = 0; z < nz1; z++) { m->cT[z] = cosinus(teilung*z*2); m->sT[z] = sinus(teilung*z*2); for (int ph = 0; ph < 3; ph++) { f th = teilung*(z + .5f) - 2*PI/3*ph, a = th - 2*PI*boden(th/(2*PI)); a = a > PI ? 2*PI - a : a; f halb = PI/6; m->wf[ph][z] = a < PI/2 - halb ? 1 : a > PI/2 + halb ? -1 : (PI/2 - a)/halb; } } // Felderregung eines Strangs: Treppe über die Nuten
  { f s = 0; for (int z = 0; z < nz1; z++) s += m->wf[0][z]*cosinus(teilung*(z + .5f)); s *= 2.f/nz1; for (int ph = 0; ph < 3; ph++) for (int z = 0; z < nz1; z++) m->wf[ph][z] *= 1/(1.5f*s); }
  // Maßstab des Tangentialzugs: Er soll im Mittel dasselbe Drehmoment ergeben wie Fluss mal Strom
  m->kM = 0; if (q[E_PSI] > 1e-4f) { f su = 0; for (int i = 0; i < 24; i++) { f t0 = teilung*i/24, I[3]; for (int ph = 0; ph < 3; ph++) I[ph] = -100*sinus(t0 - 2*PI/3*ph); f v = 0; for (int z = 0; z < nz1; z++) { int y = (z + 1)%nz1; f d = 0; for (int ph = 0; ph < 3; ph++) d += (m->wf[ph][y] - m->wf[ph][z])*I[ph]; v += tab(m->br, teilung*(z + 1) - t0)*d; } su += v/24; } if (betrag(su) > 1e-3f) m->kM = 1.5f*q[E_P]*q[E_PSI]*100/su; }
}
static void resoBau(void) {
  zufallsstand = 6402373u; for (int k = 0; k < 2; k++) { const f *q = me[k].q; f ring = q ? maxi(q[E_RING], 800) : 5600;
    for (int i = 0; i < NG; i++) { f h0 = i == 0 ? ring : i == 1 ? ring*1.62f : 210*hoch(1.095f, i - 2)*FW(GEHM)*(1 + .03f*zufall()); h0 = mini(h0, .42f*fs); f d = (i < 2 ? .022f : .020f + .014f*(zufall()*.5f + .5f))*FW(GEHD), w = 2*PI*h0/fs, a = ex(-d*w), ma = i == 0 ? 34 : i == 1 ? 60 : 15 + 5*zufall(); gA[k][i] = 2*a*cosinus(w); gB[k][i] = -a*a;
      f ab = mini(1, h0/900); gR[k][i] = 1.2f/(4*PI)*(i < 2 ? .16f : .22f*(.55f + .45f*zufall()))*ab/ma; /* Abstrahlung: Beschleunigung mal wirksame Fläche */
      gW[k][0][i] = i == 0 ? 1 : i == 1 ? 0 : .05f*zufall(); gW[k][1][i] = i < 2 ? 0 : (1.2f*zufall())*mini(1, 700/h0 + .25f); gW[k][2][i] = i == 0 ? .05f : i == 1 ? .08f : .6f*zufall(); gW[k][3][i] = i < 2 ? .03f : .7f*zufall(); gW[k][4][i] = i < 2 ? .1f : .6f*zufall(); } }
  f s = 0; for (int i = 0; i < 32; i++) { f x = (i - 15.5f)/OS_*.86f, h = sinus(PI*x)/(PI*x), w = .42f - .5f*cosinus(2*PI*(i + .5f)/32) + .08f*cosinus(4*PI*(i + .5f)/32); hH[i] = h*w; s += hH[i]; } for (int i = 0; i < 32; i++) hH[i] /= s;
}
// Akku: Leerlaufspannung einer Zelle über dem Ladestand
static f zellU(f s) { s = grenze(s, 0, 1); if (FW(CHEMIE) > .5f) return 2.9f + .32f*(1 - ex(-s*22)) + .10f*s + .22f*ex((s - 1)*28); return 3.0f + .52f*(1 - ex(-s*14)) + .55f*s + .11f*s*s*s; }

// ---------- 192000-mal je Sekunde: Schalter, Ströme, Zahnkräfte ----------
#define STRANG(m, a, b, o) { (o)[0] = (a); (o)[1] = -.5f*(a) + .8660254f*(b); (o)[2] = -.5f*(a) - .8660254f*(b); }
static f motStrom[2];
static void maschine(int k, f d, f c0, f c1, f *aus5) {
  Masch *m = &me[k]; const f *q = m->q, p_ = q[E_P]; f u[3], I[3]; STRANG(m, m->ia, m->ib, I); const int an = eBereit && m->an; f tot = FW(TOT)*1e-6f*fTakt;
  // Brücke: Anteil dieses Schritts, in dem der obere Schalter leitet; die Totzeit nimmt je nach Stromrichtung etwas weg
  f id_ = 0; for (int ph = 0; ph < 3; ph++) { f x = an ? grenze(m->duty[ph] - tot*(I[ph] > 0 ? 1 : -1)*mini(1, betrag(I[ph])*.2f), 0, 1) : .5f; f a = .5f - .5f*x, b = .5f + .5f*x, h = maxi(0, mini(b, c1) - maxi(a, c0)); u[ph] = c1 > c0 ? h/(c1 - c0) : x; }
  if (an && EMO(GATE) > .5f && !k) u[0] = I[0] > 0 ? 0 : u[0]; // ein Schalter tot: Der Strang kann nur noch in eine Richtung ziehen
  int o1 = 1, o2 = 2; if (EMO(TAUSCH) > .5f && !k) { o1 = 2; o2 = 1; } f uu = u[0], uv = u[o1], uw = u[o2]; for (int ph = 0; ph < 3; ph++) { int e_ = ph == 0 ? 0 : ph == 1 ? o1 : o2; id_ += u[e_]*I[ph]; } motStrom[k] = an ? id_ : 0;
  f mi = (uu + uv + uw)/3, ua = (uu - mi)*uZk, ub = (uv - uw)*uZk*.57735f, Rs = q[E_RS]*(1 + .0039f*(Twi[k] - 20)); if (!an) { ua = ub = 0; }
  f vA = ua - Rs*m->ia, vB = ub - Rs*m->ib; f offen = !an ? 1 : 0; if (!k && (EMO(U) > .5f || EMO(V) > .5f || EMO(W) > .5f)) { const f Rg = 3.0f; f z[3] = { EMO(U) > .5f ? Rg*I[0] : 0, EMO(V) > .5f ? Rg*I[1] : 0, EMO(W) > .5f ? Rg*I[2] : 0 }, s = (z[0] + z[1] + z[2])/3; vA -= z[0] - s; vB -= (z[1] - z[2])*.57735f; }
  m->thr += m->om*d; if (m->thr > 2*PI) m->thr -= 2*PI; if (m->thr < 0) m->thr += 2*PI; f er = p_*m->thr, M_, br1 = 0, brW = 0; const f art = q[E_ART];
  if (EMO(ROTOR) > .5f && !k) { m->la = m->ia*4e-5f; m->lb = m->ib*4e-5f; }
  if (art == MA_ASM) { const f Ls = q[E_LQ], Lr = Ls*1.01f, Lm = q[E_LM], D_ = Ls*Lr - Lm*Lm; f s = sinus(er), c = cosinus(er); // Läuferfluss dreht im Läufer mit, das hält die Rechnung ruhig
    if (offen > .5f) { m->la *= 1 - d*400; m->lb *= 1 - d*400; m->ra *= 1 - d*8; m->rb *= 1 - d*8; } f ra = m->ra*c - m->rb*s, rb = m->ra*s + m->rb*c; m->la += d*vA; m->lb += d*vB; if (offen > .5f) { m->ia = m->ib = 0; m->la = Lm/Lr*ra; m->lb = Lm/Lr*rb; } else { m->ia = (Lr*m->la - Lm*ra)/D_; m->ib = (Lr*m->lb - Lm*rb)/D_; }
    f ja = (Ls*ra - Lm*m->la)/D_, jb = (Ls*rb - Lm*m->lb)/D_, Rr = q[E_RR]*(1 + .0039f*(Tro[k] - 20)); if (offen > .5f) ja = ra/Lr, jb = rb/Lr; f da = -Rr*ja*d, db = -Rr*jb*d; m->ra += da*c + db*s; m->rb += -da*s + db*c; M_ = 1.5f*p_*(m->la*m->ib - m->lb*m->ia); f fl = wurzel(ra*ra + rb*rb) + 1e-6f; m->the = fl > .002f ? winkel(rb, ra)*PI/180 : er; c = fl > .002f ? ra/fl : cosinus(er); s = fl > .002f ? rb/fl : sinus(er); m->id = m->ia*c + m->ib*s; m->iq = -m->ia*s + m->ib*c; br1 = fl*q[E_BM]/maxi(q[E_PSI], .01f); brW = m->the; m->tief = fl;
  } else { f s = sinus(er), c = cosinus(er); m->the = er; const f psi = q[E_PSI]*(1 - .0011f*(Tro[k] - 20))*(1 - .5f*EMO(MAGNET)*(k ? 0 : 1)); const f s6 = 2*s*c, c6 = c*c - s*s, s6_ = s6*(4*c6*c6 - 1), c6_ = c6*(4*c6*c6 - 3); f pd = psi*(1 + .010f*c6_), pq = psi*.014f*s6_; // sechste Ordnung im Fluss: fünfte und siebte Oberwelle der Gegenspannung
    f ld, lq; if (offen > .5f || (EMO(STATOR) > .5f && !k)) { m->id = m->iq = 0; m->la = pd*c - pq*s; m->lb = pd*s + pq*c; f gu = wurzel(3.f)*psi*betrag(m->om)*p_; if (eSchuetz > 2 && gu > uZk && eFehler < 2) { m->iq = -(gu - uZk)*2.f*(m->om > 0 ? 1 : -1); } m->ia = -m->iq*s; m->ib = m->iq*c; ld = pd; lq = pq; }
    else { m->la += d*vA; m->lb += d*vB; ld = m->la*c + m->lb*s; lq = -m->la*s + m->lb*c; const f x = lq/(q[E_LQ]*q[E_SAT]); m->id = (ld - pd)/q[E_LD]; m->iq = (lq - pq)/q[E_LQ]*(1 + x*x); m->ia = m->id*c - m->iq*s; m->ib = m->id*s + m->iq*c; }
    M_ = EMO(ROTOR) > .5f && !k ? 0 : 1.5f*p_*(ld*m->iq - lq*m->id); }
  STRANG(m, m->ia, m->ib, I); for (int ph = 0; ph < 3; ph++) m->strom[ph] = I[ph];
  // Luftspalt: Flussdichte an jedem Zahn eines Polpaars, daraus Radialkraft und Tangentialzug
  const int n = m->nz_; const f te = 2*PI/n, BA = q[E_BA]*m->satt, sl = q[E_SCHLITZ]; f F0 = 0, Fc = 0, Fs = 0, T_ = 0, bv = 0, fv = 0, b0 = 0, f0 = 0; const f ro = EMO(ROTOR) > .5f && !k ? 0 : 1;
  for (int z = 0; z < n; z++) { f w = te*(z + .5f), fm = m->wf[0][z]*I[0] + m->wf[1][z]*I[1] + m->wf[2][z]*I[2], b;
    if (art == MA_ASM) { f r_ = 1 + sl*cosinus(m->stab*(w - er)); b = r_*(br1*cosinus(w - brW) + BA*.35f*(fm - (m->ia*cosinus(w) + m->ib*sinus(w)))); } else b = ro*tab(m->br, w - er) + BA*fm*(ro > 0 ? tab(m->lam, w - er) : .15f);
    f s2 = b*b; F0 += s2; Fc += s2*m->cT[z]; Fs += s2*m->sT[z]; if (z) T_ += (b + bv)*(fm - fv); else { b0 = b; f0 = fm; } bv = b; fv = fm; } T_ = .5f*(T_ + (b0 + bv)*(f0 - fv));
  const f A_ = 3.9789e5f*2*PI*q[E_RI]*q[E_LA]/n; // 1/(2 mu0) mal Zahnfläche, über alle Polpaare
  f Tr = m->kM != 0 ? m->kM*T_ : M_; aus5[0] = F0*A_; aus5[1] = Fc*A_; aus5[2] = Fs*A_; aus5[3] = Tr; aus5[4] = I[0]; m->M += (M_ - m->M)*mini(1, d*3000); m->T = M_;
}

static f lqVon(const f *q, f iq) { f y = betrag(iq)/q[E_SAT], x = y/(1 + .6f*y); for (int i = 0; i < 3; i++) x -= (x + x*x*x - y)/(1 + 3*x*x); return y > 1e-4f ? q[E_LQ]*x/y : q[E_LQ]; } // Längs der Pole ist viel Eisen: Es sättigt, die Induktivität sinkt mit dem Strom

// ---------- einmal je Taktperiode: Regler und Zeiger ----------
#define STREU .125f // Streuung des Kurzschlussläufers, passend zu Lm = 0,94 Ls
static void regler(int k, f Tp) {
  Masch *m = &me[k]; const f *q = m->q, p_ = q[E_P]; m->satt = q[E_ART] == MA_ASM ? 1 : lqVon(q, m->iq)/q[E_LQ]; const f umax = uZk*.57735f*(ein[P_KNALL] > 1.5f && ein[P_KNALL] < 2.5f ? 1.10f : .985f), we = p_*m->om; const int asm_ = q[E_ART] == MA_ASM;
  f id_ = 0, iq_ = 0, M_ = m->soll; f imax = q[E_IMAX];
  if (asm_) { const f Lm = q[E_LM], Lr = q[E_LQ]*1.01f, nenn = q[E_PSI], fl = mini(nenn, .93f*umax/maxi(betrag(we), 1)); id_ = fl/Lm*mini(1, .18f + betrag(M_)/(.35f*q[E_MMAX] + 1)); if (betrag(M_) < .5f && betrag(m->om) < 1) id_ *= .0f; iq_ = M_*Lr/(1.5f*p_*Lm*maxi(m->tief, .012f)); iq_ = grenze(iq_, -wurzel(maxi(0, imax*imax - id_*id_)), wurzel(maxi(0, imax*imax - id_*id_))); f lim = .92f*umax/maxi(betrag(we)*q[E_LQ]*STREU, 1e-3f); iq_ = grenze(iq_, -lim, lim); }
  else { const f psi = q[E_PSI]*(1 - .0011f*(Tro[k] - 20)), Ld = q[E_LD]; f v = betrag(M_), is = v/(1.5f*p_*maxi(psi, .02f)), Lq = q[E_LQ]; // Strom je Drehmoment möglichst klein: beste Aufteilung zwischen Magnet- und Reluktanzmoment
    for (int i = 0; i < 5; i++) { f dl = maxi(Lq - Ld, 1e-7f); id_ = q[E_ART] == MA_SPM ? 0 : (psi - wurzel(psi*psi + 8*dl*dl*is*is))/(4*dl); if (q[E_ART] == MA_REL) id_ = -is*.62f; iq_ = wurzel(maxi(0, is*is - id_*id_)); Lq = lqVon(q, iq_); f Mi = 1.5f*p_*(psi*iq_ + (Ld - Lq)*id_*iq_); is *= Mi > 1e-3f ? grenze(1 + .8f*(v/Mi - 1), .5f, 1.8f) : 1; is = mini(is, imax); }
    if (v < .02f) id_ = iq_ = 0; if (M_ < 0) iq_ = -iq_;
    const f imn = q[E_ART] == MA_REL ? imax*.97f : mini(imax*.97f, psi/Ld*.97f); { f us = wurzel(m->ud*m->ud + m->uq*m->uq); f fe = (.955f*umax - us)/umax; m->fw = grenze(m->fw + fe*Tp*imax*(fe < 0 ? 90 : 25), -imn, 0); } id_ = maxi(id_ + m->fw, -imn); f r_ = wurzel(maxi(0, imax*imax - id_*id_)); iq_ = grenze(iq_, -r_, r_); if (m->fw < -1) { f x = iq_; for (int i = 0; i < 4; i++) { f mI = 1.5f*p_*(psi + (Ld - lqVon(q, x))*id_); x += (grenze(M_/maxi(mI, .05f), -r_, r_) - x)*.6f; } if (betrag(x) < betrag(iq_)) iq_ = x; m->fw = maxi(m->fw, m->id - 90); } }
  if (ein[P_ORGEL] > .5f && !asm_) { id_ = iq_ = 0; }
  { f wb = mini(2*PI*1100.f, .55f/Tp), Kd = wb*q[asm_ ? E_LQ : E_LD]*(asm_ ? STREU : 1), xs = m->satt < .999f ? 1/m->satt - 1 : 0 /* x*x der Sättigung */, Kq = wb*q[E_LQ]*(asm_ ? STREU : 1/(1 + 3*xs)), ed = id_ - m->id, eq = iq_ - m->iq; f Lqs = lqVon(q, m->iq), ldE = asm_ ? 0 : q[E_PSI] + q[E_LD]*m->id, lqE = asm_ ? 0 : Lqs*m->iq; f ffd = -we*lqE, ffq = we*ldE; if (asm_) { f ws = we + (m->tief > .004f ? grenze(q[E_RR]*q[E_LM]/(q[E_LQ]*1.01f)*m->iq/m->tief, -600, 600) : 0); m->wE = ws; ffd = -ws*q[E_LQ]*STREU*m->iq; ffq = ws*(q[E_LQ]*STREU*m->id + m->tief*.97f); } else m->wE = we;
    f ud = Kd*ed + m->Iud + ffd, uq = Kq*eq + m->Iuq + ffq;
    if (ein[P_ORGEL] > .5f && !asm_ && !k) { static f ph; f h = ein[P_PRUEFN]; ph += h*Tp; ph -= boden(ph); f a = ph*2*PI, Ia = mini(imax*.45f, 330*hoch(330/maxi(h, 60), .9f))*eSing; ud = Ia*(2*PI*h*q[E_LD]*cosinus(a) + q[E_RS]*sinus(a)) + Ia*.45f*4*PI*h*q[E_LD]*cosinus(2*a + .4f) + Ia*.22f*6*PI*h*q[E_LD]*cosinus(3*a + 1.1f); uq = 0; m->Iud = m->Iuq = 0; } // Der Motor singt: Wechselstrom genau in Richtung der Magnete gibt Kraft, aber kein Drehmoment
    f us = wurzel(ud*ud + uq*uq), g = us > umax ? umax/us : 1; if (g < 1) { f q2 = umax*umax - ud*ud; if (betrag(ud) > umax*.98f) { ud = ud > 0 ? umax*.98f : -umax*.98f; q2 = umax*umax - ud*ud; } uq = uq > 0 ? wurzel(maxi(0, q2)) : -wurzel(maxi(0, q2)); } else { m->Iud += ed*Kd*mini(1, Tp*260); m->Iuq += eq*Kq*mini(1, Tp*260); } m->Iud = grenze(m->Iud, -.5f*umax, .5f*umax); m->Iuq = grenze(m->Iuq, -.5f*umax, .5f*umax); m->ud = ud; m->uq = uq;
    if (!k && EMO(LAGEG) > .5f) { ud = uq = 0; }
    f a = m->the + m->wE*Tp*.5f, s = sinus(a), c = cosinus(a), ua = ud*c - uq*s, ub = ud*s + uq*c, x[3]; STRANG(m, ua, ub, x); f hi = maxi(x[0], maxi(x[1], x[2])), lo = mini(x[0], mini(x[1], x[2])), v0 = -.5f*(hi + lo), in = 1/maxi(uZk, 20); for (int ph = 0; ph < 3; ph++) m->duty[ph] = grenze(.5f + (x[ph] + v0)*in, 0, 1); }
}
static const f LEITER[13] = { 293.7f, 329.6f, 349.2f, 392.0f, 440.0f, 466.2f, 523.3f, 587.3f, 659.3f, 698.5f, 784.0f, 880.0f, 932.3f };
static f taktWahl(void) { // Taktfrequenz nach dem gewählten Pulsmuster
  const f fs_ = grenze(ein[P_DRUCK]*1000, 1000, 24000), fe = betrag(me[0].wE)/(2*PI); int mu = (int)(ein[P_KNALL] + .5f);
  if (mu == 1) return fs_*(1 + .28f*zufall()); // zufällig: aus dem Ton wird ein Rauschen
  if (mu == 2) { static const f n[8] = { 45, 33, 27, 21, 15, 9, 5, 3 }; if (fe < 30) return 1350; for (int i = 0; i < 8; i++) if (n[i]*fe < 2900) return n[i]*fe; return maxi(3*fe, 1200); } // wie bei alten U-Bahnen: Der Takt rastet auf Vielfache der Drehzahl und springt
  if (mu == 3) { f x = betrag(me[0].om)*30/PI/120; if (x < 13) return 2*LEITER[(int)x]; return maxi(1865, mini(fs_, 1865 + (x - 13)*60)); } // Tonleiter beim Anfahren, wie die Taurus-Lokomotive
  return fs_;
}

// ---------- Schall: Eigenschwingungen, Zahneingriffe, Lager, Pumpen, Schütze ----------
static f zP[2][4], hK[2], wkX[4], wkY[4], puP[4], avL[3], lgN[2][3], gurr, rasselX[3], rasselY[3]; static int aufbock;
static void stromLeer(void) { for (int k = 0; k < 2; k++) for (int i = 0; i < NG; i++) gX[k][i] = gY[k][i] = 0; for (int k = 0; k < 2; k++) for (int c = 0; c < 5; c++) for (int i = 0; i < 32; i++) eH[k][c][i] = 0; for (int k = 0; k < 4; k++) wkX[k] = wkY[k] = 0; for (int k = 0; k < 3; k++) rasselX[k] = rasselY[k] = 0; for (int k = 0; k < 2; k++) for (int c = 0; c < 3; c++) lgN[k][c] = hK[k] = 0; }
static void stromStart(void) {
  eT = eSoc < .001f ? 0 : eT; for (int k = 0; k < 2; k++) { Masch *m = &me[k]; m->la = m->lb = m->ra = m->rb = m->ia = m->ib = m->id = m->iq = m->thr = m->satt = 1; m->om = m->radV = m->well = m->Iud = m->Iuq = m->fw = m->soll = m->M = 0; Twi[k] = 25; Tro[k] = 25; } Tum = 25; Twas = Takk = Tgetr = 22; uZk = 0; eSoc = .8f; uSoc = 370; uRc = tEntl = traeg = eWh = eZurueck = eWeg = eT = iAkku = 0; eBereit = eFehler = eSchuetz = 0; eSing = 0; fTakt = traegF = 10000; ueberI = 0; haltA = 0; stromLeer(); }
static void stromNeu(void) { // nach jedem Umbau
  for (int i = 0; i < 4; i++) { qX[i] = plan[K_QX0 + i]; qY[i] = plan[K_QY0 + i]; qZ[i] = plan[K_QZ0 + i]; } qX[4] = qX[3]; qY[4] = qY[3] + .16f; qY[3] -= .16f; qZ[4] = qZ[3]; for (int i = 5; i < 7; i++) { qX[i] = plan[i == 5 ? K_ACHSV : K_ACHSH]; qY[i] = 0; qZ[i] = .06f; }
  for (int b = 0; b < 2; b++) for (int i = 0; i < 3; i++) qR[b][i] = plan[K_QR0 + 3*b + i]; nz = nR = nM = nZ = 0; aS[0] = aS[1] = uS[0] = uS[1] = 0; me[0].q = me[1].q = 0; me[1].an = 0; maschBau(0); if (FW(ANZ) > .5f) maschBau(1); else me[1].q = 0; resoBau(); for (int i = 0; i < 8; i++) IG[i] = 1; plP = llP = kaP = P0; }
static f uebers(int k) { const f *q = me[k].q; return q[E_Z2]/q[E_Z1]*q[E_Z4]/q[E_Z3]; }
static void takten(void) { // Verläufe für Oszilloskop und Bild: über eine elektrische Umdrehung, die Pulse in echter Zeit, die Dichte an den Zähnen
  Masch *m = &me[0]; static int alt; int i = (int)(m->the/(2*PI)*144) % 144; if (i < 0) i += 144; if (i != alt) { f *q = takt + i*6; q[0] = m->strom[0]; q[1] = m->strom[1]; q[2] = m->strom[2]; q[3] = m->T; q[4] = m->duty[0]*uZk; q[5] = hK[0]; alt = i; } }
static int pulsI = 999; static u32 pulsZ;
// Reifen und Wind wie in neben.c, dort hängt der Ton des Schaltgetriebes mit dran
INL void fahrtTon(const int bike) {
    const f v = tempo/22.2f, a = v*wurzel(v)*hoch(v, .15f)*(bike ? 1.25f : 1.95f), wi = v*v*v*(bike ? .11f : .15f); dreh(&pR, tempo/(2*PI*K(RAD))); f rS = 0; reifenTon(&rS, v);
    for (int k = 0; k < 2; k++) { f *q = rR[k], n = zufall(); q[0] += (n - q[0])*.21f; q[1] += (q[0] - q[1])*.21f; q[2] += (q[1] - q[2])*.085f; q[3] += (q[1] - q[2] - q[3])*.45f; q[4] += (n - q[4])*.02f; q[5] += (q[4] - q[5])*.02f; f y = so[T_REIFEN]*(a*K(REIFA)*(1 + .09f*ordnung(pR + .37f*k, 1))*(q[3]*3.2f + q[5]*.10f) + rS*(k ? 1 : .7f)) + so[T_WIND]*wi*(q[5]*.7f + (q[1] - q[2])*.6f); if (k) nHeck += y; else nVorn += y; }
}
static void probeStrom(void) {
  const f d = dt/OS_; f a5[5], tief_[2][5]; const int zwei = me[1].q != 0;
  for (int o = 0; o < OS_; o++) {
    f c0 = traeg, c1 = c0 + traegF*d; if (c1 >= 1) { c1 = 1; } // Der Träger läuft von 0 bis 1, bei jedem Umlauf rechnet der Regler neu
    for (int k = 0; k <= zwei; k++) { maschine(k, d, c0, c1, a5); for (int c = 0; c < 4; c++) eH[k][c][hI] = a5[c]; }
    traeg = c1; if (c1 >= 1) { traeg = 0; fTakt = taktWahl(); traegF = fTakt; if (eBereit) for (int k = 0; k <= zwei; k++) regler(k, 1/fTakt); }
    // Zwischenkreis: Der Kondensator puffert, was die Schalter in Stücken ziehen
    { const f iw = motStrom[0] + motStrom[1], C = maxi(FW(ZWK)*1e-6f, 6e-5f)*(EMO(KOND) > .5f ? .12f : 1); f Ri = FW(RIB) + .004f; if (eSchuetz >= 3) { iAkku += d*(uSoc - uZk - Ri*iAkku)/6e-6f; iAkku = grenze(iAkku, -6000, 6000); } else if (eSchuetz == 2) iAkku = (uSoc - uZk)/28.f; else iAkku = 0; uZk += d*(iAkku - iw)/C; if (eSchuetz < 2) uZk *= 1 - d*(eT < 0 ? 1.3f : .25f); uZk = grenze(uZk, 0, 900); }
    hI = (hI + 1) & 31;
    if (pulsI < 144) { Masch *m = &me[0]; f *q = takt + (144 + pulsI)*6; q[0] = m->strom[0]; q[1] = m->strom[1]; q[2] = m->strom[2]; { f x = m->duty[0], a = .5f - .5f*x, b = .5f + .5f*x, h = maxi(0, mini(b, c1) - maxi(a, c0)); q[3] = c1 > c0 ? h/(c1 - c0)*uZk : 0; x = m->duty[1]; a = .5f - .5f*x; b = .5f + .5f*x; h = maxi(0, mini(b, c1) - maxi(a, c0)); q[4] = c1 > c0 ? h/(c1 - c0)*uZk : 0; } q[5] = iAkku; pulsI++; } }
  if (++pulsZ > (u32)(fs*.06f)) { pulsZ = 0; pulsI = 0; } takten();
  for (int k = 0; k <= zwei; k++) for (int c = 0; c < 4; c++) { f s = 0; for (int i = 0; i < 32; i++) s += hH[i]*eH[k][c][(hI + i) & 31]; tief_[k][c] = s; }
  // Mechanik: Läufer, Wellen, Räder
  { const f MASSE = K(MASSE), RAD = K(RAD); int modus = (int)ein[P_MODUS]; f Fsum = 0, brems = bremsW; const int bel = (int)ein[P_BELAG]; const f mu = belagMu[bel < 0 || bel > 4 ? 0 : bel]; const f ab = grenze(beschl*.045f, -.16f, .16f); f br = mini(brems*K(BRKR), K(GRIFFQ)*mu)*MASSE; bremsF = br;
    for (int k = 0; k <= zwei; k++) { Masch *m = &me[k]; const f *q = m->q; const f i = uebers(k), J = q[E_J]; f M_ = tief_[k][3], lager = (.25f + .00035f*betrag(m->om)*(1 + 3*maxi(0, (40 - Tgetr)*.012f)))*(m->om > .5f ? 1 : m->om < -.5f ? -1 : m->om*2); if (!k && EMO(LAGER) > .5f) lager *= 6; if (q[E_ART] == MA_ASM) M_ = tief_[k][3]; M_ -= lager;
      const int los = !k && (EMO(ZWISCHEN) > .5f || EMO(DIFF) > .5f || EMO(WELLEL) + EMO(WELLER) > .5f); f w = 0;
      if (modus == 2) { const f dN = ein[P_PRUEFN]*PI/30*(k ? uebers(1)/uebers(0) : 1) - m->om; m->om += dt*((M_ - m->M)/J*.8f + dN*60); m->radV = m->om/i*RAD; m->wellM = m->M; }
      else { const f st = FW(STEIF)/(i*i), dae = st*.0034f; if (!los) { m->well += dt*(m->om - m->radV/RAD*i); f sp = FW(SPIEL)*i, x = m->well; if (x > sp) x -= sp; else if (x < -sp) x += sp; else x = 0; w = st*x + (x != 0 ? dae*(m->om - m->radV/RAD*i) : 0); if ((x > 0) != (hK[k] > 0) && x != 0) { eKnall += mini(1.2f, betrag(m->om - m->radV/RAD*i)*.055f + .02f); hK[k] = x > 0 ? 1 : -1; } }
        m->om += dt*(M_ - w)/J; m->wellM = w; const f mr = K(RADJ)/(RAD*RAD); f F = 0, bf = br*(k ? .62f : zwei ? .38f : .35f);
        if (modus == 1) { const f ant = zwei ? (k ? .48f - ab : .52f + ab) : .54f + ab, nen = maxi(maxi(betrag(tempo), betrag(m->radV)), 2.0f); m->schl = (m->radV - tempo)/nen; const f durch = ein[P_TCS] > .5f && ein[P_GAS] > .5f && ein[P_BREMSE] > .3f; F = reifenKraft(m->schl, (ein[P_TCS] > .5f ? mini(K(GRIFF), K(GRIFFA))*(durch ? .8f : 1) : K(GRIFF))*mu*MASSE*ant*1.12f); Fsum += F; if (durch) bf = 0; }
        else bf *= .3f; m->radV += dt*(w*i/RAD*.97f - F - (betrag(m->radV) > .05f ? (m->radV > 0 ? bf : -bf) : bf*m->radV*20))/mr; m->F = F; m->gleit = m->radV - tempo; if (aufbock) m->radV *= 1 - dt*.12f; } }
    if (modus == 1) { f rest = zwei ? 0 : br*.65f; f hemmt = (betrag(tempo) > .05f ? 1 : betrag(tempo)*20)*(rest + .105f*MASSE) + K(LUFT)*tempo*tempo + (brems > .3f && betrag(tempo) < .1f ? 0 : 0); tempo += dt*(Fsum - (tempo > 0 ? hemmt : -hemmt))/(MASSE*1.02f); if (haltA > .5f && betrag(tempo) < .15f) tempo *= 1 - dt*30; } else if (tempo > 0) tempo = maxi(0, tempo - 6*dt);
    om = me[0].om; theta += om*dt*180/PI; if (theta >= 720) theta -= 720; if (theta < 0) theta += 720; radV = me[0].radV; gleit = zwei && betrag(me[1].gleit) > betrag(me[0].gleit) ? me[1].gleit : me[0].gleit; schlupf = me[0].schl; wellM = me[0].wellM; pMech += (me[0].M*me[0].om + (zwei ? me[1].M*me[1].om : 0) - pMech)*dt*20; lastM += (me[0].M + (zwei ? me[1].M*uebers(1)/uebers(0) : 0) - lastM)*dt*8; }
  nBlock = nVorn = nHeck = nIH = nIV = 0; f y2[2] = { 0, 0 }, inn = 0;
  for (int k = 0; k <= zwei; k++) { Masch *m = &me[k]; const f *q = m->q; const f um_ = m->om/(2*PI), lg = betrag(m->wellM)/q[E_MMAX];
    // Verzahnung: Die Zähne biegen sich unter Last, der Eingriff schwankt um Bruchteile eines Mikrometers. Mit jedem Zahn einmal, dazu der Schlag der Wellen
    f u1 = um_, u2 = um_*q[E_Z1]/q[E_Z2], u3 = u2*q[E_Z3]/q[E_Z4], za1 = 0, za2 = 0; for (int i = 0; i < 3; i++) { f h = i == 0 ? u1 : i == 1 ? u2 : u3; zP[k][i] += h/fs; zP[k][i] -= boden(zP[k][i]); }
    if (betrag(um_) > .05f && !(!k && EMO(ZWISCHEN) > .5f)) { f te = FW(GUETE)*(.30f + 1.0f*lg), v1 = betrag(u1)*q[E_Z1], v2 = betrag(u2)*q[E_Z3]; const f *z = zP[k]; f e1 = 1 + .22f*ordnung(z[0], 1) + .18f*ordnung(z[1] + .3f, 1), e2 = 1 + .20f*ordnung(z[1], 1) + .25f*ordnung(z[2] + .1f, 1);
      if (v1 < .42f*fs) za1 = e1*ordnung(z[0], q[E_Z1]); if (2*v1 < .42f*fs) za1 += .34f*ordnung(z[0], 2*q[E_Z1]); if (3*v1 < .42f*fs) za1 += .13f*ordnung(z[0], 3*q[E_Z1]); if (v2 < .42f*fs) za2 = e2*ordnung(z[1], q[E_Z3]); if (2*v2 < .42f*fs) za2 += .30f*ordnung(z[1], 2*q[E_Z3]); if (3*v2 < .42f*fs) za2 += .12f*ordnung(z[1], 3*q[E_Z3]); f ein_ = stufe(betrag(um_), .3f, 6); za1 *= 23*te*ein_; za2 *= 34*te*ein_; if (Tgetr < 0) za1 *= 1.1f; if (!k && trocken > .02f) { f x = 1 + 3.2f*trocken; za1 *= x; za2 *= x; } }
    // Lager: Rollen über feine Riefen, dazu Unwucht
    f n_ = zufall(), *l = lgN[k], v = betrag(um_)/200; l[0] += (n_ - l[0])*.35f; l[1] += (l[0] - l[1])*.05f; f la_ = (l[0] - l[1])*110*v*wurzel(v)*(1 + 7*(k ? 0 : EMO(LAGER) + .6f*trocken + 1.4f*st[ST_SCHAD])), un = m->om*m->om*(1.2e-4f + (k ? 0 : EMO(UNWUCHT)*2.2e-3f + EMO(MAGNET)*1.4e-3f))*sinus(m->thr); if (!k && EMO(LAGER) > .5f) { f x = ordnung(zP[0][0], 5.4f); la_ += maxi(0, x - .93f)*2600*mini(1, v*3); }
    f *t = tief_[k]; for (int c = 0; c < 3; c++) { rF[k][c][0] += (t[c] - rF[k][c][0])*.0012f; t[c] -= rF[k][c][0]; } rF[k][0][1] += (t[3] - rF[k][0][1])*.004f; f dreh_ = (t[3] - rF[k][0][1])/q[E_RI]; const f elek_ = so[T_VENTIL], getr_ = so[T_GETR];
    f schl = eKnall*.5f*getr_; if (EMO(LOSE) > .02f && !k) dreh_ *= 1 + 2*EMO(LOSE); const f kr[5] = { t[0]*elek_, dreh_*elek_, za1*getr_ + schl*260, za2*getr_ + schl*420, (la_ + un)*so[T_KOLBEN] }; f s0 = 0, s1 = 0; f *X = gX[k], *Y = gY[k];
    for (int i = 0; i < NG; i++) { f e_ = i == 1 ? t[1]*elek_ : kr[0]*gW[k][0][i]; e_ += kr[1]*gW[k][1][i] + kr[2]*gW[k][2][i] + kr[3]*gW[k][3][i] + kr[4]*gW[k][4][i]; f y = e_ + gA[k][i]*X[i] + gB[k][i]*Y[i], a = (y - 2*X[i] + Y[i])*gR[k][i]; Y[i] = X[i]; X[i] = y; if (i & 1) s1 += a; else s0 += a; }
    y2[0] = s0; y2[1] = s1; const f kap = FW(KAPSEL); if (!k) { roh[3] = (s0 + .55f*s1)*kap; roh[4] = (s1 + .55f*s0)*kap; } else roh[2] = (s0 + s1)*kap; const f gum = hoch(10, -.05f*FW(LAGERG)); inn = (s0 + s1)*gum + (dreh_*2.2e-6f + un*5e-6f)*(1 + 4*EMO(HALTER))*gum*8; if (k) nIV += inn; else { nIH += inn; nIV += inn*.35f; } }
  if (!zwei) roh[2] = 0; eKnall = 0;
  // Schütze: Magnetspule zieht an, ein schwerer Kontakt schlägt auf; das hört man im ganzen Wagen
  { static const f hk[4] = { 135, 310, 720, 1650 }, dk[4] = { .11f, .08f, .05f, .035f }; f s = 0; for (int k = 0; k < 4; k++) s += eigen(&wkX[k], &wkY[k], hk[k], dk[k], eKlackN*2*PI*hk[k]/fs*(k == 0 ? 1.1f : k == 1 ? 1 : .55f)); eKlackN = 0; s *= so[T_ANLASS]; roh[1] = s*PASC(76); nIH += s*PASC(58); nIV += s*PASC(52); }
  // Folienkondensator: Die Platten ziehen sich im Takt der Welligkeit an
  if (eLadeA > .001f) { static f nP; dreh(&nP, 50); f x = eLadeA*(PASC(41)*ordnung(nP, 2) + PASC(37)*ordnung(nP, 6) + PASC(33)*ordnung(nP, 12)); roh[1] += x*so[T_LADER]; nIH += x*.1f*so[T_LADER]; } // Laden: Im Strom der Säule steckt noch etwas Netzfrequenz, das brummt leise
  { static f uM; uM += (uZk - uM)*.02f; f x = (uZk - uM)*uZk*2.2e-7f*so[T_LADER]; roh[1] += x*.7f; nIH += x*.10f; }
  // Kühlmittelpumpe, Ölpumpe, Lüfter
  f pu = 0; if (nPumpe > 60) { f h = nPumpe/60, a = h/80; dreh(&puP[0], h); pu += a*a*(PASC(39)*ordnung(puP[0], 6) + PASC(34)*ordnung(puP[0], 12) + PASC(30)*ordnung(puP[0], 1) + PASC(33)*ordnung(puP[0], 24)); } if (nOelp > 60) { f h = nOelp/60, a = h/60; dreh(&puP[1], h); f y = a*(PASC(38)*ordnung(puP[1], 9) + PASC(31)*ordnung(puP[1], 18) + PASC(30)*ordnung(puP[1], 27)); roh[3] += y*so[T_NEBEN]; nIH += y*.04f*so[T_NEBEN]; }
  if (nLuefter > 30) { f h = nLuefter/60, a = h/40, n_ = zufall(); a *= a*wurzel(a); dreh(&puP[2], h); avL[0] += (n_ - avL[0])*.18f; avL[1] += (avL[0] - avL[1])*.02f; pu += a*(PASC(52)*(ordnung(puP[2], 7) + .4f*ordnung(puP[2], 14)) + PASC(62)*4*(avL[0] - avL[1])); }
  // Warnton für Fußgänger: ein leiser Akkord, der mit dem Tempo steigt
  f wa = 0; if (avasA > .001f) { static const f vh[5] = { 1, 1.498f, 2.004f, 2.51f, 3.01f }, st_[5] = { 1, .7f, .55f, .3f, .22f }; f h = 196*(1 + .022f*betrag(tempo)*3.6f*.5f); for (int k = 0; k < 5; k++) { dreh(&avasP[k], h*vh[k]*(1 + .003f*k)); wa += st_[k]*sinus(2*PI*avasP[k]); } avL[2] += (zufall() - avL[2])*.06f; wa = avasA*PASC(57)*(wa*(.8f + .2f*ordnung(avasP[0], .5f)) + avL[2]*2.2f); }
  roh[0] = pu*so[T_NEBEN] + wa*so[T_AUSPUFF]; nIV += (pu*.05f*so[T_NEBEN] + wa*.06f*so[T_AUSPUFF]);
  // lose Schrauben: Das Gehäuse schlägt auf
  if (EMO(LOSE) > .02f) { f v = betrag(om)/400 + betrag(me[0].M)/500, st_ = 0; if ((gurr -= 1/fs) < 0) { gurr = -.012f*ln(.5f + .4999f*zufall())/(v + .1f); st_ = EMO(LOSE)*mini(1.5f, v)*(.5f + .5f*zufall()); } static const f hr[3] = { 640, 1430, 3300 }; f s = 0; for (int k = 0; k < 3; k++) s += eigen(&rasselX[k], &rasselY[k], hr[k], .05f, st_*2*PI*hr[k]/fs); s *= so[T_GETR]; roh[3] += s*PASC(84); nIH += s*PASC(60); }
  if (tempo > .3f) { fahrtTon(0); } if (tempo > .02f || betrag(gleit) > .3f) { quietschen(); bremsenTon(); } { f t = 0; static const f hi_[3] = { 900, 2300, 4700 }; for (int k = 0; k < 3; k++) t += eigen(&inX[k], &inY[k], hi_[k], .09f, klackI*.0045f); klackI = 0; nIV += t*so[T_NEBEN]; } { f h = 0, y = stoffTon(&h); roh[3] += y; nIH += y*.05f; } roh[5] = nVorn; roh[6] = nHeck; mechAus[0] = mechAus[1] = 0;
  { int st = (int)ein[P_STUMM]; if (st & 1) { roh[0] = 0; } if (st & 2) roh[1] = 0; if (st & 4) { roh[2] = roh[3] = roh[4] = 0; nIH *= .02f; } if (st & 8) roh[5] = roh[6] = 0; }
  for (int q = 0; q < NQ; q++) { linie[q][lp_] = roh[q]; streuen(q, roh[q]); leise[q] = betrag(roh[q]) > 1e-6f ? 0 : leise[q] + (leise[q] < 1000000); } kabine(); lp_ = (lp_ + 1) & (LV - 1);
}

// ---------- tausendmal je Sekunde: Einschalten, Fahrer, Drehmomentwunsch, Grenzen, Wärme ----------
static void stromEin(f d, int an) { // Reihenfolge wie im Auto: erst das Steuergerät, dann Minus, dann über den Vorladewiderstand, dann Plus
  const f vor = eT; if (EMO(AKKU12) > .5f || st[ST_AKKU] < .02f) an = 0; static int war; if (an && !war) klackI += .35f; war = an; int zu = an && EMO(PILOT) < .5f && EMO(SICHER) < .5f && EMO(HIRN) < .5f && eSoc > .002f && EMO(MODUL) < .5f;
  if (an && !zu) eFehler = EMO(HIRN) > .5f ? 6 : EMO(MODUL) > .5f || eSoc <= .002f ? 3 : EMO(SICHER) > .5f ? 2 : 1; if (zu) eT = eT < 0 ? 0 : eT + d; else { if (eT > 0) { eKlackN += 1.1f; eT = -.001f; } else if (eT < 0) { eT -= d; if (vor > -.09f && eT <= -.09f) eKlackN += .8f; if (eT < -3) eT = 0; } }
  const int kleb = EMO(SCHUETZ) > .5f; if (vor < .35f && eT >= .35f) eKlackN += .9f; if (vor < .55f && eT >= .55f) eKlackN += .35f; if (vor < 1.35f && eT >= 1.35f && !kleb) eKlackN += 1.15f; if (vor < 1.5f && eT >= 1.5f) eKlackN += .3f;
  eSchuetz = eT < .35f ? 0 : eT < .55f ? 1 : eT < 1.35f || kleb ? 2 : 3; if (eT > 1.35f && !kleb && uZk < .8f*uSoc && vor < 1.35f) eKlackN += 1.5f;
  if (zu && kleb && eT > 1.6f) eFehler = 4; else if (zu && EMO(LAGEG) > .5f && eT > 1.6f) eFehler = 5; else if (zu && (EMO(DECKEL) > .5f) && eT > .3f) { eFehler = 1; } else if (zu && eFehler < 7) eFehler = 0; if (!an) eFehler = 0;
  const int b = eT > 1.7f && (eFehler == 0 || eFehler >= 8) && uZk > 60; if (b && !eBereit) { for (int k = 0; k < 2; k++) { me[k].Iud = me[k].Iuq = 0; } klackI += .25f; } eBereit = b; me[0].an = EMO(STATOR) < .5f && !(EMO(U) + EMO(V) + EMO(W) > 1.5f); me[1].an = me[1].q && EMO(ZWEITER) < .5f; }
static f kennM(int k, f oml) { const f *q = me[k].q; f a = betrag(oml); return mini(q[E_MMAX], q[E_PMAX]/maxi(a, 1)); }
static void geraetStrom(void) {
  const f wv = ein[P_STOFFE] > .5f ? grenze(st[ST_WASSER]/maxi(K(WASV), .1f), 0, 1) : 1; const f d = .001f, RAD = K(RAD); zeit += d; nIst = om*30/PI; const int an = ein[P_AN] > .5f, zwei = me[1].q != 0; { const int so_ = (int)ein[P_SOLO]; for (int k = 1; k < T_ANZ; k++) so[k] = so_ == 0 || so_ == k; } f gas = grenze(ein[P_GAS], 0, 1), br = ein[P_BREMSE]; if (EMO(PEDAL) > .5f) gas = 0; const int modus = (int)(ein[P_MODUS] + .5f), rennen = modus == 1 && ein[P_BAHN] > .5f;
  if (rennen && ein[P_BAHN] > 1.5f) { bS += tempo*d; bX = bS; bY = bW = 0; }
  else if (rennen) { bS += tempo*d; if (bS > bahn[0]*bahn[1]) bS -= bahn[0]*bahn[1]; { static f bA; bahnOrt(); f dw = bW - bA; dw -= 360*boden(dw/360 + .5f); bA = bW; f a_ = betrag(dw)*PI/180/d*tempo; aQuer += (mini(a_, 25) - aQuer)*.02f; } bV = bahnTempo(bS + tempo*.12f);
    if (ein[P_FAHRER] > .5f && an) { f e = bV - tempo; static f fg, fb; f zg = e > .4f ? grenze(.24f + e*.13f, 0, 1) : e > -.8f ? .10f + .1f*(e + .8f) : 0, zb = e < -2.5f ? grenze(-(e + 2.5f)*.30f, 0, 1) : 0; if (!eBereit) zg = zb = 0; fg += grenze(zg - fg, -10*d, 4*d); fb += grenze(zb - fb, -12*d, 12*d); gas = fg; br = fb; } } else aQuer *= .99f;
  if (EMO(BREMSE) > .5f) br *= .25f; stromEin(d, an); beschl += ((tempo - tempoV)/d - beschl)*.03f; tempoV = tempo; aufbock = modus == 0;
  f Mv = 0, Mh = 0; const f i0 = uebers(0), i1 = zwei ? uebers(1) : 1; const f reku = grenze(ein[P_WOLLE], 0, 1), Fmax = K(MASSE); // Fahrpedal: vorn Kraft, beim Loslassen Bremsen mit dem Motor
  eReku = 0; if (eBereit) {
    if (modus == 1) { const f tot = .13f*reku; f v = tempo, F = 0; const f pm = kennM(0, om) *i0/RAD + (zwei ? kennM(1, me[1].om)*i1/RAD : 0); if (gas > tot) { f x = (gas - tot)/(1 - tot); F = pm*(.55f*x + .45f*x*x); } else if (reku > .01f && v > .02f) { f x = 1 - gas/maxi(tot, .01f); F = -Fmax*2.3f*reku*x*stufe(v, .05f, 1.6f); eReku = 1; }
      if (br > .02f && v > .4f && gas < .5f) { f zus = mini(br*K(BRKR), 3.0f)*Fmax*stufe(v, 1.5f, 6)*(reku > .01f ? 1 : .5f); F -= zus; eBremsReg = zus/Fmax; } else eBremsReg = 0; haltA = gas < .01f && reku > .3f && betrag(v) < .25f && br < .02f ? 1 : 0; if (ein[P_KRUEMMER] > .5f && gas < .02f && reku <= .3f && br < .02f && v < 1.6f) F = 420*(1.6f - v); // Kriechen
      const f vert = zwei ? (F > 0 ? grenze(.42f - .10f*(1 - gas) , .1f, .5f) : .45f) : 0; Mh = F*(1 - vert)*RAD/i0; Mv = zwei ? F*vert*RAD/i1 : 0; if (br > .3f && gas > .6f && tempo < 1 && ein[P_TCS] < .5f) { startB = 1; Mh = 45; Mv = zwei ? 30 : 0; } else startB = 0; }
    else if (modus == 2) { Mh = kennM(0, om)*(gas - br); Mv = zwei ? kennM(1, me[1].om)*(gas - br) : 0; }
    else { const f nz_ = gas*me[0].q[E_NMAX]*PI/30*.97f; f e = nz_ - om; Mh = grenze(e*.35f, -40, 60)*(gas > .01f || om > 6 ? 1 : 0); if (zwei) { f e1 = nz_ - me[1].om; Mv = grenze(e1*.35f, -30, 45)*(gas > .01f || me[1].om > 6 ? 1 : 0); } if (br > .02f) { Mh = grenze(-om*2, -60, 60); Mv = zwei ? grenze(-me[1].om*2, -40, 40) : 0; } }
    if (ein[P_ORGEL] > .5f) Mh = Mv = 0; }
  bremsW = modus == 1 ? maxi(0, br - mini(eBremsReg, br*K(BRKR))/K(BRKR)*(eBereit ? 1 : 0)) : br; if (haltA > .5f && eBereit) bremsW = maxi(bremsW, .35f);
  // Schlupfregelung: Ein Elektromotor kann in wenigen Millisekunden nachgeben
  if (modus == 1 && ein[P_TCS] < .5f && eBereit) for (int k = 0; k <= zwei; k++) { static f zug[2]; Masch *m = &me[k]; f s = m->schl, z = betrag(s) > .085f ? grenze((betrag(s) - .085f)*9, 0, 1) : 0; zug[k] += (z - zug[k])*(z > zug[k] ? .25f : .012f); if (k) Mv *= 1 - zug[k]; else Mh *= 1 - zug[k]; }
  // Grenzen: Leistung des Akkus, Wärme, Drehzahl
  { f Pw = Mh*om + (zwei ? Mv*me[1].om : 0), kalt = FW(CHEMIE) > .5f ? stufe(Takk, -5, 22) : stufe(Takk, -15, 12), Pm = FW(PAKKU)*stufe(eSoc, .0f, .14f)*(.35f + .65f*kalt), Pl = FW(PLAD)*(1 - stufe(eSoc, .90f, 1.0f))*(.1f + .9f*kalt); if (Pw > Pm) { f x = Pm/Pw; Mh *= x; Mv *= x; } if (Pw < -Pl) { f x = Pl/-Pw; Mh *= x; Mv *= x; eBremsReg *= x; } }
  for (int k = 0; k <= zwei; k++) { Masch *m = &me[k]; const f *q = m->q; f M_ = k ? Mv : Mh, g = kennM(k, m->om); M_ = grenze(M_, -g, g); f heiss_ = (1 - stufe(Twi[k], 150, 185))*(1 - stufe(Tum, 145, 172))*(1 - .8f*stufe(Tro[k], 140, 190)); M_ *= .12f + .88f*heiss_; f nm = q[E_NMAX]*PI/30; if (m->om > nm*.985f && M_ > 0) M_ *= grenze((nm - m->om)/(nm*.015f), 0, 1); f ra = q[E_MMAX]/(ein[P_HART] > .5f ? .012f : .055f)*d; m->ist += grenze(M_ - m->ist, -ra*1.6f, ra); // Aufbau des Moments in rund 50 ms, sonst schlagen die Wellen
    f ruck_ = modus == 1 ? grenze((m->om - m->radV/RAD*uebers(k))*-1.1f, -.14f*q[E_MMAX], .14f*q[E_MMAX])*(ein[P_HART] > .5f ? 0 : 1) : 0; m->soll = eBereit ? m->ist + ruck_ : 0; if (!eBereit) m->ist = 0;
    f I_ = wurzel(m->ia*m->ia + m->ib*m->ib), t = mini(q[E_IMAX]*1.55f, q[E_IMAX] + 700); if (eBereit && (I_ > t || !(I_ < 1e6f))) { ueberI += 1; if (ueberI > 3) { eFehler = 7; eBereit = 0; eT = maxi(eT, 1.71f); eKlackN += .8f; } } else ueberI *= .98f;
    // Wärme im Zeitraffer: Kupfer, Eisen, Läufer
    const f zr = 5, Pcu = 1.5f*q[E_RS]*(1 + .0039f*(Twi[k] - 20))*I_*I_, fe = betrag(m->wE)/(2*PI), Pfe = .00042f*fe*wurzel(fe)*180*(q[E_ART] == MA_REL ? .5f : 1)*(eBereit ? 1 : .3f), Pro = q[E_ART] == MA_ASM ? .022f*betrag(m->M*m->om) + 40 : Pfe*.16f, G = FW(KUEHL)*(EMO(PUMPE) > .5f && !k ? .06f : 1)*(EMO(OELP) > .5f && !k ? .35f : 1)*(k ? 1 : .25f + .75f*wv);
    Twi[k] += d*zr*(Pcu + Pfe - G*(Twi[k] - Twas))/9000; Tro[k] += d*zr*(Pro - G*.22f*(Tro[k] - Tgetr))/5200; Twi[k] = grenze(Twi[k], -20, 400); Tro[k] = grenze(Tro[k], -20, 400); if (!k) { f Pinv = eBereit ? 60 + .0011f*I_*uZk*(.35f + fTakt*6.5e-5f)*1.0f + .0021f*I_*I_*.5f : 0; Tum += d*zr*(Pinv - G*1.9f*(Tum - Twas))/900; pVerl = Pcu + Pfe + Pro + Pinv; } else pVerl += Pcu + Pfe + Pro; }
  if (Twi[0] > 205 && ein[P_STOFFE] > .5f) st[ST_SCHAD] = mini(1, st[ST_SCHAD] + d*.02f*(Twi[0] - 205)/20);
  { f ziel = an || eLaedt ? 1400 + 4200*stufe(maxi(Twi[0], Tum), 45, 95) + (eLaedt ? 1300 : 0) : 0; if (EMO(PUMPE) > .5f || st[ST_AKKU] < .02f) ziel = 0; nPumpe += (ziel - nPumpe)*d*3; ziel = an && eBereit ? 900 + 2600*mini(1, betrag(om)/900 + betrag(me[0].M)/400) : 0; if (EMO(OELP) > .5f) ziel = 0; nOelp += (ziel - nOelp)*d*2; ziel = an && Twas > 48 ? 1100 + 1900*stufe(Twas, 48, 72) : 0; if (eLaedt) ziel = maxi(ziel, 2100); if (EMO(LUEFTER) > .5f) ziel = 0; nLuefter += (ziel - nLuefter)*d*.9f; }
  { f auf = pVerl*wv, ab = (30 + 16*mini(betrag(tempo), 40) + .09f*nLuefter)*(Twas - 22)*(.2f + .8f*mini(1, nPumpe/3000)); Twas += d*5*(auf*.8f - ab)/(4186*maxi(.6f, st[ST_WASSER]*.5f)); Tgetr += d*5*(pVerl*.16f + betrag(pMech)*.018f - 26*(Tgetr - Twas))/7000; }
  // Akku
  { eAmp += (iAkku - eAmp)*.02f; const f Q = maxi(FW(KAP), 1)*3600; f verbr = eAmp; if (ein[P_STOFFE] > .5f && eSchuetz >= 2) { eSoc = grenze(eSoc - verbr*d/Q*1.0f, 0, 1); f P_ = uZk*eAmp*d/3.6e3f; if (P_ > 0) eWh += P_; else eZurueck -= P_; } uRc += d*(eAmp*FW(RIB)*.4f - uRc)/18; f T_ = 1 + maxi(0, 18 - Takk)*.035f; uSoc = FW(ZELLEN)*zellU(eSoc)*(1 - .5f*EMO(MODUL)) - uRc*T_; Takk += d*5*(FW(RIB)*T_*eAmp*eAmp - 60*(Takk - 23))/380000; eWeg += tempo*d/1000; }
  // Laden, Getriebeöl und Kühlwasser einfüllen oder ablassen
  { const int g = (int)ein[P_GIESS], b = g < 0 ? -g : g, da = b == 1 && (g < 0 ? eSoc > 0 : eSoc < 1); f z = 0; if (da != eLaedt) { eKlackN += da ? 1.1f : .9f; eLaedt = da; } eLadeA += ((da ? 1 : 0) - eLadeA)*d*4; if (da && eLadeA > .5f) eSoc = grenze(eSoc + (g > 0 ? d/12 : -d/8), 0, 1);
    if (b == 2 || b == 3) { f V = b == 2 ? K(OELV) : K(WASV), *q = &st[b - 1]; z = g > 0 ? V/8 : -V/6; if (g > 0 && *q >= V*(b == 2 ? 2.2f : 1)) z = 0; if (g < 0 && *q <= 0) z = 0; *q = maxi(0, *q + st[ST_GUSS]*d); if (g > 0 && b == 3) *q = mini(*q, V); } st[ST_GUSS] += (z - st[ST_GUSS])*d/.12f; if (betrag(st[ST_GUSS]) < 1e-3f && z == 0) st[ST_GUSS] = 0;
    if (ratN > 0 && (ratT -= d) < 0) { ratN--; ratT = .085f + .02f*zufS(); sE += ratA == 4 ? 1.2f : ratA == 3 ? .5f : .55f + .3f*(ratN == 0 && ratA == 2); }
    const int echt = ein[P_STOFFE] > .5f; f x = EMO(OEL) > .9f ? 1 : echt ? 1 - stufe(st[ST_OEL]/maxi(K(OELV), .1f), .12f, .55f) : 0; trocken += (x - trocken)*d*3; if (echt && trocken > .05f) st[ST_SCHAD] = mini(1, st[ST_SCHAD] + d*trocken*.012f*betrag(om)/600); }
  st[ST_TANK] = eSoc*FW(KAP)*FW(ZELLEN)*3.65f/1000; st[ST_WAST] = Twas; st[ST_OELT] = Tgetr; st[ST_VOLT] = EMO(AKKU12) > .5f ? 0 : eSchuetz >= 3 ? 13.6f : 11.4f + 1.3f*st[ST_AKKU]; st[ST_LH] = uZk*eAmp/1000; st[ST_VERBR] = eWh/1000;
  if (EMO(WASSER) > .02f && ein[P_STOFFE] > .5f) { f w = mini(st[ST_WASSER], EMO(WASSER)*d*.35f*(1 + nPumpe/2500)); st[ST_WASSER] -= w; st[ST_LACHW] += w; } if (EMO(OEL) > .02f && ein[P_STOFFE] > .5f) { f w = mini(st[ST_OEL], EMO(OEL)*d*.16f); st[ST_OEL] -= w; st[ST_LACHO] += w; }
  { f z = ein[P_KAT] > .5f && modus == 1 && eBereit ? stufe(betrag(tempo)*3.6f, .5f, 3)*(1 - stufe(betrag(tempo)*3.6f, 24, 32)) : 0; avasA += (z - avasA)*d*5; } eSing += ((ein[P_ORGEL] > .5f && ein[P_GAS] > .3f && eBereit ? 1 : 0) - eSing)*(ein[P_GAS] > .3f ? .06f : .02f);
  kaltT = 0; gang = 1; hatGas = gas; kupp = 1; }
static void infoStrom(void) { Masch *a = &me[0], *b = &me[1]; const f x[] = { a->strom[0], a->strom[1], a->strom[2], a->id, a->iq, a->ud, a->uq, uZk, eAmp, eSoc, Twi[0], Tro[0], Tum, Twas, Takk, pMech, betrag(a->wE)/(2*PI), fTakt, eBereit, eT, eFehler, eWh, eZurueck, eWeg, b->q ? b->M : 0, b->q ? b->om*30/PI : 0, b->q ? Twi[1] : 0, pVerl, nPumpe, nOelp, nLuefter, a->the, a->soll, (f)eSchuetz, Tgetr, a->fw, a->M, b->q ? b->radV : tempo, b->q ? b->id : 0, b->q ? b->iq : 0, b->q ? b->the : 0, hK[0], uSoc, eReku, b->q ? b->thr : 0, a->thr, b->q ? b->ia : 0, b->q ? b->ib : 0 };
  for (int i = 0; i < (int)(sizeof x/sizeof x[0]); i++) info[64 + i] = x[i]; info[112] = radV; info[113] = gleit; info[118] = bremsT; info[119] = quietsch; info[120] = aQuer; info[124] = wellM; info[44] = bX; info[45] = bY; info[46] = bW; info[47] = bS; info[48] = hatGas; info[49] = bremsW; info[50] = startB; info[56] = zeit; info[63] = beschl; info[9] = 0; info[10] = nLuefter/60; info[29] = 0; info[43] = 1; }
static int stromSetze(int was, f x) { // Werte von außen: Drehzahl, Tempo, Ladestand, Temperaturen
  if (was == 0) theta = x; else if (was == 1) { om = x*PI/30; me[0].om = om; me[0].well = 0; if (ein[P_MODUS] < .5f || ein[P_MODUS] > 1.5f) me[0].radV = om/uebers(0)*K(RAD); if (me[1].q) { me[1].om = om/uebers(0)*uebers(1); me[1].radV = me[0].radV; me[1].well = 0; } } else if (was == 2) { tempo = radV = x; for (int k = 0; k < 2; k++) if (me[k].q) { me[k].radV = x; me[k].om = x/K(RAD)*uebers(k); me[k].well = 0; } om = me[0].om; } else if (was == 5) { eT = 1.8f; eFehler = 0; uSoc = FW(ZELLEN)*zellU(eSoc); uZk = uSoc; eSchuetz = 3; } else if (was == 9) { eSoc = .8f; st[ST_WASSER] = K(WASV); st[ST_OEL] = K(OELV); } else if (was == 20) { eSoc = grenze(x/(FW(KAP)*FW(ZELLEN)*3.65f/1000), 0, 1); } else if (was == 24) Tgetr = x; else if (was == 25) Twas = x; else if (was == 60) Twi[0] = x; else if (was == 61) { eWh = eZurueck = eWeg = 0; } else return was == 3 || was == 4; return 1; }
