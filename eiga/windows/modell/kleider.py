"""Die Kollektion. ../bl/bin/python -I kleider.py <f|m> [name ...]"""
import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from naeh import *
from daten_pack import Pack
HAUPT,ZWEIT,HEMD,TIE,KNOPF,INNEN=range(6)
def ref(P,W,Bd,Q,k=4):
    """Teile an die Stoffflaeche binden: Gewichte der naechsten Punkte"""
    d,i=cKDTree(P).query(Q,k=k);w=1/(d+.001)**2;w/=w.sum(1,keepdims=True);n=len(Q);M=csr_matrix((w.ravel(),(np.repeat(np.arange(n),k),i.ravel())),shape=(n,len(P)));return M@W,M@Bd
def verdicke(P,T,d,naht=None):
    """duenne Platte mit Rand"""
    N=normalen(P,T);n=len(P);E=rand_(T);A=np.concatenate([P,P-N*d]);F=np.concatenate([T,T[:,::-1]+n,np.stack([E[:,1],E[:,0],E[:,0]+n],1),np.stack([E[:,1],E[:,0]+n,E[:,1]+n],1)]);na=np.full(n,.06) if naht is None else naht;return A,F,np.concatenate([na,na])
def gitter(m,k):
    i=np.arange(m-1);a=(i[:,None]*k+np.arange(k-1)[None]).ravel();b=((i+1)[:,None]*k+np.arange(k-1)[None]).ravel();return np.concatenate([np.stack([a,b,a+1],1),np.stack([a+1,b,b+1],1)])
def rundgitter(k,m):
    """k Lagen, jede ein geschlossener Ring aus m Punkten"""
    a=np.arange(k-1);return np.concatenate([gitter(k,m),np.stack([a*m+m-1,(a+1)*m+m-1,a*m],1),np.stack([a*m,(a+1)*m+m-1,(a+1)*m],1)])
def teile_ring(a,m,zu=True):
    b=np.concatenate([a,a[:1]]) if zu else a;l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(b,axis=0),axis=1))];t=np.linspace(0,l[-1],m+1)[:m] if zu else np.linspace(0,l[-1],m);return np.stack([np.interp(t,l,b[:,k]) for k in range(b.shape[1])],1)
def glattring(a,k=6,zu=True):
    a=a.copy()
    for _ in range(k):
        if zu:a=.5*a+.25*(np.roll(a,1,0)+np.roll(a,-1,0))
        else:a[1:-1]=.5*a[1:-1]+.25*(a[:-2]+a[2:])
    return a
def schatten(P,T,L,n=40,weit=.055):
    """wie frei ein Punkt liegt (1 = ganz frei), Koerper wirft mit"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    N=normalen(P,T);K=L.hin(L.P1,L.W1);V=np.concatenate([P,K]);F=np.concatenate([T,L.T1+len(P)]);b=BVHTree.FromPolygons([tuple(v) for v in V.tolist()],F.tolist(),all_triangles=True)
    i=np.arange(n)+.5;r=np.sqrt(i/n);a=np.pi*(1+5**.5)*i;D=np.stack([r*np.cos(a),r*np.sin(a),np.sqrt(1-r*r)],1);u=ein(np.cross(N,[.31,.77,.55]));v=np.cross(N,u);o=np.empty(len(P));wirf=b.ray_cast
    for j in range(len(P)):
        q=Vector((P[j]+N[j]*.0009).tolist());R=(D[:,:1]*u[j]+D[:,1:2]*v[j]+D[:,2:]*N[j]).tolist();s=0.
        for d in R:
            h=wirf(q,Vector(d),weit)[3];s+=1. if h is None else (h/weit)**.7*.8
        o[j]=s/n
    A,_=nachbar(T,len(P));return .5*o+.5*(A@o)
def falten(P,T):
    """Tal < 0, Grat > 0, in etwa -1..1"""
    A,_=nachbar(T,len(P));N=normalen(P,T);Q=P;o=0
    for k in range(1,41):
        Q=A@Q
        if k in(10,22,40):o=o+((P-Q)*N).sum(1)/(.0013*np.sqrt(k/8))/3
    for _ in range(5):o=A@o
    return np.clip(o,-1,1)
class Kleid:
    def __init__(s,L,name):s.L=L;s.name=name;s.n=0;s.d=[];s.liegt=np.zeros(len(L.Pw),bool);s.kanten={}
    def dazu(s,P,T,W,Bd,slot,naht=None):
        s.d.append((np.asarray(P),np.asarray(T)+s.n,W,csr_matrix(Bd),np.full(len(P),slot) if np.isscalar(slot) else slot,np.full(len(P),.06) if naht is None else naht));s.n+=len(P)
    def lage(s,K,slot=HAUPT,saum=.0022,decken=True,unter=None):
        """Stofflage samt umgeschlagener Saumkante"""
        if unter is not None:zu=darunter(K,unter);zu=zu>.015;T0=K.T[~zu[K.T].all(1)]
        P,T=K.P,K.T;N=normalen(P,T);s.dazu(P,T if unter is None else T0,K.W,K.Bd,slot,K.phi)
        if saum:
            for r in ringe(T):
                a=P[r];n=ein(N[r]);t=ein(np.roll(a,-1,0)-np.roll(a,1,0));hin=np.cross(n,t);lo=[(0,0),(-.0012,-saum*.35),(-.0004,-saum*.9),(.004,-saum),(.012,-saum*1.05)];m=len(r);Q=np.concatenate([a+hin*x+n*y for x,y in lo]);F=rundgitter(len(lo),m);NN=normalen(Q,F)
                if (NN[m:2*m]*-hin).sum(1).mean()<0:F=F[:,::-1]
                s.dazu(Q,F,np.tile(K.W[r],(len(lo),1)),vstack([K.Bd[r]]*len(lo)),slot,np.zeros(len(Q)))
        if decken:
            d,i=cKDTree(K.P0).query(s.L.Pw);s.liegt|=d<.013
            for r in ringe(K.T):s.kanten[(id(K),int(min(r)))]=K.P0[r]
    def deckung(s):
        d,_=cKDTree(np.concatenate(list(s.kanten.values()))).query(s.L.Pw);return np.where(s.liegt,d,0)
    def teil(s,K,P,T,slot,dicke=0,naht=None):
        P=np.asarray(P,float);T=np.asarray(T)
        if dicke:P,T,naht=verdicke(P,T,dicke,naht)
        W,B=ref(K.P,K.W,K.Bd,P);s.dazu(P,T,W,B,slot,naht)
    def fleck(s,K,f,slot,off=.0028,dicke=.0016,vorn=1,glatt_=2):
        """aufgesetztes Stueck: Bereich f(x,y,z)>0 der Stoffflaeche"""
        N=K.N;phi=f(K.P[:,0],K.P[:,1],K.P[:,2]);phi=np.where(N[:,2]*vorn>.05,phi,-1.);M,T=schneide(K.T,phi)
        if len(T)<3:print('   leerer Fleck',s.name);return
        P=M@K.P+ein(M@N)*off;L_,_=nachbar(T,len(P))
        for _ in range(glatt_):P=P+.5*(L_@P-P)
        ph=np.maximum(0,M@phi);A,F,na=verdicke(P,T,dicke,ph);s.dazu(A,F,np.concatenate([M@K.W]*2),vstack([M@K.Bd]*2),slot,na)
    def knopf(s,K,x,y,r=.0052,slot=KNOPF,vorn=1,off=.0022):
        q=np.where(K.N[:,2]*vorn>.1)[0];i=q[np.argsort(np.hypot(K.P[q,0]-x,K.P[q,1]-y))[:6]];c=K.P[i].mean(0);c[0],c[1]=x,y;n=ein(K.N[i].mean(0));u=ein(np.cross([0,1,0],n));v=np.cross(n,u);m=20;a=np.linspace(0,2*np.pi,m,endpoint=False);ri=[(1.,0),(1.02,.0009),(.86,.0017),(.74,.0011),(.01,.0010)];P=np.concatenate([c+n*(off+h)+(u*np.cos(a)[:,None]+v*np.sin(a)[:,None])*q_*r for q_,h in ri]);F=rundgitter(5,m)
        if (normalen(P,F)[3*m:4*m]@n).mean()<0:F=F[:,::-1]
        s.teil(K,P,F,slot)
    def schreibe(s):
        P=np.concatenate([d[0] for d in s.d]);T=np.concatenate([d[1] for d in s.d]);W=np.concatenate([d[2] for d in s.d]);B=vstack([d[3] for d in s.d]).tocsr();sl=np.concatenate([d[4] for d in s.d]);na=np.concatenate([d[5] for d in s.d]);n=len(P)
        B=(.5*B+.5*(B@s.L.Gl)).tocsr();ix=np.zeros((n,6),int);wt=np.zeros((n,6))
        for i in range(n):
            a,b=B.indptr[i],B.indptr[i+1];d=B.data[a:b];o=np.argsort(-d)[:6];ix[i,:len(o)]=B.indices[a:b][o];wt[i,:len(o)]=d[o]
        wt/=wt.sum(1,keepdims=True);q=np.floor(wt*255+.5).astype(int);q[:,0]+=255-q.sum(1);assert np.isfinite(P).all(),s.name
        k=Pack();k.pos('P',P);k.skin('',W);k.add('B',s.L.rep[ix].astype(np.uint16).ravel());k.add('G',q.astype(np.uint8).ravel());k.add('S',sl.astype(np.uint8));k.add('N',np.clip(na*4000,0,255).astype(np.uint8));k.add('I',T.astype(np.uint32 if n>65535 else np.uint16).ravel());A_=s.L.hin(P,W);A0=schatten(A_,T,s.L);k.add('A',np.zeros(len(P),np.uint8));A_o=len(k.b)-len(P);br_=np.abs(P[:,0])<S_.br*1.05;ruhe=(1-st(S_.oben-.33,S_.oben-.16,P[:,1])*(P[:,2]>-.01)*br_*(sl==0))*(1-st(S_.taille-.03,S_.taille-.10,P[:,1])*st(S_.cr-.10,S_.cr-.05,P[:,1])*br_*np.where(P[:,2]<0,1,st(.075,.045,np.abs(P[:,0]))));k.add('F',np.clip(128+falten(A_,T)*ruhe*127,0,255).astype(np.uint8));k.b[A_o:A_o+len(P)]=np.clip((A0+(1-A0)*(1-ruhe)*np.where(sl==0,.85,0))*255,0,255).astype(np.uint8).tobytes();k.add('D',np.clip(s.deckung()*4000,0,255).astype(np.uint8)[s.L.id])
        nm=f'{s.L.wer}2_k_{s.name}';json.dump({'d':base64.b64encode(bytes(k.b)).decode()},open(ZIEL+nm+'.json','w'));json.dump(dict(v=n,t=len(T),buf=k.h),open(O+nm+'.man.json','w'));np.savez(O+nm+'.npz',P=P,T=T,W=W,S=sl);print(f'{s.L.wer} {s.name}: {n} Punkte, {len(T)} Dreiecke, {len(k.b)//1024} KB',flush=True)
# ---------------------------------------------------------------- Schnitte
class Schneider:
    def __init__(s,wer):
        s.L=L=Leib(wer);P=L.P1;s.x,s.y,s.z=np.abs(P[:,0]),P[:,1],P[:,2];s.nk=L.j('neck');s.lm=L.lm;s.sx,s.ex,s.hx=L.j('leftUpperArm')[0],L.j('leftLowerArm')[0],L.j('leftHand')[0];s.hy,s.ky,s.fy=L.j('leftUpperLeg')[1],L.j('leftLowerLeg')[1],L.j('leftFoot')[1];s.f=wer=='f';s.fern=np.where(P[:,1]>s.nk[1]+.045,-1.,1.)
        v=(s.x<.014);s.grube=P[v&(s.z>.0)&(np.abs(s.y-(s.nk[1]-.045))<.012)].mean(0);s.nacken=P[v&(s.z<-.03)&(np.abs(s.y-(s.nk[1]+.012))<.012)].mean(0);s.oben=L.lm['ni'];s.taille=L.lm['na'];s.cr=L.lm['cr'];s.br=P[(s.L.arm<.3)&(np.abs(s.y-s.oben)<.02),0].max();print('Halsgrube',s.grube.round(3),'Nacken',s.nacken.round(3),'Hals',s.nk.round(3),'Breite',s.br.round(3))
    def hals(s,rx=.062,tief=0,hinten=0,weit=0):
        """Halsausschnitt: schraege Ebene vom Nacken zur Halsgrube, seitlich begrenzt"""
        a=s.nacken+[0,-hinten-.006,0];b=s.grube+[0,-tief+.004,0];t=ein(b-a);n=np.array([0,t[2],-t[1]]);e=(s.y-a[1])*n[1]+(s.z-a[2])*n[2];zc=(a[2]+b[2])/2;rz=abs(b[2]-a[2])/2+.03+weit;zy=(np.hypot(s.x/rx,(s.z-zc)/rz)-1)*rx;h=np.maximum(.045-np.abs(-e-zy),0)/.045;return np.minimum(np.maximum(-e,zy)+h*h*.045/4,s.fern)
    def vaus(s,yv,k):w=(s.y-yv)*k;return np.where(s.z>s.nk[2]+.005,(s.x-w)/np.hypot(1,k),1.)
    def saum(s,y0,bogen=0):return np.where(s.L.arm>.4,1.,s.y-y0-bogen*(s.x/.15)**2)
    def aermel(s,t):return np.interp(t,[0,1,2],[s.sx,s.ex,s.hx])-s.x
    def armloch(s,xo,xu):
        yo,yu=s.L.j('leftUpperArm')[1]+.02,s.L.j('leftUpperArm')[1]-.055;xa=xu+(xo-xu)*st(yu,yo,s.y);return np.where(s.y<yu-.03,np.where(s.L.arm>.5,-.01,.05),np.where(s.L.arm>.85,-.02,xa-s.x))
    def bund(s,y0):return np.where(s.L.arm>.3,-1.,y0-s.y)
    def bein(s,t):return s.y-np.interp(t,[0,1,2],[s.hy,s.ky,s.fy])
    def pin(s,K,ring=.02):
        y=K.P0[:,1];x=np.abs(K.P0[:,0]);return np.where((K.phi<ring)&(x<.13)&(y>s.oben+.02),1.,0.)
def ring_an(K,test):
    R=[r for r in ringe(K.T) if len(r)>30];return min(R,key=lambda r:test(K.P[r].mean(0)))
HALS=lambda c:-c[1]+abs(c[0])*3
AERMEL=lambda sd:(lambda c:-c[0]*sd)
SAUM=lambda c:c[1]+abs(c[0])
def auflegen(K,Q,ab):
    """Punkte ueber der Stoffflaeche halten"""
    baum=cKDTree(K.P);N=K.N
    for _ in range(3):
        d,i=baum.query(Q,k=5);w=1/(d+.002);w/=w.sum(1,keepdims=True);n=ein((N[i]*w[:,:,None]).sum(1));h=(((Q[:,None]-K.P[i])*N[i]).sum(2)*w).sum(1);Q=Q+n*np.clip(ab-h,0,.03)[:,None]
    return Q
def buendchen(G,K,test,hoch,slot,dick=.0034,eng=0.,rippen=0,m=None):
    """Strickbuendchen: Wulst um eine Kante, waechst ueber sie hinaus"""
    r=ring_an(K,test);a=K.P[r];m=m or int(np.clip(len(r)*1.0,48,170));c=glattring(teile_ring(a,m),10);N=ein(glattring(teile_ring(K.N[r],m),14));t=ein(np.roll(c,-1,0)-np.roll(c,1,0));raus=np.cross(t,N)
    ach=ein(raus.mean(0));w=(c-c.mean(0));w=ein(w-(w@ach)[:,None]*ach);pr=[(-.004,-.0006),(-.003,.0010+dick*.45),(.0015,.0012+dick*.8),(hoch*.35,dick*1.15),(hoch*.7,dick*1.1),(hoch*.95,dick*.75),(hoch,dick*.2),(hoch*.9,-dick*.35),(hoch*.4,-dick*.5),(-.004,-.0012)];ri=((np.arange(m)%2)*2-1.)[:,None]*(.0005 if rippen else 0)
    tief=.0145 if test is SAUM and G.name!='sport' else .0016;Q=np.concatenate([vomleib(S_,c+raus*u-w*eng*max(0,u)+N*v,tief+max(v,-.0004)*.8)+N*(ri if v>dick*.5 else 0) for u,v in pr]);k=len(pr);F=rundgitter(k,m)
    if (normalen(Q,F)[3*m:4*m]*N).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,slot,0,np.repeat(np.array([0,.004,.008,.03,.03,.008,.004,0,0,0]),m));e=(id(K),int(min(r)))
    if e in G.kanten:G.kanten[e]=Q[6*m:7*m];d,_=cKDTree(np.concatenate([Q[2*m:7*m],Q[2*m:7*m]*.5+Q[3*m:8*m]*.5])).query(S_.L.Pw);G.liegt|=d<.017
def kragenring(K):
    """Ring am Halsausschnitt: beginnt vorn in der Mitte, laeuft ueber die linke Schulter und den Nacken herum"""
    a=glattring(teile_ring(K.P[ring_an(K,HALS)],140),12);i=np.argmax(a[:,2]-abs(a[:,0])*3);a=np.roll(a,-i,0);return a if a[10,0]>0 else np.roll(a[::-1],1,0)
def offen(a,auf,m=97):
    b=np.concatenate([a,a[:1]]);l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(b,axis=0),axis=1))];q=np.linspace(auf,l[-1]-auf,m);return np.stack([np.interp(q,l,b[:,k]) for k in range(3)],1)
def hemdkragen(G,S,K,slot,stand=.026,blatt=.036,spitze=.056,auf=.012,weit=.004,c=None,spreiz=.34,flach=.38,halsnah=.0062):
    """Kragen mit Steg und Umlegeblatt"""
    c=offen(kragenring(K),auf) if c is None else c;m=len(c);s=np.linspace(-1,1,m);vor=st(.35,1,abs(s));aus=c-np.array([0,0,S.nk[2]+.004]);aus[:,1]=0;aus=ein(aus);hoch=ein(np.array([0,1,.16]));P=[];H=stand*(1-.25*vor);ab=np.array([0,1.,0]);sei=np.sign(c[:,0])*st(0,.01,abs(c[:,0]))
    for h,o in((-.15,.0006),(.3,.0004),(.7,.0),(1.0,.0010)):P.append(anhals(S,c+hoch*(H*h)[:,None],halsnah+.0010*max(h,0)) if h>.2 else c+hoch*(H*h)[:,None]+aus*o)
    P=[p if j==0 else glattring(p,6,False) for j,p in enumerate(P)];P[2]=.5*P[2]+.25*(P[1]+P[3]);top=P[-1];B=blatt+(spitze-blatt)*st(.55,1,abs(s))**1.5;fw=np.stack([sei*spreiz*st(.72,1,abs(s)),0*s,.10*st(.5,1,abs(s))],1)
    for t,o in((.0,.0034),(.08,.0058),(.3,.0078),(.6,.0100),(.85,.0112),(1.,.0116)):P.append(top-ab*(B*t*.95)[:,None]+aus*((o+weit*t+flach*B*t*(1-.35*vor))[:,None])+fw*(B*t)[:,None])
    k=len(P);P=np.array([auflegen(K,p,.0042) if j>=5 else p for j,p in enumerate(P)])
    for _ in range(3):P[5:-1]=.5*P[5:-1]+.25*(P[4:-2]+P[6:])
    F=gitter(k,m);Q=P.reshape(-1,3)
    if (normalen(Q,F).reshape(k,m,3)[-2]*aus).sum(1).mean()<0:F=F[:,::-1]
    na=np.minimum(np.minimum(np.arange(m),np.arange(m)[::-1])[None]*.0035,(k-1-np.arange(k))[:,None]*.008).ravel();G.teil(K,Q,F,slot,.0016,na);return P
def rollkragen(G,S,K,slot,h=.040,um=.034):
    c=kragenring(K);m=len(c);aus=c-np.array([0,0,S.nk[2]+.004]);aus[:,1]=0;aus=ein(aus);hoch=ein(np.array([0,1,.14]));ri=((np.arange(m)%2)*2-1.)[:,None]*.0005;P=[]
    for u,o in((-.004,.0004),(h*.5,-.0035),(h*.92,-.0045),(h,-.0025),(h*1.03,.0008),(h*.98,.0040),(h*.7,.0058),(h-um,.0070),(h-um-.003,.0052),(h-um+.001,.0030)):P.append((anhals(S,c+hoch*u,.0052 if o<0 else .0072 if o<.002 else .0110+o*.3) if u>.012 else c+hoch*u+aus*o))
    P=np.array([glattring(p,8) if j else p for j,p in enumerate(P)]);P[1:-1]=.5*P[1:-1]+.25*(P[:-2]+P[2:]);P=[p+(aus*ri if 4<=j<8 else 0) for j,p in enumerate(P)]
    F=rundgitter(len(P),m);Q=np.concatenate(P)
    if (normalen(Q,F).reshape(len(P),m,3)[6]*aus).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,slot,0,np.full(len(Q),.03))
def leiste(G,K,yo,yu,slot=HAUPT,b=.013,x0=.004,knoepfe=6,r=.0050,off=.0026,rand=.045):
    G.fleck(K,lambda x,y,z:np.minimum(np.minimum(b-np.abs(x-x0),yo-y),y-yu),slot,off,.0014)
    for y in np.linspace(yo-.012,yu+rand,knoepfe):G.knopf(K,x0,y,r,KNOPF,off=off+.0004)
def kasten(x0,x1,y0,y1,r=.006,schraeg=0):
    cx,cy,hx,hy=(x0+x1)/2,(y0+y1)/2,(x1-x0)/2-r,(y1-y0)/2-r
    def f(x,y,z):q=np.abs(x-cx)-hx;p=np.abs(y-cy-schraeg*(x-cx))-hy;return r-np.hypot(np.maximum(q,0),np.maximum(p,0))-np.minimum(np.maximum(q,p),0)
    return f
def vorn_z(K,x,y,n=6):
    A=K.P[K.N[:,2]>.1];return np.array([A[np.argsort(np.hypot(A[:,0]-a,A[:,1]-b))[:n],2].max() for a,b in zip(np.broadcast_to(x,np.shape(y)),y)])
def krawatte(G,S,K,yk,yu,b=.034,slot=TIE,off=.0065):
    m=40;y=np.linspace(yk,yu,m);t=np.linspace(0,1,m);z=vorn_z(K,0,y);z=glattring(np.stack([y,z],1),8,False)[:,1]+off;br=np.interp(t,[0,.06,.12,.75,.90,1],[.011,.0095,.012,b/2,b/2*.98,.0004]);u=np.linspace(-1,1,9);Q=np.array([[[br[i]*v,y[i],z[i]+.0022*(1-v*v)] for v in u] for i in range(m)]).reshape(-1,3);F=gitter(m,9)
    if normalen(Q,F)[:,2].mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,slot,.0016);a=np.linspace(0,2*np.pi,20,endpoint=False);R=np.array([np.stack([w*np.cos(a),np.full(20,yk+.004+h),z[0]-.002+np.sin(a)*w*.55+.002],1) for w,h in((.0125,.004),(.0165,.0),(.0150,-.010),(.0105,-.022),(.0085,-.026))]).reshape(-1,3);F=rundgitter(5,20)
    if (normalen(R,F)*(R-R.mean(0))).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,R,F,slot)
def schnur(G,K,P,r,slot,m=8):
    """Kordel entlang eines Wegs"""
    P=np.asarray(P,float);n=len(P);t=ein(np.gradient(P,axis=0));u=ein(np.cross(t,[.2,.1,1]));v=np.cross(t,u);a=np.linspace(0,2*np.pi,m,endpoint=False);rr=np.full(n,r);rr[-1]*=.6;Q=(P[:,None]+(u[:,None]*np.cos(a)[None,:,None]+v[:,None]*np.sin(a)[None,:,None])*rr[:,None,None]).reshape(-1,3);F=rundgitter(n,m)
    if (normalen(Q,F)*(Q-np.repeat(P,m,0))).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,slot)
KOL={}
S_=None
def stueck(f):KOL[f.__name__]=f;return f
def raffe(S,off,aermel=None,saum=None,eng=.0050,lang_=.050,seng=.0135):
    """Stoff laeuft zum Buendchen hin eng zusammen"""
    off=off+0*S.y
    if aermel is not None:off=np.where(S.L.arm>.5,eng+(off-eng)*st(-.004,lang_,S.aermel(aermel)),off)
    if saum is not None:off=np.where(S.L.arm<.4,seng+(off-seng)*st(-.004,lang_,S.y-saum),off)
    return off
_HALSB={}
def anhals(S,Q,ab):
    """Punkte im gewuenschten Abstand um den Hals legen"""
    if id(S) not in _HALSB:
        P,T=S.L.P1,S.L.T1;N=normalen(P,T);ok=(np.abs(P[:,0])<.10)&(P[:,1]>S.grube[1]-.03)&(P[:,1]<S.nk[1]+.075);_HALSB[id(S)]=(cKDTree(P[ok]),P[ok],N[ok])
    b,P,N=_HALSB[id(S)]
    for _ in range(4):
        d,i=b.query(Q,k=6);w=1/(d+.003);w/=w.sum(1,keepdims=True);n=(N[i]*w[:,:,None]).sum(1);n[:,1]*=.25;n=ein(n);h=(((Q[:,None]-P[i])*N[i]).sum(2)*w).sum(1);Q=Q+n*np.clip(ab-h,-.02,.02)[:,None]*.8
    return Q
_LEIB={}
def vomleib(S,Q,ab):
    """Teile nicht in den Koerper laufen lassen"""
    if id(S) not in _LEIB:P,T=S.L.P1,S.L.T1;_LEIB[id(S)]=(cKDTree(P),P,normalen(P,T))
    b,P,N=_LEIB[id(S)]
    for _ in range(4):
        d,i=b.query(Q,k=6);w=1/(d+.003);w/=w.sum(1,keepdims=True);n=ein((N[i]*w[:,:,None]).sum(1));h=(((Q[:,None]-P[i])*N[i]).sum(2)*w).sum(1);Q=Q+n*np.clip(ab-h,0,.02)[:,None]
    return Q
def darunter(A,K,ab=.0030):
    """innere Lage unter die aeussere druecken"""
    b=cKDTree(K.P);NK=normalen(K.P,K.T);d,i=b.query(A.P,k=5);w=1/(d+.002);w/=w.sum(1,keepdims=True);n=ein((NK[i]*w[:,:,None]).sum(1));h=(((K.P[i]-A.P[:,None])*NK[i]).sum(2)*w).sum(1);nah=(d[:,0]<.02)&(K.phi[i[:,0]]>.001);A.P=A.P-n*np.where(nah,np.clip(ab-h,0,.02),0)[:,None];return np.where(nah,K.phi[i[:,0]],0)
def oberteil(S,name,phi,off,weit=.055,biege=.35,ruhe=30,fall=True,nach=3,halt=.0,saumhalt=.0,mind=.0035,huefte=.0115,**k):
    G=Kleid(S.L,name);K=Stueck(S.L,phi,off,ruhe)
    if fall:
        x,y=np.abs(K.P0[:,0]),K.P0[:,1];h=np.zeros(len(x))
        if halt:h=np.maximum(h,st(halt+.03,halt*.3,x.max()-x))
        if saumhalt:b=x<S.br*1.12;h=np.maximum(h,np.where(b,st(saumhalt+.03,saumhalt*.3,y-y.min()),0))
        K.falle(S.pin(K),weit=weit,biege=biege,nach=nach,halt=h,ab=mind+(huefte-mind if huefte>mind else 0)*st(S.taille+.02,S.taille-.045,y)*(x<S.br*1.15),**k)
    K.feiner();return G,K
def locker(S,grund=.0055,bauch=.013,a=.007,b=.022):
    """Abstand: am Bauch und zum Aermelende hin lockerer"""
    arm=S.L.arm;return grund+(1-arm)*bauch*st(S.oben+.03,S.taille,S.y)+arm*(st(S.sx,S.sx+.06,S.x)*a+st(S.sx+.04,S.hx,S.x)*(b-a))
def min_(*a):
    o=a[0]
    for b in a[1:]:o=np.minimum(o,b)
    return o
@stueck
def shirt(S):
    G,K=oberteil(S,'shirt',min_(S.hals(.070,.012),S.saum(S.cr+.048),S.aermel(.62 if S.f else .72)),locker(S));G.lage(K);buendchen(G,K,HALS,.013,ZWEIT,.0022,eng=.3,rippen=1);return G
@stueck
def lang(S):
    G,K=oberteil(S,'lang',min_(S.hals(.068,.010),S.saum(S.cr+.055),S.aermel(1.80)),locker(S,.0050,.008,.004,.007),weit=.05,halt=.03);G.lage(K);buendchen(G,K,HALS,.013,ZWEIT,.0022,eng=.3,rippen=1)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.030,ZWEIT,.0024,eng=.12,rippen=1)
    return G
@stueck
def bluse(S):
    yo=S.grube[1]+.002;G,K=oberteil(S,'bluse',min_(S.hals(.060,.004),S.saum(S.cr+.034,.012),S.aermel(1.74)),raffe(S,locker(S,.0060,.012,.007,.013),1.74),weit=.06,biege=.6,halt=.03);G.lage(K);hemdkragen(G,S,K,HAUPT,auf=.004);leiste(G,K,yo-.004,S.cr+.040,HAUPT)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.050,HAUPT,.0030,eng=.10)
    if not S.f:G.fleck(K,kasten(.045,.120,S.oben-.075,S.oben+.010,.010),HAUPT,.0020,.0012)
    return G
@stueck
def rolli(S):
    G,K=oberteil(S,'rolli',min_(S.hals(.058,-.004),S.saum(S.cr+.080),S.aermel(1.78)),raffe(S,locker(S,.0052,.009,.004,.007),1.78,S.cr+.080),weit=.045,biege=.8,halt=.03,saumhalt=.03);G.lage(K);rollkragen(G,S,K,HAUPT)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.040,HAUPT,.0030,eng=.10,rippen=1)
    buendchen(G,K,SAUM,.035,HAUPT,.0030,eng=.0,rippen=1);return G
@stueck
def strick(S):
    G,K=oberteil(S,'strick',min_(S.hals(.074,.014),S.saum(S.cr+.092),S.aermel(1.82)),raffe(S,locker(S,.010,.024,.012,.024),1.82,S.cr+.092),weit=.10,biege=2.5,masse=.45,halt=.02,saumhalt=.045);G.lage(K);buendchen(G,K,HALS,.022,HAUPT,.0052,eng=.35,rippen=1)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.055,HAUPT,.0046,eng=.30,rippen=1)
    buendchen(G,K,SAUM,.050,HAUPT,.0046,eng=.0,rippen=1);return G
@stueck
def hoodie(S):
    G,K=oberteil(S,'hoodie',min_(S.hals(.070,.012),S.saum(S.cr+.090),S.aermel(1.80)),raffe(S,locker(S,.010,.022,.013,.024),1.80,S.cr+.090),weit=.09,biege=2.,masse=.45,halt=.02,saumhalt=.045);G.lage(K)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.050,HAUPT,.0044,eng=.28,rippen=1)
    buendchen(G,K,SAUM,.050,HAUPT,.0044,eng=.0,rippen=1);y0=S.cr+.100
    G.fleck(K,lambda x,y,z:min_(.112-np.abs(x)-np.clip(y-(y0+.055),0,1)*.75,y-y0,y0+.140-y),HAUPT,.0035,.0026)
    # Kapuze: liegt zusammengefallen im Nacken
    c=offen(kragenring(K),.010,97);s=np.linspace(-1,1,97);h=1-st(.45,.95,abs(s));aus=c-np.array([0,0,S.nk[2]+.004]);aus[:,1]=0;aus=ein(aus);P=[]
    for u,o in((-.004,.002),(.018,.006),(.036,.014),(.047,.026),(.044,.040),(.026,.052),(-.004,.060),(-.040,.062),(-.075,.050),(-.092,.030),(-.080,.016)):P.append(c+np.array([0,1.,.10])*(u*(.62+.38*h) if u>0 else u*h)[:,None]+aus*(o*(.42+.58*h))[:,None])
    P=np.array([auflegen(K,p,.006) if j>3 else p for j,p in enumerate(P)])
    for _ in range(3):P[2:-1]=.5*P[2:-1]+.25*(P[1:-2]+P[3:])
    F=gitter(len(P),97);Q=P.reshape(-1,3)
    if (normalen(Q,F).reshape(len(P),97,3)[4]*aus).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,HAUPT,.0026)
    for sd in(1,-1):y=np.linspace(S.grube[1]-.012,S.grube[1]-.130,22);x=sd*(.026+.006*np.sin(np.linspace(0,3,22)));z=glattring(np.stack([y,vorn_z(K,x,y)],1),6,False)[:,1]+.0060;schnur(G,K,np.stack([x,y,z],1),.0026,ZWEIT)
    return G
@stueck
def tank(S):
    G,K=oberteil(S,'tank',min_(S.hals(.068,.045,.012,.01),S.saum(S.cr+.050),S.armloch(.104 if S.f else .134,S.sx+.012)),locker(S,.0050,.010),weit=.045);G.lage(K);buendchen(G,K,HALS,.0075,ZWEIT,.0018,eng=.2)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.0065,ZWEIT,.0018)
    return G
@stueck
def sport(S):
    y0=np.interp(1.62,[1,2],[S.taille,S.oben]);G,K=oberteil(S,'sport',min_(S.hals(.066,.034,.020,.01),S.saum(y0),S.armloch(.102 if S.f else .130,S.sx+.008)),.0058,fall=False,ruhe=160);G.lage(K);buendchen(G,K,HALS,.0075,ZWEIT,.0018,eng=.2);buendchen(G,K,SAUM,.024,ZWEIT,.0026,rippen=1)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.0065,ZWEIT,.0018)
    return G
def hemdbrust(G,S,aussen,yu,knoepfe=4,tie=True,weit=.075,V=None):
    """Hemd unter Weste oder Jacke: Brust, Kragen, Krawatte"""
    phi=min_(S.hals(.058,.002),S.saum(yu),np.where(S.L.arm>.5,-.01,S.sx-.012-S.x));K=Stueck(S.L,phi,.0045,40);K.feiner();G.lage(K,HEMD,decken=False,unter=aussen);hemdkragen(G,S,K,HEMD,auf=.004,stand=.027,blatt=.027,spitze=.050,flach=.16,weit=.001)
    if tie:krawatte(G,S,K,S.grube[1]+.022,yu+.040)
    return K
@stueck
def weste(S):
    yv=S.oben-.052;G,K=oberteil(S,'weste',min_(S.hals(.064,.0,.002),S.vaus(yv,.50),S.saum(S.cr+.070,-.012),S.armloch(.100 if S.f else .128,S.sx+.004)),locker(S,.0098,.006),weit=.02,biege=3.,mind=.0105);G.lage(K)
    x=S.L.P1[:,0];phi=min_(S.aermel(1.76),S.x-.075,np.where(S.L.arm+st(S.oben-.06,S.oben-.02,S.y)>.5,1.,-1.));A=Stueck(S.L,min_(S.hals(.058,.002),S.saum(S.oben-.055),S.aermel(1.76)),raffe(S,locker(S,.0045,.0,.008,.015),1.76),30);A.falle(S.pin(A),weit=.06,biege=.6);A.feiner();G.lage(A,HEMD,unter=K);hemdkragen(G,S,A,HEMD,auf=.004,stand=.026);krawatte(G,S,A,S.grube[1]+.022,yv-.02)
    for sd in(1,-1):buendchen(G,A,AERMEL(sd),.050,HEMD,.0030,eng=.10)
    for y in np.linspace(yv-.012,S.cr+.085,5):G.knopf(K,.0,y,.0056,KNOPF)
    for sd in(1,-1):G.fleck(K,kasten(*sorted((sd*.055,sd*.115)),S.taille-.008,S.taille+.008,.002,-.15*sd),HAUPT,.0020,.0014)
    return G
def jackett(S,name,yv,tie=True,zwei=2):
    k=.50;ruck=locker(S,.0125,.004,.009,.013);G,K=oberteil(S,name,min_(S.hals(.063,.0,.0),S.vaus(yv,k),np.where((S.z>0)&(S.L.arm<.3),(S.x-(S.cr+.085-S.y)*.40)*.93,1.),S.saum(S.cr+.030),S.aermel(1.86)),raffe(S,ruck,1.86,eng=.0095,lang_=.03),weit=.02,biege=6.,masse=.5,nach=5,halt=.035,mind=.0095,huefte=.0130);G.lage(K)
    hemdbrust(G,S,K,yv-.045,tie=tie);yn=S.grube[1]-.030 # Hoehe der Kragenkerbe
    kante=lambda y:np.maximum(0,(y-yv)*k)
    for sd in(1,-1):
        def f(x,y,z,sd=sd):x=x*sd;d=x-kante(y);w=np.interp(y,[yv-.004,yv+.02,yn-.030,yn-.004,yn],[.002,.022,.066,.074,.060]);return min_(d+.0025,(w-d)*.8,yn-y+(x-kante(yn))*.45,y-yv+.004)
        G.fleck(K,f,ZWEIT if name=='smoking' else HAUPT,.0042,.0024,glatt_=3)
        G.fleck(K,kasten(*sorted((sd*.050,sd*.122)),S.cr+.076,S.cr+.098,.004,-.10*sd),HAUPT,.0034,.0020)
    G.fleck(K,kasten(.062,.108,S.oben-.030,S.oben-.018,.002,.18),HAUPT,.0026,.0018)
    for y in np.linspace(yv-.010,yv-.010-.085*(zwei-1),zwei):G.knopf(K,.0,y,.0080,KNOPF)
    for sd in(1,-1):
        for i in range(3):
            xe=S.hx-.030-i*.014;q=np.where((K.P[:,0]*sd>xe-.02)&(K.N[:,2]<-.2))[0];p=q[np.argsort(np.abs(K.P[q,0]*sd-xe)+np.abs(K.P[q,1]-S.L.j('leftHand')[1])*.7)[0]];G.knopf(K,K.P[p,0],K.P[p,1],.0050,KNOPF,vorn=-1)
    # Kragen: um den Nacken bis zur Kerbe
    r=kragenring(K);c=offen(r,.0,161);l=np.abs(c[:,0]);ok=(c[:,1]>yn-.004);i=np.where(ok)[0];c=teile_ring(c[i[0]:i[-1]+1],97,False);hemdkragen(G,S,K,ZWEIT if name=='smoking' else HAUPT,stand=.019,blatt=.036,spitze=.034,c=c+ein(np.stack([c[:,0],0*c[:,0],c[:,2]-S.nk[2]],1))*.006,weit=.008,spreiz=.5,halsnah=.0165);return G
@stueck
def blazer(S):return jackett(S,'blazer',S.oben-.085)
@stueck
def jacke(S):
    """offene Blousonjacke ueber einem Shirt"""
    A=Stueck(S.L,min_(S.hals(.064,.012),S.saum(S.cr+.098),np.where(S.L.arm>.5,-.01,S.sx-.012-S.x)),locker(S,.0050,.006),40);A.feiner();G=Kleid(S.L,'jacke');K=Stueck(S.L,min_(S.hals(.068,.002),np.where((S.z>0)&(S.L.arm<.3),S.x-.036-.022*st(S.oben+.02,S.grube[1],S.y),1.),S.saum(S.cr+.090),S.aermel(1.80)),raffe(S,locker(S,.0135,.018,.013,.024),1.80,S.cr+.090,.0070,seng=.0165),30);K.falle(np.maximum(S.pin(K),np.where((K.phi<.012)&(K.P0[:,2]>0)&(np.abs(K.P0[:,0])<.09),.7,0)),weit=.07,biege=3.,masse=.5,ab=.0095+.004*st(S.taille,S.taille-.05,K.P0[:,1]),halt=np.where(np.abs(K.P0[:,0])<S.br*1.12,st(.05,.012,K.P0[:,1]-S.cr-.090),0));K.feiner();G.lage(K);G.lage(A,HEMD,unter=K);buendchen(G,A,HALS,.012,HEMD,.0020,eng=.3,rippen=1)
    for sd in(1,-1):buendchen(G,K,AERMEL(sd),.045,ZWEIT,.0046,eng=.25,rippen=1)
    r=max(ringe(K.T),key=len);a=K.P[r];kr=K.N[r]
    # Kante rundum: Saum- und Kragenbund, Reissverschluss
    m=420;c=glattring(teile_ring(a,m),3);N=ein(glattring(teile_ring(kr,m),6));t=ein(np.roll(c,-1,0)-np.roll(c,1,0));raus=np.cross(t,N)
    un=st(S.cr+.150,S.cr+.125,c[:,1])*np.where(c[:,2]>0,st(.030,.050,np.abs(c[:,0])),1);ob=st(S.grube[1]-.020,S.grube[1]+.002,c[:,1]);h=.007+.038*un+.026*ob;h=glattring(np.stack([h]*2,1),10)[:,0];d=.0024+.0022*np.maximum(un,ob);R=((np.arange(m)%2)*2-1.)*.0004*un;sl=np.where(np.maximum(un,ob)>.5,ZWEIT,KNOPF);Q=np.concatenate([c+raus*(h*u)[:,None]+N*(d*v+(R if v>.5 else 0))[:,None]+np.array([0,1.,0])*(ob*.016*max(u,0))[:,None]-ein(c-[0,0,S.nk[2]])*[1,0,1]*(ob*.010*max(u,0))[:,None] for u,v in((-.12,-.3),(-.1,.6),(.05,1.),(.5,1.15),(.9,.8),(1,.2),(.9,-.4),(.4,-.5),(-.12,-.4))]);Q=vomleib(S,Q,np.tile(np.where(un>.3,.0150,.0040),9)+np.repeat([0,.002,.003,.0035,.003,.0015,0,0,0],m));F=rundgitter(9,m)
    if (normalen(Q,F).reshape(9,m,3)[3]*N).sum(1).mean()<0:F=F[:,::-1]
    G.teil(K,Q,F,np.tile(sl,9),0,np.full(len(Q),.03))
    for sd in(1,-1):G.fleck(K,kasten(*sorted((sd*.0955,sd*.1010)),S.taille-.046,S.taille+.026,.0012,0),ZWEIT,.0024,.0012)
    return G
# ---------------------------------------------------------------- Hosen
def hose_(S,name,top,ende,off,weit=.04,biege=.8,fall=True,nach=3,masse=.35):
    if name=='jogger':off=.0060+(off-.0060)*st(-.004,.055,S.bein(ende))
    G=Kleid(S.L,name);K=Stueck(S.L,min_(S.bund(top),S.bein(ende)),off,34);tb=np.interp(K.P0[:,1],[S.fy,S.ky,S.hy],[2.,1.,0.])
    if fall:K.falle(np.where(K.P0[:,1]>top-.035,1.,0.),ab=.0035+dict(weit=.0165,hose=.0105).get(name,0)*st(1.55,1.88,tb),halt=st(.05,.012,K.P0[:,1]-K.P0[:,1].min()) if name in('jogger',) else None,weit=weit,biege=biege,nach=nach,masse=masse,frames=50)
    K.feiner();G.lage(K);return G,K
OBEN=lambda c:-c[1]
FUSS=lambda sd:(lambda c:c[1]-c[0]*sd*3)
def hinunter(S,a,b,ab=0.,bis=2.):t=np.interp(S.y,[S.fy,S.ky,S.hy],[2.,1.,0.]);return a+(b-a)*st(ab,bis,t)
def bundteile(G,S,K,top,hoch=.034,slot=HAUPT,schlaufen=True,knopf=True):
    buendchen(G,K,OBEN,hoch,slot,.0034,eng=.10,m=150)
    if knopf:G.fleck(K,lambda x,y,z:min_(.0026-np.abs(x-.014),y-(top-.080),top-y),slot,.0012,.0012);G.knopf(K,.0,top+hoch*.5,.0070,KNOPF,off=.0062)
def taschen(G,S,K,top,slot=HAUPT):
    for sd in(1,-1):G.fleck(K,lambda x,y,z,sd=sd:min_(.0022-np.abs((x*sd-.092)-(top-.03-y)*.42)*.92,y-(top-.115),top-.004-y),slot,.0016,.0014)
@stueck
def hose(S):
    top=S.taille-.010;G,K=hose_(S,'hose',top,1.93,.0045+hinunter(S,.000,.016),weit=.035,biege=2.);bundteile(G,S,K,top);taschen(G,S,K,top)
    for sd in(1,-1):G.fleck(K,kasten(*sorted((sd*.035,sd*.100)),S.hy+.012,S.hy+.018,.002),HAUPT,.0018,.0014,vorn=-1)
    return G
@stueck
def jeans(S):
    top=S.taille-.022;G,K=hose_(S,'jeans',top,1.90,.0045+hinunter(S,.0,.0065),weit=.05,biege=1.6);bundteile(G,S,K,top,.034);taschen(G,S,K,top,ZWEIT)
    for sd in(1,-1):
        cx=.066;y1=S.hy+.022;G.fleck(K,lambda x,y,z,sd=sd:min_(.034-np.abs(x*sd-cx),y1-y,(y-(y1-.075))-np.abs(x*sd-cx)*-.0+np.minimum(0,(.034-np.abs(x*sd-cx))*.0),y-(y1-.075)+ (.034-np.abs(x*sd-cx))*.45-.012),HAUPT,.0022,.0014,vorn=-1);buendchen(G,K,FUSS(sd),.022,ZWEIT,.0024)
    return G
@stueck
def weit(S):
    """weite Marlenehose"""
    top=S.taille+.012;G,K=hose_(S,'weit',top,1.97,.0045+hinunter(S,.000,.042,-.05,1.9),weit=.05,biege=1.4,masse=.4);bundteile(G,S,K,top,.040);taschen(G,S,K,top);return G
@stueck
def jogger(S):
    top=S.taille-.018;G,K=hose_(S,'jogger',top,1.76,.0050+hinunter(S,.000,.024,-.05,1.),weit=.09,biege=1.6,masse=.4);bundteile(G,S,K,top,.036,ZWEIT,knopf=False)
    for sd in(1,-1):
        buendchen(G,K,FUSS(sd),.050,ZWEIT,.0040,eng=.22,rippen=1);y=np.linspace(top+.012,top-.085,18);x=sd*(.010+.012*np.linspace(0,1,18));z=glattring(np.stack([y,vorn_z(K,x,y)],1),5,False)[:,1]+.006;schnur(G,K,np.stack([x,y,z],1),.0024,HEMD)
    taschen(G,S,K,top,ZWEIT);return G
@stueck
def shorts(S):
    top=S.taille-.014;G,K=hose_(S,'shorts',top,.50,.0050+hinunter(S,.000,.026,-.05,.5),weit=.05,biege=1.4);bundteile(G,S,K,top);taschen(G,S,K,top)
    return G
@stueck
def leggings(S):
    top=S.taille+.004;G,K=hose_(S,'leggings',top,1.90,.0034,fall=False);buendchen(G,K,OBEN,.040,ZWEIT,.0020,m=150);return G
@stueck
def radler(S):
    top=S.taille-.004;G,K=hose_(S,'radler',top,.72,.0034,fall=False);buendchen(G,K,OBEN,.036,ZWEIT,.0020,m=150)
    for sd in(1,-1):buendchen(G,K,FUSS(sd),.018,ZWEIT,.0018)
    return G
if __name__=='__main__':
    S=S_=Schneider(sys.argv[1])
    for n in(sys.argv[2:] or KOL):
        try:KOL[n](S).schreibe()
        except Exception as e:
            import traceback;traceback.print_exc();print('FEHLER',sys.argv[1],n,e,flush=True)
