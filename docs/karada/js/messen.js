// Massband: vermisst Koerper und Gesicht am fertigen Netz. Hier stehen auch die Grenzen, die der Anatomie-Kern einhaelt.
// Grenzen: Verhaeltnis zweier Masse, bezogen auf die Grundfigur (1 = wie die Grundfigur). Spielraum: Streuung echter Koerper, an den Raendern fuer Anime geweitet.
export const RULES = [ // [Name, Zaehler, Nenner, min, max]
  ['Kopf zu Koerper', 'kopf', null, .80, 1.32],
  ['Hals zu Kopf', 'halsB', 'kopfB', .74, 1.62], ['Hals zu Schulter', 'halsB', 'schulter', .74, 1.50], ['Hals zu Oberarm', 'hals', 'oberarm', .64, 1.32],
  ['Schulter zu Huefte', 'schulter', 'huefteB', .77, 1.45], ['Schulter zu Brustkorb', 'schulter', 'brustB', .84, 1.22], ['Schulter zu Kopf', 'schulter', 'kopfB', .80, 1.55],
  ['Brust zu Huefte', 'brust', 'huefte', .80, 1.28], ['Rippen zu Brust', 'rippe', 'brust', .82, 1.16], ['Taille zu Rippen', 'taille', 'rippe', .88, 1.27], ['Taille zu Huefte', 'taille', 'huefte', .88, 1.42], ['Taille zu Brust', 'taille', 'brust', .85, 1.44], ['Becken zu Huefte', 'becken', 'huefte', .87, 1.13], ['Becken zu Taille', 'becken', 'taille', .76, 1.26],
  ['Schenkel zu Huefte', 'schenkelO', 'huefte', .80, 1.20], ['Schenkel zu Taille', 'schenkelO', 'taille', .70, 1.30], ['Schenkel innen', 'schenkel', 'schenkelO', .90, 1.14], ['Knie zu Schenkel', 'knie', 'schenkel', .82, 1.18], ['Wade zu Knie', 'wade', 'knie', .88, 1.17], ['Wade zu Schenkel', 'wade', 'schenkel', .82, 1.22], ['Knoechel zu Wade', 'knoechel', 'wade', .78, 1.20], ['Fuss zu Knoechel', 'fussB', 'knoechel', .80, 1.25],
  ['Oberarm zu Brust', 'oberarm', 'brust', .76, 1.48], ['Oberarm zu Schenkel', 'oberarm', 'schenkel', .76, 1.52], ['Unterarm zu Oberarm', 'unterarm', 'oberarm', .76, 1.20], ['Handgelenk zu Unterarm', 'hand', 'unterarm', .80, 1.22], ['Hand zu Handgelenk', 'lHand', 'hand', .80, 1.28],
  ['Hand zu Kopf', 'lHand', 'kopf', .80, 1.24], ['Fuss zu Kopf', 'lFuss', 'kopf', .80, 1.24], ['Hand zu Unterarm', 'lHand', 'lUA', .80, 1.25], ['Fuss zu Unterschenkel', 'lFuss', 'lUS', .80, 1.25],
  ['Bein zu Koerper', 'lBein', null, .90, 1.10], ['Unterschenkel zu Oberschenkel', 'lUS', 'lOS', .88, 1.14], ['Unterarm zu Oberarm (Laenge)', 'lUA', 'lOA', .87, 1.15], ['Arm zu Koerper', 'lOA', null, .88, 1.13], ['Schulter zu Rumpf', 'schulter', 'lRumpf', .78, 1.36],
];
/** unmittelbar begrenzte Masse je Grundfigur: [Name, Mass, min, max, Einheit] */
export const ABS = { f: [['Nackenabfall', 'nackenW', .55, 3.4, 5], ['Kinn ueber Schulter', 'schulterY', .030, .085, .08], ['Halslaenge', 'halsL', .012, .055, .08]], m: [['Nackenabfall', 'nackenW', .9, 4.2, 5], ['Kinn ueber Schulter', 'schulterY', .026, .085, .08], ['Halslaenge', 'halsL', .010, .055, .08]] };
export const FR = [
  ['Augen: Abstand innen', 'augeI', 'breiteA', .64, 1.60], ['Augen: Rand aussen', 'augeA', 'breiteA', .80, 1.10], ['Augen: Breite', 'augeB', 'breiteA', .72, 1.30], ['Augen: Breite zu Hoehe', 'augeB', 'augeH', .62, 1.62], ['Augen: Hoehe zu Gesicht', 'augeH', 'gesicht', .60, 1.50], ['Augenmitte', 'augeMitte', 'breiteA', .84, 1.17],
  ['Gesicht: Laenge zu Breite', 'gesicht', 'breiteA', .80, 1.26], ['Gesicht: Kiefer zu Wangen', 'breiteM', 'breiteA', .84, 1.15], ['Gesicht: Kinn zu Kiefer', 'breiteK', 'breiteM', .78, 1.22],
  ['Mund: Breite zu Kiefer', 'mundB', 'breiteM', .62, 1.45], ['Mund: Breite zu Auge', 'mundB', 'augeMitte', .62, 1.50], ['Kinn: Hoehe', 'mundKinn', 'gesicht', .70, 1.38], ['Nase zu Mund', 'naseMund', 'gesicht', .62, 1.42], ['Auge zu Nase', 'augeNase', 'gesicht', .56, 1.55], ['Iris zu Auge', 'irisH', 'augeH', .74, 1.24], ['Braue: Staerke', 'braueH', 'augeH', .45, 2.3], ['Braue: Breite', 'braueB', 'augeB', .74, 1.32],
];
export const FA = [['Braue ueber Auge', 'braue', 'augeH', .30, 1.75], ['Braue innen', 'braueI', 'breiteA', .035, .42]];

const hull = (pts) => { if (pts.length < 3) return 0; pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (ps) => { const h = []; for (const p of ps) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; const h = [...half(pts), ...half(pts.reverse())]; let l = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; l += Math.hypot(a[0] - b[0], a[1] - b[1]); } return l; };
/** Schnitt senkrecht zu Achse ax (0: x, 1: y): Umfang und Ausdehnung. T: Ecken der Dreiecke, je drei */
function cut(P, T, ax, at, round = true) {
  const q = 1 - ax, pts = []; let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
  for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2], A = P[a + ax] - at, B = P[b + ax] - at, C = P[c + ax] - at; if ((A < 0) === (B < 0) && (B < 0) === (C < 0)) continue;
    for (let k = 0; k < 3; k++) { const i = k === 0 ? a : k === 1 ? b : c, j = k === 0 ? b : k === 1 ? c : a, U = k === 0 ? A : k === 1 ? B : C, W = k === 0 ? B : k === 1 ? C : A; if (U * W < 0) { const f = U / (U - W), u = P[i + q] + (P[j + q] - P[i + q]) * f, z = P[i + 2] + (P[j + 2] - P[i + 2]) * f; if (round) pts.push([u, z]); if (u < x0) x0 = u; if (u > x1) x1 = u; if (z < z0) z0 = z; if (z > z1) z1 = z; } } }
  return { g: round ? hull(pts) : 0, x0, x1, z0, z1 };
}
const EB = [3.45, 3.0, 2.25, 1.75, 1.38, .05, .45];
const bodySets = (pre) => (pre.msB ??= (() => {
  const { d, R, n, hn } = pre, I = d.body.I, P = d.body.P, tr = [], leg = [], arm = [], top = [], all = (f) => { const o = []; for (let i = 0; i < n; i++) if (f(i)) o.push(i * 3); return Uint32Array.from(o); };
  for (let t = 0; t < I.length; t += 3) { const i = I[t], q = [i * 3, I[t + 1] * 3, I[t + 2] * 3]; if (R.head[i] < .5 && R.arm[i] < .35) tr.push(...q); if (R.leg[i] > .3 && P[i * 3] > 0) leg.push(...q); if (R.arm[i] > .5 && P[i * 3] > 0) arm.push(...q); if (R.head[i] < .5 && P[i * 3] > -.02 && R.u[i] > 1.9 && R.hand[i] < .1) top.push(...q); }
  const kinn = [], skin = []; for (let i = 0; i < hn; i++) if (d.head.G[i] === 0) { if (d.head.P[i * 3 + 1] > .10) skin.push(i * 3); /* ohne Ohren */ if (d.head.P[i * 3 + 2] > .02) kinn.push(i * 3); }
  return { tr: Uint32Array.from(tr), leg: Uint32Array.from(leg), arm: Uint32Array.from(arm), top: Uint32Array.from(top), y: EB.map((u) => all((i) => Math.abs(R.u[i] - u) < .05 && R.arm[i] < .1 && R.head[i] < .5 && R.leg[i] < .9)), hand: all((i) => R.hand[i] > .9 && P[i * 3] > 0), foot: all((i) => R.foot[i] > .9 && P[i * 3] > 0), kinn: Uint32Array.from(kinn), skin: Uint32Array.from(skin) };
})());
/** Koerper in Anteilen der Groesse. P, J: Haut und Gelenke in der Ruhepose, sc: Knochenmasse */
export function bodyMeasure(pre, P, J, sc) {
  const B = pre.B, j = (n) => [J[B[n] * 3], J[B[n] * 3 + 1], J[B[n] * 3 + 2]], s = bodySets(pre), m = {}; let top = -9, lo = 9; for (let i = 1; i < P.length; i += 3) { const y = P[i]; if (y > top) top = y; if (y < lo) lo = y; }
  const H = (m.H = top - lo), k = 1 / H;
  const yu = (u) => { const l = s.y[EB.indexOf(u)]; let a = 0; for (const o of l) a += P[o + 1]; return a / l.length; }, T = (u) => cut(P, s.tr, 1, yu(u)); const ne = T(3.45), sj = j('leftUpperArm'); m.hals = ne.g * k; m.halsB = (ne.x1 - ne.x0) * k; m.top = top; m.y3 = yu(3.0); m.sy = sj[1]; m.schulter = 2 * sj[0] * k;
  const br = T(2.25), rb = T(1.75), ta = T(1.38), hu = T(.05), hu2 = T(.45); m.brust = br.g * k; m.brustB = (br.x1 - br.x0) * k; m.rippe = rb.g * k; m.taille = ta.g * k; m.huefte = hu.g * k; m.huefteB = (hu.x1 - hu.x0) * k; m.becken = hu2.g * k;
  { const at = (x) => cut(P, s.top, 0, x, false).x1; m.nackenW = (at(Math.min(ne.x1 + .010, sj[0] * .6)) - at(sj[0] * .95)) * k * 100; } // Nackenlinie: Gefaelle zwischen Hals und Schulter
  const ul = j('leftUpperLeg'), kn = j('leftLowerLeg'), an = j('leftFoot'), el = j('leftLowerArm'), ha = j('leftHand'), leg = (t) => cut(P, s.leg, 1, t < 1 ? ul[1] + (kn[1] - ul[1]) * t : kn[1] + (an[1] - kn[1]) * (t - 1)), arm = (t) => cut(P, s.arm, 0, t < 1 ? sj[0] + (el[0] - sj[0]) * t : el[0] + (ha[0] - el[0]) * (t - 1));
  const a = leg(.28), c = leg(.6), e = leg(1), f = leg(1.3); m.schenkelO = a.g * k; m.schenkel = c.g * k; m.knie = e.g * k; m.wade = f.g * k; m.knoechel = leg(1.88).g * k; m.luecke = Math.min(a.x0, c.x0, e.x0, f.x0) * k; m.oberarm = arm(.55).g * k; m.unterarm = arm(1.25).g * k; m.hand = arm(1.95).g * k;
  m.lBein = (ul[1] - lo) * k; m.lOS = (ul[1] - kn[1]) * k; m.lUS = (kn[1] - an[1]) * k; m.lOA = (el[0] - sj[0]) * k; m.lUA = (ha[0] - el[0]) * k; m.lRumpf = (sj[1] - ul[1]) * k;
  let hx = 0, z0 = 9, z1 = -9, x0 = 9, x1 = -9; for (const o of s.hand) if (P[o] > hx) hx = P[o]; for (const o of s.foot) if (P[o + 1] < an[1]) { const x = P[o], z = P[o + 2]; if (z < z0) z0 = z; if (z > z1) z1 = z; if (x < x0) x0 = x; if (x > x1) x1 = x; } m.lHand = (hx - ha[0]) * k; m.lFuss = (z1 - z0) * k; m.fussB = (x1 - x0) * k; return m;
}
/** Kopf dazu: haengt vom Gesicht ab (Kinn), h kopfbezogen */
export function headMeasure(pre, m, J, sc, h) {
  const B = pre.B, s = bodySets(pre), k = 1 / m.H, hs = sc[B.head * 3]; let cy = 9, sk = 0; for (const o of s.kinn) if (h[o + 2] > .04 && Math.abs(h[o]) < .01 && h[o + 1] < cy) cy = h[o + 1]; for (const o of s.skin) { const x = Math.abs(h[o]); if (x > sk) sk = x; }
  const chin = J[B.head * 3 + 1] + cy * hs; m.kopf = (m.top - chin) * k; m.kopfB = 2 * sk * hs * k; m.halsL = (chin - m.y3) * k; m.schulterY = (chin - m.sy) * k; return m;
}
const faceSets = (pre) => (pre.msF ??= (() => { // Raender von Auge und Mund, Kinn- und Nasenspitze, Brauen, Iris
  const h = pre.d.head, w = pre.hw, [s, c] = h.groups[0], E = new Map(), nb = new Map(), P = h.P; for (let t = s; t < s + c; t += 3) for (let k = 0; k < 3; k++) { const a = w.id[h.I[t + k]], q = w.id[h.I[t + (k + 1) % 3]], key = a < q ? a * 65536 + q : q * 65536 + a; E.set(key, (E.get(key) || 0) + 1); }
  for (const [k, n] of E) if (n === 1) { const a = Math.floor(k / 65536), q = k % 65536; (nb.get(a) || nb.set(a, []).get(a)).push(q); (nb.get(q) || nb.set(q, []).get(q)).push(a); } const seen = new Set(), L = []; for (const a of nb.keys()) { if (seen.has(a)) continue; const l = [a], st = [a]; seen.add(a); while (st.length) for (const y of nb.get(st.pop())) if (!seen.has(y)) { seen.add(y); st.push(y); l.push(y); } L.push(l.map((i) => w.rep[i] * 3)); }
  const mean = (l, k) => l.reduce((a, o) => a + P[o + k], 0) / l.length, eye = L.find((l) => mean(l, 0) > .03 && l.length < 30), mund = L.find((l) => Math.abs(mean(l, 0)) < .005 && mean(l, 2) > .08); let chin = 0, nose = 0, y0 = 9, z0 = -9; for (let i = 0; i < pre.hn; i++) if (h.G[i] === 0 && Math.abs(P[i * 3]) < .004) { if (P[i * 3 + 2] > .05 && P[i * 3 + 1] < y0) { y0 = P[i * 3 + 1]; chin = i; } if (P[i * 3 + 1] > .005 && P[i * 3 + 1] < .055 && P[i * 3 + 2] > z0) { z0 = P[i * 3 + 2]; nose = i; } }
  const gr = (g) => { const o = []; for (let i = 0; i < pre.hn; i++) if (h.G[i] === g && P[i * 3] > 0) o.push(i * 3); return o; }, tri = []; for (let t = s; t < s + c; t += 3) { const a = h.I[t] * 3, b = h.I[t + 1] * 3, e = h.I[t + 2] * 3; if (Math.min(P[a + 2], P[b + 2], P[e + 2]) > -.01 && Math.max(Math.abs(P[a]), Math.abs(P[b])) < .078) tri.push(a, b, e); }
  return { eye, mund, chin: chin * 3, nose: nose * 3, brow: gr(5), iris: gr(6), tri: Uint32Array.from(tri) };
})());
/** Gesicht, kopfbezogen, linke Seite */
export function faceMeasure(pre, v) {
  const q = faceSets(pre), P = pre.d.head.P, m = {}, ext = (l, k) => { let a = 9, c = -9; for (const o of l) { const x = v[o + k]; if (x < a) a = x; if (x > c) c = x; } return [a, c]; }; const [ai, aa] = ext(q.eye, 0), [au, ao] = ext(q.eye, 1), [, mb] = ext(q.mund, 0), my = ext(q.mund, 1), [bi, ba] = ext(q.brow, 0), [bu, bo] = ext(q.brow, 1), [iu, io] = ext(q.iris, 1), [ii, ia] = ext(q.iris, 0); const mY = (my[0] + my[1]) / 2, kY = v[q.chin + 1], nY = v[q.nose + 1], eY = (au + ao) / 2, wide = (y) => cut(v, q.tri, 1, y, false).x1;
  const wa = wide(au - .004), wm = wide(mY), wk = wide(kY + .3 * (mY - kY)); Object.assign(m, { augeI: ai, augeA: aa, augeB: aa - ai, augeH: ao - au, augeMitte: (aa + ai) / 2, breiteA: wa, breiteM: wm, breiteK: wk, mundB: mb, augeNase: au - nY, naseMund: nY - mY, mundKinn: mY - kY, gesicht: eY - kY, braue: (bu + bo) / 2 - ao, braueI: bi, braueB: ba - bi, braueH: bo - bu, irisH: io - iu, irisX: (ii + ia) / 2 - (aa + ai) / 2, irisY: (iu + io) / 2 - eY });
  let n = 0; for (let t = 0; t < q.tri.length; t += 3) { const a = q.tri[t], b = q.tri[t + 1], c = q.tri[t + 2]; const N = (p) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], X = p[c] - p[a], Y = p[c + 1] - p[a + 1], Z = p[c + 2] - p[a + 2]; return [y * Z - z * Y, z * X - x * Z, x * Y - y * X]; }, o = N(P), e = N(v); if (o[0] * e[0] + o[1] * e[1] + o[2] * e[2] < 0) n++; } m.falten = n; return m; // umgeklappte Dreiecke
}
/** Messwerte je Regel in den Einheiten des Kerns: Verhaeltnisse logarithmisch, unmittelbare Masse als Anteil der Einheit. z: Masse der Grundfigur */
export const rate = (m, z, R, A, ratio) => [...R.map(([, a, c]) => Math.log(Math.max(.02, c ? m[a] / m[c] / (z[a] / z[c]) : m[a] / z[a]))), ...A.map(([, a, c, , u]) => (ratio ? m[a] / m[c] : Math.max(-1, Math.min(2, m[a] / u))))];
/** Grenzen dazu: [min, max] je Regel */
export const bounds = (R, A, ratio) => [...R.map((r) => [Math.log(r[3]), Math.log(r[4])]), ...A.map((r) => (ratio ? [r[3], r[4]] : [r[2] / r[4], r[3] / r[4]]))];
