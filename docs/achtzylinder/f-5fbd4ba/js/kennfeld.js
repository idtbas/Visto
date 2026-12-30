// Kennfelder des Steuergeräts: Zündzeitpunkt und Gemisch über Drehzahl und Füllung. Der Laptop liest sie aus, man verändert sie und schreibt sie zurück
import { KOPF } from './bauplan.js';
const kl = (x, a, b) => Math.min(b, Math.max(a, x)), st = (x, a, b) => { x = kl((x - a)/(b - a), 0, 1); return x*x*(3 - 2*x); }, BR = KOPF.indexOf('brenn');
export const NX = 8, NY = 6, N = NX*NY;
export const neu = () => ({ z: new Array(N).fill(0), l: new Array(N).fill(null) }); // Zündung: Grad früher als Serie, Lambda: null heißt Serie
export function achsen(e, S) { const rot = e.daten.rot, leer = e.daten.leer || 800, lad = S.aufl ? 1 + .75*kl(S.druck || .6, 0, 2.4) : 1.05; return { n: Array.from({ length: NX }, (_, i) => Math.round((leer + (rot*1.02 - leer)*(i/(NX - 1))**1.15)/50)*50), l: Array.from({ length: NY }, (_, i) => +(.2 + (lad - .2)*i/(NY - 1)).toFixed(2)) }; }
export function serie(e, S, P) { // was ab Werk drinsteht: Zündwinkel in Grad vor OT und Lambda
  const { n, l } = achsen(e, S), z = [], a = [], br = P.plan[BR] || 1, rot = e.daten.rot; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const last = l[y], rest = .06 + .22*(1 - st(last, .15, .95)), zd = br*(50 + 114*rest*rest + 9*st(n[x]*Math.PI/30, 300, 850)), spaet = (last > .6 && n[x] > 1200*rot/8000 ? 2.5*(1 - st(n[x], 1500*rot/8000, 5000*rot/8000)) : 0) + 7*Math.max(0, last - 1.05)*1.1; z.push(Math.round((.518*zd - 8 - spaet)*2)/2); a.push(+(1 - .13*st(last, .62, .92) - .07*st(last, 1.05, 1.5)).toFixed(2)); } return { n, l, z, a }; }
const kraft = l => l < .87 ? 1 - 1.9*(.87 - l)**1.5 : 1 - .55*(l - .87)**1.35 - 2.6*Math.max(0, l - 1.12)**1.6; // Drehmoment über dem Luftverhältnis, Bestwert bei 0,87
const dauer = l => 1 + 2.4*Math.max(0, l - 1)**1.4 + 1.2*Math.max(0, .8 - l)**1.2, aussetzer = l => kl(st(l, 1.32, 1.62) + st(-l, -.62, -.46), 0, 1), kuehl = l => 1 - .11*kl(1 - l, -.12, .35);
export const geaendert = k => !!k && (k.z.some(x => x) || k.l.some(x => x !== null));
export function feld(k, W) { // Zahlen für den Rechenkern, siehe kern/montage.c
  const f = new Float32Array(256); if (!geaendert(k)) return f; f[0] = 1; W.n.forEach((v, i) => { f[1 + i] = v; }); W.l.forEach((v, i) => { f[9 + i] = v; }); for (let i = 0; i < N; i++) { const l0 = W.a[i], l = k.l[i] ?? l0; f[16 + i] = k.z[i]; f[64 + i] = kraft(l)/kraft(l0); f[112 + i] = dauer(l)/dauer(l0); f[160 + i] = aussetzer(l); f[208 + i] = kuehl(l)/kuehl(l0); } return f; }
export function ort(W, n, l) { let i = 0, k = 0; while (i < NX - 2 && n > W.n[i + 1]) i++; while (k < NY - 2 && l > W.l[k + 1]) k++; return { x: i + kl((n - W.n[i])/(W.n[i + 1] - W.n[i]), 0, 1), y: k + kl((l - W.l[k])/(W.l[k + 1] - W.l[k]), 0, 1) }; }
export function lies(t, W, n, l) { const { x, y } = ort(W, n, l), i = Math.min(NX - 2, Math.floor(x)), k = Math.min(NY - 2, Math.floor(y)), a = x - i, b = y - k, q = (i, k) => t(k*NX + i); return (q(i, k)*(1 - a) + q(i + 1, k)*a)*(1 - b) + (q(i, k + 1)*(1 - a) + q(i + 1, k + 1)*a)*b; }
