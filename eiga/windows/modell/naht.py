"""Schritt 2: neuen Koerper am Hals mit dem Kopfnetz verbinden -> zw/<wer>2_roh.npz (Dreiecke, Punkte je UV-Ecke)"""
import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from passen import *
from scipy.spatial import cKDTree
def weld(P,k=2e4):
    q=np.round(P*k).astype(np.int64);_,i,inv=np.unique(q,axis=0,return_index=True,return_inverse=True);return i,inv.ravel()
def rand(T):
    """offene Kanten als geordnete Schleifen"""
    E={}
    for t in T:
        for a,b in zip(t,list(t[1:])+[t[0]]):E[(int(a),int(b))]=1
    N={a:b for (a,b) in E if (b,a) not in E};L=[]
    while N:
        a,b=next(iter(N.items()));l=[a];del N[a]
        while b!=l[0] and b in N:l.append(b);b2=N.pop(b);b=b2
        L.append(l)
    return sorted(L,key=len,reverse=True)
def verbinde(wer):
    D=np.load(O+wer+'2.npz');P=D['P'].copy();w=D['w'].copy();F=D['F'];FU=D['FU'];U=D['U'];T=D['T'];To=np.array(man[wer]['joint']);hub=T[BI['head']]-To[BI['head']]
    # ----- alter Kopf mit Hals, um hub verschoben
    Q=np.fromfile(O+wer+'_P.bin',np.float32).reshape(-1,3).astype(float);QU=np.fromfile(O+wer+'_U.bin',np.float32).reshape(-1,2).astype(float);I=np.fromfile(O+wer+'_I.bin',np.uint16).reshape(-1,3).astype(int);_,Mo=alt(wer);RB=np.fromfile(O+wer+'_RB.bin',np.uint16).astype(int);RF=np.fromfile(O+wer+'_RF.bin',np.uint16).astype(int);Q=Q+hub
    nk,kp=T[BI['neck']],T[BI['head']];ax=einh(kp-nk);hh=np.linalg.norm(kp-nk)
    def zyl(X):
        v=X-nk;t=v@ax;r=v-np.outer(t,ax);return t/hh,np.arctan2(r[:,0],r[:,2]),np.linalg.norm(r,axis=1)
    # Halsdicke alt je Winkel, in der Mitte des Halses gemessen
    tq,aq,rq=zyl(Q);hals=Mo[:,BI['neck']]+Mo[:,BI['head']]>.5;print(wer,'Hals alt r',[(round(t,1),np.median(rq[hals&(abs(tq-t)<.15)]).round(4)) for t in(-.2,0,.3,.6,.9)])
    tp,ap,rp=zyl(P);b=np.zeros(len(P),bool);b[D['body']]=1;mm=(w[:,BI['neck']]+w[:,BI['head']]>.5)&b;print(wer,'Hals neu r',[(round(t,1),np.median(rp[mm&(abs(tp-t)<.15)]).round(4)) for t in(-.2,0,.3,.6,.9)])
    ts=.50;k=hals&(abs(tq-ts)<.28);baum=cKDTree(np.stack([np.cos(aq[k]),np.sin(aq[k]),tq[k]*.6],1));d,i=baum.query(np.stack([np.cos(ap),np.sin(ap),np.clip(tp,ts-.2,ts+.2)*.6],1),k=4);g=1/(d+.02);rz=(rq[k][i]*g).sum(1)/g.sum(1)
    s=np.clip((tp-(-.55))/(ts-(-.55)),0,1);s=s*s*(3-2*s);s*=mm|((w[:,[BI[x] for x in('upperChest','leftShoulder','rightShoulder')]].sum(1)>.3)&(rp<.09)&b);v=P-nk;t=v@ax;r=v-np.outer(t,ax);P=np.where((s>0)[:,None],nk+np.outer(t,ax)+r*(1+(rz/np.maximum(rp,1e-6)-1)*s)[:,None],P)
    # ----- schneiden
    tp,ap,rp=zyl(P);keepF=[j for j,f in enumerate(F) if all(tp[i]<ts or not mm[i] for i in f)];oben=[t for t in I if all(tq[i]>ts+.10 and hals[i] for i in t)];neu_t=[];neu_u=[]
    for j in keepF:
        f=F[j];u=FU[j];neu_t+=[(f[0],f[1],f[2]),(f[0],f[2],f[3])];neu_u+=[(u[0],u[1],u[2]),(u[0],u[2],u[3])]
    neu_t=np.array(neu_t);neu_u=np.array(neu_u);oben=np.array(oben);_,qi=weld(Q);ob=qi[oben];rep=np.zeros(qi.max()+1,int);rep[qi]=np.arange(len(qi))
    La=rand(neu_t);Lb=rand(ob);print(wer,'Raender neu',[len(l) for l in La[:4]],'alt',[len(l) for l in Lb[:4]])
    # Halsschleifen waehlen: jeweils die um die Halsachse
    um=lambda X:abs(np.unwrap(np.append(zyl(X)[1],zyl(X)[1][0]))[-1]-zyl(X)[1][0])>5
    la=[l for l in La if um(P[l])][0];lb=[l for l in Lb if um(Q[rep[l]])];lb=min(lb,key=lambda l:tq[rep[l]].mean());print(wer,'Halsschleifen',len(la),len(lb),'Hoehen',tp[la].mean().round(2),tq[rep[lb]].mean().round(2))
    A=np.array(la);B=rep[np.array(lb)];wa=zyl(P[A])[1];wb=zyl(Q[B])[1];A=A[np.argsort(wa)];B=B[np.argsort(wb)];wa=np.sort(wa);wb=np.sort(wb)
    return dict(P=P,w=w,U=U,nt=neu_t,nu=neu_u,Q=Q,QU=QU,Mo=Mo,ob=oben,A=A,B=B,wa=wa,wb=wb,T=T,RB=RB,RF=RF,qi=qi,nk=nk,ax=ax,hh=hh,D=D)
def fertig(wer):
    X=verbinde(wer);P,Q,A,B,wa,wb=[X[k] for k in('P','Q','A','B','wa','wb')];nP=len(P);R=np.concatenate([P,Q]);W=np.concatenate([X['w'],X['Mo']])
    # Reissverschluss zwischen beiden Schleifen
    i=j=0;st=[];na,nb=len(A),len(B)
    while i<na or j<nb:
        a0,b0=A[i%na],nP+B[j%nb];wi=wa[(i+1)%na]+(2*np.pi if i+1>=na else 0);wj=wb[(j+1)%nb]+(2*np.pi if j+1>=nb else 0)
        if j>=nb or(i<na and wi<=wj):st.append((a0,b0,A[(i+1)%na]));i+=1
        else:st.append((a0,b0,nP+B[(j+1)%nb]));j+=1
    st=np.array(st)
    # Umlaufsinn wie bei den Nachbarn
    N=np.cross(R[st[:,1]]-R[st[:,0]],R[st[:,2]]-R[st[:,0]]);c=R[st].mean(1);aus=c-X['nk'];aus-=np.outer(aus@X['ax'],X['ax'])
    if (np.einsum('ij,ij->i',N,aus)>0).mean()<.5:st=st[:,[0,2,1]]
    T3=np.concatenate([X['nt'],X['ob']+nP,st]);ri,qi=weld(Q);rep=np.concatenate([np.arange(nP),nP+ri]);inv=np.concatenate([np.arange(nP),nP+qi]);Rw=R[rep];Tw=inv[T3]
    # Naht glaetten: Lage und Gewichte
    F=[tuple(t) for t in Tw];L=nachbarn(F,len(Rw));v=Rw-X['nk'];t=v@X['ax']/X['hh'];hals_=(np.linalg.norm(v-np.outer(v@X['ax'],X['ax']),axis=1)<.075);m=np.clip(1-abs(t-.55)/.45,0,1)*hals_;m=(m*m*(3-2*m))[:,None];Ww=W[rep]
    for _ in range(10):Rw=Rw+.5*m*(L@Rw-Rw)
    for _ in range(14):Ww=Ww+.6*m*(L@Ww-Ww)
    # Gewichte beruhigen: Haende kaum, sonst kraeftig
    ha=Ww[:,[i for i,b in enumerate(HB) if any(k in b for k in('Hand','Thumb','Index','Middle','Ring','Little'))]].sum(1);zf=Ww[:,[i for i,b in enumerate(HB) if 'Toes' in b]].sum(1);kr=((1-.92*np.clip(ha*1.5,0,1))*(1-.6*np.clip(zf,0,1)))[:,None]
    for _ in range(12):Ww=Ww+.5*kr*(L@Ww-Ww)
    # Brust und Schritt: wie unter Stoff, ohne Einzelheiten
    if True:
        ni=X['T'][BI['upperChest']][1];bx=X['D']['P'];z=(Rw[:,2]>.03)&(abs(Rw[:,1]-ni+.0)<.13)&(Ww[:,[BI[b] for b in ARM]].sum(1)<.4);k=Rw[z];s=[]
        for sd in(1,-1):q=z&(Rw[:,0]*sd>.03);sp=np.where(q)[0][np.argmax(Rw[q][:,2])];s.append(Rw[sp]);
        ma=np.zeros(len(Rw))
        for sp in s:d=np.linalg.norm(Rw-sp,axis=1);ma=np.maximum(ma,np.exp(-(d/.040)**2)*(Rw[:,2]>.02))
        cr={'f':.862+X['T'][BI['leftUpperLeg']][1]*(1-1/1.045),'m':.925+X['T'][BI['leftUpperLeg']][1]*(1-1/1.03)}[wer];ma=np.maximum(ma,np.exp(-((Rw[:,1]-cr)/.055)**2-(Rw[:,0]/.05)**2));ma=ma[:,None]
        for _ in range(30 if wer=='f' else 18):Rw=Rw+.6*ma*(L@Rw-Rw)
        # Woelbung neu aufspannen: ruhige runde Form aus dem Umfeld, ganz ohne Einzelheiten (wie bei einer Schaufensterpuppe)
        from scipy.sparse import coo_matrix,diags
        from scipy.sparse.linalg import spsolve
        ra,ho=(.043,.0165) if wer=='f' else (.034,.004);E=np.concatenate([Tw[:,[0,1]],Tw[:,[1,2]],Tw[:,[2,0]]]);E=np.concatenate([E,E[:,::-1]]);n_=len(Rw)
        for sd in(1,-1):
            q=z&(Rw[:,0]*sd>.045)&(Rw[:,1]>ni-.075);sp=Rw[np.where(q)[0][np.argmax(Rw[q][:,2])]].copy();d=np.linalg.norm(Rw-sp,axis=1);inn=(d<ra)&(Rw[:,2]>.0)&(Ww[:,[BI[b] for b in ARM]].sum(1)<.5)&np.isin(np.arange(n_),np.unique(Tw));le=np.linalg.norm(Rw[E[:,0]]-Rw[E[:,1]],axis=1);A=coo_matrix((1/np.maximum(le,.002),(E[:,0],E[:,1])),shape=(n_,n_)).tocsr();G=(diags(np.asarray(A.sum(1)).ravel())-A).tocsr();i=np.where(inn)[0];o=np.where(~inn)[0];Rw[i]=np.stack([spsolve(G[i][:,i].tocsc(),-(G[i][:,o]@Rw[o])[:,k]) for k in range(3)],1)
            c=Rw[i].mean(0);r=np.linalg.norm(Rw[i]-c,axis=1);b=np.clip(1-(r/(ra*1.02))**2,0,1)**1.25;ri=np.array([sd*.22,.0,.975]);Rw[i]+=np.outer(b*ho,ri)
        for _ in range(3):Rw=Rw+.5*ma*(L@Rw-Rw)
        print(wer,'geglaettet',[tuple(q.round(3)) for q in s],'Schritt',round(cr,3))
    # Beine: Innenseiten beruehren sich nie, sonst wuerden sie spaeter verschweisst
    sl=Ww[:,[i for i,b in enumerate(HB) if b.startswith('left') and ('Leg' in b or 'Foot' in b or 'Toes' in b)]].sum(1);sr=Ww[:,[i for i,b in enumerate(HB) if b.startswith('right') and ('Leg' in b or 'Foot' in b or 'Toes' in b)]].sum(1);q=(sl>.5)&(Rw[:,0]<.0012);Rw[q,0]=.0012;q=(sr>.5)&(Rw[:,0]>-.0012);Rw[q,0]=-.0012;print(wer,'Innenseiten',((sl>.5)&(sr>.05)).sum(),((sr>.5)&(sl>.05)).sum())
    Ww=np.maximum(Ww,0);Ww/=np.maximum(Ww.sum(1,keepdims=True),1e-9);np.savez(O+wer+'2_roh.npz',P=Rw,W=Ww,Tp=Tw,nt=len(X['nt']),no=len(X['ob']),nu=X['nu'],U=X['U'],QU=X['QU'],ob=X['ob'],T=X['T'],RB=inv[nP+X['RB']],RF=X['RF'],inv=inv,nP=nP,st=len(st))
    print(wer,'Punkte',len(np.unique(Tw)),'Dreiecke',len(Tw),'offene Raender',[len(l) for l in rand(Tw)[:4]])
if __name__=='__main__':
    for w in(sys.argv[1:] or 'fm'):fertig(w)
