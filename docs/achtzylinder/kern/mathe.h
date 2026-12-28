// Kleine Mathematik ohne Bibliothek, damit derselbe Code als WebAssembly und nativ läuft
typedef float f;
typedef unsigned int u32;
#define PI 3.14159265358979f
#define INL static inline __attribute__((always_inline))
INL f wurzel(f x) { return __builtin_sqrtf(x); }
INL f betrag(f x) { return __builtin_fabsf(x); }
INL f mini(f a, f b) { return a < b ? a : b; }
INL f maxi(f a, f b) { return a > b ? a : b; }
INL f grenze(f x, f a, f b) { return x < a ? a : x > b ? b : x; }
INL f boden(f x) { return __builtin_floorf(x); }
INL f mische(f a, f b, f t) { return a + (b - a)*t; }
INL f stufe(f x, f a, f b) { f t = grenze((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t); }
static f ex(f x) { // e^x
  x = grenze(x*1.44269504f, -120, 120); f k = boden(x + .5f), y = (x - k)*.69314718f;
  f s = 1 + y*(1 + y*(.5f + y*(.16666667f + y*(.04166667f + y*(.00833333f + y*.00138889f)))));
  union { int i; f v; } w; w.i = ((int)k + 127) << 23; return s*w.v;
}
static f ln(f x) {
  union { f v; int i; } w; w.v = maxi(x, 1e-30f); int k = ((w.i >> 23) & 255) - 127; w.i = (w.i & 0x7fffff) | 0x3f800000;
  f m = w.v; if (m > 1.41421356f) { m *= .5f; k++; } f t = (m - 1)/(m + 1), q = t*t;
  return k*.69314718f + 2*t*(1 + q*(.33333333f + q*(.2f + q*(.14285714f + q*.11111111f))));
}
INL f hoch(f x, f y) { return ex(y*ln(x)); }
static f sinus(f x) {
  f k = boden(x*(.5f/PI) + .5f); x -= k*2*PI; if (x > PI/2) x = PI - x; else if (x < -PI/2) x = -PI - x;
  f q = x*x; return x*(1 + q*(-.16666667f + q*(.00833333f + q*(-.000198413f + q*2.7557e-6f))));
}
INL f cosinus(f x) { return sinus(x + PI/2); }
static u32 zufallsstand = 2463534242u;
INL f zufall(void) { u32 x = zufallsstand; x ^= x << 13; x ^= x >> 17; x ^= x << 5; zufallsstand = x; return (int)x*4.656613e-10f; } // -1..1
INL f glocke(void) { return (zufall() + zufall() + zufall())*1.0f; } // Streuung 1
