// Drehort: haelt Kulisse, Himmel, Darsteller und Licht zusammen und zeichnet ein Filmbild.
import * as THREE from '../three.module.min.js';
import { U, depthMat, setU } from '../look.js';
import { Figure } from '../figure.js';
import { FX } from '../fx.js';
import { W, ZEITEN, Himmel, zeitSetzen, farbe } from './welt.js';
import { Post, LOOKS } from './post.js';
import { KULISSEN, baueKulisse } from './kulissen.js';
import { Wetter } from './wetter.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), leer = new THREE.Scene();

/** Ein Darsteller am Set: Figur, eigene Effekte, eigenes Licht */
export class Darsteller {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.f = new Figure(this.g, { uSM: W.uSM, uSMat: W.uSMat, uSOn: W.uSOn, uImS: W.uImS }); this.f.look = true; const v = setU(this.f.U); this.dm = depthMat(); setU(v); this.fx = new FX(this.g, this.f); this.sicht = false; this.key = ''; this.g.visible = false; this.farbe = V(1, 1, 1); this.licht = 1; }
  /** Aussehen uebernehmen (nur bei Aenderung) */
  async kleide(p) { const k = JSON.stringify(p); if (k === this.key) return false; const f = this.f; const lauf = (this.lauf = (this.lauf || 0) + 1); f.p = p; if (f.base !== p.base || !f.ready) await f.setBase(p.base); if (this.lauf !== lauf) return false; if (f.hairName !== p.hair) await f.setHair(p.hair); if (this.lauf !== lauf) return false; f.apply(p, true); this.key = k; this.sicht = true; this.rotB = f.m.face.uniforms.uBlush.value; this.rot = null; this.seg = null; this.fxq = null; return true; }
  zeig(v) { this.g.visible = v && this.sicht; }
  weg() { this.g.removeFromParent(); this.g.traverse((m) => { m.geometry?.dispose(); if (m.material) for (const q of [m.material].flat()) q.dispose(); }); this.f.skel?.dispose(); }
}

export class Buehne {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.himmel = new Himmel(r); this.scene.add(this.himmel.m); this.cam = new THREE.PerspectiveCamera(30, 16 / 9, .08, 400); this.post = new Post(r); this.sets = new Map(); this.t = 0; this.wetter = new Wetter(this.scene);
    this.sl = new THREE.OrthographicCamera(-16, 16, 16, -16, 1, 90); const z = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); z.compareFunction = THREE.LessEqualCompare; z.minFilter = z.magFilter = THREE.LinearFilter; this.srt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: z, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); W.uSM.value = z; this.sm = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide, colorWrite: false });
    this.fl = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, .1, 14); this.frt = new THREE.WebGLRenderTarget(1536, 1536, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); W.uFM.value = this.frt.texture; this.spc = new THREE.PerspectiveCamera(); this.linien = 1; this.stil = 0; this.neu = true; this.zeit = 'tag'; this.z = ZEITEN.tag; this.zk = ''; this.werte = {};
  }
  // ---------- Kulisse und Umgebung
  /** Kulisse holen (gebaut oder aus dem Vorrat) */
  kulisse(id) {
    if (!KULISSEN[id]) id = Object.keys(KULISSEN)[0]; if (this.id === id && this.set) return this.set; let s = this.sets.get(id); if (!s) { s = baueKulisse(id); s.id = id; this.scene.add(s.g); this.sets.set(id, s); if (this.sets.size > (this.vorrat || 6)) for (const [k, q] of this.sets) if (k !== id && k !== this.id) { this.wegSet(k, q); break; } } for (const q of this.sets.values()) q.g.visible = q === s; this.sets.delete(id); this.sets.set(id, s); this.set = s; this.id = id; this.neu = true; this.zk = ''; return s;
  }
  wegSet(k, s) { s.g.removeFromParent(); s.g.traverse((m) => { m.geometry?.dispose(); if (m.material) { m.material.dispose(); m.userData.tiefe?.dispose(); } }); s.tex?.dispose(); this.sets.delete(k); }
  /** Zeit, Wetter und Stimmung; u: { zeit, wetter, wind, saat, sonne } */
  umgebung(u) {
    const s = this.set, key = [s.id, u.zeit, u.wetter, u.saat, u.sonne].join(); W.uWind.value = (u.wind ?? 30) / 100; this.wetter.set(u.wetter || 'klar', s, u.wind ?? 30); if (key === this.zk) return; this.zk = key; const reg = u.wetter === 'regen' || u.wetter === 'gewitter', schn = u.wetter === 'schnee'; let z = ZEITEN[u.zeit] || ZEITEN.tag; if ((reg || schn) && z.nacht < .5) { const g = ZEITEN.grau, k = u.zeit === 'grau' ? 1 : .78, m = (a, b) => a.map((x, i) => mix(x, b[i], k)), h = (a, b) => { const p = farbe(a), q = farbe(b); return '#' + p.map((x, i) => Math.round(mix(x, q[i], k) * 255).toString(16).padStart(2, '0')).join(''); }; z = { ...z, label: z.label + u.wetter, L: m(z.L, g.L), S: m(z.S, g.S), B: m(z.B, g.B), sky: z.sky.map((x, i) => h(x, g.sky[i])), wl: z.wl.map((x, i) => h(x, g.wl[i])), fog: [h(z.fog[0], g.fog[0]), .026], nacht: Math.max(z.nacht, .22), fig: z.fig.map((x, i) => m(x, g.fig[i])), kern: 0, dicht: 1 }; } else if (reg || schn) z = { ...z, label: z.label + u.wetter, dicht: 1, fog: [z.fog[0], .024] };
    const az = (z.az + (s.norden || 0) + (u.sonne || 0)) % 360; this.z = z; this.az = az; zeitSetzen(z, az); this.himmel.set(z, (u.saat || 0) + (s.saat || 0), az, s.wolken ?? 1); W.uNass.value = reg ? 1 : s.nass || 0; W.uSchnee.value = schn ? 1 : 0; W.uFog.value = z.fog[1] * (s.dunst ?? 1); this.sonneDrin = !(s.innen && z.nacht > .5);
    const r = s.raum || [0, 0, 0, 0]; W.uRaum.value.set(...r); const L = s.lampen || []; W.uPL.value.forEach((v, i) => { const l = L[i]; if (l) { v.set(l.p[0], l.p[1], l.p[2], l.r); W.uPC.value[i].set(...farbe(l.c)).multiplyScalar(l.k ?? 1); } else v.set(0, 0, 0, 0); }); W.uFen.value.set(...(s.fen || [0, 0, 0, 0])); s.stimme?.(z, u); for (const o of s.schein || []) { const m = o.m.material.uniforms; m.uK.value = o.k * (o.nacht ? z.nacht : z.kern ? 1 - z.nacht : 0); o.m.visible = m.uK.value > .01; if (!o.nacht) m.uF.value.set(...z.L).multiplyScalar(.5); } for (const m of s.wasser || []) m.material.uniforms.uHor.value.set(...farbe(z.sky[2])).lerp(t1.set(...farbe(z.sky[1])), .35); this.neu = true;
  }
  /** Schatten der Kulisse: nur neu rechnen, wenn sich Sonne oder Kulisse geaendert haben */
  schattenSet() {
    if (!this.neu) return; this.neu = false; const { r } = this, s = this.set, R = s.schatten || 16, c = t1.set(...(s.mitte || [0, 1.5, -2])), l = this.sl; l.left = -R; l.right = R; l.top = R; l.bottom = -R; l.position.copy(c).addScaledVector(W.uSun.value, 45); l.up.set(0, 1, 0); l.lookAt(c); l.near = 1; l.far = 90; l.updateProjectionMatrix(); l.updateMatrixWorld(true); W.uSMat.value.multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse); const L = []; s.g.traverse((m) => { if (!m.isMesh) return; L.push([m, m.material, m.visible]); if (m.userData.keinSchatten) m.visible = false; else m.material = m.userData.tiefe || this.sm; }); const vis = s.g.visible; leer.add(s.g); s.g.visible = true; const on = W.uSOn.value; W.uSOn.value = 0; r.setRenderTarget(this.srt); r.setClearColor(0xffffff, 1); r.clear(); r.render(leer, l); r.setRenderTarget(null); this.scene.add(s.g); s.g.visible = vis; for (const [m, q, v] of L) { m.material = q; m.visible = v; } W.uSOn.value = 1; void on;
  }
  schattenFiguren(ziel, dist) {
    const { r } = this, A = this.da.filter((d) => d.g.visible), l = this.fl; if (!A.length) { W.uFOn.value = 0; return; } W.uFOn.value = 1; const lo = V(9e9, 9e9, 9e9), hi = V(-9e9, -9e9, -9e9); for (const d of A) { const p = d.f.root.position, h = d.f.height; lo.min(t1.set(p.x - .5, p.y, p.z - .5)); hi.max(t1.set(p.x + .5, p.y + h * 1.05, p.z + .5)); } const c = lo.clone().add(hi).multiplyScalar(.5), full = Math.min(4.2, lo.distanceTo(hi) * .5 + .1), rr = cl(dist * .62, .34, full), k = cl(rr / full); if (k < 1) { t2.copy(ziel).clamp(lo, hi); c.lerp(t2, 1 - k * k); }
    const L = this.lichtR || W.uSun.value; l.left = -rr; l.right = rr; l.top = rr; l.bottom = -rr; l.near = .1; l.far = 14; l.position.copy(c).addScaledVector(L, 7); l.up.set(0, 1, 0); l.lookAt(c); l.updateProjectionMatrix(); l.updateMatrixWorld(true); U.uShMat.value.multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse); W.uFMat.value.copy(U.uShMat.value); const keep = []; U.uShMap.value = null; W.uFM.value = null; r.setRenderTarget(this.frt); r.setClearColor(0xffffff, 1); r.clear(); for (const d of A) { const M = []; d.g.traverse((m) => { if (!m.isMesh) return; if (m.userData.noShadow || m.userData.line) { if (m.visible) { m.visible = false; keep.push(m); } } else { M.push([m, m.material]); m.material = d.dm; } }); r.render(d.g, l); for (const [m, q] of M) m.material = q; } r.setRenderTarget(null); for (const m of keep) m.visible = true; U.uShMap.value = this.frt.texture; W.uFM.value = this.frt.texture;
  }
  /** Licht je Darsteller: Sonne oder Mond, dazu die naechste Lampe; im Schatten der Kulisse kuehler */
  /** Fuehrungslicht fuers Gesicht: Beim Zeichnen steht ein Gesicht nie im Halblicht. Es ist klar beleuchtet mit Schatten auf der abgewandten Wange, oder es liegt ganz im Schatten */
  gesicht(d, dir, a) {
    const f = d.f, g = f.U.uGL.value, k = f.boneWorld('head', 0, 0, .2, t3).sub(f.boneWorld('head', 0, 0, 0, t4)), kl = Math.hypot(k.x, k.z), ll = Math.hypot(dir.x, dir.z); if (kl < 1e-4 || ll < 1e-4) { g.w = 0; return; }
    const w = Math.atan2(dir.x, dir.z) - Math.atan2(k.x, k.z), p = Math.atan2(Math.sin(w), Math.cos(w)), q = Math.abs(p) * 180 / Math.PI, z = q < 40 ? Math.max(16, q) : q < 104 ? 40 + (q - 40) * .1 : q < 122 ? 46.4 + (q - 104) / 18 * 92 : Math.max(138, q), n = Math.atan2(k.x, k.z) + (p < 0 ? -1 : 1) * z * Math.PI / 180, y = Math.max(.34, Math.min(.62, dir.y)), h = Math.sqrt(1 - y * y), x = Math.sin(n) * h, zz = Math.cos(n) * h;
    if (!g.w) a = 1; g.set(g.x + (x - g.x) * a, g.y + (y - g.y) * a, g.z + (zz - g.z) * a, 1);
  }
  licht(dt) {
    const z = this.z, s = this.set, sun = W.uSun.value, cam = this.cam.position; let fu = 0; const fw = W.uFuss.value; this.lichtR = null;
    for (const d of this.da) {
      if (!d.g.visible) continue; const u = d.f.U, p = d.f.root.position, h = d.f.height; let [ti, sh] = z.fig; const li = s.licht?.(z, p) || {}; const dir = t1.copy(sun); if (li.dir) dir.set(...li.dir).normalize(); if (dir.y < .28) dir.y = .28; dir.normalize(); let hellk = li.hell ?? 1; const T = ti.map((x) => x * hellk), S = sh.map((x) => x * hellk); let rim = li.rim ?? (z.kern ? 1.0 : .8);
      if (z.nacht > .2) for (const l of s.lampen || []) { const q = t2.set(...l.p).sub(t3.set(p.x, p.y + h * .75, p.z)), e = q.length(), a = Math.max(0, 1 - e / l.r); if (!a) continue; const f = farbe(l.c), k = a * a * z.nacht * (l.k ?? 1) * 1.25; for (let i = 0; i < 3; i++) { T[i] += f[i] * k * .62; S[i] += f[i] * k * .30; } dir.lerp(q.normalize(), Math.min(.85, k * 1.4)).normalize(); rim += k; }
      const m = Math.max(...T), mm = z.nacht > .5 ? 1.02 : 1.14; if (m > mm) for (let i = 0; i < 3; i++) T[i] *= mm / m; const a = d.neu ? 1 : 1 - Math.exp(-(dt || .04) * 7); d.neu = false; u.uTint.value.lerp(t2.set(...T), a); u.uShTint.value.lerp(t2.set(...S), a); if (dir.y < .2) { dir.y = .2; dir.normalize(); } u.uLight.value.lerp(dir, a).normalize(); this.lichtR ??= u.uLight.value; this.gesicht(d, dir, a); u.uRim.value = rim; u.uShOn.value = 1; const b = t2.copy(cam).sub(p).setY(0).normalize(); u.uHell.value = Math.max(0, Math.min(.85, .34 - .52 * (b.x * dir.x + b.z * dir.z))) * (1 - .4 * (z.nacht || 0)); const sd = Math.sign(b.x * dir.z - b.z * dir.x) || 1; u.uRimDir.value.set(-b.x * .8 - b.z * .75 * sd, .3, -b.z * .8 + b.x * .75 * sd).normalize();
      for (const f of ['leftFoot', 'rightFoot']) if (fu < 8) { d.f.boneWorld(f, 0, -.05, .05, t2); fw[fu++].set(t2.x, t2.y - .04 * d.f.scale, t2.z, .20 * d.f.scale); }
    }
    for (; fu < 8; fu++) fw[fu].w = 0;
  }
  // ---------- ein Bild
  /** da: Darsteller, k: { p, z, f, r } Kamera, dt Sekunden, o: Bildwerte */
  bild(da, k, dt, o = {}) {
    const { r, cam } = this; this.da = da; this.t += dt; W.uT.value = this.t; cam.fov = k.f; cam.position.copy(k.p); cam.up.set(0, 1, 0); cam.lookAt(k.z); if (k.r) cam.rotateZ(k.r); const [w, h] = [this.post.w, this.post.h]; cam.aspect = w / h; const dist = k.p.distanceTo(k.z); cam.near = o.nah ?? cl(dist * .06, .04, .3); cam.far = 420; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); W.uCam.value.copy(cam.position); W.uRes.value.set(w, h); W.uStil.value = 0; U.uCam.value.copy(cam.position); U.uRes.value.set(w, h); const px = h / 720; U.uPx.value = Math.max(.7, px * (o.strich ?? 1.0)); U.uTime.value += dt; U.uLineW.value = this.linien; U.uStyle.value = o.stil || 0; if (this.himmel) this.himmel.u.uDr.value = this.t * .0006 * (o.wolken ?? 1);
    this.schattenSet(); this.licht(dt); this.schattenFiguren(k.z, dist); this.wetter.step(dt, cam, this.z, o); this.set.lebt?.(this.t, dt, this.z, cam); for (const d of da) if (d.g.visible) { d.fx.set(d.fxp || d.f.p); d.fx.step(dt, cam, o.stil || 0, w / h); d.fx.fok.visible = false; } cam.layers.enable(1);
    if ((this.set.spiegel || W.uNass.value > .3) && !o.schnell) this.spiegeln(); else W.uSpOn.value = 0;
    r.setRenderTarget(this.post.haupt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, cam); this.behalte();
    const z = this.z; this.post.ende(cam, LOOKS[o.look] || LOOKS.klar, { bloom: z.bloom * (o.leuchten ?? 1) * (this.set.innen ? .72 : 1), schwelle: z.nacht > .5 ? .74 : this.set.innen ? .88 : .82, ...o, ...this.gegenlicht(o) }, this.t, o.ziel || null);
  }
  /** Steht die Sonne im Bild, blendet sie (Streulicht und Linsenflecken) */
  gegenlicht(o) { const z = this.z; if (!z.kern || this.set.innen === 2 || o.keinSchein) return {}; const v = t1.copy(this.himmel.u.uSo.value).multiplyScalar(200).add(this.cam.position).project(this.cam); if (v.z > 1) return {}; const x = v.x * .5 + .5, y = v.y * .5 + .5, k = cl(1.25 - Math.max(Math.abs(v.x), Math.abs(v.y)) * .8); return { schein: Math.max(o.schein || 0, k * (z.kern > 1.2 ? .80 : .42) * (this.set.innen ? .5 : 1)), scheinO: [x, y] }; }
  spiegeln() {
    const { r, cam, spc } = this, w = Math.round(this.post.w * .5), h = Math.round(this.post.h * .5); if (!this.sprt || this.sprt.width !== w || this.sprt.height !== h) { this.sprt?.dispose(); this.sprt = new THREE.WebGLRenderTarget(w, h, { stencilBuffer: true }); } spc.copy(cam); spc.layers.enable(1); const y0 = this.set.wasserY ?? 0; spc.position.set(cam.position.x, 2 * y0 - cam.position.y, cam.position.z); t1.set(0, 0, -1).transformDirection(cam.matrixWorld); t2.set(spc.position.x + t1.x, spc.position.y - t1.y, spc.position.z + t1.z); spc.up.set(0, 1, 0).applyQuaternion(cam.quaternion); spc.up.y *= -1; spc.lookAt(t2); spc.updateMatrixWorld(true); W.uSpMat.value.multiplyMatrices(spc.projectionMatrix, spc.matrixWorldInverse); const H = []; for (const m of [...(this.set.wasser || []), ...(this.set.nichtSpiegeln || [])]) if (m.visible) { m.visible = false; H.push(m); } W.uSpOn.value = 0; W.uSpM.value = null; const c0 = U.uCam.value.clone(); U.uCam.value.copy(spc.position); W.uCam.value.copy(spc.position); r.setRenderTarget(this.sprt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, spc); r.setRenderTarget(null); U.uCam.value.copy(c0); W.uCam.value.copy(c0); for (const m of H) m.visible = true; W.uSpM.value = this.sprt.texture; W.uSpOn.value = 1;
  }
  behalte() { const P = this.r.info.programs; if (P.length === this.nP) return; for (const q of P) if (!q.fest) { q.fest = 1; q.usedTimes++; } this.nP = P.length; }
  groesse(w, h) { this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.post.groesse(w, h); }
}
