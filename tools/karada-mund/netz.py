# Endgueltiges Netz: zu / spricht / kaut. python netz.py  -> earset/netz_f0..9.json (je ohne die Pruefpersonen) und netz.json (alle)
import os; os.environ['PYTHONWARNINGS']='ignore'
import sys; sys.path.insert(0,'work')
import numpy as np,json
from lern3 import rec,POS
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import roc_auc_score
from joblib import Parallel,delayed
H=14
def train(f):
    import warnings; warnings.filterwarnings('ignore'); X=[];Y=[];W=[]
    for p in range(30):
        if p%10==f: continue
        for i,s in enumerate(['left','right']):
            for v in range(4):
                for a,(q,u) in rec(p,s,None if v==0 else 'zufall',p*100+v*10+i).items():
                    x=q[u][v::15]; b=a.split('+')[0]; X.append(x); Y.append(np.full(len(x),1 if b=='speaking' else 2 if b=='chewing' else 0)); W.append(np.full(len(x),(.35 if '+' in a else 1)*(.5 if a=='walking' else 1)))
    X,Y,W=map(np.concatenate,(X,Y,W)); m,sd=X.mean(0),X.std(0); X=(X-m)/sd; w=sum(np.where(Y==c,W/W[Y==c].sum()*k,0) for c,k in [(0,2),(1,1.2),(2,.8)]); j=np.random.default_rng(0).choice(len(X),130000,p=w/w.sum())
    c=MLPClassifier((H,),activation='tanh',alpha=3e-2,max_iter=90,early_stopping=True,random_state=0).fit(X[j],Y[j])
    r=lambda a:np.round(a,3).tolist(); n=dict(m=r(m),s=r(sd),W=r(c.coefs_[0].T),b=r(c.intercepts_[0]),V=r(c.coefs_[1].T),c=r(c.intercepts_[1])); json.dump(n,open(f'earset/netz{"" if f<0 else "_f%d"%f}.json','w')); return n
def out(n,x): h=np.tanh((x-np.array(n['m']))/np.array(n['s'])@np.array(n['W']).T+np.array(n['b'])); y=h@np.array(n['V']).T+np.array(n['c']); y=np.exp(y-y.max(1,keepdims=True)); return y/y.sum(1,keepdims=True)
if __name__=='__main__':
    N=Parallel(4)(delayed(train)(f) for f in [*range(10),-1])
    for kind in [None,'beides']:
        T=[]
        for p in range(30):
            for i,s in enumerate(['left','right']):
                for a,(x,u) in rec(p,s,kind,7000+p*2+i).items(): T.append((a,out(N[p%10],x),u))
        print('Sensor',kind or 'wie gemessen')
        for a in ['speaking','speaking+nod','speaking+shake','speaking+tilt','chewing','still','swallowing','nod','shake','tilt','walking']:
            P=np.concatenate([o[u] for b,o,u in T if b==a]); print(f'  {a:16} Mund bewegt {np.mean(P[:,0]<.5):.2f}   als Kauen {np.mean(P[P[:,0]<.5][:,2]>P[P[:,0]<.5][:,1]):.2f}')
        A=np.concatenate([1-o[u][:,0] for a,o,u in T if a in POS]);B=np.concatenate([1-o[u][:,0] for a,o,u in T if a not in POS and '+' not in a and a!='walking']); print('  AUC',round(roc_auc_score(np.r_[np.ones(len(A)),np.zeros(len(B))],np.r_[A,B]),3),' bei 10%:',round(np.mean(A>np.percentile(B,90)),3))
