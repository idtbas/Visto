// Baukasten: setzt Kulissen aus Kaesten, Rohren, Flaechen und Schildern zusammen. Alles landet in einem einzigen Netz.
import * as THREE from '../three.module.min.js';
import { farbe, kulMat } from './welt.js';
import { GUETE } from '../pro/guete.js';

const PRO = !!globalThis.EIGA_PRO;

const M4 = THREE.Matrix4, v = new THREE.Vector3(), v2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), nm = new THREE.Matrix3();
const cache = {}, C = (h) => (Array.isArray(h) ? h : (cache[h] ??= farbe(h)));
/** Muster im Shader */
export const T = { glatt: 0, holz: 1, putz: 2, fliese: 3, ziegel: 4, asphalt: 5, wiese: 6, diele: 7, tatami: 8, sand: 9, stein: 10, dach: 11, bild: 12, haus: 13, well: 14, beton: 15, platte: 16, borke: 17 };
export const zufall = (s) => { s = (s * 7919 + 13) % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
export const mischen = (p, q, t) => { p = C(p); q = C(q); return p.map((x, i) => x + (q[i] - x) * t); };
export const hell = (p, k) => C(p).map((x) => Math.min(1, x * k));

export class Bau {
  constructor(atlas = 1024) { this.P = []; this.N = []; this.F = []; this.K = []; this.U = []; this.I = []; this.m = new M4(); this.st = []; this.as = atlas; this.ax = 4; this.ay = 4; this.ah = 0; this.nr = 0; }
  /** alles in f relativ zu einem Punkt und einer Drehung bauen */
  an(x, y, z, ry, f, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new M4().makeRotationY(ry || 0).setPosition(x, y, z)); if (s !== 1) this.m.scale(v.setScalar(s)); f(this); this.m.copy(this.st.pop()); return this; }
  /** beliebig gedreht */
  dreh(x, y, z, rx, ry, rz, f) { this.st.push(this.m.clone()); this.m.multiply(new M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); f(this); this.m.copy(this.st.pop()); return this; }
  punkt(x, y, z, n, col, o, u, w, ao) { v.set(x, y, z).applyMatrix4(this.m); this.P.push(v.x, v.y, v.z); nm.setFromMatrix4(this.m); v2.copy(n).applyMatrix3(nm).normalize(); this.N.push(v2.x, v2.y, v2.z); this.F.push(col[0], col[1], col[2]); this.K.push(o.tex || 0, o.p || 0, o.em || 0, ao ?? 1); this.U.push(u, w); return this.P.length / 3 - 1; }
  /** Viereck, von aussen gesehen gegen den Uhrzeigersinn. ao: vier Werte */
  fl(p0, p1, p2, p3, col, o = {}, ao = null, uv = null) {
    const c = C(col); a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); b.set(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]); const w = a.length(); let h = b.length(); if (h < 1e-6) { b.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); h = b.length(); } const n = new THREE.Vector3().crossVectors(a, b).normalize(); if (w < 1e-6) { a.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); n.crossVectors(a, b).normalize(); } const ox = o.ox ?? ((this.nr = (this.nr + 1) % 997) * .731) % 5, oy = o.oy ?? 0; uv ??= o.quer ? [ox, oy, ox, oy + w, ox + h, oy + w, ox + h, oy] : [ox, oy, ox + w, oy, ox + w, oy + h, ox, oy + h];
    const i = [p0, p1, p2, p3].map((p, k) => this.punkt(p[0], p[1], p[2], n, c, o, uv[k * 2], uv[k * 2 + 1], ao ? ao[k] : 1)); this.I.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this;
  }
  /** Kasten: x, z Mitte, y Unterkante. o.f: Fase mit hellerer Kante, o.top: andere Farbe oben, o.t2: anderes Muster oben */
  kasten(x, y, z, w, h, d, col, o = {}) {
    if (o.ry) { const { ry, ...r } = o; return this.an(x, y, z, ry, () => this.kasten(0, 0, 0, w, h, d, col, r)); }
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, f = Math.min(o.f || 0, w / 2.2, h / 2.2, d / 2.2), U = o.au ?? (y < .03 && h > .08 ? .70 : .90), ob = o.top || col, ot = o.top || o.t2 !== undefined ? { ...o, tex: o.t2 ?? 0 } : o, s = [U, U, 1, 1], g = f;
    this.fl([x0 + g, y0 + g, z1], [x1 - g, y0 + g, z1], [x1 - g, y1 - g, z1], [x0 + g, y1 - g, z1], col, o, s); this.fl([x1 - g, y0 + g, z0], [x0 + g, y0 + g, z0], [x0 + g, y1 - g, z0], [x1 - g, y1 - g, z0], col, o, s);
    this.fl([x1, y0 + g, z1 - g], [x1, y0 + g, z0 + g], [x1, y1 - g, z0 + g], [x1, y1 - g, z1 - g], col, o, s); this.fl([x0, y0 + g, z0 + g], [x0, y0 + g, z1 - g], [x0, y1 - g, z1 - g], [x0, y1 - g, z0 + g], col, o, s);
    if (o.oben !== 0) this.fl([x0 + g, y1, z1 - g], [x1 - g, y1, z1 - g], [x1 - g, y1, z0 + g], [x0 + g, y1, z0 + g], ob, ot); if (o.unten !== 0 && y > .01) this.fl([x0 + g, y0, z0 + g], [x1 - g, y0, z0 + g], [x1 - g, y0, z1 - g], [x0 + g, y0, z1 - g], col, o, [U, U, U, U]);
    if (f) { const k = { tex: 0, em: o.em }, hc = hell(ob, 1.14), hs = hell(col, 1.10), q = (p0, p1, p2, p3, c) => this.fl(p0, p1, p2, p3, c, k);
      q([x0 + g, y1 - g, z1], [x1 - g, y1 - g, z1], [x1 - g, y1, z1 - g], [x0 + g, y1, z1 - g], hc); q([x1 - g, y1 - g, z0], [x0 + g, y1 - g, z0], [x0 + g, y1, z0 + g], [x1 - g, y1, z0 + g], hc); q([x1, y1 - g, z1 - g], [x1, y1 - g, z0 + g], [x1 - g, y1, z0 + g], [x1 - g, y1, z1 - g], hc); q([x0, y1 - g, z0 + g], [x0, y1 - g, z1 - g], [x0 + g, y1, z1 - g], [x0 + g, y1, z0 + g], hc);
      q([x1 - g, y0 + g, z1], [x1, y0 + g, z1 - g], [x1, y1 - g, z1 - g], [x1 - g, y1 - g, z1], hs); q([x0, y0 + g, z1 - g], [x0 + g, y0 + g, z1], [x0 + g, y1 - g, z1], [x0, y1 - g, z1 - g], hs); q([x1, y0 + g, z0 + g], [x1 - g, y0 + g, z0], [x1 - g, y1 - g, z0], [x1, y1 - g, z0 + g], hs); q([x0 + g, y0 + g, z0], [x0, y0 + g, z0 + g], [x0, y1 - g, z0 + g], [x0 + g, y1 - g, z0], hs);
      q([x0 + g, y0, z1 - g], [x1 - g, y0, z1 - g], [x1 - g, y0 + g, z1], [x0 + g, y0 + g, z1], C(col)); }
    return this;
  }
  /** Rundkoerper: r0 unten, r1 oben. o.n Ecken, o.deckel */
  zyl(x, y, z, r0, r1, h, col, o = {}) {
    const n = o.n || 12, c = C(col), U = o.au ?? (y < .03 ? .72 : .92), k = (r0 - r1) / (Math.hypot(h, r0 - r1) || 1), q = Math.sqrt(1 - k * k), ix = []; for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2, s = Math.sin(w), t = Math.cos(w), N = new THREE.Vector3(s * q, k, t * q), u = i / n * Math.PI * 2 * Math.max(r0, r1); ix.push([this.punkt(x + s * r0, y, z + t * r0, N, c, o, u, 0, U), this.punkt(x + s * r1, y + h, z + t * r1, N, c, o, u, h, 1)]); }
    for (let i = 0; i < n; i++) { const [p, q2] = ix[i], [r, s] = ix[i + 1]; this.I.push(p, r, s, p, s, q2); }
    if (o.deckel !== 0) for (const [Y, R, d] of [[y + h, r1, 1], [y, r0, -1]]) { if (R < .002 || (d < 0 && (y < .01 || o.boden === 0))) continue; const N = new THREE.Vector3(0, d, 0), tc = d > 0 && o.top ? C(o.top) : c, m = this.punkt(x, Y, z, N, tc, o, 0, 0, d > 0 ? 1 : U), L = []; for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2; L.push(this.punkt(x + Math.sin(w) * R, Y, z + Math.cos(w) * R, N, tc, o, Math.sin(w) * R, Math.cos(w) * R, d > 0 ? 1 : U)); } for (let i = 0; i < n; i++) d > 0 ? this.I.push(m, L[i], L[i + 1]) : this.I.push(m, L[i + 1], L[i]); }
    return this;
  }
  /** Rohr entlang von Punkten, r Zahl oder Liste */
  rohr(pts, r, col, o = {}) {
    const n = o.n || 7, c = C(col), rings = [], P = pts.map((p) => new THREE.Vector3(...p)), up = new THREE.Vector3(.13, .97, .21).normalize(); let len = 0; P.forEach((p, i) => { const d = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), s = new THREE.Vector3().crossVectors(d, Math.abs(d.dot(up)) > .95 ? new THREE.Vector3(1, 0, 0) : up).normalize(), t = new THREE.Vector3().crossVectors(d, s), R = Array.isArray(r) ? r[i] : r; if (i) len += p.distanceTo(P[i - 1]); const ring = []; for (let k = 0; k <= n; k++) { const w = k / n * Math.PI * 2, N = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); ring.push(this.punkt(p.x + N.x * R, p.y + N.y * R, p.z + N.z * R, N, c, o, w * R, len, o.ao ? o.ao[Math.min(i, o.ao.length - 1)] : 1)); } rings.push(ring); });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const p = rings[i][k], q = rings[i][k + 1], s = rings[i + 1][k], t = rings[i + 1][k + 1]; this.I.push(p, q, t, p, t, s); } return this;
  }
  /** Umriss [[x, y] …] gegen den Uhrzeigersinn (von vorn), in die Tiefe gezogen (z0 hinten, z1 vorn) */
  profil(L, z0, z1, col, o = {}) {
    const c = C(col), sh = THREE.ShapeUtils.triangulateShape(L.map((p) => new THREE.Vector2(...p)), []), n1 = new THREE.Vector3(0, 0, 1), n0 = new THREE.Vector3(0, 0, -1), f = L.map((p) => this.punkt(p[0], p[1], z1, n1, c, o, p[0], p[1], 1)), r = L.map((p) => this.punkt(p[0], p[1], z0, n0, c, o, p[0], p[1], 1)); for (const t of sh) { this.I.push(f[t[0]], f[t[1]], f[t[2]]); this.I.push(r[t[2]], r[t[1]], r[t[0]]); }
    for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; this.fl([p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], o.rand || col, o.rand ? { ...o, tex: 0 } : o); } return this;
  }
  /** Boden oder Decke mit Unterteilung, damit Muster und Licht ueberall stimmen. hoehe(x, z) optional */
  boden(x0, z0, x1, z1, y, col, o = {}) {
    const nx = o.nx || 1, nz = o.nz || 1, h = o.hoehe, c = C(col), ix = [], e = .15; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, Y = y + (h ? h(x, z) : 0), N = h ? new THREE.Vector3(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize() : new THREE.Vector3(0, o.decke ? -1 : 1, 0), cc = o.farbe ? C(o.farbe(x, z, Y)) : c; ix.push(this.punkt(x, Y, z, N, cc, o, x, z, 1)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + 1, r = p + nx + 1, s = r + 1; o.decke ? this.I.push(ix[p], ix[q], ix[s], ix[p], ix[s], ix[r]) : this.I.push(ix[p], ix[r], ix[s], ix[p], ix[s], ix[q]); } return this;
  }
  /** Platz im Atlas: passendes Regal suchen, sonst ein neues anlegen */
  platz(Q, pw, ph, w, h) { let b = null; for (const r of Q) if (r.h >= ph && r.x + pw + 4 <= this.as && (!b || r.h < b.h) && r.h <= ph * 1.7 + 12) b = r; if (!b) { const u = Q[Q.length - 1]; if (!u.h) { u.h = ph; b = u; } else { const y = u.y + u.h + 4; if (y + ph + 4 <= this.as) Q.push(b = { x: 4, y, h: ph }); else { for (const r of Q) if (r.h >= ph && r.x + pw + 4 <= this.as && (!b || r.h < b.h)) b = r; if (!b) { console.warn('Atlas voll', w, h); return [4, 4]; } } } } const R = [b.x, b.y]; b.x += pw + 4; return R; }
  /** Bild auf einer Flaeche: malt in den gemeinsamen Atlas. dichte: Pixel je Meter */
  schild(x, y, z, w, h, ry, malen, o = {}) {
    this.cv ??= Object.assign(document.createElement('canvas'), { width: this.as, height: this.as }); const g = (this.g ??= this.cv.getContext('2d')), d = o.dichte || 220, pw = Math.min(this.as - 8, Math.round(w * d)), ph = Math.min(this.as - 8, Math.round(h * d)); let R = o.k && (this.bk ??= {})[o.k]; if (!R) { const Q = (this.reg ??= [{ x: 4, y: 4, h: 0 }]), [X, Y] = this.platz(Q, pw, ph, w, h); g.save(); g.beginPath(); g.rect(X, Y, pw, ph); g.clip(); g.translate(X, Y); malen(g, pw, ph); g.restore(); R = [X, Y, pw, ph]; if (o.k) this.bk[o.k] = R; }
    const s = this.as, u0 = (R[0] + .5) / s, u1 = (R[0] + R[2] - .5) / s, t0 = 1 - (R[1] + R[3] - .5) / s, t1 = 1 - (R[1] + .5) / s, uv = [u0, t0, u1, t0, u1, t1, u0, t1]; return this.an(x, y, z, ry, () => { this.fl([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], o.col || '#ffffff', { tex: T.bild, em: o.em || 0 }, null, uv); if (o.beid) this.fl([w / 2, 0, -.004], [-w / 2, 0, -.004], [-w / 2, h, -.004], [w / 2, h, -.004], o.col || '#ffffff', { tex: T.bild, em: o.em || 0 }, null, uv); });
  }
  netz() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('farb', new THREE.Float32BufferAttribute(this.F, 3)); g.setAttribute('mt', new THREE.Float32BufferAttribute(this.K, 4)); g.setAttribute('muv', new THREE.Float32BufferAttribute(this.U, 2)); g.setIndex(this.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); let tex = null; if (this.cv) { tex = new THREE.CanvasTexture(this.cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4; }
    const m = new THREE.Mesh(g, kulMat()); m.frustumCulled = false; if (tex) m.material.uniforms = { ...m.material.uniforms, uAtlas: { value: tex } }; this.P = this.N = this.F = this.K = this.U = this.I = null; return { m, tex };
  }
}

/** Laubballen aus Blattbuescheln auf einer Kugelschale: [x,y,z,Groesse,nx,ny,nz] */
export function ballen(L, x, y, z, r, n, o = {}) { if (PRO && GUETE.laub > 1) { n = Math.round(n * GUETE.laub); o = { ...o, g: (o.g ?? .3) / Math.sqrt(GUETE.laub) ** .8 }; }
  const R = zufall(o.s || Math.round((x * 31 + y * 17 + z * 7) * 10 + 500)), fl = o.flach ?? .8; for (let i = 0; i < n; i++) { const t = i * 2.39996, q = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - q * q), k = .72 + R() * .34; if (q < -.75) continue; const nx = Math.cos(t) * s, nz = Math.sin(t) * s; L.push([x + nx * r * k, y + q * r * k * fl, z + nz * r * k, r * (o.g || .62) * (.8 + R() * .5), nx, q * .9 + .15, nz]); } return L;
}
/** Baum: Stamm und Aeste ins Bau-Netz, Laub als Liste. art: weit | schmal */
export function baum(B, L, x, y, z, h, o = {}) {
  const R = zufall(Math.round(x * 97 + z * 57 + h * 13 + 999)), st = o.stamm || '#5a4338', r = o.r || h * .035, kr = o.krone || h * .30, n = o.aeste || 6, nei = (R() - .5) * .16; const top = [x + nei * h, y + h * .62, z + (R() - .5) * .1 * h]; B.rohr([[x, y - .1, z], [x + nei * h * .15 + r * .4, y + h * .18, z], [x + nei * h * .5, y + h * .40, z + r * .5], top], [r * 1.55, r * 1.02, r * .82, r * .45], st, { n: 8, tex: T.borke, ao: [.7, 1] });
  for (let i = 0; i < n; i++) { const w = i / n * 6.283 + R() * .8, k = .36 + .5 * (i / n), l = h * (.26 + R() * .16) * (o.weit || 1), s = [x + nei * h * k * .8, y + h * k * .80, z], e = [s[0] + Math.cos(w) * l, s[1] + l * (.42 + R() * .35), s[2] + Math.sin(w) * l]; B.rohr([s, [(s[0] + e[0]) / 2 + (R() - .5) * .2, (s[1] + e[1]) / 2 + l * .02, (s[2] + e[2]) / 2 + (R() - .5) * .2], e], [r * .5, r * .32, r * .12], st, { n: 5, tex: T.borke }); ballen(L, e[0], e[1] + kr * .16, e[2], kr * (.62 + R() * .3), o.dicht || 34, o); }
  ballen(L, top[0], top[1] + kr * .55, top[2], kr * .95, (o.dicht || 34) + 12, o); return L;
}
/** Beete und Wiesen: Halme in einem Rechteck, frei(x, z) laesst Stellen aus */
export function halme(n, x0, z0, x1, z1, h, o = {}) { if (PRO) n = Math.round(n * GUETE.gras); const R = zufall(o.s || 77), L = []; for (let i = 0; i < n * 3 && L.length < n; i++) { const x = x0 + (x1 - x0) * R(), z = z0 + (z1 - z0) * R(); if (o.frei && o.frei(x, z)) continue; L.push([x, (o.hoehe ? o.hoehe(x, z) : 0) + (o.y || 0), z, h * (.55 + R() * .75)]); } return L; }
