// Der Mannequin-Kopf: Netz aus dem ICT-FaceKit (MIT). Mimik als Verformung auf der CPU, der Hals biegt sich im Shader mit. Dazu AirPods Pro.
// Achsen: x nach rechts im Bild, y nach oben, z zum Betrachter. Einheit ungefähr ein Zentimeter.
import * as T from './three.js';
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const C = new T.Vector3(0, -6.6, -.9), FUSS = -12.9; // Drehpunkt des Kopfes, Schnittkante des Halses
const V3 = T.Vector3;
const BIEGE = `
attribute float aW, aA; attribute vec3 aR; varying float vA; varying vec3 vR; uniform vec4 uQ; uniform vec3 uC;
vec4 qTeil(vec4 q, float w){ q = q.w < 0. ? -q : q; float h = acos(clamp(q.w, -1., 1.)); if(h < 1e-4) return vec4(q.xyz * w, 1.); float s = sin(w * h) / sin(h); return vec4(q.xyz * s, cos(w * h)); }
vec3 qDreh(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 biege(vec3 p, float w){ return qDreh(qTeil(uQ, w), p - uC) + uC; }
`;

export class Kopf {
  constructor() { this.g = new T.Group(); this.kopf = new T.Group(); this.g.add(this.kopf); this.u = { uQ: { value: new T.Vector4(0, 0, 0, 1) }, uC: { value: C }, uAuf: { value: 0 }, uPuls: { value: 0 } }; this.m = {}; this.last = {}; this.q = new T.Quaternion(); }
  async lade(pfad, on) {
    const [meta, buf] = await Promise.all([fetch(pfad + 'kopf.json').then((r) => { if (!r.ok) throw new Error('kopf.json'); return r.json(); }), holen(pfad + 'kopf.bin', on)]), A = { u2: Uint16Array, u1: Uint8Array, i2: Int16Array }, teil = (n) => { const [o, l, t] = meta.parts[n]; return new A[t](buf, o, l); }; this.meta = meta;
    const n = meta.n, c = meta.c, P = (this.P = new Float32Array(n * 3)), q = teil('pos'); for (let i = 0; i < n * 3; i++) { const k = i % 3; P[i] = meta.lo[k] + q[i] / 65535 * (meta.hi[k] - meta.lo[k]); }
    this.map = teil('map').slice(); const tri = teil('tri').slice(), G = Object.fromEntries(meta.grp.map(([k, s, l]) => [k, [s, l]])), ao = teil('ao'), w = teil('w'); this.morph = {}; for (const k of meta.morph) { const s = meta.parts['d:' + k][3]; this.morph[k] = { i: teil('i:' + k).slice(), d: Float32Array.from(teil('d:' + k), (v) => v / 32767 * s) }; }
    this.X = P.slice(); this.N = new Float32Array(n * 3); this.T = Uint16Array.from(tri.subarray(0, G.zahn[0]), (v) => this.map[v]); this.Tall = Uint16Array.from(tri, (v) => this.map[v]); this.P2 = P;
    const rest = new Float32Array(c * 3), a1 = new Float32Array(c), w1 = new Float32Array(c); for (let i = 0; i < c; i++) { const m = this.map[i]; a1[i] = ao[m] / 255; w1[i] = w[m] / 255; for (let k = 0; k < 3; k++) rest[i * 3 + k] = P[m * 3 + k]; }
    const g = (this.geo = new T.BufferGeometry()); this.pa = new T.BufferAttribute(new Float32Array(c * 3), 3).setUsage(T.DynamicDrawUsage); this.na = new T.BufferAttribute(new Float32Array(c * 3), 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('normal', this.na); g.setAttribute('aA', new T.BufferAttribute(a1, 1)); g.setAttribute('aW', new T.BufferAttribute(w1, 1)); g.setAttribute('aR', new T.BufferAttribute(rest, 3)); g.setIndex(new T.BufferAttribute(tri, 1)); g.addGroup(G.haut[0], G.haut[1] + G.kopf[1], 0); g.addGroup(G.lid[0], G.lid[1], 0); g.addGroup(G.hoehle[0], G.hoehle[1], 1); g.addGroup(G.gaumen[0], G.gaumen[1], 1); g.addGroup(G.zahn[0], G.zahn[1], 2);
    this.stoffe(); this.netz = new T.Mesh(g, [this.sHaut, this.sMund, this.sZahn]); this.netz.castShadow = this.netz.receiveShadow = true; this.netz.frustumCulled = false;
    const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + BIEGE).replace('#include <begin_vertex>', 'vec3 transformed = biege(position, aW); vR = aR;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <map_fragment>', `if (vR.y < ${FUSS.toFixed(2)}) discard;`); }; this.netz.customDepthMaterial = d; this.g.add(this.netz);
    this.normalen(this.Tall); this.formen(true); this.augen(); this.pods(); this.sockel(tri, G); this.stuetzen(); return this;
  }

  // ---------- Stoffe: eine Farbe, seidenmatt lackiert
  stoffe() {
    const lack = { color: '#9a9c9f', roughness: .52, clearcoat: .16, clearcoatRoughness: .5, envMapIntensity: .8 }, mach = (o, teile) => { const m = new T.MeshPhysicalMaterial(o); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + BIEGE).replace('#include <beginnormal_vertex>', 'vec4 qw = qTeil(uQ, aW); vec3 objectNormal = qDreh(qw, normal);').replace('#include <begin_vertex>', 'vec3 transformed = biege(position, aW); vA = aA; vR = aR;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec3 vR; uniform float uAuf, uPuls;'); for (const [a, b] of teile) s.fragmentShader = s.fragmentShader.replace(a, b); }; return m; };
    this.sHaut = mach(lack, [['#include <color_fragment>', `if (vR.y < ${FUSS.toFixed(2)}) discard;`], ['#include <aomap_fragment>', 'float sch = mix(vA, 1., .10); reflectedLight.indirectDiffuse *= sch; reflectedLight.directDiffuse *= mix(1., sch, .35); reflectedLight.indirectSpecular *= sch * sch; reflectedLight.directSpecular *= smoothstep(.1, .6, vA);'],
      ['#include <emissivemap_fragment>', '{ vec3 h = vec3(abs(vR.x), vR.yz) - vec3(4.1, -8.6, 2.2); float a = exp(-dot(h * vec3(.95, .42, .8), h * vec3(.95, .42, .8))); totalEmissiveRadiance += vec3(.95, .10, .05) * a * uPuls; }']]);
    const innen = [['#include <aomap_fragment>', 'float ma = mix(.06, .6, uAuf) * (1. - .85 * smoothstep(1., 2.1, abs(vR.x))); reflectedLight.indirectDiffuse *= ma; reflectedLight.indirectSpecular *= ma * .5; reflectedLight.directDiffuse *= ma * 1.3; reflectedLight.directSpecular *= ma;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect *= ma; clearcoatSpecularIndirect *= ma;\n#endif']];
    this.sMund = mach({ color: '#2c2d2f', roughness: .85, envMapIntensity: .25, side: T.DoubleSide }, [['#include <color_fragment>', 'float tf = smoothstep(4., 10., vR.z); diffuseColor.rgb *= mix(.12, 1., tf * tf);'], ...innen]); this.sZahn = mach({ color: '#a9aaac', roughness: .5, envMapIntensity: .4 }, [['#include <color_fragment>', 'float zf = smoothstep(5.5, 9.8, vR.z) * (1. - smoothstep(1., 2., abs(vR.x))); diffuseColor.rgb *= mix(.05, 1., zf);'], ...innen]);
  }

  // ---------- Mimik
  /** Zielwerte je Form (0..1) anwenden; ohne Änderung passiert nichts */
  formen(alles = false) {
    let neu = alles; for (const k in this.morph) if (Math.abs((this.m[k] || 0) - (this.last[k] || 0)) > 5e-4) { neu = true; break; } if (!neu) return; const X = this.X; X.set(this.P);
    for (const k in this.morph) { const v = this.m[k] || 0; this.last[k] = v; if (Math.abs(v) < 5e-4) continue; const { i, d } = this.morph[k]; for (let j = 0, o = 0; j < i.length; j++, o += 3) { const p = i[j] * 3; X[p] += d[o] * v; X[p + 1] += d[o + 1] * v; X[p + 2] += d[o + 2] * v; } }
    if (!alles) this.normalen(this.T); const { map, pa, na, N } = this, a = pa.array, b = na.array; for (let i = 0, o = 0; i < map.length; i++, o += 3) { const p = map[i] * 3; a[o] = X[p]; a[o + 1] = X[p + 1]; a[o + 2] = X[p + 2]; b[o] = N[p]; b[o + 1] = N[p + 1]; b[o + 2] = N[p + 2]; } pa.needsUpdate = na.needsUpdate = true;
  }
  normalen(Tr) {
    const { X, N } = this; if (Tr === this.Tall) N.fill(0); else for (let i = 0; i < Tr.length; i++) { const p = Tr[i] * 3; N[p] = N[p + 1] = N[p + 2] = 0; }
    for (let i = 0; i < Tr.length; i += 3) { const a = Tr[i] * 3, b = Tr[i + 1] * 3, c = Tr[i + 2] * 3, x = X[a], y = X[a + 1], z = X[a + 2], ux = X[b] - x, uy = X[b + 1] - y, uz = X[b + 2] - z, vx = X[c] - x, vy = X[c + 1] - y, vz = X[c + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; }
  }

  augen() { const [ex, ey, ez] = this.meta.eye, R = this.meta.er, m = new T.MeshPhysicalMaterial({ color: '#a2a4a7', roughness: .4, clearcoat: .4, clearcoatRoughness: .25, envMapIntensity: .8 }); for (const s of [1, -1]) { const k = new T.Mesh(new T.SphereGeometry(R, 40, 28), m); k.position.set(ex * s, ey, ez - (R - 1.577 * 1.033)); k.receiveShadow = true; this.kopf.add(k); } }

  // ---------- AirPods Pro
  pods() {
    const weiss = new T.MeshPhysicalMaterial({ color: '#fbfbfa', roughness: .18, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.15 }), grau = new T.MeshStandardMaterial({ color: '#232426', roughness: .5, metalness: .3 }), gummi = new T.MeshPhysicalMaterial({ color: '#ececea', roughness: .6 }), chrom = new T.MeshStandardMaterial({ color: '#c9ccd0', roughness: .22, metalness: 1 }), taste = new T.MeshPhysicalMaterial({ color: '#e6e6e4', roughness: .3 }); this.pod = [];
    for (const s of [1, -1]) {
      const g = new T.Group(), add = (geo, m, p, r = [0, 0, 0], k = [1, 1, 1], o = g) => { const x = new T.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); x.scale.set(...k); x.castShadow = x.receiveShadow = true; o.add(x); return x; };
      add(new T.SphereGeometry(1, 40, 28), weiss, [0, 0, 0], [0, 0, 0], [.82, .92, 1]); add(new T.SphereGeometry(.62, 24, 18), gummi, [-.85, .06, .28], [0, 0, 0], [1.05, 1, 1]); add(new T.CapsuleGeometry(.105, .46, 6, 18), grau, [.70, .30, .34], [.25, 0, .35], [.55, 1, 1]);
      const st = new T.Group(); st.position.set(.42, -.26, .5); st.rotation.set(-.30, 0, .07); g.add(st); add(new T.CapsuleGeometry(.31, 1.6, 10, 28), weiss, [0, -.8, 0], undefined, undefined, st); add(new T.CapsuleGeometry(.12, .5, 6, 16), taste, [.235, -.95, .02], undefined, [.5, 1, 1], st); add(new T.CylinderGeometry(.25, .23, .07, 28), chrom, [0, -1.89, 0], undefined, undefined, st);
      g.position.set(7.68 * s, .5, .5); g.scale.set(s, 1, 1); g.rotation.set(0, .22 * s, 0); this.kopf.add(g); this.pod.push({ g, s, w: 1, p: g.position.clone() });
    }
  }
  /** w: 1 im Ohr, 0 herausgenommen */
  podsDa(w) { for (const { g, s, p } of this.pod) { const a = 1 - w; g.visible = w > .01; g.position.set(p.x + s * a * 5, p.y - a * a * 4, p.z + a * 1.5); g.rotation.set(0, .22 * s, -s * a * .9); const k = ss(0, .35, w); g.scale.set(s * k, k, k); } }

  /** Boden des Halses: flache, geschlossene Schnittfläche */
  sockel(tri, G) { const P = this.P, pk = [], [a0, al] = G.haut, e = a0 + al + G.kopf[1]; for (let i = a0; i < e; i += 3) { const v = [0, 1, 2].map((k) => this.map[tri[i + k]] * 3); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], ya = P[a + 1] - FUSS, yb = P[b + 1] - FUSS; if (ya * yb < 0) { const t = ya / (ya - yb); pk.push([mix(P[a], P[b], t), mix(P[a + 2], P[b + 2], t)]); } } } let mx = 0, mz = 0; for (const p of pk) { mx += p[0] / pk.length; mz += p[1] / pk.length; } pk.sort((p, q) => Math.atan2(p[1] - mz, p[0] - mx) - Math.atan2(q[1] - mz, q[0] - mx)); const pos = [mx, FUSS, mz], idx = []; pk.forEach((p, i) => { pos.push(p[0], FUSS, p[1]); idx.push(0, i + 1, ((i + 1) % pk.length) + 1); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#6f7174', roughness: .8, side: T.DoubleSide })); m.receiveShadow = true; m.castShadow = true; this.g.add(m); this.rand = pk; }
  /** Punkte, auf denen der Kopf aufliegen kann */
  stuetzen() { const P = this.P, S = []; for (let i = 0; i < P.length; i += 3) if (P[i + 1] >= FUSS && i % 33 === 0) S.push(P[i], P[i + 1], P[i + 2]); this.rand.forEach((p, i) => i % 4 === 0 && S.push(p[0], FUSS, p[1])); for (const s of [1, -1]) S.push(8.6 * s, .5, .6, 8.4 * s, -1.6, 1.4); this.S = Float32Array.from(S); }
  /** tiefster Punkt in Figurachsen bei Lage b des Halses und Kopfdrehung q dazu */
  tief(b, q) { const S = this.S, v = new V3(); let m = 1e9; for (let i = 0; i < S.length; i += 3) { v.set(S[i], S[i + 1], S[i + 2]); if (v.y > -9) v.sub(C).applyQuaternion(q).add(C); v.applyQuaternion(b); if (v.y < m) m = v.y; } return m; }

  /** Kopfdrehung gegenüber dem Hals */
  dreh(q) { this.q.copy(q); this.u.uQ.value.set(q.x, q.y, q.z, q.w); this.kopf.quaternion.copy(q); this.kopf.position.copy(C).sub(C.clone().applyQuaternion(q)); }
  bild() { this.formen(); this.u.uAuf.value = ss(.03, .45, this.m.jawOpen || 0); }
}
export async function holen(url, on) { const r = await fetch(url); if (!r.ok) throw new Error('lade ' + url); if (!r.body || !on) return r.arrayBuffer(); const all = +r.headers.get('content-length') || 2.1e6, rd = r.body.getReader(), t = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; t.push(value); n += value.length; on(cl(n / all)); } const b = new Uint8Array(n); let o = 0; for (const c of t) { b.set(c, o); o += c.length; } return b.buffer; }

/** Studiolicht für die Spiegelungen */
export function studio(r) { const s = new T.Scene(), box = (i, p, g) => { const m = new T.Mesh(new T.BoxGeometry(...g), new T.MeshBasicMaterial({ color: new T.Color(i, i, i) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: '#8a8b8d', side: T.BackSide }))); box(8, [6, 7, 7], [5, 5, .1]); box(3, [-9, 2, 4], [2.2, 8, .1]); box(3.4, [6, 1, -8], [3, 8, .1]); box(2.2, [0, 10, 0], [8, 8, .1]); const p = new T.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t; }
