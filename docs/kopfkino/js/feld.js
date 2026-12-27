// Der Boden: Tausende Stifte, die auf Stimme, Schritte, Sprünge und Puls reagieren. Alles im Shader, eine einzige Zeichnung.
import * as T from './three.js';
export const WN = 12; const SP = 1.9, NX = 67, NZ = 82, Z0 = 45;
export class Feld {
  constructor() {
    this.w = []; for (let i = 0; i < WN; i++) this.w.push({ a: new T.Vector4(0, 0, 99, 0), b: new T.Vector4(40, 4, 0, 0), d: new T.Vector2() }); this.k = 0;
    this.u = { uWa: { value: this.w.map((w) => w.a) }, uWb: { value: this.w.map((w) => w.b) }, uWd: { value: this.w.map((w) => w.d) }, uZeit: { value: 0 }, uDunkel: { value: 0 }, uHor: { value: new T.Color() }, uGeh: { value: 0 }, uWeg: { value: 0 }, uKissen: { value: 0 }, uFuss: { value: new T.Vector3() }, uBlick: { value: new T.Vector3(0, 1, 0) }, uKern: { value: 0 }, uPerle: { value: new T.Vector4() }, uFern: { value: new T.Vector2(40, 105) } };
    const g = new T.BoxGeometry(SP * .965, 16, SP * .965), n = NX * NZ, m = (this.stoff = new T.MeshStandardMaterial({ color: '#a4a6a8', roughness: .62, envMapIntensity: .75 })); g.translate(0, -8, 0);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform vec4 uWa[${WN}], uWb[${WN}], uPerle; uniform vec2 uWd[${WN}]; uniform float uZeit, uGeh, uWeg, uKissen, uKern, uDunkel; uniform vec3 uFuss, uBlick; varying float vTief, vWeit, vRot; varying vec3 vGlut;
float hz(vec2 p){ p = fract(p * vec2(.3183, .3679) + .1); p += dot(p, p + 19.19); return fract(p.x * p.y * 95.43); }
float rau(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hz(i), hz(i + vec2(1, 0)), f.x), mix(hz(i + vec2(0, 1)), hz(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; { vec2 c = instanceMatrix[3].xz; vec2 r0 = c - uFuss.xz; float d0 = length(r0), frei = smoothstep(8.5, 15., d0), h = (sin(c.x * .11 + uZeit * .5) + sin(c.y * .13 - uZeit * .42) + sin((c.x + c.y) * .07 + uZeit * .3)) * .32 * frei; vGlut = vec3(0.); vRot = 0.;
  for(int i = 0; i < ${WN}; i++){ vec4 a = uWa[i], b = uWb[i]; if(a.w <= 0. || a.z > 4.) continue; vec2 r = c - a.xy; float d = length(r), x = (d - b.x * a.z) / b.y, dir = dot(uWd[i], uWd[i]) > .1 ? smoothstep(.1, .85, dot(r / max(d, .01), uWd[i])) : 1., k = a.w * dir * exp(-x * x * .5) * exp(-a.z * b.w) / (1. + d * .018); h += k * cos(x * 1.35) * mix(.35, 1., frei); vGlut += k * mix(vec3(.92, .95, 1.), vec3(1.25, .012, .006), b.z) * .36 * smoothstep(-1.6, .2, x); vRot += k * b.z * smoothstep(-1.6, .2, x); }
  // Gehen: eine Landschaft zieht vorbei
  if(uGeh > .002){ vec2 q = vec2(c.x, c.y + uWeg); float t = rau(q * .055) * .7 + rau(q * .13 + 7.) * .3; h += uGeh * smoothstep(9., 34., abs(c.x)) * (t * t * 22. - 1.); h += uGeh * (rau(q * .3 + 3.) - .5) * 1.1 * frei; }
  // Kissen, Blick, Licht aus dem Kopf, Perle
  if(uKissen > .002){ float k = smoothstep(6.5, 11., d0) * exp(-pow((d0 - 11.) / 9., 2.) * step(11., d0)); h = mix(h, h * .5 + k * 3.4, uKissen); }
  vec2 rb = r0 / max(d0, .01); float bl = smoothstep(.86, .985, dot(rb, uBlick.xy)) * smoothstep(9., 16., d0) * uBlick.z; h += bl * 1.1; vGlut += vec3(.9, .94, 1.) * bl * .22 * exp(-d0 * .02); vGlut += vec3(1., .97, .92) * uKern * .8 * exp(-d0 * .07);
  if(uPerle.w > .001){ float dp = length(c - uPerle.xz); h += uPerle.w * 2.4 * exp(-dp * dp * .035); vGlut += vec3(1., .97, .9) * uPerle.w * .8 * exp(-dp * dp * .02); }
  h = clamp(h, -9., 15.); transformed.y += h; vTief = -position.y; vWeit = length(vec2(c.x * .8, c.y - 4.)); vGlut = min(vGlut, vec3(.5)) * mix(.10, 1., uDunkel); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTief, vWeit, vRot; varying vec3 vGlut; uniform vec3 uHor; uniform vec2 uFern; uniform float uDunkel;').replace('#include <color_fragment>', 'float ab = exp(-vTief * .34); diffuseColor.rgb *= (.12 + .88 * ab) * mix(1., .42, uDunkel); diffuseColor.rgb *= mix(vec3(1.), vec3(1., .12, .10), clamp(vRot * 1.6, 0., 1.) * .95);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlut * (.25 + .75 * ab) * mix(.55, 1., step(.02, vTief) < .5 ? 1. : .3);').replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHor, smoothstep(uFern.x, uFern.y, vWeit));');
    };
    const o = (this.netz = new T.InstancedMesh(g, m, n)), M = new T.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, M.makeTranslation(((i % NX) - (NX - 1) / 2) * SP, 0, Z0 - Math.floor(i / NX) * SP)); o.frustumCulled = false; o.receiveShadow = true;
    // Himmel: ein Verlauf hinter allem, unten in der Farbe, in der die Stifte verschwinden
    this.h = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uO: { value: new T.Color() }, uH: this.u.uHor, uY: { value: .4 }, uK: this.u.uKern, uM: { value: new T.Vector2(.5, .6) }, uA: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 uO, uH; uniform float uY, uK, uA; uniform vec2 uM; void main(){ vec3 c = mix(uH, uO, smoothstep(uY, 1.1, v.y)); vec2 d = (v - uM) * vec2(uA, 1.); c += vec3(1., .97, .93) * uK * .22 * exp(-dot(d, d) * 9.); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; gl_FragColor = vec4(c, 1.); }' })); this.h.frustumCulled = false; this.h.renderOrder = -10;
  }
  /** Welle vom Punkt x, z; s Höhe in cm. rot: 0 weiß, 1 rot; v Tempo, b Breite, ab Abklingen, zu: Richtung */
  welle(x, z, s, { rot = 0, v = 46, b = 4, ab = 1.1, zu = null } = {}) { const w = this.w[this.k++ % WN]; w.a.set(x, z, 0, s); w.b.set(v, b, rot, ab); zu ? w.d.set(zu[0], zu[1]) : w.d.set(0, 0); }
  bild(dt, d) { const u = this.u; u.uZeit.value += dt; for (const w of this.w) w.a.z += dt; u.uDunkel.value = d; const m = (a, b) => a + (b - a) * d; u.uHor.value.setRGB(m(.855, .052), m(.862, .056), m(.868, .062), T.LinearSRGBColorSpace); this.h.material.uniforms.uO.value.setRGB(m(.945, .018), m(.95, .02), m(.952, .024), T.LinearSRGBColorSpace); }
}
