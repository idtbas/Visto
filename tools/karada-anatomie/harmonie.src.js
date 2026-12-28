// Anatomie-Kern: haelt den Koerper bei jeder Reglerstellung glaubwuerdig.
// Jede Regel (messen.js) begrenzt das Verhaeltnis zweier Koerpermasse. Wird eine Grenze erreicht, ziehen die beteiligten Stellen gemeinsam nach:
// Der Regler wirkt weiter, aber der Rest des Koerpers geht mit – wie bei einem echten Koerper.
// 1. Vorhersage: die Wirkung jedes Reglers auf jedes Mass ist am echten Netz gelernt (tools/karada-anatomie).
// 2. Kontrolle: jede Figur wird fertig geformt und nachgemessen. Liegt ein Mass daneben, wird genau dort nachgezogen, bis alle Regeln gelten.
import { SLIDERS, byId, defaults } from './params.js';
import { sculptBody, boneScales, sculptHead, settle, joints } from './shape.js';
import { RULES, ABS, FR, FA, bodyMeasure, headMeasure, faceMeasure, rate, bounds } from './messen.js';
const D = /*DATEN*/null;
const TAB = {}, KNIE = .68;
const prep = (b, F) => (TAB[b] ??= (() => { // f, m: Koerper; F, M: Gesicht
  const G = F ? D.G : D, t = D[b], ks = G.k, n = ks.length, def = ks.map((k) => byId[k].def), lo = ks.map((k, i) => (byId[k].min - def[i]) / 100), hi = ks.map((k, i) => (byId[k].max - def[i]) / 100);
  return { ks, n, def, lo, hi, mob: Float64Array.from(G.w), lim: F ? bounds(FR, FA, true) : bounds(RULES, ABS[b]), rules: t.map((r) => ({ c: r[2], sh: (r[1] - r[2]) * KNIE, Sh: (r[1] - r[2]) * (1 - KNIE), sl: (r[2] - r[0]) * KNIE, Sl: (r[2] - r[0]) * (1 - KNIE), i: Uint8Array.from(r[3].filter((_, q) => q % 3 === 0)), a: Float64Array.from(r[3].filter((_, q) => q % 3 === 1)), z: Float64Array.from(r[3].filter((_, q) => q % 3 === 2)), b: r[4] })) };
})());
/** Vorhersage. e: Abweichung je Regel, die beim Nachmessen aufgefallen ist */
function ease(p, T, e) {
  const { ks, n, def, lo, hi, mob, rules } = T, x = new Float64Array(n); let any = false;
  for (let k = 0; k < n; k++) x[k] = (p[ks[k]] - def[k]) / 100;
  // Jede Grenze ist weich: ab dem Knie (KNIE) nimmt die Wirkung ab, hoert aber nie ganz auf. t = bisherige Gegenkraft je Regel
  const w = new Float64Array(n), t = new Float64Array(rules.length);
  for (let it = 0; it < 300; it++) {
    let most = 0;
    for (let c = 0; c < rules.length; c++) {
      const r = rules[c], m = r.i.length; let y = r.c + (e ? e[c] : 0), g = 0; for (let q = 0; q < m; q++) { const k = r.i[q]; w[k] = x[k] >= 0 ? r.a[q] : r.z[q]; y += w[k] * x[k]; }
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
/** Liegt schon die Grundfigur (Chibi) auf oder jenseits einer Grenze, braucht es dort etwas Luft, sonst waere jede kleinste Aenderung verboten */
const LUFT = .03;
/** So kleine Ueberschreitungen sieht niemand: dafuer wird nie eine ganze Figur zurueckgenommen */
const KLEIN = .006, fast = (y, lim) => { for (let r = 0; r < lim.length; r++) if (y[r] > lim[r][1] + KLEIN || y[r] < lim[r][0] - KLEIN) return false; return true; };
const miss = (y, lim) => { let b = 0; for (let r = 0; r < lim.length; r++) { const d = y[r] > lim[r][1] ? y[r] - lim[r][1] : y[r] < lim[r][0] ? lim[r][0] - y[r] : 0; if (d > 1e-4) b++; } return b; };
/** Regler k Richtung Grundfigur, dort gelten alle Regeln */
const back = (q, T, on, f) => { const o = { ...q }; for (const k of on) if (T.mob[k]) o[T.ks[k]] = T.def[k] + (q[T.ks[k]] - T.def[k]) * f; return o; };
/** Vorhersage und Kontrolle im Wechsel. mz(q) misst die geformte Figur, lim: Grenzen je Regel, xt: Regler zu den Zusatzregeln, die nur gemessen werden */
function hold(p, T, lim, mz, xt) {
  const R = T.rules, n = lim.length, e = new Float64Array(n); let q = p, y, last = 1e9, worse = 0;
  for (let it = 0; it < 8; it++) {
    q = ease(p, T, e); y = mz(q); if (!miss(y, lim)) return q; let sum = 0, only = true;
    for (let r = 0; r < n; r++) { const d = y[r] > lim[r][1] ? y[r] - lim[r][1] + .0015 : y[r] < lim[r][0] ? y[r] - lim[r][0] - .0015 : 0; if (d && r < R.length) { only = false; sum += Math.abs(d); } e[r] += d * 1.6; }
    if (only || (sum > last * .75 && ++worse > 1)) break; last = sum;
  }
  if (fast(y, lim)) return q;
  // Widersprechen sich die Wuensche, gehen die beteiligten Regler Stueck fuer Stueck Richtung Grundfigur
  for (let it = 0; it < 14; it++) { const on = new Set(); for (let r = 0; r < n; r++) if (y[r] > lim[r][1] || y[r] < lim[r][0]) for (const k of r < R.length ? R[r].i : xt[r - R.length]) on.add(k); q = back(q, T, on, .8); y = mz(q); if (!miss(y, lim)) return q; }
  return q;
}
export const stat = { k: 0, g: 0, hart: 0 };
const BK = SLIDERS.filter((s) => !['gesicht', 'augen', 'haare'].includes(s.group)).map((s) => s.id), FK = [...SLIDERS.filter((s) => ['gesicht', 'augen'].includes(s.group)).map((s) => s.id), 'fat', 'mass', 'chibi'], key = (q, l) => { let s = ''; for (const k of l) s += q[k] + ','; return s; }, NEU = defaults(), TYP = [1, 0, 0, 0, 0, 0, 0, 0];
/** Regler -> anatomisch stimmige Regler. Liegt alles im gruenen Bereich, bleibt jeder Wert genau wie eingestellt.
 *  pre: Grundfigur, w: Gewichte des Gesichtstyps. Liefert q und dazu gleich die fertig geformte Figur (v, def, sc, es, J, bp, hv) */
export function natural(p, pre, w = TYP) {
  const m = p.base === 'm', B = prep(m ? 'm' : 'f'), F = prep(m ? 'M' : 'F', true), q0 = ease(p, B); if (!pre) return { q: ease(q0, F) };
  const n = pre.n, N = (pre.nat ??= { hv: new Float32Array(pre.hn * 3), z: new Map(), g: new Map(), kf: '', t: 0, tab: Array.from({ length: 8 }, () => ({ k: '', t: 0, v: new Float32Array(n * 3), def: new Float32Array(n), bp: new Float32Array(n * 3) })) }); // tab: die letzten geformten Koerper
  const head = (q) => { const k = w.join() + key(q, FK); if (k !== N.kf) { N.kf = k; N.es = sculptHead(pre, q, w, {}, N.hv); N.fm = null; } return (N.fm ??= faceMeasure(pre, N.hv)); };
  const body = (q) => { head(q); const k = key(q, BK) + q.shoes; let c = N.tab.find((x) => x.k === k); if (!c) { c = N.tab.reduce((x, y) => (y.t < x.t ? y : x)); c.k = k; c.kj = N.kf; sculptBody(pre, q, c.v, c.def); c.sc = boneScales(pre, q); c.J = settle(pre, q, c.v, c.sc, N.es, c.bp); c.bm = bodyMeasure(pre, c.bp, c.J, c.sc); } c.t = ++N.t; N.c = c; return headMeasure(pre, c.bm, c.J, c.sc, N.hv); };
  // Bezug: die Grundfigur, gleich gross an Chibi-Anteil, und das unverformte Gesicht dieses Typs
  const gk = w.join(); let g0 = N.g.get(gk); if (!g0) { N.kf = ''; const h = new Float32Array(pre.hn * 3); sculptHead(pre, { ...NEU, base: p.base }, w, {}, h); N.g.set(gk, (g0 = faceMeasure(pre, h))); }
  const zk = p.chibi + gk; let z0 = N.z.get(zk); if (!z0) { if (N.z.size > 200) N.z.clear(); z0 = { ...body({ ...NEU, base: p.base, chibi: p.chibi, shoes: p.shoes }) }; N.z.set(zk, z0); }
  const c0 = rate(z0, z0, RULES, ABS[p.base]), limB = [...B.lim.map(([a, b], i) => [Math.min(a, c0[i] - LUFT), Math.max(b, c0[i] + LUFT)]), [Math.min(-.0015, z0.luecke), 9]];
  const limF = (o) => { // Fuelle, Masse und Chibi praegen das Gesicht mit: so weit reicht der Spielraum mindestens
    const k = gk + key(o, ['fat', 'mass', 'chibi']); if (k !== N.lk) { N.lk = k; const h = (N.hb ??= new Float32Array(pre.hn * 3)); sculptHead(pre, { ...NEU, base: p.base, fat: o.fat, mass: o.mass, chibi: o.chibi }, w, {}, h); const g = faceMeasure(pre, h), a0 = rate(g0, g0, FR, FA, true), a1 = rate(g, g0, FR, FA, true); N.lf = [...F.lim.map(([a, b], i) => [Math.min(a, a0[i], a1[i]), Math.max(b, a0[i], a1[i])]), [0, Math.max(g.falten, g0.falten + 1)], [-.0034, .0034], [-.0039, .0039]]; } return N.lf; };
  const mF = (u) => { stat.g++; const f = head(u); return [...rate(f, g0, FR, FA, true), f.falten, f.irisX - g0.irisX, f.irisY - g0.irisY]; }, mB = (u) => { stat.k++; const b = body(u); return [...rate(b, z0, RULES, ABS[p.base]), b.luecke]; };
  const FX = (F.xt ??= (() => { const all = F.ks.map((_, i) => i), e = all.filter((i) => /^(eye|iris)/.test(F.ks[i])); return [all, e, e]; })()), BX = (B.xt ??= [B.ks.map((_, i) => i).filter((i) => /^(thigh|hip|knee|calf|fat|mass|legX|mLeg|mCalf)/.test(B.ks[i]))]);
  let q = q0, ok = false; for (let it = 0; it < 5 && !ok; it++) { // Gesicht und Koerper teilen sich Fuelle, Masse, Kinn und Gesichtslaenge
    const lf = limF(q), f = hold({ ...p, fat: q.fat, mass: q.mass, chin: q.chin, faceL: q.faceL }, F, lf, mF, FX), a = { ...p, chin: f.chin, faceL: f.faceL }; F.ks.forEach((k, i) => { if (F.mob[i]) a[k] = f[k]; });
    q = hold(a, B, limB, mB, BX); ok = !miss(mF(q), limF(q)) && !miss(mB(q), limB) || it > 1 && fast(mF(q), limF(q)) && fast(mB(q), limB);
  }
  if (!ok) { stat.hart++; const aB = B.ks.map((_, i) => i), aF = F.ks.map((_, i) => i); for (let it = 0; it < 30 && !ok; it++) { q = back(back(q, B, aB, .8), F, aF, .8); ok = fast(mF(q), limF(q)) && fast(mB(q), limB); } }
  body(q); const c = N.c; if (c.kj !== N.kf) { c.kj = N.kf; c.J = settle(pre, q, c.v, c.sc, N.es, c.bp); } // Augen sitzen neu
  return { q, v: c.v, def: c.def, sc: c.sc, J: c.J, bp: c.bp, es: N.es, hv: N.hv };
}
