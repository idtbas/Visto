// Anatomie-Kern: haelt den Koerper bei jeder Reglerstellung glaubwuerdig.
// Jede Regel begrenzt das Verhaeltnis zweier Koerpermasse. Wird eine Grenze erreicht, ziehen die beteiligten Stellen gemeinsam nach:
// Der Regler wirkt weiter, aber der Rest des Koerpers geht mit – wie bei einem echten Koerper.
// Die Wirkung jedes Reglers auf jedes Mass ist am echten Netz vermessen (tools/karada-mund/../karada-anatomie).
import { byId } from './params.js';
const D = /*DATEN*/null;
const TAB = {}, KNIE = .68;
const prep = (b, F) => (TAB[b] ??= (() => { // f, m: Koerper; F, M: Gesicht
  const G = F ? D.G : D, t = D[b], ks = G.k, n = ks.length, def = ks.map((k) => byId[k].def), lo = ks.map((k, i) => (byId[k].min - def[i]) / 100), hi = ks.map((k, i) => (byId[k].max - def[i]) / 100);
  return { ks, n, def, lo, hi, mob: Float64Array.from(G.w), rules: t.map((r) => ({ c: r[2], sh: (r[1] - r[2]) * KNIE, Sh: (r[1] - r[2]) * (1 - KNIE), sl: (r[2] - r[0]) * KNIE, Sl: (r[2] - r[0]) * (1 - KNIE), i: Uint8Array.from(r[3].filter((_, q) => q % 3 === 0)), a: Float64Array.from(r[3].filter((_, q) => q % 3 === 1)), z: Float64Array.from(r[3].filter((_, q) => q % 3 === 2)), b: r[4] })) };
})());
/** Regler -> anatomisch stimmige Regler. Liegt alles im gruenen Bereich, bleibt jeder Wert genau wie eingestellt */
export function natural(p) { const m = p.base === 'm'; return ease(ease(p, prep(m ? 'm' : 'f')), prep(m ? 'M' : 'F', true)); }
function ease(p, T) {
  const { ks, n, def, lo, hi, mob, rules } = T, x = new Float64Array(n); let any = false;
  for (let k = 0; k < n; k++) x[k] = (p[ks[k]] - def[k]) / 100;
  // Jede Grenze ist weich: ab dem Knie (KNIE) nimmt die Wirkung ab, hoert aber nie ganz auf. t = bisherige Gegenkraft je Regel
  const w = new Float64Array(n), t = new Float64Array(rules.length);
  for (let it = 0; it < 300; it++) {
    let most = 0;
    for (let c = 0; c < rules.length; c++) {
      const r = rules[c], m = r.i.length; let y = r.c, g = 0; for (let q = 0; q < m; q++) { const k = r.i[q]; w[k] = x[k] >= 0 ? r.a[q] : r.z[q]; y += w[k] * x[k]; }
      for (let q = 0; q < r.b.length; q += 3) { const i = r.b[q], j = r.b[q + 1], v = r.b[q + 2], u = x[i] > 0 ? x[i] : 0; y += v * u * x[j]; w[j] += v * u; if (u) w[i] += v * x[j]; }
      const up = t[c] > 0 || (t[c] === 0 && y > r.c + r.sh), dn = t[c] < 0 || (t[c] === 0 && y < r.c - r.sl); if (!up && !dn) continue;
      for (let q = 0; q < m; q++) { const k = r.i[q]; if ((x[k] <= lo[k] && (up ? w[k] > 0 : w[k] < 0)) || (x[k] >= hi[k] && (up ? w[k] < 0 : w[k] > 0))) w[k] = 0; g += w[k] * w[k] * mob[k]; } if (g < 1e-9) continue;
      const T0 = Math.abs(t[c]), sg = up ? 1 : -1, S = up ? r.Sh : r.Sl, F = sg * (y - r.c) - (up ? r.sh : r.sl) - S * T0 / (T0 + S), T1 = Math.max(0, T0 + .9 * F / (1 + S * S / ((T0 + S) * (T0 + S)))), d = Math.max(-.5, Math.min(.5, T1 - T0)); any = true; if (Math.abs(d) > most) most = Math.abs(d); t[c] = sg * (T0 + d);
      for (let q = 0; q < m; q++) { const k = r.i[q], v = x[k] - sg * d / g * w[k] * mob[k]; x[k] = v < lo[k] ? lo[k] : v > hi[k] ? hi[k] : v; }
    }
    if (most < .0008) break;
  }
  if (!any) return p; const o = { ...p }; for (let k = 0; k < n; k++) if (mob[k]) o[ks[k]] = def[k] + x[k] * 100; return o;
}
