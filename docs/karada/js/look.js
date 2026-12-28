// Materialien: ein Cel-Shader mit Varianten fuer Haut, Gesicht, Stoff, Haar, Augen und Konturlinien.
// Farben werden direkt in Anzeigewerten gerechnet (wie Farben auf einer Animationsfolie).
import * as THREE from './three.module.min.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GROSS = !!globalThis.EIGA_PRO; // Windows-Fassung: Schattenkarten in jeder Groesse
export const U = { // gemeinsam fuer alle Materialien
  uLight: { value: V3(.4, .7, .6) }, uRimDir: { value: V3(-1, .3, -.6) }, uCam: { value: V3() }, uTime: { value: 0 },
  uShMap: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShOn: { value: 1 },
  uStyle: { value: 0 }, // 0 Anime, 1 Figur, 2 Manga, 3 Skizze
  uPx: { value: 1 }, uSoft: { value: .035 }, uTint: { value: V3(1, 1, 1) }, uShTint: { value: V3(1, 1, 1) }, uRim: { value: 1 }, uHell: { value: 0 }, uGL: { value: new THREE.Vector4(0, 0, 0, 0) }, // Gesichtslicht: eigene Richtung fuers Gesicht (w = 1), damit es nie im Halblicht haengt
  uZ2: { value: 0 }, /* „3D in 2D“: 1 = Figuren ganz flach koloriert */
  uLineW: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
  // Kleiderschnitt: siehe wear.js
  uTopOn: { value: 1 }, uTA: { value: new THREE.Vector4() }, uTB: { value: new THREE.Vector4() }, uBotOn: { value: 1 }, uBA: { value: new THREE.Vector4() }, uShoe: { value: 0 }, uNeck: { value: 0 }, uRand: { value: V3() }, uPony: { value: V3() }, uVorn: { value: V3() }, uNA: { value: new THREE.Vector4() },
  uJ: { value: Array.from({ length: 7 }, () => V3()) }, uHem: { value: Array.from({ length: 5 }, () => V3()) }, uWind: { value: new THREE.Vector4() }, // Physik
  uFA: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFL: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFT: { value: new THREE.Vector4() }, uFK: { value: new THREE.Vector2(.01, .5) }, // Muskelspiel
  uBendA: { value: new THREE.Vector4() }, uBendB: { value: new THREE.Vector4() }, // Beugung fuer die Falten: Ellenbogen und Knie (links, rechts), gehobene Arme und gebeugte Huefte
  uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, uWaveK: { value: 0 }, // Verwandlung: Hoehe der Welle, Staerke, Bereich unten und oben; K: 0 alles, 1 nur Kleidung, 2 nur Haare
  ...(GROSS ? { uMo: { value: 0 }, uWA: { value: new THREE.Vector4() }, uWB: { value: new THREE.Vector4() }, uWC: { value: new THREE.Vector3(1, 1, 1) }, uKH: { value: new THREE.Vector4(0, 0, 0, 0) }, uKHy: { value: new THREE.Vector2() } /* Kopfhaut in Haarfarbe, solange die neue Frisur waechst: Farbe, Staerke; Hoehe und Tiefe des Kopfgelenks */, uWK: { value: 0 } /* Verwandlungswelle: Weg ueber den Koerper; Stand, Breite, Staerke, Muster; Farbe; Kopf */, uBett: { value: new THREE.Vector4(0, 0, 0, 0) } /* unter der Bettdecke wird nichts gezeichnet: x von, x bis, ab z, ab Hoehe */, uFront: { value: new THREE.Vector4(0, 0, 0, 0) } /* Lichtkante beim Kleiderwechsel: Hoehe, Seite (1 darunter, -1 darueber sichtbar), Leuchten */ } : {}), // fliessende Verwandlung: Anteil der zweiten Figur in den Bildern
  uPick: { value: new THREE.Vector4(0, 0, 0, 0) }, // Hervorhebung: Weltposition + Staerke
};
/** Werte, die zu genau einer Figur gehoeren. Stehen mehrere Figuren im Bild (Filmstudio), bekommt jede weitere ihren eigenen Satz */
const JE = [...(GROSS ? ['uMo', 'uKH', 'uKHy', 'uFront', 'uBett', 'uWA', 'uWB', 'uWC', 'uWK'] : []), 'uTopOn', 'uTA', 'uTB', 'uBotOn', 'uBA', 'uShoe', 'uNeck', 'uRand', 'uPony', 'uVorn', 'uNA', 'uJ', 'uHem', 'uWind', 'uFA', 'uFL', 'uFT', 'uFK', 'uBendA', 'uBendB', 'uWave', 'uWaveK', 'uPick', 'uTint', 'uShTint', 'uRim', 'uHell', 'uGL', 'uLight', 'uRimDir', 'uShOn'], kopie = (v) => (Array.isArray(v) ? v.map(kopie) : v?.clone ? v.clone() : v);
export const eigen = (mehr) => ({ ...U, ...Object.fromEntries(JE.map((k) => [k, { value: kopie(U[k].value) }])), ...(mehr === true ? {} : mehr) });
let satz = U; /** Neue Materialien gehoeren ab jetzt zu diesem Satz; liefert den vorigen */ export const setU = (u) => { const a = satz; satz = u; return a; };

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 zone; attribute float def; attribute vec3 soft,hem; uniform vec3 uJ[7],uHem[5]; uniform vec4 uWind; uniform float uTime;
#ifdef FACE
attribute vec3 sph;
#endif
#ifdef SHOE
attribute vec3 rest;
#endif
#ifdef STUECK
attribute vec4 teil; varying vec4 vTeil;
#endif
#if defined(SKIN)||(defined(CLOTH)&&!defined(SHEET)&&!defined(FORM))
#define FLEX
attribute vec4 flx; uniform vec4 uFA[2],uFL[2],uFT; uniform vec2 uFK;
#endif
#ifdef SKIN
CUTGLSL
#endif
#ifdef HAIR
attribute float mat; varying float vMat; varying float vHy;
#endif
#ifdef MORPH
uniform float uMo;
#if defined(FACE)||defined(PUSH)
attribute vec2 uvb; varying vec2 vUa,vUb;
#endif
#endif
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
#ifdef SKIN
attribute float naht; varying float vNaht;
#endif
uniform vec2 uRes; uniform float uLineW, uPx; uniform vec3 uCam; uniform float uPush;
#ifdef BAKE
attribute vec2 buv; uniform vec2 uOff;
#endif
void main(){
  vUv=uv; vZone=zone; vDef=def;
  #if defined(MORPH)&&(defined(FACE)||defined(PUSH))
  vUa=uv; vUb=uvb; vUv=mix(uv,uvb,uMo);
  #endif
  #ifdef STUECK
  vTeil=teil;
  #endif
  #include <skinbase_vertex>
  vec3 objectNormal=normal;
  #if defined(FACE)&&!defined(OUTLINE)
  objectNormal=normalize(mix(normal,sph,.72*step(.5,zone.w)));
  #endif
  #include <skinnormal_vertex>
  vec3 transformed=position;
  #include <skinning_vertex>
  #ifdef HAIR
  vMat=mat; vHy=position.y;
  #endif
  #ifdef FLEX
  { bool lt=position.x>0.; vec4 fk=zone.z<-.5?(lt?uFA[0]:uFA[1]):zone.x<.2&&zone.z>.0?(lt?uFL[0]:uFL[1]):uFT; vec3 m=flx.xyz*fk.xyz; float s=m.x+m.y+m.z; transformed+=normalize(objectNormal)*(s*uFK.x+flx.w*fk.w*(zone.z<-.5||zone.z>0.&&zone.x<.2?.01:uFK.x)); vDef=def+min(1.,s*1.3)*uFK.y; }
  #endif
  vec4 w=modelMatrix*vec4(transformed,1.);
  vN=normalize(mat3(modelMatrix)*objectNormal);
  { // Nachschwingen: Gewebe und Saeume
    bool lf=position.x>0.; w.xyz+=(lf?uJ[0]:uJ[1])*soft.x+uJ[2]*soft.y+(zone.z>0.&&zone.y<.02?(lf?uJ[3]:uJ[4]):(lf?uJ[5]:uJ[6]))*soft.z;
    if(hem.x+hem.y+hem.z>0.){ vec3 h=uHem[0]*hem.x+(lf?uHem[1]:uHem[2])*hem.y+(lf?uHem[3]:uHem[4])*hem.z; float a=hem.x+hem.y+hem.z; h+=vN*(sin(uTime*7.3+position.x*31.+position.y*23.+position.z*27.)*.5+sin(uTime*12.1+position.x*53.-position.z*41.)*.3+.35)*uWind.w*a; float d=dot(h,vN); h-=vN*min(d,0.)*.7; w.xyz+=h; }
  }
  #if defined(SKIN)&&!defined(BAKE)
  { float c=max(uTopOn>.5?cutTop(zone,position.z):-1.,uBotOn>.5?cutBot(zone):-1.); w.xyz-=vN*.0045*smoothstep(.0,.010,c); } // unter dem Stoff liegt die Haut etwas tiefer
  #endif
  vW=w.xyz; vRest=position;
  #ifdef SHOE
  vRest=rest;
  #endif
  #ifdef SKIN
  vNaht=naht;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
  #ifdef BAKE
  gl_Position=vec4((buv+uOff)*2.-1.,0.,1.); // Farben in die Textur statt auf den Bildschirm
  #elif defined(SHEET)&&!defined(OUT)
  if(def<.5){ vec3 e=normalize(uCam-w.xyz); vec4 c=projectionMatrix*viewMatrix*vec4(w.xyz+e*uPush*smoothstep(.02,.30,dot(vN,e))*HIP,1.); gl_Position.z=c.z/c.w*gl_Position.w; } // Aussenseite liegt immer ueber dem, was darunter steckt
  #elif defined(STUECK)
  if(uPush>.0){ vec3 e=normalize(uCam-w.xyz); vec4 c=projectionMatrix*viewMatrix*vec4(w.xyz+e*uPush*smoothstep(1.35,.95,zone.x)*step(zone.y,.15),1.); gl_Position.z=c.z/c.w*gl_Position.w; }
  #endif
  #ifdef BAND
  { vec3 e=normalize(uCam-w.xyz); vec4 c=projectionMatrix*viewMatrix*vec4(w.xyz+e*BAND,1.); gl_Position.z=c.z/c.w*gl_Position.w; } // Buendchen liegt immer auf dem Stoff
  #endif
  #ifdef PUSH
  gl_Position.z-=uPush*gl_Position.w*.0001; 
  #endif
  #ifdef OUTLINE
  vec3 vn=mat3(viewMatrix)*vN; vec2 d=vn.xy; float l=length(d); d=l>1e-4?d/l*min(1.,l*2.):vec2(0.);
  float wd=OUTLINE_W;
  #ifdef FACE
  wd*=zone.w>.5?smoothstep(.25,1.,zone.z)*.9:0.; // zone.z: 0 an Augen und Mund, sonst 1
  #endif
  #ifdef SKIN
  wd*=1.-.6*exp(-pow((zone.y-2.)/.09,2.)); // Handgelenk
  #endif
  #if defined(SKIN)||(defined(CLOTH)&&!defined(SHEET)&&!defined(FORM))
  wd*=1.-.95*exp(-pow((zone.y-.04)/.13,2.)-pow((zone.x-2.25)/.38,2.)); // Achsel
  #endif
  // Linienbreite: in der Naehe kraeftiger, in der Ferne nie unter einem Pixel
  float px=clamp(3.1/gl_Position.w,.62,1.9)*uLineW*wd*uPx;
  gl_Position.xy+=d*px*2./uRes*gl_Position.w; gl_Position.z+=.00006*gl_Position.w;
  #endif
}`;

const CUT = /* glsl */`
uniform float uTopOn,uBotOn,uShoe; uniform vec4 uTA,uTB,uBA;
float cutTop(vec4 q,float z){ // q: Rumpfhoehe u, Arm t, Bein t, |x|
  float c=(q.x-uTA.x)*.18; float ru=mix(uTA.w,uTA.z,smoothstep(-.02,.03,z)),v=q.x-6.5*clamp(z-.018,0.,.036); // Kragen liegt nach vorn gekippt
  float e=(length(vec2(q.w/uTA.y,(v-uTB.x)/ru))-1.)*uTA.y; c=min(c,v>uTB.x?q.w-uTA.y:e);
  if(uTB.w>0.)c=(q.x-uTA.x)*.18, c=min(c,(uTB.w-q.x)*.13);
  c=min(c,uTB.y>0.?(uTB.y-q.y)*.22:uTB.z+.5*smoothstep(2.42,2.02,q.x)-q.w); return c; }
uniform vec4 uNA;
float cutBot(vec4 q){ return min((uBA.x-q.x)*.18,(uBA.y-q.z)*.40); }`;

const WAVE = `float wave(vec3 p,vec4 u,float t){ float d=u.x-p.y+.016*sin(p.x*46.+t*9.)+.010*sin(p.x*91.-t*7.); return (d<0.?1.:exp(-d*17.))*u.y*smoothstep(u.z-.05,u.z,p.y)*smoothstep(u.w+.05,u.w,p.y); }`;
/** Schatten der Kulisse auf der Figur (nur im Filmstudio): Fensterkreuz, Laub, Hauskanten wandern ueber Kleidung und Gesicht */
const WELT = `#ifdef WELT
precision highp sampler2DShadow; uniform sampler2DShadow uSM; uniform mat4 uSMat; uniform float uSOn; uniform vec3 uImS;
float welt(vec3 w,vec3 n){ if(uSOn<.5)return 1.; vec4 q=uSMat*vec4(w+n*.02,1.); vec3 p=q.xyz*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.; float o=0.; ${GROSS ? 'float t=1./float(textureSize(uSM,0).x)' : 'const float t=1./2048.'}; for(int i=0;i<4;i++){ vec2 k=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*t; o+=texture(uSM,vec3(p.xy+k,p.z-.0015)); } return smoothstep(.15,.85,o*.25); }
#endif`;
const FRAG = /* glsl */`
#include <common>
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
uniform vec3 uLight,uRimDir,uCam,uColor,uShade,uShade2,uLine,uTint,uShTint; uniform float uTime,uStyle,uSoft,uShOn,uRim,uPx,uHell,uZ2; uniform vec4 uPick,uWave,uGL; uniform float uWaveK;
uniform sampler2D uShMap; uniform mat4 uShMat;
#ifdef FRONT
uniform vec4 uFront,uBett; float kante(vec3 p,float t){ return p.y-uFront.x+.012*sin(p.x*37.+t*5.)+.008*sin(p.z*61.-t*6.)+.006*sin(p.x*97.+p.z*31.-t*9.); }
#endif
#ifdef BAKE
uniform float uBk,uBs; // 0 fertiges Bild, 1 Grundfarbe, 2 Schattenfarbe, 3 Linienstaerke
#endif
${CUT}
${WAVE}
${WELT}
float dep(vec2 p){ return unpackRGBAToDepth(texture2D(uShMap,p)); }
float shadow(vec3 w,vec3 n){
  if(uShOn<.5)return 1.; vec4 s=uShMat*vec4(w+n*.006+uLight*.004,1.); vec3 p=s.xyz*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;
  float b=p.z-.0014,o=0.; ${GROSS ? 'float t=1./float(textureSize(uShMap,0).x)' : 'const float t=1./1536.'};
  for(int i=0;i<4;i++){ vec2 k=vec2(i<2?-.9:.9,(i==0||i==2)?-.9:.9)*t; vec2 q=(p.xy+k)/t-.5,f=fract(q),g=(floor(q)+.5)*t;
    vec4 d=vec4(dep(g),dep(g+vec2(t,0.)),dep(g+vec2(0.,t)),dep(g+t)); d=step(vec4(b),d); o+=mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y); }
  return smoothstep(.22,.78,o*.25); }
vec3 bump(vec3 n,vec3 w,vec2 uv,vec2 m){ // Tangentenraum aus Ableitungen
  vec3 a=dFdx(w),b=dFdy(w); vec2 s=dFdx(uv),t=dFdy(uv); vec3 c=cross(b,n),d=cross(n,a); vec3 T=c*s.x+d*t.x,B=c*s.y+d*t.y; float q=max(dot(T,T),dot(B,B)); q=q==0.?0.:1./sqrt(q);
  return normalize(n+(T*m.x+B*m.y)*q); }
float ht(vec2 f,float v){ // Rasterfolie
  float s=4.2*uPx; f=mat2(.7071,-.7071,.7071,.7071)*f/s; vec2 c=fract(f)-.5; return smoothstep(-.08,.08,length(c)-sqrt(clamp(v,0.,1.))*.62); }
vec3 finish(vec3 anime,vec3 fig,float lit,float base){
  if(uStyle<.5)return anime; if(uStyle<1.5)return fig;
  if(uStyle<2.5){ float l=dot(anime,vec3(.3,.59,.11)); float tone=base>.80?mix(.26,0.,lit):base>.45?mix(.52,.20,lit):mix(1.,.72,lit); return mix(vec3(.07),vec3(1.),base<.22&&lit<.9?0.:ht(gl_FragCoord.xy,tone)); }
  float g=1.-lit; vec2 f=gl_FragCoord.xy/uPx; float h=smoothstep(.55,.9,abs(fract((f.x+f.y*.8)/7.)-.5)*2.); return mix(vec3(.985,.985,.97),vec3(.33,.55,.80),(g*.55*h+(1.-base)*.22)); }
#ifdef GEAR
uniform vec3 uCol2,uCol2S,uCol3,uCol3S; uniform float uGlow;
#endif
#ifdef SKIN
varying float vNaht;
uniform sampler2D uMap,uMus,uAna,uVeinT;
#ifdef MORPH
uniform sampler2D uMapB,uMusB,uAnaB; uniform float uMo; uniform vec4 uKH; uniform vec2 uKHy;
#define MIX3(a,b) (uMo>.001?mix(texture2D(a,vUv).rgb,texture2D(b,vUv).rgb,uMo):texture2D(a,vUv).rgb)
#else
#define MIX3(a,b) texture2D(a,vUv).rgb
#endif

// Relief in fester Groesse auf der Haut weichzeichnen, egal wie nah die Kamera ist
vec3 weich(sampler2D t,vec2 u,float l){ vec2 r=vec2(.45,.25)*exp2(l)/1024.; return (texture2DLodEXT(t,u+r,l).rgb+texture2DLodEXT(t,u-r,l).rgb)*.5; }
uniform float uGloss,uLines,uBone,uVein,uPat; uniform vec3 uPatC;
#endif
#ifdef FACE

#ifdef MORPH
uniform sampler2D uMapB; uniform float uMo; varying vec2 vUa,vUb;
#endif
uniform sampler2D uMap; uniform vec3 uPony,uVorn; uniform float uGloss,uBlush,uMark,uLipA,uLidA,uLidV; uniform vec3 uBlushCol,uLip,uMarkC,uLid; uniform vec4 uFU;
#endif
#ifdef HAIR
uniform sampler2D uMap,uCap; uniform vec3 uTip,uTipSh,uAcc,uAccS; uniform float uTipA,uGloss,uCapId,uAccN,uHide,uStrA,uZug,uAns; uniform vec3 uStr,uStrS; varying float vMat; varying float vHy; uniform vec2 uHR;
#endif
#ifdef STUECK
varying vec4 vTeil; uniform vec3 uSC[5],uSS[5];
#endif
#ifdef CLOTH
uniform float uKind,uFold,uPat,uNeck; uniform vec3 uRand; uniform vec4 uSheet; uniform vec3 uCol2,uCol2S,uCol3,uCol3S,uTie;
float legSide(){ float t=clamp(vZone.z,0.,2.); vec2 c=mix(uSheet.xz,uSheet.yw,min(t,1.)); float a=abs(atan(vRest.z-c.y,abs(vRest.x)-c.x)); return smoothstep(.75,.25,a); }
float motif(float k,vec4 q,vec3 r,vec3 n){ vec2 p=q.y>.02?vec2(q.y*.26,atan(r.z+.025,r.y-1.36)*.045):vec2(r.y,abs(n.z)>.45?r.x:r.x*.4+r.z*sign(r.x));
  if(k<1.5)return step(.5,fract(p.x*24.)); if(k<2.5)return step(.60,fract(p.y*30.)); if(k<3.5){ vec2 f=fract(p*21.); return clamp(step(.62,f.x)*.6+step(.62,f.y)*.6,0.,1.); }
  if(k<4.5){ vec2 g=p*27.; g.y+=mod(floor(g.x),2.)*.5; return step(length(fract(g)-.5),.26); } if(k<5.5){ float a=0.; vec2 g=p*13.; vec2 i=floor(g),f=fract(g); f=f*f*(3.-2.*f); 
    #define HH(v) fract(sin(dot(v,vec2(127.1,311.7)))*43758.5)
    a=mix(mix(HH(i),HH(i+vec2(1,0)),f.x),mix(HH(i+vec2(0,1)),HH(i+1.),f.x),f.y); return step(.56,a); }
  if(k<6.5){ vec2 c=vec2(r.x,r.y); if(q.y>.02||r.z<0.)return 0.; vec2 d=c-vec2(0.,uSheet.y); float w=mod(atan(d.x,d.y)+.6283,1.2566)-.6283,l=length(d); vec2 a=vec2(.047,0.),b=vec2(.0162,.0118),e=l*vec2(cos(w),abs(sin(w))); return step(0.,(b.x-a.x)*(e.y-a.y)-(b.y-a.y)*(e.x-a.x))*step(l,.05); }
  return step(.5,fract((p.x+p.y)*17.)); }
#endif
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float noi(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
#if defined(CLOTH)&&!defined(SHEET)&&!defined(FORM)&&!defined(OUTLINE)
#define FOLDS
uniform float uPleat; uniform vec4 uArm,uBendA,uBendB; float fAA;
// Gezeichnete Falte: Strich mit Schwung, am Ursprung breit, spitz auslaufend. Rueckgabe 0 nichts, .5 Schatten, 1 dunkler Kern
float fo(vec2 p,vec2 a,vec2 b,float w,float c){ vec2 d=b-a; float L=length(d); d/=L; vec2 q=p-a; float t=dot(q,d)/L; if(t<-.04||t>1.||w<.0005)return 0.; float s=dot(q,vec2(-d.y,d.x))-c*4.*t*(1.-t),e=w*smoothstep(-.04,.18,t)*pow(1.-t,.8); s=abs(s); return smoothstep(e+fAA,e-fAA,s)*.5*smoothstep(0.,fAA*1.5,e)+.5*smoothstep(e*.30+fAA,e*.30-fAA,s+.0002)*smoothstep(.75,.35,t); }
float folds(vec4 q,vec3 r){
  float o=0.,sd=r.x>0.?1.:-1.,L=sd>0.?1.:0.; vec2 j=vec2(noi(q.xw*vec2(9.,60.)+q.yz*9.)-.5)*.0030;
  if(uKind<9.){
    float el=mix(uBendA.y,uBendA.x,L),up=mix(uBendB.y,uBendB.x,L);
    if(q.y>.0){ // Aermel: Laenge und Umfang in Metern, 0 = Armbeuge
      float t=clamp(q.y*.5,0.,1.); vec2 c=mix(uArm.xy,uArm.zw,t); float an=atan(r.y-c.x,r.z-c.y); vec2 p=vec2((q.y-1.)*.22,an*.042)+j; fAA=max(.0004,.8*length(fwidth(p)));
      if(uTB.y>1.){ float w=uPleat*(.0030+.0062*el); 
        o=max(o,fo(p,vec2(.002,.004),vec2(-.050,.052),w,.006)); o=max(o,fo(p,vec2(.006,.006),vec2(.040,.060),w*.9,-.006)); o=max(o,fo(p,vec2(-.002,-.006),vec2(-.046,-.046),w*.85,-.005)); o=max(o,fo(p,vec2(.006,-.004),vec2(.044,-.056),w,.005)); o=max(o,fo(p,vec2(.002,.0),vec2(.004,.082),w*.8*el,.004)); o=max(o,fo(p,vec2(.0,.0),vec2(-.006,-.080),w*.7*el,.0));
        w=uPleat*(.0036+.0026*el); o=max(o,fo(p,vec2(-.010,.126),vec2(-.056,.058),w,-.007)); o=max(o,fo(p,vec2(.012,.128),vec2(.062,.070),w*.9,.007)); o=max(o,fo(p,vec2(-.012,-.124),vec2(-.050,-.052),w*.9,.007)); o=max(o,fo(p,vec2(.014,-.126),vec2(.070,-.066),w*.9,-.006)); o=max(o,fo(p,vec2(.060,.100),vec2(.120,.020),w*.75,.008)); o=max(o,fo(p,vec2(-.070,-.030),vec2(-.128,.040),w*.75,-.006));
        w=uPleat*.0044; o=max(o,fo(p,vec2(.158,-.050),vec2(.146,.030),w,.004)); o=max(o,fo(p,vec2(.140,.062),vec2(.128,-.010),w,-.004)); o=max(o,fo(p,vec2(.122,-.064),vec2(.108,.000),w*.8,.003)); }
      float w=uPleat*(.0046-.0012*up); vec2 a=vec2(-.215,-.052); o=max(o,fo(p,a,vec2(-.140,.004),w,.006)); o=max(o,fo(p,a+vec2(.006,.010),vec2(-.170,.052),w*.9,.005)); o=max(o,fo(p,vec2(-.212,-.080),vec2(-.135,-.058),w*.85,-.004)); }
    if(q.y<.10){ // Rumpf: Umfang ab Seitennaht (vorn negativ), Hoehe
      vec2 p=vec2((atan(q.w,r.z-.010)-1.5708)*.100,q.x*.128+sd*.006)+j; float w=uPleat*.0058*smoothstep(.10,.02,q.y),u=max(up,0.),tk=step(.7,uTA.x)*step(uTA.x,1.4); fAA=max(.0004,.8*length(fwidth(p)));
      if(q.x>1.55){ o=max(o,fo(p,vec2(-.018,.318),vec2(-.086,.290-.02*L),w*(.75+.5*u),-.005)); o=max(o,fo(p,vec2(-.010,.290),vec2(-.066,.222),w*.9,.006)); o=max(o,fo(p,vec2(-.024,.332),vec2(-.078,.350),w*.8*(.3+u),.003));
        o=max(o,fo(p,vec2(.014,.312),vec2(.100,.286),w,.006)); o=max(o,fo(p,vec2(.012,.288),vec2(.085,.216),w,-.005)); }
      if(q.x<1.75){ o=max(o,fo(p,vec2(.157,.180),vec2(.080,.194),w*.7*L,.004)); o=max(o,fo(p,vec2(.012,.200),vec2(-.085,.172+.012*L),w*.95,-.005)); o=max(o,fo(p,vec2(-.004,.186),vec2(.080,.174),w*.9,.004)); o=max(o,fo(p,vec2(.022,.168),vec2(-.070-.025*L,.153),w*1.05*(1.-.3*tk),.005)); o=max(o,fo(p,vec2(.010,.156),vec2(.095,.147),w*(1.-tk),-.004)); o=max(o,fo(p,vec2(-.010,.140),vec2(-.110,.128),w*.8*(1.-tk),.005)); }
      if(uTA.x<.7&&q.x<1.3){ float h=uTA.x*.128+sd*.006; o=max(o,fo(p,vec2(-.098-.035*L,h+.001),vec2(-.110-.035*L,h+.040+.052*L),w*(.66+.2*L),.005)); o=max(o,fo(p,vec2(-.020-.012*L,h+.001),vec2(-.050+.010*L,h+.086-.044*L),w*.95,-.006)); o=max(o,fo(p,vec2(-.074,h+.001),vec2(-.082,h+.030),w*.5*L,.002)); o=max(o,fo(p,vec2(.056+.022*L,h+.001),vec2(.074,h+.078-.030*L),w*.85,.005)); o=max(o,fo(p,vec2(.122,h+.001),vec2(.112,h+.038+.030*L),w*.7,-.004)); }
      if(tk>.5&&q.x<1.4){ vec2 g=vec2((atan(q.w,r.z-.010)-1.5708)*.100*1.,q.x*.128); float c=floor(g.x/.030+.5); for(int i=-1;i<2;i++){ float k=c+float(i),h=hash(vec2(k,sd+3.)),m=hash(vec2(k*1.7,sd)); o=max(o,fo(g+j*.6,vec2(k*.030+.008*m,.106),vec2(k*.030+.008*m+(h-.5)*.030,.126+.030*m),w*.72*step(.30,h),.002*(m-.5))); } } }
  } else {
    float kn=mix(uBendA.w,uBendA.z,L),hp=mix(uBendB.w,uBendB.z,L);
    if(q.z>.10){ float t=clamp(q.z,0.,1.); vec2 c=mix(uSheet.xz,uSheet.yw,t); float an=atan(abs(r.x)-c.x,-(r.z-c.y)); vec2 p=vec2((q.z-1.)*.40,an*mix(.066,.050,t))+j; fAA=max(.0004,.8*length(fwidth(p))); // 0 = Kniekehle, plus = aussen
      if(uBA.y>.95){ float w=uPleat*(.0030+.0075*kn); o=max(o,fo(p,vec2(-.004,.010),vec2(-.070,.100),w,.008)); o=max(o,fo(p,vec2(.008,.008),vec2(.056,.098),w*.9,-.008)); o=max(o,fo(p,vec2(-.004,-.010),vec2(-.066,-.094),w*.9,-.008)); o=max(o,fo(p,vec2(.008,-.008),vec2(.060,-.090),w*.85,.008)); o=max(o,fo(p,vec2(.0,.0),vec2(-.004,.118),w*kn*.8,.004)); o=max(o,fo(p,vec2(.0,.0),vec2(.006,-.112),w*kn*.8,-.004));
        w=uPleat*.0040*(1.-.6*kn); o=max(o,fo(p,vec2(.020,.150),vec2(.060,.092),w,.004)); o=max(o,fo(p,vec2(.034,-.140),vec2(.078,-.086),w*.8,-.004)); o=max(o,fo(p,vec2(-.030,-.146),vec2(-.078,-.100),w*.7,.004)); }
      if(uKind>12.5&&uKind<13.5){ float w=.0062; o=max(o,fo(p,vec2(.300,.080),vec2(.284,-.030),w,.005)); o=max(o,fo(p,vec2(.282,-.100),vec2(.262,.004),w,-.005)); o=max(o,fo(p,vec2(.262,.110),vec2(.240,.030),w*.9,.005)); o=max(o,fo(p,vec2(.240,-.120),vec2(.216,-.050),w*.8,.004)); }
      if(uBA.y<.6){ float w=uPleat*.0062,h=(uBA.y-1.)*.40; o=max(o,fo(p,vec2(h,.150),vec2(h-.075,.128),w,.004)); o=max(o,fo(p,vec2(h,-.120),vec2(h-.090,-.138),w*.9,-.005)); o=max(o,fo(p,vec2(h,.050),vec2(h-.070,.064),w*.9,.004)); o=max(o,fo(p,vec2(h,-.040),vec2(h-.060,-.028),w*.8,-.004)); } }
    { vec2 p=vec2(q.w,q.x*.128)+j; float w=uPleat*(.0030+.0056*hp)*smoothstep(.55,.35,q.z); fAA=max(.0004,.8*length(fwidth(p))); // Schritt: Zugfalten zur Huefte
      if(r.z>.0){ o=max(o,fo(p,vec2(.104,.040),vec2(.040,.022+.012*L),w*(.75+.25*L),.006)); o=max(o,fo(p,vec2(.108,.070),vec2(.050,.052),w*hp,-.005)); o=max(o,fo(p,vec2(.026,-.008),vec2(.080,-.058),w*.8,-.006)); }
      else { o=max(o,fo(p,vec2(.012,.010),vec2(.080,-.020),w*.8,-.008)); o=max(o,fo(p,vec2(.020,-.016),vec2(.070,-.070),w*.8,-.005)); } } }
  return o; }
#endif
#ifdef SHOE
uniform vec3 uCol2,uCol2S; uniform float uSchaft;
float kante(float d){ float w=max(fwidth(d),1e-5)*.7; return smoothstep(-w,w,d); } // 1 sobald d positiv ist
float up2(float h,float t){ return smoothstep(.02,.05,h)*smoothstep(2.02,1.96,t); }
float strich(float d,float b){ float w=max(fwidth(d),1e-5)*.9; return smoothstep(b+w,max(b-w,0.),abs(d)); }
#endif
float seg(vec2 p,vec2 a,vec2 b,float w){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-w*(1.-.55*abs(t*2.-1.)); }
#ifdef SKIN
float pattern(float k,vec4 q,vec3 r){ // Koerperbemalung
  float ar=q.y,lg=q.z,o=0.; vec2 e=vec2(r.y,r.z); float an=atan(r.z+.025,r.y-1.36);
  if(k<1.5){ // Tribal: Zackenbaender am Arm, Rautenreihe ueber die Brust
    if(ar>.02){ float s=abs(fract(an*1.273)-.5)*2.; o=step(abs(ar-.42-s*.10),.045)+step(abs(ar-.62-s*.10),.018)+step(abs(ar-1.62),.020)+step(abs(ar-1.70),.010); }
    else if(lg<.0&&r.z>0.){ float a=q.w; o=step(abs(q.x-2.93-.35*a-.06*abs(fract(a*26.)-.5)),.022)*step(.02,a)*step(a,.14); } }
  else if(k<2.5){ // Kampfstreifen
    if(ar>.02)o=step(abs(fract(ar*3.)-.5),.10)*step(1.05,ar)*step(ar,1.9)+step(abs(ar-.40),.05)+step(abs(ar-.54),.022); else if(lg>.3)o=step(abs(fract(lg*4.)-.5),.10)*step(1.25,lg)*step(lg,1.8); }
  else if(k<3.5){ // Leiterbahnen
    vec2 p=ar>.02?vec2(ar*3.2,an*1.6):lg>.1?vec2(lg*4.,atan(r.z,abs(r.x)-.08)*1.6):vec2(q.x*2.6,q.w*22.); vec2 c=floor(p),f=fract(p); float h=fract(sin(dot(c,vec2(12.7,78.2)))*437.5),g=fract(sin(dot(c,vec2(39.3,11.1)))*437.5); float w=.055; o=h>.35?step(abs(f.y-.5),w):0.; if(g>.55)o=max(o,step(abs(f.x-.5),w*.7)*step(f.y,.5)); if(g>.82){ float d=length((f-.5)*vec2(1.,1.)); o=max(o,step(d,.20)-step(d,.10)); } }
  else { // Schuppen an Schultern, Unterarmen und Schienbeinen
    vec2 p=ar>.02?vec2(ar*15.,an*5.):lg>.1?vec2(lg*17.,atan(r.z,abs(r.x)-.08)*5.):vec2(q.x*11.,q.w*70.); float m=ar>.02?max(1.-smoothstep(.25,.5,ar),smoothstep(1.1,1.35,ar)):lg>.1?smoothstep(1.15,1.4,lg):smoothstep(.075,.12,q.w); float ro=floor(p.x); p.y+=mod(ro,2.)*.5; vec2 f=fract(p)-.5; float d=length(vec2(f.x*.9-.35,f.y)); o=(step(d,.80)*step(.52,d)*.9+.38)*step(.5,m+.25*fract(sin(dot(floor(p),vec2(12.7,78.2)))*437.5)-.12); }
  return clamp(o,0.,1.); }
#endif
#ifdef FACE
float marks(float k,vec2 u){ // u: x ab Mitte, y in Gesichtshoehen (0 Auge, 1 Mund)
  float a=abs(u.x),o=9.; vec2 p=vec2(a,u.y);
  if(k<1.5){ float d=9.; for(int i=0;i<11;i++){ float f=float(i); vec2 c=vec2(.030+.0125*f+.004*sin(f*7.3),.095+.018*sin(f*5.1+1.)+.012*cos(f*2.7)); d=min(d,length(p-c)-.0032-.0011*sin(f*3.9)); } for(int i=0;i<3;i++){ float f=float(i)-1.; d=min(d,length(u-vec2(f*.016,.082+.006*abs(f)))-.0026); } return smoothstep(.0018,-.0004,d)*.62; } // Sommersprossen
  if(k<2.5){ o=seg(u,vec2(.064,-.125),vec2(.108,.125),.0050); o=min(o,seg(u,vec2(.052,-.088),vec2(.090,-.095),.0030)); o=min(o,seg(u,vec2(.080,.068),vec2(.118,.060),.0030)); o=min(o,seg(u,vec2(.086,.096),vec2(.122,.088),.0030)); }  // Narbe ueber dem Auge
  else if(k<3.5){ o=min(max(abs(p.y-.118-(a-.15)*.12)-.0095,abs(a-.165)-.058),max(abs(p.y-.152-(a-.15)*.12)-.0095,abs(a-.160)-.046)); } // Kriegsbemalung
  else if(k<4.5){ for(int i=0;i<3;i++){ float f=float(i)-1.; o=min(o,seg(p,vec2(.120,.142+f*.020),vec2(.225,.132+f*.036),.0036)); } } // Schnurrhaare
  else if(k<5.5){ vec2 q=u-vec2(0.,.072); q=mat2(.985,.174,-.174,.985)*q; o=max(abs(q.y)-.019,abs(q.x)-.064); float c=min(o,length(vec2(max(abs(q.x)-.064,0.),q.y))-.019); return smoothstep(.0012,-.0004,c)*(1.-.35*step(abs(q.x),.020)*step(abs(q.y),.013))*(1.-.6*smoothstep(-.0030,-.0014,c)); } // Pflaster
  else if(k<6.5){ o=length(u-vec2(.118,.088))-.0056; }                                // Schoenheitsfleck
  else if(k<7.5){ vec2 q=(u-vec2(-.150,.098))*mat2(.97,.24,-.24,.97); float r=length(q),w=atan(q.x,-q.y); w=abs(mod(w+.6283,1.2566)-.6283); o=r*(cos(w)+sin(w)*1.376)-.0275; } // Stern unter dem Auge
  else if(k>8.5){ for(int i=0;i<3;i++){ vec2 c=i==0?vec2(.140,.085):i==1?vec2(.176,.060):vec2(.158,.128); float R=i==0?.0150:i==1?.0105:.0085; vec2 q=u-c; float r=length(q),w=atan(q.x,-q.y)+float(i); w=abs(mod(w+.6283,1.2566)-.6283); float b=length(vec2(r*cos(w)-R*.62,r*sin(w)))-R*.46; b=max(b,-(r-R*.20)); o=min(o,b); } } // Blueten auf der Wange
  else { o=min(seg(p,vec2(.128,.060),vec2(.120,.225),.0062),seg(p,vec2(.156,.062),vec2(.150,.165),.0044)); } // Traenenlinien
  return smoothstep(.0014,-.0006,o); }
#endif
#ifdef GLUT
uniform vec4 uWA,uWB; uniform vec3 uWC; uniform float uWK;
vec3 hz3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
/** Zellen: x Abstand zur Mitte, y Abstand zur Wand, z Zufallszahl der Zelle */
vec3 zellen(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.,n=0.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z),h=hz3(i+g+17.); vec3 q=g+.12+h*.76-f; float d=dot(q,q); if(d<a){b=a;a=d;n=h.x;}else if(d<b)b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),n); }
/** Leuchten der Verwandlungswelle auf Haut und Stoff: wo der Koerper sich gerade wandelt */
vec3 glut(vec3 O){
  #ifdef FACE
  float fi=uWK;
  #else
  float arm=smoothstep(.0,.12,vZone.y),fi=uWA.x+uWA.y*clamp(vZone.y/2.4,0.,1.25)+uWA.z*(1.-clamp(mix(vZone.x,3.,arm)/2.85,0.,1.))+uWA.w*clamp(vZone.z/2.2,0.,1.);
  #endif
  float t=(uWB.x-fi)/max(.01,uWB.y),g=0.,weiss=0.; if(t<-.1||t>1.25)return O;
  if(uWB.w>.5){ vec3 z=zellen(vRest*46.),y=zellen(vRest*23.+3.); float tc=t+(y.z-.5)*.36,an=smoothstep(.02,.14,tc)*(1.-smoothstep(.34,.86,tc)); float wand=smoothstep(.20,.03,z.y),kern=smoothstep(.30,.10,z.x)*step(.35,z.z); g=an*(.16+wand*.80+kern*.55); weiss=an*(wand*.35+kern*.4)+exp(-pow((tc-.12)/.05,2.))*.5; g+=exp(-pow((tc-.12)/.06,2.))*.6; }
  else { vec3 z=zellen(vRest*46.+vec3(0.,-uTime*.6,0.)); float l=exp(-pow((t-.30)/.10,2.)),s=smoothstep(.0,.30,t)*(1.-smoothstep(.30,1.05,t)); float st=smoothstep(.16,.04,z.x)*step(.62,z.z)*(.5+.5*sin(uTime*9.+z.z*60.)); g=l*.75+s*.30+st*s*1.3; weiss=l*.55+st*s; }
  #ifdef CLOTH
  g*=.80; weiss*=.8;
  #endif
  #ifdef FACE
  g*=.55; weiss*=.45;
  #endif
  g=min(g*uWB.z,1.); return mix(O,mix(uWC,vec3(1.),clamp(weiss*uWB.z,0.,.85)),g*.82)+uWC*g*.10; }
#endif
void main(){
  #ifdef FRONT
  if(uFront.y*uFront.y>.25&&kante(vW,uTime)*uFront.y>0.)discard;
  if(uBett.y>uBett.x&&vW.z>uBett.z&&vW.x>uBett.x&&vW.x<uBett.y&&vW.y>uBett.w)discard;
  #endif
  vec3 V=normalize(uCam-vW),N=normalize(vN); if(!gl_FrontFacing)N=-N;
  #ifdef OUTLINE
    #if defined(CLOTH)
      
      #if !defined(SHEET)&&!defined(FORM)&&!defined(STUECK)
      if((uKind<9.?cutTop(vZone,vRest.z):cutBot(vZone))<0.)discard;
      #endif
    #elif defined(SHOE)
      if(vZone.w<.5&&vZone.z<1.868)discard;
    #elif defined(SKIN)
      if(uTopOn>.5&&cutTop(vZone,vRest.z)>.004)discard; if(uBotOn>.5&&cutBot(vZone)>.004)discard; if(uShoe>.5&&vZone.z>uShoe)discard;
    #endif
    #ifdef HAIR
      if(abs(vMat-uCapId)<.1||abs(vMat-uHide)<.1)discard;
    #endif
    vec3 lc=uLine; if(uStyle>1.5&&uStyle<2.5)lc=vec3(.05); if(uStyle>2.5)lc=vec3(.16,.30,.52);
    gl_FragColor=vec4(lc*mix(vec3(1.),uTint,.6),1.); return;
  #endif
  vec3 L=normalize(uLight),Ls=L; vec3 base=uColor,sh1=uShade,sh2=uShade2; float fd=0.,ao=0.,spec=0.,line=0.,sss=0.,rimk=1.,tal=0.,soft=uSoft,fuell=.5,haut=0.,faell=0.;
  #ifdef FACE
  if(uGL.w>.5)L=normalize(uGL.xyz);
  #endif
  vec3 H=normalize(L+V); vec3 emi=vec3(0.);
  #ifdef SKIN
    float ct=uTopOn>.5?cutTop(vZone,vRest.z):-1.,cb=uBotOn>.5?cutBot(vZone):-1.; if(ct>.018||cb>.018)discard; if(uShoe>.5&&vZone.z>uShoe)discard;
    vec3 d=MIX3(uMap,uMapB)*1.02; vec3 m=MIX3(uMus,uMusB); float lo=log2(max(1.,max(length(dFdx(vUv)),length(dFdy(vUv)))*1024.)); vec3 mw=weich(uMus,vUv,max(1.2,lo));
    #ifdef MORPH
    if(uMo>.001)mw=mix(mw,weich(uMusB,vUv,max(1.2,lo)),uMo);
    #endif
    vec2 g=(mw.rg-.50196)*1.8; // Relief weicher abtasten: ruhige, gezeichnete Schattenkanten
    vec3 an=MIX3(uAna,uAnaB); vec3 aw=weich(uAna,vUv,max(2.3,lo));
    #ifdef MORPH
    if(uMo>.001)aw=mix(aw,weich(uAnaB,vUv,max(2.3,lo)),uMo);
    #endif
    g=g*vDef*1.15+(aw.rg-.50196)*3.*uBone; float vn=0.; if(uVein>.01){ const float px=1./1024.; vn=texture2D(uVeinT,vUv).r; g-=vec2(texture2D(uVeinT,vUv+vec2(px,0.)).r-texture2D(uVeinT,vUv-vec2(px,0.)).r,texture2D(uVeinT,vUv+vec2(0.,px)).r-texture2D(uVeinT,vUv-vec2(0.,px)).r)*uVein*.85; }
    g*=smoothstep(0.,.6,vNaht); N=bump(N,vW,vUv,g); float val=max(m.b*clamp(vDef*1.5,0.,1.),0.);
    d=mix(vec3(1.),d,.80); base*=d; sh1*=mix(vec3(1.),d,.6); sh2*=mix(vec3(1.),d,.5);
    ao=max(mw.b*clamp(vDef*1.5,0.,1.),0.)*.20*vDef+aw.b*uBone*.055; line=max(smoothstep(.42,.92,val)*uLines*.50,smoothstep(.55,1.,an.b)*uLines*uBone*.34); sss=1.; base*=mix(vec3(1.),vec3(.93,.95,1.),vn*uVein*.7);
    #ifdef MORPH
    float kh=0.; if(abs(uKH.w)>.001){ kh=smoothstep(.030,.050,vRest.y-uKHy.x)*(uKH.w<0.?max(smoothstep(.012,-.022,vRest.z-uKHy.y),smoothstep(.115,.140,vRest.y-uKHy.x)):uKH.w); float str=.93+.07*sin(vUv.x*900.+sin(vUv.y*40.)*2.); base=mix(base,uKH.rgb*str,kh); sh1=mix(sh1,uKH.rgb*.74*str,kh); sh2=mix(sh2,uKH.rgb*.60*str,kh); line*=1.-kh; }
    #endif
    if(uPat>.5){ float k=pattern(uPat,vZone,vRest); base=mix(base,base*uPatC*1.12,k); sh1=mix(sh1,sh1*uPatC,k); sh2=mix(sh2,sh2*uPatC,k); }
    float cc=max(ct,cb); ao+=smoothstep(-.016,-.001,cc)*.24;
    spec=smoothstep(.0,1.,pow(max(dot(N,H),0.),36.))*uGloss*.50; soft*=1.15; fuell=.72; haut=1.;
  #endif
  #ifdef FACE
    #ifdef MORPH
    vec3 d=(uMo>.001?mix(texture2D(uMap,vUa).rgb,texture2D(uMapB,vUb).rgb,uMo):texture2D(uMap,vUa).rgb)*1.02;
    #else
    vec3 d=texture2D(uMap,vUv).rgb*1.02;
    #endif
    base*=d; sh1*=mix(vec3(1.),d,.85); sh2*=mix(vec3(1.),d,.7); sss=1.;
    vec2 b=vec2(abs(vUv.x-.5)-.165,vUv.y-.655); float bl=exp(-dot(b*vec2(1.,1.35),b*vec2(1.,1.35))/.0042)*uBlush; bl+=exp(-dot(vec2(vUv.x-.5,vUv.y-.665)*vec2(.8,2.4),vec2(vUv.x-.5,vUv.y-.665)*vec2(.8,2.4))/.0030)*uBlush*.28;
    base=mix(base,base*uBlushCol,clamp(bl,0.,1.)); sh1=mix(sh1,sh1*uBlushCol,clamp(bl,0.,1.)*.7);
    { // kleine Schraffur auf der Wange bei starker Roete
      float hh=smoothstep(.55,.95,uBlush)*step(length(b*vec2(1.,1.9)),.052)*smoothstep(.62,.8,abs(fract((vUv.x*1.+vUv.y*.35)*46.)-.5)*2.); base=mix(base,base*uBlushCol*uBlushCol,hh*.75); }
    vec2 fu=vec2(vUv.x-.5,(vUv.y-uFU.x)); if(uMark>.5){ float k=marks(uMark,fu); vec3 mc=uMark<1.5?vec3(.80,.58,.48):uMark<2.5?vec3(.86,.55,.50):uMark>5.5&&uMark<6.5?vec3(.42,.27,.25):uMarkC; if(uMark<2.5||uMark>5.5&&uMark<6.5){base=mix(base,base*mc,k);sh1=mix(sh1,sh1*mc,k);}else{base=mix(base,mc,k);sh1=mix(sh1,mc*vec3(.74,.70,.80),k);sh2=mix(sh2,mc*vec3(.6,.55,.68),k);} }
    if(uLidA>.01){ vec2 l=vec2((abs(fu.x)-.143)/.058,(vUv.y-uLidV)/.0215); l.y+=l.x*.22; float k=smoothstep(1.,.15,length(l))*uLidA*mix(.45,1.,smoothstep(-.8,.7,l.x)); base=mix(base,base*uLid*1.25+uLid*.12,k*.80); sh1=mix(sh1,sh1*uLid*1.1,k*.7); }
    if(uLipA>.01){ vec2 l=vec2(fu.x/.046,(vUv.y-uFU.y)/.0155); l.y+=.16*cos(l.x*4.5)*step(l.y,0.); float k=smoothstep(1.,.86,length(l))*uLipA; base=mix(base,uLip,k*.85); sh1=mix(sh1,uLip*.78,k*.85); }
    spec=pow(max(dot(normalize(vN),H),0.),30.)*uGloss*.22; soft*=1.3; rimk=.55; sss=.34; fuell=.80; haut=1.;
    // Schlagschatten unter dem Kinn
    ao=smoothstep(-.012,-.032,vZone.y)*.22;
  #endif
  #ifdef CLOTH
    
    #ifdef STUECK
    float cu=vTeil.y+.0002;
    #elif defined(SHEET)||defined(FORM)
    float cu=1.;
    #else
    float cu=uKind<9.?cutTop(vZone,vRest.z):cutBot(vZone); if(cu<0.||uNeck>.5&&uKind<9.&&cu<.004&&vZone.x>2.&&vZone.w<.1&&vZone.y<.02||uRand.x>.5&&uKind<9.&&cu<.003&&vZone.x<2.05&&vZone.y<.02||uRand.y>.5&&uKind>9.&&cu<.009&&vZone.x>.3||uRand.z>.5&&uKind<1.5&&cu<.0025&&vZone.w>.1&&vZone.x>1.75)discard;
    #endif
    vec4 q=vZone; float ps=0.,rib=0.;
    // Falten: zusaetzliche Stoerung der Normalen dort, wo Stoff sich staucht
    { float arm=smoothstep(.0,.2,q.y),leg=smoothstep(.0,.25,q.z); vec2 s1=arm>.5?vec2(q.y*9.,vRest.y*40.):leg>.5?vec2(vRest.x*42.+vRest.z*20.,q.z*8.):vec2(vRest.x*20.+vRest.z*8.,q.x*5.);
      float w1=noi(s1+3.),w2=noi(s1+vec2(.35,3.)),w3=noi(s1+vec2(0.,.35)+3.);
      float k=uFold*(.35+.9*exp(-pow((q.y-1.)*4.,2.))*arm+.9*exp(-pow((q.z-1.)*4.,2.))*leg+.5*exp(-pow((q.x-1.2)*1.2,2.))*(1.-arm)*(1.-leg));
      N=normalize(N+vec3((w2-w1),(w3-w1)*1.6,(w1-w2)*.4)*k);
      #if !defined(SHEET)&&!defined(FORM)
      if(uKind<9.){ float w=smoothstep(1.30,1.62,q.x)*smoothstep(2.95,2.55,q.x)*(1.-arm)*smoothstep(-.02,.03,vRest.z); faell=w; N=normalize(vec3(N.x,N.y*mix(1.,.30,w)+.05*w,N.z)); } // Stoff faellt gerade, statt jede Woelbung nachzuzeichnen
      #endif
    }
    float seam=smoothstep(.0014,.0004,abs(cu-.0105))*.55*(1.-uNeck*step(uKind,9.)*step(2.,vZone.x)*step(vZone.w,.1));  // Naht am Saum
    float cuff=step(cu,.0085);
    // Muster
    if(uKind>8.5||uKind<8.5){
      float side=1.;
      if(uKind<1.5)ps=cuff*(1.-uNeck*step(2.,q.x)*step(q.w,.1))*(1.-uRand.x*step(q.x,2.05)*step(q.y,.0))*(1.-uRand.z*step(.1,q.w)*step(1.75,q.x));                                        // Sport-Top, Tank: farbiger Saum
      else if(uKind<2.5)ps=cuff*step(q.x,2.2)*0.+step(q.x,-9.);
      else if(uKind<3.5)ps=max(step(abs(q.y-.30),.045)*step(.02,q.y),step(abs(q.y-.46),.02)*step(.02,q.y));       // Langarm: Ringe
      else if(uKind<4.5){ // Anzug: Paneele
        float ax=q.w; float pn=smoothstep(.0,.0012,abs(ax-(.030+.030*smoothstep(1.2,2.4,q.x)))-.0022); float t1=step(.2,q.y)*step(abs(fract(q.y*1.5+.12)-.5),.030);
        float zf=smoothstep(-.01,.02,vRest.z); ps=max((1.-pn)*step(.9,q.x)*step(q.x,3.1)*zf*step(q.y,0.),t1); ps=max(ps,step(3.1,q.x)*step(abs(q.x-3.32),.05)); ps=max(ps,step(1.70,q.y));
        float sh=step(abs(q.x-2.86-ax*1.2),.050)*step(.05,ax)*step(q.y,.05); ps=max(ps,sh); seam=max(seam,smoothstep(.0016,.0006,abs(ax-.082))*step(q.y,0.)*step(1.,q.x)*.45); }
      else if(uKind>9.5&&uKind<13.5){ float ax=abs(vRest.x); 
        float sd=legSide(); float out1=step(.70,sd);
        if(uKind<10.5)ps=cuff; else if(uKind<11.5)ps=max(cuff,out1*step(.05,q.z)); else if(uKind<12.5)ps=max(step(.80,sd)*step(.0,q.z),step(.735,q.x)); else ps=max(step(1.80,q.z),out1*.0); 
        if(uKind>12.5&&uKind<13.5)ps=max(ps,step(.72,q.x)*0.); }
      else if(uKind>13.5&&uKind<19.){ float t1=step(.1,q.z)*step(abs(fract(q.z*1.6+.02)-.5),.026); ps=t1; float sd=legSide(); seam=max(seam,smoothstep(.02,.0,abs(sd-.5))*.4); ps=max(ps,step(1.70,q.z)); }
    }
    #ifdef SHEET
      { vec2 e=vec2(min(vUv.x,1.-vUv.x)*uSheet.x,1.-vUv.y)*uSheet.y; float ed=min(uSheet.w>.5?9.:e.x,e.y); ps=vDef>.5&&uSheet.z<.5?1.:step(abs(ed-.020),.0055); if(uKind>21.5&&uKind<22.5)ps=uKind>22.2?step(abs(e.y-.024),.0055):step(abs(e.y-.05),.016)+step(abs(e.y-.10),.008); if(uKind>22.5&&uKind<23.5)ps=step(abs(e.y-.022),.0045); if(uKind>23.5&&uKind<24.5)ps=step(abs(e.y-.05),.012)+step(abs(e.y-.085),.006);
        if(uSheet.z>.5){ float f=fract(vUv.x*uSheet.z); ao+=smoothstep(.22,.0,f)*.30*smoothstep(.0,.15,vUv.y); seam=max(seam,smoothstep(.045,.0,min(f,1.-f))*1.3); } if(vDef>.5)ao+=.16; ao+=smoothstep(.10,.0,vUv.y)*.12; }
    #endif
    if(uKind>19.5&&uKind<20.5){ float q=vZone.x*.16+vZone.w*.35+.05*sin(vZone.w*5.); float f=fract(q*2.); ao+=smoothstep(.10,.0,min(f,1.-f))*.20; f=fract(vZone.x/6.2832*2.+.12*sin(vZone.w*2.)); seam=max(seam,smoothstep(.035,.0,min(f,1.-f))*.8); } 
    #ifndef SHEET
    if(uKind>9.5&&uKind<14.5&&uBA.z>.5&&uRand.y<.5){ float d=(uBA.x-vZone.x)*.18; ps=max(ps,step(d,.028)*step(.0,d)); seam=max(seam,smoothstep(.0014,.0004,abs(d-.028))); ps*=1.-step(abs(d-.014),.0016)*.0; }
    if(uKind>20.5&&uKind<21.5){ ps=step(abs(vZone.x-.935),.028); ao+=smoothstep(.35,.0,vZone.x)*.12; }
    if(uKind>25.5){ float f=abs(fract(vZone.w)-.5),g=fwidth(vZone.w),m=smoothstep(.10,.17,vZone.x)*smoothstep(.90,.83,vZone.x); rib=mix(.16,.40*smoothstep(.32,.10,f)+.06,m*smoothstep(.55,.25,g)); seam=max(seam,max(smoothstep(.045,.015,abs(vZone.x-.12)),smoothstep(.055,.02,abs(vZone.x-.88)))*1.5); }
    else if(uKind>24.5){ float d=(vZone.x-uNA.x)/(uNA.y-uNA.x); ps=step(abs(d-.5),.09); }
    #endif
    float kr=0.,go=0.,la=0.; if(uKind>25.5&&uPat>8.5){ rib=.05; seam*=.5; } // Hemdkragen statt Strickbund
    #if !defined(SHEET)&&!defined(FORM)
    if(uKind>6.5&&uKind<7.5){ /* Weste ueber dem Hemd: V-Ausschnitt, zwei Knopfreihen, Borte, Krawatte */
      float ax=q.w,vo=step(.006,vRest.z),v0=2.02,vl=.004+max(0.,q.x-v0)*.060,d=ax-vl; float an=step(q.y,.015); ps=an*(1.-vo*step(v0,q.x)*step(d,0.))*step(q.x,3.36);
      float bo=vo*step(v0-.03,q.x)*step(abs(d-.0022),.0022)*an; float mi=vo*step(q.x,v0)*step(abs(vRest.x-.030*smoothstep(v0,v0-.35,q.x)),.0016); go=max(bo,mi*an); go=max(go,an*step(abs(cu-.0075),.0022)*step(q.x,1.2));
      float gu=clamp(length(vec2(dFdx(q.x),dFdy(q.x)))*1.414/max(length(vec2(length(dFdx(vW)),length(dFdy(vW)))),1e-6),2.5,12.); for(int i=0;i<3;i++){ float u0=1.62-float(i)*.33; vec2 k=vec2(ax-.040,(q.x-u0)/gu); go=max(go,vo*an*step(length(k),.0062)); line=max(line,vo*an*smoothstep(.0011,.0003,abs(length(k)-.0062))); }
      float tw=q.x>3.06?mix(.0105,.0135,smoothstep(3.06,3.22,q.x)):mix(.0185,.0085,smoothstep(2.05,3.02,q.x)); kr=vo*step(ax,tw)*step(v0+.02,q.x)*step(q.x,3.24)*(1.-ps); line=max(line,vo*smoothstep(.0011,.0003,abs(ax-tw))*step(v0+.02,q.x)*step(q.x,3.24)*(1.-ps)); line=max(line,kr*smoothstep(.016,.004,abs(q.x-3.05)));
      float ks=vo*(1.-ps)*(1.-kr); line=max(line,ks*step(2.78,q.x)*smoothstep(.0013,.0004,abs(ax-(.050-(q.x-2.78)*.052)))*step(q.x,3.36)*.9); line=max(line,ks*smoothstep(.0013,.0004,abs((q.x-2.78)*.18-(ax-.050)*.55))*step(.030,ax)*step(ax,.0505)*.9);
      ps=max(ps,0.); ao+=an*ps*smoothstep(.010,.0,abs(d))*vo*.10; float man=step(.02,q.y)*step(cu,.016); seam=max(seam,man*smoothstep(.0016,.0004,abs(cu-.0150))); }
    if(uKind>7.5&&uKind<8.5){ /* Blazer ueber geschlossener Bluse: Revers, ein Knopf, Taschen, Manschette */
      float ax=q.w,vo=step(.006,vRest.z),v0=1.98,vl=.003+max(0.,q.x-v0)*.050,d=ax-vl; float an=step(q.y,.015); float man=step(.02,q.y)*step(cu,.011);
      ps=(1.-vo*an*step(v0,q.x)*step(d,0.))*step(q.x,3.36)*(1.-man); line=max(line,step(.02,q.y)*smoothstep(.0013,.0004,abs(cu-.011)));
      line=max(line,vo*an*step(v0,q.x)*step(q.x,3.36)*smoothstep(.0013,.0004,abs(d)));
      float rw=.024*smoothstep(v0,v0+.75,q.x),rv=vo*an*step(v0,q.x)*step(q.x,3.30); la=rv*step(0.,d)*step(d,rw); line=max(line,rv*step(0.,d)*smoothstep(.0016,.0005,abs(d-rw))); line=max(line,rv*step(0.,d)*step(d,rw)*smoothstep(.0013,.0004,abs((q.x-2.84)*.18-(d-rw*.4)*.5))*.95); ao+=rv*step(rw,d)*smoothstep(rw+.007,rw,d)*.16;
      line=max(line,vo*an*step(q.x,v0)*smoothstep(.0013,.0004,abs(vRest.x-.0035-.010*smoothstep(.95,.36,q.x)))*.95);
      float gu=clamp(length(vec2(dFdx(q.x),dFdy(q.x)))*1.414/max(length(vec2(length(dFdx(vW)),length(dFdy(vW)))),1e-6),2.5,12.); vec2 k=vec2(vRest.x-.0035,(q.x-1.90)/gu); go=vo*an*step(length(k),.0062); line=max(line,vo*an*smoothstep(.0011,.0003,abs(length(k)-.0062)));
      line=max(line,vo*an*smoothstep(.0013,.0004,abs((q.x-.92)*.18+(ax-.075)*.14))*step(.052,ax)*step(ax,.100)*.9);
      line=max(line,vo*an*(1.-ps)*step(v0+.05,q.x)*step(q.x,3.3)*smoothstep(.0010,.0003,abs(vRest.x))*.45); }
    #endif
    base=mix(uColor,uShade,rib); sh1=uShade*(1.-rib*.16);
    #ifdef SHEET
    if(uPat>.5){ vec2 m=vec2(vUv.x*uSheet.x,1.-vUv.y)*uSheet.y; float k=0.,w=.075; vec2 f=abs(fract(m/w)-.5); if(uPat<1.5)k=step(f.y,.25); else if(uPat<2.5)k=step(f.x,.25); else if(uPat<3.5)k=step(f.x,.20)*.42+step(f.y,.20)*.42+max(step(abs(f.x-.40),.016),step(abs(f.y-.40),.016))*.38; else if(uPat<4.5)k=step(length((fract(m/.042)-.5)),.22); else k=step(abs(fract((m.x+m.y)/w)-.5),.22); k=min(k,1.); base=mix(base,uCol3,k); sh1=mix(sh1,uCol3S,k); }
    #endif
    #if !defined(SHEET)&&!defined(FORM)
    if(uPat>.5){ float k=motif(uPat,vZone,vRest,normalize(vN)); base=mix(base,uCol3,k); sh1=mix(sh1,uCol3S,k); }
    #endif
    
    #ifdef STUECK
    { int sl=int(vTeil.x+.5); if(sl>0){ base=uSC[min(sl,4)]; sh1=uSS[min(sl,4)]; } ps=0.; if(sl>3){ spec=pow(max(dot(N,H),0.),30.)*.5; seam=0.; } }
    #endif
    base=mix(base,uCol2,ps); sh1=mix(sh1,uCol2S,ps); sh2=sh1*.86; base=mix(base,base*1.12+.045,la); sh1=mix(sh1,sh1*1.12+.03,la); base=mix(base,uCol3,go); sh1=mix(sh1,uCol3S,go); base=mix(base,uTie,kr); sh1=mix(sh1,uTie*vec3(.70,.64,.74),kr); sh2=sh1*.86; line=max(line*.75,seam*.35+smoothstep(.0016,.0002,cu)*.35);
    if(uKind>9.5&&uKind<14.5&&uBA.z<.5)line=max(line,smoothstep(.0015,.0004,abs((uBA.x-vZone.x)*.18-.026))*.4); soft*=1.1; rimk=.8;
    ao=smoothstep(.20,.0,vZone.x-.0)*.0; if(uKind>9.&&uKind<19.&&uTopOn>.5){float o=cutTop(vZone,vRest.z);if(o>.012)discard;ao+=smoothstep(-.020,.0,o)*.22;}
    #ifdef FOLDS
    if(uPleat>.01)fd=folds(vZone,vRest);
    #endif
    #ifdef STUECK
    { float o=1.-vTeil.z; ao+=smoothstep(.14,.75,o)*.55; tal=smoothstep(.30,.42,-vTeil.w)*.9; line=max(line,smoothstep(.70,.90,-vTeil.w)*.22); base=mix(base,base*1.05+.015,smoothstep(.30,.62,vTeil.w)*.55); }
    #endif
    if(uKind>3.5&&uKind<4.5||uKind>13.5&&uKind<15.)spec=pow(max(dot(N,H),0.),24.)*.32;
  #endif
  #ifdef SHOE
    if(vZone.w<.5&&vZone.z<1.868)discard;
    { float h=vRest.y,z=vRest.z,t=vZone.z,u=min(vUv.x,1.-vUv.x); vec3 w=vec3(.97,.97,.95),ws=vec3(.72,.75,.84);
      if(vZone.w>.5){ /* Stiefel: glattes Leder, schmale Borte, Absatz und Sohle dunkel */ float sl=1.-kante(h-.0150),bo=1.-kante(t-uSchaft-.045),ab=strich(t-uSchaft-.045,.004); float rv=kante(.012-abs(u-.25))*up2(h,t); base=mix(uColor,uCol2,bo); sh1=mix(uShade,uCol2S,bo); base=mix(base,uShade*.42,sl); sh1=mix(sh1,uShade*.32,sl); line=max(strich(h-.0150,.0006)*.8,ab*.7)+rv*.45; sh2=sh1*.80; spec=pow(max(dot(N,H),0.),26.)*.42; } else {
      float so=1.-kante(h-.0240),up=1.-so,coll=1.-kante(t-1.945),str=so*kante(.0016-abs(h-.0165)),un=1.-kante(h-.0050);
      float zu=up*(1.-coll)*kante(.118-u)*kante(.082-z)*step(1.95,t)*step(.0,z),f=fract(t<2.05?h*88.:z*88.),sch=zu*kante(.27-abs(f-.5))*kante(.108-u); // Zunge und Schnuerung
      float pan=up*(1.-coll)*(1.-kante(.150-u))*step(z,.082); // Seite: zwei schraege Streifen, Fersenkappe
      float q=z+.55*(h-.040),stp=pan*kante(.0040-abs(q-.010))+pan*kante(.0040-abs(q-.0245)); stp*=step(2.,t+.06)*kante(.064-h); float fer=up*(1.-coll)*(1.-kante(z+.040+.25*(h-.03)))*kante(.066-h);
      float a=clamp(max(max(stp,coll),fer),0.,1.); base=mix(uColor,uCol2,a); sh1=mix(uShade,uCol2S,a); base=mix(base,mix(uColor,uShade,.75),zu); base=mix(base,w,max(so,sch)); sh1=mix(sh1,ws,max(so,sch)); base=mix(base,uCol2,max(str,un)); sh1=mix(sh1,uCol2S,max(str,un));
      line=strich(h-.0240,.0006)*.8*step(1.99,t)+strich(z-.090-.0*u,.0005)*up*step(1.99,t)*.6; line=max(line,zu*strich(abs(f-.5)-.27,.045)*kante(.112-u)*.75); line=max(line,up*(1.-coll)*step(z,.084)*step(-.004,z)*strich(u-.126,.004)*.6); line=max(line,up*step(z,-.02)*strich(z+.040+.25*(h-.03),.0005)*kante(.066-h)*.55); line=max(line,strich(t-1.945,.0025)*.6);
      sh2=sh1*.84; spec=pow(max(dot(N,H),0.),40.)*.12; } }
  #endif
  #ifdef HAIR
    float cap=step(abs(vMat-uCapId),.1); float s=texture2D(uMap,vec2(vUv.x*1.,vUv.y)).r; vec4 cp=texture2D(uCap,vUv); if(cap>.5){ if(uAns>.5){ /* Scheitelfrisuren: weicher Haaransatz statt Zacken */ vec4 cw=texture2D(uCap,vUv,5.); float fein=(sin(vUv.x*620.)*.5+sin(vUv.x*1430.)*.5)*smoothstep(.0022,.0007,fwidth(vUv.x)); if(cw.a<.52+fein*.05)discard; s=cp.a>.5?dot(cp.rgb,vec3(.33)):.55; s*=smoothstep(.45,.80,cw.a)*.25+.75; } else { if(cp.a<.5)discard; s=dot(cp.rgb,vec3(.33)); } }
    if(uZug>.5&&vMat<.9){ /* straff nach hinten gekaemmt: feine Linien laufen zum Zopfansatz */ vec2 z=vec2(length(vec2(vRest.x,vRest.z+.02)),vRest.y-.205); float w=atan(vRest.x,-vRest.z-.0)*7.+vRest.y*(vRest.x>0.?-9.:9.); float a=fract(sin(floor(w*2.6)*12.99)*437.5),l=abs(fract(w*2.6)-.5); s=mix(s,.30+.70*a,.55*smoothstep(.06,-.02,vRest.z)); s-=smoothstep(.42,.5,l)*.35*smoothstep(.06,-.02,vRest.z); }
    float acc=0.; vec3 ac=vec3(1.); if(abs(vMat-uHide)<.1)discard; if(abs(vMat-uAccN)<.1){acc=1.;ac=uAcc;}
    float tp=smoothstep(uHR.y,uHR.x,vHy)*uTipA; vec3 cb=mix(uColor,uTip,clamp(tp*1.25,0.,1.)),cs=mix(uShade,uTipSh,clamp(tp*1.25,0.,1.));
    float rid=(vMat-floor(vMat+.05))/.08; if(uStrA>.01&&acc<.5&&cap<.5){ float k=step(rid,uStrA)*step(.012,rid); cb=mix(cb,uStr,k); cs=mix(cs,uStrS,k); } 
    #ifdef BAKE
    s=.7; float st=1.;
    #else
    float st=smoothstep(.35,.95,s); if(uZ2>.01)st=mix(st,smoothstep(.40,.46,st)*.34+.66,uZ2);
    #endif
     base=cb*mix(.80,1.04,st); sh1=cs*mix(.86,1.02,st); sh2=sh1*.86; if(acc>.5){base=ac*mix(.9,1.,s);sh1=uAccS;sh2=sh1*.86;}
    ao=(1.-st)*.10+cap*.25; soft*=1.3;
    // Glanzring: Band quer zu den Straehnen, gezackt durch die Straehnentextur
    vec3 vn=normalize((viewMatrix*vec4(N,0.)).xyz); vec3 vl=normalize((viewMatrix*vec4(L,0.)).xyz); float y=vn.y+(s-.7)*.34+vl.x*vn.x*.12; float ring=smoothstep(.40,.47,y)*smoothstep(.66,.56,y); float ring2=smoothstep(.20,.24,y)*smoothstep(.31,.27,y)*.45;
    spec=(ring+ring2)*uGloss*(1.-acc)*(1.-cap)*smoothstep(.0,.35,vn.z);
  #endif
  #ifdef CLOTH
  if(!gl_FrontFacing)ao+=.30;
  #endif
  #ifdef GEAR
    { float sl=floor(vUv.x+.5); base=sl<.5?uColor:sl<1.5?uCol2:uCol3; sh1=sl<.5?uShade:sl<1.5?uCol2S:uCol3S; sh2=sh1*.80; float gl=fract(vUv.y*.999); vec3 R=reflect(-V,N); spec=smoothstep(.55,.62,sin(R.y*5.2+R.x*2.6+1.2))*gl*.45+pow(max(dot(N,H),0.),40.)*gl*.6; rimk=.9; if(!gl_FrontFacing)ao+=.12; }
  #endif
  vec3 wurf=vec3(0.);
  #if defined(CLOTH)&&!defined(SHEET)&&!defined(FORM)
  wurf=N*.10*faell; // der Oberkoerper wirft auf sich selbst keinen harten Schatten
  #endif
  float nl=dot(N,L)*.5+.5,ns=nl;
  #ifdef FACE
  ns=dot(N,Ls)*.5+.5;
  #endif
  #ifdef FACE
  float sh=shadow(vW+uVorn,normalize(vN)); // von vor der Nase aus gemessen: Haare werfen Schatten, die Nase selbst nicht
  #else
  float sh=shadow(vW+wurf,normalize(vN));
  #endif
 
  #ifdef FACE
    { float k=smoothstep(uFU.x+.045,uFU.x-.005,vUv.y); if(k>.01&&uShOn>.5)sh=min(sh,mix(1.,shadow(vW+uPony,normalize(vN)),k)); } // Schatten des Ponys auf der Stirn
    sh=mix(1.,sh,.92);
  #endif
  #ifdef BAKE
  soft*=uBs;
  #endif
  #ifndef BAKE
  if(uZ2>.01){ /* Zeichnung: harte Schattenkante, keine Verlaeufe, Kontaktschatten nur als Flaeche */ soft=mix(soft,.0035,uZ2); ao=mix(ao,smoothstep(.10,.16,ao)*.13,uZ2); tal=mix(tal,step(.42,tal)*.9,uZ2); sss*=1.-.75*uZ2; fuell=mix(fuell,min(1.,fuell+.10),uZ2); }
  #endif
  float x=nl-ao; float lit=smoothstep(.485-soft,.485+soft,x)*mix(1.,sh,smoothstep(.40,.55,ns))*(1.-tal); float deep=smoothstep(.20+soft,.20-soft,x);
  #ifdef BAKE
  if(uBk>.5){ lit=uBk<1.5?1.:0.; deep=0.; }
  #endif
  #ifdef FOLDS
  { float a=smoothstep(.0,.5,fd),b=smoothstep(.5,1.,fd); deep=max(deep,a*(1.-lit)*.9); lit*=1.-a; line=max(line,b*.42); }
  #endif
  vec3 c=mix(mix(mix(sh1,sh2,deep),mix(sh1,base,fuell),uHell),base,lit); // uHell: Himmelslicht hellt den Schatten auf
  float band=(1.-abs(lit*2.-1.))*sss; c=mix(c,c*vec3(1.05,.83,.74),band*.75);         // warme Kante am Schattenrand
  c=mix(c,sh2*vec3(.80,.66,.70),line);
  float fr=1.-max(dot(N,V),0.); float rl=smoothstep(.60,.68,fr)*smoothstep(-.05,.45,dot(N,L))*lit; float rb=smoothstep(.58,.70,fr)*smoothstep(.0,.5,dot(N,normalize(uRimDir))); if(uZ2>.01){ rl*=1.-uZ2; rb=mix(rb,smoothstep(.46,.54,rb),uZ2); spec=mix(spec,smoothstep(.16,.20,spec)*min(.62,spec*1.6+.12),uZ2); }
  #ifdef BAKE
  rl=0.; rb=0.; spec*=.0;
  #ifdef HAIR
  if(uBk<.5)spec=(ring+ring2)*uGloss*(1.-acc)*(1.-cap);
  #endif
  if(uBk>2.5){ gl_FragColor=vec4(vec3(vZone.w>.5?smoothstep(.055,-.005,vZone.z)*.8:0.),1.); return; }
  #endif
  vec3 tn=mix(uShTint,uTint,lit); if(haut>.5){ tn=mix(tn,vec3(dot(tn,vec3(.40,.45,.15)))*vec3(1.,.985,.97),.42)*(1.+.08*(1.-lit)); c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(1.10,.98,.88),.16*(1.-lit)); float kalt=clamp((uShTint.z-uShTint.x)/max(uShTint.z,.01)*2.2,0.,1.)*(1.-line); vec3 g=vec3(.35,.5,.15); vec3 ton=base*dot(c,g)/max(dot(base,g),.01); c=mix(c,ton*mix(1.,1.24,1.-lit)*mix(vec3(1.),vec3(1.05,.99,.94),kalt*(1.-lit)),kalt*mix(.80,.94,1.-lit)); } // Haut bleibt in farbigem Licht Haut
  vec3 A=c*tn; A+=base*rl*.20*uRim*rimk; A=mix(A,A*.55+vec3(.52,.66,.82)*.62*(.45+.55*base),rb*.50*uRim*rimk);
  #ifdef HAIR
    A=mix(A,min(base*1.45+.22,1.),spec*mix(.25,1.,lit)*.85);
  #else
    A+=spec*lit*vec3(1.,.97,.92);
  #endif
  // Sammelfigur: weiche Beleuchtung, Lackglanz, Umgebungslicht
  vec3 F=vec3(0.); if(uStyle>.5&&uStyle<1.5){ float wr=clamp((dot(N,L)+.45)/1.45,0.,1.)*mix(.55,1.,sh); vec3 R=reflect(-V,N); float sky=smoothstep(-.5,.9,R.y); float box1=smoothstep(.80,.88,dot(R,normalize(L+vec3(0.,.15,0.)))); float fre=pow(fr,4.);
    vec3 al=base*base; vec3 sc=al*(wr*1.08+.30*mix(vec3(.55,.52,.60),vec3(.85,.95,1.05),N.y*.5+.5)); sc+=al*vec3(.30,.07,.04)*sss*smoothstep(0.,.35,wr)*smoothstep(.75,.35,wr)*.8; sc*=1.-ao*.8; sc*=1.-line*.35; sc*=1.-smoothstep(0.,.5,fd)*.22;
    sc+=(box1*.16+pow(max(dot(N,H),0.),60.)*.35*sh)+fre*sky*.22; F=sqrt(clamp(sc,0.,1.))*uTint; 
    #ifdef HAIR
    F+=spec*.18;
    #endif
  }
  float bl_=dot(uColor,vec3(.3,.59,.11));
  #ifdef HAIR
  bl_*=mix(.85,1.1,st);
  #endif
  vec3 O=finish(A,F,lit*(1.-line),bl_); if(uStyle>1.5)O=mix(O,uStyle<2.5?vec3(.05):vec3(.2,.38,.62),line*.9);
  #ifdef GEAR
  O=mix(O,uStyle>1.5?vec3(1.):min(base*1.12+.10,1.),uGlow>1.5?step(.5,vUv.x)*step(vUv.x,1.5):uGlow);
  #endif
  if(uPick.w>0.){ float r=distance(vW,uPick.xyz); float k=smoothstep(.17,.0,r)*uPick.w; O=mix(O,vec3(1.,.30,.20),k*.45); }
  #ifdef FRONT
  if(uFront.y*uFront.y>.25&&uStyle<1.5)O=mix(O,vec3(1.,.985,.95),exp(-abs(kante(vW,uTime))*30.)*uFront.z);
  #endif
  if(uWave.y>0.){ float w=wave(vW,uWave,uTime);
  #if defined(FACE)||defined(SKIN)
  w*=step(uWaveK,.5);
  #elif defined(HAIR)
  w*=step(.5,abs(uWaveK-1.));
  #else
  w*=step(uWaveK,1.5);
  #endif
  O=mix(O,vec3(1.),w); }
  #ifdef WELT
  { vec3 im=mix(uImS,vec3(dot(uImS,vec3(.3,.5,.2))),sss*.7); im=mix(im,vec3(1.),(1.-lit)*.36); float hell=welt(vW,normalize(vN)); O*=mix(im,vec3(1.),hell); } // Haut bleibt im Schatten warm
  #endif
  #ifdef GLUT
  if(uWB.z>.004){
    #if defined(SKIN)&&defined(MORPH)
    O=mix(glut(O),O,kh);
    #else
    O=glut(O);
    #endif
  }
  #endif
  gl_FragColor=vec4(O,1.);
}`;

const EYEF = /* glsl */`
#include <common>
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
#ifdef MORPH
uniform sampler2D uMapB; uniform float uMo; varying vec2 vUa,vUb;
#endif
uniform sampler2D uMap; uniform vec3 uColor,uTint,uShTint,uCam,uLight; uniform float uAlpha,uStyle,uMode,uShOn,uPx,uTime,uWaveK; uniform vec4 uWave;
${WAVE}
${WELT}
void main(){
  #ifdef MORPH
  vec4 t=uMo>.001?mix(texture2D(uMap,vUa),texture2D(uMapB,vUb),uMo):texture2D(uMap,vUa);
  #else
  vec4 t=texture2D(uMap,vUv);
  #endif
  vec3 c=t.rgb*uColor; float a=t.a*uAlpha;
  if(uMode>.5&&uMode<1.5){ a=uAlpha; c=t.rgb*vec3(1.,.985,.985); }        // Augenweiss
  if(uMode>3.5){ a=1.; c=t.rgb; }                                 // Mund
  if(a<.02)discard;
  float bl=dot(c,vec3(.3,.59,.11));
  if(uStyle<1.5)c*=mix(vec3(1.),uTint,.8); else if(uStyle<2.5)c=vec3(smoothstep(.12,.72,bl)); else c=mix(vec3(.16,.30,.52),vec3(.985,.985,.97),smoothstep(.1,.85,bl));
  if(uWave.y>0.)c=mix(c,vec3(1.),wave(vW,uWave,uTime)*step(uWaveK,.5));
  float vis=1.; if(uAlpha<.99)vis=smoothstep(.15,.45,dot(normalize(vN),normalize(uCam-vW)));
  #ifdef WELT
  c*=mix(mix(uImS,vec3(1.),.35),vec3(1.),welt(vW,normalize(vN)));
  #endif
  gl_FragColor=vec4(c,a*vis); }`;

const DEPTHF = `#include <common>
#include <packing>
varying vec2 vUv; varying vec4 vZone;
void main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`;

const vert = VERT.replace('CUTGLSL', CUT).replace('#include <common>', '#include <common>\n#ifndef HIP\n#define HIP 1.\n#endif');
const own = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const frag = FRAG.replace('#include <common>', '#include <common>\n#include <packing>');

const bakeFrag = frag.replace('cutTop(vZone,vRest.z)>.004)discard;', 'cutTop(vZone,vRest.z)>.02)discard ;').replace('cutBot(vZone)>.004)discard;', 'cutBot(vZone)>.02)discard ;').replace('if(ct>.018||cb>.018)discard;', 'if(ct>.02||cb>.02)discard ;').replace(/discard;/g, '{}').replace(/gl_FrontFacing/g, 'true');
/** Schreibt die Farben eines Materials in Texturkoordinaten (Attribut buv) – fuer den 3D-Export */
export const bakeMat = (src, mode = 0, soft = 1) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: bakeFrag, defines: { ...src.defines, BAKE: 1 }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { ...src.uniforms, uOff: { value: new THREE.Vector2() }, uBk: { value: mode }, uBs: { value: soft } }, extensions: { derivatives: true, shaderTextureLOD: true } });

export function toon(kind, uniforms = {}, o = {}) {
  const M = GROSS && /SKIN|FACE/.test(kind), defines = { [kind]: 1, ...(M ? { MORPH: 1 } : {}), ...(GROSS && !/FACE|HAIR/.test(kind) ? { FRONT: 1 } : {}), ...(GROSS && !/HAIR|GEAR/.test(kind) ? { GLUT: 1 } : {}), ...(satz.uSM ? { WELT: 1 } : {}), ...(o.defines || {}) }; if (M) uniforms = { uMapB: null, ...(kind === 'SKIN' ? { uMusB: null, uAnaB: null } : {}), ...uniforms };
  return new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, defines, side: o.side ?? THREE.FrontSide,
    uniforms: { ...satz, ...own({ uColor: V3(1, 1, 1), uShade: V3(.8, .7, .7), uShade2: V3(.6, .5, .5), uLine: V3(.2, .1, .1), uPush: 0, ...uniforms }) }, extensions: { derivatives: true, shaderTextureLOD: true }, ...(o.mat || {}),
  });
}
export function outline(kind, src, width = 1, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines: { [kind]: 1, OUTLINE: 1, OUTLINE_W: width.toFixed(2), ...(src.defines.MORPH ? { MORPH: 1 } : {}), ...(src.defines.FRONT ? { FRONT: 1 } : {}), ...(src.defines.WELT ? { WELT: 1 } : {}), ...extra }, side: THREE.BackSide, uniforms: { ...src.uniforms }, extensions: { derivatives: true, shaderTextureLOD: true } });
}
export function eyeMat(map, mode, o = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: EYEF, defines: { PUSH: 1, ...(GROSS ? { MORPH: 1 } : {}), ...(satz.uSM ? { WELT: 1 } : {}) }, transparent: mode !== 1 && mode !== 4, depthWrite: mode === 1 || mode === 4, side: THREE.DoubleSide,
    uniforms: { ...satz, ...own({ uMap: map, ...(GROSS ? { uMapB: map } : {}), uMode: mode, uAlpha: 1, uColor: V3(1, 1, 1), uPush: 0, ...o }) } });
}
export const depthMat = () => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: DEPTHF, side: THREE.DoubleSide, uniforms: { ...satz, uPush: { value: 0 } } });

// ---------- Farben
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const toHex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
export function hsl(c) { const [r, g, b] = c, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
export function rgb(h, s, l) { h = ((h % 360) + 360) % 360; const f = (n) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
const toward = (h, t, a, m = 26) => { const d = (((t - h + 540) % 360) - 180) * a; return h + Math.max(-m, Math.min(m, d)); };
/** Schattenfarben wie im Anime: Farbton wandert, Saettigung steigt */
export function shades(c, kind) {
  const [h, s, l] = hsl(c);
  if (kind === 'skin') { const a = rgb(toward(h, 8, .55), Math.min(1, s * .72 + .06), l * (l > .6 ? .845 : .72)), b = rgb(toward(h, 0, .75), Math.min(1, s * .60 + .08), l * (l > .6 ? .70 : .52)); return [a, b, rgb(toward(h, 0, .7), Math.min(.6, s * .5 + .15), l * .30)]; }
  const gr = Math.max(...c) - Math.min(...c) < .07, cool = gr ? 228 : 250, h0 = gr ? cool : h, m = h < 75 || h > 330 ? 9 : 16, a = rgb(toward(h0, cool, .22, m), gr ? .10 + .22 * l * l : Math.min(1, s * .95 + .03), l * (l > .7 ? .835 : .66)), b = rgb(toward(h0, cool, .34, m * 1.7), gr ? .14 + .20 * l * l : s, l * (l > .7 ? .70 : .48));
  return [a, b, gr ? rgb(232, .20, Math.min(.24, .05 + l * .19)) : rgb(toward(h, 250, .3), Math.min(.6, s * .7 + .08), Math.min(.26, l * .30))];
}
