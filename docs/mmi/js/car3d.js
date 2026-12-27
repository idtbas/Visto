// Eigenes 3D-Fahrzeugmodell (Anmutung A5 Avant): Karosserie aus assets/car.bin,
// Fenster, Leuchten, Grill und Fugen kommen als Projektionstexturen im Shader dazu.
import * as T from '../vendor/three.module.js';
import { get, on } from './store.js';
import { COLORS } from './vehicle-data.js';

export const XF = -1.545, XR = 1.355, WY = .352, WZ = .80, WR = .352;
const S = 420;   // Pixel je Meter in den Masken

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// Zwei Ebenen je Ansicht: Farbe (rgb + Deckkraft) und Material (R Rauheit, G Metall, B Leuchten)
function mask(w, h, x0, y0, draw) {
  const A = canvas(w * S, h * S), B = canvas(w * S, h * S), a = A.getContext('2d'), b = B.getContext('2d');
  for (const g of [a, b]) { g.setTransform(S, 0, 0, -S, -x0 * S, (y0 + h) * S); g.lineJoin = 'round'; g.lineCap = 'round'; }
  b.fillStyle = 'rgb(90,0,0)'; b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.fillRect(0, 0, B.width, B.height); b.restore();
  const api = {
    path(p) { const P = new Path2D(); if (typeof p === 'function') p(P); else { p.forEach((q, i) => (q.length === 2 ? (i ? P.lineTo(...q) : P.moveTo(...q)) : q.length === 4 ? P.quadraticCurveTo(...q) : P.bezierCurveTo(...q))); P.closePath(); } return P; },
    fill(p, col, m = [.3, 0, 0]) { const P = this.path(p); a.fillStyle = col; a.fill(P); b.fillStyle = `rgb(${m.map(v => Math.round(v * 255)).join()})`; b.fill(P); return P; },
    stroke(p, lw, col, m = [.5, 0, 0], open = true) { const P = new Path2D(); if (typeof p === 'function') p(P); else { p.forEach((q, i) => (q.length === 2 ? (i ? P.lineTo(...q) : P.moveTo(...q)) : q.length === 4 ? P.quadraticCurveTo(...q) : P.bezierCurveTo(...q))); if (!open) P.closePath(); } for (const [g, c] of [[a, col], [b, `rgb(${m.map(v => Math.round(v * 255)).join()})`]]) { g.strokeStyle = c; g.lineWidth = lw; g.stroke(P); } },
    clip(p, fn) { const P = this.path(p); a.save(); b.save(); a.clip(P); b.clip(P); fn(); a.restore(); b.restore(); },
  };
  draw(api); const tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.premultiplyAlpha = false; return t; };
  return [tex(A, true), tex(B, false)];
}
const GLASS = '#0b0e14', GM = [.06, 0, 0], BLK = '#08090b', LINE = 'rgba(3,4,6,.86)', LM = [.7, 0, 0];

function sideMask() {
  return mask(5, 1.5, -2.5, .1, m => {
    // Schweller und Radlaufkante
    m.fill([[-1.18, .1], [-1.18, .262], [1.0, .285], [1.0, .1]], BLK, [.55, 0, 0]);
    m.stroke([[-1.12, .30], [.95, .325]], .010, '#b9bdc6', [.2, 1, 0]);
    // Fensterflaeche mit Zierrahmen
    const dlo = [[-.985, 1.000], [-.80, 1.088, -.52, 1.228], [-.36, 1.302, -.20, 1.340], [.05, 1.374, .40, 1.376], [.95, 1.366, 1.36, 1.308], [1.72, 1.250, 1.985, 1.130], [2.02, 1.105, 1.965, 1.058], [1.94, 1.030, 1.85, 1.028], [.6, 1.012, -.985, 1.000]];
    m.fill(dlo, BLK, [.25, 0, 0]);
    m.stroke(dlo, .015, '#0d0e11', [.18, .3, 0], false);
    const win = [[[-.60, 1.034], [-.60, 1.200], [-.30, 1.328, .05, 1.352], [.10, 1.355, .115, 1.355], [.135, 1.046]], [[.215, 1.046], [.195, 1.358], [.65, 1.358, 1.05, 1.328], [1.13, 1.052]], [[1.205, 1.054], [1.13, 1.318], [1.56, 1.258, 1.89, 1.128], [1.955, 1.096, 1.91, 1.070], [1.88, 1.056, 1.84, 1.055]], [[-.90, 1.030], [-.64, 1.170], [-.64, 1.034]]];
    for (const w of win) m.fill(w, GLASS, GM);
    m.stroke([[-.985, .994], [.6, 1.004, 1.87, 1.018], [1.97, 1.022, 2.005, 1.085]], .010, '#c9ccd4', [.16, 1, 0]);
    // Fugen
    m.stroke([[-1.03, .97], [-1.075, .80, -1.05, .62], [-1.02, .46, -.985, .305]], .0105, LINE, LM);
    m.stroke([[.165, 1.02], [.18, .7, .175, .312]], .0105, LINE, LM);
    m.stroke([[1.20, 1.03], [1.17, .90, 1.02, .77], [.90, .64, .86, .322]], .0105, LINE, LM);
    m.stroke([[-1.10, .935], [-1.5, .872, -1.98, .775]], .008, LINE, LM);
    m.stroke([[-1.90, .70], [-1.88, .62, -1.905, .50]], .007, LINE, LM);
    m.stroke([[1.75, .47], [2.0, .50, 2.22, .60], [2.27, .68, 2.27, .79]], .007, LINE, LM);
    m.stroke(p => p.ellipse(1.72, .815, .085, .072, 0, 0, 7), .006, LINE, LM);
    // Griffe
    for (const x of [-.055, .925]) { m.fill([[x - .115, .790], [x - .10, .828], [x + .105, .832], [x + .12, .796]], 'rgba(0,0,0,.42)', [.4, 0, 0]); m.stroke([[x - .10, .826], [x + .105, .830]], .013, 'rgba(225,232,245,.62)', [.2, .5, 0]); }
    // Leuchten um die Ecke gezogen
    m.fill([[-2.5, .655], [-2.5, .752], [-2.08, .757], [-1.86, .748], [-1.95, .712], [-2.1, .655]], '#0a0c12', [.08, 0, 0]);
    m.stroke([[-2.36, .742], [-1.92, .741]], .013, '#ffffff', [.2, 0, .95]);
    m.fill([[2.5, .805], [2.02, .843], [1.96, .872], [2.06, .902], [2.5, .895]], '#4a0309', [.08, 0, .22]);
    m.stroke([[2.5, .862], [2.05, .870]], .020, '#ff1526', [.2, 0, .95]);
    m.fill([[-2.5, .1], [-2.5, .27], [-1.9, .24], [-1.9, .1]], BLK, [.5, 0, 0]); m.fill([[2.5, .1], [2.5, .34], [2.1, .33], [1.75, .26], [1.75, .1]], BLK, [.5, 0, 0]);
  });
}
function frontMask() {
  return mask(1.05, 1.45, 0, .1, m => {
    const grill = [[-.05, .664], [.455, .664], [.515, .655, .555, .588], [.535, .50, .478, .385], [.462, .352, .40, .352], [-.05, .352]];
    m.fill(grill, '#060709', [.35, .1, 0]);
    m.clip(grill, () => { // Wabengitter
      const w = .070, h = .0405; for (let r = 0; r < 11; r++) for (let c = -1; c < 10; c++) { const x = c * w + (r % 2 ? w / 2 : 0), y = .345 + r * h * .86; m.stroke([[x - w * .5, y], [x - w * .24, y + h * .5], [x + w * .24, y + h * .5], [x + w * .5, y]], .0075, '#3a3d44', [.28, .8, 0]); m.stroke([[x - w * .5, y], [x - w * .24, y - h * .5], [x + w * .24, y - h * .5], [x + w * .5, y]], .0075, '#24262b', [.28, .8, 0]); }
    });
    m.stroke(grill, .012, '#16181c', [.2, .6, 0], false);
    for (const x of [0, .0945]) for (const dx of [.0472]) m.stroke(p => p.ellipse(x + dx - .0236 * 0, .592, .0375, .0375, 0, 0, 7), .0115, '#f4f6fa', [.12, .9, .12]);
    // Scheinwerfer mit Tagfahrlicht-Segmenten
    const lamp = [[.545, .628], [.572, .668], [.70, .712], [.86, .742], [1.05, .752], [1.05, .672], [.86, .640], [.70, .612], [.60, .604]];
    m.fill(lamp, '#07090e', [.05, 0, 0]);
    m.fill([[.565, .650], [.575, .668], [.70, .710], [.86, .740], [1.05, .750], [1.05, .741], [.86, .729], [.70, .698]], '#ffffff', [.2, 0, .55]);
    for (let i = 0; i < 8; i++) { const x = .612 + i * .036, y = .668 + i * .0088; m.fill([[x, y - .020], [x + .010, y + .010], [x + .030, y + .017], [x + .020, y - .013]], '#ffffff', [.2, 0, 1]); }
    m.fill([[.63, .616], [.64, .640], [.84, .672], [.85, .646]], '#8c97ad', [.1, .5, .22]); for (const [x, y] of [[.68, .634], [.735, .642], [.79, .650]]) m.fill(p => p.ellipse(x, y, .015, .010, .15, 0, 7), '#fff', [.1, 0, .85]);
    // Lufteinlaesse
    const air = [[.640, .485], [.668, .520], [.80, .545], [.838, .505], [.825, .285], [.70, .262], [.632, .32]];
    m.fill(air, '#07080a', [.5, 0, 0]); for (let i = 0; i < 4; i++) m.stroke([[.65, .32 + i * .05], [.835, .33 + i * .05]], .006, '#23262c', [.3, .6, 0]);
    m.stroke([[.64, .272], [.70, .250], [.86, .285]], .014, '#aeb2ba', [.2, 1, 0]);
    m.fill([[-.05, .10], [-.05, .315], [.60, .315], [.63, .255], [1.05, .27], [1.05, .1]], BLK, [.5, 0, 0]);
    m.stroke([[-.05, .335], [.45, .335], [.62, .34]], .012, '#83878f', [.2, 1, 0]);
    m.stroke([[-.05, .742], [.45, .735], [.56, .715]], .006, LINE, LM);
  });
}
function rearMask() {
  return mask(1.05, 1.45, 0, .1, m => {
    m.fill([[-.05, 1.022], [.60, 1.038], [.655, 1.06, .62, 1.12], [.555, 1.240], [-.05, 1.248]], GLASS, GM);
    m.fill([[-.05, 1.240], [.56, 1.230], [.55, 1.278], [-.05, 1.286]], BLK, [.2, 0, 0]);
    m.stroke([[-.02, 1.258], [.12, 1.258]], .010, '#ff2030', [.3, 0, .8]);
    m.fill([[-.05, .818], [.50, .818], [.62, .796], [1.05, .802], [1.05, .895], [.70, .908], [.5, .882], [-.05, .882]], '#33060a', [.06, 0, .12]);
    m.stroke([[-.05, .850], [.52, .850], [.66, .862], [1.05, .862]], .017, '#ff1526', [.2, 0, 1]);
    for (let i = 0; i < 6; i++) m.fill([[.63 + i * .042, .814], [.642 + i * .042, .842], [.666 + i * .042, .845], [.654 + i * .042, .817]], '#ff1a2b', [.2, 0, .9]);
    for (const x of [0, .083]) m.stroke(p => p.ellipse(x + .0415, .935, .035, .035, 0, 0, 7), .011, '#e8ebf0', [.12, 1, 0]);
    m.fill([[-.05, .548], [.275, .548], [.275, .672], [-.05, .672]], '#f1f2f3', [.6, 0, 0]);
    m.stroke([[-.05, .72], [.60, .735], [.70, .80]], .007, LINE, LM); m.stroke([[.73, 1.0], [.70, .92]], .007, LINE, LM);
    m.fill([[-.05, .1], [-.05, .375], [.56, .375], [.64, .33], [1.05, .355], [1.05, .1]], BLK, [.5, 0, 0]);
    for (const x of [.60, .73]) m.stroke(p => p.ellipse(x, .335, .045, .032, 0, 0, 7), .014, '#c7cbd3', [.15, 1, 0]);
    m.fill([[.72, .44], [.74, .47], [.90, .49], [.90, .46]], '#a40e18', [.3, 0, .1]);
  });
}
function topMask() {
  return mask(5, 1.05, -2.5, 0, m => {
    m.fill([[-1.17, -.05], [-1.165, .30], [-1.12, .56, -1.0, .73], [-.93, .77], [-.45, .642], [-.28, .588], [-.34, .30, -.355, -.05]], GLASS, GM);
    m.fill([[-1.24, -.05], [-1.23, .32], [-1.18, .60, -1.05, .775], [-1.0, .73], [-1.12, .56, -1.165, .30], [-1.17, -.05]], BLK, [.6, 0, 0]);
    m.fill([[-.20, -.05], [-.18, .47], [1.52, .45], [1.55, -.05]], '#0a0c11', GM); m.stroke([[.62, -.05], [.62, .47]], .012, '#000', [.5, 0, 0]);
    m.stroke([[-1.24, .78], [-1.7, .75, -2.10, .66], [-2.28, .56, -2.32, -.05]], .0105, LINE, LM);
    m.fill([[2.08, -.05], [2.08, .56], [2.36, .62], [2.5, -.05]], GLASS, GM);
    m.fill([[1.92, -.05], [1.94, .56], [2.10, .55], [2.10, -.05]], BLK, [.18, 0, 0]);
  });
}

let geoP, masks;
async function loadGeo() {
  const buf = await (globalThis.MMI_CAR ? Promise.resolve(Uint8Array.from(atob(globalThis.MMI_CAR), c => c.charCodeAt(0)).buffer) : fetch(new URL('../assets/car.bin', import.meta.url)).then(r => r.arrayBuffer()));
  const [nv, ni] = new Uint32Array(buf, 0, 2), p = new Int16Array(buf, 8, nv * 3), n = new Int8Array(buf, 8 + nv * 6, nv * 4), off = (8 + nv * 6 + nv * 4 + 3) & ~3, ix = new Uint16Array(buf.slice(off - ((off - 8 - nv * 10) ? 0 : 0), off + ni * 2));
  const pos = new Float32Array(nv * 6), nor = new Float32Array(nv * 6), idx = new Uint32Array(ni * 2);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { const s = k === 2 ? -1 : 1; pos[i * 3 + k] = p[i * 3 + k] / 12000; pos[(nv + i) * 3 + k] = s * p[i * 3 + k] / 12000; nor[i * 3 + k] = n[i * 4 + k] / 127; nor[(nv + i) * 3 + k] = s * n[i * 4 + k] / 127; }
  for (let i = 0; i < ni; i += 3) { idx.set([ix[i], ix[i + 1], ix[i + 2]], i); idx.set([ix[i] + nv, ix[i + 2] + nv, ix[i + 1] + nv], ni + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); return g;
}

export function bodyMaterial(color, { ghost = 0, lights = 1 } = {}) {
  masks ||= { s: sideMask(), f: frontMask(), r: rearMask(), t: topMask() };
  const mat = new T.MeshPhysicalMaterial({ color, metalness: .5, roughness: .32, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1, transparent: ghost > 0, opacity: 1 });
  mat.userData.u = { uGhost: { value: ghost }, uLights: { value: lights } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, mat.userData.u, { tSa: { value: masks.s[0] }, tSb: { value: masks.s[1] }, tFa: { value: masks.f[0] }, tFb: { value: masks.f[1] }, tRa: { value: masks.r[0] }, tRb: { value: masks.r[1] }, tTa: { value: masks.t[0] }, tTb: { value: masks.t[1] } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;varying vec3 vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN0=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec3 vN0;uniform sampler2D tSa,tSb,tFa,tFb,tRa,tRb,tTa,tTb;uniform float uGhost,uLights;vec4 mA;vec4 mB;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float az=abs(vP.z);
      float rf=length(vP.xy-vec2(${XF},${WY})),rr=length(vP.xy-vec2(${XR},${WY}));float rw=min(rf,rr);
      if(az>.52&&rw<.388&&vP.y<.80)discard;
      vec3 n0=normalize(vN0);vec3 an=abs(n0);
      float q=az/.93,xn=-2.415+.21*pow(q,2.1)+.27*pow(q,6.),xt=2.41-.10*pow(q,2.3)-.18*pow(q,7.);
      bool fr=vP.x<xn+.125&&vP.y<.80&&az<.905&&n0.y<.86&&vP.x<-1.9;
      bool re=vP.x>xt-.12&&vP.y<.975&&az<.90&&n0.y<.80&&vP.x>1.9;
      if(fr){vec2 u=vec2(az/1.05,(vP.y-.1)/1.45);mA=texture2D(tFa,u);mB=texture2D(tFb,u);}
      else if(re||(vP.x>1.95&&vP.y>.975&&n0.x>an.z*.9&&n0.y<.80)){vec2 u=vec2(az/1.05,(vP.y-.1)/1.45);mA=texture2D(tRa,u);mB=texture2D(tRb,u);}
      else if(vP.x>2.0&&vP.y<1.0&&n0.y>.5){mA=vec4(0.);mB=vec4(.35,0.,0.,1.);}
      else if(n0.y>.70||(n0.y>.52&&n0.x<.3&&an.z<.62)){vec2 u=vec2((vP.x+2.5)/5.,az/1.05);mA=texture2D(tTa,u);mB=texture2D(tTb,u);}
      else if(an.z>.25){vec2 u=vec2((vP.x+2.5)/5.,(vP.y-.1)/1.5);mA=texture2D(tSa,u);mB=texture2D(tSb,u);}
      else{mA=vec4(0.);mB=vec4(.35,0.,0.,1.);}
      if(vP.y<.235||n0.y<-.75){mA=vec4(.01,.01,.012,1.);mB=vec4(.6,0.,0.,1.);}
      if(az>.7&&rw<.405&&vP.y<.80&&!fr&&!re){mA=vec4(diffuseColor.rgb*.25,.9);mB=vec4(.5,0.,0.,1.);}
      diffuseColor.rgb=mix(diffuseColor.rgb,mA.rgb,mA.a);
      if(uGhost>0.){float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);diffuseColor.a=mix(1.,clamp(.10+fr*.9+mA.a*.12,0.,1.),uGhost);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,mB.r,mA.a);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,mB.g,mA.a);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=mix(1.,1.-smoothstep(.2,.32,mB.r),mA.a);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mA.rgb*mA.a*mB.b*uLights*1.6;');
  };
  return mat;
}

// ---- Raeder: zehn Y-Speichen, wie auf dem Pressefoto ----
let wheelGeo;
function makeWheel(dark = false) {
  wheelGeo ||= (() => {
    const V = (x, y) => new T.Vector2(x, y);
    const tyre = new T.LatheGeometry([V(.262, -.105), V(.30, -.118), V(.335, -.112), V(.350, -.085), V(.352, 0), V(.350, .085), V(.335, .112), V(.30, .118), V(.262, .105)], 72);
    const rim = new T.LatheGeometry([V(.225, -.10), V(.262, -.10), V(.266, .02), V(.268, .098), V(.262, .108), V(.250, .104), V(.243, .085), V(.238, .02)], 72);
    const sp = new T.Shape(); const w = .010; // eine Speiche: Stamm, dann Gabel
    sp.moveTo(-.017, .035); sp.lineTo(-.012, .11); sp.lineTo(-.048, .246); sp.lineTo(-.048 + 2 * w, .249); sp.lineTo(0, .142); sp.lineTo(.048 - 2 * w, .249); sp.lineTo(.048, .246); sp.lineTo(.012, .11); sp.lineTo(.017, .035);
    const spoke = new T.ExtrudeGeometry(sp, { depth: .020, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 2, curveSegments: 1 });
    return { tyre, rim, spoke, hub: new T.CylinderGeometry(.045, .052, .03, 32), disc: new T.CylinderGeometry(.165, .165, .022, 48), back: new T.CircleGeometry(.25, 48), cal: new T.BoxGeometry(.055, .15, .055) };
  })();
  const g = new T.Group(), W = wheelGeo;
  const mt = new T.MeshStandardMaterial({ color: 0x111214, roughness: .85 }), mr = new T.MeshStandardMaterial({ color: dark ? 0x26282d : 0xd3d7dd, metalness: dark ? .6 : .75, roughness: .28 }), md = new T.MeshStandardMaterial({ color: 0x6d7076, metalness: .9, roughness: .35 }), mb = new T.MeshStandardMaterial({ color: 0x050608, roughness: 1 });
  const spin = new T.Group(); const up = m => { m.rotation.x = Math.PI / 2; return m; };
  spin.add(up(new T.Mesh(W.tyre, mt)), up(new T.Mesh(W.rim, mr)), Object.assign(up(new T.Mesh(W.hub, mr)), {}));
  spin.children[2].position.z = .062;
  for (let i = 0; i < 10; i++) { const s = new T.Mesh(W.spoke, mr); s.rotation.z = i * Math.PI / 5; s.position.z = .056; spin.add(s); }
  const disc = up(new T.Mesh(W.disc, md)); disc.position.z = .0; const back = new T.Mesh(W.back, mb); back.position.z = -.04; const cal = new T.Mesh(W.cal, new T.MeshStandardMaterial({ color: 0x9c0d18, roughness: .4 })); cal.position.set(.135, .02, .012);
  g.add(spin, disc, back, cal); g.userData.spin = spin; return g;
}

export function buildCar(geo, { color = '#0d2f8f', ghost = 0, simple = false } = {}) {
  const g = new T.Group(), mat = bodyMaterial(color, { ghost }); const body = new T.Mesh(geo, mat); g.add(body);
  const blk = new T.MeshStandardMaterial({ color: 0x030304, roughness: 1, side: T.DoubleSide }), wheels = [];
  for (const [x, z, s] of [[XF, WZ, 1], [XF, -WZ, -1], [XR, WZ, 1], [XR, -WZ, -1]]) {
    const w = makeWheel(); w.position.set(x, WY, z - s * .012); if (s < 0) w.rotation.y = Math.PI; g.add(w); wheels.push(w);
    const l = new T.Mesh(new T.CylinderGeometry(.392, .392, .40, 48, 1, true), blk); l.rotation.x = Math.PI / 2; l.position.set(x, WY, z - s * .085); g.add(l);
    const c = new T.Mesh(new T.CircleGeometry(.392, 40), blk); c.position.set(x, WY, z - s * .27); if (s < 0) c.rotation.y = Math.PI; g.add(c);
  }
  // Spiegel, Dachreling, Antenne
  const pm = new T.MeshPhysicalMaterial({ color, metalness: .35, roughness: .34, clearcoat: 1, clearcoatRoughness: .05 }), sil = new T.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 1, roughness: .22 }), gl = new T.MeshPhysicalMaterial({ color: 0x07080b, roughness: .3, clearcoat: 1 });
  if (!ghost) for (const s of [1, -1]) {
    const mg = new T.SphereGeometry(1, 32, 24), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const f = v => Math.sign(v) * Math.abs(v) ** .62; const x = f(mp.getX(i)), y = f(mp.getY(i)), z = f(mp.getZ(i)); mp.setXYZ(i, x * (x < 0 ? .75 : 1), y * (.86 - .14 * z * s), z); } mg.computeVertexNormals();
    const m = new T.Mesh(mg, sil); m.scale.set(.066, .058, .106); m.position.set(-.70, 1.035, s * .955); m.rotation.y = s * .16; g.add(m);
    const lo = new T.Mesh(mg, gl); lo.scale.set(.0665, .034, .1065); lo.position.copy(m.position); lo.position.y -= .028; lo.position.x += .002; lo.rotation.copy(m.rotation); g.add(lo);
    const a = new T.Mesh(new T.BoxGeometry(.05, .025, .14), gl); a.position.set(-.71, .992, s * .86); g.add(a);
    const r = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-.16, 1.375, .592], [-.02, 1.436, .578], [.5, 1.460, .568], [1.1, 1.428, .552], [1.55, 1.374, .533], [1.80, 1.322, .522]].map(p => new T.Vector3(p[0], p[1], p[2] * s))), 60, .0105, 8), sil); g.add(r);
  }
  if (!ghost && !simple) { const f = new T.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(.10, .045, .16, .06); f.lineTo(.17, 0); const a = new T.Mesh(new T.ExtrudeGeometry(f, { depth: .014, bevelEnabled: true, bevelSize: .006, bevelThickness: .008 }), gl); a.position.set(1.62, 1.352, -.007); g.add(a); }
  g.userData = { body, mat, pm, wheels, setColor(c) { mat.color.set(c); } };
  return g;
}

// ---- Studio-Licht als Umgebungskarte ----
export function studioEnv(renderer, bright = 1) {
  const s = new T.Scene(); s.background = new T.Color(0x1b2030);
  const p = (w, h, x, y, z, i, c = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i * bright), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .6, 0); s.add(m); };
  p(9, 2.4, 0, 7, 0, 6); p(6, 3, -7, 6.5, 0, 2.6); p(3, 3, -6, 2.2, 8, 1.6); p(7, 1.1, 0, 3.6, 7, 6); p(7, 1.1, 0, 3.6, -7, 5); p(1.6, 4, -8, 3, 4, 5); p(1.6, 4, -8, 3, -4, 4); p(4, 1.2, -9, 5, 0, 5); p(3, 1.4, 9, 4, 0, 4); p(14, .5, 0, .9, 9, 1.2, 0x9fb0e0); p(14, .5, 0, .9, -9, 1.2, 0x9fb0e0);
  const fl = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: 0x2a2f40 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -.4; s.add(fl);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, .025); g.dispose(); return rt.texture;
}
let shadowTex;
export function groundShadow() {
  shadowTex ||= (() => { const c = canvas(512, 256), x = c.getContext('2d'); x.translate(256, 128); x.scale(1, .42); let g = x.createRadialGradient(0, 0, 90, 0, 0, 250); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.45, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-256, -305, 512, 610); return new T.CanvasTexture(c); })();
  const m = new T.Mesh(new T.PlaneGeometry(5.9, 2.9), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; return m;
}

// ---- Gemeinsamer Renderer: zeichnet auf Abruf und kopiert in 2D-Leinwaende ----
let core;
export function carCore() {
  core ||= (async () => {
    const geo = await (geoP ||= loadGeo()); const cv = canvas(4, 4);
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .92; r.setClearColor(0, 0);
    const env = studioEnv(r); return { T, geo, r, cv, env, cars: new Map() };
  })();
  return core;
}
export const carGeometry = () => (geoP ||= loadGeo());
const VIEWS = { // Position, Ziel, Brennweite
  hero: { p: [-5.0, 1.32, 4.05], t: [-.10, .66, 0], f: 30 }, side: { p: [0, 1.0, 14], t: [0, .72, 0], f: 20 }, top: { ortho: 1 }, rear: { p: [13, 1.35, 0], t: [0, .74, 0], f: 9.5 }, front: { p: [-13, 1.2, 0], t: [0, .72, 0], f: 9.5 },
  rearHigh: { p: [8.4, 4.0, 0], t: [0, .55, 0], f: 15 }, noseHigh: { p: [-8.4, 4.0, 0], t: [0, .55, 0], f: 15 }, rear34: { p: [6.4, 2.2, 4.2], t: [.1, .62, 0], f: 22 }, iso: { p: [-5.0, 4.6, 4.6], t: [0, .45, 0], f: 26 }, frontHigh: { p: [-6.6, 2.7, 4.4], t: [0, .55, 0], f: 22 },
};
export async function renderCar(target, { view = 'hero', color, yaw = 0, pitch = 0, ghost = 0, shadow = true, extra, zoom = 1, exposure = .92, lights = 1 } = {}) {
  const C = await carCore(), w = target.width, h = target.height; if (!w || !h) return;
  const key = ghost ? 'g' : 'n'; if (!C.cars.has(key)) { const car = buildCar(C.geo, { ghost }); C.cars.set(key, car); }
  const car = C.cars.get(key); car.userData.setColor(color || COLORS[get('car.color')]?.[1] || '#0d2f8f'); car.userData.mat.userData.u.uGhost.value = ghost; car.userData.mat.userData.u.uLights.value = lights;
  const s = new T.Scene(); s.environment = C.env; s.environmentIntensity = view === 'top' ? .42 : 1; const piv = new T.Group(); piv.rotation.y = yaw; piv.add(car); s.add(piv); if (shadow) { const sh = groundShadow(); piv.add(sh); }
  if (extra) extra(piv, T);
  const key1 = new T.DirectionalLight(0xffffff, 1.1); key1.position.set(-4, 7, 5); s.add(key1);
  const V = VIEWS[view]; let cam;
  if (V.ortho) { const hh = 2.62 / zoom, a = w / h; cam = new T.OrthographicCamera(-hh * a, hh * a, hh, -hh, .1, 30); cam.position.set(0, 12, 0); cam.up.set(-1, 0, 0); cam.lookAt(0, 0, 0); }
  else { cam = new T.PerspectiveCamera(V.f / zoom, w / h, .1, 60); const p = new T.Vector3(...V.p); if (pitch) { p.y += pitch; } cam.position.copy(p); cam.lookAt(...V.t); }
  C.r.toneMappingExposure = exposure; C.r.setSize(w, h, false); C.r.render(s, cam); piv.remove(car);
  const x = target.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(C.cv, 0, 0);
}
// Fertiges Bild als Element; zeichnet sich bei Farbwechsel neu
let queue = Promise.resolve();
export const enqueue = f => (queue = queue.then(f).catch(e => console.warn('[mmi] 3D', e)));
export function carSprite(view, w, h, opt = {}) {
  const c = canvas(w * 1.5, h * 1.5); c.style.width = w + 'px'; c.style.height = h + 'px'; c.className = 'car3d';
  const draw = () => enqueue(() => renderCar(c, { view, ...opt })); draw();
  const off = on('car.color', () => { if (c.isConnected) draw(); else if (c._was) off(); c._was = c.isConnected; }, false); return c;
}
