"""Schritt 3: Koerperdaten und Texturen fuer das Programm schreiben -> pro/daten"""
import sys,json,base64;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell');sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/work')
from passen import *
import bau1,io,contextlib,os
from unterteil import *
from naht import rand,weld
from PIL import Image
from scipy.ndimage import gaussian_filter,distance_transform_edt
from scipy.sparse.csgraph import connected_components
from scipy.sparse import coo_matrix
ZIEL=S0+'pro/daten/';os.makedirs(ZIEL,exist_ok=True);B=2048
EXTRA={'f':{'mus':[('macrodetails/universal-female-young-maxmuscle-minweight',1)],'ana':[('macrodetails/universal-female-young-averagemuscle-minweight',1)]},'m':{'mus':[('macrodetails/universal-male-young-maxmuscle-minweight',1)],'ana':[('macrodetails/universal-male-young-averagemuscle-minweight',1)]}}
def splat(uv,T,W,k=7):
    """Werte W (Ecke) in ein Bild rechnen: viele Punkte je Dreieck, danach Loecher fuellen"""
    g=[(i+.33)/k for i in range(k)];ba=np.array([(a,b,1-a-b) for a in g for b in g if a+b<=1.02]);ba=np.clip(ba,0,1);ba/=ba.sum(1,keepdims=True);C=W.shape[1];A=np.zeros((B*B,C));G=np.zeros(B*B)
    for a,b,c in ba:
        p=(uv[T[:,0]]*a+uv[T[:,1]]*b+uv[T[:,2]]*c)*B-.0;i=np.clip(p.astype(int),0,B-1);j=i[:,1]*B+i[:,0];w=W[T[:,0]]*a+W[T[:,1]]*b+W[T[:,2]]*c
        for q in range(C):A[:,q]+=np.bincount(j,w[:,q],B*B)
        G+=np.bincount(j,minlength=B*B)
    A=A/np.maximum(G,1)[:,None];m=(G>0).reshape(B,B);_,(y,x)=distance_transform_edt(~m,return_indices=True);return A.reshape(B,B,C)[y,x],m
class Pack:
    def __init__(s):s.b=bytearray();s.h={}
    def add(s,n,a,**k):
        while len(s.b)%4:s.b.append(0)
        a=np.ascontiguousarray(a);s.h[n]={'o':len(s.b),'n':int(a.size),'t':a.dtype.name,**k};s.b+=a.tobytes()
    def pos(s,n,P):lo=P.min(0);sc=np.maximum(P.max(0)-lo,1e-6)/65535;s.add(n,np.round((P-lo)/sc).astype(np.uint16),lo=[float(x) for x in lo],sc=[float(x) for x in sc])
    def uv(s,n,U):s.add(n,np.round(np.clip(U,-1,3)*8192+8192).astype(np.uint16))
    def skin(s,n,W):
        o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w=w/w.sum(1,keepdims=True);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);s.add(n+'J',np.where(q>0,o,0).astype(np.uint8));s.add(n+'W',q.astype(np.uint8))
def mache(wer):
    R=np.load(O+wer+'2_roh.npz');P=R['P'];W=R['W'];Tp=R['Tp'];nt,no,ns=int(R['nt']),int(R['no']),int(R['st']);T=R['T']
    # nur das groesste zusammenhaengende Stueck
    n=len(P);A=coo_matrix((np.ones(len(Tp)*2),(np.concatenate([Tp[:,0],Tp[:,1]]),np.concatenate([Tp[:,1],Tp[:,2]]))),shape=(n,n));_,l=connected_components(A,False);g=np.bincount(l[Tp[:,0]]).argmax();ok=l[Tp[:,0]]==g
    # UV je Ecke: neuer Teil links, Kopf rechts, Naht aus dem Kopfteil
    nu=R['nu'];U=R['U'];QU=R['QU'];ob=R['ob'];uv=np.zeros((len(Tp),3,2));uv[:nt]=np.stack([U[nu][:,:,0],1-U[nu][:,:,1]],2);k=lambda q:np.stack([.785+(q[...,0]-.24)*.41,.03+q[...,1]*.41],-1);uv[nt:nt+no]=k(QU[ob]);uv[nt+no:]=np.stack([np.full((ns,3),.90),np.full((ns,3),.70)],2)
    # Nahtstreifen: UV aus Winkel und Hoehe in einem freien Feld
    st=Tp[nt+no:];nk,kp=T[BI['neck']],T[BI['head']];c=P[st];wi=np.arctan2(c[:,:,0],c[:,:,2]-nk[2]);
    for i in range(ns):
        if np.ptp(wi[i])>np.pi:wi[i]=np.where(wi[i]<0,wi[i]+2*np.pi,wi[i])
    uv[nt+no:]=np.stack([.80+(wi+np.pi)/(3*np.pi)*.18,.60+(c[:,:,1]-nk[1])*.8],2)
    Tp=Tp[ok];uv=uv[ok];art=np.concatenate([np.zeros(nt),np.ones(no),np.full(ns,2)])[ok]
    key=np.concatenate([Tp.reshape(-1,1)*1.,np.round(uv.reshape(-1,2)*2e4)],1).astype(np.int64);_,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);I=inv.reshape(-1,3);vp=Tp.ravel()[i];vu=uv.reshape(-1,2)[i]
    # Reihenfolge nach Gebrauch
    o=np.full(len(vp),-1);r=[];c_=0
    for v in I.ravel():
        if o[v]<0:o[v]=c_;c_+=1;r.append(v)
    r=np.array(r);I=o[I];vp=vp[r];vu=vu[r];print(wer,'Steuernetz',len(vp),'Ecken',len(I),'Dreiecke')
    # Ring zum Gesicht
    RB=R['RB'];erste={};
    for j,v in enumerate(vp):erste.setdefault(int(v),[]).append(j)
    rb=[];rf=[]
    for a,b in zip(RB,R['RF']):
        for j in erste.get(int(a),[]):rb.append(j);rf.append(int(b))
    # ----- Muskeln und Knochen: Unterschied zur kraeftigen und zur schlanken Vorlage
    st_=dict(bau1.STIL[wer]);
    with contextlib.redirect_stdout(io.StringIO()):st_['stuetzen']=bau1.stuetzen(wer);grund=baue(wer,bau1.Z[wer],st_);ex={}
    for a,z in EXTRA[wer].items():
        with contextlib.redirect_stdout(io.StringIO()):ex[a]=baue(wer,z+[x for x in bau1.Z[wer] if 'universal' not in x[0]],st_)['P']-grund['P']
    invr=R['inv'];nP=int(R['nP']);F4=[tuple(f) for f in grund['F']];L=nachbarn(F4,nP);w0=grund['w'];hand=w0[:,[i for i,b in enumerate(HB) if any(k in b for k in('Hand','Thumb','Index','Middle','Ring','Little','Foot','Toes'))]].sum(1);kopf=w0[:,[BI['head'],BI['neck']]].sum(1);hoehe={}
    G=grund['P'];F=np.array(F4);N=np.zeros_like(G);c=np.cross(G[F[:,2]]-G[F[:,0]],G[F[:,3]]-G[F[:,1]])
    for j in range(4):np.add.at(N,F[:,j],c)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    for a,d in ex.items():
        h=(d*N).sum(1);t=h.copy()
        for _ in range(60 if a=='mus' else 40):t=L@t
        h=(h-t)*(1-hand)*(1-kopf);z=np.zeros(n);z[invr[:nP]]=h;hoehe[a]=z
    # Brustspitzen und Schritt bleiben glatt
    ma=np.zeros(n);ni=T[BI['upperChest']][1]
    for s in(1,-1):sp=P[(P[:,0]*s>.03)&(abs(P[:,1]-ni)<.13)&(W[:,[BI[b] for b in ARM]].sum(1)<.4)];sp=sp[np.argmax(sp[:,2])];ma=np.maximum(ma,np.exp(-(np.linalg.norm(P-sp,axis=1)/.05)**2))
    ma=np.maximum(ma,np.exp(-((P[:,1]-T[BI['leftUpperLeg']][1]+.035)/.06)**2-(P[:,0]/.06)**2));LT=nachbarn([tuple(t) for t in Tp],n)
    for a in hoehe:
        h=hoehe[a]*(1-ma*(1 if wer=='f' else .4))
        for _ in range(2):h=h+.5*(LT@h-h)
        hoehe[a]=h;print(wer,a,'Relief mm',np.percentile(h*1000,[1,10,50,90,99]).round(1))
    # ----- feines Netz fuer die Texturen
    S1,T1=loop(I*0+vp[I],n);S2,T2=loop(T1,n+0+S1.shape[0]-n);M=S2@S1;Pf=M@P;m1,Q1=mitte(I,len(vp));m2,Q2=mitte(Q1,m1.shape[0]);uf=m2@(m1@vu);assert len(T2)==len(Q2)
    a,b,c=[Pf[T2[:,j]] for j in range(3)];e1,e2=b-a,c-a;fn=np.cross(e1,e2);fl=np.linalg.norm(fn,axis=1,keepdims=True);Nf=np.zeros_like(Pf)
    for j in range(3):np.add.at(Nf,T2[:,j],fn)
    Nf/=np.maximum(np.linalg.norm(Nf,axis=1,keepdims=True),1e-12);du1=uf[Q2[:,1]]-uf[Q2[:,0]];du2=uf[Q2[:,2]]-uf[Q2[:,0]];det=du1[:,0]*du2[:,1]-du1[:,1]*du2[:,0];det=np.where(abs(det)<1e-14,1e-14,det)[:,None];Tu=(e1*du2[:,1:]-e2*du1[:,1:])/det;Tv=(e2*du1[:,:1]-e1*du2[:,:1])/det;Tu/=np.maximum(np.linalg.norm(Tu,axis=1,keepdims=True),1e-9);Tv/=np.maximum(np.linalg.norm(Tv,axis=1,keepdims=True),1e-9)
    from unterteil import csr_matrix
    def karte(h):
        hf=M@h;n_=fn/np.maximum(fl,1e-14);d1=hf[T2[:,1]]-hf[T2[:,0]];d2=hf[T2[:,2]]-hf[T2[:,0]];g_=(np.cross(n_,e2)*-d1[:,None]*-1+np.cross(e1,n_)*0);  # Gradient auf der Flaeche
        g_=(d1[:,None]*np.cross(e2,n_)+d2[:,None]*np.cross(n_,e1))/np.maximum(fl,1e-14);mx=-(g_*Tu).sum(1);my=-(g_*Tv).sum(1);X=np.zeros((len(uf),3));c_=np.zeros(len(uf))
        for j in range(3):np.add.at(X[:,0],Q2[:,j],mx);np.add.at(X[:,1],Q2[:,j],my);np.add.at(c_,Q2[:,j],1)
        X/=np.maximum(c_,1)[:,None];Lf=nachbarn_t(T2,len(Pf));lap=Lf@hf-hf;for_=np.zeros(len(uf));for_[Q2.ravel()]=lap[T2.ravel()];X[:,2]=for_;return X
    def nachbarn_t(T,n):
        from scipy.sparse import diags
        a=np.concatenate([T[:,0],T[:,1],T[:,2],T[:,1],T[:,2],T[:,0]]);b=np.concatenate([T[:,1],T[:,2],T[:,0],T[:,0],T[:,1],T[:,2]]);A=coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)).tocsr();A.data[:]=1;return diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    for a,sk,lk in(('mus',1.8/1.15,.0007 if wer=='m' else .0009),('ana',3.,.00035)):
        X=karte(hoehe[a]);Y,m=splat(uf,Q2,X);Y=np.stack([gaussian_filter(Y[:,:,j],1.6) for j in range(3)],2);rg=np.clip(.50196+Y[:,:,:2]/sk*(1.0 if a=='mus' else .8),0,1);b_=np.clip(Y[:,:,2]/(lk/9),0,1);b_=gaussian_filter(b_,1.2);Image.fromarray((np.dstack([rg,b_])*255+.5).astype(np.uint8)).save(ZIEL+f'{wer}2_{a}.webp',quality=92,method=6)
        print(wer,a,'Neigung max',abs(Y[:,:,:2]).max().round(2),'Linie',np.percentile(b_[m],[50,90,99]).round(2))
    np.savez(O+wer+'2_fein.npz',P=Pf,N=Nf,T=T2,Q=Q2,uv=uf,W=M@W);
    # ----- Daten schreiben
    pk=Pack();pk.pos('bodyP',P[vp]);pk.uv('bodyU',vu);pk.skin('body',W[vp]);pk.add('bodyI',I.astype(np.uint16));pk.add('bodyH',np.round(np.clip(hoehe['mus'][vp]/.015,-1,1)*127).astype(np.int8),q=.015/127);pk.add('bodyA',np.round(np.clip(hoehe['ana'][vp]/.0075,-1,1)*127).astype(np.int8),q=.0075/127)
    json.dump({'d':base64.b64encode(bytes(pk.b)).decode()},open(ZIEL+wer+'2.json','w'));return {'bones':HB,'parent':PAR,'joint':[[float(x) for x in p] for p in T.round(5)],'buf':pk.h},rb,rf
if __name__=='__main__':
    E={}
    for w in(sys.argv[1:] or 'fm'):
        m,rb,rf=mache(w);E[w]=dict(man=m,rb=rb,rf=rf)
        json.dump(E[w],open(O+w+'2_man.json','w'))
