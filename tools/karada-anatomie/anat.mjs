// Misst die verformte Figur (Ruhepose) in echten Massen. Grundlage fuer den Anatomie-Kern.
import fs from 'fs';
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL(u))) });
const A = new URL('../../docs/karada/js/', import.meta.url).href;
export const { loadBase } = await import(A + 'data.js'); export const S = await import(A + 'shape.js'); export const { SLIDERS, defaults, byId } = await import(A + 'params.js');
let NAT = null; try { NAT = (await import(A + 'harmonie.js')).natural; } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; }
export const pres = {}; for (const b of ['f', 'm']) { const d = await loadBase(b); pres[b] = S.prepare(d); }
const v = {}, def = {}, bp = {}, hv = {}, hp = {};
for (const b in pres) { const n = pres[b].n; v[b] = new Float32Array(n * 3); def[b] = new Float32Array(n); bp[b] = new Float32Array(n * 3); hv[b] = new Float32Array(pres[b].hn * 3); hp[b] = new Float32Array(pres[b].hn * 3); }
const FACE = [1, 0, 0, 0, 0, 0, 0, 0];
export function build(p0, raw) {
  const b = p0.base, pre = pres[b], d = pre.d, p = NAT && !raw ? NAT(p0) : p0; S.sculptBody(pre, p, v[b], def[b]); const sc = S.boneScales(pre, p); const es = S.sculptHead(pre, p, FACE, {}, hv[b]);
  const J = S.settle(pre, p, v[b], sc, es, bp[b]); return { b, pre, d, p, sc, J, P: bp[b], hv: hv[b] };
}
const hull = (pts) => { if (pts.length < 3) return 0; pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (ps) => { const h = []; for (const p of ps) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; const h = [...half(pts), ...half(pts.reverse())]; let l = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; l += Math.hypot(a[0] - b[0], a[1] - b[1]); } return l; };
/** Schnitt senkrecht zu Achse ax (0: x, 1: y) */
function cut(P, I, use, ax, at) { const q = ax ? 0 : 1, pts = []; let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const t of use) for (let k = 0; k < 3; k++) { const a = I[t + k] * 3, b = I[t + (k + 1) % 3] * 3, A = P[a + ax] - at, B = P[b + ax] - at; if (A * B < 0) { const f = A / (A - B), u = P[a + q] + (P[b + q] - P[a + q]) * f, z = P[a + 2] + (P[b + 2] - P[a + 2]) * f; pts.push([u, z]); if (u < x0) x0 = u; if (u > x1) x1 = u; if (z < z0) z0 = z; if (z > z1) z1 = z; } } return { g: hull(pts), x0, x1, z0, z1 }; }
const sets = {}; for (const b in pres) { const pre = pres[b], I = pre.d.body.I, R = pre.R, P = pre.d.body.P, tr = [], leg = [], arm = []; for (let t = 0; t < I.length; t += 3) { const i = I[t]; if (R.head[i] < .5 && R.arm[i] < .35) tr.push(t); if (R.leg[i] > .3 && P[i * 3] > 0) leg.push(t); if (R.arm[i] > .5 && P[i * 3] > 0) arm.push(t); } sets[b] = { tr, leg, arm }; }
export function measure(g) {
  const { b, pre, P, J, d, hv: h, sc } = g, B = pre.B, I = d.body.I, j = (n) => [J[B[n] * 3], J[B[n] * 3 + 1], J[B[n] * 3 + 2]], s = sets[b], L = pre.L; const m = {};
  let top = -9, lo = 9; for (let i = 0; i < pre.n; i++) { const y = P[i * 3 + 1]; if (y > top) top = y; if (y < lo) lo = y; } const hs = sc[B.head * 3], hy = j('head')[1]; let cy = 9; for (let i = 0; i < pre.hn; i++) if (d.head.G[i] === 0 && h[i * 3 + 2] > .04 && Math.abs(h[i * 3]) < .01) cy = Math.min(cy, h[i * 3 + 1]); // Kinn
  let jw = 0, sk = 0, skt = -9; for (let i = 0; i < pre.hn; i++) if (d.head.G[i] === 0) { const x = Math.abs(h[i * 3]), y = h[i * 3 + 1]; if (y > .10) sk = Math.max(sk, x); skt = Math.max(skt, y); }
  const H = m.H = top - lo, k = 1 / H; const chin = hy + cy * hs; m.kopf = (top - chin) * k; m.kopfB = 2 * sk * hs * k;
  // Hoehe aus der Ruhepose u -> Hoehe im verformten Koerper (Mittel der Vertices)
  const yu = (u) => { let a = 0, c = 0; for (let i = 0; i < pre.n; i++) if (Math.abs(pre.R.u[i] - u) < .05 && pre.R.arm[i] < .1 && pre.R.head[i] < .5 && pre.R.leg[i] < .9) { a += P[i * 3 + 1]; c++; } return a / c; };
  const T = (u) => cut(P, I, s.tr, 1, yu(u)); const ne = T(3.45); m.hals = ne.g * k; m.halsB = (ne.x1 - ne.x0) * k; const sj = j('leftUpperArm'); m.halsL = (chin - yu(3.0)) * k; m.schulterY = (chin - sj[1]) * k; m.schulter = 2 * sj[0] * k;
  const br = T(2.25), rb = T(1.75), ta = T(1.38), hu = T(.05), hu2 = T(.45); Object.assign(m, { brust: br.g * k, brustB: (br.x1 - br.x0) * k, brustT: (br.z1 - br.z0) * k, rippe: rb.g * k, taille: ta.g * k, tailleB: (ta.x1 - ta.x0) * k, huefte: hu.g * k, huefteB: (hu.x1 - hu.x0) * k, becken: hu2.g * k, beckenB: (hu2.x1 - hu2.x0) * k });
  // Nackenlinie: Steigung zwischen Hals und Schulter
  { const at = (x) => { let y = -9; for (let i = 0; i < pre.n; i++) if (pre.R.head[i] < .5 && Math.abs(P[i * 3] - x) < .010) y = Math.max(y, P[i * 3 + 1]); return y; }; const x0 = Math.min(ne.x1 + .010, sj[0] * .6), x1 = sj[0] * .95; m.nackenW = (at(x0) - at(x1)) * k * 100; m.schulterTop = (at(sj[0]) - chin) * k; }
  const ul = j('leftUpperLeg'), kn = j('leftLowerLeg'), an = j('leftFoot'), el = j('leftLowerArm'), ha = j('leftHand'); const leg = (t) => cut(P, I, s.leg, 1, t < 1 ? ul[1] + (kn[1] - ul[1]) * t : kn[1] + (an[1] - kn[1]) * (t - 1)); const arm = (t) => cut(P, I, s.arm, 0, t < 1 ? sj[0] + (el[0] - sj[0]) * t : el[0] + (ha[0] - el[0]) * (t - 1));
  m.schenkelO = leg(.28).g * k; m.schenkel = leg(.6).g * k; m.knie = leg(1).g * k; m.wade = leg(1.3).g * k; m.knoechel = leg(1.88).g * k; m.oberarm = arm(.55).g * k; m.ellbogen = arm(1).g * k; m.unterarm = arm(1.25).g * k; m.hand = arm(1.95).g * k; { const a = leg(.28), c = leg(.6), e = leg(1), f = leg(1.3); m.luecke = Math.min(a.x0, c.x0, e.x0, f.x0) * k; m.schenkelB = (a.x1 - a.x0) * k; m.wadeB = (f.x1 - f.x0) * k; }
  m.lBein = (ul[1] - lo) * k; m.lOS = (ul[1] - kn[1]) * k; m.lUS = (kn[1] - an[1]) * k; m.lOA = (el[0] - sj[0]) * k; m.lUA = (ha[0] - el[0]) * k; m.lRumpf = (sj[1] - ul[1]) * k;
  let hx = 0, hw0 = 9, hw1 = -9, fz0 = 9, fz1 = -9, fx0 = 9, fx1 = -9; for (let i = 0; i < pre.n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x > 0 && pre.R.hand[i] > .9) hx = Math.max(hx, x); if (x > 0 && pre.R.foot[i] > .9 && y < an[1]) { fz0 = Math.min(fz0, z); fz1 = Math.max(fz1, z); fx0 = Math.min(fx0, x); fx1 = Math.max(fx1, x); } } m.lHand = (hx - ha[0]) * k; m.lFuss = (fz1 - fz0) * k; m.fussB = (fx1 - fx0) * k; m.fussX = fx0 * k;
  return m;
}
export const B = SLIDERS.filter((s) => ['statur', 'torso', 'arme', 'beine', 'muskeln'].includes(s.group) && !['chibi', 'height', 'flex', 'vein', 'lines', 'defi', 'posture', 'bones'].includes(s.id));
export const rnd = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
