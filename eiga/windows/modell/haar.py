"""Frisuren-Generator: Straehnen mit Volumen, aus einem Kammfeld ueber der Kopfhaut. python3 -I haar.py [name ...]"""
import sys,json,base64;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from daten import Pack,ZIEL,O,S0
from koerper import BI
from kopf import neu,quant
R_=np.random.default_rng
g_=lambda x,s:np.exp(-(x/s)**2)
def st(a,b,x):t=np.clip((np.asarray(x,float)-a)/(b-a),0,1);return t*t*(3-2*t)
def ein(v,ax=-1):return v/np.maximum(np.linalg.norm(v,axis=ax,keepdims=True),1e-9)
C=np.array([0,.105,-.004])
class Kopf:
    """Hindernis: Kopfhaut, Hals, Schultern (Kopfgelenk = Ursprung)"""
    def __init__(s,wer='f'):
        D=np.load(O+wer+'2_fein.npz');J=np.load(O+wer+'2_roh.npz')['T'][BI['head']];P=D['P']-J;N=D['N'];k=np.unique(D['T']);k=k[(P[k][:,1]>-.10)&(abs(P[k][:,0])<.16)];P1,N1=P[k],N[k]
        H=neu(wer);X=H['P'];I=H['I'][:H['man']['groups'][0][1]//3];n=np.zeros_like(X);c=np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]])
        for j in range(3):np.add.at(n,I[:,j],c)
        q=np.unique(I);bar=[(X[I]*b[None,:,None]).sum(1) for b in np.array([[1,1,1],[2,1,0],[1,0,2]])/3];cn=ein(c);P2=np.concatenate([X[q],*bar]);N2=np.concatenate([ein(n)[q],cn,cn,cn])
        F=np.load(O+wer+'2.npz');A=F['A']-F['T'][BI['head']];f=F['F'];n=np.zeros_like(A);c=np.cross(A[f[:,2]]-A[f[:,0]],A[f[:,3]]-A[f[:,1]])
        for j in range(4):np.add.at(n,f[:,j],c)
        b=np.unique(f);b=b[A[b][:,1]<-.07];P3,N3=A[b],ein(n)[b];s.P=np.concatenate([P1,P2,P3]);s.N=ein(np.concatenate([N1,N2,N3]));s.b=cKDTree(s.P)
        # Radius je Richtung um C
        k=s.P[:,1]>-.03;v=s.P[k]-C;r=np.linalg.norm(v,axis=1);s.rb=cKDTree(ein(v));s.rr=r
    def dist(s,p):
        d,i=s.b.query(p,k=6);w=1/(d+.0015);w/=w.sum(1,keepdims=True);n=ein((s.N[i]*w[:,:,None]).sum(1));return ((p[:,None]-s.P[i])*s.N[i]).sum(2).__mul__(w).sum(1),n
    def haut(s,v):
        """Kopfhautpunkt in Richtung v (von C aus)"""
        v=ein(v);d,i=s.rb.query(v,k=8);w=np.exp(-(d/.05)**2)+1e-6;return C+v*((s.rr[i]*w).sum(1)/w.sum(1))[:,None]
    def bei(s,az,y):
        """Kopfhautpunkt bei Azimut (Grad, 0 vorn) und Hoehe"""
        az=np.radians(np.broadcast_to(az,np.shape(y)).astype(float));y=np.asarray(y,float);el=np.zeros_like(y);lo=np.full(y.shape,-1.2);hi=np.full(y.shape,np.pi/2)
        for _ in range(26):
            el=(lo+hi)/2;p=s.haut(np.stack([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)],-1));u=p[:,1]<y;lo=np.where(u,el,lo);hi=np.where(u,hi,el)
        return p
HAARLINIE=dict(f=[(0,.164),(18,.163),(34,.153),(46,.136),(56,.110),(66,.084),(73,.074),(80,.076),(90,.086),(101,.082),(111,.050),(121,.018),(136,.002),(160,-.003),(180,-.004)],m=[(0,.160),(18,.163),(32,.165),(44,.148),(56,.126),(66,.098),(74,.068),(82,.060),(92,.077),(102,.072),(111,.040),(121,.010),(136,-.004),(160,-.008),(180,-.009)])
def linie(az,wer):T=HAARLINIE[wer];return np.interp(np.abs((np.asarray(az)+180)%360-180),[a for a,_ in T],[b for _,b in T])
class Frisur:
    def __init__(s,K,wer,seed=1):s.K=K;s.wer=wer;s.r=R_(seed);s.L=[];s.kap=None
    def lauf(s,p,v,feld,laenge,off,ende=None,ds=.004,traeg=.62,luft=0.):
        """Straehnen laufen lassen. p,v: Start je Straehne; feld(p,t): Kammrichtung; laenge/off/ende je Straehne -> Liste von Wegen"""
        n=len(p);p=p.copy();v=ein(v.copy());laenge=np.broadcast_to(laenge,n).astype(float);off=np.broadcast_to(off,n).astype(float);luft=np.broadcast_to(luft,n).astype(float);W=[p.copy()];an=np.ones(n,bool);stop=np.zeros(n,int);k=0
        while an.any() and k<260:
            k+=1;t=np.clip(k*ds/laenge,0,1);f=feld(p,t);v=ein(v*traeg+ein(f)*(1-traeg));q=p+v*ds;d,nn=s.K.dist(q);o=off*(.55+.45*st(0,.25,t))+luft*t**2+.016*st(-.085,-.125,q[:,1]);h=d-o;q=q-nn*np.minimum(h,0)[:,None];nah=st(.0,.10,q[:,1]-.075)*np.clip(h,0,.004);q=q-nn*nah[:,None]*.6;v=ein(q-p);p=np.where(an[:,None],q,p);stop+=an
            an&=k*ds<laenge
            if ende is not None:an&=p[:,1]>ende
            W.append(p.copy())
        W=np.array(W);return [s.ruhe(W[:max(4,c+1),i],off[i]) for i,c in enumerate(stop)]
    def ruhe(s,w,off,k=9):
        """Weg beruhigen (Ohr, Schulter) und wieder aus dem Koerper schieben"""
        w=glatt(w,k);d,n=s.K.dist(w);o=min(off,.006)*np.clip(np.arange(len(w))/6,.3,1)+.013*st(-.085,-.125,w[:,1]);return glatt(w-n*np.minimum(d-o,0)[:,None],2)
    def lege(s,wege,breite,dicke=.34,spitz=2.6,art='seite',wurzel=.45,welle=None,stumpf=0,dreh=0,um=1.):
        n=len(wege);f=lambda a:np.broadcast_to(a,n)
        for i,w in enumerate(wege):s.L.append(dict(w=glatt(w),b=float(f(breite)[i]),d=float(f(dicke)[i]),sp=float(f(spitz)[i]),art=art,wu=wurzel,welle=welle,ph=s.r.uniform(0,6.28),stumpf=stumpf,dreh=float(f(dreh)[i]),um=um))
def glatt(w,k=2):
    w=w.copy()
    for _ in range(k):w[1:-1]=.5*w[1:-1]+.25*(w[:-2]+w[2:])
    return w
def neu_teilen(w,m):
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(w,axis=0),axis=1))];t=np.linspace(0,l[-1],m);return np.stack([np.interp(t,l,w[:,k]) for k in range(3)],1),l[-1]
def welle_(w,L,W,ph,skal=1.):
    """Wellen und Locken: seitlich und nach aussen schwingen"""
    if not W:return w
    a,wl,ab,lo=W;m=len(w);s=np.linspace(0,L,m);T=ein(np.gradient(w,axis=0));aus=w-np.stack([np.zeros(m),w[:,1]*.6+.04,np.full(m,-.01)],1);aus=ein(aus-(aus*T).sum(1,keepdims=True)*T);q=np.cross(T,aus);y=w[:,1];k=st(ab,ab-.10,y)*skal;ph=ph*.35;c=2*np.pi*s/wl+ph
    return w+(np.sin(c)*a*k)[:,None]*q+((np.cos(c)*.8*lo+.35*lo)*a*k)[:,None]*aus
def baue(F,name,nk=None,feder=(.42,0,.4),gummi=None):
    """Straehnen -> Netz mit Knochen"""
    Q=8;V=[];U=[];M=[];I=[];MI=[];n0=0;ring=[]
    r=F.r
    # ----- Gelenkketten je Gruppe
    ketten=[]
    for art in sorted({l['art'] for l in F.L}):
        G=[l for l in F.L if l['art']==art]
        for l in G:
            m=int(np.clip(np.linalg.norm(np.diff(l['w'],axis=0),axis=1).sum()/(.0044 if l['welle'] else .0060),10,104 if l['welle'] else 60));w,L=neu_teilen(l['w'],m);w=welle_(w,L,l['welle'],l['ph']);l['p'],l['Len']=neu_teilen(w,m);y=l['p'][:,1];fr=dict(pony=.168,deck=.115,unter=.085,seite=.12,schweif=9,frei=.12,kurz=.17,knoten=-9).get(art,.12);ab=np.where(y<fr)[0];l['ab']=(ab[0] if len(ab) else m-1)/(m-1)
        if art=='knoten' or art=='flach':
            for l in G:l['k']=[]
            continue
        lose=[l for l in G if l['ab']<.86]
        for l in G:l['k']=[]
        if not lose:continue
        E=np.array([l['p'][-1] for l in lose]);k=min(len(lose),dict(pony=7,seite=6,deck=12,unter=6,schweif=5,kurz=10,frei=6).get(art,8));z=E[np.linspace(0,len(E)-1,k).astype(int)] if len(E)>k else E
        for _ in range(12):
            a=((E[:,None]-z[None])**2).sum(2).argmin(1);z=np.array([E[a==j].mean(0) if (a==j).any() else z[j] for j in range(k)])
        ids={}
        for j in range(k):
            T=[l for l,b in zip(lose,a) if b==j]
            if not T:continue
            H=[];LL=[]
            for l in T:q0=l['p'][int(l['ab']*(len(l['p'])-1)):];q0=q0 if len(q0)>2 else l['p'][-3:];h,ll=neu_teilen(q0,24);H.append(h);LL.append(ll)
            h=np.mean(H,0);ll=np.mean(LL);nj=int(np.clip(round(ll/.042),1,7))+1;ids[j]=len(ketten);ketten.append(dict(P=neu_teilen(h,nj)[0],art=art))
        for l,b in zip(lose,a):
            e=l['p'][-1];o=sorted(ids,key=lambda j:np.linalg.norm(z[j]-e));l['k']=[(ids[b],1.)]
            if len(o)>1 and art!='pony':
                c=[j for j in o if j!=b][0];d1=np.linalg.norm(z[b]-e);d2=np.linalg.norm(z[c]-e);l['k']=[(ids[b],d2/(d1+d2)),(ids[c],d1/(d1+d2))]
    par=[-1];pos=[[0,0,0]];sp=[]
    for k in ketten:
        k['b']=[];p=0
        for x in k['P']:par.append(p);pos.append([float(a) for a in x.round(5)]);p=len(par)-1;k['b'].append(p)
        s,g,d=feder if k['art'] not in('pony','kurz') else (max(.78,feder[0]),0,.5);sp.append(dict(r=[k['b'][0]],s=round(float(s),3),g=g,d=d,h=.014 if k['art'] in('pony','kurz') else .022))
    # ----- Netz
    JN=[];WN=[]
    for li,l in enumerate(F.L):
        p=l['p'];m=len(p);t=np.linspace(0,1,m);T=ein(np.gradient(p,axis=0));ach=np.stack([np.zeros(m),np.minimum(p[:,1]*.75+.02,.105),np.full(m,-.006)],1);aus=ein(p-ach);aus=ein(aus-(aus*T).sum(1,keepdims=True)*T);sei=np.cross(T,aus)
        if l['dreh']:c,s_=np.cos(l['dreh']*t)[:,None],np.sin(l['dreh']*t)[:,None];aus,sei=aus*c+sei*s_,sei*c-aus*s_
        b=l['b'];pro=(l['wu']+(1-l['wu'])*st(0,.32,t))*np.maximum(0,1-t**l['sp'])**.9 if not l['stumpf'] else (l['wu']+(1-l['wu'])*st(0,.4,t))*(1-(1-l['stumpf'])*t**4)
        w=b*pro/2;h=w*l['d']+.0007*(pro>0);th=np.linspace(0,2*np.pi,Q+1);cu,su=np.cos(th),np.sin(th);su=np.where(su>0,su*1.15,su*.55);Ru=.105;X=p[:,None]+sei[:,None]*(w[:,None]*cu)[:,:,None]+aus[:,None]*(h[:,None]*su-(w[:,None]*cu)**2/(2*Ru)*l['um'])[:,:,None]
        u0=r.uniform(0,1);UU=np.stack([np.broadcast_to(u0+(cu*.5+.5)*b*7.5*(1+.0*su)+np.where(su<-.01,.37,0),(m,Q+1)),np.broadcast_to((.06+t*.88)[:,None],(m,Q+1))],2)
        V.append(X.reshape(-1,3));U.append(UU.reshape(-1,2));M.append(np.full(m*(Q+1),l.get('mat',0)))
        a=n0+(np.arange(m-1)[:,None]*(Q+1)+np.arange(Q)[None]).ravel();I.append(np.stack([a,a+Q+1,a+1,a+1,a+Q+1,a+Q+2],1).reshape(-1,3))
        if l['stumpf']:e=n0+(m-1)*(Q+1);I.append(np.array([[e,e+j+1,e+j] for j in range(1,Q-1)]))
        J=np.zeros((m,len(par)))
        if not l['k']:J[:,0]=1
        for kn,kw in l['k']:
            bn=ketten[kn]['b'];nj=len(bn);q=np.clip((t-l['ab'])/max(1e-3,1-l['ab']),-1,1)*(nj-1)
            for i in range(m):
                x=q[i]-.5
                if q[i]<=0:J[i,0]+=kw;continue
                x=min(x,nj-2.);j=int(np.floor(x));fr=x-j;fr=fr*fr*(3-2*fr);J[i,0 if j<0 else bn[j]]+=kw*(1-fr);J[i,bn[min(j+1,nj-2)]]+=kw*fr
        JN.append(np.repeat(J,Q+1,0));n0+=m*(Q+1)
    if F.kap is not None:
        P,uv,T=F.kap;V.append(P);U.append(uv);M.append(np.zeros(len(P)));I.append(T+n0);J=np.zeros((len(P),len(par)));J[:,0]=1;JN.append(J);n0+=len(P)
    for P,uv,T,mat in getattr(F,'extra',[]):V.append(P);U.append(uv);M.append(np.full(len(P),mat));I.append(T+n0);J=np.zeros((len(P),len(par)));J[:,0]=1;JN.append(J);n0+=len(P)
    V=np.concatenate(V);U=np.concatenate(U);I=np.concatenate(I);J=np.concatenate(JN);M=np.concatenate(M)
    # Umlaufsinn nach aussen
    pk=Pack();pk.pos('P',V);pk.uv('U',np.stack([U[:,0]%1 if 0 else U[:,0]*.5,U[:,1]],1));o=np.argsort(-J,1)[:,:4];w=np.take_along_axis(J,o,1);w/=w.sum(1,keepdims=True);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);pk.add('J',np.where(q>0,o,0).astype(np.uint8));pk.add('W',q.astype(np.uint8));pk.add('M',M.astype(np.uint8));pk.add('I',I.astype(np.uint32 if len(V)>65535 else np.uint16).ravel())
    json.dump({'d':base64.b64encode(bytes(pk.b)).decode()},open(ZIEL+'hair2_'+name+'.json','w'));json.dump(dict(v=len(V),t=len(I),mats=[['Haar',1,1,1],['Schmuck',1,1,1]],par=par,pos=pos,springs=sp,buf=pk.h),open(O+'hair_'+name+'.man.json','w'));print(f'{name}: {len(F.L)} Straehnen, {len(V)} Punkte, {len(I)} Dreiecke, {len(ketten)} Ketten, {len(par)} Gelenke, {len(pk.b)//1024} KB')
def kappe(F,dick=.0045,naz=120,nt=26,oben=None):
    """Haaransatz: glatte Schale mit eigener Haarlinie"""
    K=F.K;az=np.linspace(-180,180,naz+1);y=linie(az,F.wer)+0.;P=[];rand=K.bei(az,y);v=ein(rand-C);el=np.arcsin(v[:,1]);a=np.radians(az);t=np.linspace(0,1,nt)
    for i,q in enumerate(t):e=np.pi/2+(el-np.pi/2)*q;p=K.haut(np.stack([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)],1));P.append(p+ein(p-C)*(dick*(1-q**7)-.0012*q**7))
    P=np.array(P)
    for _ in range(3):P[1:-1]=.5*P[1:-1]+.25*(P[:-2]+P[2:]);P[1:-1,1:-1]=.5*P[1:-1,1:-1]+.25*(P[1:-1,:-2]+P[1:-1,2:])
    uv=np.stack(np.meshgrid(az/360*9,.12+t*.7),2);n=naz+1;b=(np.arange(nt-1)[:,None]*n+np.arange(naz)[None]).ravel();T=np.stack([b,b+n,b+1,b+1,b+n,b+n+1],1).reshape(-1,3);F.kap=(P.reshape(-1,3),uv.reshape(-1,2),T)
UNT=np.array([0,-1.,0])
def tangente(K,p,v):n=ein(p-C);return v-(v*n).sum(1,keepdims=True)*n
def deck(F,tx=0.,n=13,nw=13,y_ende=-.05,breite=.021,off=.012,streu=.018,wirbel=(0,.205,-.045),vor=.10,welle=None,spitz=2.4,laenge=.9,dicke=.32,aussen=0,luft=0,fall=(.18,.05)):
    """Deckhaar: vom Scheitel zu den Seiten, vom Wirbel nach hinten"""
    K,r=F.K,F.r;w0=K.haut(np.array([wirbel])-C)[0]
    for sd in(1,-1):
        u=np.linspace(0,1,n);a=np.array([tx,.196,.050]);b=w0;p=K.haut(a+(b-a)*u[:,None]-C);p=p+ein(p-C)*.004;p[:,0]+=sd*.002
        def feld(q,t,u=u):
            f=np.zeros_like(q);f[:,0]=sd*(1-.35*u);f[:,2]=vor*(1-u)-.75*u**1.2;f=ein(tangente(K,q,f));g=st(*fall,q[:,1])[:,None];y=q[:,1:2];hin=np.zeros_like(q);vo=(q[:,2]>.012)&(u<.34);hin[:,2]=-.35*st(.09,.02,q[:,1])*st(.03,-.02,q[:,2])+st(.0,-.05,q[:,1])*st(-.20,-.12,q[:,1])*np.where(vo,1.6*st(.085,.055,q[:,2]),-1.6*st(-.105,-.075,q[:,2]));hin[:,0]=aussen*np.sign(q[:,0])*st(.04,-.02,q[:,1]);return f*(1-g)+(UNT+hin)*g
        F.lege(F.lauf(p,feld(p,0),feld,laenge*r.uniform(.94,1.05,n),off+r.uniform(-.002,.003,n),ende=y_ende+r.uniform(-streu,streu,n),luft=luft),breite*r.uniform(.8,1.15,n),dicke,spitz,'deck',welle=welle)
    ph=np.linspace(-104,104,nw)+r.uniform(-3,3,nw);a=np.radians(180+ph);d=np.stack([np.sin(a),np.zeros(nw),np.cos(a)],1);p=K.haut(w0+d*.006-C);p+=ein(p-C)*.0045
    def feld(q,t):
        f=ein(tangente(K,q,d));g=st(*fall,q[:,1])[:,None];hin=np.zeros_like(q);hin[:,0]=aussen*np.sign(q[:,0])*st(.04,-.02,q[:,1]);return f*(1-g)+(UNT+hin)*g
    F.lege(F.lauf(p,d,feld,laenge*r.uniform(.94,1.05,nw),off+.001+r.uniform(-.002,.003,nw),ende=y_ende+r.uniform(-streu,streu,nw),luft=luft),breite*1.12*r.uniform(.85,1.15,nw),dicke,spitz,'deck',welle=welle)
def unter(F,n=26,y=.115,az0=62,y_ende=-.06,breite=.024,off=.007,streu=.02,welle=None,spitz=2.6,laenge=.8,luft=0):
    K,r=F.K,F.r;az=np.linspace(az0,360-az0,n)+r.uniform(-2,2,n);p=K.bei(az,np.maximum(y+r.uniform(-.012,.012,n),linie(az,F.wer)+.012));p+=ein(p-C)*.003;F.lege(F.lauf(p,np.broadcast_to(UNT,(n,3)).copy(),lambda q,t:np.broadcast_to(UNT,q.shape),laenge,off+r.uniform(-.0015,.0015,n),ende=y_ende+r.uniform(-streu,streu,n),luft=luft),breite*r.uniform(.85,1.15,n),.26,spitz,'unter',welle=welle)
def bogen(F,az0,y0,az1,y1,breite,off0=.006,offm=.013,off1=.009,art='pony',m=30,ease=1.6,**k):
    """Straehne am Kopf entlang von (Azimut, Hoehe) nach (Azimut, Hoehe)"""
    t=np.linspace(0,1,m);az=az0+(az1-az0)*t**ease;y=y0+(y1-y0)*(t*.55+.45*t*t);p=F.K.bei(az,y);o=np.interp(t,[0,.45,1],[off0,offm+.003,off1+.006]);n=p-np.array([0,.09,-.02]);p=p+ein(n)*o[:,None];F.lege([p],breite,art=art,**k)
