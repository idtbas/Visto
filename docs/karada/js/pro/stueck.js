// Genaehte Kleidungsstuecke (nur Windows-Programm): eigene Netze mit Falten, Kragen, Knoepfen. Jeder Stoffpunkt haengt an sechs Punkten des Steuernetzes und behaelt seinen Abstand, deshalb passt jedes Teil zu jeder Koerperform.
import * as THREE from '../three.module.min.js';
import { loadManifest, ladeStueck } from '../data.js';
const DA = {}, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** alle Stuecke einer Grundfigur laden */
export async function ladeKleider(id) { if (DA[id]) return DA[id]; const m = (await loadManifest()).kleid?.[id] || {}, o = {}; await Promise.all(Object.keys(m).map(async (n) => { o[n] = await ladeStueck(id, n, m[n]); })); return (DA[id] = o); }
export const kleider = (id) => DA[id] || {};
/** feste Werte eines Stuecks, einmal je Grundfigur */
function binde(f, r, soft) {
  if (r.at) return r; const { pre, d } = f, n = r.P.length / 3, B = r.B, G = r.G, P0 = d.body.P0, mix = (a, k, out = new Float32Array(n * k)) => { for (let i = 0; i < n; i++) for (let q = 0; q < 6; q++) { const g = G[i * 6 + q]; if (!g) continue; const b = B[i * 6 + q] * k, w = g / 255; for (let c = 0; c < k; c++) out[i * k + c] += a[b + c] * w; } return out; };
  const O = mix(P0, 3); for (let i = 0; i < O.length; i++) O[i] = r.P[i] - O[i]; r.O = O; r.zone = mix(f.zone, 4); const teil = new Float32Array(n * 4); for (let i = 0; i < n; i++) { teil[i * 4] = r.S[i]; teil[i * 4 + 1] = r.N[i] / 4000; teil[i * 4 + 2] = r.A[i] / 255; teil[i * 4 + 3] = (r.F[i] - 128) / 127; }
  const A = (a, k, norm) => new THREE.BufferAttribute(a, k, norm); r.at = { uv: A(new Float32Array(n * 2), 2), teil: A(teil, 4), skinIndex: new THREE.Uint8BufferAttribute(r.J, 4), skinWeight: new THREE.Uint8BufferAttribute(r.W, 4, true), zone: A(r.zone, 4), flx: A(mix(pre.flx, 4), 4), soft: A(mix(soft, 3), 3) }; r.mix = mix; return r;
}
export class Stueck {
  constructor(f) { this.f = f; this.name = null; this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); }
  /** Stueck waehlen. steckt: im Bund; weite -1..1; schwung: Saumgewichte am Steuernetz */
  nimm(name, steckt, schwung, ueber, bis = 9) {
    const r = kleider(this.f.d.id)[name]; if (!r) { this.name = null; return false; } const key = name + steckt + (ueber ? ueber.key : '') + bis; if (this.key === key) return true; this.key = key; this.name = name; binde(this.f, r, this.f.pre.soft); this.r = r; const n = r.P.length / 3, g = new THREE.BufferGeometry(), dy = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dy(3)); g.setAttribute('normal', dy(3)); for (const k in r.at) g.setAttribute(k, r.at[k]); g.setAttribute('hem', new THREE.BufferAttribute(schwung ? r.mix(schwung, 3) : new Float32Array(n * 3), 3)); let I = r.I; if (steckt) { /* Oberteil endet unter dem Guertel, Hose (2) beginnt erst darunter */ const li = [], z = r.zone; for (let t = 0; t < I.length; t += 3) { let a = 0; for (let k = 0; k < 3; k++) { const q = I[t + k] * 4; if (steckt === 2 ? z[q] > .80 : z[q] < .74 && z[q + 1] < .15) a++; } if (a < 3) li.push(I[t], I[t + 1], I[t + 2]); } I = Uint32Array.from(li); }
    if (ueber) { /* was tief unter dem Oberteil liegt, faellt weg */ const D = ueber.r.D, li = [], c = new Uint8Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let q = i * 6; q < i * 6 + 6; q++) s += D[r.B[q]] * r.G[q]; c[i] = s > 15300 ? 1 : 0; } for (let t = 0; t < I.length; t += 3) if (!(c[I[t]] && c[I[t + 1]] && c[I[t + 2]])) li.push(I[t], I[t + 1], I[t + 2]); I = Uint32Array.from(li); }
    if (bis < 9) { /* Strumpfhosenbein endet im Stiefelschaft */ const li = [], z = r.zone; for (let t = 0; t < I.length; t += 3) if (z[I[t] * 4 + 2] < bis || z[I[t + 1] * 4 + 2] < bis || z[I[t + 2] * 4 + 2] < bis) li.push(I[t], I[t + 1], I[t + 2]); I = Uint32Array.from(li); }
    this.I = I; g.setIndex(new THREE.BufferAttribute(I, 1)); this.g.dispose(); this.g = g; this.steckt = steckt; this.F = new Float32Array(n).fill(1); if (name === 'hose') for (let i = 0; i < n; i++) this.F[i] = 1 + .75 * ss(1.80, 1.93, r.zone[i * 4 + 2]); /* der Saum faellt ueber den Schuh */ if (steckt && steckt !== 2) for (let i = 0; i < n; i++) { const u = r.zone[i * 4], arm = ss(0, .1, r.zone[i * 4 + 1]); this.F[i] = .26 + .74 * Math.max(arm, ss(.80, 1.7, u)); } return true;
  }
  /** Lage aus der geformten Haut bp */
  forme(bp, weite = 0) {
    const { r, g, F, I } = this, P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, { B, G, O } = r, w = weite > 0 ? 1 + weite * .9 : 1 + weite * .3;
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = i * 6, e = k + 6; k < e; k++) { const q = G[k]; if (!q) break; const b = B[k] * 3; x += bp[b] * q; y += bp[b + 1] * q; z += bp[b + 2] * q; } const o = i * 3, s = F[i] * w; P[o] = x / 255 + O[o] * s; P[o + 1] = y / 255 + O[o + 1] * (s > 1 ? 1 : s); P[o + 2] = z / 255 + O[o + 2] * s; }
    N.fill(0); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = P[a], y = P[a + 1], z = P[a + 2], ux = P[b] - x, uy = P[b + 1] - y, uz = P[b + 2] - z, vx = P[c] - x, vy = P[c + 1] - y, vz = P[c + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; }
    for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  /** Haut, die sicher unter dem Stoff liegt (je Steuerpunkt) */
  deckt(c, zone) { const D = this.r.D; for (let i = 0; i < D.length; i++) if (D[i] > 74 && zone[i * 4 + 1] < 1.95 /* Haende bleiben immer ganz */ && !(this.steckt && zone[i * 4] < 1 && zone[i * 4] > .6 && zone[i * 4 + 1] < .1)) c[i] = 1; }
  /** wie dick der Stoff ueber der Haut liegt (fuer aufgelegte Haende) */
  dicke(D, bp, bn) { const { B, G, zone } = this.r, P = this.g.attributes.position.array; for (let i = 0; i < P.length / 3; i++) { if (this.steckt && this.steckt !== 2 && zone[i * 4] < .84 && zone[i * 4 + 1] < .15) continue; for (let k = i * 6, e = k + 6; k < e; k++) { if (G[k] < 24) break; const c = B[k], b = c * 3, h = (P[i * 3] - bp[b]) * bn[b] + (P[i * 3 + 1] - bp[b + 1]) * bn[b + 1] + (P[i * 3 + 2] - bp[b + 2]) * bn[b + 2]; if (h > D[c]) D[c] = Math.min(h, .03); } } }
  dispose() { this.g.dispose(); }
}
