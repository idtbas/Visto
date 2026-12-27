// Wetter und Luft: Regen, Schnee, Blueten, Blaetter, Gluehwuermchen, Funken und Staub, rund um die Kamera.
import * as THREE from '../three.module.min.js';
import { W } from './welt.js';

export const WETTER = { klar: 'Klar', regen: 'Regen', gewitter: 'Gewitter', schnee: 'Schnee' };
export const LUFT = { aus: 'Nichts', bluete: 'Kirschblüten', blatt: 'Herbstlaub', staub: 'Lichtstaub', gluehen: 'Glühwürmchen', funken: 'Funken', federn: 'Federn', seifen: 'Seifenblasen' };
const N = 900, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* Jedes Teilchen lebt in einem Kasten um die Kamera und wird im Shader umgebrochen: kein Rechnen je Bild */
const VS = /* glsl */`
attribute vec4 zf; varying vec2 vU; varying float vA,vR; uniform float uT,uArt,uWi,uGr; uniform vec3 uCam,uBox,uMit,uSun;
void main(){ vU=uv*2.-1.; vR=zf.w; vec3 v=vec3(0.),q; float s=1.,sp=.6+zf.w*.8;
  if(uArt<.5){ v=vec3(uWi*2.2,-13.*sp,uWi*.5); } else if(uArt<1.5){ v=vec3(uWi*1.4,-.75*sp,uWi*.4); } else if(uArt<2.5){ v=vec3(uWi*1.7+.12,-.42*sp,uWi*.5); } else if(uArt<3.5){ v=vec3(uWi*1.7+.1,-.58*sp,uWi*.5); } else if(uArt<4.5){ v=vec3(.02+uWi*.1,.012*sp,.015); } else if(uArt<5.5){ v=vec3(.05,.03*sp,.04); } else if(uArt<6.5){ v=vec3(uWi*1.2,1.1*sp,uWi*.4); } else if(uArt<7.5){ v=vec3(uWi*.8,-.28*sp,uWi*.3); } else { v=vec3(uWi*.5+.05,.16*sp,.05); }
  vec3 p=zf.xyz*uBox+v*uT; float w=zf.w*6.283;
  if(uArt>.5) p+=vec3(sin(uT*(1.1+zf.w)+w),sin(uT*.7+w*2.)*.5,cos(uT*(.9+zf.w*.7)+w*1.7))*(uArt>4.5&&uArt<5.5?.55:uArt>5.5&&uArt<6.5?.22:uArt>3.5&&uArt<4.5?.18:.26);
  vec3 o=uMit-uBox*.5; p=o+mod(p-o,uBox); q=p; float d=distance(q,uCam); vec3 e=abs(p-uMit)/(uBox*.5); vA=smoothstep(1.,.86,max(e.x,max(e.y,e.z)))*smoothstep(.35,1.1,d);
  vec3 f=normalize(uCam-q),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); vec2 c=position.xy;
  if(uArt<.5){ vec3 dir=normalize(v); vec3 sd=normalize(cross(dir,f)); q+=sd*c.x*.0045*(1.+d*.10)*uGr+dir*c.y*.42; vA*=.55; }
  else if(uArt<1.5){ q+=(r*c.x+u*c.y)*.022*(.6+zf.w)*uGr; }
  else if(uArt<3.5||(uArt>6.5&&uArt<7.5)){ float a=uT*(1.3+zf.w*1.5)+w,b=uT*(1.9+zf.w)+w*3.; vec3 X=normalize(vec3(cos(a),sin(b)*.6,sin(a))),Y=normalize(cross(X,vec3(sin(b),cos(b),.3))); float z=uArt<2.5?.040:uArt<3.5?.060:.095; q+=(X*c.x+Y*c.y*(uArt>6.5?.38:.8))*z*(.7+zf.w*.6)*uGr; }
  else { float z=uArt<4.5?.011:uArt<5.5?.12:uArt<6.5?.026:.095; float pu=uArt>4.5&&uArt<5.5?pow(max(0.,sin(uT*(.8+zf.w)+w)),1.5):1.; if(uArt>5.5&&uArt<6.5)pu=.5+.5*sin(uT*9.+w); vA*=uArt>7.5?1.:pu; q+=(r*c.x+u*c.y)*z*(.6+zf.w*.8)*uGr; }
  if(uArt>.5){ float g=length(q-p)*projectionMatrix[1][1]/max(d,.05); q=p+(q-p)*min(1.,(uArt>7.5?.26:.075)*max(1.,uGr)/max(g,.0001)); } /* dicht vor der Linse nie groesser als ein Tupfer */
  gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const FS = /* glsl */`
varying vec2 vU; varying float vA,vR; uniform float uArt,uNacht; uniform vec3 uL,uS,uFa,uFb;
void main(){ vec2 p=vU; vec3 c=vec3(1.); float a=vA; float r=length(p); if(vA<.01)discard;
  if(uArt<.5){ a*=smoothstep(1.,.2,abs(p.x))*smoothstep(1.,.3,abs(p.y)); c=mix(uS,uL,.6)*1.25; }
  else if(uArt<1.5){ a*=smoothstep(1.,.45,r); c=mix(uS,uL,.75)*1.12; }
  else if(uArt<2.5){ float an=atan(p.x,p.y); if(r>.92-.34*pow(abs(an)/3.1416,1.6)-.22*smoothstep(.3,.0,abs(an)))discard; c=mix(uFb,uFa,step(.35,fract(vR*7.)*.6+(p.y+1.)*.25))*mix(uS,uL,.8); a=step(.4,a); }
  else if(uArt<3.5){ if(abs(p.x)>(1.-p.y*p.y)*.62)discard; c=mix(uFb,uFa,fract(vR*5.))*(abs(p.x)<.07?.8:1.)*mix(uS,uL,.8); a=step(.4,a); }
  else if(uArt<6.5){ float k=pow(max(0.,1.-r),uArt>4.5&&uArt<5.5?3.:1.6); a*=k*(uArt<4.5?.75*(1.-uNacht*.6):1.); c=uFa*(uArt<4.5?1.:1.6); gl_FragColor=vec4(c*a,uArt<4.5?a*.2:0.); return; }
  else if(uArt<7.5){ if(abs(p.y)>(1.-p.x*p.x)*.9||abs(p.y)<.04&&p.x<.9&&false)discard; c=mix(uS,uL,.8)*(abs(p.y)<.08?.82:1.05); a=step(.4,a); }
  else { if(r>1.)discard; float k=smoothstep(.72,1.,r); vec3 ir=.5+.5*cos(6.283*(vec3(0.,.33,.67)+r*1.3+p.y*.4+vR)); float gl=smoothstep(.22,.05,length(p-vec2(-.42,.46))); a*=k*.55+gl; c=mix(ir,vec3(1.),.45); gl_FragColor=vec4(c*a,a*.25); return; }
  gl_FragColor=vec4(c*a,a); }`;
const F = { regen: 0, gewitter: 0, schnee: 1, bluete: 2, blatt: 3, staub: 4, gluehen: 5, funken: 6, federn: 7, seifen: 8 }, ZAHL = [900, 900, 600, 190, 420, 90, 260, 90, 56], BOX = [[9, 7, 9], [11, 6, 11], [10, 5.5, 9], [10, 5.5, 9], [6, 3.4, 6], [12, 3.6, 10], [7, 5, 7], [9, 5, 8], [8, 4.5, 7]], FA = [['#ffffff', '#ffffff'], ['#ffffff', '#ffffff'], ['#ffd3de', '#ff9dbb'], ['#ff9a3c', '#d8482a'], ['#fff2cf', '#ffffff'], ['#d8ff7a', '#ffffff'], ['#ffb04a', '#ffffff'], ['#ffffff', '#ffffff'], ['#ffffff', '#ffffff']];
class Schicht {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), z = new Float32Array(N * 4); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < N * 4; i++) z[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('zf', new THREE.InstancedBufferAttribute(z, 4)); this.g = g;
    this.u = { uT: { value: 0 }, uArt: { value: 0 }, uWi: { value: 0 }, uGr: { value: 1 }, uCam: W.uCam, uBox: { value: V(8, 5, 8) }, uMit: { value: V() }, uSun: W.uSun, uL: W.uL, uS: W.uS, uNacht: W.uNacht, uFa: { value: V(1, 1, 1) }, uFb: { value: V(1, 1, 1) } }; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.m.frustumCulled = false; this.m.renderOrder = 15; this.m.visible = false; scene.add(this.m); this.art = '';
  }
  set(k) { if (k === this.art) return; this.art = k; const i = F[k]; this.m.visible = i !== undefined; if (i === undefined) return; this.u.uArt.value = i; this.g.instanceCount = ZAHL[i]; this.u.uBox.value.set(...BOX[i]); const n = (h) => [1, 3, 5].map((q) => parseInt(h.slice(q, q + 2), 16) / 255); this.u.uFa.value.set(...n(FA[i][0])); this.u.uFb.value.set(...n(FA[i][1])); }
}
export class Wetter {
  constructor(scene) { this.a = new Schicht(scene); this.b = new Schicht(scene); this.blitz = 0; this.nb = 2; this.f = V(); }
  set(w, s, wind) { this.w = w; this.innen = !!s.innen; this.a.set(this.innen || w === 'klar' ? '' : w); this.wi = wind / 100; this.fenster = s.wetterRaum; }
  luft(k) { this.b.set(k === 'aus' ? '' : k); }
  step(dt, cam, z, o) {
    this.luft(o.luft || 'aus'); cam.getWorldDirection(this.f); for (const q of [this.a, this.b]) { if (!q.m.visible) continue; q.u.uT.value += dt; q.u.uWi.value = this.wi; q.u.uMit.value.copy(cam.position).addScaledVector(this.f, q.u.uBox.value.z * .42); if (q === this.b || q.art !== 'regen') q.u.uMit.value.y = Math.max(q.u.uMit.value.y, q.u.uBox.value.y * .46); }
    this.blitz = Math.max(0, this.blitz - dt * 3.2); if (this.w === 'gewitter' && (this.nb -= dt) < 0) { this.nb = 2.5 + ((this.nb * 1e4) % 1 + 1) * 3; this.blitz = 1; this.donner?.(); }
  }
}
