// ---------- Schnittstelle ----------
static f aus[256*2]; static f info[128]; static f zp, zl[4], zr2[4];
EXPORT(aus) f *aus_(void) { return aus; }
EXPORT(info) f *info_(void) { return info; }
EXPORT(druck) f *druck_(void) { return p; }
EXPORT(tempo) f *geschw_(void) { return u; }
static int karte[MAXR*2 + 1];
EXPORT(karte) int *karte_(void) { karte[0] = nR; for (int k = 0; k < nR; k++) { karte[1 + 2*k] = R[k].s; karte[2 + 2*k] = R[k].n; } return karte; }
