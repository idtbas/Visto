import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from passen import *
I_=lambda t,k,v:np.interp(t,k,v)
DICKE={'f':{'Shoulder':([0,1],[.86,.88]),'UpperArm':([0,.3,.6,1],[.88,.79,.77,.80]),'LowerArm':([0,.3,.7,1],[.80,.86,.88,.93]),'Hand':([0,1],[.92,.90]),'UpperLeg':([0,.3,.7,1],[.88,.86,.80,.755]),'LowerLeg':([0,.3,.7,1],[.755,.86,.80,.80]),'Foot':([0,1],[.82,.86]),'Toes':([0,1],[.86,.86]),'F':([0,1],[.94,.88])},
 'm':{'Shoulder':([0,1],[.84,.86]),'UpperArm':([0,.3,.6,1],[.84,.76,.75,.80]),'LowerArm':([0,.3,.7,1],[.82,.88,.90,.93]),'Hand':([0,1],[.92,.92]),'UpperLeg':([0,.3,.7,1],[.88,.78,.72,.74]),'LowerLeg':([0,.3,.7,1],[.74,.78,.78,.82]),'Foot':([0,1],[.84,.88]),'Toes':([0,1],[.88,.88]),'F':([0,1],[.94,.90])}}
def dicke(b,t,wer):
    n=b.replace('left','').replace('right','');k=n if n in DICKE[wer] else 'F';return I_(t,*DICKE[wer][k])
Z={'f':[('macrodetails/universal-female-young-averagemuscle-averageweight',1),('macrodetails/asian-female-young',.5),('macrodetails/caucasian-female-young',.5),('macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions',1)],
 'm':[('macrodetails/universal-male-young-averagemuscle-averageweight',.45),('macrodetails/universal-male-young-maxmuscle-averageweight',.55),('macrodetails/asian-male-young',.5),('macrodetails/caucasian-male-young',.5),('macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions',1)]}
STIL={'f':dict(bein=1.045,schulter=.006,hals=.006,rumpf=lambda y,T:np.ones(len(y)),dicke=dicke),'m':dict(bein=1.03,schulter=.008,hals=.004,rumpf=lambda y,T:np.ones(len(y)),dicke=dicke)}
LM={'f':dict(cr=.862,ta=1.045,ni=1.195,sh=1.307,ne=1.360,ko=1.432),'m':dict(cr=.925,ta=1.115,ni=1.285,sh=1.412,ne=1.465,ko=1.545)}
def stuetzen(wer):
    K=Koerper(wer,Z[wer]);body=sorted({i for f,g in zip(K.F,K.G) if g=='body' for i in f});V=K.V[body];w=K.w[body];q=K.q;a=w[:,[BI[b] for b in ARM]].sum(1)<.3
    cr=V[(abs(V[:,0])<.004)&(V[:,1]<.1)&(V[:,1]>-.3)][:,1].min();Y=np.arange(.08,.36,.01);B=[np.percentile(abs(V[a&(abs(V[:,1]-y)<.008)][:,0]),98) for y in Y];ta=Y[int(np.argmin(B))];Y2=np.arange(ta+.06,ta+.24,.005);C=[np.percentile(V[a&(abs(V[:,1]-y)<.008)&(abs(V[:,0])>.04)][:,2],99) for y in Y2];ni=Y2[int(np.argmax(C))]
    L=LM[wer];dy=K.T[BI['leftUpperLeg']][1]*(STIL[wer]['bein']-1);r=[(cr,L['cr']+dy),(ta,L['ta']+dy),(ni,L['ni']+dy),(q[BI['leftUpperArm']][1],K.T[BI['leftUpperArm']][1]+dy),(q[BI['neck']][1],K.T[BI['neck']][1]+.012+dy),(q[BI['head']][1],K.T[BI['head']][1]+STIL[wer]['hals']+dy)];print(wer,'Stuetzen',[(round(a,3),round(b,3)) for a,b in r]);return r
if __name__=='__main__':
    for w in(sys.argv[1:] or 'fm'):
        s=dict(STIL[w]);s['stuetzen']=stuetzen(w);D=baue(w,Z[w],s);P=D['P'];b=D['body'];print(w,'Ruhepose',P[b].min(0).round(3),P[b].max(0).round(3));Pa=D['Pa'];print('alt',Pa.min(0).round(3),Pa.max(0).round(3))
        np.savez(O+w+'2.npz',P=P,A=D['A'],w=D['w'],U=D['U'],T=D['T'],body=b,pA=D['pA'],RA=D['RA'],Pa=Pa,Ma=D['Ma'],F=np.array(D['F']),FU=np.array(D['FU']))
