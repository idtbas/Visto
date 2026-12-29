// ---------- Mündungen: Abstrahlung nach dem Strahler am offenen Rohrende (Reihe aus Masse und Strahlungswiderstand) ----------
typedef struct { int ro, re, seite; f iL, uv, aus; } Mund;   // aus: Ausdehnung durch Flammen vor dem Rohr
static Mund M[20]; static int nM; static f uS[2], aS[2], nMs[2], flamme[2]; // Mündungen; je Seite Geschwindigkeit, Fläche, Flamme
static f quelle[4];                // dQ/dt links, rechts, Ansaugung; Zwischensumme je Teilschritt
INL f mund(Mund *q) {
  Ende E = ende(q->ro, q->re); const f zr = 1.5f*1.2f*343, z = E.r*E.c, a = wurzel(E.A/PI);
  f v = (E.P - P0 + zr*q->iL)/(z + zr); if (v < 0) { f k = 1.2f*1.4f*.5f*betrag(q->uv); v = (E.P - P0 + zr*q->iL)/(z + zr + k); }
  v = grenze(v, -300, .97f*E.c); f pr_ = zr*(v - q->iL), ps = E.P - z*v; q->iL += dt*pr_/(1.2f*.6133f*a);
  f rf = v > 0 ? E.r + (ps - E.p)/(E.c*E.c) : ps/(RG*T0);
  rand_(q->ro, q->re, &E, rf*v*E.A, ps, (R[q->ro].luft ? GF/(GF - 1) : GA/(GA - 1))*RG*T0);
  f d = (v - q->uv)*E.A/dt; q->uv = v; if (q->seite < 2) { uS[q->seite] = maxi(uS[q->seite], v); }
  if (gem && q->seite < 2) { int i = R[q->ro].s + R[q->ro].n - 1; Y[i+1] = 0; gl[i+1] = gl[i]; // Gemisch, das brennend ins Freie tritt, dehnt sich dort aus
    f *F = &flamme[q->seite], hz_ = v > 0 && (gl[i] > .5f || *F > .05f) ? rf*v*E.A*Y[i] : 0, au = 2.82e-6f*2.8e6f*hz_, alt = q->aus; q->aus += (au - alt)*mini(1, dt*900); d += (q->aus - alt)/dt; *F += (mini(1, hz_*40) + (gl[i] > .5f && Y[i] > .05f ? .3f : 0) - *F)*dt*120; }
  return d;
}
