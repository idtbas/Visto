// Misst die verformte Figur (Ruhepose) in echten Massen. Grundlage fuer den Anatomie-Kern.
import fs from 'fs';
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL(u))) });
const A = new URL('../../docs/karada/js/', import.meta.url).href;
export const { loadBase } = await import(A + 'data.js'); export const S = await import(A + 'shape.js'); export const { SLIDERS, defaults, byId } = await import(A + 'params.js');
const { bodyMeasure, headMeasure } = await import(A + 'messen.js');
let NAT = null; try { NAT = (await import(A + 'harmonie.js')).natural; } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; }
export const pres = {}; for (const b of ['f', 'm']) { const d = await loadBase(b); pres[b] = S.prepare(d); }
const v = {}, def = {}, bp = {}, hv = {}, hp = {};
for (const b in pres) { const n = pres[b].n; v[b] = new Float32Array(n * 3); def[b] = new Float32Array(n); bp[b] = new Float32Array(n * 3); hv[b] = new Float32Array(pres[b].hn * 3); hp[b] = new Float32Array(pres[b].hn * 3); }
const FACE = [1, 0, 0, 0, 0, 0, 0, 0];
export function build(p0, raw) {
  const b = p0.base, pre = pres[b], d = pre.d, p = NAT && !raw ? NAT(p0, pre).q : p0; S.sculptBody(pre, p, v[b], def[b]); const sc = S.boneScales(pre, p); const es = S.sculptHead(pre, p, FACE, {}, hv[b]);
  const J = S.settle(pre, p, v[b], sc, es, bp[b]); return { b, pre, d, p, sc, J, P: bp[b], hv: hv[b] };
}
/** Masse der Figur; dieselben, die auch die App nimmt */
export const measure = (g) => headMeasure(g.pre, bodyMeasure(g.pre, g.P, g.J, g.sc), g.J, g.sc, g.hv);
export const B = SLIDERS.filter((s) => ['statur', 'torso', 'arme', 'beine', 'muskeln'].includes(s.group) && !['chibi', 'height', 'flex', 'vein', 'lines', 'defi', 'posture', 'bones'].includes(s.id) || ['chin', 'faceL'].includes(s.id)); // Kinn und Gesichtslaenge gehoeren auch zum Hals
export const rnd = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
