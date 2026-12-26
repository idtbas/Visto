// Teilchen in der Luft: treiben im selben Wind wie Haare und Stoff, prallen am Koerper ab und bleiben kurz liegen.
import * as THREE from './three.module.min.js';
import { U } from './look.js';
export const PARTS = { aus: 'Keine', bluete: 'Kirschblüten', schnee: 'Schnee', funken: 'Funken' };
const KIND = { bluete: { a: [1, .80, .86], b: [.96, .60, .72], s: .027, fall: .42, up: 0, flat: 1 }, schnee: { a: [1, 1, 1], b: [.80, .90, 1], s: .015, fall: .34, up: 0, flat: 0 }, funken: { a: [1, .86, .42], b: [1, .42, .16], s: .012, fall: -.55, up: 1, flat: 0 } }, N = 54;
export class Petals {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2 + p.getY(i) ** 2) * .55);
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uK: { value: 0 }, uStyle: U.uStyle, uTint: U.uTint }, vertexShader: 'varying vec2 vUv;varying float vS;void main(){vUv=uv*2.-1.;vec4 w=instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(instanceMatrix)*vec3(0.,0.,1.));vS=n.y*.5+.5;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec2 vUv;varying float vS;uniform vec3 uA,uB,uTint;uniform float uK,uStyle;void main(){vec2 p=vUv;float d;if(uK<.5){float a=atan(p.x,p.y),r=length(p);d=r-(.92-.34*pow(abs(a)/3.1416,1.6)-.22*smoothstep(.30,.0,abs(a)));}else d=length(p)-.8;if(d>0.)discard;vec3 c=mix(uB,uA,step(.42,vS));if(uK<1.5)c*=uTint;if(uStyle>1.5&&uStyle<2.5)c=vec3(d>-.16?.1:1.);if(uStyle>2.5)c=d>-.18?vec3(.2,.38,.62):vec3(1.);gl_FragColor=vec4(c,1.);}' });
    this.m = new THREE.InstancedMesh(g, this.mat, N); this.m.frustumCulled = false; this.m.userData.noShadow = 1; this.m.visible = false; scene.add(this.m); this.p = Array.from({ length: N }, () => ({ x: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), w: Math.random() * 6, r: .7 + Math.random() * .6, life: 0, lie: 0 })); this.o = new THREE.Object3D(); this.kind = 'aus';
  }
  set(k) { if (k === this.kind) return; this.kind = k; const K = KIND[k]; this.m.visible = !!K; if (!K) return; this.mat.uniforms.uA.value.set(...K.a); this.mat.uniforms.uB.value.set(...K.b); this.mat.uniforms.uK.value = k === 'bluete' ? 0 : k === 'schnee' ? 1 : 2; for (const p of this.p) this.spawn(p, K, true); }
  spawn(p, K, any) { // neu einsetzen: ueberall (Start), auf der Windseite oder oben
    const H = this.H || 1.75, W = this.wind || { x: 0, z: 0 }, r = Math.random, side = !any && !K.up && r() < Math.min(.75, Math.abs(W.x) * 1.8); p.x.set(side ? -Math.sign(W.x) * 1.1 : (r() - .5) * 2.1, K.up ? r() * (any ? H * 1.1 : .1) : any ? r() * H * 1.25 : side ? H * (.35 + r() * .95) : H * (1.05 + r() * .3), (r() - .5) * 1.5); p.v.set(0, 0, 0); p.lie = 0; p.life = 0; }
  step(dt, t, wind, caps, H, grav) {
    const K = KIND[this.kind]; if (!K) return; this.H = H; this.wind = wind; dt = Math.min(dt, .034);
    this.p.forEach((p, i) => {
      p.life += dt; if (p.lie > 0) { p.lie -= dt; if (Math.hypot(wind.x, wind.z) > .75) p.lie = 0; if (p.lie <= 0) { if (Math.hypot(wind.x, wind.z) > .75) p.v.set(wind.x, .9 + Math.random(), wind.z); else this.spawn(p, K); } }
      else { const f = K.flat ? Math.sin(t * 2.6 * p.r + p.w) : 0, tx = wind.x * 1.7 + f * .22 + .1 * Math.sin(t + p.w * 2), tz = wind.z * 1.7 + Math.cos(t * 2.1 * p.r + p.w) * .14, ty = -K.fall * p.r * (K.up ? 1 : grav) * (1 - .45 * Math.abs(f)), k = 1 - Math.exp(-dt * 3.2); p.v.x += (tx - p.v.x) * k; p.v.y += (ty - p.v.y) * k; p.v.z += (tz - p.v.z) * k; p.x.addScaledVector(p.v, dt);
        for (const c of caps) { const ex = c[3] - c[0], ey = c[4] - c[1], ez = c[5] - c[2], l2 = ex * ex + ey * ey + ez * ez; let q = l2 ? ((p.x.x - c[0]) * ex + (p.x.y - c[1]) * ey + (p.x.z - c[2]) * ez) / l2 : 0; q = Math.max(0, Math.min(1, q)); const dx = p.x.x - c[0] - ex * q, dy = p.x.y - c[1] - ey * q, dz = p.x.z - c[2] - ez * q, r = c[6] + (c[7] - c[6]) * q + .03, d = Math.hypot(dx, dy, dz); if (d < r && d > 1e-5) { const m = r / d - 1; p.x.x += dx * m; p.x.y += dy * m; p.x.z += dz * m; p.v.x += dx / d * .5; p.v.z += dz / d * .5; } }
        if (!K.up && p.x.y < .008) { p.x.y = .008; p.lie = 1.2 + Math.random() * 2.2; p.e.set(-Math.PI / 2 + .1, 0, p.w); } if (Math.abs(p.x.x) > 1.2 || Math.abs(p.x.z) > 1.4 || p.x.y > H * 1.6 || p.x.y < -.1) this.spawn(p, K);
        if (!p.lie) p.e.set(t * 1.7 * p.r + p.w, t * 1.1 + p.w * 2, t * .9 * p.r); }
      const o = this.o, s = K.s * p.r * (K.up ? Math.max(0, 1 - p.life / 3.2) : Math.min(1, p.life * 3)); if (K.up && p.life > 3.2) this.spawn(p, K); o.position.copy(p.x); o.rotation.copy(p.e); o.scale.setScalar(Math.max(1e-4, s)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
