// „3D in 2D“: Aus dem raeumlichen Bild wird eine Zeichnung.
//  1. Vorlage   – die Figuren noch einmal, aber nur Form, Bauteil, Licht und Entfernung
//  2. Kulisse   – gerichteter Kuwahara-Filter und Pinselhaar: gemalter Hintergrund, frei von Figurfarben
//  3. Kanten    – Umriss, Ueberdeckung, Bauteil und scharfe Falte, jede mit eigenem Gewicht
//  4. Tusche    – Striche mit Schwung (an der Schattenseite dicker), leicht neu gezeichnet bei jeder neuen Zeichnung, dazu Papier, Folie, Raster …
import * as THREE from '../three.module.min.js';
import { U } from '../look.js';

/** Zeichenarten. takt: Bilder je Zeichnung (24 B/s) · tusche: Strichstaerke · ton: Strichfarbe 0 schwarz … 1 aus der Flaeche · wob: Unruhe der Hand · malen: Pinselradius der Kulisse · haar: Pinselhaar · papier · hgl: Linien der Kulisse · art: Zweig im Shader */
export const ARTEN = {
  tv: { l: 'TV-Anime', s: 'Klare Linien, flache Farben, gemalte Kulisse', takt: 2, tusche: 1.05, ton: .72, wob: .55, malen: 4, haar: .16, papier: 0, hgl: 0, flach: 1, art: 0 },
  gemalt: { l: 'Gemalter Film', s: 'Deckfarben, sichtbare Pinselstriche, farbige Linien', takt: 2, tusche: .92, ton: .95, wob: .60, malen: 7, haar: .85, papier: .30, hgl: 0, flach: .85, art: 1 },
  folie: { l: 'Folie 1992', s: 'Von Hand bemalte Folien, Filmkorn, Staub', takt: 3, tusche: 1.18, ton: .30, wob: .75, malen: 5, haar: .34, papier: 0, hgl: 0, flach: 1, art: 2 },
  aquarell: { l: 'Aquarell', s: 'Laufende Farbe auf rauem Papier', takt: 3, tusche: .80, ton: .85, wob: 1.0, malen: 7, haar: .10, papier: 1, hgl: .55, flach: .8, art: 3 },
  skizze: { l: 'Bleistift', s: 'Storyboard mit Schraffur und Buntstift', takt: 3, tusche: 1.0, ton: .18, wob: 1.3, malen: 4, haar: 0, papier: .9, hgl: .85, flach: 1, art: 4 },
  manga: { l: 'Manga', s: 'Schwarze Tusche und Rasterfolie', takt: 3, tusche: 1.45, ton: 0, wob: .5, malen: 4, haar: 0, papier: 0, hgl: .9, flach: 1, art: 5 },
};
export const TAKTE = { 1: 'Jedes Bild neu (24)', 2: 'Auf Zweiern (12)', 3: 'Auf Dreiern (8)', 4: 'Auf Vierern (6)' };
/** Angabe (Name, Objekt oder nichts) in volle Werte wandeln */
export function zeichenart(z) { if (!z || z === 'aus' || z.art === 'aus') return null; const c = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), q = typeof z === 'string' ? { art: z } : z, a = ARTEN[q.art] || ARTEN.tv, o = { art: q.art, takt: TAKTE[q.takt] ? +q.takt : 0, strich: c(q.strich, .3, 2.5, 1), hand: c(q.hand, 0, 3, 1), pinsel: c(q.pinsel, 0, 2, 1) }; return { ...a, name: ARTEN[o.art] ? o.art : 'tv', takt: o.takt || a.takt, tusche: a.tusche * (o.strich ?? 1), wob: a.wob * (o.hand ?? 1), haar: a.haar * (o.pinsel ?? 1), malen: Math.round(a.malen * Math.min(1.6, .6 + .4 * (o.pinsel ?? 1))) }; }

const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAUSCH = /* glsl */`
float h1(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.03+7.1)*.27+ns(p*4.1+3.3)*.15+ns(p*8.3+9.2)*.08;}`;

/* Vorlage: Form (Normale im Kamerabild), Bauteil + Licht, Entfernung */
const VORLAGE = 'gl_FragColor=vec4(normalize(mat3(viewMatrix)*(gl_FrontFacing?normalize(vN):-normalize(vN))).xy,uTeil+TEILZUSATZ+.02+.9*clamp(lit,0.,1.)*.5,-(viewMatrix*vec4(vW,1.)).z);';
const MARKE = 'gl_FragColor=vec4(O,1.);';

export class Zeichner {
  constructor(r) {
    this.r = r; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera(); this.w = 0; this.h = 0; this.K = {}; this.I = {}; this.nr = 0; this.versatz = V2(); this.blick = null;
    const mat = (f, u, d) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines: d || {}, depthTest: false, depthWrite: false }); this.mat = mat;
    /* Farbe + Maske (1 = Figur ist hier zu sehen, nicht verdeckt) */
    this.maskeM = mat('varying vec2 vU;uniform sampler2D uM,uZ,uG;uniform float uNah,uFern;void main(){vec4 g=texture2D(uG,vU);float n=texture2D(uZ,vU).r*2.-1.,d=2.*uNah*uFern/(uFern+uNah-n*(uFern-uNah));gl_FragColor=vec4(texture2D(uM,vU).rgb,g.w>0.&&g.w<d+.012+.006*d?1.:0.);}', { uM: null, uZ: null, uG: null, uNah: .1, uFern: 100 });
    /* Richtung der Formen (Strukturtensor) */
    this.richtM = mat('varying vec2 vU;uniform sampler2D uM;uniform vec2 uP;vec3 s(float x,float y){return texture2D(uM,vU+uP*vec2(x,y)).rgb;}void main(){vec3 a=s(-1.,-1.),b=s(0.,-1.),c=s(1.,-1.),d=s(-1.,0.),e=s(1.,0.),f=s(-1.,1.),g=s(0.,1.),h=s(1.,1.);vec3 X=(c+2.*e+h-a-2.*d-f)*.25,Y=(f+2.*g+h-a-2.*b-c)*.25;gl_FragColor=vec4(dot(X,X),dot(X,Y),dot(Y,Y),1.);}', { uM: null, uP: V2() });
    this.glattM = mat('varying vec2 vU;uniform sampler2D uM;uniform vec2 uP;void main(){vec4 c=vec4(0.);float w=0.;for(int i=-4;i<5;i++){float f=float(i),k=exp(-f*f/9.);c+=texture2D(uM,vU+uP*f)*k;w+=k;}gl_FragColor=c/w;}', { uM: null, uP: V2() });
    /* Pinselhaar: Rauschen, den Formen entlang verwischt */
    const n = 256, D = new Uint8Array(n * n * 4); let sd = 7; const zuf = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * n; i++) { const v = zuf(), k = zuf(); D[i * 4] = v * 255; D[i * 4 + 1] = k * 255; D[i * 4 + 2] = zuf() * 255; D[i * 4 + 3] = 255; } this.rt_ = new THREE.DataTexture(D, n, n); this.rt_.wrapS = this.rt_.wrapT = THREE.RepeatWrapping; this.rt_.minFilter = this.rt_.magFilter = THREE.LinearFilter; this.rt_.needsUpdate = true;
    this.kanteM = mat(/* glsl */`varying vec2 vU; uniform sampler2D uG,uM,uZ; uniform vec2 uRes,uTan; uniform float uNah,uFern,uHgl;
float ent(float z){float n=z*2.-1.;return 2.*uNah*uFern/(uFern+uNah-n*(uFern-uNah));}
vec3 ort(vec2 p,float d){return vec3((p/uRes*2.-1.)*uTan*d,-d);}
void main(){ ivec2 I=ivec2(gl_FragCoord.xy); vec2 p=gl_FragCoord.xy; vec4 g=texelFetch(uG,I,0); float m=texelFetch(uM,I,0).a; float E=0.,W=.5,H=0.;
  if(m>.5){ vec3 n=vec3(g.xy,sqrt(max(0.,1.-dot(g.xy,g.xy)))); vec3 P=ort(p,g.w); float id=floor(g.z),li=fract(g.z)*2.2,px=2.*uTan.y*g.w/uRes.y; float au=step(floor(mod(id,100.)),1.5); /* 1 = Auge und Mund */ float haar=step(20.,mod(id,100.))*step(mod(id,100.),69.5);
    for(int i=0;i<4;i++){ ivec2 o=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1); ivec2 J=I+o; if(J.x<0||J.y<0||J.x>=int(uRes.x)||J.y>=int(uRes.y))continue; vec4 q=texelFetch(uG,J,0); float mq=texelFetch(uM,J,0).a; float e=0.;
      if(mq<.5){ e=1.; if(q.w>0.)e=.0; } /* Umriss; verdeckt von der Kulisse: keine Linie der Figur */
      else { float iq=floor(q.z),aq=step(floor(mod(iq,100.)),1.5); vec3 Q=ort(p+vec2(o),q.w); float ab=abs(dot(n,Q-P)); bool vorn=g.w<=q.w; float t=max(.0036,px*1.7);
        if(au+aq>.5){ e=0.; }
        else if(floor(id*.01)!=floor(iq*.01)){ e=vorn?1.:0.; }
        else { if(vorn)e=max(e,smoothstep(t,t*4.5,ab)*mix(1.,.80,haar)); bool haut=mod(id,100.)<4.5&&mod(iq,100.)<4.5; if(iq!=id&&!haut&&vorn&&!(haar>.5&&mod(iq,100.)>=20.&&mod(iq,100.)<69.5))e=max(e,.62);
          vec3 nq=vec3(q.xy,sqrt(max(0.,1.-dot(q.xy,q.xy)))); float kn=1.-dot(n,nq); if(iq==id&&haar<.5&&!haut)e=max(e,smoothstep(.42,.85,kn)*.42); } }
      E=max(E,e); }
    W=mix(1.,.42,clamp(li,0.,1.)); W*=1.+.35*clamp(-n.y,0.,1.); }
  else if(uHgl>.01){ /* Ebenen sind in 1/Entfernung gerade: nur Knicke und Spruenge bleiben uebrig */ float a=1./ent(texelFetch(uZ,I,0).r); if(1./a<uFern*.7){ float s=0.; for(int i=0;i<2;i++){ ivec2 o=i==0?ivec2(1,0):ivec2(0,1); float b=1./ent(texelFetch(uZ,I+o,0).r),c=1./ent(texelFetch(uZ,I-o,0).r); s=max(s,abs(b+c-2.*a)/a); } H=smoothstep(.0045,.028,s); vec3 q=texelFetch(uM,I,0).rgb,qx=texelFetch(uM,I+ivec2(1,0),0).rgb,qy=texelFetch(uM,I+ivec2(0,1),0).rgb; H=max(H,smoothstep(.10,.32,max(length(q-qx),length(q-qy)))*.55); H*=mix(1.,.45,smoothstep(4.,30.,1./a)); } }
  gl_FragColor=vec4(E,W,H*uHgl,m); }`, { uG: null, uM: null, uZ: null, uRes: V2(1, 1), uTan: V2(1, 1), uNah: .1, uFern: 100, uHgl: 0 });
  }
  malM(R) { return (this.K[R] ??= this.mat(/* glsl */`varying vec2 vU; uniform sampler2D uM,uT,uR; uniform vec2 uRes,uVs; uniform float uHaar,uMs;
void main(){ vec4 m=texture2D(uM,vU); if(m.a>.5){ gl_FragColor=m; return; }
  vec3 t=texture2D(uT,vU).rgb; float w=sqrt(max(0.,(t.x-t.z)*(t.x-t.z)+4.*t.y*t.y)),l1=.5*(t.x+t.z+w),l2=.5*(t.x+t.z-w); vec2 v=vec2(l1-t.x,-t.y); v=length(v)>1e-7?normalize(v):vec2(0.,1.); float A=l1+l2>1e-6?(l1-l2)/(l1+l2):0.;
  float r=float(R)*.5; float a=2.*r*clamp(1.+A,.5,2.),b=2.*r*clamp(1./(1.+A),.5,2.); mat2 SR=mat2(v.x/a,-v.y/b,v.y/a,v.x/b)*.5; int mx=int(ceil(min(float(R)*1.6,sqrt(a*a*v.x*v.x+b*b*v.y*v.y)))),my=int(ceil(min(float(R)*1.6,sqrt(a*a*v.y*v.y+b*b*v.x*v.x))));
  vec4 S[8]; vec3 Q[8]; for(int k=0;k<8;k++){ S[k]=vec4(0.); Q[k]=vec3(0.); } vec2 px=uMs/uRes; const float ze=2./float(R),et=.84;
  for(int y=-my;y<=my;y++)for(int x=-mx;x<=mx;x++){ vec2 u=SR*vec2(float(x),float(y)); float d=dot(u,u); if(d>.25)continue; vec4 c=texture2D(uM,vU+vec2(float(x),float(y))*px); if(c.a>.02)continue; c.rgb=clamp(c.rgb,0.,1.); u*=2.; float W[8]; float z,vx=ze-et*u.x*u.x,vy=ze-et*u.y*u.y,sm=0.; z=max(0.,u.y+vx);W[0]=z*z;sm+=W[0]; z=max(0.,-u.x+vy);W[2]=z*z;sm+=W[2]; z=max(0.,-u.y+vx);W[4]=z*z;sm+=W[4]; z=max(0.,u.x+vy);W[6]=z*z;sm+=W[6]; vec2 q=.70710678*vec2(u.x-u.y,u.x+u.y); vx=ze-et*q.x*q.x; vy=ze-et*q.y*q.y; z=max(0.,q.y+vx);W[1]=z*z;sm+=W[1]; z=max(0.,-q.x+vy);W[3]=z*z;sm+=W[3]; z=max(0.,-q.y+vx);W[5]=z*z;sm+=W[5]; z=max(0.,q.x+vy);W[7]=z*z;sm+=W[7]; float g=exp(-3.125*d*4.)/max(sm,1e-5); for(int k=0;k<8;k++){ float f=W[k]*g; S[k]+=vec4(c.rgb*f,f); Q[k]+=c.rgb*c.rgb*f; } }
  vec4 o=vec4(0.); for(int k=0;k<8;k++){ if(S[k].w<1e-6)continue; vec3 mi=S[k].rgb/S[k].w,va=abs(Q[k]/S[k].w-mi*mi); float s2=dot(va,vec3(1.)); float f=1./(1.+pow(900.*s2,4.)); o+=vec4(mi*f,f); } vec3 c=o.w>1e-7?o.rgb/o.w:m.rgb;
  if(uHaar>.01){ /* Pinselhaar entlang der Form, in ruhigen Flaechen schraeg */ vec2 ri=normalize(mix(vec2(.86,.5),v*sign(v.x*.86+v.y*.5+1e-4),smoothstep(.0002,.006,l1))); float f=0.,g=0.; vec2 bp=(gl_FragCoord.xy/uMs+uVs)/256.; for(int i=-6;i<7;i++){ vec2 q=bp+ri*float(i)*.0052; f+=texture2D(uR,q*1.0).r; g+=texture2D(uR,q*.31+.4).g; } f=f/13.-.5; g=g/13.-.5; float lu=dot(c,vec3(.3,.59,.11)); float k=(f*.55+g*.75)*uHaar*(.25+.75*smoothstep(.02,.35,lu)); c*=1.+k; c+=vec3(.05,.01,-.05)*g*uHaar; }
  gl_FragColor=vec4(c,0.); }`, { uM: null, uT: null, uR: this.rt_, uRes: V2(1, 1), uVs: V2(), uHaar: 0, uMs: 1 }, { R })); }
  tuscheM(R) { return (this.I[R] ??= this.mat(/* glsl */`varying vec2 vU; uniform sampler2D uC,uM,uE,uR; uniform vec2 uRes,uVs; uniform float uSd,uTu,uTon,uWob,uPap,uMs,uArt,uZeit;
${RAUSCH}
vec4 fig(vec2 p){return texture2D(uC,p/uRes);}
float papier(vec2 p){ vec2 q=p/uMs; return (fb(q*.22)+fb(q*.71+11.)*.6+texture2D(uR,q/256.*1.7).r*.22)/1.6; }
/* Strich: naechste Kante im Umkreis, Breite nach Gewicht. x = Deckung, yz = Ort der Kante, w = Kulissenlinie */
vec4 strich(vec2 q,float dick){ ivec2 I=ivec2(floor(q)); vec2 F=q-vec2(I)-.5; float b=9.,bh=9.; vec2 o=vec2(0.); for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){ ivec2 J=clamp(I+ivec2(x,y),ivec2(0),ivec2(uRes)-1); vec4 e=texelFetch(uE,J,0); if(e.r+e.b<.03)continue; float d=length(vec2(float(x),float(y))-F); if(e.r>.03){ float s=d-dick*sqrt(e.r)*(.42+e.g); if(s<b){b=s;o=vec2(J)+.5;} } else { float s=d-dick*(.10+.62*e.b); if(s<bh)bh=s; } } return vec4(smoothstep(.62,-.50,b),o,smoothstep(.62,-.50,bh)); }
void main(){ vec2 p=gl_FragCoord.xy; float ms=uMs; if(uArt>1.5&&uArt<2.5)p+=(vec2(h1(vec2(uSd,3.)),h1(vec2(uSd,8.)))-.5)*1.1*ms; /* Bildstand */
  vec2 z=p/ms; vec2 wo=(vec2(ns(z/52.+uSd*7.31),ns(z/52.-uSd*5.17+40.))-.5)*2.+(vec2(ns(z/15.+uSd*3.7+9.),ns(z/15.+uSd*6.1+70.))-.5)*.7; vec2 q=p+wo*uWob*ms;
  vec4 cp=fig(p),cq=fig(q); vec4 c=cp.a<.5&&cq.a<.5?cp:cq; bool f=c.a>.5; float st=ns(z/38.+uSd*2.9)*.65+ns(z/11.+uSd*1.3)*.35; float dick=uTu*ms*(.70+.62*st);
  vec4 s=strich(q,dick); vec3 ld=texelFetch(uC,ivec2(clamp(s.yz,vec2(0.),uRes-1.)),0).rgb; float lu=dot(ld,vec3(.3,.59,.11)); vec3 fl=pow(max(ld,0.),vec3(1.35))*.44; fl=mix(vec3(dot(fl,vec3(.3,.59,.11))),fl,1.25); vec3 ti=mix(vec3(.075,.055,.085),max(fl,0.),uTon); vec3 o=c.rgb; float a=s.x,ah=s.w*(1.-s.x)*(f?0.:1.);
  if(uArt<.5){ o=mix(o,ti,a*.96); }
  else if(uArt<1.5){ float pa=papier(p+uVs*ms); o*=mix(1.,.90+.20*pa,uPap*(f?.45:1.)); float gr=smoothstep(.12,.50,pa+.22); o=mix(o,ti,a*.92*mix(1.,gr,.35)); }
  else if(uArt<2.5){ /* Folie: Schatten auf der Kulisse, Farbauftrag leicht fleckig, Tusche deckt nicht ganz, Staub */
    if(!f){ float sh=0.; for(int i=0;i<6;i++){ vec2 k=vec2(-2.4+float(i-(i/3)*3)*1.5,3.0+float(i/3)*1.8)*ms; sh+=fig(p+k).a; } o*=1.-.20*sh/6.; } else { o*=.965+.07*fb(z*.035+floor(uSd/9.)*3.); o=mix(o,vec3(dot(o,vec3(.3,.59,.11))),.05)*vec3(1.01,1.,.97)+.012; }
    float ko=.86+.14*step(.12,texture2D(uR,z/256.*2.3+uSd*.13).r); o=mix(o,ti,a*ko); float sn=floor(uSd*.5); for(int i=0;i<4;i++){ vec2 q0=vec2(h1(vec2(sn,float(i)*3.1)),h1(vec2(sn+4.,float(i)*7.7)))*uRes; vec2 e=p-q0; float an=h1(vec2(sn,float(i)+20.))*6.28; e=mat2(cos(an),-sin(an),sin(an),cos(an))*e/ms; float gr=1.+2.2*h1(vec2(sn+2.,float(i))); float k=smoothstep(gr,gr*.4,length(e*vec2(.35+.5*h1(vec2(sn,float(i)+9.)),1.))); o=mix(o,h1(vec2(sn,float(i)+5.))>.5?vec3(.95,.94,.9):vec3(.1),k*.55*step(.35,h1(vec2(sn+1.,float(i)+50.)))); } }
  else if(uArt<3.5){ /* Aquarell: Farbe laeuft, sammelt sich am Rand, Papier scheint durch */
    vec2 lz=(vec2(fb(z*.030+3.),fb(z*.030+50.))-.5)*(f?2.2:9.)*ms; vec4 c2=fig(q+lz); if((c2.a>.5)==f)o=c2.rgb; vec2 e=vec2(2.6*ms,0.); vec3 gx=fig(q+lz+e.xy).rgb-fig(q+lz-e.xy).rgb,gy=fig(q+lz+e.yx).rgb-fig(q+lz-e.yx).rgb; float ra=smoothstep(.05,.42,length(gx)+length(gy)); float pa=papier(p+uVs*ms*(f?0.:1.)); vec3 pp=vec3(.985,.968,.935); float dk=1.-dot(o,vec3(.3,.59,.11)); float pig=fb(z*.016+20.)*.7+fb(z*.09)*.3; o=mix(o,pow(max(o,0.),vec3(1.28)),ra*.75); o=mix(o,vec3(dot(o,vec3(.3,.59,.11))),-.16); float dn=(f?.90:.70)+(pig-.5)*(f?.16:.52)-(pa-.5)*.50; o=mix(pp,o,clamp(dn+dk*.14,0.,1.)); o*=.955+.09*pa; vec2 rd=min(p,uRes-p)/ms; float rn=min(rd.x,rd.y)+(fb(z*.022)-.5)*46.; o=mix(pp*(.965+.07*pa),o,f?1.:smoothstep(6.,17.,rn)); vec3 se=mix(ti,vec3(.30,.20,.17),.35); float br=smoothstep(.10,.42,pa); o=mix(o,se,max(a*.88,ah*.62)*mix(1.,br,.55)); }
  else if(uArt<4.5){ /* Bleistift */
    float pa=papier(p); vec3 pp=vec3(.972,.958,.925)*(.965+.07*pa); float l=dot(o,vec3(.3,.59,.11)); vec4 s2=strich(q+vec2(1.7,-1.2)*ms*(ns(z/70.+uSd)-.2)*2.,dick*.62); float gr=smoothstep(.18,.62,pa+.18); float du=smoothstep(.62,.12,l); vec2 h=mat2(.82,.57,-.57,.82)*z; float hx=h.x+ns(z/26.)*3.4+uSd*1.7; float la=.62+.5*ns(vec2(floor(hx/7.),h.y*.045)); float s1=smoothstep(.46*la,.20*la,abs(fract(hx/7.)-.5)*(1.55-.75*du)),s3=smoothstep(.40*la,.16*la,abs(fract((h.y+ns(z/24.+9.)*4.)/7.6)-.5)*1.25); float sf=(s1*smoothstep(.72,.40,l)*.60+s3*smoothstep(.36,.16,l)*.55)*(f?1.:.62); vec3 bunt=mix(pp,o,(f?.40:.22)*(.55+.75*gr)); o=mix(bunt,vec3(.20,.20,.25),clamp(sf,0.,1.)*gr*.80); vec3 bl=mix(vec3(.15,.15,.20),ti,uTon); o=mix(o,bl,clamp(max(max(a,s2.x*.55),max(ah*.62,s2.w*.30*(f?0.:1.))),0.,1.)*mix(.62,1.,gr)); }
  else { /* Manga: Tusche, Raster, weisser Rand um die Figuren */
    float l=dot(o,vec3(.3,.59,.11)); if(!f)l=l*.72+.26; vec2 r=mat2(.7071,.7071,-.7071,.7071)*(p/ms)/(f?3.4:3.9); vec2 k=fract(r)-.5; float pu=length(k); float ab=f?.62:.70; float to=clamp((ab-l)/.42,0.,1.); float t=l>ab?0.:smoothstep(-.10,.10,sqrt(to*.24+.028)-pu); if(l<(f?.20:.26))t=1.; float wr=0.; if(!f){ for(int i=0;i<12;i++){ float w=float(i)*.5236; wr=max(wr,fig(p+vec2(cos(w),sin(w))*3.2*ms).a); } } o=mix(vec3(.985,.98,.965),vec3(.055,.05,.06),t*(1.-wr)); float bh=ah*(1.-wr); o=mix(o,vec3(.055,.05,.06),max(a,bh*.85)); }
  gl_FragColor=vec4(o,1.); }`, { uC: null, uM: null, uE: null, uR: this.rt_, uRes: V2(1, 1), uVs: V2(), uSd: 0, uTu: 1, uTon: .7, uWob: .5, uPap: 0, uMs: 1, uArt: 0, uZeit: 0 }, { R })); }
  groesse(w, h) {
    if (this.w === w && this.h === h) return; for (const t of this.alle || []) { t.depthTexture?.dispose(); t.dispose(); } this.w = w; this.h = h; const rt = (a, b, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(2, Math.round(a)), Math.max(2, Math.round(b)), { depthBuffer: false, ...o }); t.texture.generateMipmaps = false; return t; }, N = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.G = rt(w, h, { type: THREE.FloatType, depthBuffer: true, ...N }); this.M = rt(w, h); this.E = rt(w, h, N); this.C = rt(w, h); this.aus = rt(w, h); this.T1 = rt(w / 2, h / 2, { type: THREE.HalfFloatType }); this.T2 = rt(w / 2, h / 2, { type: THREE.HalfFloatType }); this.alle = [this.G, this.M, this.E, this.C, this.aus, this.T1, this.T2];
  }
  lauf(m, ziel) { this.q.material = m; this.r.setRenderTarget(ziel); this.r.render(this.s, this.c); }
  /** Zwilling eines Materials, der statt Farbe die Vorlage schreibt. teil: Nummer des Bauteils */
  zwilling(m, teil) {
    let z = m.userData.vorlage; if (!z) { const auge = m.uniforms.uMode !== undefined, zusatz = m.defines?.HAIR ? '0.' : m.defines?.STUECK ? 'floor(vTeil.x+.5)' : m.defines?.GEAR ? 'floor(mod(vUv.x+.5,3.))' : '0.'; let f = m.fragmentShader; if (auge) f = f.replace('gl_FragColor=vec4(c,a*vis);', 'if(a*vis<.5)discard; gl_FragColor=vec4(0.,0.,uTeil+.5,-(viewMatrix*vec4(vW,1.)).z);'); else if (f.includes(MARKE)) f = f.replace(MARKE, VORLAGE.replace('TEILZUSATZ', zusatz)); else return null; z = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: 'uniform float uTeil;\n' + f, defines: { ...m.defines }, side: m.side, uniforms: { ...m.uniforms, uTeil: { value: 0 } }, extensions: { ...m.extensions }, transparent: false }); z.toneMapped = false; m.userData.vorlage = z; m.addEventListener('dispose', () => z.dispose()); }
    z.uniforms.uTeil.value = teil; return z;
  }
  /** Bauteil: 1 Auge/Mund, 2 Haut, 3 Gesicht, 20 Haar, 70+ Kleidung und Dinge (je Netz eigene Nummer) */
  vorlage(cam, L) {
    const { r } = this, weg = [], neu = []; let n = 0; L.forEach((g, i) => { let k = 70; g.traverse((m) => { if (!m.isMesh || !m.visible) return; const s = m.material, d = s.defines || {}, au = s.uniforms?.uMode !== undefined; let z = null; if (!m.userData.line && !m.userData.ghost && !d.OUTLINE && s.isShaderMaterial && (au ? s.uniforms.uMode.value === 1 || s.uniforms.uMode.value === 4 : s.fragmentShader?.includes(MARKE))) { const t = au ? 1 : d.SKIN ? 2 : d.FACE ? 3 : d.HAIR ? 20 : ((k = Math.min(95, k + 5)), k); z = this.zwilling(s, (i + 1) * 100 + t); } if (z) { neu.push([m, s]); m.material = z; n++; } else { m.visible = false; weg.push(m); } }); });
    r.setRenderTarget(this.G); r.setClearColor(0, 0); r.clear(); if (n) for (const g of L) r.render(g, cam, false); for (const [m, s] of neu) m.material = s; for (const m of weg) m.visible = true; r.setRenderTarget(null);
  }
  /** Alles zusammen. haupt: gezeichnetes Bild mit Tiefe, L: Gruppen der Figuren, z: Zeichenart, nr: laufende Nummer der Zeichnung. Ergebnis: this.aus */
  zeichne(haupt, cam, L, z, nr) {
    const { r } = this, w = haupt.width, h = haupt.height, ms = h / 1080; this.groesse(w, h); const auto = r.autoClear; r.autoClear = false; const ly = cam.layers.mask; cam.layers.set(0); this.vorlage(cam, L); cam.layers.mask = ly;
    const tx = haupt.texture, tz = haupt.depthTexture, S = (m, o) => { for (const k in o) { const u = m.uniforms[k]; if (u.value?.isVector2) u.value.set(...o[k]); else u.value = o[k]; } return m; }, R = [w, h];
    this.lauf(S(this.maskeM, { uM: tx, uZ: tz, uG: this.G.texture, uNah: cam.near, uFern: cam.far }), this.M); const q = z.malen > 0; let bild = this.M;
    /* Pinselhaar wandert mit dem Schwenk, damit die Kulisse nicht hinter einer Mattscheibe steht */ const v = cam.getWorldDirection(V3()), gi = Math.atan2(v.x, v.z), ni = Math.asin(Math.max(-1, Math.min(1, v.y))), pr = 540 / Math.tan(cam.fov * Math.PI / 360); this.versatz.set(-gi * pr, ni * pr);
    if (q) { this.lauf(S(this.richtM, { uM: tx, uP: [1.5 / w, 1.5 / h] }), this.T1); this.lauf(S(this.glattM, { uM: this.T1.texture, uP: [2 / w, 0] }), this.T2); this.lauf(S(this.glattM, { uM: this.T2.texture, uP: [0, 2 / h] }), this.T1); const rad = Math.max(2, Math.min(9, z.malen)); this.lauf(S(this.malM(rad), { uM: this.M.texture, uT: this.T1.texture, uRes: R, uVs: [this.versatz.x, this.versatz.y], uHaar: z.haar, uMs: Math.max(.5, ms) }), this.C); bild = this.C; }
    const ty = Math.tan(cam.fov * Math.PI / 360); this.lauf(S(this.kanteM, { uG: this.G.texture, uM: bild.texture, uZ: tz, uRes: R, uTan: [ty * cam.aspect, ty], uNah: cam.near, uFern: cam.far, uHgl: z.hgl }), this.E);
    const dick = z.tusche * Math.max(.62, ms), rr = Math.max(2, Math.min(6, Math.ceil(dick * 1.32 * 1.6 + .6))); this.lauf(S(this.tuscheM(rr), { uC: bild.texture, uE: this.E.texture, uRes: R, uVs: [this.versatz.x, this.versatz.y], uSd: nr % 97, uTu: z.tusche * Math.max(.62, ms) / ms, uTon: z.ton, uWob: z.wob, uPap: z.papier, uMs: ms, uArt: z.art }), this.aus); r.autoClear = auto; return this.aus;
  }
  weg() { for (const t of this.alle || []) { t.depthTexture?.dispose(); t.dispose(); } }
}
/** Flache Farbflaechen in den Figuren einschalten (0 … 1) */
export const flach = (k) => { if (U.uZ2) U.uZ2.value = k; };
