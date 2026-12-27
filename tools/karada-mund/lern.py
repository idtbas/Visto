import numpy as np,json,base64
from scipy.signal import lfilter
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
B='/tmp/claude-0/s/361816611995/scratchpad/earset/h25'; R=np.load(B+'.npz'); R={k:R[k].astype(float) for k in R.files}; alt=json.load(open(B+'_alt.json')); dt=.04
def lp(x,f): k=1-np.exp(-dt*2*np.pi*f); return lfilter([k],[1,-(1-k)],x,axis=0)
def sm(e,t): k=1-np.exp(-dt/t); return lfilter([k],[1,-(1-k)],e,axis=0)
def feats(x,taus=(.15,.7)):
    l1=lp(lp(x,1.3),1.3); h=x-lp(x,1.3); h=h-lp(h,1.3); m=lp(lp(h,4.5),4.5); hh=h-lp(h,4.5); hh=hh-lp(hh,4.5); o=[]
    for t in taus:
        for q in (l1,m,hh):
            o+=[np.log10(sm((q[:,3:]**2).sum(1),t)+4e-6), np.log10(sm((q[:,:3]**2).sum(1),t)+4e-7)]
    return np.stack(o,1)
P=[p for p in range(30)]; POS=['speaking','chewing']; NEG=['still','nod','shake','tilt','swallowing','walking']
rng=np.random.default_rng(1)
def data():
    D=[]
    for k,x in R.items():
        p,a,s=k.split('|'); 
        if a in POS or a in NEG: D.append((int(p),a,s,feats(x)[50:],np.frombuffer(base64.b64decode(alt[k]),np.float32)[50:]))
        if a in POS:
            for h in ['nod','shake','tilt']:
                y=R[f'{p}|{h}|{s}']; n=min(len(x),len(y)); D.append((int(p),a+'+'+h,s,feats(x[:n]+y[:n]*rng.uniform(.3,1))[50:],None))
    return D
if __name__=='__main__':
    D=data(); out={}
    # nur Bilder, in denen wirklich etwas passiert (Sprechpausen raus): Schwelle je Person aus ihrer Ruhe
    def akt(d): return d[3][:,8]
    ruhe={(p,s):np.percentile(akt(d),95) for d in D for p,a,s in [d[:3]] if a=='still'}
    use=lambda d: akt(d)>ruhe[(d[0],d[2])] if d[1].split('+')[0] in POS else np.ones(len(d[3]),bool)
    for name,cols in [('alles',range(12)),('nur Drehrate',[0,2,4,6,8,10]),('nur Beschl.',[1,3,5,7,9,11]),('nur schnell',range(6))]:
        cols=list(cols); S=[]
        for f in range(10):
            te=[d for d in D if d[0]%10==f]; tr=[d for d in D if d[0]%10!=f]; X=[];Y=[];W=[]
            for d in tr:
                u=use(d); x=d[3][u][::5][:,cols]; X.append(x); y=d[1].split('+')[0] in POS; Y.append(np.full(len(x),y)); W.append(np.full(len(x),(1 if '+' not in d[1] else .35)*(1 if d[1]!='walking' else .5)))
            X=np.concatenate(X);Y=np.concatenate(Y);W=np.concatenate(W); m,sd=X.mean(0),X.std(0); c=LogisticRegression(C=1,class_weight='balanced').fit((X-m)/sd,Y,sample_weight=W)
            for d in te: S.append((d,c.decision_function((d[3][:,cols]-m)/sd),use(d)))
        al=lambda f: np.concatenate([f(s) for s in S if s[0][4] is not None])
        yy=al(lambda s:(np.full(len(s[1]),s[0][1] in POS))[s[2]]); sc=al(lambda s:s[1][s[2]]); old=al(lambda s:s[0][4][s[2]])
        thr=np.percentile(sc[~yy],90); to=np.percentile(old[~yy],90)
        print(f'{name:14} AUC neu {roc_auc_score(yy,sc):.3f} alt {roc_auc_score(yy,old):.3f} | bei 10% Fehlalarm erkannt neu {(sc[yy]>thr).mean():.2f} alt {(old[yy]>to).mean():.2f}')
        if name=='alles':
            for a in ['speaking','chewing','speaking+nod','speaking+shake','speaking+tilt','still','swallowing','nod','shake','tilt','walking']:
                q=np.concatenate([s[1] for s in S if s[0][1]==a]); print(f'   {a:16} an: {(q>0).mean():.2f}', '' if '+' in a else 'alt>.3: %.2f'%np.mean(np.concatenate([s[0][4] for s in S if s[0][1]==a])>.3))
