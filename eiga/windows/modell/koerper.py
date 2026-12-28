"""Neuer Koerper: MakeHuman-Grundnetz (CC0) auf das Skelett der Figuren setzen.
Kern: Die Vorlage steht mit gesenkten Armen (A-Haltung). Gesucht ist eine Ruhepose mit waagerechten Armen, die beim Senken der Arme genau die natuerliche Schulter ergibt -> Skinning rueckwaerts rechnen."""
import sys,json,numpy as np;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
import mh
S0='/tmp/claude-0/s/361816611995/scratchpad/'
man=json.load(open(S0+'app/data/manifest.json'))
HB=man['f']['bones'];PAR=man['f']['parent'];BI={b:i for i,b in enumerate(HB)}
FI={'Thumb':1,'Index':2,'Middle':3,'Ring':4,'Little':5}
def zuordnung(n):
    """MakeHuman-Knochen -> unser Knochen"""
    s='left' if n.endswith('.L') else 'right' if n.endswith('.R') else '';b=n[:-2] if s else n
    if b in('root','pelvis'):return 'hips'
    if b=='spine05':return 'spine'
    if b=='spine04':return 'spine'
    if b=='spine03':return 'chest'
    if b in('spine02','breast'):return 'upperChest'
    if b=='spine01':return 'upperChest'
    if b.startswith('neck'):return 'neck'
    if b in('clavicle','shoulder01'):return s+'Shoulder'
    if b.startswith('upperarm'):return s+'UpperArm'
    if b.startswith('lowerarm'):return s+'LowerArm'
    if b=='wrist' or b.startswith('metacarpal'):return s+'Hand'
    if b.startswith('finger'):
        f,k=b[6:].split('-');return s+[x for x,i in FI.items() if i==int(f)][0]+['Proximal','Intermediate','Distal'][int(k)-1]
    if b.startswith('upperleg'):return s+'UpperLeg'
    if b.startswith('lowerleg'):return s+'LowerLeg'
    if b=='foot':return s+'Foot'
    if b.startswith('toe'):return s+'Toes'
    return 'head'
def einh(v):return v/max(np.linalg.norm(v),1e-9)
def rahmen(a,s):
    a=einh(a);s=einh(s-a*np.dot(s,a));return np.stack([a,s,np.cross(a,s)],1)
class Koerper:
    def __init__(K,wer,ziele):
        K.wer=wer;V,U,F,FU,G=mh.netz();V=mh.forme(V,ziele);S,W=mh.skelett();K.V=V;K.U=U;K.F=F;K.FU=FU;K.G=G
        J=lambda k:V[S['joints'][k]].mean(0);K.J=J;B=S['bones'];n=len(V);w=np.zeros((n,len(HB)))
        for b,L in W['weights'].items():
            if b not in B:continue
            z=BI[zuordnung(b)]
            for i,g in L:w[int(i),z]+=g
        s=w.sum(1,keepdims=True);w=np.where(s>0,w/np.maximum(s,1e-9),0);K.w=w
        T=np.array(man[wer]['joint']);K.T=T
        # Gelenke der Vorlage
        q=np.zeros((len(HB),3));H=lambda b:J(b+'____head');E=lambda b:J(b+'____tail')
        q[BI['hips']]=(H('upperleg01.L')+H('upperleg01.R'))/2+[0,.02,0];q[BI['spine']]=H('spine04');q[BI['chest']]=H('spine03');q[BI['upperChest']]=H('spine01');q[BI['neck']]=H('neck01');q[BI['head']]=H('head');q[BI['leftEye']]=H('eye.L');q[BI['rightEye']]=H('eye.R')
        for s_,m in(('left','.L'),('right','.R')):
            for a,b in(('Shoulder','clavicle'),('UpperArm','upperarm01'),('LowerArm','lowerarm01'),('Hand','wrist'),('UpperLeg','upperleg01'),('LowerLeg','lowerleg01'),('Foot','foot')):q[BI[s_+a]]=H(b+m)
            q[BI[s_+'Toes']]=(H('toe2-1'+m)+H('toe3-1'+m))/2
            for f,i in FI.items():
                for k,x in enumerate(('Proximal','Intermediate','Distal')):q[BI[s_+f+x]]=H(f'finger{i}-{k+1}{m}')
        K.q=q;K.ende={}
        for s_,m in(('left','.L'),('right','.R')):
            for f,i in FI.items():K.ende[s_+f+'Distal']=E(f'finger{i}-3{m}')
            K.ende[s_+'Toes']=(E('toe2-3'+m)+E('toe3-3'+m))/2
def info(K):
    q=K.q;T=K.T
    for b in HB[:31]:print(b.ljust(24),q[BI[b]].round(3),T[BI[b]].round(3))
if __name__=='__main__':
    K=Koerper('f',[('macrodetails/universal-female-young-averagemuscle-averageweight',1),('macrodetails/asian-female-young',.5),('macrodetails/caucasian-female-young',.5),('macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions',1)])
    info(K);b=K.G=='body';I=sorted({i for f,g in zip(K.F,b) if g for i in f});V=K.V[I];print('Hoehe',V[:,1].min(),V[:,1].max(),'Kopf',V[:,1].max()-K.q[BI['head']][1])
