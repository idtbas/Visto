// 3D-Export: packt die Figur mit Skelett, gemalten Schatten, Konturlinien und laufender Bewegung in eine GLB-Datei
// oder als VRM-Avatar (T-Pose, Mimik, Federknochen fuer Haare und Stoff).
import * as THREE from './three.module.min.js';
import { U, bakeMat, hex, shades } from './look.js';
import { cutTop, cutBot } from './wear.js';
import { sculptHead, applyBones, ss } from './shape.js';
import { HAIRX } from './hair.js';
import { Glb } from './glb.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), tick = () => new Promise((r) => setTimeout(r, 0));
const lin = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), lin3 = (c) => c.map((v) => +lin(Math.min(1, Math.max(0, v))).toFixed(5)), u3 = (u) => u.value.toArray();

/** Alle Zeichenflaechen eines Exports, damit sie am Ende (auch nach Abbruch) sofort frei sind */
const LOSE = [], neu = () => { const c = document.createElement('canvas'); LOSE.push(c); return c; };
// ---------- Farben eines Teils in eine Textur malen
class Baker {
  constructor(stage) { this.r = stage.r; this.cam = new THREE.PerspectiveCamera(20, 1, .1, 30); this.cam.position.set(0, 1.2, 5); this.cam.lookAt(0, 1.2, 0); this.cam.updateMatrixWorld(true); }
  /** draw(mesh, geometry, material) in ein Ziel der Groesse w x h; liefert die Pixel (Zeile 0 = v 0) */
  read(mesh, geo, mat, w, h, spread) {
    const { r } = this, rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), keep = [mesh.geometry, mesh.material, mesh.visible, r.autoClear]; mesh.geometry = geo; mesh.material = mat; mesh.visible = true; r.autoClear = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear();
    const off = mat.uniforms.uOff.value; for (const d of spread ? [9, 3.5, 1.4] : []) for (let a = 0; a < 6; a++) { off.set(Math.cos(a * Math.PI / 3 + d) * d / w, Math.sin(a * Math.PI / 3 + d) * d / h); r.render(mesh, this.cam); } off.set(0, 0); r.render(mesh, this.cam); // erst versetzt (Rand auffuellen), dann genau
    const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null); [mesh.geometry, mesh.material, mesh.visible, r.autoClear] = keep; rt.dispose(); mat.dispose(); return px;
  }
  canvas(mesh, src, buv, w, h, mode) { const g = new THREE.BufferGeometry(), s = mesh.geometry; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setAttribute('buv', buv || s.attributes.uv); g.setIndex(s.index); g.setDrawRange(s.drawRange.start, s.drawRange.count); const px = this.read(mesh, g, bakeMat(src, mode), w, h, true); for (const k in s.attributes) g.deleteAttribute(k); if (!buv) g.deleteAttribute('buv'); g.index = null; g.dispose(); /* nur das Eigene freigeben: Punkte und Index gehoeren der Figur */ const c = neu(); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h); const av = [0, 0, 0, 0]; for (let i = 0; i < px.length; i += 28) if (px[i + 3]) { for (let k = 0; k < 3; k++) av[k] += px[i + k]; av[3]++; } d.data.set(px); for (let i = 0; i < d.data.length; i += 4) { if (!px[i + 3]) for (let k = 0; k < 3; k++) d.data[i + k] = av[k] / (av[3] || 1); d.data[i + 3] = 255; } /* leere Stellen in der mittleren Farbe */ x.putImageData(d, 0, 0); return c; }
  /** Farbe je Punkt: jeder Punkt bekommt ein kleines Dreieck ueber genau einem Pixel */
  points(mesh, src, mode = 0, soft = 3) {
    const s = mesh.geometry, n = s.attributes.position.count, w = 256, h = Math.ceil(n / w), g = new THREE.BufferGeometry(), b = new Float32Array(n * 6);
    for (const k in s.attributes) { const a = s.attributes[k], z = a.itemSize, o = new a.array.constructor(n * 3 * z); for (let i = 0; i < n; i++) for (let t = 0; t < 3; t++) for (let q = 0; q < z; q++) o[(i * 3 + t) * z + q] = a.array[i * z + q]; g.setAttribute(k, new THREE.BufferAttribute(o, z, a.normalized)); }
    for (let i = 0; i < n; i++) { const x = i % w + .5, y = Math.floor(i / w) + .5; [[-.4, -.4], [.6, -.4], [-.1, .6]].forEach(([p, q], t) => { b[(i * 3 + t) * 2] = (x + p) / w; b[(i * 3 + t) * 2 + 1] = (y + q) / h; }); } g.setAttribute('buv', new THREE.BufferAttribute(b, 2)); const px = this.read(mesh, g, bakeMat(src, mode, soft), w, h, false); g.dispose(); return px;
  }
}
/** Bild mal Farbe (in Anzeigewerten), Deckkraft bleibt */
function tinted(img, c, opaque, curve) { const w = img.width, h = img.height, k = neu(); k.width = w; k.height = h; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { for (let q = 0; q < 3; q++) { const v = curve ? curve((a[i] + a[i + 1] + a[i + 2]) / 765) * 255 : a[i + q]; a[i + q] = v; } for (let q = 0; q < 3; q++) a[i + q] = Math.min(255, a[i + q] * c[q]); if (opaque) a[i + 3] = 255; } g.putImageData(d, 0, 0); return k; }

// ---------- Geometrie
const mix4 = (a, b, t) => { const m = new Map(); for (const [j, w] of a) m.set(j, (m.get(j) || 0) + w * (1 - t)); for (const [j, w] of b) m.set(j, (m.get(j) || 0) + w * t); return norm4([...m]); };
const norm4 = (w) => { w = w.filter((e) => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = w.reduce((q, e) => q + e[1], 0) || 1; return w.map(([j, v]) => [j, v / s]); };
/** Schneidet Dreiecke genau an der Schnittlinie eines Feldes ab (Feld >= 0 bleibt) */
function clip(a, fields) {
  for (const f of fields) {
    const at = (i) => f(a.Z[i], a.P[i]), val = a.P.map((_, i) => at(i)), key = new Map(), I = a.I, out = [];
    const cut = (i, j) => { const k = i < j ? i * 1e6 + j : j * 1e6 + i; if (key.has(k)) return key.get(k); let lo = 0, hi = 1, fl = val[i], fh = val[j], t = .5; const l3 = (x, y, q) => x.map((v, n) => v + (y[n] - v) * q); for (let n = 0; n < 4; n++) { t = lo + (hi - lo) * Math.min(.95, Math.max(.05, fl / (fl - fh))); const v = f(l3(a.Z[i], a.Z[j], t), l3(a.P[i], a.P[j], t)); if (Math.abs(v) < 1e-5) break; if (v * fl > 0) { lo = t; fl = v; } else { hi = t; fh = v; } } const o = a.P.length; a.P.push(l3(a.P[i], a.P[j], t)); a.Z.push(l3(a.Z[i], a.Z[j], t)); a.U.push(l3(a.U[i], a.U[j], t)); const n = l3(a.N[i], a.N[j], t), l = Math.hypot(...n) || 1; a.N.push(n.map((v) => v / l)); a.W.push(mix4(a.W[i], a.W[j], t)); val.push(0); key.set(k, o); return o; };
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], on = v.map((i) => val[i] >= 0), c = on.filter(Boolean).length; if (c === 3) { out.push(...v); continue; } if (!c) continue; const poly = []; for (let k = 0; k < 3; k++) { const i = v[k], j = v[(k + 1) % 3]; if (on[k]) poly.push(i); if (on[k] !== on[(k + 1) % 3]) poly.push(val[i] >= 0 ? cut(i, j) : cut(j, i)); } for (let k = 1; k < poly.length - 1; k++) out.push(poly[0], poly[k], poly[k + 1]); } a.I = out;
  }
  return a;
}

export class Pack {
  constructor(stage, p, o) { Object.assign(this, { stage, p, f: stage.fig, vrm: !!o.vrm, o }); this.g = new Glb(); this.nodes = []; this.joints = []; this.jmap = new Map(); this.parts = []; this.bake = new Baker(stage); this.mats = new Map(); }
  // ---- Knoten und Gelenke
  node(name, parent, get, obj) { this.nodes.push({ name, parent, get, obj, kids: [] }); const i = this.nodes.length - 1; if (obj) this.jmap.set(obj, i); return i; }
  joint(node, ibm) { const e = ibm.elements ? [...ibm.elements] : ibm, k = node + ':' + e.map((v) => v.toFixed(5)).join(); this.jk ??= new Map(); if (this.jk.has(k)) return this.jk.get(k); this.joints.push({ node, m: e }); this.jk.set(k, this.joints.length - 1); return this.joints.length - 1; }
  still(n, x) { return this.joint(n, new THREE.Matrix4().makeTranslation(-x.x, -x.y, -x.z)); }
  /** Knochen, Haare und Zubehoer als Knotenbaum */
  tree() {
    const f = this.f; f.root.updateMatrixWorld(true); const wp = (o) => o.getWorldPosition(V()), base = this.vrm ? -1 : (this.top = this.node('Karada', -1, () => [0, 0, 0, 0, 0, 0, 1, 1]));
    if (this.vrm) { // nur Positionen, alle Drehungen null: so verlangt es der Avatar-Standard
      const pos = (o) => { const w = wp(o); return () => w; }; f.bones.forEach((b, i) => { const q = f.d.parent[i]; this.node(f.d.bones[i], q < 0 ? -1 : this.jmap.get(f.bones[q]), pos(b), b); }); const head = this.jmap.get(f.bones[f.pre.B.head]); f.hair.bones.forEach((b, i) => { const q = f.hair.h.par[i]; this.node('Haar_' + i, q < 0 ? head : this.jmap.get(f.hair.bones[q]), pos(b), b); });
    } else {
      const trs = (o) => () => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x]; let hn = 0, gn = 0; const go = (o, q) => { if (o.isMesh) return; const bi = f.bones.indexOf(o), i = this.node(o === f.root ? 'Figur' : bi >= 0 ? f.d.bones[bi] : f.hair.bones.includes(o) ? 'Haar_' + hn++ : o === f.hair.group ? 'Haare' : 'Teil_' + gn++, q, trs(o), o); for (const c of o.children) go(c, i); }; go(f.root, base);
      for (const it of Object.values(f.gear.items)) for (const o of it.objs) if (o.parent === f.scene || o.parent === this.stage.scene) if (!this.isStrip(it, o)) go(o, base);
    }
  }
  isStrip(it, o) { return [...(it.tails || []), it.tail].some((q) => q && o.children[0]?.geometry === q.geo); }
  /** Matrix, die einen Punkt des Originalnetzes in das exportierte Netz bringt */
  weights(m, i) { const A = m.geometry.attributes, J = A.skinIndex, W = A.skinWeight, k = W.normalized ? 255 : 1, r = []; for (let q = 0; q < 4; q++) { const w = W.array[i * 4 + q] / k; if (w > 0) r.push([J.array[i * 4 + q], w]); } return r; }
  skinned(m) {
    const sk = m.skeleton, n = m.geometry.attributes.position.count, A = m.geometry.attributes, P = [], N = [], W = [], disp = this.vrm ? null : this.flex(m); const mats = sk.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i])), nm = mats.map((x) => new THREE.Matrix3().setFromMatrix4(x)), a = V(), b = V(), c = V();
    const js = sk.bones.map((x, i) => (this.vrm ? this.still(this.jmap.get(x), x.getWorldPosition(V())) : this.joint(this.jmap.get(x), sk.boneInverses[i])));
    for (let i = 0; i < n; i++) { const w = this.weights(m, i); a.fromBufferAttribute(A.position, i); c.fromBufferAttribute(A.normal, i); if (disp) a.addScaledVector(c, disp[i]); if (this.vrm) { b.set(0, 0, 0); const d = V(); for (const [j, v] of w) { b.addScaledVector(a.clone().applyMatrix4(mats[j]), v); d.addScaledVector(c.clone().applyMatrix3(nm[j]).normalize(), v); } a.copy(b); c.copy(d).normalize(); } P.push(a.toArray()); N.push(c.toArray()); W.push(norm4(merge(w.map(([j, v]) => [js[j], v])))); } return { P, N, W };
  }
  /** Muskelspiel aus dem Shader: angespannte Muskeln stehen hervor */
  flex(m) { const A = m.geometry.attributes; if (!A.flx || !A.zone) return null; const F = A.flx.array, Z = A.zone.array, X = A.position.array, n = A.position.count, o = new Float32Array(n), fa = U.uFA.value, fl = U.uFL.value, ft = U.uFT.value, k = U.uFK.value; for (let i = 0; i < n; i++) { const lt = X[i * 3] > 0, z = Z[i * 4 + 2], u = Z[i * 4], q = i * 4, fk = z < -.5 ? fa[lt ? 0 : 1] : u < .2 && z > 0 ? fl[lt ? 0 : 1] : ft; o[i] = (F[q] * fk.x + F[q + 1] * fk.y + F[q + 2] * fk.z) * k.x + F[q + 3] * fk.w * (z < -.5 || (z > 0 && u < .2) ? .01 : k.x); } return o; }
  zones(m) { const Z = m.geometry.attributes.zone.array, r = []; for (let i = 0; i < Z.length; i += 4) r.push([Z[i], Z[i + 1], Z[i + 2], Z[i + 3]]); return r; }
  uvs(a) { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; }
  range(g) { const s = g.drawRange.start, e = Math.min(g.index.count, s + g.drawRange.count); return Array.from(g.index.array.subarray(s, e)); }

  // ---- Materialien
  mat(name, o) { this.mats.set(name, { name, ...o }); return name; }
  /** gemalte Flaeche: bei GLB mit Schatten, bei VRM Grund- und Schattenfarbe getrennt */
  paint(name, m, src, w, h, buv, o = {}) { const line = lin3(u3(src.uniforms.uLine)); if (this.vrm) return this.mat(name, { tex: this.bake.canvas(m, src, buv, w, h, 1), sh: this.bake.canvas(m, src, buv, w, h, 2), line, width: 1, ...o, ...(o.mask ? { lw: this.bake.canvas(m, src, buv, 256, 256, 3) } : {}) }); return this.mat(name, { tex: this.bake.canvas(m, src, buv, w, h, 0), line, ...o }); }
  add(name, d, mat, o = {}) { if (!o.face && d.I.length) d = compact(d); if (d.I.length) this.parts.push({ name, d, mat, ...o }); if (!this.vrm && this.o.lines && o.line !== 0 && d.I.length) this.hull(name, d, mat, o); }
  /** Konturlinie: aufgeblasene, nach innen gedrehte Huelle */
  hull(name, d, mat, o) { const c = this.mats.get(mat).line || [0, 0, 0], k = (o.line || 1) * .00125 / (o.space || 1), id = 'Linie_' + name; this.mats.set(id, { name: id, color: c, solid: 1 }); const used = new Map(), P = [], W = [], I = []; const w = o.lineW; for (let t = 0; t < d.I.length; t += 3) for (const q of [0, 2, 1]) { const i = d.I[t + q]; let n = used.get(i); if (n === undefined) { n = P.length; used.set(i, n); const s = k * (w ? w(i) : 1); P.push(d.P[i].map((v, a) => v + d.N[i][a] * s)); W.push(d.W[i]); } I.push(n); } this.parts.push({ name: id, d: { P, N: null, W, I }, mat: id }); }

  // ---- Teile sammeln
  async collect(tell) {
    const f = this.f, { vrm, bake } = this, big = this.o.size || 2048, sc = f.scale; this.tree();
    const T = { A: U.uTA.value.toArray(), B: U.uTB.value.toArray() }, Bt = { A: U.uBA.value.toArray() }, ct = (z, p) => cutTop(T, z[0], z[1], z[3], p[2]), cb = (z) => cutBot(Bt, z[0], z[2]), top = U.uTopOn.value > .5, bot = U.uBotOn.value > .5, shoe = U.uShoe.value;
    const skin = (m, name, src, w, h, fields, o = {}) => { const s = this.skinned(m), d = { ...s, U: this.uvs(m.geometry.attributes.uv.array), I: this.range(m.geometry) }; if (fields) { d.Z = this.zones(m); if (vrm) { const P0 = m.geometry.attributes.position.array; const z3 = d.Z.map((z, i) => [...z, P0[i * 3 + 2]]); d.Z = z3; clip(d, fields.map((q) => (z) => q(z, [0, 0, z[4]]))); } else clip(d, fields); } this.paint(name, m, src, w, h, null, o); this.add(name, d, name, o); };
    const M = (k) => f.meshes.find((m) => m.material === f.m[k] && !m.userData.line);
    skin(M('skin'), 'Haut', f.m.skin, big, big, [...(top ? [(z, p) => .004 - ct(z, p)] : []), ...(bot ? [(z) => .004 - cb(z)] : []), ...(shoe > .5 ? [(z) => shoe - z[2]] : [])], { jpg: 1, space: sc }); tell(.12); await tick();
    if (top && f.shell.top.m[0].visible) skin(M('top'), 'Oberteil', f.m.top, big, big, [(z, p) => ct(z, p)], { space: sc, double: 1 }); tell(.22); await tick();
    if (bot && f.shell.bottom.m[0].visible) skin(M('bottom'), 'Hose', f.m.bottom, big, big, [(z) => cb(z), ...(top ? [(z, p) => .012 - ct(z, p)] : [])], { space: sc, double: 1 }); tell(.32); await tick();
    for (const [k, name, w, h, fl] of [['shoeL', 'Schuh_L', 512, 512, 1], ['shoeR', 'Schuh_R', 512, 512, 1], ['belt', 'Guertel', 1024, 128], ['scarf', 'Schalring', 1024, 512], ['collar', 'Kragen', 1024, 256], ['neck', 'Halsbund', 1024, 128], ['rim', 'Topsaum', 1024, 128], ['armL', 'Armbund_L', 512, 128], ['armR', 'Armbund_R', 512, 128], ['waist', 'Hosenbund', 1024, 128]]) { const m = f.loftM[k][0]; if (m.visible) skin(m, name, m.material, w, h, fl ? [(z) => z[2] - 1.868] : null, { space: sc, double: 1 }); } tell(.40); await tick();
    this.face(big / 2); tell(.52); await tick(); this.hair(); tell(.62); await tick();
    for (const id in f.phys.sheets) this.sheet(id, f.phys.sheets[id]); for (const k in f.gear.items) this.gear(k, f.gear.items[k]); tell(.70); await tick();
  }
  face(size) {
    const f = this.f, ms = f.meshes.filter((m) => m.geometry.attributes.position === f.hg.attributes.position && !m.userData.line && !m.userData.ghost), F = ms.find((m) => m.material === f.m.face), s = this.skinned(F), U_ = this.uvs(F.geometry.attributes.uv.array), Z = this.zones(F), d = (m) => ({ ...s, U: U_, I: this.range(m.geometry) }); this.headP = s;
    this.paint('Gesicht', F, f.m.face, size, size, null, { mask: 1 }); this.add('Gesicht', d(F), 'Gesicht', { face: 1, space: f.scale, lineW: (i) => (Z[i][3] > .5 ? ss(.055, -.005, Z[i][2]) * .8 : 0) });
    for (const [k, name, q] of [['mouth', 'Mund'], ['white', 'Augenweiss'], ['iris', 'Iris', -4], ['spark', 'Glanz', -3], ['line', 'Lidstrich', -2], ['lash', 'Wimpern', -1], ['brow', 'Brauen', 0]]) { const m = ms.find((x) => x.material === f.em[k]), u = f.em[k].uniforms, solid = q === undefined; this.mat(name, { tex: tinted(u.uMap.value.image, k === 'white' ? [1, .985, .985] : k === 'mouth' ? [1, 1, 1] : u3(u.uColor), solid), blend: !solid, order: q, sampler: 1, double: 1 }); this.add(name, d(m), name, { face: 1, line: 0 }); }
  }
  hair() {
    const f = this.f, H = f.hair, m = f.meshes.find((x) => x.material === f.m.hair && !x.userData.line), u = f.m.hair.uniforms, s = this.skinned(m), uv = this.uvs(H.geo.attributes.uv.array), mt = H.geo.attributes.mat.array, cap = u.uCapId.value, hide = u.uHide.value, acc = u.uAccN.value, line = lin3(u3(u.uLine)), I = Array.from(H.geo.index.array), is = (t, k) => Math.abs(mt[I[t]] - k) < .1, cur = (v) => (.80 + .24 * ss(.35, .95, v)) / 1.04, own = this.vrm ? 1 : H.group.scale.x * f.scale;
    const pick = (fn) => { const r = []; for (let t = 0; t < I.length; t += 3) if (!is(t, hide) && fn(t)) r.push(I[t], I[t + 1], I[t + 2]); return r; };
    if (!this.vrm) { const px = this.bake.points(m, f.m.hair), C = s.P.map((_, i) => [px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255]); this.mat('Haar', { tex: tinted(u.uMap.value.image, [1, 1, 1], 1, cur), line, vc: 1, double: 1 }); this.mat('Hinterkopf', { tex: tinted(u.uCap.value.image, [1, 1, 1], 0, cur), mask: 1, line, vc: 1, double: 1 }); this.add('Haar', { ...s, U: uv, C, I: pick((t) => !is(t, cap)) }, 'Haar', { space: own, line: .85 }); this.add('Hinterkopf', { ...s, U: uv, C, I: pick((t) => is(t, cap)) }, 'Hinterkopf', { line: 0 }); return; }
    // Avatar: Farbverlauf und Straehnen als Kacheln einer Textur
    const c0 = u3(u.uColor), s0 = u3(u.uShade), c1 = u3(u.uTip), s1 = u3(u.uTipSh), L = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), y = H.geo.attributes.position.array, hr = u.uHR.value, ta = u.uTipA.value, NT = 6, tiles = Array.from({ length: NT }, (_, i) => [L(c0, c1, i / (NT - 1)), L(s0, s1, i / (NT - 1))]).concat([[u3(u.uStr), u3(u.uStrS)], [u3(u.uAcc), u3(u.uAccS)]]), img = tinted(u.uMap.value.image, [1, 1, 1], 1, cur), tw = 256, th = 512;
    const sheet = (k) => { const c = neu(); c.width = tw * 4; c.height = th * 2; const g = c.getContext('2d'); tiles.forEach((q, i) => { g.globalCompositeOperation = 'source-over'; const x = (i % 4) * tw, Y = (i >> 2) * th; g.drawImage(img, x, Y, tw, th); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${q[k].map((v) => Math.min(255, Math.round(v * 265))).join()})`; g.fillRect(x, Y, tw, th); }); return c; };
    const P = [], N = [], W = [], UV = [], J = [], key = new Map(), wrap = (v) => Math.min(.985, Math.max(.015, v - Math.floor(v === 1 ? 0 : v))); for (const t0 of [pick((t) => !is(t, cap))]) for (let t = 0; t < t0.length; t += 3) { const a = t0[t], mm = mt[a], rid = (mm - Math.floor(mm + .05)) / .08, h = (y[t0[t] * 3 + 1] + y[t0[t + 1] * 3 + 1] + y[t0[t + 2] * 3 + 1]) / 3, tp = Math.min(1, ss(hr.y, hr.x, h) * ta * 1.25), tile = Math.abs(mm - acc) < .1 ? NT + 1 : u.uStrA.value > .01 && rid <= u.uStrA.value && rid > .012 ? NT : Math.round(tp * (NT - 1)); for (let q = 0; q < 3; q++) { const i = t0[t + q], k = i * 16 + tile; let n = key.get(k); if (n === undefined) { n = P.length; key.set(k, n); P.push(s.P[i]); N.push(s.N[i]); W.push(s.W[i]); UV.push([(tile % 4 + wrap(uv[i][0])) / 4, ((tile >> 2) + wrap(uv[i][1])) / 2]); } J.push(n); } }
    this.mat('Haar', { tex: sheet(0), sh: sheet(1), line, width: .85, double: 1 }); this.mat('Hinterkopf', { tex: tinted(u.uCap.value.image, c0, 0, cur), sh: tinted(u.uCap.value.image, s0, 0, cur), mask: 1, line, double: 1 }); this.add('Haar', { P, N, W, U: UV, I: J }, 'Haar'); this.add('Hinterkopf', { ...s, U: uv, I: pick((t) => is(t, cap)) }, 'Hinterkopf');
  }
  /** Stoffbahnen: bewegt sich mit Punktgelenken (GLB) oder haengt an Federketten (VRM) */
  sheet(id, s) {
    const { sh } = s, m = s.m[0], n = sh.gx * sh.gy, name = { umhang: 'Umhang', rock: 'Rock', mantel: 'Mantel', schal0: 'Schal_1', schal1: 'Schal_2' }[id] || id, uv = sh.geo.attributes.uv.array, buv = new Float32Array(uv.length), P = [], N = [], W = [], pt = (i, j) => { const q = ((sh.closed ? (i + sh.nx) % sh.nx : Math.min(sh.nx - 1, i)) + Math.min(sh.ny - 1, j) * sh.nx) * 3; return V(sh.x[q], sh.x[q + 1], sh.x[q + 2]); }; for (let i = 0; i < n * 2; i++) { buv[i * 2] = (uv[i * 2] * .98 + .01 + (i < n ? 0 : 1)) / 2; buv[i * 2 + 1] = uv[i * 2 + 1] * .98 + .01; P.push([sh.P[i * 3], sh.P[i * 3 + 1], sh.P[i * 3 + 2]]); N.push([sh.N[i * 3], sh.N[i * 3 + 1], sh.N[i * 3 + 2]]); }
    let at; if (this.vrm) { const st = 2, bone = this.jmap.get(this.f.bones[this.f.pre.B[id === 'umhang' || id.startsWith('schal') ? 'upperChest' : 'hips']]), nc = sh.closed ? sh.nx / st : Math.floor((sh.nx - 1) / st) + 1, nr = Math.floor((sh.ny - 1) / st) + 1, js = []; for (let c = 0; c < nc; c++) { let up = bone; const ch = []; for (let r = 0; r < nr; r++) { const x = pt(c * st, r * st); up = this.node(`${name}_${c}_${r}`, up, () => x); ch.push(up); js[c + r * nc] = this.still(up, x); } this.chain(name, ch, { stiffness: .4, gravityPower: .25, dragForce: .42, hitRadius: id === 'umhang' ? .02 : .028 }); }
      at = (a, b) => { const x = a / sh.sub / st, c = Math.min(nc - 1, Math.floor(x)), u = x - Math.floor(x), c2 = sh.closed ? (c + 1) % nc : Math.min(nc - 1, c + 1), y = b / sh.sub / st, r = Math.min(nr - 1, Math.floor(y)), t = y - r, ra = t < .5 ? Math.max(0, r - 1) : r, rb = t < .5 ? r : Math.min(nr - 1, r + 1), k = t < .5 ? .5 + t : t - .5; const q = (i, j) => js[i + Math.min(nr - 2, j) * nc]; return norm4(merge([[q(c, ra), (1 - u) * (1 - k)], [q(c2, ra), u * (1 - k)], [q(c, rb), (1 - u) * k], [q(c2, rb), u * k]])); };
    } else if (this.o.anim) { const basis = (i) => { const c = i % sh.nx, r = Math.floor(i / sh.nx), L = (k) => (sh.closed ? (k + sh.nx) % sh.nx : Math.max(0, Math.min(sh.nx - 1, k))), u = pt(L(c + 1), r).sub(pt(L(c - 1), r)), v = pt(c, Math.min(sh.ny - 1, r + 1)).sub(pt(c, Math.max(0, r - 1))).normalize(), z = u.cross(v).normalize(), x = v.clone().cross(z); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v, z)); }, js = Array.from({ length: sh.nx * sh.ny }, (_, i) => { const b0 = basis(i).invert(), get = () => { const q = basis(i).multiply(b0); return [sh.x[i * 3], sh.x[i * 3 + 1], sh.x[i * 3 + 2], q.x, q.y, q.z, q.w, 1]; }; return this.still(this.node(name + '_' + i, this.top, get), V(...get())); }); at = (a, b) => { const i = Math.floor(a / sh.sub), u = a / sh.sub - i, j = Math.floor(b / sh.sub), v = b / sh.sub - j, q = (x, y) => js[(sh.closed ? x % sh.nx : Math.min(sh.nx - 1, x)) + Math.min(sh.ny - 1, y) * sh.nx]; return norm4(merge([[q(i, j), (1 - u) * (1 - v)], [q(i + 1, j), u * (1 - v)], [q(i, j + 1), (1 - u) * v], [q(i + 1, j + 1), u * v]])); };
    } else { const j = this.still(this.top, V()); at = () => [[j, 1]]; }
    for (let q = 0; q < 2; q++) for (let b = 0; b < sh.gy; b++) for (let a = 0; a < sh.gx; a++) W.push(at(a, b)); const B = new THREE.BufferAttribute(buv, 2); const pot = (x) => Math.min(1024, Math.max(128, 2 ** Math.round(Math.log2(x)))); this.paint(name, m, s.mat, pot(sh.width(1) * 2 * 1100), pot(sh.drop * 1100), B, { double: 1 }); this.add(name, { P, N, W, U: this.uvs(buv), I: Array.from(sh.geo.index.array) }, name);
  }
  chain(name, nodes, o) { (this.springs ??= []).push({ name, nodes, ...o }); }
  gear(k, it) {
    const f = this.f, src = it.mat.m, name = { gh: 'Kopfschmuck', gf: 'Gesichtsteil', gb: 'Fluegel', gt: 'Schweif', gw: 'Waffe' }[k], line = lin3(u3(src.uniforms.uLine)), strips = [...(it.tails || []), it.tail].filter(Boolean), done = new Set(); let no = 0;
    const slots = () => { const u = src.uniforms, mk = (a) => { const c = neu(); c.width = 4; c.height = 4; const g = c.getContext('2d'); a.forEach((q, i) => { g.fillStyle = `rgb(${q.map((v) => Math.round(Math.min(1, v) * 255)).join()})`; g.fillRect(i, 0, 1, 4); }); return c; }, A = [u3(u.uColor), u3(u.uCol2), u3(u.uCol3), u3(u.uCol3)], B = [u3(u.uShade), u3(u.uCol2S), u3(u.uCol3S), u3(u.uCol3S)]; return { tex: mk(A), sh: mk(B), sampler: 2 }; };
    if (this.vrm) this.mat(name, { ...slots(), line, width: 1, double: 1 }); else this.mat(name, { vc: 1, line, double: 1 });
    const one = (m) => { if (done.has(m) || m.userData.line || !m.geometry.attributes.uv) return; done.add(m); if (it.lens === m.material) { this.glass(m); return; } if (m.material !== src) return; const A = m.geometry.attributes, n = A.position.count, st = strips.find((q) => q.geo === m.geometry), P = [], N = [], W = [], a = V(), b = V(), C = []; m.updateWorldMatrix(true, false); const wm = m.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(wm), px = this.vrm ? null : this.bake.points(m, src, 0, 1); let j; const world = this.vrm || st;
      if (!st) { let h = m.parent; if (this.vrm) while (h && this.jmap.get(h) === undefined) h = h.parent; const nd = h ? this.jmap.get(h) : this.jmap.get(f.bones[f.pre.B[k === 'gt' ? 'hips' : 'head']]); j = this.vrm ? this.still(nd, f.bones.concat(f.hair.bones).find((x) => this.jmap.get(x) === nd).getWorldPosition(V())) : this.joint(nd, new THREE.Matrix4()); }
      const cw = st && this.strip(k, st, name + (no++ || '')); for (let i = 0; i < n; i++) { a.fromBufferAttribute(A.position, i); b.fromBufferAttribute(A.normal, i); if (world && !st) { a.applyMatrix4(wm); b.applyMatrix3(nm); } b.normalize(); P.push(a.toArray()); N.push(b.toArray()); W.push(st ? cw(i) : [[j, 1]]); if (px) C.push([px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255]); }
      const U_ = this.vrm ? Array.from({ length: n }, (_, i) => [(Math.floor(A.uv.array[i * 2] + .5) + .5) / 4, .5]) : null, sc = V().setFromMatrixScale(wm).x; this.add(name + '_' + this.parts.length, { P, N, W, C: px ? C : null, U: U_, I: Array.from(m.geometry.index.array) }, name, { space: world ? 1 : sc }); };
    for (const o of it.objs) o.traverse((m) => m.isMesh && one(m));
  }
  /** Schweif oder Band: Gelenk je Kettenglied */
  strip(k, st, name) {
    const c = st.c, C = st.seg + 1, n = c.n, dir = (i) => c.p[Math.min(n - 1, i + 1)].clone().sub(c.p[Math.max(0, Math.min(n - 1, i + 1) - 1)]).normalize(), d0 = c.p.map((_, i) => dir(i)); let js;
    if (this.vrm) { let up = this.jmap.get(this.f.bones[this.f.pre.B[k === 'gt' ? 'hips' : 'head']]); const ch = []; js = c.p.map((q, i) => { if (i % 2 && i < n - 1) return null; const x = q.clone(); up = this.node(name + '_' + i, up, () => x); ch.push(up); return this.still(up, x); }); for (let i = 0; i < n; i++) js[i] ??= js[i - 1]; this.chain(name, ch, { stiffness: k === 'gt' ? 1.6 : .5, gravityPower: k === 'gt' ? .05 : .25, dragForce: .4, hitRadius: .015 }); }
    else js = c.p.map((q, i) => this.still(this.node(name + '_' + i, this.top, () => { const r = Q().setFromUnitVectors(d0[i], dir(i)), x = c.p[i]; return [x.x, x.y, x.z, r.x, r.y, r.z, r.w, 1]; }), q)); return (i) => { const r = i >= n * C ? (i === n * C ? 0 : n - 1) : Math.floor(i / C); return [[js[this.vrm ? Math.max(0, r - (r === n - 1 ? 1 : 0)) : r], 1]]; };
  }
  glass(m) { const A = m.geometry.attributes, P = [], N = [], W = [], a = V(); m.updateWorldMatrix(true, false); let h = m.parent; if (this.vrm) while (h && this.jmap.get(h) === undefined) h = h.parent; const nd = this.jmap.get(h), j = this.vrm ? this.still(nd, h.getWorldPosition(V())) : this.joint(nd, new THREE.Matrix4()); for (let i = 0; i < A.position.count; i++) { a.fromBufferAttribute(A.position, i); if (this.vrm) a.applyMatrix4(m.matrixWorld); P.push(a.toArray()); N.push([0, 0, 1]); W.push([[j, 1]]); } this.mat('Glas', { color: [.7, .9, 1], alpha: .16, blend: 1, order: 0, double: 1 }); this.add('Glas', { P, N, W, U: null, I: Array.from(m.geometry.index.array) }, 'Glas', { line: 0 }); }

  // ---- Datei schreiben
  async materials() {
    const { g, vrm } = this, id = new Map(); g.j.extensionsUsed = ['KHR_materials_unlit', ...(vrm ? ['VRMC_materials_mtoon', 'VRMC_vrm', 'VRMC_springBone'] : [])];
    for (const [k, m] of this.mats) {
      if (!this.parts.some((q) => q.mat === k)) continue; const tex = async (c, x) => c && { index: await g.texture(c, { name: k + x, type: m.jpg ? 'image/jpeg' : 'image/png', sampler: m.sampler }) }, t = await tex(m.tex, ''), o = { name: k, pbrMetallicRoughness: { baseColorFactor: [...(m.color || [1, 1, 1]), m.alpha ?? 1], metallicFactor: 0, roughnessFactor: 1, ...(t ? { baseColorTexture: t } : {}) }, extensions: { KHR_materials_unlit: {} } }; if (m.double) o.doubleSided = true; if (m.blend) o.alphaMode = 'BLEND'; else if (m.mask && k === 'Hinterkopf') { o.alphaMode = 'MASK'; o.alphaCutoff = .5; }
      if (vrm) { const sh = m.sh ? await tex(m.sh, '_Schatten') : null, lw = m.lw ? { index: await g.texture(m.lw, { name: k + '_Linie' }) } : null; o.extensions.VRMC_materials_mtoon = { specVersion: '1.0', transparentWithZWrite: false, renderQueueOffsetNumber: m.blend ? m.order || 0 : 0, shadeColorFactor: [1, 1, 1], ...(sh ? { shadeMultiplyTexture: sh } : t ? { shadeMultiplyTexture: t } : {}), shadingShiftFactor: sh ? -.03 : 1, shadingToonyFactor: .94, giEqualizationFactor: .9, matcapFactor: [0, 0, 0], parametricRimColorFactor: [0, 0, 0], ...(m.width ? { outlineWidthMode: 'worldCoordinates', outlineWidthFactor: .0013 * m.width, outlineColorFactor: m.line, outlineLightingMixFactor: 0, ...(lw ? { outlineWidthMultiplyTexture: lw } : {}) } : { outlineWidthMode: 'none' }) }; }
      id.set(k, g.push('materials', o)); await tick();
    }
    return id;
  }
  geometry(id, morph) {
    const { g } = this, wide = this.joints.length > 255, flat = (a, n, T = Float32Array) => { const o = new T(a.length * n); for (let i = 0; i < a.length; i++) for (let k = 0; k < n; k++) o[i * n + k] = a[i][k]; return o; }, seen = new Map(), once = (a, fn) => { if (!seen.has(a)) seen.set(a, fn()); return seen.get(a); };
    const prim = (q) => { const { d } = q, A = {}; A.POSITION = once(d.P, () => g.acc(flat(d.P, 3), 'VEC3', { target: 34962, range: 1 })); if (d.N && this.vrm) A.NORMAL = once(d.N, () => g.acc(flat(d.N.map((v) => { const l = Math.hypot(...v); return l > .01 ? v.map((x) => x / l) : [0, 1, 0]; }), 3), 'VEC3', { target: 34962 })); if (d.U && this.mats.get(q.mat).tex) A.TEXCOORD_0 = once(d.U, () => g.acc(flat(d.U, 2), 'VEC2', { target: 34962 })); if (d.C) A.COLOR_0 = once(d.C, () => { const o = new Uint16Array(d.C.length * 4).fill(65535); d.C.forEach((c, i) => c.forEach((v, k) => (o[i * 4 + k] = Math.round(lin(v) * 65535)))); return g.acc(o, 'VEC4', { target: 34962, norm: 1 }); });
      const [J, W] = once(d.W, () => { const j = new (wide ? Uint16Array : Uint8Array)(d.W.length * 4), w = new Uint8Array(d.W.length * 4); d.W.forEach((e, i) => { let s = 0; e.forEach(([a, v], k) => { j[i * 4 + k] = a; s += w[i * 4 + k] = Math.round(v * 255); }); w[i * 4] += 255 - s; for (let k = 0; k < 4; k++) if (!w[i * 4 + k]) j[i * 4 + k] = 0; }); return [g.acc(j, 'VEC4', { target: 34962 }), g.acc(w, 'VEC4', { target: 34962, norm: 1 })]; }); A.JOINTS_0 = J; A.WEIGHTS_0 = W;
      return { attributes: A, indices: g.acc(new (d.P.length > 65535 ? Uint32Array : Uint16Array)(d.I), 'SCALAR', { target: 34963 }), material: id.get(q.mat) }; };
    const mesh = (name, list, m) => { const pr = list.map(prim); if (m) pr.forEach((x) => (x.targets = m.map((t) => ({ POSITION: t.acc })))); return g.push('meshes', { name, primitives: pr, ...(m ? { weights: m.map(() => 0), extras: { targetNames: m.map((t) => t.name) } } : {}) }); };
    const F = this.parts.filter((q) => q.face), B = this.parts.filter((q) => !q.face); if (morph) for (const t of morph) t.acc = g.acc(t.d, 'VEC3', { target: 34962, range: 1 }); return [mesh('Koerper', B), mesh('Gesicht', F, morph)];
  }
  /** Knoten, Haut und Szene */
  scene(meshes) {
    const { g, vrm } = this, wn = []; this.nodes.forEach((n) => { const v = n.get(), o = { name: n.name }; if (vrm) { const q = n.parent < 0 ? V() : this.nodes[n.parent].w; n.w = v; o.translation = [v.x - q.x, v.y - q.y, v.z - q.z]; } else { o.translation = v.slice(0, 3); const l = Math.hypot(v[3], v[4], v[5], v[6]) || 1; o.rotation = v.slice(3, 7).map((x) => x / l); if (Math.abs(v[7] - 1) > 1e-6) o.scale = [v[7], v[7], v[7]]; } wn.push(o); }); this.nodes.forEach((n, i) => { if (n.parent >= 0) (wn[n.parent].children ??= []).push(i); }); g.j.nodes = wn; g.j.scenes[0].nodes = this.nodes.flatMap((n, i) => (n.parent < 0 ? [i] : []));
    const ib = new Float32Array(this.joints.length * 16); this.joints.forEach((j, i) => ib.set(j.m, i * 16)); const skin = g.push('skins', { inverseBindMatrices: g.acc(ib, 'MAT4'), joints: this.joints.map((j) => j.node) }), at = meshes.map((m) => g.push('nodes', { name: g.j.meshes[m].name, mesh: m, skin })); g.j.scenes[0].nodes.push(...at); return at;
  }
}

// ---------- Ablauf
const LOOK = ['uStyle', 'uShOn', 'uHell', 'uRim'];
/** Figur kurz fuer den Export hinstellen und danach alles zuruecksetzen */
async function borrowed(stage, p, fn) {
  const f = stage.fig, keep = { th: stage.th, ph: stage.ph, vth: stage.vth, turn: stage.turn, idle: stage.idle, look: f.look, blink: f.noBlink, p: f.p, u: LOOK.map((k) => U[k].value), tint: U.uTint.value.clone(), sh: U.uShTint.value.clone(), lines: U.uLineW.value }, play = f.rig.play, t = play?.t, run = play?.run;
  stage.turn = null; stage.vth = 0; stage.th = 0; f.noBlink = true; f.blinkT = undefined; f.nextBlink = 1e9; try { return await fn(f); } finally { for (const c of LOSE.splice(0)) c.width = c.height = 0; Object.assign(stage, { th: keep.th, ph: keep.ph, vth: keep.vth, turn: keep.turn }); LOOK.forEach((k, i) => (U[k].value = keep.u[i])); U.uTint.value.copy(keep.tint); U.uShTint.value.copy(keep.sh); f.look = keep.look; f.noBlink = keep.blink; f.nextBlink = 2; f.p = keep.p; f.rig.play = play; if (play) { play.t = t; play.run = run; } }
}
const CAM = V(0, 1.45, 6);
function flat(stage, shadow) { U.uStyle.value = 0; U.uHell.value = 0; U.uRim.value = 1; U.uTint.value.set(1, 1, 1); U.uShTint.value.set(1, 1, 1); U.uShOn.value = shadow ? 1 : 0; if (shadow) { stage.lights(); stage.shadows(); } else stage.lights(); }

/** GLB: aktuelle Pose, oder die laufende Bewegung als Animation. o: { lines, dur, name } */
export function exportGlb(stage, p, o, tell = () => {}) {
  return borrowed(stage, p, async (f) => {
    const dur = o.dur || 0, fps = 24, n = dur ? Math.max(2, Math.round(dur * fps)) : 0, step = (dt) => { f.th = 0; for (let q = 0; q < (dur ? 3 : 1); q++) f.update(dt / (dur ? 3 : 1), CAM, false); }; if (dur) { const q = f.rig.play; q.run = true; q.t = 0; for (let t = 0, w = Math.max(1, Math.ceil(1.6 / dur)) * dur; t < w - 1e-6; t += dur / n) step(dur / n); } else for (let i = 0; i < 26; i++) step(1 / 30); // Physik einschwingen
    f.root.updateMatrixWorld(true); stage.focus(stage.camName, true); flat(stage, !dur); const k = new Pack(stage, p, { lines: o.lines, anim: !!dur, size: o.size }); await k.collect((q) => tell(q * .9)); const ids = await k.materials(); tell(.8); const ms = k.geometry(ids); k.scene(ms);
    if (dur) { // Bewegung Bild fuer Bild aufnehmen
      const fr = []; for (let i = 0; i < n; i++) { fr.push(k.nodes.map((q) => q.get())); step(dur / n); if (i % 8 === 7) await tick(); } fr.push(fr[0]); const g = k.g, time = g.acc(Float32Array.from(fr, (_, i) => i * dur / n), 'SCALAR', { range: 1 }), an = { name: o.move || 'Bewegung', samplers: [], channels: [] };
      k.nodes.forEach((_, i) => { const a = fr.map((x) => x[i]); for (const [path, s, c, type] of [['translation', 0, 3, 'VEC3'], ['rotation', 3, 4, 'VEC4']]) { let mv = false; for (const x of a) for (let q = 0; q < c; q++) if (Math.abs(x[s + q] - a[0][s + q]) > 1e-5) mv = true; if (!mv) continue; const d = new Float32Array(a.length * c); let last = null; a.forEach((x, t) => { let v = x.slice(s, s + c); if (c === 4) { const l = Math.hypot(...v) || 1; v = v.map((y) => y / l); if (last && v.reduce((r, y, q) => r + y * last[q], 0) < 0) v = v.map((y) => -y); last = v; } d.set(v, t * c); }); an.channels.push({ sampler: an.samplers.push({ input: time, output: g.acc(d, type), interpolation: 'LINEAR' }) - 1, target: { node: i, path } }); } }); g.push('animations', an);
    } tell(1); return k.g.blob();
  });
}

const FACES = { happy: { ALL_Joy: 1 }, angry: { ALL_Angry: 1 }, sad: { ALL_Sorrow: 1 }, relaxed: { ALL_Fun: 1 }, surprised: { ALL_Surprised: 1 }, aa: { MTH_A: 1 }, ih: { MTH_I: 1 }, ou: { MTH_U: 1 }, ee: { MTH_E: 1 }, oh: { MTH_O: 1 }, blink: { EYE_Close: 1 }, blinkLeft: { EYE_Close_L: 1 }, blinkRight: { EYE_Close_R: 1 } };
const VBONE = (n) => (/Thumb/.test(n) ? n.replace('Proximal', 'Metacarpal').replace('Intermediate', 'Proximal') : n);
/** VRM 1.0: Avatar in T-Pose fuer VTuber-Programme */
export function exportVrm(stage, p, o, tell = () => {}) {
  return borrowed(stage, p, async (f) => {
    f.rig.play = null; f.look = false; const tp = { ...p, pose: 'eigen', cp: { b: {}, l: 'offen', r: 'offen', y: 0, m: [0, 0] }, expr: 'neutral', wind: 0, talk: 0, autoX: false, posture: 0, lid: 0, gwp: p.gw !== 'ohne' ? p.gwp : 0 }; f.p = tp; f.setPose(tp, true); f.phys.reset(); for (let i = 0; i < 70; i++) { f.th = 0; f.update(1 / 30, null, false); if (i % 12 === 11) await tick(); }
    f.expr = {}; const { pre, d } = f, S = f.scale, h = d.head, k3 = d.joint[pre.B.head], off = [k3[0], k3[1], k3[2]], hv = new Float32Array(pre.hn * 3), shape = (e) => { const out = new Float32Array(pre.hn * 3); sculptHead(pre, f.nat || p, f.faceW, e, hv); applyBones(hv, h.J, h.W, f.sc, f.j0 || d.joint, f.J, out, off); return out; }; const n0 = shape({}); f.hp.set(n0); f.hg.attributes.position.needsUpdate = true;
    f.bones.forEach((b) => b.quaternion.identity()); f.hair.bones.forEach((b) => b.quaternion.identity()); f.root.rotation.set(0, 0, 0); f.root.updateMatrixWorld(true); flat(stage, false);
    const k = new Pack(stage, p, { vrm: 1, size: o.size }); await k.collect((q) => tell(q * .9)); const ids = await k.materials(); tell(.8); await tick(); const names = Object.keys(FACES), morph = names.map((name) => { const a = shape(FACES[name]); for (let i = 0; i < a.length; i++) a[i] = Math.abs(a[i] - n0[i]) < 1e-6 ? 0 : (a[i] - n0[i]) * S; return { name, d: a }; }), ms = k.geometry(ids, morph), at = k.scene(ms), g = k.g, J = (o_) => k.jmap.get(o_);
    // Humanoid, Mimik, Blick
    const hb = {}; d.bones.forEach((n, i) => (hb[VBONE(n)] = { node: J(f.bones[i]) })); const exp = {}; names.forEach((n, i) => (exp[n] = { isBinary: false, morphTargetBinds: [{ node: at[1], index: i, weight: 1 }], ...(['happy', 'relaxed'].includes(n) ? { overrideBlink: 'block' } : n === 'surprised' || n === 'angry' ? { overrideBlink: 'blend' } : {}) }));
    let pic; if (o.pic) pic = await g.image(o.pic, 'image/png', 'Vorschau'); const rm = (a) => ({ inputMaxValue: 90, outputScale: a });
    g.j.extensions = { VRMC_vrm: { specVersion: '1.0', meta: { name: o.name || 'Karada-Figur', version: '1.0', authors: ['Karada'], licenseUrl: 'https://vrm.dev/licenses/1.0/', thirdPartyLicenses: 'Grundmodelle: VRoid-Beispielmodelle von pixiv (CC0), umgebaut', ...(pic !== undefined ? { thumbnailImage: pic } : {}) }, humanoid: { humanBones: hb }, expressions: { preset: exp }, lookAt: { type: 'bone', offsetFromHeadBone: [0, .06 * S, .02], rangeMapHorizontalInner: rm(8), rangeMapHorizontalOuter: rm(10), rangeMapVerticalDown: rm(8), rangeMapVerticalUp: rm(8) }, firstPerson: { meshAnnotations: at.map((node, i) => ({ node, type: i ? 'thirdPersonOnly' : 'auto' })) } } };
    // Federknochen: Haare, Stoff, Schweif; Koerperkapseln stossen ab
    const col = f.phys.caps.flatMap((c) => { const m = f.bones[c.a], w = m.getWorldPosition(V()), a = c.A.clone().applyMatrix4(m.matrixWorld).sub(w), b = c.E.clone().applyMatrix4(f.bones[c.b].matrixWorld).sub(w); const mid = a.clone().lerp(b, .5), part = (p, q, r) => ({ node: J(m), shape: { capsule: { offset: p.toArray(), tail: q.toArray(), radius: r * S } } }); return [part(a, mid, c.ra * .72 + c.rb * .28), part(mid, b, c.ra * .4 + c.rb * .6)]; }); { const B = f.bones[pre.B.head]; col.push({ node: J(B), shape: { sphere: { offset: [0, .085 * S * f.sc[pre.B.head * 3], .005], radius: .078 * S * f.sc[pre.B.head * 3] } } }); }
    const sp = [], H = f.hair, kids = H.h.par.map(() => []); H.h.par.forEach((q, i) => q >= 0 && kids[q].push(i)); let hn = 0; const walk = (i, s) => { const ch = []; for (let c = i; c !== undefined; c = kids[c][0]) { ch.push(c); kids[c].slice(1).forEach((x) => walk(x, s)); } if (ch.length > 1) sp.push({ name: 'Haar ' + ++hn, colliderGroups: [0], joints: ch.map((c) => ({ node: J(H.bones[c]), hitRadius: +(s.h * S).toFixed(4), stiffness: Math.max(.25, s.s * 1.1), gravityPower: s.g + .06, gravityDir: [0, -1, 0], dragForce: s.d })) }); }; H.h.springs.forEach((s) => s.r.forEach((r) => walk(r, s)));
    for (const s of k.springs || []) sp.push({ name: s.name, colliderGroups: [0], joints: s.nodes.map((node) => ({ node, hitRadius: s.hitRadius, stiffness: s.stiffness, gravityPower: s.gravityPower, gravityDir: [0, -1, 0], dragForce: s.dragForce })) }); g.j.extensions.VRMC_springBone = { specVersion: '1.0', colliders: col, colliderGroups: [{ name: 'Koerper', colliders: col.map((_, i) => i) }], springs: sp };
    f.expr = {}; tell(1); return g.blob();
  }).finally(() => { const f = stage.fig; f.setPose(f.p, true); f.phys.reset(); for (let i = 0; i < 24; i++) { f.th = stage.th; f.update(1 / 30, stage.cam.position, false); } f.head(false); stage.render(0); });
}
/** nur benutzte Punkte behalten */
function compact(d) { const m = new Map(), o = { I: d.I.map((i) => { let n = m.get(i); if (n === undefined) { n = m.size; m.set(i, n); } return n; }) }, k = [...m.keys()]; for (const q of ['P', 'N', 'W', 'U', 'C']) o[q] = d[q] ? k.map((i) => d[q][i]) : null; return o; }
function merge(w) { const m = new Map(); for (const [j, v] of w) m.set(j, (m.get(j) || 0) + v); return [...m]; }
