import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from passen import *
for w,Z in(('f',[('macrodetails/universal-female-young-averagemuscle-averageweight',1),('macrodetails/asian-female-young',.5),('macrodetails/caucasian-female-young',.5),('macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions',1)]),('m',[('macrodetails/universal-male-young-averagemuscle-averageweight',.5),('macrodetails/universal-male-young-maxmuscle-averageweight',.5),('macrodetails/asian-male-young',.5),('macrodetails/caucasian-male-young',.5),('macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions',1)])):
    K=Koerper(w,Z);Pa,Ma=alt(w);print(w)
    for b in('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','IndexProximal','IndexDistal','ThumbIntermediate'):
        n='left'+b;i=BI[n]
        eT=K.T[BI[KIND[n]]] if n in KIND else K.T[i]+(K.T[i]-K.T[PAR[i]]);eq=K.q[BI[KIND[n]]] if n in KIND else K.ende[n]
        a=profil(Pa,Ma,K.T,n,eT)[1];c=profil(K.V,K.w,K.q,n,eq)[1];s=np.linalg.norm(eT-K.T[i])/np.linalg.norm(eq-K.q[i]);print(b.ljust(18),'Laenge %.3f'%s,'alt',(a*1000).round(0),'neu',(c*1000).round(0),'Verh',(a/c).round(2))
    body=sorted({i for f,g in zip(K.F,K.G) if g=='body' for i in f});V=K.V[body];iA=[BI[b] for b in ARM]
    a=K.w[body][:,iA].sum(1)<.3
    for y in np.arange(-.10,.56,.05):
        z=a&(abs(V[:,1]-y)<.012);p=V[z];print('y %.2f'%y,'halbe Breite %.3f'%np.percentile(abs(p[:,0]),98),'vorn %.3f hinten %.3f'%(np.percentile(p[abs(p[:,0])<.05][:,2],98),np.percentile(p[abs(p[:,0])<.05][:,2],2)),'x am weitesten vorn %.3f'%abs(p[np.argmax(p[:,2])][0]))
