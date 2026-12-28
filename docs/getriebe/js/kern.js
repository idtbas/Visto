// Mehrkörper-Kern: N Drehzahlen, starre Kopplungen (Willis-Gleichungen) und reibschlüssige Glieder.
// Jeder Zeitschritt löst Haften und Gleiten exakt als beschränktes lineares Komplementaritätsproblem:
// Eine Kupplung überträgt so viel, wie zum Gleichlauf nötig ist, höchstens aber ihr Reibmoment.

export function inverse(A, n) {
  const M = Float64Array.from(A), I = new Float64Array(n*n);
  for (let i = 0; i < n; i++) I[i*n+i] = 1;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c+1; r < n; r++) if (Math.abs(M[r*n+c]) > Math.abs(M[p*n+c])) p = r;
    if (Math.abs(M[p*n+c]) < 1e-14) throw new Error('singulär');
    if (p !== c) for (let j = 0; j < n; j++) { let t = M[p*n+j]; M[p*n+j] = M[c*n+j]; M[c*n+j] = t; t = I[p*n+j]; I[p*n+j] = I[c*n+j]; I[c*n+j] = t; }
    const d = 1/M[c*n+c];
    for (let j = 0; j < n; j++) { M[c*n+j] *= d; I[c*n+j] *= d; }
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = M[r*n+c]; if (!f) continue;
      for (let j = 0; j < n; j++) { M[r*n+j] -= f*M[c*n+j]; I[r*n+j] -= f*I[c*n+j]; }
    }
  }
  return I;
}

export class Kern {
  // M: Massenmatrix n×n, B: starre Zeilen nb×n, G: Reibzeilen ng×n
  constructor(n, M, B, G) { this.n = n; this.setze(M, B, G); }
  setze(M, B, G) {
    const n = this.n, nb = B.length, ng = G.length;
    this.nb = nb; this.ng = ng;
    this.B = Float64Array.from(B.flat()); this.G = Float64Array.from(G.flat());
    this.Mi = inverse(M, n);
    const BM = new Float64Array(nb*n), AA = new Float64Array(nb*nb);
    for (let i = 0; i < nb; i++) for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < n; k++) s += this.B[i*n+k]*this.Mi[k*n+j]; BM[i*n+j] = s; }
    for (let i = 0; i < nb; i++) for (let j = 0; j < nb; j++) { let s = 0; for (let k = 0; k < n; k++) s += BM[i*n+k]*this.B[j*n+k]; AA[i*nb+j] = s; }
    const Ai = inverse(AA, nb);
    // L = A⁻¹ B M⁻¹  (liefert die Zwangsmomente), P = M⁻¹ − M⁻¹Bᵀ L
    this.L = new Float64Array(nb*n);
    for (let i = 0; i < nb; i++) for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < nb; k++) s += Ai[i*nb+k]*BM[k*n+j]; this.L[i*n+j] = s; }
    this.P = new Float64Array(n*n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = this.Mi[i*n+j]; for (let k = 0; k < nb; k++) s -= BM[k*n+i]*this.L[k*n+j]; this.P[i*n+j] = s; }
    this.PG = new Float64Array(n*ng);
    for (let i = 0; i < n; i++) for (let g = 0; g < ng; g++) { let s = 0; for (let k = 0; k < n; k++) s += this.P[i*n+k]*this.G[g*n+k]; this.PG[i*ng+g] = s; }
    this.W = new Float64Array(ng*ng);
    for (let a = 0; a < ng; a++) for (let b = 0; b < ng; b++) { let s = 0; for (let k = 0; k < n; k++) s += this.G[a*n+k]*this.PG[k*ng+b]; this.W[a*ng+b] = s; }
    // winzige Nachgiebigkeit, damit doppelt gesperrte Wellen lösbar bleiben
    for (let a = 0; a < ng; a++) this.W[a*ng+a] *= 1 + 1e-5;
    this.Ai = Ai;
    this.lam = new Float64Array(ng); this.zust = new Int8Array(ng); this.w = new Float64Array(ng);
    this.c = new Float64Array(ng); this.vs = new Float64Array(n); this.mu = new Float64Array(nb);
    this._L = new Float64Array(ng*ng); this._x = new Float64Array(ng); this._f = new Int32Array(ng); this._a = new Int32Array(ng);
    this.fehl = 0;
  }
  // Drehzahlen auf die starren Kopplungen zurückholen (Rundungsdrift)
  richte(v) {
    const { n, nb, B, Ai, Mi } = this, r = new Float64Array(nb), q = new Float64Array(nb);
    for (let i = 0; i < nb; i++) for (let j = 0; j < n; j++) r[i] += B[i*n+j]*v[j];
    for (let i = 0; i < nb; i++) for (let j = 0; j < nb; j++) q[i] += Ai[i*nb+j]*r[j];
    for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < n; k++) { let t = 0; for (let i = 0; i < nb; i++) t += B[i*n+k]*q[i]; s += Mi[j*n+k]*t; } v[j] -= s; }
  }
  // v wird fortgeschrieben; lo/hi: zulässige Reibmomente; Ergebnis Momente in this.lam (Nm)
  schritt(v, tau, lo, hi, dt) {
    const { n, ng, P, G, PG, c, vs, lam } = this;
    for (let i = 0; i < n; i++) { let s = 0; const o = i*n; for (let j = 0; j < n; j++) s += P[o+j]*tau[j]; vs[i] = v[i] + dt*s; }
    for (let g = 0; g < ng; g++) { let s = 0; const o = g*n; for (let j = 0; j < n; j++) s += G[o+j]*vs[j]; c[g] = s/dt; }
    this.loese(lo, hi);
    for (let i = 0; i < n; i++) { let s = 0; const o = i*ng; for (let g = 0; g < ng; g++) s += PG[o+g]*lam[g]; v[i] = vs[i] + dt*s; }
  }
  // Zwangsmomente der starren Zeilen für die gerade gerechneten Lasten
  zwang(tau) {
    const { n, nb, ng, G, L, lam, mu } = this;
    for (let i = 0; i < nb; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) { let t = tau[j]; for (let g = 0; g < ng; g++) { const x = G[g*n+j]; if (x) t += x*lam[g]; } s += L[i*n+j]*t; }
      mu[i] = -s;
    }
    return mu;
  }
  loese(lo, hi) {
    const { ng, W, c, lam, zust, w } = this, A = this._a, Fr = this._f, L = this._L, x = this._x;
    let na = 0;
    for (let g = 0; g < ng; g++) { if (hi[g] - lo[g] > 1e-9) A[na++] = g; else { lam[g] = 0; zust[g] = 0; } }
    const max = 60; let it = 0, gut = false;
    for (; it < max; it++) {
      let nf = 0;
      for (let a = 0; a < na; a++) { const g = A[a]; if (zust[g] === 0) Fr[nf++] = g; else lam[g] = zust[g] > 0 ? hi[g] : lo[g]; }
      // Cholesky der haftenden Zeilen
      for (let i = 0; i < nf; i++) {
        const gi = Fr[i]; let r = -c[gi];
        for (let a = 0; a < na; a++) { const g = A[a]; if (zust[g] !== 0) r -= W[gi*ng+g]*lam[g]; }
        for (let j = 0; j <= i; j++) {
          let s = W[gi*ng+Fr[j]];
          for (let k = 0; k < j; k++) s -= L[i*ng+k]*L[j*ng+k];
          if (i === j) L[i*ng+i] = Math.sqrt(s > 1e-12 ? s : 1e-12); else L[i*ng+j] = s/L[j*ng+j];
        }
        for (let k = 0; k < i; k++) r -= L[i*ng+k]*x[k];
        x[i] = r/L[i*ng+i];
      }
      for (let i = nf-1; i >= 0; i--) { let s = x[i]; for (let k = i+1; k < nf; k++) s -= L[k*ng+i]*x[k]; x[i] = s/L[i*ng+i]; lam[Fr[i]] = x[i]; }
      // Verstöße: Haftende über der Grenze, Gleitende mit falscher Richtung
      let vi = -1, vz = 0, zahl = 0; const einzeln = it > 12;
      for (let a = 0; a < na; a++) {
        const g = A[a]; let neu = 9;
        if (zust[g] === 0) { if (lam[g] > hi[g] + 1e-7) neu = 1; else if (lam[g] < lo[g] - 1e-7) neu = -1; }
        else { let s = c[g]; for (let b = 0; b < na; b++) s += W[g*ng+A[b]]*lam[A[b]]; if (zust[g] > 0 ? s > 1e-7 : s < -1e-7) neu = 0; }
        if (neu !== 9) { zahl++; if (einzeln) { vi = g; vz = neu; } else x[a] = neu; } else if (!einzeln) x[a] = 9;
      }
      if (!zahl) { gut = true; break; }
      if (einzeln) zust[vi] = vz; else for (let a = 0; a < na; a++) if (x[a] !== 9) zust[A[a]] = x[a];
    }
    if (!gut) { // Rückfall: projiziertes Gauß-Seidel
      this.fehl++;
      for (let a = 0; a < na; a++) { const g = A[a]; lam[g] = Math.min(hi[g], Math.max(lo[g], lam[g])); }
      for (let k = 0; k < 200; k++) for (let a = 0; a < na; a++) {
        const g = A[a]; let s = c[g]; for (let b = 0; b < na; b++) s += W[g*ng+A[b]]*lam[A[b]];
        lam[g] = Math.min(hi[g], Math.max(lo[g], lam[g] - s/W[g*ng+g]));
      }
      for (let a = 0; a < na; a++) { const g = A[a]; zust[g] = lam[g] >= hi[g] ? 1 : lam[g] <= lo[g] ? -1 : 0; }
    }
    for (let g = 0; g < ng; g++) { let s = c[g]; for (let b = 0; b < na; b++) s += W[g*ng+A[b]]*lam[A[b]]; w[g] = s; }
  }
}
