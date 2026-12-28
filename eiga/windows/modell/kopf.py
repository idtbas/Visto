"""Schritt 4: Kopfdaten fuer das Programm -> pro/daten/<wer>2_head.json, zw/<wer>2_kopf.json"""
import sys,json,base64;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
import numpy as np
from daten import Pack,ZIEL,O,S0
alt_=json.load(open(S0+'app/data/manifest.json'))
def lade(wer):
    f=lambda k,t:np.fromfile(O+wer+'_'+k+'.bin',t);h=alt_[wer+'h'];H=dict(P=f('hP',np.float32).reshape(-1,3).astype(float),U=f('hU',np.float32).reshape(-1,2).astype(float),J=f('hJ',np.uint8),W=f('hW',np.uint8),G=f('hG',np.uint8),I=f('hI',np.uint16).reshape(-1,3).astype(int),man=h)
    H['S']=[f('S%d'%i,np.float32).reshape(-1,3).astype(float) for i in range(len(h['presets']))];H['E']={e:f('E_'+e,np.float32).reshape(-1,3).astype(float) for e in h['expr']};return H
def schreibe(wer,H):
    pk=Pack();pk.pos('P',H['P']);pk.uv('U',H['U']);pk.add('J',H['J']);pk.add('W',H['W']);pk.add('G',H['G']);pk.add('I',H['I'].astype(np.uint16).ravel())
    def d16(n,a):q=max(abs(a).max(),1e-9)/32767;pk.add(n,np.round(a/q).astype(np.int16).ravel(),q=float(q))
    for i,s in enumerate(H['S']):d16('S%d'%i,s)
    for k,s in H['E'].items():d16('E_'+k,s)
    m=json.load(open(O+wer+'2_man.json'));pk.add('RB',np.array(m['rb'],np.uint16));pk.add('RF',np.array(m['rf'],np.uint16))
    for k,a in H.get('fein',{}).items():d16('D'+k,a)
    json.dump({'d':base64.b64encode(bytes(pk.b)).decode()},open(ZIEL+wer+'2_head.json','w'));M=dict(H['man'],v=len(H['P']),buf=pk.h,eye=[float(x) for x in H['eye']] if 'eye' in H else H['man']['eye']);json.dump(M,open(O+wer+'2_kopf.json','w'));print(wer,'Kopf',len(H['P']),'Ring',len(m['rb']),len(pk.b)//1024,'KB')
from unterteil import loop
g_=lambda x,s:np.exp(-(x/s)**2)
def st(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def linie(Y,T):T=sorted(T);return np.interp(Y,[a for a,_ in T],[b for _,b in T])
def forme(wer,P):
    """neue Gesichtsform: gerader Nasenruecken, Lippen und Kinn im Profil, erwachsenere Kieferlinie (mm)"""
    X=P*1000.;x,y,z=X[:,0].copy(),X[:,1].copy(),X[:,2].copy();s=np.where(x<0,-1.,1.);a=abs(x);v=st(45,70,z)
    if wer=='f':
        d=linie(y,[(16,0),(20,-.6),(25,-1.6),(29.5,1.2),(34.8,4.2),(41.5,5.0),(48,4.2),(54,2.9),(62,1.6),(70,.8),(80,.3),(92,0)]);z+=d*g_(a,linie(y,[(20,9),(30,6.5),(45,5.6),(62,7.5),(80,10)]))*v
        z+=(-1.5*g_(y-4.5,5)*g_(a,13)+3.0*g_(y+5.5,5.2)*g_(a,13)+2.0*g_(y+14,6)*g_(a,15)+4.2*g_(y+27,11)*g_(a,20))*v
        a+=1.7*g_(a-17,12)*g_(y+24,11)*v                       # Kinn weicher, nicht spitz
        a-=1.6*g_(a-55,22)*g_(y-2,20)*st(-10,40,z)              # Wangen schmaler: laengeres, erwachseneres Gesicht
        y-=1.6*st(20,-30,y)*st(-20,40,z)
        z+=1.2*g_(a-46,16)*g_(y-34,14)*v                        # Wangenknochen
    else:
        d=linie(y,[(6,0),(14,-1.0),(19,-2.0),(24,1.0),(30,3.6),(38,4.6),(48,4.2),(57,3.0),(66,2.2),(76,1.2),(90,0)]);z+=d*g_(a,linie(y,[(14,11),(28,8),(48,7),(66,9),(80,14)]))*v
        z+=(1.4*g_(y-78,9)*g_(a-26,24)-1.6*g_(y+3,6)*g_(a,16)+3.0*g_(y+14.5,6)*g_(a,17)+2.0*g_(y+24,7)*g_(a,18)+5.0*g_(y+39,12)*g_(a,22))*v
        a+=3.0*g_(a-20,14)*g_(y+36,12)*v+2.6*g_(a-60,22)*g_(y+12,18)*st(-25,20,z)*st(75,45,z)
        y-=2.0*st(10,-45,y)*st(-20,40,z);z+=1.4*g_(a-48,15)*g_(y-26,14)*v
    return np.stack([a*s,y,z],1)/1000.
def fein(wer,p):
    """Feinheiten auf dem feinen Netz: Lippen, Rinne, Nasenloecher (mm, Verschiebung nach vorn/oben)"""
    X=p*1000.;x,y,z=X.T;a=abs(x);D=np.zeros_like(X);v=st(70,84,z)
    y0,hw,hu,hl,au,al,ny=(-1.5,12.2,5.0,6.6,1.0,1.7,24) if wer=='f' else (-9.6,20.5,3.9,5.4,.6,1.1,16)
    u=np.clip(a/hw,0,1);r=np.sqrt(np.maximum(0,1-u**2));yt=y0+hu*r**.9*(1-.20*g_(u,.13));yb=y0-hl*r**.8;t=(y-y0)/np.maximum(yt-y0,.05);b=(y0-y)/np.maximum(y0-yb,.05)
    f=lambda q:np.sqrt(np.clip(1-(1.7*np.clip(q,0,1.18)-.85)**2,0,1))*((q>0)&(q<1.12))
    li=au*f(t)*r**.5*(1+.15*g_(u,.2))+al*f(b)*r**.6*(1-.12*g_(u,.10)+.10*g_(u-.33,.2));D[:,2]+=li*v;D[:,1]+=(.30*au*f(t)-.22*al*f(b))*r*v
    D[:,2]-=.9*g_(b-1.35,.30)*g_(a,hw*.55)*v*(b>.6)               # Schatten unter der Unterlippe
    k=st(y0+hu*.8,y0+hu+3,y)*st(ny-4,ny-9,y);D[:,2]+=(-.75*g_(a,1.7)+.35*g_(a-3.1,1.5))*k*v
    nx,nyy=(3.9,ny-4.6) if wer=='f' else (5.6,ny-4.4);D[:,2]-=(1.5 if wer=='f' else 1.9)*g_(a-nx,1.5)*g_(y-nyy,1.1)*v
    D[:,0]+=np.sign(x)*(.7 if wer=='f' else 1.1)*g_(a-nx-2.8,1.9)*g_(y-nyy-1.6,2.4)*v;D[:,2]+=.5*g_(a-nx-2.6,1.8)*g_(y-nyy-1.6,2.6)*v
    return D/1000.
def quant(P):
    lo=P.min(0);sc=np.maximum(P.max(0)-lo,1e-6)/65535;return (np.round((P-lo)/sc)*sc+lo).astype(np.float32)
def kweld(P,G):
    m={};i_=np.zeros(len(P),int);rep=[]
    q=np.floor(P.astype(float)*2e4+.5).astype(np.int64)
    for i in range(len(P)):
        k=(int(G[i]),*q[i].tolist())
        if k not in m:m[k]=len(rep);rep.append(i)
        i_[i]=m[k]
    return i_,np.array(rep)
def neu(wer):
    H=lade(wer);H['P']=forme(wer,H['P']);P=quant(H['P']);G=H['G'];w,rep=kweld(P,G);n=len(rep);T=w[H['I']];X=P[rep].astype(float);Gw=G[rep].astype(float);H['fein']={}
    X1=X;haut=np.isin(Gw,(0,1)).astype(float)
    for s in(1,2):
        S,T=loop(T,n);n=S.shape[0];X1=S@X1;haut=S@haut;D=fein(wer,X1)*(haut>.99)[:,None]
        A=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);from scipy.sparse import coo_matrix,diags
        L=coo_matrix((np.ones(len(A)*2),(np.r_[A[:,0],A[:,1]],np.r_[A[:,1],A[:,0]])),shape=(n,n)).tocsr();L.data[:]=1;L=diags(1/np.maximum(np.asarray(L.sum(1)).ravel(),1))@L
        for _ in range(1 if s==1 else 3):D=D+.5*(L@D-D)
        H['fein'][str(s)]=D
    for k in 'eye',:H['eye']=H['man']['eye']
    return H
if __name__=='__main__':
    for w in 'fm':schreibe(w,neu(w))
