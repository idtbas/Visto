// Gemeinsam für alle Motoren: Zeitlupe, Ausgabe, Notanker, Anzeigewerte. Der Motor liefert probe(), geraet() und umbau_()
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
  f s = sum + plP + llP + p[R[0].s] + p[R[nR/2].s] + om; if (!(s < 1e8f && s > -1e8f)) { // Notanker, sollte nie greifen; wird gezählt und angezeigt
    f alt = om < 2000 ? om : 80; umbau_(); om = alt; for (int q = 0; q < NQ + 2; q++) for (int i = 0; i < LV; i++) linie[q][i] = 0; for (int q = 0; q < NQ + 2; q++) { st1[q] = st2[q] = 0; for (int i = 0; i < 64; i++) stX[q][i] = stY[q][i] = 0; for (int o = 0; o < 2; o++) { for (int i = 0; i < LV; i++) linS[o][q][i] = 0; for (int k = 0; k < 3; k++) for (int i = 0; i < 256; i++) stP[o][q][k][i] = 0; } } for (int q = 0; q < 8; q++) { hz_[q] = 0; for (int i = 0; i < 8192; i++) hall[q][i] = 0; }
    for (int q = 0; q < 4; q++) zl[q] = zr2[q] = 0; for (int q = 0; q < NM; q++) mo1[q] = mo2[q] = 0; for (int q = 0; q < 6*NQ + 2; q++) for (int o = 0; o < 2; o++) { weg[q].z[o] = 0; for (int i = 0; i < 64; i++) weg[q].alt[o][i] = 0; }
    for (int o = 0; o < 2; o++) { kx[o] = kg[o] = res1[o] = res2[o] = 0; for (int i = 0; i < 4; i++) hpA[o][i] = 0; for (int i = 0; i < 8; i++) aw[o][i] = 0; for (int i = 0; i < 3; i++) wiA[o][i] = 0; } for (int i = 0; i < 8; i++) kaLP[i] = 0; kabineStart();
    stillen();
    rein.an = 0; rein.h = 1; rein.m = rein.r = .01f; for (int o = 0; o < 2; o++) { rein.t[o] = rein.b[o] = rein.w[o] = 0; for (int i = 0; i < 512; i++) rein.v[o][i] = 0; } pegel = 1; spl = 0; mechA = 0; info[31] += 1; info[19] = om*30/PI; for (int i = 0; i < 2*n; i++) aus[i] = 0; }
  info[0] = om*30/PI; info[1] = theta; info[2] = gang; info[3] = tempo; info[4] = lastM; info[5] = plP; info[6] = hatGas; info[7] = klappe; info[8] = schub; 
  info[11] = pegel; info[12] = kupp; info[13] = restgas; info[14] = fuell; info[15] = kaltT; info[16] = autoX; info[32] = 10*ln(maxi(spl, 1e-12f)/4e-10f)/2.302585f; info[33] = 20*ln(maxi(spitze, 1e-6f)/2.8284e-5f)/2.302585f; info[34] = uebKap; info[35] = uebDig; info[36] = innen; info[37] = strahl[0] + strahl[1]; info[38] = flamme[0]; info[39] = flamme[1]; info[40] = uS[0]; info[41] = uS[1]; for (int j = 0; j < 8 && j < nz; j++) info[20 + j] = Z[j].p; info[28] = nZ; info[29] = anlasser; info[30] = schaltT; mehrInfo();
  for (int j = 0; j < nz; j++) { Zyl *z = &Z[j]; info[128 + j] = z->wb; info[144 + j] = z->zs; info[160 + j] = z->x; info[176 + j] = z->fI; info[192 + j] = z->fE; } for (int k = 0; k < ST_ANZ; k++) info[208 + k] = st[k];
  return nZ;
}
