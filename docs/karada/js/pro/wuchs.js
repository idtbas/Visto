// Haarwuchs (nur Windows-Programm): jede Straehne waechst fuer sich aus der Kopfhaut, immer an ihrem eigenen Weg entlang. Die Spitze bleibt dabei spitz, die Straehnen starten leicht versetzt.
import * as THREE from '../three.module.min.js';
const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, Q = 9, pro = (t) => (.45 + .55 * ss(0, .32, t)) * Math.max(0, 1 - t ** 2.6) ** .9;
/** Aufbau der Frisur: Ringe zu neun Punkten je Straehne, dahinter Haaransatz und Schmuck */
function bau(h) {
  if (h.wu) return h.wu; const y = (i) => h.U[i * 2 + 1], N = h.M.length, S = [], glatt = (i) => { for (let k = 1; k < Q; k++) if (Math.abs(y(i + k) - y(i)) > .0005) return false; return true; }; let i = 0;
  while (i + Q <= N && Math.abs(y(i) - .06) < .002 && glatt(i)) { const a = i; i += Q; while (i + Q <= N && glatt(i) && y(i) > y(i - 1) + .0005 && y(i) <= .9405) i += Q; S.push({ a, m: (i - a) / Q }); }
  const rest = i, P = h.P, ist = (a, j) => Math.hypot(P[a * 3] - P[j * 3], P[a * 3 + 1] - P[j * 3 + 1], P[a * 3 + 2] - P[j * 3 + 2]); S.forEach((s, n) => { const r = Math.sin(n * 12.9898 + 4.1) * 43758.5453; s.r = r - Math.floor(r); let d = 9; for (let j = rest; j < N; j += 3) if (!h.M[j]) d = Math.min(d, ist(s.a, j)); s.spaet = d > .024 ? 1 : 0; /* Schweif und Zopf beginnen am Haarband: erst muss das Haar bis dorthin reichen */ s.len = 0; for (let k = 1; k < s.m; k++) { const a = s.a + k * Q, b = a - Q; s.len += (ist(a, b) + ist(a + 4, b + 4)) / 2; } s.vor = s.spaet ? .11 : 0; }); return (h.wu = { max: Math.max(...S.map((s) => s.len + s.vor)), S, rest, N, schweif: S.some((s) => s.spaet) });
}
export class Wuchs {
  constructor(H) { this.H = H; this.b = bau(H.h); const n = this.b.N; this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.J = new Uint8Array(H.h.J); this.W = new Uint8Array(H.h.W); this.f = 1; this.stand = -1; const d = (a, k, m) => new THREE.BufferAttribute(a, k, m).setUsage(THREE.DynamicDrawUsage); this.at = { position: d(this.P, 3), normal: d(this.N, 3), skinIndex: d(this.J, 4), skinWeight: d(this.W, 4, true) }; this.alt = { position: H.geo.attributes.position, normal: H.geo.attributes.normal, skinIndex: H.geo.attributes.skinIndex, skinWeight: H.geo.attributes.skinWeight }; this.an = false; }
  schalte(an) { if (this.an === an) return; this.an = an; const A = an ? this.at : this.alt; for (const k in A) this.H.geo.setAttribute(k, A[k]); }
  /** f: 0 kahl bis 1 ganze Laenge. Alle Straehnen wachsen gleich schnell in Zentimetern: der Pony ist frueh fertig, die langen Straehnen zuletzt. kappe: Haaransatz zeigen */
  setze(f, kappe = true) {
    if (f >= 1) { this.schalte(false); this.f = 1; return; } this.schalte(true); const H = this.H; if (this.f === f && this.stand === H.form_ && this.kap === kappe) return; this.f = f; this.stand = H.form_; this.kap = kappe; const { S, rest, N, max } = this.b, P0 = H.P, N0 = H.N, J0 = H.h.J, W0 = H.h.W, { P, N: No, J, W } = this;
    for (const s of S) {
      const { a, m } = s, u = cl((f * max * (1.02 + s.r * .16) - s.vor) / s.len); let x = 0, y = 0, z = 0; if (u < .012) { const o = a * 3; x = P0[o]; y = P0[o + 1]; z = P0[o + 2]; for (let i = a; i < a + m * Q; i++) { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; } continue; }
      const dick = ss(0, .22, u); for (let r = 0; r < m; r++) {
        const t = r / (m - 1), tf = t * u, q = tf * (m - 1), i0 = Math.min(m - 2, Math.floor(q)), w = q - i0, A = a + i0 * Q, B = A + Q, rho = Math.min(1, pro(t) / Math.max(.04, pro(tf))) * dick; x = y = z = 0; for (let k = 0; k < 8; k++) { const o = (A + k) * 3, p = (B + k) * 3; x += P0[o] + (P0[p] - P0[o]) * w; y += P0[o + 1] + (P0[p + 1] - P0[o + 1]) * w; z += P0[o + 2] + (P0[p + 2] - P0[o + 2]) * w; } x /= 8; y /= 8; z /= 8;
        const nah = (w < .5 ? A : B); for (let k = 0; k < Q; k++) { const o = (A + k) * 3, p = (B + k) * 3, i = a + r * Q + k, c = i * 3; P[c] = x + (P0[o] + (P0[p] - P0[o]) * w - x) * rho; P[c + 1] = y + (P0[o + 1] + (P0[p + 1] - P0[o + 1]) * w - y) * rho; P[c + 2] = z + (P0[o + 2] + (P0[p + 2] - P0[o + 2]) * w - z) * rho; for (let e = 0; e < 3; e++) No[c + e] = N0[o + e] + (N0[p + e] - N0[o + e]) * w; for (let e = 0; e < 4; e++) { J[i * 4 + e] = J0[(nah + k) * 4 + e]; W[i * 4 + e] = W0[(nah + k) * 4 + e]; } }
      }
    }
    /* Haaransatz und Haarband */ const M = H.h.M, sb = ss(.40, .55, f); for (let i = rest; i < N; i++) { const o = i * 3, k = M[i] ? sb : kappe ? 1 : 0; P[o] = P0[o] * k; P[o + 1] = .1 + (P0[o + 1] - .1) * k; P[o + 2] = P0[o + 2] * k; No[o] = N0[o]; No[o + 1] = N0[o + 1]; No[o + 2] = N0[o + 2]; } if (sb > 0 && sb < 1) { let x = 0, y = 0, z = 0, n = 0; for (let i = rest; i < N; i++) if (M[i]) { x += P0[i * 3]; y += P0[i * 3 + 1]; z += P0[i * 3 + 2]; n++; } x /= n || 1; y /= n || 1; z /= n || 1; for (let i = rest; i < N; i++) if (M[i]) { const o = i * 3, s = P0[o] < 0 ? -1 : 1, X = this.b.schweif && Math.abs(x) < .01 && Math.abs(P0[o]) > .05 ? s * .1 : x; P[o] = X + (P0[o] - X) * sb; P[o + 1] = y + (P0[o + 1] - y) * sb; P[o + 2] = z + (P0[o + 2] - z) * sb; } }
    for (const k in this.at) this.at[k].needsUpdate = true;
  }
}
const EIGEN = ['uColor', 'uShade', 'uShade2', 'uLine', 'uTip', 'uTipSh', 'uTipA', 'uStr', 'uStrS', 'uStrA', 'uAcc', 'uAccS', 'uGloss', 'uHR', 'uCapId', 'uAccN', 'uHide', 'uZug', 'uAns'];
/** zweites Haarmaterial mit den jetzigen Farben der ersten Frisur */
export function haarMat(m, vorbild) {
  const u = vorbild ? { ...vorbild.uniforms } : { ...m.uniforms }; if (!vorbild) for (const k of EIGEN) if (u[k]) { const v = u[k].value; u[k] = { value: v?.clone ? v.clone() : v }; }
  const n = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: { ...m.defines }, side: m.side, uniforms: u, extensions: { ...m.extensions } }); for (const k of ['stencilWrite', 'stencilZPass', 'stencilRef', 'stencilWriteMask', 'stencilFunc', 'stencilFuncMask']) n[k] = m[k]; return n;
}
