// Materialien: ein Cel-Shader mit Varianten fuer Haut, Gesicht, Stoff, Haar, Augen und Konturlinien.
// Farben werden direkt in Anzeigewerten gerechnet (wie Farben auf einer Animationsfolie).
import * as THREE from './three.module.min.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = { // gemeinsam fuer alle Materialien
  uLight: { value: V3(.4, .7, .6) }, uRimDir: { value: V3(-1, .3, -.6) }, uCam: { value: V3() }, uTime: { value: 0 },
  uShMap: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShOn: { value: 1 },
  uStyle: { value: 0 }, // 0 Anime, 1 Figur, 2 Manga, 3 Skizze
  uPx: { value: 1 }, uSoft: { value: .035 }, uTint: { value: V3(1, 1, 1) }, uShTint: { value: V3(1, 1, 1) }, uRim: { value: 1 },
  uLineW: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
  // Kleiderschnitt: siehe wear.js
  uTopOn: { value: 1 }, uTA: { value: new THREE.Vector4() }, uTB: { value: new THREE.Vector4() }, uBotOn: { value: 1 }, uBA: { value: new THREE.Vector4() }, uShoe: { value: 0 }, uNA: { value: new THREE.Vector4() },
  uJ: { value: Array.from({ length: 7 }, () => V3()) }, uHem: { value: Array.from({ length: 5 }, () => V3()) }, uWind: { value: new THREE.Vector4() }, // Physik
  uPick: { value: new THREE.Vector4(0, 0, 0, 0) }, // Hervorhebung: Weltposition + Staerke
};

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
#ifdef HAIR
attribute float mat; varying float vMat; varying float vHy;
#endif
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
uniform vec2 uRes; uniform float uLineW, uPx; uniform vec3 uCam; uniform float uPush;
void main(){
  vUv=uv; vZone=zone; vDef=def;
  #include <skinbase_vertex>
  vec3 objectNormal=normal;
  #ifdef FACE
  objectNormal=normalize(mix(normal,sph,.72*step(.5,zone.w)));
  #endif
  #include <skinnormal_vertex>
  vec3 transformed=position;
  #include <skinning_vertex>
  #ifdef HAIR
  vMat=mat; vHy=position.y;
  #endif
  vec4 w=modelMatrix*vec4(transformed,1.);
  vN=normalize(mat3(modelMatrix)*objectNormal);
  { // Nachschwingen: Gewebe und Saeume
    bool lf=position.x>0.; w.xyz+=(lf?uJ[0]:uJ[1])*soft.x+uJ[2]*soft.y+(zone.z>0.&&zone.y<.02?(lf?uJ[3]:uJ[4]):(lf?uJ[5]:uJ[6]))*soft.z;
    if(hem.x+hem.y+hem.z>0.){ vec3 h=uHem[0]*hem.x+(lf?uHem[1]:uHem[2])*hem.y+(lf?uHem[3]:uHem[4])*hem.z; float a=hem.x+hem.y+hem.z; h+=vN*(sin(uTime*7.3+position.x*31.+position.y*23.+position.z*27.)*.5+sin(uTime*12.1+position.x*53.-position.z*41.)*.3+.35)*uWind.w*a; float d=dot(h,vN); h-=vN*min(d,0.)*.7; w.xyz+=h; }
  } vW=w.xyz; vRest=position;
  #ifdef SHOE
  vRest=rest;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
  #ifdef PUSH
  gl_Position.z-=uPush*gl_Position.w*.0001; 
  #endif
  #ifdef OUTLINE
  vec3 vn=mat3(viewMatrix)*vN; vec2 d=vn.xy; float l=length(d); d=l>1e-4?d/l*min(1.,l*2.):vec2(0.);
  float wd=OUTLINE_W;
  #ifdef FACE
  wd*=zone.w>.5?smoothstep(.055,-.005,zone.z)*.8+.0:0.;
  #endif
  // Linienbreite: in der Naehe kraeftiger, in der Ferne nie unter einem Pixel
  float px=clamp(3.1/gl_Position.w,.62,1.9)*uLineW*wd*uPx;
  gl_Position.xy+=d*px*2./uRes*gl_Position.w; gl_Position.z+=.00006*gl_Position.w;
  #endif
}`;

const CUT = /* glsl */`
uniform float uTopOn,uBotOn,uShoe; uniform vec4 uTA,uTB,uBA;
float cutTop(vec4 q,float z){ // q: Rumpfhoehe u, Arm t, Bein t, |x|
  float c=(q.x-uTA.x)*.18; float ru=mix(uTA.w,uTA.z,smoothstep(-.02,.03,z));
  float e=(length(vec2(q.w/uTA.y,(q.x-uTB.x)/ru))-1.)*uTA.y; c=min(c,q.x>uTB.x?q.w-uTA.y:e);
  if(uTB.w>0.)c=(q.x-uTA.x)*.18, c=min(c,(uTB.w-q.x)*.13);
  c=min(c,uTB.y>0.?(uTB.y-q.y)*.22:uTB.z+.5*smoothstep(2.42,2.02,q.x)-q.w); return c; }
uniform vec4 uNA;
float cutBot(vec4 q){ return min((uBA.x-q.x)*.18,(uBA.y-q.z)*.40); }`;

const FRAG = /* glsl */`
#include <common>
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
uniform vec3 uLight,uRimDir,uCam,uColor,uShade,uShade2,uLine,uTint,uShTint; uniform float uTime,uStyle,uSoft,uShOn,uRim,uPx; uniform vec4 uPick;
uniform sampler2D uShMap; uniform mat4 uShMat;
${CUT}
float dep(vec2 p){ return unpackRGBAToDepth(texture2D(uShMap,p)); }
float shadow(vec3 w,vec3 n){
  if(uShOn<.5)return 1.; vec4 s=uShMat*vec4(w+n*.006+uLight*.004,1.); vec3 p=s.xyz*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;
  float b=p.z-.0014,o=0.; const float t=1./1536.;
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
#ifdef SKIN
uniform sampler2D uMap,uMus; uniform float uGloss,uLines;
#endif
#ifdef FACE
uniform sampler2D uMap; uniform float uGloss,uBlush; uniform vec3 uBlushCol,uLip;
#endif
#ifdef HAIR
uniform sampler2D uMap,uCap; uniform vec3 uTip,uTipSh,uAcc,uAccS; uniform float uTipA,uGloss,uCapId,uAccN,uHide; varying float vMat; varying float vHy; uniform vec2 uHR;
#endif
#ifdef CLOTH
uniform float uKind,uFold; uniform vec4 uSheet; uniform vec3 uCol2,uCol2S;
#endif
#ifdef SHOE
uniform vec3 uCol2,uCol2S;
#endif
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float noi(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  vec3 V=normalize(uCam-vW),N=normalize(vN); if(!gl_FrontFacing)N=-N;
  #ifdef OUTLINE
    #if defined(CLOTH)
      
      #if !defined(SHEET)&&!defined(FORM)
      if((uKind<9.?cutTop(vZone,vRest.z):cutBot(vZone))<0.)discard;
      #endif
    #elif defined(SHOE)
      if(vZone.z<1.868)discard;
    #elif defined(SKIN)
      if(uTopOn>.5&&cutTop(vZone,vRest.z)>.004)discard; if(uBotOn>.5&&cutBot(vZone)>.004)discard; if(uShoe>.5&&vZone.z>uShoe)discard;
    #endif
    #ifdef HAIR
      if(abs(vMat-uCapId)<.1||abs(vMat-uHide)<.1)discard;
    #endif
    vec3 lc=uLine; if(uStyle>1.5&&uStyle<2.5)lc=vec3(.05); if(uStyle>2.5)lc=vec3(.16,.30,.52);
    gl_FragColor=vec4(lc*mix(vec3(1.),uTint,.6),1.); return;
  #endif
  vec3 L=normalize(uLight); vec3 base=uColor,sh1=uShade,sh2=uShade2; float ao=0.,spec=0.,line=0.,sss=0.,rimk=1.,soft=uSoft;
  vec3 H=normalize(L+V); vec3 emi=vec3(0.);
  #ifdef SKIN
    float ct=uTopOn>.5?cutTop(vZone,vRest.z):-1.,cb=uBotOn>.5?cutBot(vZone):-1.; if(ct>.005||cb>.005)discard; if(uShoe>.5&&vZone.z>uShoe)discard;
    vec3 d=texture2D(uMap,vUv).rgb*1.02; vec3 m=texture2D(uMus,vUv).rgb; vec2 g=(m.rg-.50196)*1.8;
    N=bump(N,vW,vUv,g*vDef*1.15); float val=m.b*clamp(vDef*1.5,0.,1.);
    d=mix(vec3(1.),d,.80); base*=d; sh1*=mix(vec3(1.),d,.6); sh2*=mix(vec3(1.),d,.5);
    ao=val*.20*vDef; line=smoothstep(.42,.92,val)*uLines*.50; sss=1.;
    float cc=max(ct,cb); ao+=smoothstep(-.016,-.001,cc)*.24;
    spec=smoothstep(.0,1.,pow(max(dot(N,H),0.),36.))*uGloss*.50; soft*=1.15;
  #endif
  #ifdef FACE
    vec3 d=texture2D(uMap,vUv).rgb*1.02; base*=d; sh1*=mix(vec3(1.),d,.85); sh2*=mix(vec3(1.),d,.7); sss=1.;
    vec2 b=vec2(abs(vUv.x-.5)-.165,vUv.y-.655); float bl=exp(-dot(b*vec2(1.,1.35),b*vec2(1.,1.35))/.0042)*uBlush; bl+=exp(-dot(vec2(vUv.x-.5,vUv.y-.665)*vec2(.8,2.4),vec2(vUv.x-.5,vUv.y-.665)*vec2(.8,2.4))/.0030)*uBlush*.28;
    base=mix(base,base*uBlushCol,clamp(bl,0.,1.)); sh1=mix(sh1,sh1*uBlushCol,clamp(bl,0.,1.)*.7);
    { // kleine Schraffur auf der Wange bei starker Roete
      float hh=smoothstep(.55,.95,uBlush)*step(length(b*vec2(1.,1.9)),.052)*smoothstep(.62,.8,abs(fract((vUv.x*1.+vUv.y*.35)*46.)-.5)*2.); base=mix(base,base*uBlushCol*uBlushCol,hh*.75); }
    spec=pow(max(dot(normalize(vN),H),0.),30.)*uGloss*.22; soft*=1.3; rimk=.55;
    // Schlagschatten unter dem Kinn
    ao=smoothstep(-.012,-.032,vZone.y)*.22;
  #endif
  #ifdef CLOTH
    
    #if defined(SHEET)||defined(FORM)
    float cu=1.;
    #else
    float cu=uKind<9.?cutTop(vZone,vRest.z):cutBot(vZone); if(cu<0.)discard;
    #endif
    vec4 q=vZone; float ps=0.; 
    // Falten: zusaetzliche Stoerung der Normalen dort, wo Stoff sich staucht
    { float arm=smoothstep(.0,.2,q.y),leg=smoothstep(.0,.25,q.z); vec2 s1=arm>.5?vec2(q.y*9.,vRest.y*40.):leg>.5?vec2(vRest.x*42.+vRest.z*20.,q.z*8.):vec2(vRest.x*20.+vRest.z*8.,q.x*5.);
      float w1=noi(s1+3.),w2=noi(s1+vec2(.35,3.)),w3=noi(s1+vec2(0.,.35)+3.);
      float k=uFold*(.35+.9*exp(-pow((q.y-1.)*4.,2.))*arm+.9*exp(-pow((q.z-1.)*4.,2.))*leg+.5*exp(-pow((q.x-1.2)*1.2,2.))*(1.-arm)*(1.-leg));
      N=normalize(N+vec3((w2-w1),(w3-w1)*1.6,(w1-w2)*.4)*k); }
    float seam=smoothstep(.0014,.0004,abs(cu-.0105))*.55;  // Naht am Saum
    float cuff=step(cu,.0085);
    // Muster
    if(uKind>8.5||uKind<8.5){
      float side=1.;
      if(uKind<1.5)ps=cuff;                                        // Sport-Top, Tank: farbiger Saum
      else if(uKind<2.5)ps=cuff*step(q.x,2.2)*0.+step(q.x,-9.);
      else if(uKind<3.5)ps=max(step(abs(q.y-.30),.045)*step(.02,q.y),step(abs(q.y-.46),.02)*step(.02,q.y));       // Langarm: Ringe
      else if(uKind<4.5){ // Anzug: Paneele
        float ax=q.w; float pn=smoothstep(.0,.0012,abs(ax-(.030+.030*smoothstep(1.2,2.4,q.x)))-.0022); float t1=step(.2,q.y)*step(abs(fract(q.y*1.5+.12)-.5),.030);
        float zf=smoothstep(-.01,.02,vRest.z); ps=max((1.-pn)*step(.9,q.x)*step(q.x,3.1)*zf*step(q.y,0.),t1); ps=max(ps,step(3.1,q.x)*step(abs(q.x-3.32),.05)); ps=max(ps,step(1.70,q.y));
        float sh=step(abs(q.x-2.86-ax*1.2),.050)*step(.05,ax)*step(q.y,.05); ps=max(ps,sh); seam=max(seam,smoothstep(.0016,.0006,abs(ax-.082))*step(q.y,0.)*step(1.,q.x)*.45); }
      else if(uKind>9.5&&uKind<13.5){ float ax=abs(vRest.x); 
        float sd=smoothstep(.55,.80,normalize(vec3(sign(vRest.x)*vN.x,0.,vN.z)).x); float out1=step(.70,sd);
        if(uKind<10.5)ps=cuff; else if(uKind<11.5)ps=max(cuff,out1*step(.05,q.z)); else if(uKind<12.5)ps=max(step(.80,sd)*step(.0,q.z),step(.735,q.x)); else ps=max(step(1.80,q.z),out1*.0); 
        if(uKind>12.5&&uKind<13.5)ps=max(ps,step(.72,q.x)*0.); }
      else if(uKind>13.5&&uKind<19.){ float t1=step(.1,q.z)*step(abs(fract(q.z*1.6+.02)-.5),.026); ps=t1; float sd=smoothstep(.70,.74,normalize(vec3(sign(vRest.x)*vN.x,0.,vN.z)).x); seam=max(seam,smoothstep(.02,.0,abs(sd-.5))*.4); ps=max(ps,step(1.70,q.z)); }
    }
    #ifdef SHEET
      { vec2 e=vec2(min(vUv.x,1.-vUv.x)*uSheet.x,1.-vUv.y)*uSheet.y; float ed=min(uSheet.w>.5?9.:e.x,e.y); ps=vDef>.5&&uSheet.z<.5?1.:step(abs(ed-.020),.0055); if(uKind>21.5&&uKind<22.5)ps=step(abs(e.y-.05),.016)+step(abs(e.y-.10),.008); if(uKind>22.5&&uKind<23.5)ps=step(abs(e.y-.022),.0045); if(uKind>23.5&&uKind<24.5)ps=step(abs(e.y-.05),.012)+step(abs(e.y-.085),.006);
        if(uSheet.z>.5){ float f=fract(vUv.x*uSheet.z); ao+=smoothstep(.22,.0,f)*.30*smoothstep(.0,.15,vUv.y); seam=max(seam,smoothstep(.045,.0,min(f,1.-f))*1.3); } if(vDef>.5)ao+=.16; ao+=smoothstep(.10,.0,vUv.y)*.12; }
    #endif
    if(uKind>19.5&&uKind<20.5){ float q=vZone.x*.16+vZone.w*.35+.05*sin(vZone.w*5.); float f=fract(q*2.); ao+=smoothstep(.10,.0,min(f,1.-f))*.20; f=fract(vZone.x/6.2832*2.+.12*sin(vZone.w*2.)); seam=max(seam,smoothstep(.035,.0,min(f,1.-f))*.8); } 
    #ifndef SHEET
    if(uKind>9.5&&uKind<14.5&&uBA.z>.5){ float d=(uBA.x-vZone.x)*.18; ps=max(ps,step(d,.028)*step(.0,d)); seam=max(seam,smoothstep(.0014,.0004,abs(d-.028))); ps*=1.-step(abs(d-.014),.0016)*.0; }
    if(uKind>20.5&&uKind<21.5){ ps=step(abs(vZone.x-.935),.028); ao+=smoothstep(.35,.0,vZone.x)*.12; }
    if(uKind>24.5){ float d=(vZone.x-uNA.x)/(uNA.y-uNA.x); ps=step(abs(d-.5),.09); }
    #endif
    base=mix(uColor,uCol2,ps); sh1=mix(uShade,uCol2S,ps); sh2=sh1*.86; line=seam*.35+smoothstep(.0016,.0002,cu)*.35;
    if(uKind>9.5&&uKind<14.5&&uBA.z<.5)line=max(line,smoothstep(.0015,.0004,abs((uBA.x-vZone.x)*.18-.026))*.4); soft*=1.1; rimk=.8;
    ao=smoothstep(.20,.0,vZone.x-.0)*.0; if(uKind>9.&&uKind<19.&&uTopOn>.5){float o=cutTop(vZone,vRest.z);if(o>.012)discard;ao+=smoothstep(-.020,.0,o)*.22;}
    if(uKind>3.5&&uKind<4.5||uKind>13.5&&uKind<15.)spec=pow(max(dot(N,H),0.),24.)*.32;
  #endif
  #ifdef SHOE
    if(vZone.z<1.868)discard;
    { float h=vRest.y,z=vRest.z,t=vZone.z,ax=vRest.x; float so=smoothstep(.0245,.0238,h); float str=smoothstep(.0012,.0,abs(abs(h-.0150)-.0)-.0008)*so; 
      float inst=smoothstep(.55,.70,normalize(vN).y)*step(.018,z)*step(z,.075)*(1.-so); float lace=inst*smoothstep(.30,.42,abs(fract(z*105.)-.5))*step(abs(ax-.052),.017); float sw=0.; vec2 q=vec2(z+.005,h-.052); float a=.42; vec2 r=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a)); sw=(1.-so)*(1.-inst)*step(abs(r.y),.0055)*step(-.030,r.x)*step(r.x,.040); float coll=smoothstep(1.955,1.945,t); float toe=step(.088,z)*(1.-so);
      float heel=step(z,-.030)*(1.-so)*(1.-coll)*step(h,.07); vec3 w=vec3(.97,.97,.95),ws=vec3(.72,.75,.84); base=mix(uColor,uCol2,max(max(sw,coll),heel)); sh1=mix(uShade,uCol2S,max(max(sw,coll),heel)); base=mix(base,w,max(so,lace)); sh1=mix(sh1,ws,max(so,lace)); base=mix(base,uCol2,str); sh1=mix(sh1,uCol2S,str); line=smoothstep(.0011,.0003,abs(h-.0245))*.6+smoothstep(.0012,.0003,abs(z-.088))*(1.-so)*.45+inst*smoothstep(.0015,.0005,abs(abs(ax-.052)-.0185))*.4+smoothstep(.006,.001,abs(t-1.95))*.25; sh2=sh1*.84; spec=pow(max(dot(N,H),0.),40.)*.12; }
  #endif
  #ifdef HAIR
    float cap=step(abs(vMat-uCapId),.1); float s=texture2D(uMap,vec2(vUv.x*1.,vUv.y)).r; vec4 cp=texture2D(uCap,vUv); if(cap>.5){ if(cp.a<.5)discard; s=dot(cp.rgb,vec3(.33)); }
    float acc=0.; vec3 ac=vec3(1.); if(abs(vMat-uHide)<.1)discard; if(abs(vMat-uAccN)<.1){acc=1.;ac=uAcc;}
    float tp=smoothstep(uHR.y,uHR.x,vHy)*uTipA; vec3 cb=mix(uColor,uTip,clamp(tp*1.25,0.,1.)),cs=mix(uShade,uTipSh,clamp(tp*1.25,0.,1.));
    float st=smoothstep(.35,.95,s); base=cb*mix(.80,1.04,st); sh1=cs*mix(.86,1.02,st); sh2=sh1*.86; if(acc>.5){base=ac*mix(.9,1.,s);sh1=uAccS;sh2=sh1*.86;}
    ao=(1.-st)*.10+cap*.25; soft*=1.3;
    // Glanzring: Band quer zu den Straehnen, gezackt durch die Straehnentextur
    vec3 vn=normalize((viewMatrix*vec4(N,0.)).xyz); vec3 vl=normalize((viewMatrix*vec4(L,0.)).xyz); float y=vn.y+(s-.7)*.34+vl.x*vn.x*.12; float ring=smoothstep(.40,.47,y)*smoothstep(.66,.56,y); float ring2=smoothstep(.20,.24,y)*smoothstep(.31,.27,y)*.45;
    spec=(ring+ring2)*uGloss*(1.-acc)*(1.-cap)*smoothstep(.0,.35,vn.z);
  #endif
  #ifdef CLOTH
  if(!gl_FrontFacing)ao+=.30;
  #endif
  float nl=dot(N,L)*.5+.5; float sh=shadow(vW,normalize(vN));
  #ifdef FACE
    sh=mix(1.,sh,.92);
  #endif
  float x=nl-ao; float lit=smoothstep(.485-soft,.485+soft,x)*mix(1.,sh,smoothstep(.40,.55,nl)); float deep=smoothstep(.20+soft,.20-soft,x);
  #ifdef HAIR
    lit=mix(lit,max(lit,.0),1.);
  #endif
  vec3 c=mix(mix(sh1,sh2,deep),base,lit);
  float band=(1.-abs(lit*2.-1.))*sss; c=mix(c,c*vec3(1.05,.83,.74),band*.75);         // warme Kante am Schattenrand
  c=mix(c,sh2*vec3(.80,.66,.70),line);
  float fr=1.-max(dot(N,V),0.); float rl=smoothstep(.60,.68,fr)*smoothstep(-.05,.45,dot(N,L))*lit; float rb=smoothstep(.58,.70,fr)*smoothstep(.0,.5,dot(N,normalize(uRimDir)));
  vec3 A=c*mix(uShTint,uTint,lit); A+=base*rl*.20*uRim*rimk; A=mix(A,A*.55+vec3(.52,.66,.82)*.62*(.45+.55*base),rb*.50*uRim*rimk);
  #ifdef HAIR
    A=mix(A,min(base*1.45+.22,1.),spec*mix(.25,1.,lit)*.85);
  #else
    A+=spec*lit*vec3(1.,.97,.92);
  #endif
  // Sammelfigur: weiche Beleuchtung, Lackglanz, Umgebungslicht
  vec3 F=vec3(0.); if(uStyle>.5&&uStyle<1.5){ float wr=clamp((dot(N,L)+.45)/1.45,0.,1.)*mix(.55,1.,sh); vec3 R=reflect(-V,N); float sky=smoothstep(-.5,.9,R.y); float box1=smoothstep(.80,.88,dot(R,normalize(L+vec3(0.,.15,0.)))); float fre=pow(fr,4.);
    vec3 al=base*base; vec3 sc=al*(wr*1.08+.30*mix(vec3(.55,.52,.60),vec3(.85,.95,1.05),N.y*.5+.5)); sc+=al*vec3(.30,.07,.04)*sss*smoothstep(0.,.35,wr)*smoothstep(.75,.35,wr)*.8; sc*=1.-ao*.8; sc*=1.-line*.35;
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
  if(uPick.w>0.){ float r=distance(vW,uPick.xyz); float k=smoothstep(.17,.0,r)*uPick.w; O=mix(O,vec3(1.,.30,.20),k*.45); }
  gl_FragColor=vec4(O,1.);
}`;

const EYEF = /* glsl */`
#include <common>
varying vec2 vUv; varying vec3 vN, vW, vRest; varying vec4 vZone; varying float vDef;
uniform sampler2D uMap; uniform vec3 uColor,uTint,uShTint,uCam,uLight; uniform float uAlpha,uStyle,uMode,uShOn,uPx;
void main(){
  vec4 t=texture2D(uMap,vUv); vec3 c=t.rgb*uColor; float a=t.a*uAlpha;
  if(uMode>.5&&uMode<1.5){ a=1.; c=t.rgb*vec3(1.,.985,.985); }        // Augenweiss
  if(uMode>3.5){ a=1.; c=t.rgb; }                                 // Mund
  if(a<.02)discard;
  float bl=dot(c,vec3(.3,.59,.11));
  if(uStyle<1.5)c*=mix(vec3(1.),uTint,.8); else if(uStyle<2.5)c=vec3(smoothstep(.12,.72,bl)); else c=mix(vec3(.16,.30,.52),vec3(.985,.985,.97),smoothstep(.1,.85,bl));
  float vis=1.; if(uAlpha<.99)vis=smoothstep(.15,.45,dot(normalize(vN),normalize(uCam-vW)));
  gl_FragColor=vec4(c,a*vis); }`;

const DEPTHF = `#include <common>
#include <packing>
varying vec2 vUv; varying vec4 vZone;
void main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`;

const own = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const frag = FRAG.replace('#include <common>', '#include <common>\n#include <packing>');

export function toon(kind, uniforms = {}, o = {}) {
  const defines = { [kind]: 1, ...(o.defines || {}) };
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: frag, defines, side: o.side ?? THREE.FrontSide,
    uniforms: { ...U, ...own({ uColor: V3(1, 1, 1), uShade: V3(.8, .7, .7), uShade2: V3(.6, .5, .5), uLine: V3(.2, .1, .1), uPush: 0, ...uniforms }) }, extensions: { derivatives: true }, ...(o.mat || {}),
  });
}
export function outline(kind, src, width = 1, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, defines: { [kind]: 1, OUTLINE: 1, OUTLINE_W: width.toFixed(2), ...extra }, side: THREE.BackSide, uniforms: { ...src.uniforms }, extensions: { derivatives: true } });
}
export function eyeMat(map, mode, o = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: EYEF, defines: { PUSH: 1 }, transparent: mode !== 1 && mode !== 4, depthWrite: mode === 1 || mode === 4, side: THREE.DoubleSide,
    uniforms: { ...U, ...own({ uMap: map, uMode: mode, uAlpha: 1, uColor: V3(1, 1, 1), uPush: 0, ...o }) } });
}
export const depthMat = () => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DEPTHF, side: THREE.DoubleSide, uniforms: { ...U, uPush: { value: 0 } } });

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
  return [a, b, rgb(toward(h, 250, .3), Math.min(.6, s * .7 + .08), Math.min(.26, l * .30))];
}
