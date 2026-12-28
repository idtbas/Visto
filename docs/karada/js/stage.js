// Buehne: Renderer, Kamera, Schatten, Sockel und das gezeichnete Modellblatt im Hintergrund.
import * as THREE from './three.module.min.js';
import { U, depthMat, toon, outline } from './look.js';
import { Figure } from './figure.js';
import { Petals } from './petals.js';
import { FX } from './fx.js';
/** Zeichenflaechen sofort freigeben: Safari raeumt sie sonst erst spaet weg und liefert ueber einer festen Gesamtmenge leere Bilder */
export const leer = (...l) => { for (const c of l) if (c) c.width = c.height = 0; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = (t) => t * t * (3 - 2 * t);

/** Lichtstimmungen. rim: Kantenlicht, shade: Schattentiefe (50 = wie gezeichnet), warm: -100 kuehl … 100 golden */
export const LICHTER = {
  klassisch: { label: 'Klassisch', light: -43, lightH: 62, rim: 50, shade: 50, warm: 0 }, weich: { label: 'Weich', light: -14, lightH: 58, rim: 25, shade: 12, warm: 12 }, gold: { label: 'Goldstunde', light: -64, lightH: 24, rim: 90, shade: 34, warm: 72 }, seite: { label: 'Seitenlicht', light: 88, lightH: 34, rim: 40, shade: 72, warm: 0 },
  gegen: { label: 'Gegenlicht', light: 158, lightH: 52, rim: 100, shade: 14, warm: 14 }, mond: { label: 'Mondlicht', light: 62, lightH: 84, rim: 82, shade: 74, warm: -82 }, drama: { label: 'Dramatisch', light: -84, lightH: 78, rim: 64, shade: 100, warm: -14 }, buehne: { label: 'Scheinwerfer', light: 0, lightH: 100, rim: 72, shade: 82, warm: 26 }
};
const hell = (m) => Math.max(0, 50 - m.shade) / 50 * .85, winkel = (l) => [l.light * Math.PI / 180, .12 + l.lightH / 100 * 1.1];
/** Farbe von Licht und Schatten einer Szene in einer Stimmung */
const tints = (sc, m) => { const w = Math.max(0, m.warm) / 100, k = Math.max(0, -m.warm) / 100, d = (m.shade - 50) / 50, q = d > 0 ? 1 - .40 * d : 1 - .05 * d; return [sc.tint.map((v, i) => v * (1 + [.07, -.02, -.24][i] * w + [-.20, -.07, .06][i] * k)), sc.sh.map((v, i) => v * q * (1 + [-.05, .015, -.05][i] * w + [-.14, -.05, .08][i] * k) * (d > 0 ? 1 + [-.04, -.03, .07][i] * d : 1))]; };
export const SCENES = {
  blatt: { label: 'Blaupause', sky: ['#5cc3e6', '#a9e2f2'], line: 'rgba(255,255,255,.78)', ink: '#ffffff', tint: [1, 1, 1], sh: [1, 1, 1], floor: '#8ad4ec', disc: '#ffffff', shc: [.16, .48, .66] },
  himmel: { label: 'Sommertag', sky: ['#1f7fe0', '#a8e1fb'], line: 'rgba(255,255,255,.7)', ink: '#ffffff', tint: [1.0, .995, .98], sh: [.93, .97, 1.06], floor: '#bfe9f7', disc: '#f4fbff', shc: [.20, .45, .72], clouds: ['#ffffff', '#d7ecfb'] },
  abend: { label: 'Abendrot', sky: ['#5b3a8e', '#ff9a62'], line: 'rgba(255,236,214,.6)', ink: '#fff1dc', tint: [1.04, .93, .85], sh: [.86, .74, .92], floor: '#d9705f', disc: '#ffd9b8', shc: [.40, .16, .40], clouds: ['#ffc48f', '#e0708a'], sun: '#ffe9b0' },
  nacht: { label: 'Nacht', sky: ['#0d1238', '#31408f'], line: 'rgba(170,196,255,.5)', ink: '#dfe7ff', tint: [.84, .90, 1.06], sh: [.60, .66, .98], floor: '#232d6b', disc: '#8794dc', shc: [.05, .06, .22], stars: 1 },
  papier: { label: 'Papier', sky: ['#ffffff', '#f1f2f0'], line: 'rgba(38,120,200,.42)', ink: '#2678c8', tint: [1, 1, 1], sh: [1, 1, 1], floor: '#ffffff', disc: '#e9edf0', shc: [.62, .70, .80] },
  dojo: { label: 'Kampfrot', sky: ['#e8351f', '#ff7a3d'], line: 'rgba(255,240,220,.6)', ink: '#fff4e4', tint: [1.03, .97, .93], sh: [.92, .80, .86], floor: '#c9281a', disc: '#ffe6cf', shc: [.45, .06, .08], rays: 1 },
};
const TALL = { hase: .17, katze: .05, fuchs: .07, teufel: .10, oni: .05, heilig: .07, krone: .05 }; // Platz fuer Kopfschmuck
export const CAMS = { full: [0, .50, 1.13, .0], torso: [.60, .715, .60, .25], arms: [.55, .66, .72, .30], legs: [.50, .30, .66, .35], face: ['head', .075, .30, .32], eyes: ['head', .070, .20, .18], head: ['head', .07, .46, .45], hat: ['head', .13, .60, .45], feet: [0, .075, .24, .35] };

export class Stage {
  V3 = THREE.Vector3;
  constructor(canvas, sheet) {
    this.canvas = canvas; this.sheet = sheet; this.sx = sheet.getContext('2d');
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); r.autoClear = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(20, 1, .1, 60); this.fig = new Figure(this.scene); this.petals = new Petals(this.scene); this.fx = new FX(this.scene, this.fig); this.pt = 0;
    this.lcam = new THREE.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, .1, 8); this.rt = new THREE.WebGLRenderTarget(1536, 1536, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.dm = depthMat(); U.uShMap.value = this.rt.texture;
    this.th = .32; this.ph = .06; this.dist = 1.13; this.ty = .5; this.tx = 0; this.vth = 0; this.zoom = 1; this.light = -.75; this.lightH = .62; this.mood = LICHTER.klassisch; this.inset = { top: 0, bottom: 0 }; this.off = 0; this.offG = 0; this.style = 0; this.lines = 1; this.ruler = true; this.idle = true; this.dpr = 0;
    // Sockel mit echtem Schattenwurf
    const g = new THREE.CircleGeometry(1, 96); g.rotateX(-Math.PI / 2);
    this.discMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uC: { value: V(1, 1, 1) }, uS: { value: V(0, 0, 0) }, uR: { value: .5 } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `#include <common>
#include <packing>
varying vec3 vW;uniform vec3 uC,uS;uniform float uR,uStyle;uniform sampler2D uShMap;uniform mat4 uShMat;
float dp(vec2 p){return unpackRGBAToDepth(texture2D(uShMap,p));}
void main(){float r=length(vW.xz);vec4 s=uShMat*vec4(vW,1.);vec3 p=s.xyz*.5+.5;float o=0.;const float t=1./1536.;for(int i=0;i<4;i++){vec2 k=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*t*1.1;vec2 q=(p.xy+k)/t-.5,f=fract(q),g=(floor(q)+.5)*t;vec4 d=vec4(dp(g),dp(g+vec2(t,0.)),dp(g+vec2(0.,t)),dp(g+t));d=step(vec4(p.z-.002),d);o+=mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}
float sh=1.-smoothstep(.2,.8,o*.25);float e=fwidth(r)+.0008;float in_=smoothstep(uR+e,uR-e,r);float ring=smoothstep(e,-e,abs(r-uR*.93)-.0016)*.35;
vec3 c=mix(uC,uS,ring);float a=in_*.42+ring*.5;c=mix(c,uS,sh*.9);a=mix(a,mix(.0,.62,smoothstep(1.,.75,r)),sh);if(uStyle>1.5)c=mix(vec3(.12),vec3(1.),1.-sh);if(a<.004)discard;gl_FragColor=vec4(c*a,a);}` });
    this.discMat.blending = THREE.CustomBlending; this.discMat.blendSrc = THREE.OneFactor; this.discMat.blendDst = THREE.OneMinusSrcAlphaFactor; const disc = new THREE.Mesh(g, this.discMat); disc.renderOrder = -1; disc.userData.noShadow = 1; this.disc = disc; this.scene.add(disc);
    this.focus('full', true); this.setScene('blatt');
  }
  setScene(k) { this.sc = SCENES[k] || SCENES.blatt; this.scName = k; const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); this.discMat.uniforms.uC.value.set(...n(this.sc.disc)); this.discMat.uniforms.uS.value.set(...this.sc.shc); this.farbe(); this.sheetKey = ''; if (this.bg) this.bg.k = 0; }
  farbe() { const [a, b] = tints(this.sc, this.mood); U.uTint.value.set(...a); U.uShTint.value.set(...b); U.uRim.value = this.mood.rim / 50; U.uHell.value = hell(this.mood); }
  /** Licht setzen; sanft: es wandert in einer halben Sekunde hinueber */
  licht(l, sanft) { const a = this.jetzt || { ...l }, z = { light: l.light, lightH: l.lightH, rim: l.rim, shade: l.shade, warm: l.warm }; cancelAnimationFrame(this.lr); const setze = (q) => { this.jetzt = q; this.mood = q; [this.light, this.lightH] = winkel(q); this.farbe(); }; if (!sanft) return setze(z); const t0 = performance.now(), dl = ((z.light - a.light + 540) % 360) - 180, go = () => { const u = Math.min(1, (performance.now() - t0) / 560), e = u * u * (3 - 2 * u), q = {}; for (const k in z) q[k] = k === 'light' ? a.light + dl * e : a[k] + (z[k] - a[k]) * e; setze(u < 1 ? q : z); if (u < 1) this.lr = requestAnimationFrame(go); }; go(); }
  setStyle(i) { this.style = i; U.uStyle.value = i; this.sheetKey = ''; }
  resize(w, h, dpr) { if (w === this.w && h === this.h && dpr === this.dpr) return; this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.sheet.width = Math.round(w * dpr); this.sheet.height = Math.round(h * dpr); U.uPx.value = dpr; U.uRes.value.set(w * dpr, h * dpr); this.sheetKey = ''; if (this.bg) this.bg.k = 0; }
  /** Kamera weich zu einem Bereich fahren */
  focus(k, now) { this.camName = k; const c = CAMS[k] || CAMS.full; this.to = { k, c }; this.from = { dist: this.dist, ty: this.ty, th: this.th, ph: this.ph, tx: this.tx, tz: this.tz || 0 }; this.ft = now ? 1 : 0; this.zoom = 1; this.px = 0; this.py = 0; if (now) this.solve(1); }
  /** Verwandlung: ein Bereich (Anteil der Koerperhoehe) leuchtet auf und wird von unten nach oben freigegeben; k: 0 alles, 1 nur Kleidung, 2 nur Haare */
  change(a, b, k = 1) { this.wv = { a, b, k, t: 0, T: .30 + .42 * (b - a) }; }
  waveStep(dt) {
    const w = this.wv, u = U.uWave.value; if (!w) { u.y = 0; return; } w.t += dt; const H = this.fig.height, k = w.t / w.T, q = Math.max(0, k - .16) / .84; if (k >= 1.35) { this.wv = null; u.y = 0; return; } const y = H * (w.a - .04 + (w.b - w.a + .08) * q); u.set(y, k > 1 ? 1 - (k - 1) / .35 : 1, H * w.a, H * w.b); U.uWaveK.value = w.k; if (k < 1 && k > .1) this.fx.glint(y, dt * (w.b - w.a > .6 ? 110 : 70));
  }
  turnTo(th) { let d = ((th - this.th + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; this.turn = { a: this.th, b: this.th + d, t: 0 }; this.vth = 0; }
  /** offene Drehung sofort beenden, damit eine Aufnahme nicht mittendrin einfriert */
  halt() { if (this.turn) this.th = this.turn.b; this.turn = null; this.vth = 0; }
  target() { const f = this.fig, H = f.height, c = this.to.c; if (c[0] === 'head' && f.ready) { const p = f.boneWorld('head', 0, c[1], .02), s = f.scale * f.sc[f.pre.B.head * 3]; return { dist: c[2] * s, ty: p.y, tx: p.x, tz: p.z }; } if (c[0] === 'head') return { dist: c[2], ty: 1.5, tx: 0, tz: 0 }; if (this.to.k === 'full') return this.frameFull(H); return { dist: c[2] * H, ty: H * c[1], tx: 0, tz: 0 }; }
  /** ganze Figur im Bild: folgt Spruengen, Sitz- und Streckposen */
  frameFull(H) {
    const f = this.fig; if (!f.ready || !f.rig.base) return { dist: 1.06 * H, ty: H * .5, tx: 0, tz: 0 }; const e = f.rig.extent(), b = (this.box ??= { y0: 0, y1: H, x: .3 }), mv = !!f.mv; // Huellkurve: sofort aufmachen, langsam zugehen
    const go = (k, v, open) => { b[k] += (v - b[k]) * (open ? .22 : mv ? .006 : .10); }; const y0 = e.y0 > .25 * H ? e.y0 : 0, kopf = this.mehr ? f.boneWorld('head', 0, 0, 0).y + this.mehr.y : 0, y1 = Math.max(e.y1, .55 * H, kopf) + (this.mehr ? .01 * H : (TALL[f.p.gh] || 0) * f.sc[f.pre.B.head * 3 + 1] * f.scale), ex = f.p.gb && f.p.gb !== 'ohne' ? Math.max(e.x, this.mehr?.x || .36 * H) : f.grip ? Math.max(e.x, .38 * H) : e.x; go('y0', y0, y0 < b.y0); go('y1', y1, y1 > b.y1); go('x', ex, ex > b.x);
    const h = b.y1 - b.y0, w = b.x * 2 * (this.h - this.inset.top - this.inset.bottom) / this.w * .94; return { dist: Math.max(h * 1.06 + .03, .66 * H, w, .9), ty: Math.max(b.y0 + h * .5 - (h < H * .85 ? .035 : 0), .27 * H), tx: 0, tz: 0 };
  }
  /** Bildausschnitt sofort fertig einstellen */
  settleBox() { if (this.to.k === 'full' && !this.fig.mv) { this.box = null; for (let i = 0; i < 40; i++) this.frameFull(this.fig.height); } for (let i = 0; i < 4; i++) this.solve(1); }
  spinStep(dt) {
    if (this.turn) { this.turn.t = Math.min(1, this.turn.t + dt / .6); this.th = this.turn.a + (this.turn.b - this.turn.a) * ease(this.turn.t); if (this.turn.t >= 1) this.turn = null; } this.th += this.vth * dt; this.vth *= Math.exp(-dt * 3.2); if (this.spin) this.th += dt * .5;
  }
  solve(dt) { // dist = sichtbare Hoehe in Metern
    const t = this.target(); if (this.ft < 1) { this.ft = Math.min(1, this.ft + dt / .7); const e = ease(this.ft), f = this.from; for (const k of ['dist', 'ty', 'tx', 'tz']) this[k] = f[k] + (t[k] - f[k]) * e; } else { const s = 1 - Math.exp(-dt * 9); for (const k of ['dist', 'ty', 'tx', 'tz']) this[k] = (this[k] ?? t[k]) + (t[k] - (this[k] ?? t[k])) * s; }
    const { cam, w, h, inset } = this, vis = Math.max(80, h - inset.top - inset.bottom); const fov = (this.fov || 20) * Math.PI / 180; const span = (this.dist / this.zoom) * (h / vis), asp = w / h, need = span, D = need / 2 / Math.tan(fov / 2); cam.fov = this.fov || 20;
    const cy = this.ty + (this.py || 0), x = this.tx + (this.px || 0), z = this.tz; cam.position.set(x, cy + Math.sin(this.ph) * D, z + Math.cos(this.ph) * D); cam.lookAt(x, cy, z); cam.aspect = asp; cam.near = Math.max(.05, D - 2.4); cam.far = D + 4; cam.setViewOffset(w, h, 0, Math.round((inset.bottom - inset.top) / 2), w, h); cam.updateMatrixWorld(true); this.span = need;
  }
  lights() { const a = this.light, y = this.lightH; U.uLight.value.set(Math.sin(a), y, Math.cos(a)).normalize(); const b = Math.PI * .80 * (this.light < 0 ? 1 : -1); U.uRimDir.value.set(Math.sin(b), .25, Math.cos(b)).normalize(); U.uCam.value.copy(this.cam.position);
    const H = this.fig.height, l = this.lcam, near = this.dist / this.zoom, full = Math.max(.72 * H, .8), r = Math.min(full, Math.max(.20, near * .95)), k = Math.min(1, r / full), c = V(this.tx * (1 - k), H * .5 * k + (this.ty + (this.py || 0)) * (1 - k), (this.tz || 0) * (1 - k)); l.left = -r; l.right = r; l.top = r; l.bottom = -r; l.position.copy(c).addScaledVector(U.uLight.value, 3); l.lookAt(c); l.updateProjectionMatrix(); l.updateMatrixWorld(true); U.uShMat.value.multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse); this.disc.scale.setScalar(H * .60); this.discMat.uniforms.uR.value = Math.min(.46, .19 * H + .10); }
  shadows() {
    const { r, scene } = this;
    const hid = []; scene.traverse((o) => { if (o.isMesh && (o.userData.noShadow || o.userData.line) && o.visible) { o.visible = false; hid.push(o); } }); scene.overrideMaterial = this.dm; U.uShMap.value = null; r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(scene, this.lcam); r.setRenderTarget(null); r.setClearColor(0, 0); scene.overrideMaterial = null; U.uShMap.value = this.rt.texture; for (const o of hid) o.visible = true;
  }
  /** Einmal uebersetzte Grafikprogramme behalten: sonst stockt das Bild bei jedem erneuten Anziehen */
  behalte() { const P = this.r.info.programs; if (P.length === this.nP) return; for (const q of P) if (!q.fest) { q.fest = 1; q.usedTimes++; } this.nP = P.length; }
  /** Was spaeter gebraucht wird (Umhang, Rock, Zubehoer, Effekte), schon in ruhigen Momenten uebersetzen: eins nach dem anderen */
  async vorrat(melde, luft = 90) {
    const g = new THREE.BufferGeometry(), L = [], c = toon('CLOTH', {}, { defines: { SHEET: 1 } }), h = toon('CLOTH', {}, { defines: { SHEET: 1, HIP: 'smoothstep(.0,.30,uv.y)' } }), z = toon('GEAR', {}, { side: THREE.DoubleSide }); for (const m of [c, h, outline('CLOTH', c, 1, { SHEET: 1 }), z, outline('GEAR', z, 1)]) L.push(new THREE.Mesh(g, m)); L.push(...this.fx.g.children);
    let i = 0; for (const m of L) { await new Promise((w) => setTimeout(w, luft)); melde?.(++i / L.length); this.r.compile(m, this.cam, this.scene); this.behalte(); }
  }
  render(dt) {
    if (!this.w || !this.fig.ready) return; this.spinStep(dt); this.fig.th = this.th; this.fig.update(dt, this.cam.position, this.idle); if (dt) this.eiche(dt); this.pt += dt; this.petals.step(dt, this.pt, this.fig.phys.windV, this.fig.phys.capW, this.fig.height, this.fig.p.grav / 100); this.solve(dt); if (dt) this.waveStep(dt); this.fx.set(this.fig.p); this.fx.step(dt, this.cam, this.style, this.w / this.h); const hr = this.fig.rig.r?.hit, hp = this.fig.rig.play?.t; if (hr && hp >= hr && this.hp < hr) { this.fx.hit(1); this.thud = 1; } this.hp = hp ?? 9; this.lights(); const { r, scene, cam } = this; U.uTime.value += dt; U.uLineW.value = this.style === 1 ? 0 : this.lines;
    if (!this.skip || (this.fr = (this.fr || 0) + 1) % 2 === 0 || dt === 0) this.shadows(); U.uShMap.value = this.rt.texture;
    cam.layers.enable(0); if (this.style === 1) cam.layers.disable(1); else cam.layers.enable(1); for (const m of this.fig.meshes) if (m.userData.ghost) m.visible = this.style !== 1; r.clear(); r.render(scene, cam); this.behalte(); this.drawSheet();
  }
  project(v) { const p = v.clone().project(this.cam); return { x: (p.x * .5 + .5) * this.w, y: (-p.y * .5 + .5) * this.h, z: p.z }; }

  // ---------- Hintergrund
  paint(g, w, h) {
    const s = this.sc, G = g.createLinearGradient(0, 0, 0, h * .72); G.addColorStop(0, s.sky[0]); G.addColorStop(1, s.sky[1]); g.fillStyle = G; g.fillRect(0, 0, w, h); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    if (s.rays) { g.save(); g.translate(w * .5, h * .34); g.fillStyle = 'rgba(255,214,150,.20)'; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * h, Math.sin(a) * h); g.lineTo(Math.cos(a + .175) * h, Math.sin(a + .175) * h); g.fill(); } g.restore(); }
    if (s.stars) for (let i = 0; i < 130; i++) { const x = rnd() * w, y = rnd() * h * .62, r = rnd() ** 3 * w * .0042 + w * .0011; g.globalAlpha = .35 + rnd() * .6; g.fillStyle = rnd() > .8 ? '#ffe9c4' : '#ffffff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (s.sun) { const x = w * .74, y = h * .40; const q = g.createRadialGradient(x, y, 0, x, y, w * .7); q.addColorStop(0, s.sun); q.addColorStop(.16, s.sun + 'cc'); q.addColorStop(1, s.sun + '00'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    if (s.clouds) { // gemalte Quellwolken: erst Schatten, dann Licht
      const cloud = (cx, cy, r, n) => { const ps = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1; ps.push([cx + t * r * 1.5 + (rnd() - .5) * r * .2, cy - (1 - t * t) * r * (.55 + rnd() * .35), r * (.30 + (1 - Math.abs(t)) * .32 * (.7 + rnd() * .5))]); } const L = document.createElement('canvas'), W = Math.ceil(r * 4.4), H = Math.ceil(r * 2.6), q = L.getContext('2d'); L.width = W; L.height = H; q.translate(W / 2 - cx, H * .82 - cy);
        for (const [c, dx, dy, k] of [[s.clouds[1], 0, 0, 1], [s.clouds[0], -.10, -.16, .86]]) { q.fillStyle = c; for (const [x, y, z] of ps) { q.beginPath(); q.arc(x + z * dx, y + z * dy, z * k, 0, 7); q.fill(); } } q.setTransform(1, 0, 0, 1, 0, 0); const f = q.createLinearGradient(0, H * .62, 0, H * .92); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); q.globalCompositeOperation = 'destination-out'; q.fillStyle = f; q.fillRect(0, 0, W, H); g.drawImage(L, cx - W / 2, cy - H * .82); };
      cloud(w * .16, h * .30, w * .24, 9); cloud(w * .93, h * .42, w * .30, 10); cloud(w * .52, h * .12, w * .12, 7); cloud(w * .10, h * .56, w * .20, 8); }
    if (this.scName === 'papier' || this.style > 1.5) { g.strokeStyle = 'rgba(38,120,200,.10)'; g.lineWidth = Math.max(1, w / 420); for (let x = 0; x < w; x += w / 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += w / 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  }
  /** Koepfe-Linien und Zentimeter, passend zur Kamera */
  drawSheet(force) {
    const f = this.fig, W = this.sheet.width, H = this.sheet.height, m = f.measure, key = [this.th.toFixed(3), this.ph.toFixed(3), this.span.toFixed(3), this.ty.toFixed(3), this.tx.toFixed(3), this.py, this.px, f.height, m.heads?.toFixed(2), this.ruler, this.scName, this.style, W, H, this.inset.bottom, this.style].join(); if (key === this.sheetKey && !force) return; this.sheetKey = key; const g = this.sx;
    if (!this.bg || this.bg.width !== W || this.bg.height !== H || this.bg.k !== this.scName + this.style) { this.bg ??= document.createElement('canvas'); this.bg.width = W; this.bg.height = H; this.bg.k = this.scName + this.style; const b = this.bg.getContext('2d'); if (this.style > 1.5) { const sv = this.sc; this.sc = SCENES.papier; this.paint(b, W, H); this.sc = sv; } else this.paint(b, W, H); }
    g.drawImage(this.bg, 0, 0); const s = this.style > 1.5 ? SCENES.papier : this.sc, d = this.dpr; const y0 = this.project(V(0, 0, 0)).y; if (this.style <= 1.5) { g.fillStyle = s.floor; g.globalAlpha = .55; const hy = this.project(V(0, 0, -2.2)).y * d; const fg = g.createLinearGradient(0, hy, 0, Math.min(H, hy + H * .25)); fg.addColorStop(0, s.floor + '00'); fg.addColorStop(.10, s.floor); fg.addColorStop(1, s.floor); g.fillStyle = fg; g.fillRect(0, hy, W, H - hy); g.globalAlpha = 1; }
    if (!this.ruler || !m.heads) return; const cos = Math.cos(this.ph); g.strokeStyle = s.line; g.fillStyle = s.ink; g.lineWidth = 1.1 * d; g.textBaseline = 'bottom'; const Hh = f.height, hh = Hh / m.heads, px = (y) => this.project(V(this.tx, y, this.tz || 0)).y * d; const small = this.span < .62;
    g.font = `500 ${11.5 * d}px "Zen Kaku Gothic New",sans-serif`; let last = 1e9; for (let i = 0; i <= Math.ceil(m.heads - .02); i++) { const y = Math.max(0, Hh - i * hh), Y = px(y); if (Y < -20 || Y > H) { if (y <= 0) break; continue; } g.globalAlpha = i === 0 || y <= 0 ? 1 : .8; g.beginPath(); g.setLineDash(i === 0 || y <= 0 ? [] : [5 * d, 5 * d]); g.moveTo(0, Y); g.lineTo(W, Y); g.stroke(); if (!small && Math.abs(Y - last) > 15 * d) { g.textAlign = 'left'; g.fillText(i === 0 ? '' : y <= 0 ? '' : String(i), 12 * d, Y - 3 * d); last = Y; } if (y <= 0) break; }
    g.setLineDash([]); g.globalAlpha = 1; if (!small) { g.textAlign = 'right'; const X = W - 12 * d; for (let c = 10; c < Hh * 100; c += 10) { const Y = px(c / 100), big = c % 50 === 0; g.globalAlpha = big ? .95 : .55; g.beginPath(); g.moveTo(W, Y); g.lineTo(W - (big ? 11 : 6) * d, Y); g.stroke(); if (big) g.fillText(String(c), X - 4 * d, Y + 6 * d); } g.globalAlpha = 1; }
  }
  /** Bilderfolge in fester Groesse: { c, grab(dt), end() } */
  take(w, h, o = {}) {
    this.wv = null; U.uWave.value.y = 0; this.fx.dull();
    const keep = [this.w, this.h, this.dpr, { ...this.inset }, this.ruler], c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; this.inset = { top: 0, bottom: 0 }; this.ruler = !!o.lines; const k = Math.max(1, Math.min(2, w / 300)); this.resize(w / k, h / k, k); this.settleBox();
    return { c, grab: (dt) => { this.render(dt); g.drawImage(this.sheet, 0, 0, w, h); g.drawImage(this.canvas, 0, 0, w, h); return c; }, end: () => { this.inset = keep[3]; this.ruler = keep[4]; this.resize(keep[0], keep[1], keep[2]); this.render(0); leer(c); } };
  }
  /** Kopfbild der Figur in einen kleinen Canvas zeichnen, ohne das Hauptbild anzufassen. o: { style, scene, span, turn } */
  portrait(cv, o = {}) {
    const f = this.fig, { r, scene } = this, w = cv.width, h = cv.height, B = f.bones[f.pre.B.head], q = B.getWorldQuaternion(new THREE.Quaternion()), hh = f.height / (f.measure.heads || 7), c = B.getWorldPosition(V()).add(V(0, hh * (o.up ?? .40), .02).applyQuaternion(q)), a = o.turn ?? .38, D = hh * (o.span || 1.42) / 2 / Math.tan(10 * Math.PI / 180), dir = V(Math.sin(a), .03, Math.cos(a)).applyQuaternion(q);
    const cam = (this.pcam ??= new THREE.PerspectiveCamera(20, 1, .1, 30)), st = o.style ?? this.style, sc = o.scene ? SCENES[o.scene] : this.sc; cam.aspect = w / h; cam.up.set(0, 1, 0).applyQuaternion(q); cam.position.copy(c).addScaledVector(dir, D); cam.near = Math.max(.05, D - 1.2); cam.far = D + 2; cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); cam.layers.enable(0); if (st === 1) cam.layers.disable(1); else cam.layers.enable(1);
    const keep = [U.uLight.value.clone(), U.uRimDir.value.clone(), U.uCam.value.clone(), U.uShOn.value, U.uLineW.value, U.uStyle.value, U.uTint.value.clone(), U.uShTint.value.clone(), U.uRes.value.clone(), U.uPx.value, U.uRim.value, U.uHell.value], hid = [this.disc, this.petals.m, this.fx.g].map((m) => [m, m.visible]), ghosts = f.meshes.filter((m) => m.userData.ghost).map((m) => [m, m.visible]);
    U.uLight.value.set(-.55, .62, .75).normalize().applyQuaternion(q); U.uRimDir.value.set(.8, .25, -.6).normalize().applyQuaternion(q); U.uCam.value.copy(cam.position); U.uShOn.value = 0; U.uLineW.value = st === 1 ? 0 : this.lines; U.uStyle.value = st; { const m = o.licht || LICHTER.klassisch, [ti, sh] = tints(sc, m); U.uTint.value.set(...ti); U.uShTint.value.set(...sh); U.uRim.value = m.rim / 50; U.uHell.value = hell(m); if (o.licht) { const [la, lh] = winkel(m), rb = Math.PI * .8 * (la < 0 ? 1 : -1); U.uLight.value.set(Math.sin(la), lh, Math.cos(la)).normalize().applyQuaternion(q); U.uRimDir.value.set(Math.sin(rb), .25, Math.cos(rb)).normalize().applyQuaternion(q); } } U.uRes.value.set(w, h); U.uPx.value = 2; for (const [m] of hid) m.visible = false; for (const [m] of ghosts) m.visible = st !== 1;
    const wy = U.uWave.value.y; U.uWave.value.y = 0;
    const k = w + 'x' + h, rt = ((this.prt ??= {})[k] ??= new THREE.WebGLRenderTarget(w, h, { samples: 4, stencilBuffer: true })), px = new Uint8Array(w * h * 4); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null);
    U.uWave.value.y = wy; U.uLight.value.copy(keep[0]); U.uRimDir.value.copy(keep[1]); U.uCam.value.copy(keep[2]); [U.uShOn.value, U.uLineW.value, U.uStyle.value] = keep.slice(3, 6); U.uTint.value.copy(keep[6]); U.uShTint.value.copy(keep[7]); U.uRes.value.copy(keep[8]); U.uPx.value = keep[9]; U.uRim.value = keep[10]; U.uHell.value = keep[11]; for (const [m, v] of [...hid, ...ghosts]) m.visible = v;
    const t = document.createElement('canvas'); t.width = w; t.height = h; const im = new ImageData(w, h), d = im.data; for (let y = 0; y < h; y++) { const s = (h - 1 - y) * w * 4, e = y * w * 4; for (let x = 0; x < w * 4; x += 4) { const A = px[s + x + 3]; if (!A) continue; const m = 255 / A; d[e + x] = px[s + x] * m; d[e + x + 1] = px[s + x + 1] * m; d[e + x + 2] = px[s + x + 2] * m; d[e + x + 3] = A; } } t.getContext('2d').putImageData(im, 0, 0);
    const g = cv.getContext('2d'), s0 = this.sc, n0 = this.scName, y0 = this.style; if (o.scene || st > 1) { this.sc = st > 1 ? SCENES.papier : sc; this.scName = st > 1 ? 'papier' : o.scene; this.style = st; this.paint(g, w, h); this.sc = s0; this.scName = n0; this.style = y0; } else { g.fillStyle = '#bfe6f3'; g.fillRect(0, 0, w, h); } g.drawImage(t, 0, 0); leer(t); return cv;
  }
  /** Wirklicher Umriss der Figur in Metern (links, rechts, unten, oben): kleines Probebild, gelesen Pixel fuer Pixel. Knochen kennen weder Haarspitzen noch Fluegel */
  umriss(dist = this.dist) { // aus derselben Entfernung wie das spaetere Bild, nur weitwinkliger: was zur Kamera zeigt, wirkt groesser
    const N = 224, H = this.fig.height, R = Math.max(1.35 * H, 1.3), D = Math.max(1.2, dist / 2 / Math.tan(Math.PI / 18)), f = Math.atan(R / D) * 360 / Math.PI, { r } = this, cy = H * .55, cam = (this.ucam ??= new THREE.PerspectiveCamera(f, 1, 1, 100)), rt = (this.urt ??= new THREE.WebGLRenderTarget(N, N, { stencilBuffer: true })), px = new Uint8Array(N * N * 4), hid = [this.disc, this.petals.m, this.fx.g].map((m) => [m, m.visible]);
    cam.position.set(0, cy + Math.sin(this.ph) * D, Math.cos(this.ph) * D); cam.fov = f; cam.near = Math.max(.05, D - 2.4); cam.far = D + 4; cam.lookAt(0, cy, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); for (const [m] of hid) m.visible = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(null); for (const [m, v] of hid) m.visible = v;
    let x0 = N, x1 = -1, y0 = N, y1 = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null; const m = (v) => (v / N * 2 - 1) * R; return { x0: m(x0), x1: m(x1 + 1), y0: cy + m(y0), y1: cy + m(y1 + 1) };
  }
  /** Wie weit ragt die Figur wirklich ueber den Kopfknochen und zur Seite? Einmal messen, sobald Frisur, Kopfschmuck oder Kopfgroesse ein Weilchen stehen */
  eiche(dt) {
    const f = this.fig, p = f.p, k = [p.gh, p.gb, p.hair, p.chibi, p.head, p.base, p.height, p.hairV].join(); if (k !== this.ek || f.hair !== this.eh) { this.ek = k; this.eh = f.hair; this.et = .3; this.mehr = null; return; } if (!(this.et > 0) || (this.et -= dt) > 0) return;
    const hd = f.boneWorld('head', 0, 0, 0), y = hd.y, hands = Math.max(f.boneWorld('leftHand', 0, 0, 0).y, f.boneWorld('rightHand', 0, 0, 0).y); if (hands > y - .12 * f.height || f.grip && p.gw !== 'ohne' || f.mv && !dt) { this.et = .5; return; } // Haende oder Waffe ueber dem Kopf: spaeter noch einmal
    const u = this.umriss(); if (u) this.mehr = { y: Math.min(.5 * f.height, Math.max(0, u.y1 - y)), x: Math.min(.8 * f.height, Math.max(-u.x0, u.x1) * 1.04) };
  }
  /** Hat jemand selbst gezoomt oder verschoben, bleibt sein Ausschnitt */
  get frei() { return Math.abs(this.zoom - 1) > .02 || !!this.px || !!this.py; }
  /** Ausschnitt so legen, dass die ganze Figur mit etwas Luft im Bild ist */
  passend(asp, u) {
    if (this.to.k !== 'full' || this.frei || Object.hasOwn(this, 'target')) return; if (!u) { for (let i = 0; i < 2; i++) { const m = this.umriss(); if (m) this.passend(asp, m); } return; } const H = this.fig.height, y0 = u.y0 > .25 * H ? u.y0 : Math.min(0, u.y0), h = u.y1 - y0; this.ft = 1; const quer = (u.x1 - u.x0) / asp / .92, weit = h / .90 * 1.52; this.dist = Math.max(h / .90, Math.min(quer, weit), .66 * H, .9); const half = this.dist * asp * .46; this.tx = quer > weit ? Math.min(half * .4, Math.max(-half * .4, (u.x0 + u.x1) / 2)) : Math.min(Math.max(0, u.x1 - half), u.x0 + half); /* weit ausholende Klingen duerfen eher aus dem Bild, als dass die Figur klein wird */ this.ty = Math.max(y0 + h / 2, .27 * H); this.solve(0);
  }
  /** Foto: Hintergrund + Figur in einem Bild */
  photo(w = 1080, h = 1440, o = {}) {
    this.wv = null; U.uWave.value.y = 0; this.fx.dull();
    const keep = [this.w, this.h, this.dpr, { ...this.inset }, this.ruler]; this.inset = { top: 0, bottom: 0 }; if (o.lines !== undefined) this.ruler = o.lines; this.resize(w / 2, h / 2, 2); const K = [this.dist, this.ty, this.tx, this.tz, this.ft, this.box]; this.settleBox(); this.render(0); this.passend(w / h); this.render(0); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (!o.clear) { this.drawSheet(true); g.drawImage(this.sheet, 0, 0); } if (o.clear) this.disc.visible = false; this.r.clear(); this.r.render(this.scene, this.cam); g.drawImage(this.canvas, 0, 0); this.disc.visible = true; this.inset = keep[3]; this.ruler = keep[4]; this.resize(keep[0], keep[1], keep[2]); [this.dist, this.ty, this.tx, this.tz, this.ft, this.box] = K; this.render(0); return c;
  }
}
