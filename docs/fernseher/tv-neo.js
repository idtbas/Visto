/* tv-neo.js · Televisor Λ, a concept: the 1930 Nipkow principle rebuilt with today's parts.
   One disc of toughened glass, 30 cm across, spins in vacuum on a magnetic bearing at 14,400 rpm.
   Instead of 30 holes it carries one spiral of 180 resonant metasurface lenses (the light makes
   about 100 round trips in a thin cavity layer, which is where the strong dispersion of
   0.133 rad/nm comes from); instead of a neon lamp, three wavelength-agile lasers
   (638/520/450 nm, each tunable by a few nanometres), each split into up to 24 beams with a
   modulator of their own. The beams pass every lens side by side, a brush of points: one lens
   writes a band of lines, 180 lenses times 12 beams are the 2160 lines of 4K. The wavelength
   steers the direction the light leaves the screen in. The colour hardly changes over 6 nm,
   the direction does: Λ steers. Time is shared by whole turns: one revolution per pupil, so the
   wavelength only has to change in the gap between two lenses.

   Light that enters a pupil is thrown back by the retina along its own path (the red-eye
   effect). A photodiode behind the disc hears that echo, so the set knows where pupils are
   without any camera, and spends its light on them only: every eye gets its own exact
   perspective. Without an echo it falls back to sweeping all directions.

   Pass 1 (scene): each picture that leaves the screen ("view": a fixed direction, or the
   exact perspective of one tracked pupil) is rendered into a tile of an atlas, as finely as
   the set writes it or as this screen can show it, whichever is less. A loupe gets a tile of
   its own that holds only the patch under the glass, at the set's full resolution.
   Pass 2 (physics): for every pixel of the screen and the observer's eye we add up the
   lens passes that reach it: which line, which beam and how well it is aimed (per colour,
   if the colours are not matched), when it was written (closed form of the eye's or the
   camera's integration over the periodic passes, so the 60 Hz of this screen never aliases
   with the disc), what the modulator sent at that moment (phase error = picture rolls),
   laser speckle, scan bow, spot size and modulation bandwidth. */
(function () {
'use strict';
const VS = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

/* ---------------- pass 1: the scene, one view per tile ---------------- */
const FS_SRC = `#version 300 es
precision highp float;
uniform sampler2D uSrc,uUiA,uUiB;
uniform vec4 uMap,uCrop;
uniform vec2 uTile,uTS;
uniform float uScene,uT,uAsp,uD,uTh,uPer,uEx,uEy,uRetro,uRel,uJaw,uYaw,uBlink,uUi,uUiZ;
out vec4 o;
mat3 HR;
const vec3 HC=vec3(0.,.02,-.13);const float HS=.6;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float sdE(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-5);}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float sdBox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
vec3 lin(vec3 c){return c*c*(c*.2+.8);}
/* --- the dummy head (a ventriloquist's, as in the very first television pictures) --- */
float face(vec3 q){
 vec3 qa=vec3(abs(q.x),q.yz);
 float d=sdE(q-vec3(0.,.07,0.),vec3(.33,.4,.35));
 d=smin(d,sdE(q-vec3(0.,-.13,.05),vec3(.25,.23,.27)),.1);
 d=smin(d,sdE(qa-vec3(.13,-.08,.19),vec3(.12,.1,.11)),.07);
 d=smin(d,sdCap(q,vec3(0.,.05,.3),vec3(0.,-.05,.4),.042),.045);
 d=smin(d,sdE(qa-vec3(.33,.0,-.02),vec3(.045,.1,.07)),.03);
 d=smax(d,-(length(qa-vec3(.125,.085,.315))-.085),.035);
 return d;
}
const vec3 JB=vec3(.125,.16,.35),JC=vec3(0.,-.335,.12);
vec2 mapH(vec3 p){
 vec3 q=transpose(HR)*(p-HC)/HS,qa=vec3(abs(q.x),q.yz);
 float j=uJaw*.075,dj=sdBox(q-JC,JB);
 vec2 r=vec2(smax(face(q),-dj,.006),1.);
 vec3 qj=q+vec3(0.,j,0.);float dJ=max(face(qj),sdBox(qj-JC,JB)-.004);if(dJ<r.x)r=vec2(dJ,3.);
 float de=length(qa-vec3(.125,.085,.268))-.07;if(de<r.x)r=vec2(de,2.);
 float db=smin(sdCap(q,vec3(0.,-.36,-.06),vec3(0.,-.8,-.06),.115),sdE(q-vec3(0.,-1.04,-.08),vec3(.64,.33,.3)),.07);if(db<r.x)r=vec2(db,4.);
 float dt=min(sdE(vec3(abs(q.x)-.078,q.y+.665,q.z-.17),vec3(.08,.05,.035)),length(q-vec3(0.,-.665,.19))-.035);if(dt<r.x)r=vec2(dt,5.);
 r.x*=HS;return r;
}
vec3 nrmH(vec3 p){const vec2 e=vec2(1.,-1.)*.0012;return normalize(e.xyy*mapH(p+e.xyy).x+e.yyx*mapH(p+e.yyx).x+e.yxy*mapH(p+e.yxy).x+e.xxx*mapH(p+e.xxx).x);}
vec3 curtain(vec3 ro,vec3 rd){
 float t=(-.75-ro.z)/rd.z;vec3 h=ro+rd*t;
 float ph=h.x*17.+.9*sin(h.y*2.1+h.x*2.3);
 vec3 n=normalize(vec3(-cos(ph)*.65,0.,1.)),L=normalize(vec3(-.3,.45,1.));
 vec2 sc=h.xy-vec2(.05,.12);float spot=exp(-dot(sc,sc)*1.3);
 float dif=max(dot(n,L),0.);
 vec3 c=vec3(.36,.035,.045)*(.18+1.05*dif*spot)+vec3(.9,.35,.3)*pow(max(dot(reflect(rd,n),L),0.),10.)*.1*spot;
 c*=1.-smoothstep(.2,.75,-h.y)*.75;
 return c;
}
vec3 headScene(vec3 ro,vec3 rd,vec3 vdir){
 vec3 bc=HC+vec3(0.,-.2,0.)*HS;vec3 oc=ro-bc;float b=dot(oc,rd),c=dot(oc,oc)-.62*.62,h=b*b-c;
 if(h<0.)return curtain(ro,rd);
 float t=max(0.,-b-sqrt(h)),tE=-b+sqrt(h);vec2 m=vec2(1.,0.);bool hit=false;
 for(int i=0;i<64;i++){m=mapH(ro+rd*t);if(m.x<.0008){hit=true;break;}t+=m.x*.9;if(t>tE)break;}
 if(!hit)return curtain(ro,rd);
 vec3 p=ro+rd*t,n=nrmH(p),q=transpose(HR)*(p-HC)/HS,qa=vec3(abs(q.x),q.yz);
 float id=m.y,gl=.25;vec3 base;
 if(id<1.5||(id>2.5&&id<3.5)){
  base=vec3(.86,.68,.55);
  vec3 ck=qa-vec3(.17,-.1,.24);base=mix(base,vec3(.93,.47,.42),.55*exp(-dot(ck,ck)*80.));
  float lip=smoothstep(.028,.0,abs(q.y+.175-(id>2.5?-uJaw*.075:0.)))*smoothstep(.11,.08,abs(q.x))*step(.2,q.z);base=mix(base,vec3(.58,.1,.1),lip*.9);
  float br=smoothstep(.02,.0,abs(q.y-.205-.03*cos(qa.x*14.-1.7)))*step(.05,qa.x)*step(qa.x,.21)*step(.18,q.z);base=mix(base,vec3(.12,.07,.05),br);
  float hy=mix(.27,-.08,smoothstep(.22,-.2,q.z));float hair=smoothstep(hy-.012,hy+.012,q.y)*(1.-smoothstep(.31,.36,qa.x)*step(q.y,.1));
  base=mix(base,vec3(.13,.08,.05),hair);gl=mix(.22,.6,hair);
  if(id<1.5&&sdBox(q-JC,JB)>-.014&&uJaw>.02&&q.y<-.15)base=vec3(.16,.02,.03);
 }else if(id<2.5){
  vec3 ec=vec3(sign(q.x)*.125,.085,.268),e=normalize(q-ec),w=normalize(transpose(HR)*vdir);
  float ca=dot(e,w);base=vec3(.95,.93,.9);
  if(ca>.86)base=vec3(.16,.32,.62)*(.7+.3*sin(atan(e.y,e.x)*24.));
  if(ca>.955)base=vec3(.02);
  if(q.y-ec.y>.07-.15*uBlink)base=vec3(.82,.64,.52);
  gl=.9;
 }else if(id<4.5){
  base=vec3(.08,.1,.18);
  if(q.y>-.75&&qa.x<.24&&q.z>-.02)base=vec3(.92);
  if(q.y>-.61)base=vec3(.84,.66,.54);
  gl=.12;
 }else{base=vec3(.72,.06,.08)*(.85+.15*step(.5,fract(q.x*30.+q.y*30.)));gl=.35;}
 vec3 L1=normalize(vec3(-.55,.65,.62)),L2=normalize(vec3(.75,.08,.4)),L3=normalize(vec3(.25,.55,-.8)),V=-rd;
 float ao=1.;for(int i=1;i<4;i++){float hh=.012*float(i)*float(i);ao-=(hh-mapH(p+n*hh).x)*(1.4/float(i));}
 ao=clamp(ao,.3,1.);
 float dif=max(dot(n,L1),0.),fil=max(dot(n,L2),0.),rim=pow(1.-max(dot(n,V),0.),3.)*max(dot(n,L3)+.35,0.);
 float sp=pow(max(dot(n,normalize(L1+V)),0.),36.)*gl;
 return base*(vec3(1.,.95,.88)*dif*1.05+vec3(.45,.55,.85)*fil*.3+.16*ao)*ao+vec3(1.)*sp*.4+vec3(.95,.8,.7)*rim*.35;
}
/* --- a box-shaped room behind the glass, with things floating in it --- */
float sphI(vec3 ro,vec3 rd,vec4 s){vec3 oc=ro-s.xyz;float b=dot(oc,rd),c=dot(oc,oc)-s.w*s.w,h=b*b-c;if(h<0.)return -1.;return -b-sqrt(h);}
vec4 boxI(vec3 ro,vec3 rd,float b){vec3 m=1./rd,n=m*ro,k=abs(m)*b,t1=-n-k,t2=-n+k;float tN=max(max(t1.x,t1.y),t1.z),tF=min(min(t2.x,t2.y),t2.z);if(tN>tF||tF<0.)return vec4(-1.);vec3 nn=-sign(rd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);return vec4(tN,nn);}
vec4 S0,S1,S2;mat3 CR;const vec3 CB=vec3(-.04,-.36,-1.);
float exitT(vec3 o,vec3 d,out vec3 n,out float open){
 float a=uAsp*.5;vec3 bmin=vec3(-a,-.5,-1.6),bmax=vec3(a,.5,0.);
 vec3 t=max((bmin-o)/d,(bmax-o)/d);float tt=min(min(t.x,t.y),t.z);
 open=0.;if(t.x<=t.y&&t.x<=t.z)n=vec3(-sign(d.x),0.,0.);else if(t.y<=t.z)n=vec3(0.,-sign(d.y),0.);else{n=vec3(0.,0.,-sign(d.z));if(d.z>0.)open=1.;}
 return tt;
}
vec3 wallCol(vec3 h,vec3 n){
 vec2 uv;vec3 base;
 if(n.z>.5){uv=h.xy;base=vec3(.42);}else if(n.y>.5){uv=h.xz;base=vec3(.5);}else if(n.y<-.5){uv=h.xz;base=vec3(.22);}else{uv=h.zy;base=n.x>0.?vec3(.52,.42,.34):vec3(.32,.4,.52);}
 vec2 g=abs(fract(uv*8.)-.5),fw=fwidth(uv*8.)+.001;float line=max(smoothstep(.5-fw.x*1.5,.5,g.x),smoothstep(.5-fw.y*1.5,.5,g.y));
 vec3 c=mix(base,vec3(.95),line*.75);
 if(n.y>.5){float ch=mod(floor(uv.x*4.)+floor(uv.y*4.),2.);c=mix(vec3(.8),vec3(.16),ch);}
 if(n.z>.5&&abs(h.y-.02)<.09){float i=floor(clamp(h.x/uAsp+.5,0.,.999)*8.);c=vec3(i==0.||i==1.||i==4.||i==5.?1.:0.,i<4.?1.:0.,mod(i,2.)==0.&&i<7.?1.:0.)*.78;}
 return lin(c);
}
float shadowR(vec3 p,vec3 L,float dl){
 if(sphI(p,L,S0)>0.&&sphI(p,L,S0)<dl)return .25;if(sphI(p,L,S1)>0.&&sphI(p,L,S1)<dl)return .25;if(sphI(p,L,S2)>0.&&sphI(p,L,S2)<dl)return .35;
 vec3 lo=transpose(CR)*(p-CB),ld=transpose(CR)*L;vec4 bx=boxI(lo,ld,.12);if(bx.x>0.&&bx.x<dl)return .25;return 1.;
}
vec3 lightW(vec3 h,vec3 n,vec3 base){vec3 Lp=vec3(0.,.42,-.7),l=Lp-h;float dl=length(l);l/=dl;return base*(.28+1.1*max(dot(n,l),0.)/(1.+dl*dl*.6)*shadowR(h+n*.002,l,dl));}
vec3 roomCol(vec3 o,vec3 d){vec3 n;float op;float t=exitT(o,d,n,op);if(op>.5)return vec3(.02);vec3 h=o+d*t;return lightW(h,n,wallCol(h,n));}
vec3 roomScene(vec3 ro,vec3 rd,vec3 p3,float L){
 S0=vec4(-.36,-.3,-.62,.2);S1=vec4(.44,-.2,-1.18,.3);S2=vec4(.07,.12+.04*sin(uT*1.3),.2,.115);CR=rotY(uT*.6)*rotX(.55);
 vec3 n;float op;float tw=L+exitT(p3,rd,n,op);
 float tb=1e9;vec3 nb,cb;
 for(int i=0;i<3;i++){vec4 s=i==0?S0:i==1?S1:S2;float t=sphI(ro,rd,s);if(t>0.&&t<tb){tb=t;vec3 h=ro+rd*t;nb=normalize(h-s.xyz);cb=i==0?vec3(.75,.08,.06):i==1?vec3(.08,.6,.18):vec3(.1,.25,.85);}}
 vec3 lo=transpose(CR)*(ro-CB),ld=transpose(CR)*rd;vec4 bx=boxI(lo,ld,.12);
 if(bx.x>0.&&bx.x<tb){tb=bx.x;nb=CR*bx.yzw;vec3 hl=lo+ld*bx.x;vec3 a=abs(hl)/.12;float e=max(max(min(a.x,a.y),min(a.y,a.z)),min(a.x,a.z));cb=mix(vec3(.9),vec3(.05),smoothstep(.84,.88,e));}
 if(tb<tw){
  vec3 h=ro+rd*tb,V=-rd,Lp=vec3(0.,.42,-.7),l=normalize(Lp-h);
  vec3 c=lightW(h,nb,lin(cb));
  vec3 rf=reflect(rd,nb);float fr=.06+.5*pow(1.-max(dot(nb,V),0.),4.);
  c=mix(c,roomCol(h+nb*.003,rf),fr)+vec3(1.)*pow(max(dot(nb,normalize(l+V)),0.),60.)*.6;
  return c;
 }
 if(op>.5)return vec3(.02);
 vec3 h=p3+rd*(tw-L);return lightW(h,n,wallCol(h,n));
}
/* --- your video as a relief, the test card as three planes in depth --- */
vec3 srcS(vec2 uv,float lod){vec2 s=(uv-uMap.xy)*uMap.zw;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return vec3(0.);return textureLod(uSrc,s,lod).rgb;}
vec2 xy2uv(vec2 xy){return vec2(xy.x/uAsp+.5,.5-xy.y);}
vec3 relief(vec3 ro,vec3 rd){
 if(uRel<.01){float t=-ro.z/rd.z;return lin(srcS(xy2uv((ro+rd*t).xy),0.));}
 float zb=-.06,amp=.34*uRel,t0=(zb+amp*.55-ro.z)/rd.z,t1=(zb-amp*.55-ro.z)/rd.z,tp=t0,dp=1.;
 for(int i=0;i<16;i++){float t=mix(t0,t1,float(i)/15.);vec3 h=ro+rd*t;float lum=dot(srcS(xy2uv(h.xy),2.),vec3(.3,.59,.11));float dd=h.z-(zb+amp*(lum-.5));
  if(dd<0.){float tt=mix(tp,t,dp/(dp-dd));vec3 hh=ro+rd*tt;vec2 uv=xy2uv(hh.xy);vec2 e=vec2(.004,0.);
   float gx=dot(srcS(uv+e.xy,2.)-srcS(uv-e.xy,2.),vec3(.3,.59,.11)),gy=dot(srcS(uv+e.yx,2.)-srcS(uv-e.yx,2.),vec3(.3,.59,.11));
   vec3 n=normalize(vec3(-gx*amp*60.,gy*amp*60.,1.));float sh=.78+.32*max(dot(n,normalize(vec3(-.4,.5,.8))),0.);
   return lin(srcS(uv,0.))*sh;}
  tp=t;dp=dd;}
 return lin(srcS(xy2uv((ro+rd*t1).xy),0.));
}
vec3 layered(vec3 ro,vec3 rd){
 float t=(.1-ro.z)/rd.z;vec2 uv=xy2uv((ro+rd*t).xy);
 if(abs((uv.x-uMap.x)*uMap.z-.5)<.158&&abs(uv.y-.5)<.04)return lin(srcS(uv,0.));
 t=-ro.z/rd.z;uv=xy2uv((ro+rd*t).xy);vec2 d=(uv-.5)*vec2(uAsp,1.);
 if(length(d)<.434)return lin(srcS(uv,0.));
 t=(-.24-ro.z)/rd.z;uv=xy2uv((ro+rd*t).xy);d=(uv-.5)*vec2(uAsp,1.);
 vec3 c=lin(srcS(uv,0.));if(length(d)<.434)c*=.18;
 float cx=(uv.x-uMap.x)*uMap.z;if(cx<0.||cx>1.){vec2 g=abs(fract(d*8.)-.5);c=vec3(.012)+vec3(.2)*step(.47,max(g.x,g.y));}
 return c;
}
/* --- the screen as a window: ridges far behind the glass, each at its own distance, clouds at
   the horizon, and seeds of light that drift on this side of the glass, in the room --- */
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=i.x+i.y*57.;return mix(mix(h11(n),h11(n+1.),f.x),mix(h11(n+57.),h11(n+58.),f.x),f.y);}
float ridge(float x,float s){return n1(x*1.3+s)*.55+n1(x*2.9+s*1.7)*.28+n1(x*6.7+s*2.3)*.12+n1(x*15.+s)*.05;}
vec3 windowScene(vec3 rd,vec3 p3){
 vec3 sunD=normalize(vec3(.2,.07,-1.));float sd=max(dot(rd,sunD),0.),el=rd.y/length(rd.xz);
 vec3 col=mix(vec3(1.,.5,.2),vec3(.07,.17,.5),smoothstep(-.02,.17,el));
 col=mix(col,vec3(1.,.78,.45),exp(-max(el,0.)*26.)*.65);
 col+=vec3(1.,.55,.25)*pow(sd,90.)*.6+vec3(1.,.93,.78)*smoothstep(.99982,.99993,sd)*6.;
 if(rd.y>.002){vec2 cp=vec2(rd.x/rd.y*.5+uT*.006,-rd.z/rd.y*.22);float cl=n2(cp)*.55+n2(cp*2.3+3.)*.3+n2(cp*5.1)*.15;cl=smoothstep(.45,.78,cl)*smoothstep(.004,.05,rd.y);col=mix(col,vec3(1.,.62,.45)+vec3(.25,.3,.3)*pow(sd,12.),cl*.7);}
 for(int i=0;i<5;i++){
  float fi=float(i),z=-30.*pow(.42,fi)-.4,dist=uD-z;vec3 h=p3+rd*(z/rd.z);float x=h.x/dist;
  float r=ridge(x*(3.+fi*1.7)+fi*7.3,fi*3.1);
  float top=dist*(.018-.043*fi+(.082-.012*fi)*r+(i==4?.011*pow(n1(x*170.),2.):0.));
  if(h.y<top){
   float dep=(top-h.y)/dist,far=1.-fi/4.;
   vec3 c=mix(vec3(.02,.045,.05),vec3(.3,.3,.56),pow(far,1.3));
   c=mix(c,vec3(.98,.62,.42),far*.55*smoothstep(0.,.06,dep));
   c+=vec3(1.,.5,.2)*exp(-dep*110.)*(.08+.7*pow(sd,10.))*(.4+.6*far);
   col=c;
  }
 }
 for(int i=0;i<9;i++){
  float fi=float(i),z=.05+.045*fi;vec3 h=p3+rd*(z/rd.z);
  vec2 c=vec2((h11(fi*3.7+1.)-.5)*uAsp*1.05+.1*sin(uT*.23+fi*2.1),fract(h11(fi*9.1+2.)+uT*(.011+.007*h11(fi+5.)))*1.3-.65+.025*sin(uT*.7+fi));
  float r=length(h.xy-c);col+=vec3(1.,.9,.68)*(exp(-r*r*14000.)*1.3+exp(-r*42.)*.2);
 }
 return col;
}
void main(){
 vec2 f=gl_FragCoord.xy-uTile;float su=uCrop.x+f.x/uTS.x*uCrop.z,sv=uCrop.y+(floor(f.y)+.5)/uTS.y*uCrop.w;
 vec2 p=uRetro>.5?vec2((sv-.5)*uAsp,.5-su):vec2((su-.5)*uAsp,.5-sv);
 // a view is either all rays of one direction, or the exact perspective of one pupil
 vec3 p3=vec3(p,0.),E=vec3(uEx,uEy,uD),rd=uPer>.5?normalize(p3-E):normalize(vec3(-uD*tan(uTh),p.y,-uD));
 float L=uD*.5;vec3 ro=p3-rd*L,vdir=uPer>.5?normalize(E-HC):normalize(vec3(sin(uTh),0.,cos(uTh)));
 HR=rotY(uYaw);
 vec3 col=vec3(0.);
 if(uScene<.5)col=relief(ro,rd);else if(uScene<1.5)col=headScene(ro,rd,vdir);else if(uScene<2.5)col=roomScene(ro,rd,p3,L);else if(uScene<3.5)col=layered(ro,rd);else if(uScene<4.5)col=windowScene(rd,p3);
 // the menu: two sheets of light that hang in the room in front of the glass
 if(uUi>.003){
  vec4 a=texture(uUiA,xy2uv((p3+rd*(uUiZ*.3/rd.z)).xy)),b=texture(uUiB,xy2uv((p3+rd*(uUiZ/rd.z)).xy));
  // blended the way a screen designer sees it: in display values, not in light
  vec3 g=sqrt(max(col,0.));
  if(a.a>.002)g=mix(g,a.rgb/a.a,a.a*uUi);
  if(b.a>.002)g=mix(g,b.rgb/b.a,b.a*uUi);
  col=g*g;
 }
 o=vec4(sqrt(clamp(col,0.,1.)),1.);
}`;

/* ---------------- pass 2: what reaches the eye (or a camera) ---------------- */
const FS_SIM = `#version 300 es
precision highp float;
uniform sampler2D uAt,uLt;
uniform vec2 uRes,uTN,uTS,uOff,uGl;
uniform vec4 uImg,uLoupe,uLc;uniform vec2 uLs;
uniform float uAsp,uD,uEx,uK,uTh0,uDth,uNl,uN,uB,uPer,uDuty,uCur,uWin,uTau,uRS,uDel,uBow,uDisp,uSig,uSigL,uLodL,uLv,uLexp,uBlur,uSpk,uSpkS,uGlare,uRetro,uOn,uBri,uSat,uCon,uHolo,uT,uMode,uInvS,uScan;
uniform vec3 uMonoC,uSX,uSE,uST,uSS,uSA;
const vec3 RC=vec3(1.227,1.,.865);
out vec4 o;
bool gL;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/* what line l of picture v carries at u along the line. The atlas holds the picture at the
   resolution of this screen; under the loupe a tile of its own holds the patch at full
   resolution, read through the size of the spot (a mip level) */
vec3 tapA(float v,float l,float u){
 float y=(l+.5)/uNl;
 if(gL&&v==uLv){vec3 c=textureLod(uLt,vec2((u-uLc.x)/uLc.z,(y-uLc.y)/uLc.w),uLodL).rgb;return c*c;}
 vec2 tile=vec2(mod(v,uTN.x),floor(v/uTN.x));
 vec2 px=tile*uTS+vec2(clamp(u*uTS.x,.5,uTS.x-.5),clamp(y*uTS.y,.5,uTS.y-.5));
 vec3 c=texture(uAt,px/(uTN*uTS)).rgb;return c*c;
}
vec3 sig(float v,float l,float u){
 if(gL||uBlur<.35)return tapA(v,l,u);
 float b=uBlur/uTS.x;if(uBlur<1.5)return tapA(v,l,u-b)*.25+tapA(v,l,u)*.5+tapA(v,l,u+b)*.25;
 b*=.7071;return (tapA(v,l,u-2.*b)+tapA(v,l,u+2.*b))*.0625+(tapA(v,l,u-b)+tapA(v,l,u+b))*.25+tapA(v,l,u)*.375;
}
/* brightness of one periodic pass relative to its long-term mean, seen through an integration
   window of length win that ends now and an exponential memory tau (all in lens periods).
   A pass comes back every uPer lens periods: one turn of the disc for every pupil it serves. */
float tfac(float a,float win,float tau){
 win=max(win,1e-4);float m=floor(win/uPer),r=win-m*uPer;
 if(tau<1e-4){float cnt=m+(a<r?1.:0.);return cnt*uPer/max(win,uPer);}
 float q=exp(-uPer/tau),S;
 if(r<=a)S=exp(-(a-r)/tau)-exp(-a/tau);else S=(1.-exp(-a/tau))+(exp(-(uPer-r+a)/tau)-q);
 return uPer/win*(m+S/max(1.-q,1e-6));
}
/* light arriving at image point p for this eye. Up to three pictures can reach it: the
   neighbouring directions of the fan, or the beams aimed at pupils (the eye's own one and
   what spills over from others). Their weights are per colour: wavelength steers the
   direction, so unmatched colours miss the eye by different amounts. */
vec3 field(vec2 p,float pxs,float thPix,float cur){
 float u=uRetro>.5?p.y:p.x,yl=uRetro>.5?p.x:p.y,sg=gL?uSigL:uSig;
 if(u<0.||u>1.)return vec3(0.);
 float lf=(yl-uBow*(u-.5)*(u-.5))*uNl-.5,l0=floor(lf);
 vec3 tl=vec3(0.),sl=vec3(0.);mat3 W=mat3(0.);
 if(uMode>.5){
  tl=uST;sl=uSS;
  for(int k=0;k<3;k++){if(uSA[k]<.001)continue;vec3 e=vec3(uSE[k])-(uSX[k]-pxs)*(RC-1.)*uDisp;W[k]=uSA[k]*exp(-e*e*uInvS);}
 }else if(uK>1.5){
  vec3 vc=(thPix/(1.+uDisp*(RC-1.))-uTh0)/uDth;float v0=floor(vc.g+.5)-1.;
  for(int k=0;k<3;k++){float v=v0+float(k);tl[k]=v;sl[k]=v;if(v<0.||v>uK-1.)continue;vec3 dv=vc-v;W[k]=exp(-dv*dv*2.)/1.2533;}
 }else W[0]=vec3(1.);
 // lines finer than this screen can show simply blend into each other
 float lin=smoothstep(.45,.62,sg);
 vec3 acc=vec3(0.);
 for(int j=0;j<2;j++){
  float l=l0+float(j);if(l<0.||l>uNl-1.)continue;
  float dy=lf-l,wy=mix(exp(-dy*dy/(2.*sg*sg))/(2.5066*sg),1.-abs(dy),lin);if(wy<1e-3)continue;
  // uB beams pass each lens side by side: a lens writes a band of uB lines at once
  float lens=floor(l/uB),beam=l-lens*uB;
  float pos=lens+u*uDuty,sp=pos+uDel,si=floor(sp),su=(sp-si)/uDuty;if(su>1.)continue;si=mod(si,uN);
  float ls=si*uB+beam;
  for(int k=0;k<3;k++){
   vec3 w=W[k];if(w.r+w.g+w.b<.002)continue;
   // each picture is written in a turn of its own
   float a=mod(cur-pos-sl[k]*uN,uPer),tb=tfac(a,uWin,uTau);if(tb<1e-4)continue;
   acc+=wy*tb*w*sig(tl[k],ls,su);
  }
 }
 return acc;
}
void main(){
 vec2 fc=gl_FragCoord.xy-uOff;gL=false;float rim=0.,lr=0.;
 // the loupe: inside its circle the screen is looked at uLoupe.w times closer
 if(uLoupe.w>1.){vec2 dl=fc-uLoupe.xy;lr=length(dl)/uLoupe.z;if(lr<1.){gL=true;fc=uLs+dl/uLoupe.w;rim=smoothstep(1.-3.5/uLoupe.z,1.-1.5/uLoupe.z,lr);}}
 vec2 q=vec2(fc.x/uRes.x,1.-fc.y/uRes.y);
 vec2 p=(q-uImg.xy)/uImg.zw;
 // the holographic screen itself: nearly black glass with a faint diffractive sheen
 float hue=fract(q.x*.55+q.y*.35+uHolo*.6);
 vec3 sheen=(.5+.5*cos(6.2832*(hue+vec3(0.,.33,.67))))*.009*(1.-.6*uOn);
 vec3 bg=vec3(.006,.007,.008)+sheen+vec3(.012)*smoothstep(.9,.0,length((q-vec2(.2,.1))*vec2(1.,1.6)));
 vec3 col=bg;
 if(uOn>.001&&p.x>-.01&&p.x<1.01&&p.y>-.02&&p.y<1.02){
  float pxs=(p.x-.5)*uAsp,thPix=atan(uEx-pxs,uD);
  float cur=uCur-uRS*(1.-q.y);
  vec3 acc=field(p,pxs,thPix,cur);
  if(uRetro>.5)acc=vec3(dot(acc,vec3(.3,.59,.11)))*uMonoC;
  // the spot that is lit right now: its glare (visible when time runs slowly, and only
  // while the beam is on its way to this eye)
  if(uGlare>.001&&uGl.y>.001){
   float cl=mod(uCur,uN),ci=floor(cl),cf=cl-ci;
   if(cf<uDuty){
    float cu=cf/uDuty;
    vec2 nn=uRetro>.5?vec2((ci+.5)/uN,cu):vec2(cu,(ci+.5)/uN+uBow*(cu-.5)*(cu-.5));
    float sp=ci+cu*uDuty+uDel,si=floor(sp),su=(sp-si)/uDuty;si=mod(si,uN);
    // the brush: uB points one above the other, each with the colour of its own line
    float lb=clamp(floor((uRetro>.5?p.x:p.y)*uNl)-ci*uB,0.,uB-1.);
    vec3 s=su<=1.?sig(uGl.x,si*uB+lb,su):vec3(0.);
    if(uRetro>.5)s=vec3(dot(s,vec3(.3,.59,.11)))*uMonoC;
    vec2 d=(p-nn)*vec2(uAsp,1.);float hb=.5/uN*(1.-1./uB);
    if(uRetro<.5)d.y=sign(d.y)*max(abs(d.y)-hb,0.);
    float r2=dot(d,d);
    acc+=s*uGl.y*uGlare*(exp(-r2*12000.)*9.+exp(-sqrt(r2)*30.)*.7+exp(-sqrt(r2)*7.)*.12);
   }
  }
  // riding on the brush the loupe wears dark glasses: the point is that much brighter than the picture it adds up to
  if(gL)acc*=uLexp;
  // laser speckle: interference grain, decorrelated by the observer's angle and by the chirp
  if(uSpk>.001&&uRetro<.5){
   vec2 cell=floor(gl_FragCoord.xy/1.35);float k0=floor(uSpkS),fr=uSpkS-k0;
   vec3 n0=vec3(h12(cell+k0*17.13),h12(cell+k0*17.13+31.7),h12(cell+k0*17.13+63.1));
   vec3 n1=vec3(h12(cell+k0*17.13+17.13),h12(cell+k0*17.13+48.83),h12(cell+k0*17.13+80.23));
   vec3 e=mix(-log(max(n0,.002)),-log(max(n1,.002)),fr);
   acc*=1.+uSpk*(min(e,4.)-1.);
  }
  float Y=dot(acc,vec3(.2126,.7152,.0722));
  acc=max(mix(vec3(Y),acc,uSat),0.)*uCon*uBri*uOn;
  col+=acc;
 }
 if(uScan>.001){float sw=fract(uT*1.7),dx=q.x-sw;col+=vec3(.05,.004,.002)*uScan*exp(-dx*dx*60.)*(.6+.4*h12(floor(gl_FragCoord.xy/2.)+floor(uT*30.)));}
 // soft shoulder: the laser can be far brighter than this screen
 col=mix(col,.8+.2*(1.-exp(-(col-.8)/.2)),step(.8,col));
 col=col/(1.+max(col-1.,0.));
 // the loupe's glass: a little darker towards its edge, a bright rim
 if(gL){col*=1.-.3*lr*lr*lr*lr;col=mix(col,vec3(.62,.66,.7),rim);}
 o=vec4(sqrt(clamp(col,0.,1.)),1.);
}`;

function TVNEO(G) {
 const gl = G.gl;
 const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
 const pg = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
 const src = pg(FS_SRC), sim = pg(FS_SIM);
 const set = (u, U) => { for (const k in U) { const v = U[k], loc = u[k]; if (!loc) continue; if (typeof v === 'number') gl.uniform1f(loc, v); else if (v.length === 4) gl.uniform4f(loc, v[0], v[1], v[2], v[3]); else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]); else gl.uniform2f(loc, v[0], v[1]); } };
 const A = { tex: null, fb: null, Ns: 0, Nl: 0, K: 0, cols: 0, rows: 0, stamp: [], rw: 0, rh: 0 };
 const MAXT = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096, 8192);
 function atlas(tw, th, K) {
  if (A.tex && A.rw === tw && A.rh === th && A.K === K) return;
  A.rw = tw; A.rh = th;
  // no tile larger than a texture may be, and the whole atlas within a budget of pixels
  const cols = Math.max(1, Math.ceil(Math.sqrt(K))), rows = Math.ceil(K / cols);
  const k = Math.min(1, MAXT / (cols * tw), MAXT / (rows * th), Math.sqrt(22e6 / (cols * rows * tw * th)));
  const Ns = Math.max(8, Math.floor(tw * k)), Nl = Math.max(8, Math.floor(th * k));
  if (A.tex && A.Ns === Ns && A.Nl === Nl && A.K === K) return;
  if (A.tex) { gl.deleteTexture(A.tex); gl.deleteFramebuffer(A.fb); }
  A.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, A.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols * Ns, rows * Nl, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  A.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.tex, 0);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  Object.assign(A, { Ns, Nl, K, cols, rows, stamp: new Array(K).fill('') });
 }
 // the loupe's own picture: only the patch under the glass
 const LP = { tex: null, fb: null, S: 0, key: '' };
 function loupeTex(S) {
  if (LP.tex && LP.S === S) return;
  if (LP.tex) { gl.deleteTexture(LP.tex); gl.deleteFramebuffer(LP.fb); }
  LP.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, LP.tex);
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(S)) + 1, gl.RGBA8, S, S);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  LP.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, LP.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, LP.tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); LP.S = S; LP.key = '';
 }
 // the test card has its own texture, so that one viewer can watch it while another watches the video
 const testTex = gl.createTexture(); let testOK = false;
 const uiTex = [gl.createTexture(), gl.createTexture()]; let uiOK = false;
 const N = {
  setTest(el) {
   gl.bindTexture(gl.TEXTURE_2D, testTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
   gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
   testOK = true; A.stamp.fill('');
  },
  hasTest() { return testOK; },
  // the two sheets of the menu (canvases with transparency)
  setUi(a, b) {
   [a, b].forEach((el, i) => {
    gl.bindTexture(gl.TEXTURE_2D, uiTex[i]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
   });
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); uiOK = true;
  },
  /* o: everything the frame needs, see tv.js.
     o.views: pictures to (re)draw into the atlas: {tile, per, ex, th, scene, map, rel, ui, key}
     o.passes: one per eye that looks: {vp, mask, img, ex, mode, sx, se, st, ss, sa, gl, spkS, scan}
     o.loupe: {x, y, r (pixels of the first pass's viewport), zoom, crop, S, v, sig, lod, view} or nothing */
  render(o) {
   atlas(o.tw, o.th, o.tiles);
   gl.bindVertexArray(G.vao);
   gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
   // pass 1: pictures that can reach an eye and whose content changed
   gl.useProgram(src.p); gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb);
   gl.uniform1i(src.u.uUiA, 1); gl.uniform1i(src.u.uUiB, 2);
   gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, uiTex[0]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, uiTex[1]);
   gl.activeTexture(gl.TEXTURE0); gl.uniform1i(src.u.uSrc, 0);
   set(src.u, { uUiZ: o.uiZ || 0, uTS: [A.Ns, A.Nl], uT: o.tC, uAsp: o.asp, uD: o.Dsc || o.D, uEy: o.ey || 0, uRetro: o.retro, uJaw: o.jaw, uYaw: o.yaw, uBlink: o.blink, uCrop: [0, 0, 1, 1] });
   let n = 0;
   for (const v of o.views) {
    if (v.tile < 0 || v.tile >= A.K || A.stamp[v.tile] === v.key) continue; A.stamp[v.tile] = v.key; n++;
    const tx = (v.tile % A.cols) * A.Ns, ty = Math.floor(v.tile / A.cols) * A.Nl;
    gl.viewport(tx, ty, A.Ns, A.Nl);
    gl.bindTexture(gl.TEXTURE_2D, v.scene === 3 && testOK ? testTex : G.src);
    set(src.u, { uTile: [tx, ty], uScene: v.scene, uMap: v.map, uRel: v.rel, uPer: v.per ? 1 : 0, uEx: v.ex || 0, uTh: v.th || 0, uUi: uiOK ? v.ui || 0 : 0 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
   }
   const lp = o.loupe && o.loupe.view ? o.loupe : null;
   if (lp) {
    loupeTex(lp.S);
    if (LP.key !== lp.view.key) {
     LP.key = lp.view.key; const v = lp.view;
     gl.bindFramebuffer(gl.FRAMEBUFFER, LP.fb); gl.viewport(0, 0, LP.S, LP.S);
     gl.bindTexture(gl.TEXTURE_2D, v.scene === 3 && testOK ? testTex : G.src);
     set(src.u, { uTile: [0, 0], uTS: [LP.S, LP.S], uCrop: lp.crop, uScene: v.scene, uMap: v.map, uRel: v.rel, uPer: v.per ? 1 : 0, uEx: v.ex || 0, uTh: v.th || 0, uUi: uiOK ? v.ui || 0 : 0 });
     gl.drawArrays(gl.TRIANGLES, 0, 3);
     gl.bindTexture(gl.TEXTURE_2D, LP.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
   }
   // pass 2: the physics of the scan, once per eye that looks
   gl.useProgram(sim.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
   gl.viewport(0, 0, o.cw, o.ch); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
   gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lp ? LP.tex : A.tex); gl.uniform1i(sim.u.uLt, 1);
   gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(sim.u.uAt, 0);
   set(sim.u, {
    uTN: [A.cols, A.rows], uTS: [A.Ns, A.Nl], uAsp: o.asp, uD: o.D, uK: o.K, uTh0: o.th0, uDth: o.dth,
    uNl: o.Nl, uN: o.Nn, uB: o.B, uPer: o.per, uDuty: o.duty, uCur: o.cur, uWin: o.win, uTau: o.tau, uRS: o.rs, uDel: o.del, uBow: o.bow, uDisp: o.disp, uBlur: o.blur * A.Ns / o.tw,
    uLc: lp ? lp.crop : [0, 0, 1, 1], uLv: lp ? lp.v : -1, uSigL: lp ? lp.sig : 1, uLodL: lp ? lp.lod : 0, uLexp: lp && lp.exp ? lp.exp : 1,
    uSpk: o.spk, uGlare: o.glare, uRetro: o.retro, uOn: o.on, uBri: o.bri, uSat: o.sat, uCon: o.con, uT: o.t, uMonoC: o.monoC, uInvS: o.invS
   });
   for (const e of o.passes) {
    gl.viewport(e.vp[0], e.vp[1], e.vp[2], e.vp[3]); gl.colorMask(!!e.mask[0], !!e.mask[1], !!e.mask[2], true);
    set(sim.u, { uOff: [e.vp[0], e.vp[1]], uRes: [e.vp[2], e.vp[3]], uImg: e.img, uEx: e.ex, uMode: e.mode, uSX: e.sx, uSE: e.se, uST: e.st, uSS: e.ss || [0, 0, 0], uSA: e.sa, uGl: e.gl, uSig: e.sig, uSpkS: e.spkS, uHolo: e.holo, uScan: e.scan,
     uLoupe: lp && e === o.passes[0] ? [lp.x, lp.y, lp.r, lp.zoom] : [0, 0, 1, 0], uLs: lp ? [lp.sx, lp.sy] : [0, 0] });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
   }
   gl.colorMask(true, true, true, true);
   return n;
  },
  invalidate() { A.stamp.fill(''); LP.key = ''; },
  tile() { return [A.Ns, A.Nl, A.cols, A.rows]; }
 };
 return N;
}

/* ---------------- the vacuum chamber with its disc, drawn in 2D ---------------- */
const sprites = {};
function discSprite(R, Nn, K, blurred) {
 const key = R + '|' + Nn + '|' + K + '|' + (blurred ? 1 : 0);
 if (sprites[key]) return sprites[key];
 const S = Math.ceil(R * 2 + 4), cv = document.createElement('canvas'); cv.width = cv.height = S;
 const c = cv.getContext('2d'); c.translate(S / 2, S / 2);
 let g = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
 g.addColorStop(0, 'rgba(190,215,235,0.10)'); g.addColorStop(0.85, 'rgba(150,180,210,0.16)'); g.addColorStop(1, 'rgba(210,235,255,0.42)');
 c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
 c.strokeStyle = 'rgba(230,245,255,0.55)'; c.lineWidth = Math.max(1, R * 0.008); c.beginPath(); c.arc(0, 0, R - c.lineWidth / 2, 0, 7); c.stroke();
 const spiral = Nn < 100, rin = R * (spiral ? 0.58 : 0.8), rout = R * (spiral ? 0.93 : 0.97), rOf = i => spiral ? rin + (rout - rin) * (i + 0.5) / Nn : (rin + rout) / 2;
 if (blurred) {
  // spinning: every lens is everywhere along its circle, the track shimmers as a whole
  g = c.createRadialGradient(0, 0, rin, 0, 0, rout);
  g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(0.08, 'rgba(190,225,255,0.30)'); g.addColorStop(0.5, 'rgba(225,205,255,0.26)'); g.addColorStop(0.92, 'rgba(200,255,225,0.30)'); g.addColorStop(1, 'rgba(160,220,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rout, 0, 7); c.arc(0, 0, rin, 0, 7, true); c.fill();
  for (let i = 0; i < 26; i++) { const r = rin + (rout - rin) * (i + 0.5) / 26; c.strokeStyle = `rgba(255,255,255,${0.035 + 0.03 * (i % 3 === 0)})`; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
 } else {
  // one sector per viewing direction: different grating periods, different iridescence
  const nS = Math.min(Nn, 360);
  for (let j = 0; j < nS; j++) {
   const a0 = (j / nS) * Math.PI * 2 - Math.PI / 2, a1 = ((j + 1) / nS) * Math.PI * 2 - Math.PI / 2, v = K - 1 - (Math.floor(j * Nn / nS) % K), hue = K > 1 ? 190 + 150 * v / (K - 1) : 190 + 150 * j / nS;
   c.fillStyle = `hsla(${hue},70%,62%,0.12)`; c.beginPath(); c.arc(0, 0, rout, a0, a1 + 0.004); c.arc(0, 0, rin, a1 + 0.004, a0, true); c.closePath(); c.fill();
  }
  const step = 2 * Math.PI * (rin + rout) / 2 / Nn;
  if (step > 1.6) {
   const dot = Math.max(0.7, Math.min(step * 0.32, R * 0.02));
   for (let i = 0; i < Nn; i++) {
    const a = (i / Nn) * Math.PI * 2 - Math.PI / 2, r = rOf(i), v = K - 1 - (i % K), hue = K > 1 ? 190 + 150 * v / Math.max(1, K - 1) : 190 + 150 * i / Nn;
    c.fillStyle = `hsla(${hue},85%,80%,0.95)`; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, dot, 0, 7); c.fill();
   }
  } else {
   c.lineWidth = Math.max(0.8, (rout - rin) / Nn * 0.9 + 0.6);
   c.strokeStyle = 'hsla(250,70%,85%,0.8)'; c.beginPath();
   for (let i = 0; i <= Nn; i += Math.max(1, Math.floor(Nn / 1200))) { const a = (i / Nn) * Math.PI * 2 - Math.PI / 2, r = rOf(i); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
   c.stroke();
  }
 }
 // hub with the magnetic bearing
 g = c.createRadialGradient(-R * 0.05, -R * 0.05, 0, 0, 0, R * 0.2);
 g.addColorStop(0, '#f2f4f6'); g.addColorStop(0.55, '#8b9097'); g.addColorStop(1, '#3b3f45');
 c.fillStyle = '#20242c'; c.beginPath(); c.arc(0, 0, R * 0.23, 0, 7); c.fill();
 c.strokeStyle = 'rgba(90,140,255,0.55)'; c.lineWidth = R * 0.025; c.beginPath(); c.arc(0, 0, R * 0.205, 0, 7); c.stroke();
 c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.15, 0, 7); c.fill();
 if (!blurred) { c.fillStyle = '#2a2d31'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * R * 0.1, Math.sin(a) * R * 0.1, R * 0.012, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(-R * 0.004, -R * 0.2, R * 0.008, R * 0.04); }
 return (sprites[key] = cv);
}
/* st: {k (px per cm), on, laser, ang (rad), smear (rad per frame), Nn, K, cur (lens units), lensPerFrame, th, col [r,g,b]} */
function drawChamber(c, st) {
 const k = st.k, cx = 28 * k, cy = 12.6 * k, R = 24 * k, sq = 0.23, top = 12 * k;
 c.clearRect(0, 0, c.canvas.width, c.canvas.height);
 // light pipe: glass rod inside the aluminium spine, from the disc up to the screen
 const rx = 28 * k, ry0 = 0, ry1 = cy - R * sq * 0.96;
 const glow = st.laser * (0.35 + 0.65 * Math.min(1, st.lensPerFrame));
 if (glow > 0.01) {
  const [r, g2, b] = st.col;
  let gr = c.createLinearGradient(rx - 1.4 * k, 0, rx + 1.4 * k, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(${r},${g2},${b},${0.55 * glow})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(rx - 1.4 * k, ry0, 2.8 * k, ry1 - ry0);
  c.fillStyle = `rgba(255,255,255,${0.7 * glow})`; c.fillRect(rx - 0.12 * k, ry0, 0.24 * k, ry1 - ry0);
 }
 // the disc in perspective
 c.save(); c.translate(cx, cy); c.scale(1, sq);
 const Nn = st.Nn, sharp = discSprite(Math.round(R), Nn, st.K, false), blur = discSprite(Math.round(R), Nn, st.K, true);
 const sm = Math.abs(st.smear), mix = Math.min(1, Math.max(0, (sm - 0.6) / 0.9));
 if (mix < 1) {
  const n = sm < 0.015 ? 1 : Math.min(10, Math.max(2, Math.ceil(sm / 0.05)));
  c.globalAlpha = (1 - mix) / n * (n > 1 ? 1.6 : 1);
  for (let i = 0; i < n; i++) { c.save(); c.rotate(st.ang - (n > 1 ? sm * i / (n - 1) : 0)); c.drawImage(sharp, -sharp.width / 2, -sharp.height / 2); c.restore(); }
 }
 if (mix > 0) { c.globalAlpha = mix; c.save(); c.rotate(st.ang); c.drawImage(blur, -blur.width / 2, -blur.height / 2); c.restore(); }
 c.globalAlpha = 1;
 // iridescence that moves with the observer
 if (c.createConicGradient) {
  const cg = c.createConicGradient(st.th * 5 + (mix < 1 ? st.ang : 0), 0, 0);
  for (let i = 0; i <= 12; i++) cg.addColorStop(i / 12, `hsla(${i * 30},90%,65%,${i % 2 ? 0.0 : 0.16})`);
  c.globalCompositeOperation = 'screen'; c.fillStyle = cg; c.beginPath(); c.arc(0, 0, R * (Nn < 100 ? 0.93 : 0.97), 0, 7); c.arc(0, 0, R * (Nn < 100 ? 0.58 : 0.8), 0, 7, true); c.fill(); c.globalCompositeOperation = 'source-over';
 }
 // where the beam meets the lens track (back of the disc): one spot, or a streak when fast
 if (st.laser > 0.01) {
  const spiral = Nn < 100, rin = R * (spiral ? 0.58 : 0.8), rout = R * (spiral ? 0.93 : 0.97), [r, g2, b] = st.col, a = -Math.PI / 2;
  c.globalCompositeOperation = 'lighter';
  if (st.lensPerFrame > 1.2) {
   const gr = c.createLinearGradient(0, -rin, 0, -rout); gr.addColorStop(0, `rgba(${r},${g2},${b},0)`); gr.addColorStop(0.15, `rgba(${r},${g2},${b},${0.75 * st.laser})`); gr.addColorStop(0.85, `rgba(${r},${g2},${b},${0.75 * st.laser})`); gr.addColorStop(1, `rgba(${r},${g2},${b},0)`);
   c.fillStyle = gr; c.fillRect(-1.4 * k, -rout, 2.8 * k, rout - rin);
  } else {
   const rr2 = spiral ? rin + (rout - rin) * ((st.cur % Nn) + 0.5) / Nn : (rin + rout) / 2, px = Math.cos(a) * rr2, py = Math.sin(a) * rr2;
   const gr = c.createRadialGradient(px, py, 0, px, py, 3.2 * k); gr.addColorStop(0, `rgba(255,255,255,${st.laser})`); gr.addColorStop(0.12, `rgba(${r},${g2},${b},${0.9 * st.laser})`); gr.addColorStop(1, `rgba(${r},${g2},${b},0)`);
   c.fillStyle = gr; c.beginPath(); c.arc(px, py, 3.2 * k, 0, 7); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
 }
 c.restore();
 // glass lid of the vacuum chamber: reflections
 c.save(); c.translate(cx, top); c.scale(1, sq);
 let g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.35, 'rgba(255,255,255,0.02)'); g.addColorStop(0.62, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)');
 c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.07, 0, 7); c.fill();
 c.strokeStyle = 'rgba(235,245,255,0.38)'; c.lineWidth = 1.2 * k / 4; c.beginPath(); c.arc(0, 0, R * 1.07, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
 c.restore();
}

TVNEO.drawChamber = drawChamber;
window.TVNEO = TVNEO;
})();
