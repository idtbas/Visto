// Die Welt des Filmstudios: Himmel mit gemalten Wolken, Tageszeiten, und der Shader, der Kulissen wie Hintergrundmalerei aussehen laesst.
import * as THREE from '../three.module.min.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), D = Math.PI / 180;
export const farbe = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const F = farbe;

/** Tageszeiten. L: Farbe im Licht, S: im Schatten (von oben), B: im Schatten (von unten). fig: Licht und Schatten fuer gezeichnete Figuren */
export const ZEITEN = {
  morgen: { label: 'Morgen', az: -62, el: 24, L: [1.09, 1.0, .85], S: [.66, .75, .92], B: [.66, .65, .70], sky: ['#3f8fdc', '#9fd4f3', '#fdebd2'], sonne: '#fff3d0', wl: ['#ffffff', '#f7e3d8', '#a9c3e2'], fog: ['#e9eef0', .010], nacht: 0, fig: [[1.04, 1.0, .94], [.95, .95, 1.03]], bloom: .55, kern: 1 },
  tag: { label: 'Tag', az: 38, el: 58, L: [1.05, 1.02, .95], S: [.57, .69, .90], B: [.58, .60, .68], sky: ['#1767cc', '#4aa9ee', '#c9ecfb'], sonne: '#ffffff', wl: ['#ffffff', '#e3f0fb', '#8fb4de'], fog: ['#cfe8f6', .008], nacht: 0, fig: [[1.02, 1.01, .99], [.92, .95, 1.05]], bloom: .36, kern: 1 },
  gold: { label: 'Goldene Stunde', az: -48, el: 19, L: [1.20, .97, .68], S: [.61, .58, .76], B: [.66, .53, .54], sky: ['#3f78c4', '#a8c4d4', '#ffdc98'], sonne: '#fff0b8', wl: ['#fff6dd', '#ffd9a0', '#9d95bd'], fog: ['#ffdfae', .013], nacht: 0, fig: [[1.10, .99, .85], [.995, .945, .955]], bloom: .8, kern: 1.3 },
  abend: { label: 'Abendrot', az: -36, el: 7, L: [1.26, .74, .50], S: [.52, .43, .68], B: [.55, .39, .49], sky: ['#3b3a86', '#c66a93', '#ffb85e'], sonne: '#ffe08a', wl: ['#ffc98c', '#e8798f', '#6a5798'], fog: ['#f08a6a', .014], nacht: .35, fig: [[1.12, .87, .74], [.91, .79, .91]], bloom: .95, kern: 1.6 },
  blau: { label: 'Blaue Stunde', az: -30, el: 26, L: [.52, .55, .84], S: [.27, .33, .60], B: [.27, .28, .47], sky: ['#0f1a4a', '#3a559f', '#f2a287'], sonne: '#000000', wl: ['#8d8fc6', '#5a69ad', '#232f6d'], fog: ['#5a6cab', .016], nacht: .85, fig: [[.80, .82, 1.04], [.62, .66, .98]], bloom: .9, kern: 0 },
  nacht: { label: 'Nacht', az: 34, el: 40, L: [.44, .57, .90], S: [.165, .22, .44], B: [.14, .16, .31], sky: ['#050a26', '#10255a', '#2b4c88'], sonne: '#000000', wl: ['#4a62a6', '#273a78', '#121d4c'], fog: ['#1c2f63', .014], nacht: 1, fig: [[.72, .80, 1.05], [.50, .56, .90]], bloom: 1.0, kern: 0 },
  grau: { label: 'Bewölkt', az: 20, el: 70, L: [.87, .91, .96], S: [.71, .76, .84], B: [.60, .63, .70], sky: ['#8496ab', '#b4c0cc', '#d7dde2'], sonne: '#000000', wl: ['#dfe5ea', '#b3bfca', '#8b99a9'], fog: ['#c3ccd4', .022], nacht: .25, fig: [[.93, .95, .99], [.90, .93, .99]], bloom: .35, kern: 0, dicht: 1 },
};

/** Gemeinsame Werte aller Kulissen-Materialien */
export const W = {
  uSun: { value: V(.4, .8, .4) }, uL: { value: V(1, 1, 1) }, uS: { value: V(.6, .7, .9) }, uB: { value: V(.6, .6, .7) }, uFogC: { value: V(.8, .9, 1) }, uFog: { value: .01 }, uNacht: { value: 0 }, uT: { value: 0 }, uCam: { value: V() },
  uSM: { value: null }, uSMat: { value: new THREE.Matrix4() }, uSOn: { value: 0 }, uFM: { value: null }, uFMat: { value: new THREE.Matrix4() }, uFOn: { value: 0 },
  uFuss: { value: Array.from({ length: 8 }, () => V4(0, -9, 0, 0)) }, uPL: { value: Array.from({ length: 6 }, () => V4(0, 0, 0, 0)) }, uPC: { value: Array.from({ length: 6 }, () => V()) }, uAtlas: { value: null }, uNass: { value: 0 }, uRaum: { value: V4(0, 0, 0, 0) }, uWind: { value: .3 },
  uSpM: { value: null }, uSpMat: { value: new THREE.Matrix4() }, uSpOn: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uStil: { value: 0 }, uSchnee: { value: 0 }, uImS: { value: V(1, 1, 1) }, uFen: { value: V4(0, 0, 0, 0) },
  ...(globalThis.EIGA_PRO ? { uDim: { value: 0 }, uDimP: { value: V4(0, 0, 0, 1) }, uDimC: { value: V(1, 1, 1) } } : {}), // Verwandlung: der Raum tritt zurueck, das Licht der Figur faellt auf Boden und Waende
};

const GROSS = !!globalThis.EIGA_PRO; // Windows-Fassung: groessere Schattenkarten, weicher Rand
const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+3.7));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
float vor(vec2 p,out vec2 id){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=g+h22(i+g)*.8+.1-f;float l=dot(q,q);if(l<d){d=l;id=i+g;}}return sqrt(d);}`;

/** Licht, Schatten, Lampen und Dunst: gemeinsam fuer Bauten, Laub, Gras und Wasser */
const LICHT = /* glsl */`
#include <packing>
precision highp sampler2DShadow;
uniform vec3 uSun,uL,uS,uB,uFogC,uCam; uniform float uFog,uNacht,uT,uSOn,uFOn,uNass,uSpOn,uStil,uSchnee; uniform sampler2DShadow uSM; uniform sampler2D uFM,uSpM; uniform mat4 uSMat,uFMat,uSpMat; uniform vec4 uFuss[8],uPL[6],uRaum; uniform vec3 uPC[6]; uniform vec4 uFen; uniform vec2 uRes;
float schatten(vec3 w,vec3 n){ float s=1.;
  if(uSOn>.5){ vec4 q=uSMat*vec4(w+n*.035,1.); vec3 p=q.xyz*.5+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.&&p.z<1.){ float o=0.; ${GROSS ? 'float t=1./float(textureSize(uSM,0).x),tw=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; for(int i=0;i<12;i++){ float a=float(i)*2.39996+tw,r=sqrt((float(i)+.5)/12.)*mix(1.,2.1,step(3000.,1./t)); o+=texture(uSM,vec3(p.xy+vec2(cos(a),sin(a))*r*t,p.z-.0010)); } o*=.3333;' : 'const float t=1./2048.; for(int i=0;i<4;i++){ vec2 k=vec2(i<2?-.75:.75,(i==0||i==2)?-.75:.75)*t; o+=texture(uSM,vec3(p.xy+k,p.z-.0012)); }'} vec2 e=min(p.xy,1.-p.xy); s=mix(1.,smoothstep(.2,.8,o*.25),smoothstep(0.,.04,min(e.x,e.y))); } }
  if(uFOn>.5){ vec4 q=uFMat*vec4(w,1.); vec3 p=q.xyz*.5+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.&&p.z<1.){ float o=0.; ${GROSS ? 'float t=1./float(textureSize(uFM,0).x)' : 'const float t=1./1536.'}; for(int i=0;i<4;i++){ vec2 k=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*t*1.2,u=(p.xy+k)/t-.5,f=fract(u),g=(floor(u)+.5)*t; vec4 d=vec4(unpackRGBAToDepth(texture2D(uFM,g)),unpackRGBAToDepth(texture2D(uFM,g+vec2(t,0.))),unpackRGBAToDepth(texture2D(uFM,g+vec2(0.,t))),unpackRGBAToDepth(texture2D(uFM,g+t))); d=step(vec4(p.z-.002),d); o+=mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y); } s=min(s,smoothstep(.2,.8,o*.25)); } }
  return s; }
float kontakt(vec3 w,vec3 n){ float a=1.; if(n.y>.5)for(int i=0;i<8;i++){ vec4 f=uFuss[i]; if(f.w<=0.)continue; vec3 d=w-f.xyz; float h=abs(d.y); if(h>.5)continue; a*=1.-.50*exp(-dot(d.xz,d.xz)/(f.w*f.w))*exp(-h*9.); } return a; }
vec3 lampen(vec3 w,vec3 n){ vec3 c=vec3(0.); for(int i=0;i<6;i++){ float r=uPL[i].w; if(r<=0.)continue; vec3 d=uPL[i].xyz-w; float l=length(d); if(l>r)continue; float a=1.-l/r; c+=uPC[i]*a*a*(.35+.65*clamp(dot(n,d/l)*1.2+.15,0.,1.)); } return c; }
${GROSS ? 'uniform float uDim; uniform vec4 uDimP; uniform vec3 uDimC;' : ''}
vec3 dunst(vec3 c,vec3 w){ ${GROSS ? 'if(uDim>.001){ vec3 q=w-uDimP.xyz; float l=dot(q,q),k=1./(1.+l*.85); c*=1.-uDim*(1.-.35*k); c+=(c*2.2+.06)*uDimC*k*uDim*1.5*uDimP.w; }' : ''} float d=distance(w,uCam); return mix(c,uFogC,(1.-exp(-max(0.,d-6.)*uFog))*.92); }
vec3 fertig(vec3 c){ if(uStil>.5){ float l=dot(c,vec3(.3,.59,.11)); if(uStil<1.5)return vec3(smoothstep(.02,.95,l)); } return c; }`;
export { NOISE, LICHT };

const KV = /* glsl */`
attribute vec3 farb; attribute vec4 mt; attribute vec2 muv; varying vec3 vW,vN,vC; varying vec2 vU; varying vec4 vM; varying float vId;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=farb; vU=muv; vM=mt; vId=mt.x; gl_Position=projectionMatrix*viewMatrix*w; }`;
const KF = /* glsl */`
varying vec3 vW,vN,vC; varying vec2 vU; varying vec4 vM; varying float vId; uniform sampler2D uAtlas;
${NOISE}${LICHT}
float fuge(vec2 u,vec2 g,float b,out vec2 id){ vec2 q=u/g; id=floor(q); vec2 f=abs(fract(q)-.5),e=fwidth(q)*.75; vec2 w=vec2(b)/g; vec2 a=smoothstep(.5-w-e,.5-w+e,f)*clamp(w/max(e,vec2(1e-5)),0.,1.); return max(a.x,a.y); }
void main(){
  vec3 n=normalize(vN),c=vC; float id=floor(vId+.5),em=vM.z,ao=vM.w,gl=0.; vec2 u=vU; float px=max(length(dFdx(u)),length(dFdy(u))),nah=smoothstep(.05,.006,px); vec2 k;
  // gemalte Flaeche: breite, leicht schraege Pinselzuege, in der Ferne ruhig
  float br=fbm(u*vec2(.55,1.6)+vW.y*.2)-.47, br2=ns(u*vec2(3.1,11.))-.5; c*=1.+br*.13+br2*.035*nah;
  if(id==17.){ float a=fbm(vec2(u.x*13.+fbm(u*vec2(3.,.7))*1.6,u.y*.8)),b=fbm(vec2(u.x*31.,u.y*1.7+3.)); c*=.80+.46*a; c*=1.-.40*smoothstep(.47,.37,b)*nah; }
  if(id==1.){ vec2 q=u; float r=floor(q.y/.14); q.x+=h21(vec2(r,3.))*2.; float a=fuge(q,vec2(2.4,.14),.004,k); float g=fbm(q*vec2(2.2,34.)+r*9.); c*=(.90+.20*h21(vec2(r,k.x)))*(1.+(g-.5)*.20*nah); c*=1.-.45*a; }
  else if(id==2.){ c*=1.+(fbm(u*.6)-.5)*.10-.05*vM.y*smoothstep(.55,.75,fbm(u*vec2(2.4,.5)+5.)); }
  else if(id==3.){ float a=fuge(u,vec2(vM.y),.006,k); c*=(.96+.08*h21(k)); c=mix(c,c*.62,a); gl=.45; }
  else if(id==4.){ vec2 q=u; q.x+=.12*mod(floor(q.y/.075),2.); float a=fuge(q,vec2(.24,.075),.005,k); c*=.84+.30*h21(k); c=mix(c,vec3(.78,.74,.70)*.9,a*.75); }
  else if(id==5.){ float s=ns(u*60.); c*=1.+(s-.5)*.16*nah+(fbm(u*.7)-.5)*.16; vec2 z; float cr=abs(fbm(u*.8+3.)-.5); c*=1.-.25*smoothstep(.012,.0,cr)*nah; gl=.12; }
  else if(id==6.){ float s=fbm(u*1.7),q=ns(u*vec2(26.,9.)); c=mix(c*vec3(.80,.86,.78),c*vec3(1.16,1.10,.86),smoothstep(.35,.65,s)); c*=1.+(q-.5)*.18*nah; }
  else if(id==7.){ vec2 q=u; float r=floor(q.x/.11); q.y+=h21(vec2(r,1.))*3.; float a=fuge(q,vec2(.11,1.8),.0025,k); c*=(.92+.15*h21(k))*(1.+(fbm(q*vec2(40.,2.))-.5)*.12*nah); c*=1.-.38*a; gl=.55; }
  else if(id==8.){ float g=ns(u*vec2(4.,190.)); c*=1.+(g-.5)*.14*nah; }
  else if(id==9.){ float s=fbm(u*vec2(1.2,3.6)); c*=1.+(s-.5)*.18+(ns(u*70.)-.5)*.10*nah; }
  else if(id==10.){ vec2 z; float d=vor(u*vM.y,z); c*=.82+.34*h21(z); c*=1.-.45*smoothstep(.42,.62,d); }
  else if(id==11.){ vec2 q=u/vec2(.24,.20); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float w=1.-abs(f.x*2.-1.); c*=.72+.42*smoothstep(0.,.7,w)*smoothstep(1.,.25,f.y); c*=.92+.16*h21(floor(q)); gl=.25; }
  else if(id==12.){ vec4 t=texture2D(uAtlas,u); if(t.a<.35)discard; c=t.rgb*vC; }
  else if(id==13.){ vec2 q=u/vec2(1.5,3.),f=fract(q),i=floor(q); vec2 e=fwidth(q); float w=smoothstep(.14-e.x,.14+e.x,f.x)*smoothstep(.86+e.x,.86-e.x,f.x)*smoothstep(.26-e.y,.26+e.y,f.y)*smoothstep(.84+e.y,.84-e.y,f.y); float an=step(1.-vM.y*uNacht,h21(i+floor(vC.xy*91.))); vec3 gc=mix(mix(vec3(.30,.44,.60),vec3(.74,.88,.98),smoothstep(.1,.9,f.y+h21(i)*.4)),vec3(.07,.10,.20),uNacht); c=mix(c,gc,w*.92); em=max(em,w*an); vec3 lt=mix(vec3(1.,.80,.46),vec3(.86,.94,1.),step(.72,h21(i+9.))); c=mix(c,lt*(.70+.34*h21(i+2.)),w*an); }
  else if(id==14.){ float r=fract(u.x/.09); c*=.80+.30*smoothstep(0.,.5,r)*smoothstep(1.,.5,r); }
  else if(id==15.){ vec2 q=u; float a=fuge(q,vec2(1.8,.9),.012,k); c*=.93+.12*h21(k); c*=1.-.35*a; c*=1.-.12*smoothstep(.5,.8,fbm(q*vec2(3.,.5))); }
  else if(id==16.){ float a=fuge(u,vec2(vM.y,vM.y),.010,k); c*=(.94+.12*h21(k))*(1.+(fbm(u*3.)-.5)*.16); c*=1.-.40*a; gl=.10; }
  if(uSchnee>.01){ float s=smoothstep(.35,.75,n.y+fbm(vW.xz*1.6)*.35-.18)*uSchnee; c=mix(c,vec3(.95,.97,1.),s); }
  float nl=dot(n,uSun),li=smoothstep(-.03,.10,nl)*(.72+.28*smoothstep(.0,.7,nl)); float sh=schatten(vW,n); li*=sh;
  if(uRaum.z>uRaum.x){ vec2 e=min(vW.xz-uRaum.xy,uRaum.zw-vW.xz); float m=min(e.x,e.y); ao*=1.-.34*exp(-max(m,0.)*2.4)*step(.5,n.y); ao*=1.-.20*exp(-max(m,0.)*3.)*step(n.y,-.5); }
  ao*=kontakt(vW,n); vec3 am=mix(uB,uS,n.y*.5+.5); am*=mix(vec3(.62,.60,.72),vec3(1.),ao); if(uFen.w>0.){ float df=max(dot(vW.xz,uFen.xy)-uFen.z,0.); am*=mix(1.,mix(.80,1.20,exp(-df*.30)),uFen.w); } vec3 lp=lampen(vW,n);
  vec3 o=c*(mix(am,uL*mix(.86,1.,ao),li)+lp*uNacht*1.15);
  vec3 vd=normalize(uCam-vW); float fr=pow(1.-max(dot(n,vd),0.),3.);
  gl=max(gl,uNass*step(.6,n.y)*(.55+.45*smoothstep(.45,.6,fbm(vW.xz*.55))));
  if(gl>.01){ if(uSpOn>.5&&n.y>.7){ vec4 sq=uSpMat*vec4(vW,1.); vec2 sp=sq.xy/sq.w*.5+.5; vec3 a=vec3(0.); for(int i=0;i<7;i++){ float t=float(i)-3.; a+=texture2D(uSpM,vec2(sp.x+t*.0016+(ns(u*9.)-.5)*.006,sp.y+t*.006*(1.+ns(u*vec2(30.,3.))))).rgb; } a/=7.; o=mix(o,a,gl*(.22+.62*fr)*(1.-.4*li)); } else o+=uL*gl*(fr*.30+pow(max(dot(n,normalize(vd+uSun)),0.),60.)*sh*.8)*(1.-uNacht*.6); }
  float gn=em*max(uNacht,step(1.5,em)); o=mix(o,c*(1.05+.5*gn),clamp(gn,0.,1.));
  gl_FragColor=vec4(fertig(dunst(o,vW)),1.); }`;
/** Kulissen-Material: eines fuer alle Bauten */
export const kulMat = () => new THREE.ShaderMaterial({ vertexShader: KV, fragmentShader: KF, uniforms: W, side: THREE.FrontSide });

// ---------- Laub und Gras
const LV = /* glsl */`
attribute vec4 ort; attribute vec4 dreh; attribute vec3 ton; varying vec2 vU; varying vec3 vN,vW,vT; varying float vH; uniform float uT,uWind; uniform vec3 uCam;
#include <common>
void main(){ vec3 c=ort.xyz; float s=ort.w; vec3 f=normalize((isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):uCam-c)); vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float a=dreh.w+sin(uT*1.1+c.x*1.7+c.z)*.10*uWind; vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; vec3 w=c+(r*p.x+u*p.y)*s; w+=vec3(sin(uT*1.6+c.x*.9+c.y*.7),.4*sin(uT*2.3+c.z*1.3),cos(uT*1.3+c.z*.8))*.045*uWind*(.4+uWind); vW=w; vU=uv; vN=normalize(dreh.xyz+(r*p.x+u*p.y)*.55); vT=ton; vH=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const LF = /* glsl */`
varying vec2 vU; varying vec3 vN,vW,vT; varying float vH; uniform sampler2D uBlatt; uniform vec3 uC0,uC1,uC2;
${NOISE}${LICHT}
void main(){ float a=texture2D(uBlatt,vU).a; if(a<.42)discard; vec3 n=normalize(vN); float sh=schatten(vW,n*2.); float nl=dot(n,uSun)*.5+.5; float l=nl*.80+n.y*.12+(vT.x-.5)*.34+(texture2D(uBlatt,vU).r-.5)*.30; l*=mix(.62,1.,sh); vec3 c=mix(uC0,uC1,smoothstep(.36,.46,l)); c=mix(c,uC2,smoothstep(.66,.76,l)); c*=.93+.14*vT.y; float li=smoothstep(.30,.75,l)*sh; vec3 am=mix(uB,uS,n.y*.5+.5); am=mix(am,vec3(dot(am,vec3(.3,.59,.11)))*vec3(1.16,1.06,1.10),.55*(1.-uNacht)); vec3 o=c*(mix(am,uL,li)+lampen(vW,n)*uNacht); o+=uL*c*pow(max(dot(-normalize(uCam-vW),uSun),0.),4.)*.35*sh; if(uSchnee>.01)o=mix(o,mix(uS,uL,li)*.97,smoothstep(.2,.7,n.y)*uSchnee*.85); gl_FragColor=vec4(fertig(dunst(o,vW)),1.); }`;
const blattT = {};
/** Blattbueschel als Schablone: viele kleine Blaetter, Helligkeit im Rotkanal */
function blatt(k) {
  if (blattT[k]) return blattT[k]; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.translate(S / 2, S / 2); const n = k === 'nadel' ? 90 : k === 'bluete' ? 105 : 82; if (k === 'wolke') { for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * S * .28, z = S * (.09 + r() * .10), v = Math.round(150 + 70 * r()); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(Math.cos(a) * q, Math.sin(a) * q * .8, z, 0, 7); g.fill(); } } else
  for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * S * .40, x = Math.cos(a) * q, y = Math.sin(a) * q * .86, z = S * (k === 'bluete' ? .040 : .052) * (.7 + r() * .6), v = Math.round(90 + 150 * (1 - q / S / .6) * r() + 25); g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); if (k === 'bluete') for (let j = 0; j < 5; j++) { const w = j * 1.2566; g.moveTo(0, 0); g.ellipse(Math.cos(w) * z * .55, Math.sin(w) * z * .55, z * .52, z * .40, w, 0, 7); } else if (k === 'nadel') { g.ellipse(0, 0, z * 1.5, z * .26, 0, 0, 7); } else { g.moveTo(-z, 0); g.quadraticCurveTo(0, -z * .78, z, 0); g.quadraticCurveTo(0, z * .78, -z, 0); } g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; return (blattT[k] = t);
}
/** L: Liste [x,y,z,Groesse, nx,ny,nz], farben: dunkel, mittel, hell */
const LTIEFE = (u) => new THREE.ShaderMaterial({ vertexShader: LV, fragmentShader: 'varying vec2 vU;uniform sampler2D uBlatt;void main(){if(texture2D(uBlatt,vU).a<.5)discard;gl_FragColor=vec4(1.);}', uniforms: u, side: THREE.DoubleSide, colorWrite: false });
export function laub(L, farben, art = 'laub') {
  const n = L.length, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), t = new Float32Array(n * 3); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  L.forEach((q, i) => { a.set(q.slice(0, 4), i * 4); b.set([q[4], q[5], q[6], (i * 2.399) % 6.283], i * 4); t.set([(i * .618) % 1, (i * .755) % 1, 0], i * 3); }); g.setAttribute('ort', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('dreh', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('ton', new THREE.InstancedBufferAttribute(t, 3)); g.instanceCount = n;
  const [c0, c1, c2] = farben.map((h) => V(...F(h))); const u = { ...W, uBlatt: { value: blatt(art) }, uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 } }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: LV, fragmentShader: LF, uniforms: u, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData = { laub: u, tiefe: LTIEFE(u) }; return m;
}
const GV = /* glsl */`
attribute vec4 ort; attribute vec3 ton; varying vec3 vW,vT; varying float vH; uniform float uT,uWind; uniform vec3 uCam; uniform vec4 uFuss[8];
void main(){ float h=position.y; vec3 c=ort.xyz; float a=ton.x*6.283; vec3 r=vec3(cos(a),0.,sin(a)); float gr=sin(dot(c.xz,vec2(.42,.31))-uT*1.9)*.5+.5; float bw=(.10+.42*uWind*(.35+.65*gr))*h*h*ort.w; vec3 w=c+r*position.x*(.9+.5*ton.y)+vec3(-r.z,0.,r.x)*position.z+vec3(0.,h*ort.w,0.)+vec3(bw,-bw*.35*h,bw*.4)+vec3(sin(uT*3.7+ton.x*40.),0.,cos(uT*3.1+ton.y*40.))*.02*h*uWind; for(int i=0;i<8;i++){ if(uFuss[i].w<=0.)continue; vec2 d=w.xz-uFuss[i].xz; float l=length(d); if(l<.22&&abs(uFuss[i].y-c.y)<.25){ w.xz+=d/max(l,.01)*(.22-l)*h; w.y-=(.22-l)*1.6*h*ort.w; } } vW=w; vT=ton; vH=h; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const GF = /* glsl */`
varying vec3 vW,vT; varying float vH; uniform vec3 uC0,uC1,uC2; uniform float uWind;
${NOISE}${LICHT}
void main(){ float sh=schatten(vW,vec3(0.,1.,0.)); float gr=sin(dot(vW.xz,vec2(.42,.31))-uT*1.9)*.5+.5; vec3 c=mix(mix(uC0,uC1,.45),uC1,smoothstep(.0,.6,vH)); c=mix(c,uC2,smoothstep(.45,1.,vH)*(.35+.65*gr*min(1.,uWind*2.))); c*=.88+.24*vT.y; vec3 o=c*(mix(uS,uL,sh*(.70+.30*vH))+lampen(vW,vec3(0.,1.,0.))*uNacht); o+=uL*c*pow(max(dot(-normalize(uCam-vW),uSun),0.),3.)*.4*sh*vH; if(uSchnee>.01)o=mix(o,mix(uS,uL,sh)*.97,vH*uSchnee*.8); gl_FragColor=vec4(fertig(dunst(o*mix(.88,1.,vH),vW)),1.); }`;
/** L: Liste [x,y,z,Hoehe] */
export function gras(L, farben, breit = .012) {
  const n = L.length, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), t = new Float32Array(n * 3), b = breit; const GP = [], GI = []; for (const [x, k, z] of [[0, 1, 0], [-.075, .78, .05], [.07, .70, -.045], [.02, .58, .08]]) { const o = GP.length / 3, y = k, c = x * .9; GP.push(x - b, 0, z, x + b, 0, z, x + c * .3 - b * .74, y * .5, z, x + c * .3 + b * .74, y * .5, z, x + c, y, z); GI.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4); } g.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3)); g.setIndex(GI); L.forEach((q, i) => { a.set(q, i * 4); t.set([(i * .618) % 1, (i * .755) % 1, 0], i * 3); }); g.setAttribute('ort', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('ton', new THREE.InstancedBufferAttribute(t, 3)); g.instanceCount = n;
  const [c0, c1, c2] = farben.map((h) => V(...F(h))), u = { ...W, uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 } }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GV, fragmentShader: GF, uniforms: u, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.keinSchatten = 1; return m;
}
// ---------- Wasser
export function wasser(geo, o = {}) {
  const u = { ...W, uTief: { value: V(...F(o.tief || '#1f6fa8')) }, uFlach: { value: V(...F(o.flach || '#5fd0d6')) }, uHor: { value: V(1, 1, 1) }, uUfer: { value: V4(...(o.ufer || [0, 0, 0, 0])) }, uWel: { value: o.wellen ?? 1 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: /* glsl */`
varying vec3 vW; uniform vec3 uTief,uFlach,uHor; uniform vec4 uUfer; uniform float uWel;
${NOISE}${LICHT}
void main(){ vec2 p=vW.xz; float d=distance(vW,uCam),f=exp(-d*.018); vec2 q=p*vec2(.55,1.3)+vec2(uT*.10,uT*.22)*uWel; float a=fbm(q),b=fbm(p*vec2(1.7,3.6)-vec2(uT*.25,uT*.12)*uWel+a*2.); vec3 n=normalize(vec3((a-.47)*.9*f,1.,(b-.47)*1.1*f)); vec3 v=normalize(uCam-vW); float fr=pow(1.-max(dot(vec3(0.,1.,0.),v),0.),3.);
  float uf=uUfer.w>.5?clamp((uUfer.x*p.x+uUfer.y*p.y-uUfer.z)*.12,0.,1.):1.; vec3 c=mix(uFlach,uTief,smoothstep(.0,.9,uf*.8+(b-.5)*.5)); float sh=schatten(vW,vec3(0.,1.,0.)); c*=mix(uS,uL,sh*.75+.12); float wa=clamp((uL.x-uL.z)*.9,0.,.6)+uNacht*.1; c=mix(c,uHor*mix(.92,1.06,a)*mix(1.,.96,wa),max(fr*.72,wa*(.45+.55*fr))); c+=uL*.10*smoothstep(.56,.60,b)*f; 
  if(uSpOn>.5){ vec4 sq=uSpMat*vec4(vW,1.); vec3 r=texture2D(uSpM,sq.xy/sq.w*.5+.5+n.xz*.045).rgb; c=mix(c,r,.25+.45*fr); }
  vec3 h=normalize(v+uSun); float gz=pow(max(dot(n,h),0.),140.); c+=uL*step(.42,gz*1.6+ns(p*14.+uT*2.)*.22)*(1.-uNacht*.4)*.9*sh;
  if(uUfer.w>.5){ float s=uUfer.x*p.x+uUfer.y*p.y-uUfer.z,w=sin(uT*.55)*.45; float e=s-w-(fbm(p*1.3+uT*.12)-.5)*1.1; float sa=smoothstep(.55,.0,e)*step(-.05,e); float bk=smoothstep(.10,.0,abs(fract((s-uT*.35)*.16+(fbm(p*.8)-.5)*.5)-.5))*smoothstep(7.,1.,s); c=mix(c,vec3(1.)*mix(uS,uL,.8),max(sa*.92,bk*.55*step(.45,ns(p*vec2(3.,5.))))); if(e<-.05)discard; }
  gl_FragColor=vec4(fertig(dunst(c+lampen(vW,n)*uNacht*.5,vW)),1.); }` })); m.frustumCulled = false; m.userData.wasser = u; m.userData.keinSchatten = 1; return m;
}

// ---------- Spiegel: zeigt das Bild der gespiegelten Kamera (buehne.js, glas()), ohne Bild ein ruhiges Silber
export function spiegelglas(w, h) {
  const u = { uM: { value: null }, uMM: { value: new THREE.Matrix4() }, uAn: { value: 0 }, uL: W.uL, uS: W.uS, uCam: W.uCam, uR: { value: new THREE.Vector2(w, h) }, ...(globalThis.EIGA_PRO ? { uWel: { value: 0 }, uWt: { value: 0 } } : {}) }; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vU;varying vec3 vW;uniform sampler2D uM;uniform mat4 uMM;uniform float uAn${globalThis.EIGA_PRO ? ',uWel,uWt' : ''};uniform vec3 uL,uS,uCam;uniform vec2 uR;
void main(){vec2 q=vU*uR,e=min(q,uR-q);float r=min(e.x,e.y),t=q.y*.55+q.x+dot(vW-uCam,vec3(.22,.05,.22));vec3 s=mix(uS,uL,.45)*mix(vec3(.72,.82,.90),vec3(.93,.97,1.),vU.y);vec3 c=s;if(uAn>.5){vec4 p=uMM*vec4(vW,1.);${globalThis.EIGA_PRO ? 'vec2 wo=q-uR*vec2(.5,.74);float wr=length(wo),wv=sin(wr*24.-uWt*6.5)*exp(-wr*.9)*uWel;p.xy+=wo/(wr+.05)*wv*.050*p.w;' : ''}c=texture2D(uM,p.xy/p.w*.5+.5).rgb*vec3(.965,.985,.99)+.012;${globalThis.EIGA_PRO ? 'c+=uWel*(.10+.30*smoothstep(.55,1.,sin(wr*24.-uWt*6.5))*exp(-wr*1.1)+.35*smoothstep(.10,.0,r))*vec3(.62,.84,1.);' : ''}}float g=smoothstep(.0,.02,sin(t*3.1)-.93)+.6*smoothstep(.0,.02,sin(t*3.1-.42)-.965);c+=g*.055*mix(uL,vec3(1.),.4);c=mix(c*.80+.10*uL,c,smoothstep(.012,.016,r));gl_FragColor=vec4(c,1.);}` })); m.userData = { glas: u, keinSchatten: 1 }; return m;
}

// ---------- Lichtschein (addiert): Sonnenbahnen, Lampenhoefe
export function schein(geo, farb = '#ffffff', k = 1, art = 0) {
  const u = { uT: W.uT, uNacht: W.uNacht, uF: { value: V(...F(farb)) }, uK: { value: k }, uCam: W.uCam }; const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: art === 1 ? 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);vec4 w=vec4(c.xyz+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*s,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}' : 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: art === 1 ? 'varying vec2 vU;varying vec3 vW;uniform vec3 uF;uniform float uK;void main(){float r=length(vU*2.-1.);if(r>1.)discard;float a=pow(1.-r,2.4)*uK;gl_FragColor=vec4(uF*a,0.);}' : `varying vec2 vU;varying vec3 vW;uniform vec3 uF,uCam;uniform float uK,uT;${NOISE}\nvoid main(){float s=smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x),l=smoothstep(0.,.10,vU.y)*pow(1.-vU.y,1.3);float b=.55+.45*ns(vec2(vU.x*7.+uT*.05,3.))*1.4;float d=smoothstep(.2,1.2,distance(vW,uCam));gl_FragColor=vec4(uF*s*l*b*uK*d,0.);}` })); m.frustumCulled = false; m.renderOrder = 20; m.userData = { keinSchatten: 1, schein: u, spiegelt: 0 }; return m;
}

// ---------- Himmel
const WOLKE = /* glsl */`precision highp float; varying vec2 vU; uniform vec3 uH,uM,uD; uniform vec2 uSo; uniform float uDicht,uSeed;
float h1(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float wo(vec2 p,float per){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=i+g;c.x=mod(c.x,per);float a=h1(c+uSeed),b=h1(c+a*7.+1.3);vec2 q=g+vec2(a,b)-f;d=min(d,dot(q,q));}return 1.-sqrt(d);}
float n1(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  #define G(a,b) h1(vec2(mod(i.x+a,per),i.y+b)+uSeed)
  return mix(mix(G(0.,0.),G(1.,0.),f.x),mix(G(0.,1.),G(1.,1.),f.x),f.y);}
// Haufenwolke: Schicht aus Kugeln, je Zelle eine; liefert (Rand, Normale)
float ball(vec2 u,float s,float o,float base,float top,out vec3 N){ float best=-1.; N=vec3(0.,0.,1.); vec2 p=vec2((u.x+o)*s,u.y*s); vec2 i=floor(p); for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ vec2 c=i+vec2(x,y); vec2 k=vec2(mod(c.x,s),c.y); float a=h1(k+uSeed),b=h1(k+a*7.+1.3),e=h1(k+b*3.+4.1); vec2 m=c+vec2(a,b); float cx=m.x/s-o,cy=m.y/s; float x0=cx+o; float t=n1(vec2(x0*5.,o*9.),5.)*.50+n1(vec2(x0*11.,o*5.),11.)*.32+n1(vec2(x0*23.,o*3.),23.)*.18; t=smoothstep(.36,.74,t); float h=base+(top-base)*t*t; if(cy>h||cy<base-.03)continue; float r=(.62+.62*e)*mix(1.,.62,(cy-base)/max(h-base,.01)); vec2 d=(p-m)/r; float q=1.-dot(d,d); if(q<=0.)continue; float z=sqrt(q)*r+(base-cy)*s*.10+e*.35; if(z>best){ best=z; N=normalize(vec3(d,sqrt(q)*.9)); } } return best; }
void lage(inout vec4 A,vec2 u,float s,float o,float base,float top,float el){ vec2 w=vec2(n1(u*vec2(s*3.,s*3.)+2.,s*3.),n1(u*vec2(s*3.,s*3.)+9.,s*3.))-.5; vec2 v=vec2(n1(u*vec2(s*8.,s*8.)+2.,s*8.),n1(u*vec2(s*8.,s*8.)+9.,s*8.))-.5; vec2 p=u+(w*.34+v*.17)/s; vec3 N,N2; float b=ball(p,s,o,base,top,N); if(b<=0.)return; float b2=ball(p+v*.05/s,s*2.,o+.31,base,top*.97,N2); if(b2>0.)N=normalize(N+N2*.55);
  vec2 so=vec2(uSo.x-u.x,uSo.y-el); so.x-=floor(so.x+.5); vec3 l=normalize(vec3(sin(so.x*6.28318)*1.05,.62+so.y*.5,.38)); float li=dot(N,l); float hh=clamp((el-base)/max(top-base,.02),0.,1.); li+=hh*.50-.36+(w.x+v.y)*.30-smoothstep(.55,1.6,b)*.10; vec3 c=mix(uD,uM,smoothstep(-.34,.14,li)); c=mix(c,uH,smoothstep(.30,.44,li)); c=mix(c,mix(uM,uH,.45),smoothstep(base+.035,base-.015,el)*.75); c=mix(c,uH,smoothstep(.30,.0,length(so))*.5*smoothstep(.35,.0,b)); float al=smoothstep(.0,.10,b)*smoothstep(-.012,.045,el-base+.02+(w.y)*.03); float na=al+A.a*(1.-al); A=vec4((c*al+A.rgb*A.a*(1.-al))/max(na,1e-4),na); }
void main(){ vec4 A=vec4(uH,0.); float el=vU.y*vU.y; vec2 u=vec2(vU.x,el*.42);
  { vec2 p=vec2(vU.x*6.,el*20.); float q=n1(p+vec2(n1(p*2.,12.)*1.6,0.),6.)*.5+n1(p*vec2(3.,2.6)+4.,18.)*.3+n1(p*vec2(9.,3.),54.)*.2; float a=smoothstep(.50,.84,q)*smoothstep(.22,.42,el)*.60; if(uDicht>.9)a=max(a,smoothstep(.02,.3,el)*.92*(.75+.5*(q-.4))); vec3 c=mix(uM,uH,smoothstep(.4,.7,q)); A=vec4(uDicht>.9?mix(uD,c,smoothstep(.25,.75,q)):c,a); }
  float k=1.+uDicht*.5; lage(A,u,34.,.11,.030,.030+.048*k,el*.42); lage(A,u,22.,.43,.020,.020+.088*k,el*.42); lage(A,u,30.,.77,.010,.010+.050*k,el*.42); lage(A,u,48.,.21,.004,.004+.026*k,el*.42);
  gl_FragColor=A; }`;
const HF = /* glsl */`varying vec3 vP; uniform vec3 uZ,uMi,uHo,uSo,uSoC,uMo; uniform float uNa,uT,uKern,uDr,uStil,uBoden; uniform sampler2D uWo; uniform vec3 uFogC; ${GROSS ? 'uniform float uDim;' : ''}
${NOISE}
void main(){ vec3 d=normalize(vP); float el=asin(clamp(d.y,-1.,1.))/1.5708,az=atan(d.x,d.z)/6.28318; float e=max(el,0.); vec3 c=mix(uHo,uMi,smoothstep(.0,.20,e)); c=mix(c,uZ,smoothstep(.10,.62,e)); 
  float s=max(dot(d,uSo),0.); vec3 sd=normalize(vec3(uSo.x,0.,uSo.z)); float hz=max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),sd),0.); c+=uSoC*(pow(s,5.)*.16+pow(s,40.)*.26+pow(hz,3.)*exp(-e*9.)*.16)*min(uKern,1.4);
  if(uNa>.3){ vec2 g=vec2(az*260.,el*105.); vec2 id=floor(g),f=fract(g)-.5; float h=h21(id); float r=h21(id+4.)*.7; vec2 o=(h22(id)-.5)*.6; float st=smoothstep(.13+.16*step(.985,h),.0,length((f-o)*vec2(max(.15,cos(el*1.5708)),1.)))*step(.86,h)*(.45+.55*sin(uT*(1.+r*3.)+h*60.)*.5+.35); float mw=smoothstep(.42,.75,fbm(d.xz*3.1+d.y*vec2(2.,4.)))*smoothstep(.55,.0,abs(dot(d,normalize(vec3(.55,.30,-.62))))); c+=vec3(.85,.92,1.)*st*smoothstep(.02,.25,e)*(uNa-.3)*1.5; c+=vec3(.16,.18,.34)*mw*(uNa-.3)*.9; }
  if(uMo.y>0.){ float m=dot(d,uMo); vec3 a=normalize(cross(vec3(0.,1.,0.),uMo)),b=cross(uMo,a); vec2 q=vec2(dot(d,a),dot(d,b))/.040; float r=length(q); c+=vec3(.55,.66,.95)*(pow(max(m,0.),220.)*.34+pow(max(m,0.),14.)*.10); if(m>0.){ float di=smoothstep(1.02,.97,r); vec3 mc=mix(vec3(1.,.98,.90),vec3(.86,.88,.90),smoothstep(.42,.60,fbm(q*1.7+3.))*.8); c=mix(c,mc,di); } }
  vec4 w=texture2D(uWo,vec2(fract(az+uDr),sqrt(e))); c=mix(c,w.rgb,w.a*step(0.,el));
  if(uKern>0.){ float k=smoothstep(.99955,.99972,s); c=mix(c,vec3(1.,.99,.94),k*(1.-w.a*.7)); }
  ${GROSS ? 'c*=1.-uDim*.9;' : ''} c=mix(c,uFogC${GROSS ? '*(1.-uDim*.9)' : ''},smoothstep(.060,.0,el)); if(el<0.)c=mix(uFogC,uFogC*.86,smoothstep(0.,-.4,el));
  c+=(h21(gl_FragCoord.xy)-.5)/190.; if(uStil>.5)c=vec3(smoothstep(.02,.95,dot(c,vec3(.3,.59,.11)))); gl_FragColor=vec4(c,1.); }`;

export class Himmel {
  constructor(r) {
    this.r = r; this.rt = new THREE.WebGLRenderTarget(2048, 768, { depthBuffer: false, generateMipmaps: false }); this.rt.texture.wrapS = THREE.RepeatWrapping;
    this.wu = { uH: { value: V() }, uM: { value: V() }, uD: { value: V() }, uSo: { value: new THREE.Vector2() }, uDicht: { value: 0 }, uSeed: { value: 0 } }; const q = new THREE.PlaneGeometry(2, 2); this.ws = new THREE.Scene(); const wm = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: this.wu, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: WOLKE, depthTest: false, depthWrite: false })); wm.frustumCulled = false; this.ws.add(wm); this.wc = new THREE.Camera();
    this.u = { uZ: { value: V() }, uMi: { value: V() }, uHo: { value: V() }, uSo: { value: V(0, 1, 0) }, uSoC: { value: V() }, uMo: { value: V(0, -1, 0) }, uNa: W.uNacht, uT: W.uT, uKern: { value: 1 }, uDr: { value: 0 }, uWo: { value: this.rt.texture }, uFogC: W.uFogC, uStil: W.uStil, ...(GROSS ? { uDim: W.uDim } : {}) };
    this.m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);gl_Position=p.xyww;}', fragmentShader: HF })); this.m.frustumCulled = false; this.m.renderOrder = -10; this.m.userData.keinSchatten = 1; this.key = '';
  }
  /** Himmel zu einer Tageszeit malen; saat waehlt andere Wolken */
  set(z, saat = 0, az = z.az, wolken = 1) {
    const u = this.u, [a, b, c] = z.sky.map(F); u.uZ.value.set(...a); u.uMi.value.set(...b); u.uHo.value.set(...c); u.uKern.value = z.kern; u.uSoC.value.set(...F(z.sonne)); const A = az * D, E = z.el * D; const d = V(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)); u.uSo.value.copy(d); if (z.nacht > .9) u.uMo.value.copy(d); else u.uMo.value.set(0, -1, 0);
    const key = [z.label, saat, az, wolken].join(); if (key === this.key) return; this.key = key; const w = this.wu; w.uH.value.set(...F(z.wl[0])); w.uM.value.set(...F(z.wl[1])); w.uD.value.set(...F(z.wl[2])); w.uSo.value.set(((A / (Math.PI * 2)) % 1 + 1) % 1, z.el / 90); w.uDicht.value = z.dicht ? 1 : (wolken - 1) * .5; w.uSeed.value = saat * 1.37; const t = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); if (wolken > 0) this.r.render(this.ws, this.wc); this.r.setRenderTarget(t);
  }
}
/** Werte einer Tageszeit in die Kulissen uebernehmen */
export function zeitSetzen(z, az = z.az) { const A = az * D, E = z.el * D; W.uSun.value.set(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)); W.uL.value.set(...z.L); W.uS.value.set(...z.S); W.uB.value.set(...z.B); W.uFogC.value.set(...F(z.fog[0])); W.uFog.value = z.fog[1]; W.uNacht.value = z.nacht; const m = [0, 1, 2].map((i) => 1 + (z.S[i] / z.L[i] / Math.max(...z.S.map((q, j) => q / z.L[j])) * .94 - 1) * .54); W.uImS.value.set(...m); }
