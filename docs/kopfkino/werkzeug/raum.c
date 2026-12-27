// Klangmaschine: 32 Schallquellen im Raum, für beide Ohren einzeln gerechnet. Übersetzen: werkzeug/raum.sh
// Achsen in Metern: x rechts, y vorn, z oben, Nullpunkt ist der Kopf. Direktschall mit gemessenen Ohrfiltern, Laufzeit um den Kopf und
// Nahfeld; Wände als Spiegelquellen und Nachhall als Ambisonics dritter Ordnung, damit auch der Raum stehen bleibt, wenn sich der Kopf dreht.
#define FS 48000.f
#define CS 343.f
#define N 128
#define NS 32
#define NE 12
#define RL 16384
#define RM (RL - 1)
#define NT 112
#define NA 16
#define ND 128
#define NB 18
#define NC 512
#define PI 3.14159265f
#define EXP(n) __attribute__((export_name(#n))) n
typedef float v4 __attribute__((vector_size(16), aligned(4)));
typedef float f32; typedef signed short i16;
static inline f32 wurzel(f32 x) { return __builtin_sqrtf(x > 0 ? x : 0); }
static inline f32 ab(f32 x) { return __builtin_fabsf(x); }
static inline f32 kl(f32 x, f32 a, f32 b) { return x < a ? a : x > b ? b : x; }
static f32 acosf_(f32 x) { f32 n = x < 0, a = ab(x); if (a > 1) a = 1; f32 r = (((-0.0187293f * a + 0.0742610f) * a - 0.2121144f) * a + 1.5707288f) * wurzel(1 - a); return n ? PI - r : r; }
static f32 atan2f_(f32 y, f32 x) { f32 ax = ab(x), ay = ab(y), m = ax > ay ? ax : ay; if (m < 1e-9f) return 0; f32 a = (ax < ay ? ax : ay) / m, s = a * a, r = ((((-0.0117191f * s + 0.0526533f) * s - 0.1164329f) * s + 0.1935406f) * s - 0.3326236f) * s + 0.9999772f; r *= a; if (ay > ax) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r; }
static f32 log2_(f32 x) { union { f32 f; unsigned i; } u = { x }; f32 e = (f32)((int)(u.i >> 23) - 127); u.i = (u.i & 0x7fffff) | 0x3f800000; f32 m = u.f; return e + ((((-0.0821343f * m + 0.6491732f) * m - 2.1200906f) * m + 4.0700908f) * m - 2.5170f); }
static f32 exp2_(f32 x) { x = kl(x, -100, 100); int i = (int)(x + 200) - 200; f32 f = x - i; union { unsigned i; f32 f; } u; u.i = (unsigned)(i + 127) << 23; return u.f * (1 + f * (.6931472f + f * (.2402265f + f * (.0555041f + f * .0096181f + f * f * .0013333f)))); }

// ---------- Daten vom Hauptprogramm
static f32 RI[37 * 72 * 96], RE[37 * 72], NAH[10 * 19 * 24], DEC[NA][ND], DE1[4][ND], RHO[10], LR[10], OHR[3], A = .094f;
f32 *EXP(p_ri)(void) { return RI; } f32 *EXP(p_re)(void) { return RE; } f32 *EXP(p_nah)(void) { return NAH; } f32 *EXP(p_dec)(void) { return &DEC[0][0]; } f32 *EXP(p_de1)(void) { return &DE1[0][0]; } void EXP(radius)(f32 a) { A = a; } f32 *EXP(p_rho)(void) { return RHO; } f32 *EXP(p_ohr)(void) { return OHR; }
static f32 EIN[NE][N], AUS[2][N]; f32 *EXP(p_ein)(int i) { return EIN[i]; } f32 *EXP(p_aus)(void) { return &AUS[0][0]; }
static f32 SEND[N], ORT[4][ND + N], DAZU[2][N]; static int frei = 0; f32 *EXP(p_send)(void) { return SEND; } f32 *EXP(p_ort)(int c) { return ORT[c] + ND; } f32 *EXP(p_dazu)(void) { return &DAZU[0][0]; } void EXP(offen)(int o) { frei = o; } // offen: Begrenzer erst nach dem Ort
static struct { i16 *p; int n; } K[NC]; void EXP(clip)(int i, int p, int n) { K[i].p = (i16 *)(__SIZE_TYPE__)p; K[i].n = n; }

typedef struct { int k, an, loop, weich, ende; double pos; f32 r, rz, g, h, dh; } Stimme;  // eine Aufnahme, die gerade läuft
typedef struct {
  int art, ein, aktiv, neu, still; f32 p[3], g, gz, gk, hall, hz, tp, tpz, tz, tz2, nah;       // art: 0 aus, 1 voll, 2 nur Raum, 3 im Kopf
  Stimme s[3]; f32 ring[RL], dumpf[RL], d; f32 h[2][NT], v[2][NT + N], del[2]; f32 bg[NB][NA], bd[NB]; f32 pegel;
} Quelle;
static Quelle Q[NS]; static int W; static f32 KQ[4] = {0, 0, 0, 1}, KP[3], R[9];
static struct { f32 w[6], refl, damp, frueh, spaet, lo, hi, groesse; } Z = {{-2, 2, -2, 2, -1.2f, 1.4f}, .6f, .5f, .5f, .2f, .4f, .25f, 1};
static f32 AMB[NA][ND + N];

void EXP(quelle)(int i, int art, int ein) { Quelle *q = Q + i; q->art = art; q->ein = ein; q->neu = 1; if (!q->tpz) q->tp = q->tpz = 1; }
void EXP(ort)(int i, f32 x, f32 y, f32 z, int neu) { Quelle *q = Q + i; q->p[0] = x; q->p[1] = y; q->p[2] = z; if (neu) q->neu = 1; }
void EXP(pegel)(int i, f32 g, f32 zeit) { Quelle *q = Q + i; q->gz = g; q->gk = zeit < .003f ? 1 : 1 - exp2_(-1.4427f * N / FS / zeit); }
void EXP(hall)(int i, f32 h) { Q[i].hz = h; }
void EXP(nahkraft)(int i, f32 n) { Q[i].nah = n; }
void EXP(dumpf)(int i, f32 hz) { Q[i].tpz = hz > 18000 ? 1 : 1 - exp2_(-1.4427f * 2 * PI * hz / FS); }
int EXP(spiel)(int i, int k, f32 r, f32 g, int loop, f32 von, f32 an) {
  Quelle *q = Q + i; if (!K[k].p) return 0; Stimme *s = q->s; for (int j = 0; j < 3; j++) { if (!q->s[j].an) { s = q->s + j; break; } if (q->s[j].h * q->s[j].g < s->h * s->g) s = q->s + j; }
  s->k = k; s->pos = von * K[k].n; s->r = s->rz = r; s->g = g; s->loop = loop; s->h = an > 0 ? 0 : 1; s->dh = an > 0 ? 1 / (an * FS) : 0; s->an = 1; s->ende = 0; q->still = 0; return 1;
}
void EXP(tempo)(int i, f32 r) { for (int j = 0; j < 3; j++) Q[i].s[j].rz = r; }
void EXP(stopp)(int i, f32 zeit) { for (int j = 0; j < 3; j++) { Stimme *s = Q[i].s + j; if (s->an) { s->ende = 1; s->dh = -1 / ((zeit > .002f ? zeit : .002f) * FS); } } }
void EXP(kopf)(f32 x, f32 y, f32 z, f32 w, f32 px, f32 py, f32 pz) { KQ[0] = x; KQ[1] = y; KQ[2] = z; KQ[3] = w; KP[0] = px; KP[1] = py; KP[2] = pz; }
void EXP(raumform)(f32 x0, f32 x1, f32 y0, f32 y1, f32 z0, f32 z1) { f32 a[6] = {x0, x1, y0, y1, z0, z1}; for (int i = 0; i < 6; i++) Z.w[i] = a[i]; }
void EXP(raumklang)(f32 refl, f32 damp, f32 frueh, f32 spaet, f32 lo, f32 hi, f32 groesse) { Z.refl = refl; Z.damp = damp; Z.frueh = frueh; Z.spaet = spaet; Z.lo = lo; Z.hi = hi; Z.groesse = groesse; }
f32 EXP(lautheit)(int i) { return Q[i].pegel; }

// ---------- Hilfen
static void falte(const f32 *restrict x, const f32 *restrict h, int nt, f32 *restrict y) { // y[n] += Summe h[k] x[n - k]; x zeigt auf den ersten neuen Wert
  for (int n = 0; n < N; n += 16) { v4 a = {0}, b = {0}, c = {0}, d = {0}; const f32 *p = x + n; for (int k = 0; k < nt; k++) { v4 g = {h[k], h[k], h[k], h[k]}; const f32 *q = p - k; a += g * *(const v4 *)q; b += g * *(const v4 *)(q + 4); c += g * *(const v4 *)(q + 8); d += g * *(const v4 *)(q + 12); } *(v4 *)(y + n) += a; *(v4 *)(y + n + 4) += b; *(v4 *)(y + n + 8) += c; *(v4 *)(y + n + 12) += d; }
}
static void sh(f32 x, f32 y, f32 z, f32 *o) { // Kugelfunktionen, x vorn, y links, z oben, ACN/N3D
  f32 x2 = x * x, y2 = y * y, z2 = z * z; o[0] = 1; o[1] = 1.7320508f * y; o[2] = 1.7320508f * z; o[3] = 1.7320508f * x; o[4] = 3.8729833f * x * y; o[5] = 3.8729833f * y * z; o[6] = 1.1180340f * (3 * z2 - 1); o[7] = 3.8729833f * x * z; o[8] = 1.9364917f * (x2 - y2);
  o[9] = 2.0916501f * y * (3 * x2 - y2); o[10] = 10.2469508f * x * y * z; o[11] = 1.6201852f * y * (5 * z2 - 1); o[12] = 1.3228757f * z * (5 * z2 - 3); o[13] = 1.6201852f * x * (5 * z2 - 1); o[14] = 5.1234754f * z * (x2 - y2); o[15] = 2.0916501f * x * (x2 - 3 * y2);
}
static void inKopf(const f32 *w, f32 *k) { f32 a = w[0] - KP[0], b = w[1] - KP[1], c = w[2] - KP[2]; k[0] = R[0] * a + R[3] * b + R[6] * c; k[1] = R[1] * a + R[4] * b + R[7] * c; k[2] = R[2] * a + R[5] * b + R[8] * c; }

/** Filter und Laufzeit für ein Ohr. p im Kopf, für das rechte Ohr gespiegelt */
static f32 ohr(const f32 *p, f32 g, f32 *h) {
  f32 r = wurzel(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); f32 q[3] = {p[0], p[1], p[2]}; if (r < .105f) { f32 k = r > .001f ? .105f / r : 0; for (int i = 0; i < 3; i++) q[i] = k ? p[i] * k : (i == 1) * .105f; r = .105f; }
  f32 c = (q[0] * OHR[0] + q[1] * OHR[1] + q[2] * OHR[2]) / r, th = acosf_(kl(c, -1, 1)), t0 = acosf_(A / r), weg = th < t0 ? wurzel(r * r + A * A - 2 * A * r * kl(c, -1, 1)) : wurzel(r * r - A * A) + A * (th - t0);
  // Blickrichtung aufs Ohr: ganz nah zählt halb die Richtung vom Ohr aus
  f32 u = .5f * kl((1 - r) * 2, 0, 1), z[3], l = 0; for (int i = 0; i < 3; i++) { z[i] = q[i] - OHR[i] * A; l += z[i] * z[i]; } l = 1 / wurzel(l + 1e-9f); f32 b[3], m = 0; for (int i = 0; i < 3; i++) { b[i] = q[i] / r * (1 - u) + z[i] * l * u; m += b[i] * b[i]; } m = 1 / wurzel(m + 1e-9f);
  f32 az = atan2f_(-b[0], b[1]) * (36 / PI), el = 18 + (90 - acosf_(kl(b[2] * m, -1, 1)) * (180 / PI)) / 5; if (az < 0) az += 72; int i0 = (int)az % 72, i1 = (i0 + 1) % 72, j0 = (int)kl(el, 0, 35.999f); f32 fa = az - (int)az, fe = kl(el - j0, 0, 1), w[4] = {(1 - fa) * (1 - fe), fa * (1 - fe), (1 - fa) * fe, fa * fe}; int ix[4] = {j0 * 72 + i0, j0 * 72 + i1, (j0 + 1) * 72 + i0, (j0 + 1) * 72 + i1};
  f32 t[96]; const f32 *a0 = RI + ix[0] * 96, *a1 = RI + ix[1] * 96, *a2 = RI + ix[2] * 96, *a3 = RI + ix[3] * 96; f32 rest = 0; for (int i = 0; i < 4; i++) { rest += w[i] * RE[ix[i]]; w[i] *= g; } for (int k = 0; k < 96; k++) t[k] = a0[k] * w[0] + a1[k] * w[1] + a2[k] * w[2] + a3[k] * w[3];
  for (int k = 0; k < NT; k++) h[k] = k < 96 && r > 1.45f ? t[k] : 0;
  if (r <= 1.45f) { f32 x = th * (18 / PI); int x0 = (int)kl(x, 0, 17); x -= x0; x = kl(x, 0, 1); f32 lr = log2_(r); int j = 0; while (j < 8 && lr > LR[j + 1]) j++; f32 y = kl((lr - LR[j]) / (LR[j + 1] - LR[j]), 0, 1), n[24]; const f32 *q0 = NAH + (j * 19 + x0) * 24, *q1 = q0 + 24, *q2 = q0 + 19 * 24, *q3 = q2 + 24; for (int k = 0; k < 24; k++) n[k] = (q0[k] * (1 - x) + q1[k] * x) * (1 - y) + (q2[k] * (1 - x) + q3[k] * x) * y;
    for (int m2 = 0; m2 < 24; m2++) { f32 s = n[m2]; int e = NT - m2 < 96 ? NT - m2 : 96; f32 *hh = h + m2; for (int k = 0; k < e; k++) hh[k] += s * t[k]; } }
  return weg / CS * FS + rest;
}
static inline f32 lies(const f32 *r, f32 d, int n) { // d Werte vor Position W + n, kubisch
  f32 p = (f32)(n + RL) - d; int i = (int)p; f32 f = p - i; i += W; f32 a = r[(i - 1) & RM], b = r[i & RM], c = r[(i + 1) & RM], e = r[(i + 2) & RM]; f32 c1 = .5f * (c - a), c2 = a - 2.5f * b + 2 * c - .5f * e, c3 = .5f * (e - a) + 1.5f * (b - c); return ((c3 * f + c2) * f + c1) * f + b;
}

// ---------- Nachhall: 16 Leitungen, jede kommt aus einer festen Richtung im Raum
#define FL 8192
static const int LAENGE[16] = {1009, 1153, 1283, 1433, 1583, 1753, 1931, 2129, 2339, 2551, 2789, 3049, 3331, 3637, 3967, 4327};
static f32 FD[16][FL], FT[16], FG[16][NA], FR[16][3], GR = 1; static int FW; static f32 PH;
static void nachhall(const f32 *in) {
  f32 lo[16], hi[16], g2[16][NA], off[16]; GR += (Z.groesse - GR) * .01f; PH += N / FS; if (PH > 1000) PH -= 1000;
  for (int i = 0; i < 16; i++) { f32 L = LAENGE[i] * GR; if (L > FL - 200) L = FL - 200; off[i] = L; f32 a = exp2_(-9.965784f * L / FS / Z.lo), b = exp2_(-9.965784f * L / FS / Z.hi), q = b / a; lo[i] = a; hi[i] = kl((1 - q) / (1 + q) * 1.0f, 0, .97f); f32 k[3], *w = FR[i]; k[0] = R[0] * w[0] + R[3] * w[1] + R[6] * w[2]; k[1] = R[1] * w[0] + R[4] * w[1] + R[7] * w[2]; k[2] = R[2] * w[0] + R[5] * w[1] + R[8] * w[2]; sh(k[1], -k[0], k[2], g2[i]); }
  static f32 o[16][N]; f32 e = Z.spaet * .25f;
  for (int n = 0; n < N; n++) { f32 x[16]; for (int i = 0; i < 16; i++) { f32 p = FW + n + FL - off[i]; int j = (int)p; f32 f = p - j, y = FD[i][j & (FL - 1)] * (1 - f) + FD[i][(j + 1) & (FL - 1)] * f; FT[i] += (y - FT[i]) * (1 - hi[i]); y = FT[i] * lo[i]; x[i] = y; o[i][n] = y * e; }
    for (int s = 1; s < 16; s *= 2) for (int i = 0; i < 16; i += 2 * s) for (int j = i; j < i + s; j++) { f32 a = x[j], b = x[j + s]; x[j] = a + b; x[j + s] = a - b; }
    f32 u = in[n]; for (int i = 0; i < 16; i++) FD[i][(FW + n) & (FL - 1)] = x[i] * .25f + ((i * 7) & 4 ? -u : u); }
  FW = (FW + N) & (FL - 1);
  for (int i = 0; i < 16; i++) for (int c = 0; c < NA; c++) { f32 g = FG[i][c], d = (g2[i][c] - g) / N, *z = AMB[c] + ND, *y = o[i]; for (int n = 0; n < N; n++) z[n] += y[n] * (g + d * n); FG[i][c] = g2[i][c]; }
}

// ---------- ein Block von 128 Werten
typedef struct { f32 z[2][64], g, s; int w, an; } Grenze; static Grenze BG[2];
static void begrenze(Grenze *b, f32 (*x)[N], f32 gesamt) { // Begrenzer mit etwas Vorausschau
  if (!b->an) { b->an = 1; b->g = b->s = 1; } for (int n = 0; n < N; n++) { f32 a = x[0][n] * gesamt, c = x[1][n] * gesamt, m = ab(a) > ab(c) ? ab(a) : ab(c), zi = m > .89f ? .89f / m : 1; if (zi < b->s) b->s = zi; else b->s += (1 - b->s) * .00012f; b->g += (b->s - b->g) * .06f; f32 o0 = b->z[0][b->w], o1 = b->z[1][b->w]; b->z[0][b->w] = a; b->z[1][b->w] = c; b->w = (b->w + 1) & 63; x[0][n] = kl(o0 * b->g, -.98f, .98f); x[1][n] = kl(o1 * b->g, -.98f, .98f); }
}
/** Echte Orte und echter Nachhall: Ambisonics erster Ordnung (ACN, N3D) mit dem Kopf drehen, auf die Ohren rechnen, zur Klangmaschine mischen */
void EXP(bett)(int leer) {
  static f32 R0[9] = {1, 0, 0, 0, 1, 0, 0, 0, 1}, D[4][ND + N]; f32 (*x)[N] = DAZU;
  for (int c = 0; c < 4; c++) { for (int n = 0; n < ND; n++) D[c][n] = D[c][n + N]; }
  for (int n = 0; n < N; n++) { f32 t = (n + 1) / (f32)N, y = ORT[1][ND + n], z = ORT[2][ND + n], v = ORT[3][ND + n], q[9]; for (int i = 0; i < 9; i++) q[i] = R0[i] + (R[i] - R0[i]) * t; f32 r = -y; D[0][ND + n] = ORT[0][ND + n]; D[1][ND + n] = -(q[0] * r + q[3] * v + q[6] * z); D[3][ND + n] = q[1] * r + q[4] * v + q[7] * z; D[2][ND + n] = q[2] * r + q[5] * v + q[8] * z; }
  for (int i = 0; i < 9; i++) R0[i] = R[i];
  if (!leer) for (int c = 0; c < 4; c++) { f32 t[N] = {0}; falte(D[c] + ND, DE1[c], ND, t); f32 s = c == 1 ? -1 : 1; for (int n = 0; n < N; n++) { x[0][n] += t[n]; x[1][n] += s * t[n]; } }
  begrenze(BG + 1, x, 1);
}
void EXP(start)(void) { for (int i = 0; i < 10; i++) LR[i] = log2_(RHO[i]); for (int i = 0; i < 16; i++) { f32 z = 1 - (2 * i + 1) / 16.f, r = wurzel(1 - z * z), a = i * 2.39996323f, s = 0, c = 0; a -= 2 * PI * (int)(a / (2 * PI)); f32 x2, t = a > PI ? a - 2 * PI : a; { f32 u = t, q = 1, S = 0, C = 0; for (int k = 0; k < 12; k++) { if (k & 1) S += (k & 2 ? -q : q); else C += (k & 2 ? -q : q); q *= u / (k + 1); } s = S; c = C; } x2 = r; FR[i][0] = x2 * s; FR[i][1] = x2 * c; FR[i][2] = z; } for (int i = 0; i < NS; i++) Q[i].nah = 1; }
int EXP(block)(f32 gesamt) {
  f32 x = KQ[0], y = KQ[1], z = KQ[2], w = KQ[3]; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
  f32 fd[N] = {0}; for (int e = 0; e < 2; e++) for (int n = 0; n < N; n++) AUS[e][n] = 0; for (int c = 0; c < NA; c++) { for (int n = 0; n < ND; n++) AMB[c][n] = AMB[c][n + N]; for (int n = ND; n < ND + N; n++) AMB[c][n] = 0; }
  int aktiv = 0; static f32 b[N];
  for (int i = 0; i < NS; i++) {
    Quelle *q = Q + i; if (!q->art) continue; int laut = 0; for (int n = 0; n < N; n++) b[n] = 0;
    if (q->ein >= 0) { for (int n = 0; n < N; n++) { b[n] = EIN[q->ein][n]; laut |= ab(b[n]) > 1e-6f; } }
    for (int j = 0; j < 3; j++) { Stimme *s = q->s + j; if (s->an && !K[s->k].p) s->an = 0; if (!s->an) continue; laut = 1; const i16 *p = K[s->k].p; int L = K[s->k].n, X = L / 4 < 4800 ? L / 4 : 4800; f32 dr = (s->rz - s->r) / N;
      for (int n = 0; n < N; n++) { int k = (int)s->pos; if (!s->loop && k >= L - 2) { s->an = 0; break; } f32 f = (f32)(s->pos - k), a = k ? p[k - 1] : 0, c = p[k], d = p[k + 1 < L ? k + 1 : L - 1], e = p[k + 2 < L ? k + 2 : L - 1], c1 = .5f * (d - a), c2 = a - 2.5f * c + 2 * d - .5f * e, c3 = .5f * (e - a) + 1.5f * (c - d), v = ((c3 * f + c2) * f + c1) * f + c;
        if (s->loop && k > L - X) { f32 t = (f32)(k - (L - X)) / X; int m = k - (L - X); v = v * wurzel(1 - t) + (p[m] * (1 - f) + p[m + 1] * f) * wurzel(t); } // Schleife überblenden
        if (s->dh) { s->h += s->dh; if (s->h >= 1) { s->h = 1; s->dh = 0; } if (s->h <= 0 && s->ende) { s->an = 0; break; } } b[n] += v * s->g * s->h * (1 / 32768.f); s->r += dr; s->pos += s->r; if (s->loop && s->pos >= L - 1) s->pos -= L - X; } s->r = s->rz; }
    f32 g0 = q->g; q->g += (q->gz - q->g) * q->gk; q->tp += (q->tpz - q->tp) * .1f; q->hall += (q->hz - q->hall) * .05f; if (ab(q->g) < 1e-5f && q->gz == 0) q->g = 0; if (laut && (q->g || g0)) q->still = 0; else if (q->still < 200) q->still++;
    f32 dg = (q->g - g0) / N, e2 = 0, tp = q->tp, da = 1 - .92f * Z.damp; for (int n = 0; n < N; n++) { f32 v = b[n] * (g0 + dg * n); q->tz += (v - q->tz) * tp; q->tz2 += (q->tz - q->tz2) * tp; v = tp >= .999f ? v : q->tz2; b[n] = v; e2 += v * v; q->ring[(W + n) & RM] = v; q->d += (v - q->d) * da; q->dumpf[(W + n) & RM] = q->d; } q->pegel += (wurzel(e2 / N) - q->pegel) * .2f;
    if (q->still > 130) { q->neu = 1; continue; } aktiv++; // alles verklungen
    if (q->art == 3) { for (int n = 0; n < N; n++) { AUS[0][n] += b[n]; AUS[1][n] += b[n]; } continue; }
    f32 p[3]; inKopf(q->p, p); f32 r = wurzel(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); int neu = q->neu; q->neu = 0;
    if (q->art == 1) { // Direktschall: jedes Ohr mit eigener Laufzeit und eigenem Filter, von Block zu Block überblendet
      f32 v = 1 / kl(r, .12f, 1e4f); if (q->nah != 1) v = exp2_(log2_(v) * q->nah);
      for (int o = 0; o < 2; o++) { f32 h[NT], m[3] = {o ? -p[0] : p[0], p[1], p[2]}, de = ohr(m, v, h), d0 = q->del[o]; f32 *x2 = q->v[o]; de = kl(de, 4, RL - 400); if (neu) { d0 = de; for (int k = 0; k < NT; k++) { q->h[o][k] = 0; } for (int n = 0; n < NT; n++) x2[n] = 0; } else for (int n = 0; n < NT; n++) x2[n] = x2[n + N];
        f32 dd = (de - d0) / N; for (int n = 0; n < N; n++) x2[NT + n] = lies(q->ring, d0 + dd * (n + 1), n); q->del[o] = de;
        f32 t[N] = {0}, u[N] = {0}, dif = 0; for (int k = 0; k < NT; k += 4) dif += ab(h[k] - q->h[o][k]); falte(x2 + NT, h, NT, t); if (dif > 1e-7f) { falte(x2 + NT, q->h[o], NT, u); for (int n = 0; n < N; n++) { f32 a = (n + 1) / (f32)N; AUS[o][n] += t[n] * a + u[n] * (1 - a); } } else for (int n = 0; n < N; n++) AUS[o][n] += t[n]; for (int k = 0; k < NT; k++) q->h[o][k] = h[k]; }
    } else { f32 g[NA], l = 1 / (r + 1e-6f); sh(p[1] * l, -p[0] * l, p[2] * l, g); f32 v = 1 / kl(r, .3f, 1e4f); for (int c = 0; c < NA; c++) { f32 a = neu ? 0 : q->bg[0][c], d = (g[c] * v - a) / N, *zz = AMB[c] + ND; for (int n = 0; n < N; n++) zz[n] += b[n] * (a + d * n); q->bg[0][c] = g[c] * v; } }
    // Wände: 6 erste und 12 zweite Spiegelungen
    if (q->art == 1 && Z.frueh > .001f) for (int k = 0; k < NB; k++) {
      f32 s[3] = {q->p[0], q->p[1], q->p[2]}, a = Z.refl * Z.frueh; if (k < 6) s[k / 2] = 2 * Z.w[k] - s[k / 2]; else { int m = k - 6, e = m / 4, a1 = e == 2, a2 = e == 0 ? 1 : 2; s[a1] = 2 * Z.w[a1 * 2 + (m & 1)] - s[a1]; s[a2] = 2 * Z.w[a2 * 2 + ((m >> 1) & 1)] - s[a2]; a *= Z.refl; }
      f32 u[3], g[NA]; inKopf(s, u); f32 l = wurzel(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]), li = 1 / (l + .001f); sh(u[1] * li, -u[0] * li, u[2] * li, g); a /= kl(l, .5f, 1e4f); f32 de = kl(l / CS * FS - 36, 2, RL - 400), d0 = neu ? de : q->bd[k], dd = (de - d0) / N; q->bd[k] = de; f32 t[N]; for (int n = 0; n < N; n++) { f32 pp = (f32)(n + RL) - d0 - dd * n; int j = (int)pp; f32 f = pp - j; t[n] = q->dumpf[(W + j) & RM] * (1 - f) + q->dumpf[(W + j + 1) & RM] * f; }
      for (int c = 0; c < NA; c++) { f32 a0 = neu ? 0 : q->bg[k][c], d = (g[c] * a - a0) / N, *zz = AMB[c] + ND; for (int n = 0; n < N; n++) zz[n] += t[n] * (a0 + d * n); q->bg[k][c] = g[c] * a; } }
    f32 ha = q->hall; if (ha > 1e-4f) for (int n = 0; n < N; n++) fd[n] += b[n] * ha;
  }
  nachhall(fd); W = (W + N) & RM;
  for (int c = 0; c < NA; c++) { f32 t[N] = {0}; falte(AMB[c] + ND, DEC[c], ND, t); int l = c < 1 ? 0 : c < 4 ? 1 : c < 9 ? 2 : 3, m = c - l * l - l; f32 s = m < 0 ? -1 : 1; for (int n = 0; n < N; n++) { AUS[0][n] += t[n]; AUS[1][n] += s * t[n]; } }
  if (frei) { for (int n = 0; n < N; n++) { AUS[0][n] *= gesamt; AUS[1][n] *= gesamt; SEND[n] = fd[n] * gesamt; } } else begrenze(BG, AUS, gesamt);
  return aktiv;
}
void *memcpy(void *d, const void *s, __SIZE_TYPE__ n) { char *a = d; const char *b = s; while (n--) *a++ = *b++; return d; }
void *memset(void *d, int c, __SIZE_TYPE__ n) { char *a = d; while (n--) *a++ = c; return d; }
