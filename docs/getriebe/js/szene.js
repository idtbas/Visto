// 3D-Schnittmodell. Jede Welle dreht mit ihrem Winkel aus der Simulation, Kolben und Lamellen folgen dem Öl.
import * as THREE from '../vendor/three.module.min.js';
import { K, SATZ, WELLEN } from './daten.js';
import { zahnrad, drehkoerper, schnitt, verbinde } from './zahnrad.js';
import { TEILE, GEHAEUSE, FESTTEILE, GLOCKE, TURBINE, LEITRAD, PAKETE, SAETZE, TORUS, FEST, MOTF, TURF, LEITF, OEL } from './bauteile.js';
import { RADIEN } from './wandler.js';
import { WANDLER } from './daten.js';

const GR = Math.PI/180, X0 = 268, KN = Object.fromEntries(WELLEN.map(w => [w.id, w.k]));
export const FARBEN = { hell:['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647'], dunkel:['#338ced','#e76624','#00a888','#d28e05','#e24d8b','#0aac23','#9887ef','#eb6263'] };
const lin = h => new THREE.Color(h);

export class Szene {
  constructor(canvas) {
    this.c = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 40, 6000);
    this.m = new THREE.Group(); this.m.position.x = -X0; this.s.add(this.m);
    this.u = { uW:{ value:new THREE.Vector2(-.2, 1.9) }, uAO:{ value:1 }, uF:{ value:Array.from({ length:25 }, () => new THREE.Color('#888')) } };
    this.wink = new Float64Array(15); this.modus = 'material'; this.oeffnung = 118; this.mitte = 48; this.wZiel = 118; this.gehaeuse = true;
    this.wellen = {}; this.pak = {}; this.kappen = []; this.teileMat = [];
    this.umgebung(); this.licht(); this.baue(); this.boden(); this.steuer();
    this.ziel = null; this.blick = { th:.36, ph:1.13, d:1290, x:6, y:-20, z:0 }; this.setzeKamera();
  }

  // ---------- Licht und Umgebung ----------
  umgebung() {
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1), add = (c, i, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(i), side:THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m); };
    add('#b9b8b4', .95, 0, 0, 0, 40, 24, 40);                                       // Raum
    add('#6a6966', .8, 0, -11, 0, 38, .5, 38);                                        // dunkler Boden für Kontrast im Stahl
    add('#ffffff', 9, -3, 11.4, 3, 17, .3, 6); add('#ffffff', 6, 0, 11.4, -9, 24, .3, 4); // Lichtwannen oben
    add('#ffffff', 5.5, -19, 3, 6, .3, 11, 7); add('#fff4e6', 4.5, 19, 4, 4, .3, 9, 9);
    add('#e9f1ff', 3, 3, 5, 19, 14, 5, .3); add('#111111', 1, -9, 2, 19, 3, 20, .3); add('#111111', 1, 13, 2, 19, 3, 20, .3); add('#111111', 1, 0, 2, -19, 9, 20, .3);
    const p = new THREE.PMREMGenerator(this.r); this.env = p.fromScene(s, .025).texture; this.s.environment = this.env; this.s.environmentIntensity = .92; p.dispose();
  }
  licht() {
    const l = this.sonne = new THREE.DirectionalLight('#fff6ea', 2.5); l.position.set(-260, 620, 560); l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -420; c.right = 420; c.top = 330; c.bottom = -330; c.near = 100; c.far = 1700; l.shadow.bias = -.0006; l.shadow.normalBias = .9; l.shadow.radius = 7;
    this.s.add(l, l.target);
  }
  boden() {
    const g = new THREE.CircleGeometry(2600, 64); g.rotateX(-Math.PI/2);
    this.bod = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity:.26 })); this.bod.position.y = -262; this.bod.receiveShadow = true; this.s.add(this.bod);
  }

  // ---------- Werkstoffe ----------
  // art: 'dreh' (geschnitten, Bohrungen), 'zahn' (ganz oder geschnitten), 'voll'
  stoff(o) {
    const { schn = false, zahn = false, belag = false, dreh = false, ...p } = o;
    const m = new THREE.MeshStandardMaterial({ metalness:1, roughness:.34, ...p }), u = this.u, eig = { uG:{ value:0 }, uGl:{ value:new THREE.Color(0) } };
    m.userData.eig = eig; m.userData.grund = m.color.clone(); m.userData.rau = m.roughness; m.userData.met = m.metalness;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, eig);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vWelt; varying vec3 vLok; ${dreh ? 'attribute vec3 loch; varying vec3 vLoch;' : ''} ${zahn ? 'attribute float tief; varying float vTief;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        vLok = position; vec4 wq = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix*wq;
        #endif
        vWelt = (modelMatrix*wq).xyz; ${dreh ? 'vLoch = loch;' : ''} ${zahn ? 'vTief = tief;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec2 uW; uniform float uAO; uniform float uG; uniform vec3 uGl; varying vec3 vWelt; varying vec3 vLok; ${dreh ? 'varying vec3 vLoch;' : ''} ${zahn ? 'varying float vTief;' : ''}
        float hh(float n){ return fract(sin(n*127.1)*43758.5453); }
        float rillen(float x){ float i = floor(x), f = fract(x); return mix(hh(i), hh(i+1.), f*f*(3.-2.*f)); }`)
        .replace('#include <clipping_planes_fragment>', `
        ${schn ? 'float wf = atan(vWelt.z, vWelt.y); if (wf > uW.x && wf < uW.y) discard;' : ''}
        ${dreh ? `float n0 = abs(vLoch.x); if (vLoch.z > 0.) { float rl = length(vLok.yz), aw = atan(vLok.z, vLok.y)/6.2831853*n0; vec2 dl = vec2((fract(aw) - .5)*6.2831853/n0*rl, (vLoch.x > 0. ? vLok.x : rl) - vLoch.y); if (length(dl) < vLoch.z) discard; }` : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float rl2 = length(vLok.yz); ${dreh ? 'float ril = rillen(vLok.x*5.) * .6 + rillen(rl2*6.) * .4; roughnessFactor = clamp(roughnessFactor*(.78 + .5*ril), .05, 1.);' : ''}
        ${belag ? `float ab = atan(vLok.z, vLok.y)/6.2831853; float nut = smoothstep(.0,.06,abs(fract(ab*28.)-.5)-.03); float korn = hh(floor(ab*900.)+floor(rl2*3.)*57.); diffuseColor.rgb *= mix(.35, .86 + .28*korn, nut);` : ''}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float rw = length(vWelt.yz), wm = .5*(uW.x + uW.y); vec2 dw = vec2(cos(wm), sin(wm)); float s1 = dot(vWelt.yz, dw)/118.;
        vec3 nw = inverseTransformDirection(normal, viewMatrix);
        float innen = 1. - smoothstep(117., 125., rw); innen *= step(vWelt.x, 250.);
        float ao = mix(.42, 1., smoothstep(-.75, .55, s1))*mix(.66, 1., .5 + .5*dot(nw.yz, dw));
        ao = mix(1., ao, innen*uAO); ${zahn ? 'ao *= mix(vTief, 1., .25);' : ''}
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; ${zahn ? 'reflectedLight.directSpecular *= vTief; reflectedLight.directDiffuse *= vTief;' : ''}`)
        .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, uGl, uG);
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => [schn, zahn, belag, dreh].join();
    if (schn || dreh) m.side = THREE.DoubleSide;
    return m;
  }
  tiefe(schn) { // Schattenwurf berücksichtigt den Schnitt
    if (!schn) return undefined; if (this._tief) return this._tief;
    const m = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, side:THREE.DoubleSide }), u = this.u;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix*wq;
        #endif
        vWelt = (modelMatrix*wq).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uW; varying vec3 vWelt;').replace('#include <clipping_planes_fragment>', 'float wf = atan(vWelt.z, vWelt.y); if (wf > uW.x && wf < uW.y) discard;'); };
    return this._tief = m;
  }
  netz(g, m, o = {}) { const n = new THREE.Mesh(g, m); n.castShadow = o.wirft !== false; n.receiveShadow = true; const d = this.tiefe(o.schn); if (d) n.customDepthMaterial = d; n.frustumCulled = false; (o.zu || this.m).add(n); return n; }

  marke(liste, teil) { for (const o of liste) o.userData.teil = teil; return liste; }
  // Welches Bauteil liegt unter dem Finger? Weggeschnittenes zählt nicht.
  treffer(px, py) {
    const R = this._r ||= new THREE.Raycaster(), c = this.c; R.setFromCamera(new THREE.Vector2(px/c.clientWidth*2 - 1, 1 - py/c.clientHeight*2), this.cam); const w = this.u.uW.value;
    this.m.traverse(o => { if (o.isInstancedMesh) { o.boundingSphere = null; } });
    for (const h of R.intersectObject(this.m, true)) { const o = h.object; if (!o.isMesh || !o.visible) continue; if (o.material !== this.schnittMat && o.customDepthMaterial) { const a = Math.atan2(h.point.z, h.point.y); if (a > w.x && a < w.y) continue; } for (let q = o; q; q = q.parent) if (q.userData.teil) return q.userData.teil; return null; }
    return null;
  }
  gewaehlteStoffe() { const t = this.auswahl; if (!t) return []; if (t.art === 'welle') return this.wellen[t.id].mats; if (t.art === 'glied') return this.pak[t.n].mats; if (t.art === 'satz') { const q = this.saetze[t.i]; return [q.pl.material, q.bo.material, ...q.eig]; } if (t.art === 'gehaeuse') return [this.guss]; if (t.art === 'daempfer') return [this.feder.material]; if (t.art === 'park') return [this.klinke.material]; return []; }

  // ---------- Aufbau ----------
  baue() {
    const lagen = this.lagen = [new THREE.Group(), new THREE.Group()]; this.m.add(...lagen);
    this.schnittMat = new THREE.MeshStandardMaterial({ roughness:.7, metalness:0, side:THREE.DoubleSide, envMapIntensity:.62 });
    const u = this.u; this.schnittMat.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float farbe; varying vec3 vF; uniform vec3 uF[25];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = uF[int(farbe + .5)];');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <color_fragment>', 'diffuseColor.rgb = vF;'); };
    this.linMat = new THREE.LineBasicMaterial({ color:'#15161a', transparent:true, opacity:.55 });
    const kappe = (teile, f, ziel = lagen) => { const g = schnitt(teile, f), kn = []; for (const t of teile) t.p.forEach((a, i) => { const b = t.p[(i+1) % t.p.length]; kn.push(a[0], a[1], 0, b[0], b[1], 0); });
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(kn, 3));
      return ziel.map(z => { const n = new THREE.Mesh(g, this.schnittMat); n.receiveShadow = true; n.frustumCulled = false; const l = new THREE.LineSegments(lg, this.linMat); l.frustumCulled = false; const gr = new THREE.Group(); gr.add(n, l); z.add(gr); return gr; }); };
    this.kappe = kappe;

    // Wellen: alle Teile einer Welle in einem Netz
    for (const [id, o] of Object.entries(TEILE)) {
      const mat = this.stoff({ schn:true, dreh:true, color:id === 'c1r4' || id === 'c3' ? '#b9b6ac' : '#b4b7bb', roughness:id === 'an' || id === 'ab' ? .26 : .36 });
      const gr = new THREE.Group(); this.m.add(gr); gr.userData.teil = { art:'welle', id }; this.netz(drehkoerper(o.t), mat, { schn:true, zu:gr }); this.marke(kappe(o.t, o.f), gr.userData.teil); this.wellen[id] = { gr, mats:[mat], f:o.f };
    }
    const dreh = (id, teile, f, mat) => { const gr = new THREE.Group(); this.m.add(gr); gr.userData.teil = { art:'welle', id }; this.netz(drehkoerper(teile), mat, { schn:true, zu:gr }); this.marke(kappe(teile, f), gr.userData.teil); this.wellen[id] = { gr, mats:[mat], f }; };
    dreh('mot', GLOCKE, MOTF, this.stoff({ schn:true, dreh:true, color:'#8f959c', roughness:.42 }));
    dreh('tur', TURBINE, TURF, this.stoff({ schn:true, dreh:true, color:'#c0a878', roughness:.38 }));
    dreh('leit', LEITRAD, LEITF, this.stoff({ schn:true, dreh:true, color:'#c9ccd0', roughness:.5 }));

    // Gehäuse und feste Teile
    this.guss = this.stoff({ schn:true, dreh:true, color:'#a9acad', roughness:.62, metalness:.85 }); this.guss.bumpMap = this.gussBild(); this.guss.bumpScale = .55;
    this.geh = new THREE.Group(); this.geh.userData.teil = { art:'gehaeuse' }; this.m.add(this.geh); this.netz(drehkoerper(GEHAEUSE, 200), this.guss, { schn:true, zu:this.geh });
    this.gehK = kappe(GEHAEUSE, FEST); this.marke(this.gehK, { art:'gehaeuse' });
    const fest = this.stoff({ schn:true, dreh:true, color:'#9fa3a6', roughness:.5, metalness:.9 }); this.marke([this.netz(drehkoerper(FESTTEILE), fest, { schn:true }), ...kappe(FESTTEILE, FEST)], { art:'pumpe' });
    this.rippen();

    // Radsätze
    this.saetze = SAETZE.map((g, i) => {
      const s = SATZ[i], mm = s.m*1e3, be = 21*GR*(i % 2 ? -1 : 1), rs = s.S*mm/2, rp = s.P*mm/2, rr = s.R*mm/2, a = s.a*1e3;
      const bS = be, bP = -be, tS = Math.tan(bS);
      const mS = this.stoff({ zahn:true, color:'#c3c5c8', roughness:.22 }), mP = this.stoff({ zahn:true, color:'#cfd1d3', roughness:.2 }), mR = this.stoff({ zahn:true, schn:true, color:'#b7babd', roughness:.28 });
      const so = this.netz(zahnrad({ z:s.S, m:mm, b:g.b, beta:bS, bohr:g.bohrS }), mS, { zu:this.wellen[g.ks].gr }); so.position.x = g.x;
      const ho = this.netz(zahnrad({ z:s.R, m:mm, b:g.b+.5, beta:bP, innen:true, bohr:g.ra }), mR, { schn:true, zu:this.wellen[g.kr].gr }); ho.position.x = g.x;
      const hk = kappe([{ p:[[g.x-g.b/2-.25, rr+.1],[g.x+g.b/2+.25, rr+.1],[g.x+g.b/2+.25, g.ra],[g.x-g.b/2-.25, g.ra]] }], this.wellen[g.kr].f);
      this.marke([so, ho, ...hk], { art:'satz', i });
      this.wellen[g.ks].mats.push(mS); this.wellen[g.kr].mats.push(mR); this.wellen[g.kc].mats.push(mP);
      const pl = new THREE.InstancedMesh(zahnrad({ z:s.P, m:mm, b:g.b, beta:bP, bohr:7.2 }), mP, s.N); pl.castShadow = pl.receiveShadow = true; pl.frustumCulled = false; this.m.add(pl);
      const bg = new THREE.CylinderGeometry(6.6, 6.6, g.b+13, 24); bg.rotateZ(Math.PI/2); const bm = this.stoff({ color:'#8d9196', roughness:.24 }), bo = new THREE.InstancedMesh(bg, bm, s.N); bo.castShadow = true; bo.frustumCulled = false; this.m.add(bo); this.wellen[g.kc].mats.push(bm); this.marke([pl, bo], { art:'satz', i });
      // Phasenlage des Hohlrads: Zahn trifft Lücke am ersten Planeten (alle Winkel null)
      const tp = Math.PI - (.5 - 0)*2*Math.PI/s.P, bPh = (0 - tp)*s.P/(2*Math.PI); ho.rotation.x = -((bPh - .5)*2*Math.PI/s.R);
      return { pl, bo, eig:[mS, mR], a, x:g.x, s, ks:KN[g.ks], kc:KN[g.kc], kr:KN[g.kr], Q:new THREE.Matrix4(), rs, rp, rr };
    });

    this.pakete(); this.wandler(); this.kleinteile();
  }

  gussBild() { // feine Gussoberfläche
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); let z = 7; const rnd = () => (z = (z*16807) % 2147483647)/2147483647;
    const g = new Float32Array(n*n); for (let i = 0; i < n*n; i++) g[i] = rnd(); for (let p = 0; p < 2; p++) { const h = g.slice(); for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s += h[((y+a+n)%n)*n + (q+b+n)%n]; g[y*n+q] = s/9; } }
    for (let i = 0; i < n*n; i++) { const v = 128 + (g[i] - .5)*620; d.data.set([v, v, v, 255], i*4); } x.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 1.6); return t;
  }
  rippen() { // Längsrippen, Flansche und Schrauben am Gehäuse
    const G = this.geh, M = new THREE.Matrix4(), n = 18, m = this.stoff({ schn:true, color:'#94979a', roughness:.8, metalness:.8 });
    const kontur = [[14,176],[98,157],[136,130],[150,123.5],[402,123.5],[442,118]], hoch = [6,6,5,5,5,2], sp = new THREE.Shape([...kontur, ...kontur.map((q, i) => [q[0]+(i<3?2:0), q[1]+hoch[i]]).reverse()].map(q => new THREE.Vector2(...q)));
    const g = new THREE.ExtrudeGeometry(sp, { depth:3, bevelEnabled:true, bevelSize:.7, bevelThickness:.9, bevelSegments:2 }); g.translate(0, 0, -1.5);
    const i1 = new THREE.InstancedMesh(g, m, n); for (let i = 0; i < n; i++) { M.makeRotationX((i + .5)/n*2*Math.PI); i1.setMatrixAt(i, M); }
    i1.castShadow = i1.receiveShadow = true; i1.customDepthMaterial = this.tiefe(true); i1.frustumCulled = false; G.add(i1);
    // Ringrippen
    this.netz(drehkoerper([188, 262, 336].map(x => ({ p:[[x-2.2,123],[x+2.2,123],[x+1.6,128.5],[x-1.6,128.5]] })), 160), this.guss, { schn:true, zu:G });
    const sg = new THREE.CylinderGeometry(7, 7, 7, 6); sg.rotateZ(Math.PI/2); const sm = this.stoff({ schn:true, color:'#55585c', roughness:.4 }), i2 = new THREE.InstancedMesh(sg, sm, 14); for (let i = 0; i < 14; i++) { const a = (i + .5)/14*2*Math.PI; M.makeTranslation(13, 176*Math.cos(a), 176*Math.sin(a)); i2.setMatrixAt(i, M); } i2.castShadow = true; i2.frustumCulled = false; G.add(i2);
  }

  pakete() {
    for (const [n, p] of Object.entries(PAKETE)) {
      const dS = p.dst*.84, dR = p.dre*.84, frei = p.x1 - p.x0 - p.n*(dS + dR), Rk = (d, r) => [{ p:[[0,r[0]],[d,r[0]],[d,r[1]],[0,r[1]]], seg:96 }];
      const mS = this.stoff({ schn:true, dreh:true, color:'#aeb1b5', roughness:.3 }), mR = this.stoff({ schn:true, dreh:true, belag:true, color:'#7a4e2a', roughness:.92, metalness:0 }), mK = this.stoff({ schn:true, dreh:true, color:'#c4c0b2', roughness:.4 });
      const mk = (g, m, k) => { const i = new THREE.InstancedMesh(g, m, k); i.castShadow = i.receiveShadow = true; i.customDepthMaterial = this.tiefe(true); i.frustumCulled = false; this.m.add(i); return i; };
      const st = mk(drehkoerper(Rk(dS, p.st)), mS, p.n), re = mk(drehkoerper(Rk(dR, p.re)), mR, p.n);
      const kap = (d, r, f) => this.lagen.map(z => { const i = new THREE.InstancedMesh(schnitt(Rk(d, r), f), this.schnittMat, p.n); i.frustumCulled = false; z.add(i); return i; });
      const nr = 13 + Object.keys(PAKETE).indexOf(n), kS = kap(dS, p.st, nr*2 - 13), kR = kap(dR, p.re, nr*2 - 12);
      const ko = [{ p:[[p.kolben[0],p.kolben[2]],[p.kolben[1],p.kolben[2]],[p.kolben[1],p.kolben[3]],[p.kolben[0],p.kolben[3]]] }], kg = new THREE.Group(); this.m.add(kg); this.netz(drehkoerper(ko, 96), mK, { schn:true, zu:kg });
      const kk = this.kappe(ko, p.dir > 0 && p.stK === -1 ? FEST : p.stF);
      // Druckraum: Öl hinter dem Kolben, wächst mit dem Kolbenweg
      const om = new THREE.MeshStandardMaterial({ color:'#a3131d', roughness:.18, metalness:0, side:THREE.DoubleSide, emissive:'#c01020', emissiveIntensity:0 }), og = new THREE.PlaneGeometry(1, p.raum[3] - p.raum[2]); og.translate(.5*p.dir, (p.raum[2] + p.raum[3])/2, 0);
      const oe = this.lagen.map(z => { const q = new THREE.Mesh(og, om); q.position.set(p.dir > 0 ? p.raum[0] : p.raum[1], 0, .15); q.frustumCulled = false; z.add(q); const q2 = new THREE.Mesh(og, om); q2.position.set(q.position.x, 0, -.15); z.add(q2); return [q, q2]; }).flat();
      this.marke([st, re, ...kS, ...kR, kg, ...kk, ...oe], { art:'glied', n });
      this.pak[n] = { p, dS, dR, frei, st, re, kS, kR, kg, kk, om, oe, mats:[mS, mR, mK], kS0:p.stK === -1 ? -1 : KN[p.stK] ?? K.MOT, kR0:KN[p.reK] ?? K.TUR };
    }
  }

  wandler() {
    const t = TORUS, P = (th, s) => [t.x + (t.ix + (t.ax - t.ix)*s)*Math.cos(th), t.r + (t.ir + (t.ar - t.ir)*s)*Math.sin(th)];
    // Schaufelfläche aus Ein- und Austrittswinkel; Drehsinn wie im Strömungsmodell
    const schaufel = (t0, t1, a0, a1, n = 14, q = 4) => { const pos = [], idx = []; let ph = 0, lp = P(t0, .5);
      for (let i = 0; i <= n; i++) { const u = i/n, th = t0 + (t1 - t0)*u, m = P(th, .5), ds = Math.hypot(m[0]-lp[0], m[1]-lp[1]); lp = m; const al = (a0 + (a1 - a0)*u)*GR; ph += Math.tan(al)*ds/m[1];
        for (let j = 0; j <= q; j++) { const [x, r] = P(th, j/q*.97 + .015); pos.push(x, r*Math.cos(ph), r*Math.sin(ph)); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) { const a = i*(q+1)+j; idx.push(a, a+1, a+q+1, a+1, a+q+2, a+q+1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const kranz = (g, n, m, zu) => { const i = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(); for (let k = 0; k < n; k++) { M.makeRotationX(k/n*2*Math.PI); i.setMatrixAt(k, M); } i.castShadow = i.receiveShadow = true; i.customDepthMaterial = this.tiefe(true); i.frustumCulled = false; zu.add(i); };
    const bl = (c, r) => { const m = this.stoff({ schn:true, color:c, roughness:r }); m.side = THREE.DoubleSide; return m; }, W = WANDLER;
    const mp = bl('#9aa0a7', .36), mt = bl('#c8ae7c', .34), ml = bl('#d3d6da', .42);
    kranz(schaufel(-62*GR, 86*GR, W.ap1, W.ap), 31, mp, this.wellen.mot.gr); kranz(schaufel(94*GR, 242*GR, W.at1, W.at), 29, mt, this.wellen.tur.gr); kranz(schaufel(249*GR, 291*GR, -W.at, W.as, 8), 17, ml, this.wellen.leit.gr);
    this.wellen.mot.mats.push(mp); this.wellen.tur.mats.push(mt); this.wellen.leit.mats.push(ml);
    // Kernring
    const ring = (a, b) => { const p = []; for (let i = 0; i <= 14; i++) { const w = (a + (b-a)*i/14)*GR; p.push([t.x + t.ix*Math.cos(w), t.r + t.ir*Math.sin(w)]); } for (let i = 14; i >= 0; i--) { const w = (a + (b-a)*i/14)*GR; p.push([t.x + (t.ix-1.6)*Math.cos(w), t.r + (t.ir-1.6)*Math.sin(w)]); } return [{ p, glatt:true }]; };
    this.netz(drehkoerper(ring(-62, 86)), this.wellen.mot.mats[0], { schn:true, zu:this.wellen.mot.gr }); this.kappe(ring(-62, 86), MOTF);
    this.netz(drehkoerper(ring(94, 242)), this.wellen.tur.mats[0], { schn:true, zu:this.wellen.tur.gr }); this.kappe(ring(94, 242), TURF);
    // Ölstrom: Teilchen folgen Meridiangeschwindigkeit und Drall des Strömungsmodells
    const n = this.nOel = 640; this.oel = Array.from({ length:n }, (_, i) => ({ th:(i*137.508 % 360)*GR, s:.12 + .76*((i*.618034) % 1), ph:((i*97.3) % 360)*GR }));
    const og = new THREE.BufferGeometry(); this.oPos = new Float32Array(n*6); og.setAttribute('position', new THREE.BufferAttribute(this.oPos, 3)); this.oFar = new Float32Array(n*8); og.setAttribute('color', new THREE.BufferAttribute(this.oFar, 4));
    this.oelNetz = new THREE.LineSegments(og, new THREE.LineBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false })); this.oelNetz.frustumCulled = false; this.m.add(this.oelNetz); this.torusP = P;
    // Freilaufrollen
    const rg = new THREE.CylinderGeometry(4.3, 4.3, 11, 18); rg.rotateZ(Math.PI/2); const ri = this.rollen = new THREE.InstancedMesh(rg, this.stoff({ color:'#d5d7da', roughness:.15 }), 12); ri.frustumCulled = false; this.m.add(ri); this.marke([ri], { art:'welle', id:'leit' });
    // Torsionsdämpfer: vier Bogenfedern, werden mit dem echten Verdrehwinkel zusammengedrückt
    this.fN = [11*14, 7]; const [fa, fb] = this.fN, fi = []; for (let i = 0; i < fa; i++) for (let j = 0; j < fb; j++) { const a = i*(fb+1)+j; fi.push(a, a+fb+1, a+1, a+1, a+fb+1, a+fb+2); }
    const fg = this.fGeo = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((fa+1)*(fb+1)*3), 3)); fg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((fa+1)*(fb+1)*3), 3)); fg.setIndex(fi);
    const fm = this.stoff({ schn:true, color:'#c9ccd1', roughness:.24 }); this.feder = new THREE.InstancedMesh(fg, fm, 4); this.feder.customDepthMaterial = this.tiefe(true); this.feder.frustumCulled = false; this.feder.castShadow = true; const M = new THREE.Matrix4(); for (let i = 0; i < 4; i++) { M.makeRotationX(i*Math.PI/2); this.feder.setMatrixAt(i, M); } const fgr = this.fGr = new THREE.Group(); fgr.add(this.feder); this.m.add(fgr); this.marke([fgr], { art:'daempfer' }); this.federn(0);
  }
  federn(x) {
    const [fa, fb] = this.fN, p = this.fGeo.attributes.position.array, q = this.fGeo.attributes.normal.array, R = 72, r = 5.2, d = 1.25, sp = 74*GR - Math.min(.42, Math.abs(x)*1.6); let k = 0;
    for (let i = 0; i <= fa; i++) { const u = i/fa, a = u*sp, w = u*11*2*Math.PI, cx = 24 + r*Math.cos(w), cr = R + r*Math.sin(w);
      for (let j = 0; j <= fb; j++) { const v = j/fb*2*Math.PI, nx = Math.cos(w)*Math.cos(v), nr = Math.sin(w)*Math.cos(v), nt = Math.sin(v), rr = cr + d*nr, aa = a + d*nt/R; p[k] = cx + d*nx; p[k+1] = rr*Math.cos(aa); p[k+2] = rr*Math.sin(aa); q[k] = nx; q[k+1] = nr*Math.cos(aa) - nt*Math.sin(aa); q[k+2] = nr*Math.sin(aa) + nt*Math.cos(aa); k += 3; } }
    this.fGeo.attributes.position.needsUpdate = this.fGeo.attributes.normal.needsUpdate = true;
  }

  kleinteile() {
    // Kugellager am Abtrieb
    const kg = new THREE.SphereGeometry(6, 20, 14), km = this.stoff({ color:'#e2e4e6', roughness:.08 }), k = this.kugeln = new THREE.InstancedMesh(kg, km, 11); k.frustumCulled = false; k.castShadow = true; this.m.add(k); this.marke([k], { art:'welle', id:'ab' });
    // Parksperrenrad mit Klinke
    const sh = new THREE.Shape(), z = 14; for (let i = 0; i < z; i++) { const a = i/z*2*Math.PI, d = 2*Math.PI/z, pt = (r, w) => [r*Math.cos(a + w*d), r*Math.sin(a + w*d)]; const f = i ? 'lineTo' : 'moveTo'; sh[f](...pt(41, 0)); sh.lineTo(...pt(41, .42)); sh.lineTo(...pt(51, .52)); sh.lineTo(...pt(51, .9)); } sh.closePath(); const ho = new THREE.Path(); ho.absarc(0, 0, 21, 0, 2*Math.PI, true); sh.holes.push(ho);
    const pg = new THREE.ExtrudeGeometry(sh, { depth:13, bevelEnabled:true, bevelSize:.6, bevelThickness:.6, bevelSegments:1, curveSegments:24 }); pg.rotateY(Math.PI/2); const pm = this.stoff({ color:'#9da1a6', roughness:.34 }); const pr = this.netz(pg, pm, { zu:this.wellen.ab.gr }); pr.position.x = 479; this.wellen.ab.mats.push(pm);
    const lg = new THREE.ExtrudeGeometry(new THREE.Shape([[-5.4,0],[5.4,0],[8,10],[28,12],[36,16],[34,25],[24,24],[-8,20]].map(q => new THREE.Vector2(...q))), { depth:11, bevelEnabled:true, bevelSize:.8, bevelThickness:.8, bevelSegments:2 }); lg.rotateY(Math.PI/2);
    this.klG = new THREE.Group(); this.marke([this.klG], { art:'park' }); this.m.add(this.klG); this.klinke = this.netz(lg, this.stoff({ color:'#c7562f', roughness:.45, metalness:.35 }), { zu:this.klG }); this.klinke.position.set(480, 0, 0);
    // Schrauben am Abtriebsflansch
    const sg = new THREE.CylinderGeometry(4.5, 4.5, 6, 6); sg.rotateZ(Math.PI/2); const sf = new THREE.InstancedMesh(sg, this.stoff({ color:'#4a4d51', roughness:.35 }), 6), M = new THREE.Matrix4(); for (let i = 0; i < 6; i++) { const a = i/6*2*Math.PI; M.makeTranslation(559, 44*Math.cos(a), 44*Math.sin(a)); sf.setMatrixAt(i, M); } this.wellen.ab.gr.add(sf);
    this.wanne();
  }

  wanne() { // Ölwanne mit Mechatronik, vorn aufgeschnitten
    const G = this.wan = new THREE.Group(); this.marke([G], { art:'steuer' }); this.m.add(G); const al = this.stoff({ color:'#a4a7a8', roughness:.55, metalness:.85 }), ds = this.stoff({ color:'#2c2e31', roughness:.55, metalness:.25 }), bx = (x, y, z, a, b, c, m) => { const n = this.netz(new THREE.BoxGeometry(a, b, c), m, { zu:G }); n.position.set(x, y, z); return n; };
    const rot = new THREE.MeshStandardMaterial({ roughness:.62, metalness:0 }); this.wMat = rot;
    bx(290, -124, 0, 262, 9, 196, al);                                           // Flansch
    bx(290, -207, -4, 250, 5, 178, ds); bx(290, -168, -92, 250, 80, 5, ds); bx(166, -168, -4, 5, 80, 178, ds); bx(414, -168, -4, 5, 80, 178, ds);
    for (const [x, y, a, b] of [[290,-207,250,5],[166,-168,5,80],[414,-168,5,80]]) bx(x, y, 86, a, b, 2, rot);
    // Ventilkörper und sechs Magnetventile (A–E, Wandlerkupplung)
    bx(290, -141, -6, 218, 22, 150, al); const pl = this.stoff({ color:'#c7c9ca', roughness:.35 }); bx(290, -153.5, -6, 212, 2.4, 146, pl);
    this.ventile = 'ABCDE'.split('').concat('WK').map((n, i) => { const x = 202 + i*35, vg = new THREE.Group(); vg.position.set(x, -141, 70); G.add(vg);
      const sp = this.netz(new THREE.CylinderGeometry(11.5, 11.5, 22, 32).rotateX(Math.PI/2), this.stoff({ color:'#26282b', roughness:.5, metalness:.2 }), { zu:vg }); sp.position.z = 15; const rg = this.netz(new THREE.CylinderGeometry(12.2, 12.2, 3, 32).rotateX(Math.PI/2), this.stoff({ color:'#c9ccd0', roughness:.25 }), { zu:vg }); rg.position.z = 5;
      const am = new THREE.MeshStandardMaterial({ color:'#7d1a20', roughness:.3, emissive:'#ff2a3c', emissiveIntensity:0 }), an = this.netz(new THREE.CylinderGeometry(6, 6, 6, 24).rotateX(Math.PI/2), am, { zu:vg }); an.position.z = 27; return { n, an, am }; });
    // Ölspiegel
    const om = this.oelMat = new THREE.MeshPhysicalMaterial({ color:'#8e0f18', roughness:.06, metalness:0, transparent:true, opacity:.82, clearcoat:1 }); const o = this.oelsp = new THREE.Mesh(new THREE.BoxGeometry(243, 30, 174), om); o.position.set(290, -189, -4); G.add(o);
    const fl = this.netz(new THREE.BoxGeometry(90, 14, 70), ds, { zu:G }); fl.position.set(340, -192, -20);
    // Füße
    const f = this.stoff({ color:'#2b2d30', roughness:.5, metalness:.4 }); for (const x of [60, 498]) { bx(x, x < 100 ? -218 : -166, 0, 14, x < 100 ? 86 : 190, 70, f); bx(x, -258, 0, 90, 8, 190, f); }
  }

  // ---------- Farben je Darstellung ----------
  thema(dunkel) {
    this.dunkel = dunkel; this.pal = FARBEN[dunkel ? 'dunkel' : 'hell']; const bg = dunkel ? '#1b1c1f' : '#eceded';
    this.s.background = new THREE.Color(bg); this.s.fog = null; this.s.environmentIntensity = dunkel ? .7 : 1.05; this.sonne.intensity = dunkel ? 1.7 : 1.9; this.bod.material.opacity = dunkel ? .5 : .2; this.r.toneMappingExposure = dunkel ? .95 : 1.02; this.faerbe({});
  }
  // k: { kraft:{an:0..1,…}, warm:{A:°C,…}, oel:°C }
  faerbe(k) {
    this._k = k;
    const F = this.u.uF.value, m = this.modus, grau = this.dunkel ? '#6b6e73' : '#8b8f94';
    // Wärme: Grau ist so warm wie das Öl, dann glüht es über Orange bis fast Weiß (60 °C darüber und mehr)
    const oel = k.oel ?? 80, kalt = lin(this.dunkel ? '#5d6066' : '#777b81'), heiss = T => { const x = Math.min(1, Math.max(0, (T - oel - 2)/58)), S = [[0,kalt],[.3,lin('#c2562a')],[.7,lin('#ff8a2b')],[1,lin('#ffe9ad')]]; for (let i = 1; i < S.length; i++) if (x <= S[i][0]) return S[i-1][1].clone().lerp(S[i][1], (x - S[i-1][0])/(S[i][0] - S[i-1][0])); return S[3][1].clone(); };
    const ids = Object.keys(TEILE);
    ids.forEach((id, i) => { const c = lin(this.pal[i]), w = this.wellen[id];
      if (m === 'kraft') { const q = k.kraft?.[id] ?? 0; F[i].copy(lin(grau).multiplyScalar(.7)).lerp(c, Math.min(1, .06 + q)); } else if (m === 'warm') F[i].copy(kalt); else F[i].copy(c);
      for (const M of w.mats) this.mal(M, m, c, m === 'kraft' ? (k.kraft?.[id] ?? 0) : 1, m === 'warm' ? 'kalt' : null); });
    const fest = m === 'warm' ? kalt.clone().multiplyScalar(.8) : lin(this.dunkel ? '#54575c' : '#54585d'); F[FEST].copy(fest); F[MOTF].copy(m === 'warm' ? heiss(k.wandler ?? 90) : lin(this.dunkel ? '#a3a8b0' : '#23262b')); F[TURF].copy(m === 'warm' ? heiss(k.wandler ?? 90) : lin('#b08a3e')); F[LEITF].copy(m === 'warm' ? heiss(k.wandler ?? 90) : lin('#b4b8be')); this.wMat.color.copy(fest);
    for (const id of ['mot','tur','leit']) for (const M of this.wellen[id].mats) this.mal(M, m === 'warm' ? m : 'material', null, 1, m === 'warm' ? heiss(k.wandler ?? 90) : null);
    this.mal(this.guss, m, null, 0, m === 'warm' ? 'kalt' : null);
    Object.entries(this.pak).forEach(([n, p], i) => { const h = m === 'warm' ? heiss(k.warm?.[n] ?? 80) : null; F[13 + i*2].copy(h || F[p.p.stF]); F[14 + i*2].copy(h || F[p.p.reF]); for (const M of p.mats) this.mal(M, m, null, 0, h); });
  }
  mal(M, m, c, q, h) {
    const e = M.userData.eig; if (!e) return; M.color.copy(M.userData.grund); M.metalness = M.userData.met; M.roughness = M.userData.rau; e.uG.value = 0;
    if (h === 'kalt') { M.color.lerp(lin('#6f7378'), .75); M.metalness *= .7; M.roughness = Math.max(.45, M.roughness); } else if (h) { e.uGl.value.copy(h); e.uG.value = .8; } else if (m === 'wellen' && c) { M.color.copy(c); M.metalness = .55; M.roughness = Math.max(.32, M.userData.rau); }
    else if (m === 'kraft') { if (c) { M.color.copy(M.userData.grund).multiplyScalar(.55).lerp(c, Math.min(1, q*1.15)); M.metalness = 1 - .5*Math.min(1, q); } else M.color.multiplyScalar(.6); }
  }

  // ---------- je Bild ----------
  // z: { v:Drehzahlen, faktor:Zeit×Verlangsamung, hub:{A..WK}, druck:{…}, dTor, V (Ölgeschwindigkeit), park }
  bild(z, dt) {
    const W = this.wink, M = new THREE.Matrix4(), f = z.faktor*dt; for (let i = 0; i < 15; i++) W[i] += z.v[i]*f;
    for (const id in this.wellen) this.wellen[id].gr.rotation.x = (id === 'mot' ? W[K.MOT] : id === 'tur' ? W[K.TUR] : id === 'leit' ? W[K.LEIT] : W[KN[id]]) % (2*Math.PI);
    for (const q of this.saetze) { const s = q.s, tc = W[q.kc], ts = W[q.ks];
      for (let i = 0; i < s.N; i++) { const psi = tc + i/s.N*2*Math.PI, as = (psi - ts)*s.S/(2*Math.PI), tp = psi + Math.PI - (.5 - as)*2*Math.PI/s.P;
        M.makeRotationX(tp % (2*Math.PI)); M.setPosition(q.x, q.a*Math.cos(psi), q.a*Math.sin(psi)); q.pl.setMatrixAt(i, M); M.makeTranslation(q.x, q.a*Math.cos(psi), q.a*Math.sin(psi)); q.bo.setMatrixAt(i, M); }
      q.pl.instanceMatrix.needsUpdate = q.bo.instanceMatrix.needsUpdate = true; }
    // Lamellen und Kolben
    for (const [n, p] of Object.entries(this.pak)) { const h = z.hub[n], P = p.p, g = p.frei*(1 - h)/(2*P.n), weg = P.dir*p.frei*h; let x = P.dir > 0 ? P.x1 : P.x0; const aS = p.kS0 < 0 ? 0 : W[p.kS0], aR = W[p.kR0];
      for (let i = 0; i < P.n; i++) for (const [d, net, kp, a] of [[p.dS, p.st, p.kS, aS], [p.dR, p.re, p.kR, aR]]) {
        const xl = P.dir > 0 ? x - d : x; x = P.dir > 0 ? xl - g : x + d + g; M.makeRotationX(a % (2*Math.PI)); M.setPosition(xl, 0, 0); net.setMatrixAt(i, M); M.makeTranslation(xl, 0, 0); for (const c of kp) c.setMatrixAt(i, M); }
      p.st.instanceMatrix.needsUpdate = p.re.instanceMatrix.needsUpdate = true; for (const c of [...p.kS, ...p.kR]) c.instanceMatrix.needsUpdate = true;
      p.kg.position.x = weg; p.kg.rotation.x = aS % (2*Math.PI); for (const c of p.kk) c.position.x = weg; const br = Math.max(.02, Math.abs(P.raum[1] - P.raum[0]) + Math.abs(weg)); for (const o of p.oe) o.scale.x = br;
      p.om.emissiveIntensity = Math.min(1, z.druck[n]/12)*.9; }
    // Wandleröl
    if (this.oelNetz.visible) { const T = this.torusP, wm = z.v[K.MOT], wt = z.v[K.TUR], wl = z.v[K.LEIT], V = z.V*1e3, sk = WANDLER.skala, A = this.oPos, C = this.oFar, sicht = Math.min(1, Math.abs(z.V)/6); let k = 0;
      this.oel.forEach((o, i) => { const g = ((o.th/GR) % 360 + 360) % 360, imp = g > 298 || g < 90, tur = g >= 90 && g < 242, [x, r] = T(o.th, o.s), [x2, r2] = T(o.th + .01, o.s), dl = Math.hypot(x2-x, r2-r)/.01;
        let al, w; if (imp) { const u = ((g + 62) % 360)/148; al = WANDLER.ap1 + (WANDLER.ap - WANDLER.ap1)*u; w = wm; } else if (tur) { al = WANDLER.at1 + (WANDLER.at - WANDLER.at1)*(g - 94)/148; w = wt; } else { const u = (g - 242)/56; al = WANDLER.at + (WANDLER.as - WANDLER.at)*u; w = wl; }
        const dth = V/dl/sk*f, dph = (w + V/sk*Math.tan(al*GR)/r)*f, L = 5; const [xa, ra] = T(o.th - Math.min(.2, Math.abs(dth)*L)*Math.sign(dth||1), o.s), pa = o.ph - Math.max(-.16, Math.min(.16, dph*L*.6)); o.th += dth; o.ph += dph; if (o.th > 6.2832) o.th -= 6.2832;
        A[k] = xa; A[k+1] = ra*Math.cos(pa); A[k+2] = ra*Math.sin(pa); A[k+3] = x; A[k+4] = r*Math.cos(o.ph); A[k+5] = r*Math.sin(o.ph); k += 6;
        const h = i*8, hell = imp ? [1,.36,.3] : tur ? [1,.62,.2] : [1,.9,.75]; C[h] = hell[0]*.6; C[h+1] = hell[1]*.6; C[h+2] = hell[2]*.6; C[h+3] = 0; C[h+4] = hell[0]; C[h+5] = hell[1]; C[h+6] = hell[2]; C[h+7] = .12 + .85*sicht; });
      this.oelNetz.geometry.attributes.position.needsUpdate = this.oelNetz.geometry.attributes.color.needsUpdate = true; }
    // Dämpferfedern, Rollen, Kugeln, Klinke, Ventile
    if (Math.abs(z.dTor - (this._dt ?? 9)) > .002) { this.federn(z.dTor); this._dt = z.dTor; } this.fGr.rotation.x = W[K.AN] % (2*Math.PI);
    for (let i = 0; i < 12; i++) { const a = i/12*2*Math.PI + W[K.LEIT]*.55; M.makeTranslation(66, 31.5*Math.cos(a), 31.5*Math.sin(a)); this.rollen.setMatrixAt(i, M); } this.rollen.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 11; i++) { const a = i/11*2*Math.PI + W[K.AB]*.4; M.makeTranslation(528, 30*Math.cos(a), 30*Math.sin(a)); this.kugeln.setMatrixAt(i, M); } this.kugeln.instanceMatrix.needsUpdate = true;
    const kz = z.park ? 0 : 1; this._kl = (this._kl ?? kz) + (kz - (this._kl ?? kz))*Math.min(1, dt*9); this.klinke.position.y = 41.5 + this._kl*10.5;
    { const d = 2*Math.PI/14, m0 = this.mitte*GR, l = .21*d - Math.PI/2 + W[K.AB]; this.klG.rotation.x = z.park ? l + Math.round((m0 - l)/d)*d : m0; }
    for (const v of this.ventile) { const d = Math.min(1, z.druck[v.n]/12); v.am.emissiveIntensity = d*1.6; v.an.position.z = 27 + 3.4*d; }
    // Auswahl pulsiert
    if (this.auswahl !== this._aw) { this._aw = this.auswahl; this.faerbe(this._k || {}); } this._t = (this._t || 0) + dt; for (const M of this.gewaehlteStoffe()) { M.userData.eig.uGl.value.set(this.dunkel ? '#ffd873' : '#ffc233'); M.userData.eig.uG.value = .34 + .16*Math.sin(this._t*4); }
    // Schnittöffnung und Kamera
    this.oeffnung += (this.wZiel - this.oeffnung)*Math.min(1, dt*5); const o = Math.max(0, this.oeffnung)*GR, mi = this.mitte*GR; this.u.uW.value.set(mi - o/2, mi + o/2); this.lagen[0].rotation.x = mi - o/2; this.lagen[1].rotation.x = mi + o/2; this.lagen[0].visible = this.lagen[1].visible = o > .02;
    this.kamera(dt); this.r.render(this.s, this.cam);
  }

  // ---------- Kamera ----------
  setzeKamera() { const b = this.blick, c = this.cam, s = Math.sin(b.ph); c.position.set(b.x + b.d*s*Math.sin(b.th), b.y + b.d*Math.cos(b.ph), b.z + b.d*s*Math.cos(b.th)); c.lookAt(b.x, b.y, b.z); }
  fahre(z) { this.ziel = { ...this.blick, ...z }; }
  kamera(dt) {
    const b = this.blick; if (this.ziel) { let r = 0; const k = 1 - Math.exp(-dt*3.6); for (const n in this.ziel) { const d = this.ziel[n] - b[n]; b[n] += d*k; r += Math.abs(d)/(n === 'th' || n === 'ph' ? .002 : 1); } if (r < 1.5) this.ziel = null; }
    this.setzeKamera();
  }
  steuer() {
    const c = this.c, P = new Map(); let dist = 0, mx = 0, my = 0, tx = 0, ty = 0, tz = 0, tipp = false;
    const pan = (dx, dy) => { const b = this.blick, k = b.d*.00052*(900/Math.max(300, c.clientHeight)); const r = new THREE.Vector3(1,0,0).applyQuaternion(this.cam.quaternion), u = new THREE.Vector3(0,1,0).applyQuaternion(this.cam.quaternion); b.x -= (r.x*dx - u.x*dy)*k; b.y -= (r.y*dx - u.y*dy)*k; b.z -= (r.z*dx - u.z*dy)*k; b.x = Math.max(-330, Math.min(330, b.x)); b.y = Math.max(-230, Math.min(230, b.y)); b.z = Math.max(-200, Math.min(200, b.z)); };
    const zoom = f => { this.blick.d = Math.max(170, Math.min(2600, this.blick.d*f)); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.ziel = null; this.angefasst = true; dist = 0; tipp = P.size === 1; tx = e.clientX; ty = e.clientY; tz = performance.now(); });
    c.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (Math.hypot(e.clientX - tx, e.clientY - ty) > 8) tipp = false; else if (tipp) return;
      if (P.size === 1) { if (e.buttons === 2 || e.shiftKey) pan(dx, dy); else { this.blick.th -= dx*.006; this.blick.ph = Math.max(.12, Math.min(1.86, this.blick.ph - dy*.005)); } }
      else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0]-b[0], a[1]-b[1]), x = (a[0]+b[0])/2, y = (a[1]+b[1])/2; if (dist) { zoom(dist/d); pan(x - mx, y - my); } dist = d; mx = x; my = y; } });
    const weg = e => { P.delete(e.pointerId); dist = 0; }; c.addEventListener('pointerup', e => { weg(e); if (tipp && performance.now() - tz < 500) { const q = c.getBoundingClientRect(); this.beimTippen?.(this.treffer(e.clientX - q.left, e.clientY - q.top), e.clientX - q.left); } }); c.addEventListener('pointercancel', weg); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('wheel', e => { e.preventDefault(); this.ziel = null; zoom(Math.exp(e.deltaY*.0011)); }, { passive:false });
  }
  groesse(b, h, dpr) { this.r.setPixelRatio(dpr); this.r.setSize(b, h, false); this.cam.aspect = b/h; this.cam.updateProjectionMatrix(); }
  // Bildschirmposition eines Punktes am Schnittmodell (x in mm, Radius, Winkel)
  ort(x, r, w) { const v = this._v ||= new THREE.Vector3(); v.set(x - X0, r*Math.cos(w), r*Math.sin(w)).project(this.cam); return [(v.x + 1)/2*this.c.clientWidth, (1 - v.y)/2*this.c.clientHeight, v.z]; }
}
