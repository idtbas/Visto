// Aussehen der 3D-Welt: Fassaden, Asphalt, Himmel, Tageszeit, Wetter, Baeume. Alle Texturen entstehen im Browser.
import * as T from '../../vendor/three.module.js';
const cv = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// ---------- Rauschen: R fein, G weich, B grob, A Risse ----------
function noiseTex() {
  const N = 256, d = new Uint8Array(N * N * 4), grid = n => { const g = Array.from({ length: n * n }, rnd); return (x, y) => { x = x / N * n; y = y / N * n; const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, s = f * f * (3 - 2 * f), t = e * e * (3 - 2 * e), q = (a, b) => g[((b + n) % n) * n + (a + n) % n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
  const a = grid(128), b = grid(64), c = grid(32), e = grid(16), f = grid(8), g = grid(4); const pts = Array.from({ length: 26 }, () => [rnd() * N, rnd() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, w = b(x, y) * 9; let d1 = 1e9, d2 = 1e9; for (const p of pts) { let dx = Math.abs(p[0] - x - w), dy = Math.abs(p[1] - y - w); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const q = Math.hypot(dx, dy); if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; } d[i] = (rnd() * .6 + a(x, y) * .4) * 255; d[i + 1] = (a(x, y) * .15 + b(x, y) * .25 + c(x, y) * .3 + e(x, y) * .3) * 255; d[i + 2] = (e(x, y) * .3 + f(x, y) * .4 + g(x, y) * .3) * 255; d[i + 3] = Math.min(255, (d2 - d1) * 60); }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------- Fassaden: 12 Ebenen, je ein Fensterfeld (2,9 x 2,95 m). Maske: 0 Putz (einfaerbbar), 128 fest, 255 Glas ----------
const FS = 512;
function facades() {
  const data = new Uint8Array(FS * FS * 4 * 12), C = cv(FS), M = cv(FS), c = C.getContext('2d', { willReadFrequently: true }), m = M.getContext('2d', { willReadFrequently: true }), k = FS / 2.95;
  const R = (x, y, w, h, col, a = 128) => { c.fillStyle = col; c.fillRect(x * k, FS - (y + h) * k, w * k, h * k); m.fillStyle = `rgb(${a},${a},${a})`; m.fillRect(x * k, FS - (y + h) * k, w * k, h * k); };
  const grain = (n, v, s = 2) => { for (let i = 0; i < n; i++) { const g = rnd() < .5 ? 0 : 255; c.fillStyle = `rgba(${g},${g},${g},${rnd() * v})`; c.fillRect(rnd() * FS, rnd() * FS, 1 + rnd() * s, 1 + rnd() * s); } };
  const base = (col = '#f3f3f3', a = 0) => { R(0, 0, 3, 3, col, a); for (let i = 0; i < 7; i++) { const g = c.createRadialGradient(rnd() * FS, rnd() * FS, 0, rnd() * FS, rnd() * FS, 260); g.addColorStop(0, 'rgba(90,84,72,.05)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, FS, FS); } grain(9000, .05); };
  const shade = (x, y, w, h, dx) => { const g = c.createLinearGradient(0, FS - (y + h) * k, 0, FS - (y + h) * k + dx * k); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x * k, FS - (y + h) * k, w * k, h * k); };
  const glass = (x, y, w, h) => { R(x, y, w, h, '#1b2126', 255); const g = c.createLinearGradient(x * k, FS - y * k, (x + w) * k, FS - (y + h) * k); g.addColorStop(0, '#12171b'); g.addColorStop(.6, '#2a343b'); g.addColorStop(1, '#1a2025'); c.fillStyle = g; c.fillRect(x * k, FS - (y + h) * k, w * k, h * k); };
  const win = (x, y, w, h, { fr = '#f2f1ed', cols = 2, cross = 0, sill = true } = {}) => { R(x - .05, y - .03, w + .1, h + .08, '#8d8a84', 40); R(x, y, w, h, fr); const t = .07, cw = (w - t) / cols; for (let i = 0; i < cols; i++) { glass(x + t + i * cw, y + t, cw - t, h - 2 * t); if (cross) R(x + t + i * cw, y + h * cross, cw - t, .035, fr); } shade(x, y, w, h, .22); if (sill) { R(x - .09, y - .10, w + .18, .07, '#c9c6bf'); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect((x - .09) * k, FS - (y - .10) * k, (w + .18) * k, .07 * k); } };
  const L = [
    () => base(),
    () => { base(); win(.82, .95, 1.26, 1.36); },
    () => { base(); win(.92, .92, 1.06, 1.38); for (const x of [.34, 2.02]) { R(x, .90, .54, 1.42, '#56684f'); for (let i = 0; i < 15; i++) R(x + .06, .97 + i * .088, .42, .03, '#3d4c38'); } },
    () => { base(); R(.62, .72, 1.68, 2.0, '#fbfaf5', 60); R(.56, 2.62, 1.8, .12, '#ffffff', 60); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(.56 * k, FS - 2.62 * k, 1.8 * k, .05 * k); win(.86, .86, 1.2, 1.68, { cross: .68 }); R(0, .02, 3, .10, '#f9f8f4', 50); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, FS - .02 * k, FS, .03 * k); },
    () => { base(); win(.55, .16, 1.75, 2.14, { cols: 2, sill: false, fr: '#55585c' }); R(.3, 0, 2.3, .14, '#bdbcb8'); R(.3, .14, 2.3, .03, '#33363a'); for (let i = 0; i <= 20; i++) R(.3 + i * .113, .14, .022, .92, '#4a4e53'); R(.3, 1.04, 2.3, .05, '#2f3236'); },
    () => { base('#d8dadb'); win(.05, .78, 2.85, 1.62, { cols: 3, fr: '#6e7377', sill: false }); R(0, 0, 3, .06, '#a9acae'); R(0, 2.5, 3, .04, '#a9acae'); },
    () => { base('#b9b4ab'); R(0, 2.42, 3, .53, '#2d3a45'); c.fillStyle = '#e9e4d6'; c.fillRect(.35 * k, FS - 2.78 * k, 1.9 * k, .16 * k); R(.12, .12, 2.68, 2.24, '#2a2c2f'); glass(.2, .42, 1.55, 1.86); glass(1.85, .2, .86, 2.08); shade(.12, .1, 2.7, 2.26, .3); },
    () => { base(); R(.45, 0, 2.05, 2.7, '#dcd8cd', 60); R(.72, .1, 1.5, 2.35, '#6d4a30'); for (const x of [.86, 1.52]) { glass(x, 1.35, .5, .85); R(x, .3, .5, .85, '#5c3d27'); } R(.6, 0, 1.75, .14, '#a8a59d'); shade(.72, .1, 1.5, 2.35, .3); },
    () => { base(); R(.12, 0, 2.7, 2.3, '#c9ccce'); for (let i = 0; i < 9; i++) R(.12, .1 + i * .25, 2.7, .018, '#8e9294'); shade(.12, 0, 2.7, 2.3, .22); },
    () => { base('#cfd3d6', 60); for (let i = 0; i < 15; i++) { R(i * .2, 0, .02, 3, '#8f9599', 60); R(i * .2 + .05, 0, .03, 3, '#e9edf0', 60); } grain(3000, .06); },
    () => { R(0, 0, 3, 3, '#d9d6d2', 0); const n = 9, h = FS / 8, w = FS / n; for (let j = 0; j < 8; j++) for (let i = -1; i <= n; i++) { const x = (i + (j % 2) * .5) * w, y = j * h, v = 150 + rnd() * 90; const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, `rgb(${v * .55},${v * .55},${v * .55})`); g.addColorStop(.35, `rgb(${v * 1.08},${v * 1.06},${v * 1.04})`); g.addColorStop(1, `rgb(${v * .7},${v * .7},${v * .7})`); c.fillStyle = g; c.fillRect(x, y, w + .5, h); c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, y + h - 7, w, 7); } grain(6000, .10, 4); },
    () => { base('#c2c0ba'); grain(26000, .22, 3); },
  ];
  L.forEach((f, i) => { c.fillStyle = '#fff'; c.fillRect(0, 0, FS, FS); m.fillStyle = '#000'; m.fillRect(0, 0, FS, FS); f(); const a = c.getImageData(0, 0, FS, FS).data, b = m.getImageData(0, 0, FS, FS).data, o = i * FS * FS * 4; for (let y = 0; y < FS; y++) for (let x = 0; x < FS; x++) { const s = (y * FS + x) * 4, d = o + ((FS - 1 - y) * FS + x) * 4; data[d] = a[s]; data[d + 1] = a[s + 1]; data[d + 2] = a[s + 2]; data[d + 3] = b[s]; } });
  const t = new T.DataArrayTexture(data, FS, FS, 12); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------- Gemeinsame Werte ----------
export const U = { tN: { value: null }, tF: { value: null }, uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uTown: { value: 0 }, uT: { value: 0 }, uFar: { value: 900 }, uWin: { value: .3 } };
const LAMP = 'vec3(1.,.72,.42)';
const inject = (m, v, f) => { const key = v.join() + f.join(); m.customProgramCacheKey = () => key; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.userData.u || {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + v[0]).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v[1]); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tN;uniform float uNight,uWet,uSnow,uTown,uT;\n' + f[0]).replace('#include <color_fragment>', '#include <color_fragment>\n' + f[1]).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (f[2] || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (f[3] || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (f[4] || '')).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (f[5] || '')); }; return m; };

export function roadMat() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .92, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  return inject(m, ['attribute vec4 aR;attribute vec2 aJ;varying vec4 vR;varying vec2 vJ;varying vec3 vL;', 'vR=aR;vJ=aJ;vL=position;'], [`varying vec4 vR;varying vec2 vJ;varying vec3 vL;float rgh=.93;float lampE=0.;float met=0.;
    float ln(float x,float c,float w){float d=abs(x-c),f=max(fwidth(x),.003);return clamp((w*.5-d)/f+.5,0.,1.)*min(1.,w/f);}
    float da(float v,float on,float per){float f=max(fwidth(v),.003);if(f>per*.5)return on/per;float p=fract(v/per)*per;return clamp(p/f,0.,1.)*clamp((on-p)/f+.5,0.,1.);}`,
  `float u=vR.x,v=vR.y,hw=vR.z;int k=int(vR.w+.5);vec4 n1=texture2D(tN,vL.xz*.9),n2=texture2D(tN,vL.xz*.06),n3=texture2D(tN,vL.xz*.013);float dist=length(vViewPosition);float nr=1.-smoothstep(8.,60.,dist);
   vec3 c=vec3(.112,.112,.113)*(.78+.5*n3.b+.22*n2.g);c*=mix(1.,.62+.76*n1.r,nr*.8);float mk=0.;float jn=min(vJ.x,vJ.y);float ok=smoothstep(-.05,.15,jn);
   if(k<=5||k==14){
     float crack=(1.-smoothstep(.0,.35,n2.a))*step(.52,n3.g)*nr;c*=1.-.45*crack;float patchy=smoothstep(.60,.62,n3.g);c*=1.-.16*patchy;
     if(k==1){mk=ln(u,0.,.12)*da(v,3.,9.)*ok;}
     else if(k==2){mk=max(ln(u,0.,.12)*da(v,4.,12.)*ok,max(ln(u,hw-.32,.12),ln(u,-hw+.32,.12))*step(-1.,jn));float t=abs(abs(u)-hw*.5);c*=1.+.10*smoothstep(.9,.4,abs(t-.75));}
     else if(k==3){float l=-hw+.75;mk=max(max(ln(u,l,.30),ln(u,l+11.25,.30)),max(ln(u,l+3.75,.15),ln(u,l+7.5,.15))*da(v,6.,18.));c=c*1.2+.01;}
     else if(k==4){mk=max(ln(u,0.,.12)*da(v,3.,9.)*ok,max(ln(u,hw-.25,.12),ln(u,-hw+.25,.12))*ok);}
     else if(k==5){mk=max(ln(u,hw-.35,.15),ln(u,-hw+.35,.15))*ok;}
     mk*=.80+.3*n1.g-.35*step(.86,n2.g);c=mix(c,vec3(.72,.72,.70),clamp(mk,0.,1.));
     float edge=smoothstep(hw,hw-.5,abs(u));if(k==0||k==2)c=mix(vec3(.16,.14,.10)*(.6+.7*n1.g),c,clamp(edge+.35,0.,1.));
     float pud=smoothstep(.50,.62,n2.b*.6+n3.g*.5);rgh=mix(.93-.05*mk,mix(.34,.07,pud),uWet);c*=1.-.42*uWet*(1.-mk);
   }else if(k==7||k==13){vec2 q=k==13?vec2(v,.5):vJ.x>98.?vL.xz*2.5:vec2(v,u)*2.5;vec2 g=abs(fract(q)-.5);float fw=max(fwidth(q.x),fwidth(q.y));float j=smoothstep(.5-.035-fw,.5,max(g.x,g.y))*(1.-smoothstep(.2,.7,fw));c=(k==13?vec3(.34,.335,.32):vec3(.255,.245,.232))*(.74+.36*n2.g+.18*fract(sin(dot(floor(q),vec2(12.98,78.2)))*43758.5)*nr);c*=1.-.45*j;c*=.85+.3*n1.r;rgh=mix(.95,.4,uWet);c*=1.-.3*uWet;}
   else if(k==6){c=vec3(.27,.235,.185)*(.55+.9*n1.g)*(.8+.4*n2.b);float tr=smoothstep(.45,.2,abs(abs(u)-.7));c=mix(mix(c,vec3(.10,.13,.05),.55*step(hw-.4,1.2)),c*1.12,tr);}
   else if(k==8){float r=max(ln(u,.755,.075),ln(u,-.755,.075));float s=step(abs(u),1.3)*da(v,.26,.62);c=vec3(.20,.175,.155)*(.45+1.1*n1.r);c=mix(c,vec3(.30,.285,.26)*(.8+.4*n1.g),s);c=mix(c,vec3(.42,.40,.38),r);met=r;rgh=mix(.95,.32,r);}
   else if(k==9){c=mix(vec3(.075,.105,.035),vec3(.13,.14,.055),n2.g)*(.55+.9*n1.r);}
   else if(k==10){c=vec3(.33,.325,.31)*(.72+.4*n2.g)*(.9+.2*n1.r);rgh=.85;}
   else if(k==11){float p=fract(v/.13)*.13;if(vJ.x<1.08&&p>.025&&vJ.x>.28)discard;c=vec3(.18,.21,.20);met=.6;rgh=.5;}
   else if(k==12){float p=fract(v/4.)*4.;if(vJ.x<.44&&p>.11)discard;float w=(vJ.x-.44)/.34;c=vec3(.50,.52,.53)*(.62+.5*abs(sin(w*6.283)))*(.85+.2*n2.g);met=.55;rgh=.42;}
   if(uSnow>0.&&k<11){float s=smoothstep(.25,.7,n2.g+n3.b*.4+uSnow*.5-(k<=5||k==14?.55-.25*smoothstep(.2,.9,abs(abs(abs(u)-hw*.5)-.7)):0.));c=mix(c,vec3(.80,.83,.88),s*uSnow);}
   if(uNight>0.&&(k==14||k==1||k==4||((k==7||k==13)&&vJ.x<98.))){float a=0.;if(vJ.x<-8.9&&vJ.y<-8.9)a=.34;else{float q=(v-9.)/31.;for(int i=0;i<2;i++){float id=floor(q)+float(i);float s=mod(id,2.)<.5?-1.:1.;vec2 e=vec2(v-(id*31.+9.),u-s*(hw-.4));float r2=dot(e,e);a+=1./pow(1.+r2/42.,1.9);}}lampE=a*uNight;}
   diffuseColor.rgb=c;`, 'roughnessFactor=rgh;', `totalEmissiveRadiance+=diffuseColor.rgb*${LAMP}*lampE*1.15;`, 'metalnessFactor=met;',
  'if(k<=6||k==14||k==9){vec2 b=(texture2D(tN,vL.xz*.9+vec2(.01,0.)).rg-n1.rg);normal=normalize(normal+(viewMatrix*vec4(b.x,0.,b.y,0.)).xyz*.35*nr*(1.-.7*uWet));}']);
}

export function houseMat() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: T.DoubleSide });
  return inject(m, ['attribute vec4 aT;attribute vec4 aC;varying vec4 vT;varying vec4 vC;', 'vT=aT;vC=aC;'], [`varying vec4 vT;varying vec4 vC;uniform mediump sampler2DArray tF;uniform float uWin;float gl=0.;vec3 em=vec3(0.);
    float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}`,
  `float ly=floor(vT.z+.5);vec2 q=ly>9.5?vT.xy*(ly>10.5?.25:.5):vT.xy;vec4 t=texture(tF,vec3(q,ly));float tint=1.-smoothstep(.12,.42,t.a);gl=smoothstep(.62,.96,t.a);
   vec3 c=mix(t.rgb,t.rgb*vC.rgb,ly>9.5?1.:tint);vec4 nz=texture2D(tN,vec2(vT.x*.13+vT.w*7.,vC.a*.05));float h=vC.a;c*=mix(.62,1.,smoothstep(-.4,2.6,h));if(ly<9.5)c*=.88+.2*nz.g;else c*=.72+.5*texture2D(tN,vT.xy*.05+vT.w).b;
   vec3 id=vec3(floor(vT.xy+.0001),floor(vT.w*977.));float r=hs(id),r2=hs(id+3.7);if(gl>.01&&ly<7.5){vec2 f=fract(vT.xy);float cur=step(.45,r2)*smoothstep(.34,.30,abs(abs(f.x-.5)-.10-.12*r));c=mix(c,vec3(.42,.40,.36),gl*cur*.45);}
   float lit=step(1.-uWin*(ly>5.5&&ly<6.5?1.8:1.),r)*step(.5,gl);if(ly>8.5)lit=0.;vec2 w=fract(vT.xy);em=(r2<.8?vec3(1.,.62,.29):vec3(.80,.86,1.))*lit*(ly>5.5&&ly<6.5?.75:.16+.34*r)*(.35+.8*w.y)*(.75+.5*nz.g);
   if(uSnow>0.&&ly>9.5)c=mix(c,vec3(.82,.85,.9),uSnow*.85);diffuseColor.rgb=c*(1.-.18*uWet);`,
  'roughnessFactor=mix(ly>9.5?mix(.85,.45,uWet):.93,.07,gl);', `totalEmissiveRadiance+=em*uNight*1.15+diffuseColor.rgb*${LAMP}*uNight*uTown*.13*exp(-max(0.,vC.a)*.16)*(1.-gl);`, 'metalnessFactor=gl*.12;']);
}

export function groundMat(map) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .97, map });
  return inject(m, ['varying vec3 vL;', 'vL=position;'], ['varying vec3 vL;', `float dist=length(vViewPosition);float nr=1.-smoothstep(12.,110.,dist);
   #ifdef USE_MAP
   vec3 s=texture2D(map,vMapUv,3.2*(1.-smoothstep(10.,140.,dist))).rgb;
   #else
   vec3 s=vec3(.10,.13,.06);
   #endif
   vec4 n1=texture2D(tN,vL.xz*.55),n2=texture2D(tN,vL.xz*.09),n3=texture2D(tN,vL.xz*.017);float gr=smoothstep(-.004,.025,s.g-max(s.r,s.b)*.97);
   vec3 g=mix(vec3(.055,.085,.022),vec3(.115,.135,.045),n2.g)*(.45+1.1*n1.r);vec3 p=vec3(.17,.16,.145)*(.65+.6*n1.g);float L=dot(s,vec3(.3,.6,.1));vec3 nc=mix(p,g,gr)*(.65+3.2*L);s=mix(s*1.08,nc,nr*.62);s*=(.82+.36*n3.b)*vec3(.70,.67,.60);
   if(uSnow>0.)s=mix(s,vec3(.80,.83,.89),uSnow*smoothstep(.2,.55,n3.g+n2.b*.3+uSnow*.25));diffuseColor.rgb=s*(1.-.25*uWet);`, 'roughnessFactor=mix(.97,.72,uWet);', `totalEmissiveRadiance+=diffuseColor.rgb*${LAMP}*uNight*uTown*.05;`]);
}
export function waterMat() { const m = new T.MeshStandardMaterial({ color: 0x1d2e2c, roughness: .08, metalness: .1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); return inject(m, ['varying vec3 vL;', 'vL=position;'], ['varying vec3 vL;', '', '', '', '', 'vec2 wv=texture2D(tN,vL.xz*.05+uT*vec2(.012,.007)).gb+texture2D(tN,vL.xz*.13-uT*vec2(.009,.016)).gb-1.;normal=normalize(normal+(viewMatrix*vec4(wv.x,0.,wv.y,0.)).xyz*.28);']); }

// ---------- Baeume ----------
function leafTex(kind) {
  const c = cv(256), g = c.getContext('2d'); if (kind === 'kahl') { g.strokeStyle = '#6b6258'; g.lineCap = 'round'; const b = (x, y, a, l, w) => { if (l < 7) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (let i = 0; i < 3; i++) b(x + (X - x) * (.45 + rnd() * .55), y + (Y - y) * (.45 + rnd() * .55), a + (rnd() - .5) * 1.7, l * (.55 + rnd() * .2), w * .64); }; for (let i = 0; i < 6; i++) b(128 + (rnd() - .5) * 60, 236 - rnd() * 60, -Math.PI / 2 + (rnd() - .5) * 2, 66, 5); }
  else if (kind === 'nadel') { for (let i = 0; i < 1500; i++) { const x = 128 + (rnd() - .5) * 236, d = Math.abs(x - 128) / 118, y = 60 + d * 70 + rnd() * 80, v = 70 + rnd() * 90; g.strokeStyle = `rgb(${v * .62},${v * .9},${v * .60})`; g.lineWidth = 2 + rnd() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 128) * .10 + (rnd() - .5) * 10, y + 14 + rnd() * 22); g.stroke(); } }
  else for (let i = 0; i < 620; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 112, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .92, v = 95 + rnd() * 120 - (y - 90) * .22, s = 5 + rnd() * 6; g.fillStyle = `rgb(${v * .84},${v},${v * .55})`; g.beginPath(); g.ellipse(x, y, s, s * .55, rnd() * 3.14, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function treeGeo(kind, low) {
  const P = [], N = [], UV = [], I = [], F = []; const add = (p, n, uv, f) => { P.push(...p); N.push(...n); UV.push(...uv); F.push(f); return F.length - 1; };
  const tr = kind === 'nadel' ? [.013, .10] : [.017, .13], H0 = kind === 'nadel' ? .95 : .62; for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.283, x = Math.cos(a), z = Math.sin(a); add([x * tr[0], -.03, z * tr[0]], [x, 0, z], [0, 0], 1); add([x * tr[0] * .35, H0, z * tr[0] * .35], [x, 0, z], [0, 0], 1); if (i) { const b = (i - 1) * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); } }
  const card = (c, r, ax, ay, n) => { const b = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, s, t]) => add([c[0] + (ax[0] * i + ay[0] * j) * r, c[1] + (ax[1] * i + ay[1] * j) * r, c[2] + (ax[2] * i + ay[2] * j) * r], n, [s, t], 0)); I.push(b[0], b[1], b[2], b[0], b[2], b[3]); };
  if (kind === 'nadel') { const NL = low ? 7 : 13, NC = low ? 3 : 4; for (let l = 0; l < NL; l++) { const f = l / NL, y = .12 + f * .84, r = (.20 * (1 - f) + .018) * (l % 2 ? .9 : 1.05) * (low ? 1.12 : 1); for (let i = 0; i < NC; i++) { const a = i * 6.2832 / NC + l * .83, x = Math.cos(a), z = Math.sin(a); card([x * r * .52, y - r * .12, z * r * .52], r * (low ? 1.05 : .88), [-z, 0, x], [x * .66, -.62, z * .66].map(v => -v), [x * .7, .5, z * .7]); } } }
  else { const NB = low ? 11 : 34; for (let i = 0; i < NB; i++) { const f = i / NB, ph = Math.acos(1 - 1.75 * f), th = i * 2.39996, rr = .62 + .38 * rnd(), x = Math.sin(ph) * Math.cos(th) * rr, y = Math.cos(ph) * rr, z = Math.sin(ph) * Math.sin(th) * rr, a = rnd() * 6.283, t = rnd() * .9 - .45; card([x * .245, .655 + y * .27, z * .245], .135 * (low ? 1.55 : 1) + rnd() * .045, [Math.cos(a), t * .3, Math.sin(a)], [-Math.sin(a) * t, 1, Math.cos(a) * t], [x * .8, y * .75 + .35, z * .8]); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aTr', new T.Float32BufferAttribute(F, 1)); g.setIndex(I); return g;
}
export function trees(winter) {
  const mk = (geo, tex) => { const map = leafTex(tex), m = new T.MeshStandardMaterial({ map, roughness: .95, side: T.DoubleSide, alphaTest: .42 }); inject(m, ['attribute float aTr;varying float vTr;varying float vY;varying float vL2;', 'vTr=aTr;vY=position.y;vL2=floor(position.y*8.)+floor(position.x*300.);\n#ifdef USE_INSTANCING\nfloat sw=sin(uT*1.3+instanceMatrix[3][0]*.7+position.y*3.)*.012*position.y;transformed.x+=sw;transformed.z+=sw*.6;\n#endif'], ['varying float vTr;varying float vY;varying float vL2;', `if(vTr>.5){diffuseColor=vec4(vec3(.075,.062,.050)*(.7+.6*fract(sin(vL2*91.7)*437.5)),1.);}else{diffuseColor.a=min(1.,diffuseColor.a*1.55);diffuseColor.rgb*=mix(.55,1.15,smoothstep(.35,.95,vY));}if(uSnow>0.&&vTr<.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88),uSnow*.6*smoothstep(.4,.9,vY));`, '', `totalEmissiveRadiance+=diffuseColor.rgb*${LAMP}*uNight*uTown*.08;`]); const o = m.onBeforeCompile; m.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;'); }; return { geo, mat: m }; };
  const a = mk(treeGeo('laub'), winter ? 'kahl' : 'laub'), b = mk(treeGeo('nadel'), 'nadel'); a.low = treeGeo('laub', 1); b.low = treeGeo('nadel', 1); return [a, b];
}

// ---------- Himmel ----------
export function sky() {
  const u = { ...U, uSun: { value: new T.Vector3(0, 1, 0) }, uZ: { value: new T.Color() }, uH: { value: new T.Color() }, uG: { value: new T.Color() }, uCl: { value: .4 }, uCc: { value: new T.Color() }, uCd: { value: new T.Color() }, uS: { value: new T.Color() } };
  const m = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform sampler2D tN;uniform vec3 uSun,uZ,uH,uG,uCc,uCd,uS;uniform float uCl,uNight,uT;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 c=mix(uH,uZ,pow(y,.42));c+=uG*pow(s,5.)*(1.-y)*.7;c+=uS*(pow(s,900.)*22.+pow(s,60.)*.35)*(1.-uCl*.85);
    if(d.y>0.){vec2 p=d.xz/(d.y+.10);vec2 w=vec2(uT*.0016,uT*.0007);float n=texture2D(tN,p*.021+w).b*.55+texture2D(tN,p*.062+w*1.7).g*.32+texture2D(tN,p*.21+w*2.4).g*.13;float e=mix(.74,.24,uCl);float a=smoothstep(e,e+.22,n);float n2=texture2D(tN,p*.021+w+uSun.xz*.012).b*.55+texture2D(tN,p*.062+w*1.7+uSun.xz*.02).g*.32+.065;float sh=clamp((n-n2)*3.4+.55,0.,1.);vec3 cc=mix(uCd,uCc,sh)+uS*pow(s,8.)*.35;a*=smoothstep(.0,.16,d.y);c=mix(c,cc,a*.94);
    if(uNight>.4){vec3 q=floor(d*210.);float r=fract(sin(dot(q,vec3(12.98,78.23,45.16)))*43758.5);c+=step(.9985,r)*(1.-a)*uNight*.5*r*smoothstep(.05,.3,d.y);}}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 24), m); mesh.frustumCulled = false; mesh.renderOrder = -10; return { mesh, u };
}
/** Sonnenstand fuer Ort und Zeit: Richtung (x Ost, y oben, z Sued) und Hoehe in Grad */
export function sun([lo, la], date) { const d = date / 864e5 - 10957.5, R = Math.PI / 180, g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dc = Math.asin(Math.sin(e) * Math.sin(L)), H = ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + lo) * R - ra, f = la * R, alt = Math.asin(Math.sin(f) * Math.sin(dc) + Math.cos(f) * Math.cos(dc) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dc) * Math.cos(f) - Math.sin(f) * Math.cos(H)); return { dir: [Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)], alt: alt / R }; }

export function initLook() { U.tN.value ||= noiseTex(); U.tF.value ||= facades(); }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Lichtstimmung aus Sonnenhoehe und Bewoelkung */
export function mood(alt, cloud, wet) {
  const day = st(-6, 9, alt), low = st(-7, -1, alt) * (1 - st(5, 20, alt)), nt = 1 - st(-9, -2, alt), g = cloud * .9; const grey = v => { const l = v[0] * .3 + v[1] * .55 + v[2] * .15; return mix(v, [l * .92, l * .97, l * 1.02], g * .85); };
  let z = mix([.0035, .006, .015], [.13, .28, .60], day), h = mix([.012, .015, .024], [.52, .66, .82], day); z = mix(z, [.10, .13, .27], low * .6); h = mix(h, [.92, .48, .24], low * .75 * (1 - g * .7)); z = grey(z).map(v => v * (1 - g * .15)); h = grey(h);
  return { z, h, night: nt, glow: [1 * low + .22 * day, .42 * low + .2 * day, .14 * low + .14 * day].map(v => v * (1 - g * .8)), sun: mix([1, .52, .24], [1, .95, .86], st(2, 24, alt)), sunI: st(-1.2, 12, alt) * 5.0 * (1 - g * .88), hemi: .035 + day * 1.05 * (1 + g * .35) + low * .22, cc: mix(mix([.02, .023, .03], [1.02, .98, .95], day), [1.15, .66, .44], low * .7).map(v => v * (1 - g * .30)), cd: mix(mix([.008, .009, .013], [.52, .57, .65], day), [.36, .25, .30], low * .7).map(v => v * (1 - wet * .35)), fog: mix(h, z, .12) };
}
