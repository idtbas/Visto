"""Schritt 1: neuen Koerper auf Skelett und Schlankheit der Figuren bringen -> zw/<wer>2_koerper.npz (Vierecke, Ruhepose, Gewichte)."""
import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from koerper import *
from collections import defaultdict
O=S0+'pro/modell/zw/'
def alt(w):
    P=np.fromfile(O+w+'_P.bin',np.float32).reshape(-1,3).astype(float);J=np.fromfile(O+w+'_J.bin',np.uint8).reshape(-1,4);W=np.fromfile(O+w+'_W.bin',np.uint8).reshape(-1,4)/255.
    M=np.zeros((len(P),len(HB)));np.add.at(M,(np.arange(len(P))[:,None],J),W);return P,M
KIND={}
for s in('left','right'):
    KIND.update({s+'Shoulder':s+'UpperArm',s+'UpperArm':s+'LowerArm',s+'LowerArm':s+'Hand',s+'Hand':s+'MiddleProximal',s+'UpperLeg':s+'LowerLeg',s+'LowerLeg':s+'Foot',s+'Foot':s+'Toes'})
    for f in FI:KIND.update({s+f+'Proximal':s+f+'Intermediate',s+f+'Intermediate':s+f+'Distal'})
ARM=[b for b in HB if any(k in b for k in('Shoulder','UpperArm','LowerArm','Hand','Thumb','Index','Middle','Ring','Little'))];BEIN=[b for b in HB if any(k in b for k in('UpperLeg','LowerLeg','Foot','Toes'))]
def nachbarn(F,n):
    """Laplace-Mittel ueber Kanten als Listen"""
    from scipy.sparse import coo_matrix
    a=[];b=[]
    for f in F:
        for i in range(len(f)):a+=[f[i],f[(i+1)%len(f)]];b+=[f[(i+1)%len(f)],f[i]]
    A=coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)).tocsr();A.data[:]=1;d=np.asarray(A.sum(1)).ravel();from scipy.sparse import diags
    return diags(1/np.maximum(d,1))@A
def profil(P,M,T,b,ende,nb=9):
    """mittlerer Abstand von der Knochenachse, je Abschnitt"""
    i=BI[b];a=T[i];e=ende;l=np.linalg.norm(e-a);d=(e-a)/l;m=M[:,i]>.6;v=P[m]-a;t=v@d/l;r=np.linalg.norm(v-np.outer(v@d,d),axis=1);k=np.linspace(0,1,nb);o=np.full(nb,np.nan)
    for j,x in enumerate(k):
        q=abs(t-x)<.09
        if q.sum()>5:o[j]=np.median(r[q])
    g=~np.isnan(o);return k,np.interp(k,k[g],o[g])
def baue(wer,ziele,stil):
    K=Koerper(wer,ziele);V=K.V.copy();w=K.w;q=K.q.copy();T=K.T.copy()
    # ----- eigene Proportionen: laengere Beine, etwas breitere Schultern
    L=stil['bein'];hy=T[BI['leftUpperLeg']][1];neu=T.copy();dy=hy*(L-1);u=T[:,1]<=hy+1e-6;neu[u,1]=T[u,1]*L;neu[~u,1]+=dy
    for s,z in(('left',1),('right',-1)):
        for b in ARM:
            if b.startswith(s) and 'Shoulder' not in b:neu[BI[b],0]+=z*stil['schulter']
    neu[BI['neck']:BI['head'],1]+=0;neu[[BI['head'],BI['leftEye'],BI['rightEye']],1]+=stil['hals'];To=T;T=neu;K.T=T
    body=sorted({i for f,g in zip(K.F,K.G) if g=='body' for i in f});F=[f for f,g in zip(K.F,K.G) if g=='body'];FU=[f for f,g in zip(K.FU,K.G) if g=='body']
    # ----- Unterarm: Drehung der Hand gleichmaessig ueber den Unterarm verteilen
    fr={};frT={}
    for s,z in(('left',1),('right',-1)):
        g=lambda b:q[BI[s+b]];h=einh(np.cross(g('LowerArm')-g('UpperArm'),g('Hand')-g('LowerArm')));quer=einh(g('LittleProximal')-g('IndexProximal'));a=einh(g('Hand')-g('LowerArm'))
        # Winkel zwischen Ellenbogenachse und Handflaeche um die Unterarmachse; Soll in der Ruhepose: Achse -y, quer -z
        hp=einh(h-a*(h@a));qp=einh(quer-a*(quer@a));ist=np.arctan2(np.cross(hp,qp)@a,hp@qp);aT=np.array([z,0,0.]);hT=np.array([0,-z,0.]);qT=np.array([0,0,-1.]);soll=np.arctan2(np.cross(hT,qT)@aT,hT@qT);phi=(soll-ist+np.pi)%(2*np.pi)-np.pi
        print(wer,s,'Unterarmdrehung',np.degrees(phi).round(1))
        l=np.linalg.norm(g('Hand')-g('LowerArm'));o=g('LowerArm');hand=[BI[b] for b in ARM if b.startswith(s) and('Hand' in b or any(f in b for f in FI))];mh_=w[:,hand].sum(1);mu=w[:,BI[s+'LowerArm']];t=np.clip((V-o)@a/l,0,1);k=np.clip(mu*t+mh_,0,1)*phi
        def dreh(P,k):
            v=P-o;c=np.cos(k)[:,None];sn=np.sin(k)[:,None];return o+v*c+np.cross(a,v)*sn+np.outer(v@a,a)*(1-c)
        V=dreh(V,k)
        for b in ARM:
            if b.startswith(s) and BI[b] in hand and b!=s+'Hand':q[BI[b]]=dreh(q[BI[b]][None],np.array([phi]))[0]
        for e in list(K.ende):
            if e.startswith(s) and 'Toes' not in e:K.ende[e]=dreh(K.ende[e][None],np.array([phi]))[0]
        quer=einh(g('LittleProximal')-g('IndexProximal'));qTT=einh(T[BI[s+'LittleProximal']]-T[BI[s+'IndexProximal']])
        for b in ARM+BEIN:
            if not b.startswith(s):continue
            i=BI[b];src=(q[BI[KIND[b]]] if b in KIND else K.ende[b])-q[i]
            if b in KIND:dst=T[BI[KIND[b]]]-T[i]
            else:p=HB[PAR[i]];dst=(T[i]-T[PAR[i]]);dst=einh(dst)*np.linalg.norm(src)*(np.linalg.norm(T[i]-T[PAR[i]])/max(np.linalg.norm(q[i]-q[PAR[i]]),1e-6)) if 'Toes' not in b else np.array([0,-.004,.045])
            arm=b in ARM;x=np.array([1.,0,0]);ob=arm and any(k in b for k in('Shoulder','UpperArm','LowerArm'));ss_=h if ob else quer if arm else x;st=hT if ob else qTT if arm else x
            if 'Shoulder' in b:ss_=st=np.array([0,0,1.])
            fr[b]=(rahmen(src,ss_),np.linalg.norm(src));frT[b]=(rahmen(dst,st),np.linalg.norm(dst))
    # ----- Rumpf: Hoehen ueber Gelenke, Breite und Tiefe nach dem Mass der Figuren
    Pa,Ma=alt(wer);iA=[BI[b] for b in ARM];iB=[BI[b] for b in BEIN];iH=[BI[b] for b in('head','leftEye','rightEye')]
    ys=[q[BI[b]][1] for b in('leftUpperLeg','hips','spine','chest','upperChest','neck','head')];yt=[T[BI[b]][1] for b in('leftUpperLeg','hips','spine','chest','upperChest','neck','head')];st=stil['stuetzen'];ys=np.array([st[0][0]*1.]+[a for a,_ in st[1:]]);yt=np.array([b for _,b in st])
    hoch=lambda y:np.where(y<ys[0],yt[0]+(y-ys[0])*(yt[1]-yt[0])/(ys[1]-ys[0]),np.where(y>ys[-1],yt[-1]+(y-ys[-1])*.72,np.interp(y,ys,yt)))
    rA=w[:,iA].sum(1);rB=w[:,iB].sum(1);rH=w[:,iH].sum(1);bm=np.zeros(len(V),bool);bm[body]=True
    R=V.copy();R[:,1]=hoch(V[:,1]);aA=Ma[:,iA].sum(1);aB=Ma[:,iB].sum(1);aH=Ma[:,iH].sum(1);ho=lambda y:np.where(y>hy,y+dy,y*L);Pa=Pa.copy();Pa[:,1]=ho(Pa[:,1])
    Y=np.linspace(T[BI['leftUpperLeg']][1]-.09,T[BI['neck']][1]+.01,46)
    def masse(P,m):
        o=[]
        for y in Y:
            z=m&(abs(P[:,1]-y)<.012);p=P[z]
            if len(p)<8:o.append([np.nan]*3);continue
            c=p[abs(p[:,0])<.055];c=c if len(c)>4 else p;o.append([np.percentile(abs(p[:,0]),97),np.percentile(c[:,2],97),np.percentile(c[:,2],3)])
        o=np.array(o)
        for k in range(3):g=~np.isnan(o[:,k]);o[:,k]=np.interp(Y,Y[g],o[g,k])
        from scipy.ndimage import gaussian_filter1d
        return gaussian_filter1d(o,1.6,axis=0)
    mo=masse(Pa,(aA<.35)&(aH<.3));mn=masse(R,bm&(rA<.35)&(rH<.3));k=stil['rumpf'](Y,T);fx=mo[:,0]/mn[:,0]*k;zo=(mo[:,1]+mo[:,2])/2;zn=(mn[:,1]+mn[:,2])/2;fv=(mo[:,1]-zo)/(mn[:,1]-zn);fh=(zo-mo[:,2])/(zn-mn[:,2])
    print(wer,'Rumpf Breite',np.round(fx[::6],2),'vorn',np.round(fv[::6],2),'hinten',np.round(fh[::6],2))
    y=R[:,1];X=np.interp(y,Y,fx);zz=R[:,2]-np.interp(y,Y,zn);v_=1/(1+np.exp(-zz/.008));R[:,0]*=X;R[:,2]=np.interp(y,Y,zo)+zz*(v_*np.interp(y,Y,fv)+(1-v_)*np.interp(y,Y,fh))
    # ----- Gliedmassen: Laenge exakt, Dicke nach Profil
    pA=T.copy();RA={b:np.eye(3) for b in HB}
    for b in HB:
        i=BI[b];p=PAR[i]
        if p>=0:pA[i]=pA[p]+RA[HB[p]]@(T[i]-T[p])
        if b in fr:RA[b]=fr[b][0]@frT[b][0].T
        elif p>=0:RA[b]=RA[HB[p]] if HB[p] in fr else np.eye(3)
    X=np.zeros_like(V);ge=np.zeros(len(V))
    for b in HB:
        i=BI[b];g=w[:,i]
        if b not in fr:X+=R*g[:,None];ge+=g;continue
        (Q,ls),(QT,lt)=fr[b],frT[b];v=(V-q[i])@Q;t=v[:,0]/ls;kl=lt/ls;rk=stil['dicke'](b,np.clip(t,-.1,1.1),wer)
        if any(f in b for f in FI) or 'Hand' in b:rk=rk*np.ones(len(V))
        v=np.stack([v[:,0]*kl,v[:,1]*rk,v[:,2]*rk],1);X+=(v@Q.T+pA[i])*g[:,None];ge+=g
    X[ge<.5]=R[ge<.5]
    # ----- zurueck in die Ruhepose: umgekehrtes Skinning, danach stimmt die Schulter bei gesenkten Armen genau
    M=np.zeros((len(V),3,4))
    for b in HB:
        i=BI[b];A=np.zeros((3,4));A[:,:3]=RA[b];A[:,3]=pA[i]-RA[b]@T[i];M+=w[:,i][:,None,None]*A
    M[ge<.5,:,:3]=np.eye(3);A=np.linalg.solve(M[:,:,:3],(X-M[:,:,3])[:,:,None])[:,:,0]
    return dict(P=A,A=X,w=w,F=F,FU=FU,U=K.U,T=T,To=To,body=np.array(body),pA=pA,RA=np.array([RA[b] for b in HB]),Pa=Pa,Ma=Ma,q=q,V=K.V)
