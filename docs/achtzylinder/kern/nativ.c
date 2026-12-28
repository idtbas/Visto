// Prüfprogramm: dieselbe Rechnung nativ, schreibt Schall als 32-bit-Gleitkomma
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#ifdef TDI
#include "tdi.c"
#else
#include "motor.c"
#endif
int main(int ac, char **av) { // nativ ausgabe.f32 teil koernung sekunden protokollabstand  < Befehle: "zeit nr wert" (nr>=100: setze)
  FILE *o = fopen(av[1], "wb"); int t = atoi(av[2]); f k = atof(av[3]); double sek = atof(av[4]), prot = atof(av[5]); setbuf(stdout, 0); static double bz[20000], bw[20000]; static int bn[20000]; int nb = 0;
  while (scanf("%lf %d %lf", &bz[nb], &bn[nb], &bw[nb]) == 3) nb++;
  ein[P_KAT] = 1; ein[P_WOLLE] = .10f; ein[P_KRUEMMER] = 1; ein[P_WEITE] = 1; ein[P_AN] = 1; ein[P_MX] = -5.2f; ein[P_MY] = .4f; ein[P_MZ] = .62f; ein[P_TYP] = 1; ein[P_AUTO] = 1; ein[P_GAIN] = 130; ein[P_DREH] = 0; ein[P_WIRBEL] = 3; int ib = 0;
#ifdef TDI
  if (getenv("NEBEN")) nurNeben = 1;
#endif
  while (ib < nb && bz[ib] < 0) { if (bn[ib] < 100) ein[bn[ib]] = bw[ib]; ib++; }
  start_(48000, t, k); if (getenv("SAAT")) zufallsstand = 7919u*atoi(getenv("SAAT")) + 1; clock_t c0 = clock(); double pz = 0, ms = 0; int pn_ = 0; double pm = 0; f pmax = 0;
  for (double z = 0; z < sek; z += 128/48000.) {
    while (ib < nb && bz[ib] <= z) { if (bn[ib] >= 100) setze_(bn[ib] - 100, bw[ib]); else { ein[bn[ib]] = bw[ib]; if (bn[ib] == P_KURBEL || bn[ib] == P_WOLLE || bn[ib] == P_KAT || bn[ib] == P_ANLAGE || bn[ib] == P_FAECHER || bn[ib] == P_WEITE || bn[ib] == P_KRUEMMER) umbau_(); } ib++; }
    rechne_(128); fwrite(aus, 4, 256, o); ms += info[4]; pn_++; for (int i = 0; i < 256; i++) pm += aus[i]*aus[i]; for (int j = 0; j < NZYL; j++) pmax = fmaxf(pmax, Z[j].p);
#ifdef TDI
    if (z >= pz) { pz += prot; printf("%6.2f n %5.0f gang %.0f v %5.1f M %6.1f q %4.1f vor %.0f soi %5.1f lade %.2f tu %.2f T3 %4.0f vtg %.2f lader %5.1f rail %.0f luft %.2f x %.2f agr %.2f wk %.2f pmax %5.1f eff %.4f  %.0f dBA spitze %.0f innen %.1f uS %.0f mVd %.3f\n", z, info[0], info[2], info[3]*3.6, info[4], info[17], info[18], info[49], info[43], info[47], info[48], info[44], info[42], info[45], luftKg*1e3, restgas, agr, wk, pmax*1e-5, sqrt(pm/(pn_*256 + 1)), info[32], info[33], info[36], uS[0], mVd); pmax = 0; pm = 0; pn_ = 0; } }
#else
    if (z >= pz) { pz += prot; printf("%6.2f n %5.0f gang %.0f v %5.1f M %6.1f pl %5.3f gas %.2f kl %.1f sch %.0f rest %.3f fuell %.3f pmax %5.1f eff %.4f krit %.0f luft %.1f spaet %.0f  %.0f dBA spitze %.0f ueb %.1f/%.1f innen %.1f\n", z, info[0], info[2], info[3]*3.6, ms/pn_, plP/1e5, hatGas, klappe, info[8], restgas, fuell, pmax/1e5, sqrt(pm/pn_/256), info[31], info[17], info[18], info[32], info[33], info[34], info[35], info[36]); ms = 0; pn_ = 0; pm = 0; pmax = 0; } }
#endif
  if (info[31] > 0) printf("ABSTURZ %.0f mal, zuletzt bei %.0f\n", info[31], info[19]);
  double cpu = (double)(clock() - c0)/CLOCKS_PER_SEC; fprintf(stderr, "%d Zellen, Rechenzeit %.2f s fuer %.1f s Klang = %.0f %%\n", nZ, cpu, sek, 100*cpu/sek); fclose(o); return 0; }
