// Der Weg vom Modell zum fertigen Bild: Szene in ein helles Zwischenbild, dazu weiche Verdeckung in Ecken und Fugen, ein Hauch Lichthof, dann Filmkurve.
// Bewegt sich etwas, kostet das nur ein paar kleine Durchgänge. Steht das Bild, legt der Bildner bis zu N leicht versetzte Bilder übereinander:
// Kanten werden glatt, die Sonne wird zur großen Leuchte mit weichem Schattenrand, die Verdeckung wird rauschfrei. Danach ruht er und braucht nichts mehr
import * as D from '../lib/three.module.min.js';
const V = 'out vec2 u; void main() { u = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', KOPF = 'precision highp float; in vec2 u; out vec4 aus; ';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f*(i % b); i = Math.floor(i/b); } return r; };

const F_AO = KOPF + `uniform sampler2D tD; uniform vec2 px, pk; uniform float nah, fern, radius, dreh, schub; uniform vec4 fk;
float ze(vec2 q) { float d = texture(tD, q).x; return nah*fern/(fern - d*(fern - nah)); }
vec3 ort(vec2 q) { vec2 g = vec2(textureSize(tD, 0)); q = (clamp(floor(q*g), vec2(0.), g - 1.) + .5)/g; float z = ze(q); return vec3((q*2. - 1. + fk.xy)*pk*z, -z); }
void main() { vec2 gd = vec2(textureSize(tD, 0)), m = (floor(u*gd - .5 + .01) + .5)/gd; float d0 = texture(tD, m).x; if (d0 >= 1.) { aus = vec4(1., 1., 0., 0.); return; } vec3 p = ort(m);
  vec3 l = ort(m - vec2(px.x, 0.)), r = ort(m + vec2(px.x, 0.)), o = ort(m + vec2(0., px.y)), n_ = ort(m - vec2(0., px.y));
  vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(n_.z - p.z) < abs(o.z - p.z) ? p - n_ : o - p; vec3 n = normalize(cross(dx, dy)), v = normalize(-p);
  float R = radius*clamp(-p.z*.55, .30, 1.6), rp = R/(-p.z)/pk.y*.5; rp = min(rp, .22); vec2 seite = vec2(pk.y/pk.x, 1.);
  vec3 wr = fract(vec3(gl_FragCoord.xyx)*vec3(.1031, .1030, .0973)); wr += dot(wr, wr.yzx + 33.33); vec2 zu = fract((wr.xx + wr.yz)*wr.zy); float w0 = fract(zu.x + dreh), s0 = fract(zu.y + schub), summe = 0.;
  const int SL = 2, ST = 5; for (int i = 0; i < SL; i++) { float a = 3.14159265*(float(i) + w0)/float(SL); vec2 om = vec2(cos(a), sin(a)); vec3 dv = vec3(om, 0.), od = dv - dot(dv, v)*v, ax = normalize(cross(dv, v)), pn = n - ax*dot(n, ax); float pl = length(pn), sg = sign(dot(od, pn)), cn = clamp(dot(pn, v)/max(pl, 1e-5), 0., 1.), ga = sg*acos(cn);
    float h[2]; for (int s = 0; s < 2; s++) { float dir = s == 0 ? -1. : 1., tief = cos(dir*1.57079633 + ga), ch = tief; for (int k = 0; k < ST; k++) { float t = (float(k) + s0)/float(ST); t = t*t + .012; vec2 q = m + dir*om*seite*rp*t; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) break; vec3 w = ort(q) - p; float lw = length(w), f = clamp(1. - (lw - R*.55)/(R*.45), 0., 1.); ch = max(ch, mix(tief, dot(w/max(lw, 1e-6), v), f)); } h[s] = dir*acos(clamp(ch, -1., 1.)); }
    float h0 = ga + clamp(h[0] - ga, -1.57079633, 1.57079633), h1 = ga + clamp(h[1] - ga, -1.57079633, 1.57079633); float sn = sin(ga); summe += pl*.25*((cn + 2.*h0*sn - cos(2.*h0 - ga)) + (cn + 2.*h1*sn - cos(2.*h1 - ga))); }
  aus = vec4(clamp(summe/float(SL), 0., 1.), 0., 0., 1.); aus.g = clamp(-p.z/fern, 0., 1.); }`;
const F_WEICH = KOPF + `uniform sampler2D tA, tD; uniform vec2 ri; uniform float nah, fern; float ze(vec2 q) { float d = texture(tD, q).x; return nah*fern/(fern - d*(fern - nah)); }
void main() { float z = ze(u), s = 0., g = 0.; for (int i = -3; i <= 3; i++) { vec2 q = u + ri*float(i); float w = exp(-float(i*i)*.16)*max(0., 1. - abs(ze(q) - z)/(z*.02)); s += texture(tA, q).r*w; g += w; } aus = vec4(g > 0. ? s/g : texture(tA, u).r, 0., 0., 1.); }`;
// Szene mal Verdeckung; tiefe Ecken bleiben leicht warm, weil das Licht dort zwischen den Flächen hin und her geht
const F_MISCH = KOPF + `uniform sampler2D tC, tA, tD; uniform vec2 px; uniform float nah, fern, teil, stark; float ze(vec2 q) { float d = texture(tD, q).x; return nah*fern/(fern - d*(fern - nah)); }
void main() { vec4 c = min(texture(tC, u), vec4(48.)); float a = 1.; if (stark > 0. && texture(tD, u).x < 1.) { float z = ze(u), s = 0., g = 0.; for (int i = 0; i < 4; i++) { vec2 q = u + (vec2(float(i & 1), float(i >> 1)) - .5)*2.*px; float w = 1e-4 + max(0., 1. - abs(ze(q) - z)/(z*.015)); s += texture(tA, q).r*w; g += w; } a = s/g; }
  a = mix(1., a, stark); vec3 al = clamp(c.rgb/(1. + c.rgb), 0., .9), m = max(vec3(a), ((a*(2.0404*al - .3324) + (-4.7951*al + .6417))*a + (2.7552*al + .6903))*a); aus = vec4(max(c.rgb, 0.)*m*mix(vec3(1.), vec3(1.02, .995, .97), 1. - a), teil); }`;
const F_AB = KOPF + `uniform sampler2D tC; uniform vec2 px; uniform float erst; vec3 h(vec2 q) { vec3 c = texture(tC, q).rgb; if (erst > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 2.2, l); c = c/(1. + l*.12); } return c; }
void main() { aus = vec4((h(u)*4. + h(u + px) + h(u - px) + h(u + vec2(px.x, -px.y)) + h(u - vec2(px.x, -px.y)))/8., 1.); }`;
const F_AUF = KOPF + `uniform sampler2D tC; uniform vec2 px; uniform float teil; void main() { vec3 s = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(tC, u + vec2(i, j)*px).rgb*(i == 0 ? 2. : 1.)*(j == 0 ? 2. : 1.); aus = vec4(s/16.*teil, 1.); }`;
// Filmkurve: helle Flächen laufen sanft ins Weiß, Farben bleiben satt
const F_AUS = KOPF + `uniform sampler2D tC, tB; uniform float bel, hof, rand, zeit; const mat3 E = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), A = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
vec3 film(vec3 c) { c = E*c; vec3 a = c*(c + .0245786) - .000090537, b = c*(.983729*c + .4329510) + .238081; return clamp(A*(a/b), 0., 1.); }
void main() { vec3 c = texture(tC, u).rgb + texture(tB, u).rgb*hof; vec2 q = u - .5; c *= bel*(1. - rand*smoothstep(.18, .72, dot(q, q)*1.6)); vec3 f = film(c*1.45), g = c/(c + .62)*1.08; c = mix(f, clamp(g, 0., 1.), .08); c = mix(c*12.92, 1.055*pow(max(c, vec3(.0031308)), vec3(1./2.4)) - .055, step(.0031308, c)); float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)) + zeit)) - .5; aus = vec4(c + n/255., 1.); }`;

export class Bildner {
  constructor(r) {
    this.r = r; this.n = 0; this.N = 40; this.an = true; this.stufe = 2; this.ka = new D.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new D.BufferGeometry(); g.setAttribute('position', new D.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new D.Mesh(g); this.q.frustumCulled = false; this.fs = new D.Scene(); this.fs.add(this.q); this.fs.matrixWorldAutoUpdate = false;
    const m = (f, u, x = {}) => new D.ShaderMaterial({ glslVersion: D.GLSL3, vertexShader: V, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...x }), v2 = () => new D.Vector2();
    this.m = { ao: m(F_AO, { tD: null, px: v2(), pk: v2(), nah: 0, fern: 1, radius: .10, dreh: 0, schub: 0, fk: new D.Vector4() }), weich: m(F_WEICH, { tA: null, tD: null, ri: v2(), nah: 0, fern: 1 }), misch: m(F_MISCH, { tC: null, tA: null, tD: null, px: v2(), nah: 0, fern: 1, teil: 1, stark: .92 }, { transparent: true, blending: D.CustomBlending, blendSrc: D.SrcAlphaFactor, blendDst: D.OneMinusSrcAlphaFactor, blendSrcAlpha: D.OneFactor, blendDstAlpha: D.ZeroFactor }), ab: m(F_AB, { tC: null, px: v2(), erst: 0 }), auf: m(F_AUF, { tC: null, px: v2(), teil: 1 }, { transparent: true, blending: D.CustomBlending, blendSrc: D.OneFactor, blendDst: D.OneFactor }), aus: m(F_AUS, { tC: null, tB: null, bel: 1, hof: .10, rand: .16, zeit: 0 }) };
  }
  // Zwei Speicher: b für die Bewegung, r für das ruhende Bild. Dort glätten die übereinandergelegten Bilder die Kanten, das spart die vierfache Abtastung
  satz(n, w, h) { w = Math.round(w); h = Math.round(h); const T = this.T ??= {}, alt = T[n]; if (alt?.w === w && alt.h === h) return this.t = alt; if (alt) this.leere(alt); const z = (a, b, x = {}) => new D.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { type: D.HalfFloatType, depthBuffer: false, magFilter: D.LinearFilter, minFilter: D.LinearFilter, ...x });
    return this.t = T[n] = { w, h, c: z(w, h, { samples: n === 'b' ? 4 : 0, depthBuffer: true, depthTexture: new D.DepthTexture(w, h, D.UnsignedIntType) }), s: z(w, h), a: z(w/2, h/2, { type: D.UnsignedByteType }), b: z(w/2, h/2, { type: D.UnsignedByteType }), l: [4, 8, 16, 32].map(k => z(w/k, h/k)) }; }
  leere({ c, s, a, b, l }) { c.depthTexture?.dispose(); for (const x of [c, s, a, b, ...l]) x.dispose(); }
  weg() { for (const n in this.T) this.leere(this.T[n]); this.T = {}; this.t = null; this.n = 0; }
  gang(m, ziel, u, leer = true) { for (const k in u) { const x = m.uniforms[k]; if (x.value?.isVector2 && Array.isArray(u[k])) x.value.set(...u[k]); else x.value = u[k]; } this.q.material = m; const r = this.r, a = r.autoClear; r.autoClear = leer; r.setRenderTarget(ziel); r.render(this.fs, this.ka); r.autoClear = a; }
  // Ein Bild. fein: noch eines über die vorigen legen, sonst neu anfangen
  zeichne(s, k, o = {}) { const r = this.r, sz = r.getDrawingBufferSize(this.dv ??= new D.Vector2()), W = sz.x, H = sz.y; if (!this.an) { r.setRenderTarget(null); r.render(s, k); return; } const fein = o.fein && this.n > 0, f = fein ? 1 : o.fluss || 1, t = this.satz(fein ? 'r' : 'b', W*f, H*f), w = t.w, h = t.h; if (!fein) this.n = 0; const i = this.n++, j0 = Math.max(0, i - 1), M = this.m, sicht = this.stufe > 0, jx = i ? halton(i, 2) - .5 : 0, jy = i ? halton(i, 3) - .5 : 0;
    if (i) k.setViewOffset(w, h, jx, jy, w, h); r.setRenderTarget(t.c); r.render(s, k); this.rufe = r.info.render.calls; this.ecken = r.info.render.triangles; const nah = k.near, fern = k.far, tz = Math.tan(k.fov*Math.PI/360), tief = t.c.depthTexture; if (i) k.clearViewOffset();
    if (sicht) { this.gang(M.ao, t.a, { tD: tief, px: [1/w, 1/h], pk: [tz*k.aspect, tz], nah, fern, dreh: i*.61803399 % 1, schub: i*.7548776 % 1, radius: o.radius || .10 }); M.ao.uniforms.fk.value.set(jx*2/w, -jy*2/h, 0, 0); if (!i || i < 3) { this.gang(M.weich, t.b, { tA: t.a.texture, tD: tief, ri: [2/w, 0], nah, fern }); this.gang(M.weich, t.a, { tA: t.b.texture, tD: tief, ri: [0, 2/h], nah, fern }); } }
    this.gang(M.misch, t.s, { tC: t.c.texture, tA: t.a.texture, tD: tief, px: [1/w, 1/h], nah, fern, teil: 1/(j0 + 1), stark: sicht ? .95 : 0 }, false);
    if (!i || i % 4 === 3 || i === this.N - 1) { let q = t.s; t.l.forEach((z, j) => { this.gang(M.ab, z, { tC: q.texture, px: [.75/z.width, .75/z.height], erst: j ? 0 : 1 }); q = z; }); for (let j = t.l.length - 1; j > 0; j--) this.gang(M.auf, t.l[j - 1], { tC: t.l[j].texture, px: [1/t.l[j].width, 1/t.l[j].height], teil: .8 }, false); }
    if (fein && i < Math.min(5, this.N - 1)) return; // erst zeigen, wenn die Kanten schon ruhig sind; so lange bleibt das vorige Bild stehen
    this.gang(M.aus, null, { tC: t.s.texture, tB: t.l[0].texture, bel: o.bel ?? 1, zeit: 0 }); }
  get fertig() { return !this.an || this.n >= this.N; }
}
// Welche Helligkeit muss im Zwischenbild stehen, damit nach der Filmkurve genau diese Farbe herauskommt?
const film = (c, k = 1.45) => { const x = c*k, a = x*(x + .0245786) - .000090537, b = x*(.983729*x + .4329510) + .238081; return .92*Math.min(1, Math.max(0, a/b)) + .08*Math.min(1, c/(c + .62)*1.08); };
export const vorKurve = f => { const e = z => { let a = 0, b = 24; for (let i = 0; i < 40; i++) { const m = (a + b)/2; if (film(m) < z) a = m; else b = m; } return (a + b)/2; }; return new D.Color().setRGB(e(f.r), e(f.g), e(f.b), D.LinearSRGBColorSpace); };
