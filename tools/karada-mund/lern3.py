# Netz mit Abwandlungen (schwaecherer, weicherer, rauschender Sensor) trainieren und mit Anlernen auf unbekannte Personen pruefen
import os; os.environ['PYTHONWARNINGS']='ignore'
import sys; sys.path.insert(0,'work')
import numpy as np,json
from lern import R,lp,sm,POS,NEG,dt
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from joblib import Parallel,delayed
from scipy.signal import lfilter
def bands(x):
    l1=lp(lp(x,1.3),1.3); h=x-lp(x,1.3); h=h-lp(h,1.3); m=lp(lp(h,4.5),4.5); hh=h-lp(h,4.5); hh=hh-lp(hh,4.5); return l1,m,hh
def feats(x,taus=(.15,.7)):
    B=bands(x); o=[]
    for t in taus:
        for q in B: o+=[np.log10(sm((q[:,3:]**2).sum(1),t)+4e-6), np.log10(sm((q[:,:3]**2).sum(1),t)+4e-7)]
    for q in (B[1],B[2]):
        g=q[:,3:]; C=sm(np.einsum('ni,nj->nij',g,g).reshape(-1,9),.7).reshape(-1,3,3); w=np.linalg.eigvalsh(C); o+=[np.log10((np.maximum(w[:,1],0)+1e-7)/(w[:,2]+1e-7)),np.log10((np.maximum(w[:,0],0)+1e-7)/(w[:,2]+1e-7))]
    return np.stack(o,1)
def var(x,kind,r):
    if kind is None: return x
    g=dict(gg=1,ga=1,f=None,n=0)
    if kind=='zufall': g=dict(gg=2**r.uniform(-1.5,.7),ga=2**r.uniform(-1.5,.7),f=r.uniform(4,14) if r.random()<.6 else None,n=r.uniform(0,1.5))
    if kind=='schwach': g['gg']=.5; g['ga']=.5
    if kind=='weich': g['f']=5
    if kind=='beides': g=dict(gg=.5,ga=.5,f=5,n=1)
    y=x*np.r_[[g['ga']]*3,[g['gg']]*3]
    if g['f']: y=lp(y,g['f'])
    return y+r.normal(size=x.shape)*np.r_[[.0008]*3,[.004]*3]*g['n']
def rec(p,s,kind,seed):
    r=np.random.default_rng(seed); K=[None]; o={}
    v=None
    for a in POS+NEG:
        k=f'{p}|{a}|{s}'
        if k not in R: continue
        st=np.random.default_rng(seed) # gleiche Abwandlung fuer die ganze Person
        o[a]=feats(var(R[k],kind,st))[50:]
        if a in POS:
            for h in ['nod','shake','tilt']:
                y=R[f'{p}|{h}|{s}']; n=min(len(R[k]),len(y)); st=np.random.default_rng(seed); o[a+'+'+h]=feats(var(R[k][:n]+y[:n]*r.uniform(.3,1),kind,st))[50:]
    th=np.percentile(o['still'][:,8],95); return {a:(f,(f[:,8]>th) if a.split('+')[0] in POS else np.ones(len(f),bool)) for a,f in o.items()}
def one(f,final=False):
    import warnings; warnings.filterwarnings('ignore'); X=[];Y=[];W=[]
    for p in range(30):
        if p%10==f and not final: continue
        for i,s in enumerate(['left','right']):
            for v in range(3):
                for a,(q,u) in rec(p,s,None if v==0 else 'zufall',p*100+v*10+i).items():
                    x=q[u][v::15]; y=a.split('+')[0] in POS; X.append(x); Y.append(np.full(len(x),y)); W.append(np.full(len(x),(.35 if '+' in a else 1)*(.5 if a=='walking' else 1)))
    X,Y,W=map(np.concatenate,(X,Y,W)); m,sd=X.mean(0),X.std(0); X=(X-m)/sd; w=np.where(Y,W/W[Y].sum(),W/W[~Y].sum()); j=np.random.default_rng(0).choice(len(X),90000,p=w/w.sum())
    c=MLPClassifier((12,),activation='tanh',alpha=3e-2,max_iter=80,early_stopping=True,random_state=0).fit(X[j],Y[j]); net=dict(m=m,s=sd,W=c.coefs_[0],b=c.intercepts_[0],V=c.coefs_[1][:,0],c=c.intercepts_[1][0]); return net
def z(net,x): return np.tanh((x-net['m'])/net['s']@net['W']+net['b'])@net['V']+net['c']
def hid(net,x): return np.tanh((x-net['m'])/net['s']@net['W']+net['b'])
if __name__=='__main__':
    nets=Parallel(4)(delayed(one)(f) for f in range(10)); import pickle; pickle.dump(nets,open('earset/nets.pkl','wb'))
    def test(p,kind):
        net=nets[p%10]; out=[]
        for i,s in enumerate(['left','right']):
            r=rec(p,s,kind,7000+p*2+i); hz=25
            # Anlernen: 3,5 s Ruhe, 2 s je Kopfbewegung, 7 s Reden; der Rest zaehlt
            cut=lambda a,n,o=0:r[a][0][o:o+n]
            C0=np.concatenate([cut('still',80)]+[cut(h,75,20) for h in ['nod','shake','tilt']]); C1=cut('speaking',160,250); C1=C1[C1[:,8]>np.percentile(C0[:80,8],95)]
            if len(C1)<30: C1=cut('speaking',160,250)
            z0,z1=z(net,C0),z(net,C1); mid=(np.percentile(z0,85)+np.median(z1))/2; bias=np.clip(mid,-2.5,2.5)
            H=np.r_[hid(net,C0),hid(net,C1)]; Y=np.r_[np.zeros(len(C0)),np.ones(len(C1))]; w=np.where(Y==1,.5/len(C1),.5/len(C0)); V=net['V'].copy(); c=net['c']; lam=.02 # wenige Schritte vom allgemeinen Netz weg
            for _ in range(300): q=1/(1+np.exp(-(H@V+c))); g=(q-Y)*w; V-=1.0*(H.T@g+lam*(V-net['V'])); c-=1.0*g.sum()
            for a,(x,u) in r.items():
                x=x[420:];u=u[420:]; y=a.split('+')[0] in POS; h=hid(net,x); out.append((a,y,z(net,x)[u],z(net,x)[u]-bias,(h@V+c)[u]))
        return out
    for kind in [None,'schwach','weich','beides']:
        T=sum(Parallel(4)(delayed(test)(p,kind) for p in range(30)),[]); print('Sensor:',kind or 'wie gemessen')
        for n,i in [('ohne Anlernen',2),('Schwelle gelernt',3),('Ausgang gelernt',4)]:
            f=lambda c:np.concatenate([t[i] for t in T if c(t[0],t[1])]); P,N=f(lambda a,y:y and '+' not in a),f(lambda a,y:not y and a!='walking'); M=f(lambda a,y:'+' in a); auc=roc_auc_score(np.r_[np.ones(len(P)),np.zeros(len(N))],np.r_[P,N]); t=np.percentile(N,90)
            print(f'  {n:17} AUC {auc:.3f} | 10%-Fehlalarm: {np.mean(P>t):.2f} bewegt {np.mean(M>t):.2f} | feste Schwelle 0: erkannt {np.mean(P>0):.2f} bewegt {np.mean(M>0):.2f} Fehlalarm {np.mean(N>0):.2f} Gehen {np.mean(f(lambda a,y:a=="walking")>0):.2f}')
