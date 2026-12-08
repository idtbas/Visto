/* tv-gl.js · picture tubes and a Nipkow disc in WebGL2.
   Pass 1 (signal): every line is decoded as that set's electronics would: composite
   signal with its colour subcarrier (PAL with delay line, NTSC with hue error),
   notch or comb filter, B&W sets showing the subcarrier dots, bandwidth per standard,
   snow, sparks, hold circuits, OSD and teletext inserted as RGB.
   Pass 2 (display): Gaussian beams on 30 to 819 lines, shadow mask, slot mask,
   aperture grille with damper wires, plain phosphor, neon lamp behind a spinning disc,
   round tubes, Fresnel lens, ion burn, interlace, halation, purity and the glass. */
(function () {
'use strict';
const VS = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS_SIG = `#version 300 es
precision highp float;
uniform sampler2D uSrc,uPrev,uOsd;
uniform vec2 uSR;uniform vec4 uMap;
uniform float uT,uSeed,uSharp,uBw,uCbw,uSat,uBri,uCon,uGhA,uGhD,uSnow,uKill,uTune,uImp,uHum,uRoll,uHH,uXS,uJit,uPers,uRed,uWorn,uDrop,uAud,uHas,uLod,uMech,uPos,uRGB,uOsdA,uCol,uRx,uFsc,uLOff,uFOff,uFrame,uHue,uVB,uHB,uDots,uMono;
out vec4 o;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 toY(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(-.14713,-.28886,.436)),dot(c,vec3(.615,-.51499,-.10001)));}
vec3 toR(vec3 y){return vec3(y.x+1.13983*y.z,y.x-.39465*y.y-.5806*y.z,y.x+2.03211*y.y);}
vec3 S(vec2 p){vec2 u=uMech>.5?p.yx:p;vec2 s=(u-uMap.xy)*uMap.zw;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return vec3(0.);return toY(textureLod(uSrc,s,uLod).rgb);}
float C(float x,float yl,float p0,float vs){vec3 c=S(vec2(x,yl));if(uCol<.5)return c.x;float ph=6.2832*uFsc*x+p0;return c.x+.85*(c.y*sin(ph)+vs*c.z*cos(ph));}
float CG(float x,float yl,float p0,float vs){float c=C(x,yl,p0,vs);if(uGhA>0.)c+=uGhA*(C(x-uGhD,yl,p0,vs)-.25);return c;}
vec3 dec(float x,float yl,float p0,float vs,float st){
 float sy=0.,su=0.,sv=0.,sw=0.;
 for(int j=0;j<8;j++){float fj=float(j)-3.5,xj=x+fj*st,c=CG(xj,yl,p0,vs),ph=6.2832*uFsc*xj+p0+uHue,w=.5+.5*cos(fj*.7854);
  if(j>=2&&j<=5)sy+=c;su+=w*c*sin(ph);sv+=w*c*cos(ph);sw+=w;}
 return vec3(sy*.25,2.*su/sw/.85,2.*vs*sv/sw/.85);
}
void main(){
 vec2 fc=gl_FragCoord.xy;float ln=floor(fc.y);float y=(ln+.5)/uSR.y;
 float ts=fract(uRoll+uVB+y*(1.-uVB));bool vb=ts<uVB;float yp=(ts-uVB)/(1.-uVB);
 float hb=sin(6.2832*(yp+uT*.37));
 float jit=(h12(vec2(ln,floor(uSeed*97.)))-.5)*uJit*.025+uJit*.008*sin(ln*.05+uT*13.);
 float tx=fract(fc.x/uSR.x*(1.-uHB)+uHB+uHH*yp*7.+uXS+jit+uHum*.0035*hb);bool hbk=tx<uHB;float xp=(tx-uHB)/(1.-uHB);
 vec3 c=vec3(0.);
 float sl=yp*uSR.y,lof=uLOff*floor(sl)+uFOff*uFrame,p0=6.2832*fract(lof),vs=uCol>1.5?1.:(mod(floor(sl),2.)<.5?1.:-1.);
 float dx=uBw/uSR.x;
 if(!vb&&!hbk&&uHas>.5){
  if(uRGB>.5){c=S(vec2(xp,yp));}
  else if(uCol<.5||uRx>1.5){
   vec2 q=vec2(xp,yp);
   float yl=S(q).x*.4+(S(q-vec2(dx,0.)).x+S(q+vec2(dx,0.)).x)*.22+(S(q-vec2(2.*dx,0.)).x+S(q+vec2(2.*dx,0.)).x)*.08;
   float yb=(S(q-vec2(3.*dx,0.)).x+S(q+vec2(3.*dx,0.)).x)*.5;
   float sh=uSharp*1.7-.3-max(-uTune,0.)*1.2;yl+=sh*(yl-yb)*.6;
   if(uGhA>0.){vec3 g=S(q-vec2(uGhD,0.))*.5+S(q-vec2(uGhD+dx*1.5,0.))*.5;yl+=uGhA*(g.x-.25);c.yz+=uGhA*.5*g.yz;}
   c.x=yl;
   if(uCol>.5&&uMono<.5){float cw=dx*(1.5+5.*uCbw);vec2 uv=vec2(0.);float yo=1./uSR.y;
    for(int i=-3;i<=3;i++){float w=1.-abs(float(i))*.25;uv+=w*(S(vec2(xp+float(i)*cw,yp)).yz+S(vec2(xp+float(i)*cw,yp-yo)).yz);}
    c.yz+=uv*.125;}
  } else {
   float st=.25/uFsc;
   vec3 d=dec(xp,yp,p0,vs,st);
   float yb=(S(vec2(xp-3.*dx,yp)).x+S(vec2(xp+3.*dx,yp)).x)*.5;
   float sh=uSharp*1.7-.3-max(-uTune,0.)*1.2;
   if(uMono>.5){
    float raw=CG(xp,yp,p0,vs);float l=mix(d.x,raw,uDots);
    c.x=l+sh*(l-yb)*.6;
   } else {
    c.x=d.x+sh*(d.x-yb)*.6;
    vec2 uv=d.yz;
    if(uCol<1.5){float yo=1./uSR.y;vec3 d2=dec(xp,yp-yo,p0-6.2832*uLOff,-vs,st);uv=(uv+d2.yz)*.5;}
    c.yz=uv;
   }
  }
 }
 float sn=uSnow*(1.-uRGB*.85);
 if(sn>0.){
  float k=floor(fc.x*.6),f=fract(fc.x*.6),sd=fract(uSeed)*517.;
  float nx=mix(h12(vec2(k,ln)+sd),h12(vec2(k+1.,ln)+sd),f)-.5,nz=h12(fc+sd*1.7)-.5;
  c.x=mix(c.x,.36,sn*.55)+(nx*1.25+nz*.55)*sn*1.45;
  c.yz+=vec2(h12(fc*.5+sd*3.)-.5,h12(fc*.5+sd*5.)-.5)*sn*.4*(1.-uKill);
 }
 c.yz*=(1.-uKill)*(1.-uMono);
 float tp=max(uTune,0.);c.x+=tp*tp*.28*sin(6.2832*(fc.x*.37+ln*.5+uAud+uT*3.));
 if(uImp>0.){float r=h12(vec2(ln*.37,floor(uSeed*1000.)));
  if(r<uImp*.035){float s0=h12(vec2(ln,floor(uSeed*500.)));float len=.01+.07*h12(vec2(ln*3.,floor(uSeed*300.)));
   if(abs(fc.x/uSR.x-s0)<len){float w=h12(fc+uSeed);c.x+=uPos>.5?(w>.2?1.2:.6):(w>.35?1.:-.7)*.95;}}}
 c.x*=1.-uHum*.25*(.5+.5*hb);
 c.x=c.x*uCon+uBri;c.yz*=uSat*uCon;
 vec3 rgb=uMono>.5?vec3(c.x):toR(c);
 if(vb||hbk)rgb=vec3(0.);
 if(uOsdA>0.){vec4 od=texture(uOsd,vec2(fc.x/uSR.x,y));rgb=mix(rgb,od.rgb,od.a*uOsdA);}
 rgb.r*=uRed;rgb=max(rgb,0.);
 rgb=rgb/(1.+uWorn*rgb*1.5);
 rgb*=uDrop;
 vec3 pv=texture(uPrev,fc/uSR).rgb;
 o=vec4(max(min(rgb,1.),pv*uPers-.006),1.);
}`;
const FS_DSP = `#version 300 es
precision highp float;
uniform sampler2D uSig,uMag;
uniform vec2 uRes,uSR;
uniform vec4 uGeo,uLp,uMg,uScan;
uniform vec3 uTemp,uPhos;
uniform float uCurv,uPitch,uMask,uFocus,uBloom,uConv,uHalo,uGlare,uPowX,uPowY,uDot,uHeat,uDeg,uT,uPin,uBreath,uVcol,uShape,uMono,uIl,uField,uFlick,uIon,uDamp,uFres,uKey,uMech,uAsp,uGrain;
out vec4 o;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 beams(vec2 T,float NL,float s0,float fw,float bl){
 vec3 acc=vec3(0.);
 for(int c=0;c<3;c++){
  if(uMono>.5&&c>0){acc[c]=acc[0];continue;}
  vec2 Tc=T;
  if(c==0)Tc+=uConv*(vec2(.0022,.0012)+T*vec2(.0035,.0028)-vec2(.0017,.0014));
  if(c==2)Tc+=uConv*(vec2(-.0016,.0019)-T*vec2(.003,.0024)+vec2(.0015,.0012));
  if(Tc.x<0.||Tc.x>1.)continue;
  float ly=Tc.y*NL-.5,l0=floor(ly),a=0.;
  for(int k=-1;k<=2;k++){
   float l=l0+float(k);if(l<0.||l>NL-1.)continue;
   float dv=texture(uSig,vec2(Tc.x,(l+.5)/NL))[c];
   float L=pow(dv,2.4)*(1.+uIl*(abs(mod(l,2.)-uField)<.5?.5:-.5));
   float sg=s0*(1.+bl*1.7*sqrt(L));float se=sqrt(sg*sg+fw*fw*.0833);
   float d=ly-l;a+=L*exp(-.5*d*d/(se*se))/se;
  }
  acc[c]=a*.3989;
 }
 return acc;
}
float disc(vec2 T,float NL){
 float lx=T.x*NL-.5,l0=floor(lx),a=0.;
 for(int k=-1;k<=1;k++){float l=l0+float(k);if(l<0.||l>NL-1.)continue;float dv=texture(uSig,vec2(T.y,(l+.5)/NL)).r;a+=pow(dv,1.6)*smoothstep(.64,.36,abs(lx-l));}
 return a;
}
vec3 mask(vec2 p,float pit){
 vec3 m;
 if(uMask<.5){
  float a=pit*.57735,h=a*.866;float r0=floor(p.y/h-.5);m=vec3(0.);
  for(int i=0;i<2;i++){float rr=r0+float(i);float sh=mod(rr,2.)*.5;float k0=floor(p.x/a-sh);
   for(int j=0;j<2;j++){float kk=k0+float(j);vec2 dc=vec2((kk+sh+.5)*a,(rr+.5)*h);vec2 d=p-dc;float v=exp(-dot(d,d)/(2.*.1*a*a));
    float ci=mod(kk+2.*rr,3.);m+=v*vec3(ci<.5,ci>.5&&ci<1.5,ci>1.5);}}
  m*=3.6;
 }else{
  float u=fract(p.x/pit)*3.;vec3 d=abs(vec3(u)-vec3(.5,1.5,2.5));d=min(d,3.-d);m=smoothstep(.66,.34,d);
  if(uMask<1.5){float H=pit*1.55;float ci=floor(p.x/pit);float v=fract(p.y/H+mod(ci,2.)*.5);m*=smoothstep(0.,.07,v)*smoothstep(1.,.88,v);m*=3.35;}else m*=2.95;
 }
 return m;
}
void main(){
 vec2 P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
 float zoom=1.,lr=0.;
 if(uLp.w>1.01){vec2 d=P-uLp.xy;lr=length(d);if(lr<uLp.z){P=uLp.xy+d/uLp.w;zoom=uLp.w;}}
 vec2 q=P/uRes,s=q*2.-1.;
 float NL=uSR.y;
 vec3 col=vec3(0.);
 float rr;
 if(uMech>.5){
  // Nipkow disc behind a magnifying lens: vertical lines traced by spiral holes, lit by a neon plate
  vec2 l=s*vec2(uAsp,1.);float r2=dot(l,l);l*=1.+.1*r2;
  vec2 A=vec2(.36,.84);
  vec2 T=l/A*.5+.5;T.x+=.012*(T.y-.5)*(T.y-.5)*NL/30.;
  float fl=1.-uFlick*(.5-.5*cos(6.2832*12.5*uT));
  float inA=step(0.,T.x)*step(T.x,1.)*step(0.,T.y)*step(T.y,1.);
  float v=disc(T,NL)*inA*uHeat;
  float glow=uHeat*.05*exp(-dot(l,l)*1.5);
  col=uPhos*(v*1.35*fl+glow);
  rr=length(s);
  col*=smoothstep(1.,.86,rr);
  col+=uGlare*(.03*smoothstep(.75,.0,length((s-vec2(-.35,-.45))*vec2(1.,1.3)))+.008);
 } else {
 vec2 R=s*(1.+uCurv*vec2(.075*s.y*s.y+.02*s.x*s.x,.1*s.x*s.x+.02*s.y*s.y));
 if(uShape>.5&&uShape<1.5)R=s*(1.+uCurv*.09*dot(s,s));
 if(uMg.z>0.){vec2 d=q-uMg.xy;d.x*=uAsp;float r2=dot(d,d);R+=uMg.z*.045*vec2(-d.y,d.x)/(r2+.012)*exp(-r2*5.);}
 if(uDeg>0.)R+=uDeg*.012*vec2(sin(R.y*6.+uT*31.4),cos(R.x*5.+uT*27.));
 float apl=dot(textureLod(uSig,vec2(.5),12.).rgb,vec3(.333));
 float br=1.+uBreath*.07*(apl-.3);
 R.x*=1.+uKey*R.y;
 R.x=(R.x-uGeo.z)/(uGeo.x*br*uPowX);
 float vs=uGeo.y*br*uPowY*mix(1.,.0035,uVcol);
 R.y=(R.y-uGeo.w)/vs;
 R.x*=1.+uPin*.08*R.y*R.y;
 vec2 T=R*.5+.5;
 float fw=NL/(uRes.y*vs*zoom);
 float s0=mix(.62,.27,uFocus)*(1.+(1.-uHeat)*1.6)*(1.+uDeg*.6);
 if(T.y>-.01&&T.y<1.01&&T.x>-.01&&T.x<1.01){
  col=beams(T,NL,s0,fw,uBloom);
  vec3 hl=pow(textureLod(uSig,clamp(T,0.,1.),3.5).rgb,vec3(2.4))*.55+pow(textureLod(uSig,clamp(T,0.,1.),5.5).rgb,vec3(2.4))*.45;
  col+=hl*uHalo*.28;
  if(uScan.x>.5){float l=floor(T.y*NL);float par=mod(l,2.);float ts=(floor(l*.5)+clamp(T.x,0.,1.)*.82)/(NL*.5)*.92+.08;float age=fract(uScan.y-ts)+(abs(par-uScan.z)<.5?0.:1.);col*=uScan.w*exp(-age/vec3(.05,.007,.003));}
 }
 float pe=uPitch*zoom;
 if(uMono<.5){
  vec3 m=mask(P,uPitch);
  col*=mix(vec3(1.),m,smoothstep(1.5,3.6,pe));
  vec2 pu=(texture(uMag,q).rg-.5)*2.;
  if(uMg.z>0.){vec2 d=q-uMg.xy;d.x*=uAsp;pu+=uMg.z*1.6*normalize(d+1e-4)*exp(-dot(d,d)*14.);}
  if(uDeg>0.)pu+=uDeg*.9*vec2(sin(q.x*8.+uT*23.),cos(q.y*7.-uT*19.));
  float pa=clamp(length(pu),0.,1.)*.85;
  if(pa>0.){float w1=.5+.5*cos(atan(pu.y,pu.x));col=mix(col,w1*col.brg+(1.-w1)*col.gbr,pa);}
  if(uDamp>0.){float py=uRes.y*.5/zoom;for(int i=0;i<2;i++){float wy=i==0?-.333:.333;if(uDamp<1.5&&i==1)continue;if(uDamp<1.5)wy=0.;float d=(s.y-wy)*py;col*=1.-.75*exp(-d*d*.9);}}
  col*=uTemp;
 } else {
  col=col.r*uPhos*(1.+uGrain*(h12(floor(P/max(1.,zoom*.7)))-.5)*.16);
 }
 if(uIon>0.){vec2 d=s*vec2(uAsp,1.);col*=mix(vec3(1.),vec3(.7,.6,.48),uIon*exp(-dot(d,d)*7.));}
 float boost=min(9.,inversesqrt(max(uPowX*uPowY,1e-4)));
 col*=uHeat*boost;
 if(uDot>0.){vec2 dd=(q-.5)*vec2(uAsp,1.);float r=dot(dd,dd);col+=uDot*(uMono>.5?uPhos:vec3(.92,.96,1.))*(exp(-r*2500.)*4.+exp(-r*260.)*.35);}
 if(uFres>0.){float r=length(s*vec2(uAsp,1.));col*=1.-uFres*.1*pow(.5+.5*sin(r*160.),3.);}
 vec2 a=abs(s);
 if(uShape>.5&&uShape<1.5){rr=length(s);col*=smoothstep(1.,.97,rr);}
 else rr=pow(pow(a.x,5.)+pow(a.y,5.),.2);
 col*=.62+.38*smoothstep(1.02,uShape>1.5&&uShape<2.5?.75:.55,rr);
 float flat_=uShape>1.5&&uShape<2.5?.4:1.;
 float refl=smoothstep(.62,.0,length((s-vec2(-.42,-.5))*vec2(.85,1.45)))*.055*flat_+smoothstep(.86,1.,rr)*.03;
 col+=uGlare*(vec3(.034,.037,.036)*(1.-.25*rr)+refl);
 }
 col=col/(1.+max(col-1.,0.)*.35);
 if(uLp.w>1.01){float d=abs(lr-uLp.z);col=mix(col,vec3(.75),smoothstep(2.4,.6,d)*.8);if(lr>uLp.z&&lr<uLp.z+10.)col*=.45+.055*(lr-uLp.z);}
 o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;

function TVGL(cv) {
 const gl = cv.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
 if (!gl) return null;
 const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
 const pg = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
 const tex = (w, h, mip, data, fmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const f = fmt || gl.RGBA8; gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, f === gl.RG8 ? gl.RG : gl.RGBA, gl.UNSIGNED_BYTE, data || null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
 const sig = pg(FS_SIG), dsp = pg(FS_DSP);
 const magD = new Uint8Array(32 * 24 * 2).fill(128);
 const G = {
  gl, sig, dsp, s: [], fb: [], w: 0, SW: 0, NL: 0,
  mag: tex(32, 24, false, magD, gl.RG8), magD, magF: new Float32Array(32 * 24 * 2), magDirty: false,
  src: tex(1, 1, true, new Uint8Array([0, 0, 0, 255])), srcW: 1, srcH: 1, srcEl: null,
  osd: tex(1, 1, false, new Uint8Array([0, 0, 0, 0])), vao: gl.createVertexArray()
 };
 G.setLines = (SW, NL) => {
  if (SW === G.SW && NL === G.NL) return;
  for (const t of G.s) gl.deleteTexture(t); for (const f of G.fb) gl.deleteFramebuffer(f);
  G.s = [tex(SW, NL, true), tex(SW, NL, true)];
  G.fb = G.s.map(t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return f; });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); G.SW = SW; G.NL = NL; G.w = 0;
 };
 G.upload = (el, w, h) => {
  gl.bindTexture(gl.TEXTURE_2D, G.src);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D); G.srcW = w; G.srcH = h; return true; } catch (e) { return false; }
 };
 G.uploadOsd = el => { gl.bindTexture(gl.TEXTURE_2D, G.osd); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el); } catch (e) { } };
 G.render = (cw, ch, U1, U2) => {
  if (G.magDirty) { const d = G.magD, F = G.magF; for (let i = 0; i < F.length; i++) d[i] = Math.max(0, Math.min(255, Math.round(128 + F[i] * 127))); gl.bindTexture(gl.TEXTURE_2D, G.mag); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 32, 24, gl.RG, gl.UNSIGNED_BYTE, d); G.magDirty = false; }
  gl.bindVertexArray(G.vao);
  const wI = G.w, rI = 1 - wI, SW = G.SW, NL = G.NL;
  let u = sig.u; gl.useProgram(sig.p); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb[wI]); gl.viewport(0, 0, SW, NL);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.src); gl.uniform1i(u.uSrc, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.s[rI]); gl.uniform1i(u.uPrev, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.osd); gl.uniform1i(u.uOsd, 2);
  gl.uniform2f(u.uSR, SW, NL);
  for (const k in U1) { const v = U1[k], loc = u[k]; if (!loc) continue; if (typeof v === 'number') gl.uniform1f(loc, v); else if (v.length === 4) gl.uniform4f(loc, v[0], v[1], v[2], v[3]); else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]); else gl.uniform2f(loc, v[0], v[1]); }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindTexture(gl.TEXTURE_2D, G.s[wI]); gl.generateMipmap(gl.TEXTURE_2D);
  u = dsp.u; gl.useProgram(dsp.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.s[wI]); gl.uniform1i(u.uSig, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.mag); gl.uniform1i(u.uMag, 1);
  gl.uniform2f(u.uRes, cw, ch); gl.uniform2f(u.uSR, SW, NL);
  for (const k in U2) { const v = U2[k], loc = u[k]; if (!loc) continue; if (typeof v === 'number') gl.uniform1f(loc, v); else if (v.length === 4) gl.uniform4f(loc, v[0], v[1], v[2], v[3]); else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]); else gl.uniform2f(loc, v[0], v[1]); }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  G.w = rI;
 };
 return G;
}
window.TVGL = TVGL;
})();
