"""Hautbild fuer den neuen Koerper: Umgebungsverdeckung, warme Gelenke, Fingernaegel. ../bl/bin/python haut.py f"""
import sys,numpy as np;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell');sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/work')
from koerper import *
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
from daten import splat,ZIEL,B
from passen import nachbarn
O=S0+'pro/modell/zw/'
def gs(d,r):return np.exp(-(d/r)**2)
def mache(wer):
    D=np.load(O+wer+'2_fein.npz');P=D['P'];N=D['N'];T=D['T'];Q=D['Q'];uv=D['uv'];W=D['W'];J=np.array(json.load(open(O+wer+'2_man.json'))['man']['joint'])
    b=BVHTree.FromPolygons(P.tolist(),T.tolist());rng=np.random.default_rng(1);g_=np.arange(72)+.5;ph=np.arccos(1-2*g_/72);th=np.pi*(1+5**.5)*g_;u=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1);n=len(P);ao=np.ones(n);sch=np.unique(T)[::2]
    for i in sch:
        d=u*np.sign(u@N[i])[:,None];d=d+N[i]*.35;p=Vector(P[i]+N[i]*.0025);h=0
        for q in d:
            r=b.ray_cast(p,Vector(q),.16)
            if r[0] is not None:h+=1-r[3]/.16
        ao[i]=1-h/len(d)
    k=cKDTree(P[sch]);_,j=k.query(P,k=5);ao=ao[sch][j].mean(1);LG=nachbarn([tuple(t_) for t_ in T],n)
    for _ in range(14):ao=ao+.6*(LG@ao-ao)
    C=np.ones((n,3));C*=1-(1-np.array([.90,.72,.70]))*(np.clip((1-ao)*1.35,0,1)[:,None]**1.15)
    def warm(p,r,f,g=None):
        nonlocal C
        m=gs(np.linalg.norm(P-p,axis=1),r)*(1 if g is None else np.clip(N@einh(np.array(g))*.7+.45,0,1));C*=1-(1-np.array(f))*m[:,None]
    rot=(1,.885,.855)
    for s,z in(('left',1),('right',-1)):
        g=lambda b_:J[BI[s+b_]];warm(g('LowerLeg')+[0,.012,.045],.042,rot,(0,0,1));warm(g('LowerArm')+[0,.01,-.035],.034,rot,(0,0,-1));warm(g('UpperArm')+[z*.02,.05,0],.045,(1,.94,.92));warm(g('Foot')+[0,-.07,-.04],.04,rot);warm(g('Foot')+[z*.03,0,0],.025,(1,.93,.91))
        for f in FI:
            for x,r in(('Proximal',.012),('Intermediate',.0085),('Distal',.0075)):warm(g(f+x)+[0,.007,0],r,(1,.90,.875),(0,1,0))
            a=g(f+'Distal')-g(f+'Intermediate');l=np.linalg.norm(a);a=a/l;m=W[:,BI[s+f+'Distal']]>.4;t=(P-g(f+'Distal'))@a;L=t[m].max();sp=g(f+'Distal')+a*L*.75;warm(sp,.011,(1,.86,.84))
            # Nagel: oben auf dem letzten Glied
            quer=einh(np.cross(a,[0,1,0]));ob=np.cross(quer,a);ob=ob if ob[1]>0 else -ob
            if f=='Thumb':
                # Der Daumennagel schaut dahin, wo das letzte Glied am flachsten und breitesten ist
                q=m&(t>L*.35)&(t<L*.9);X=P[q]-P[q].mean(0);X=X-np.outer(X@a,a);w,V=np.linalg.eigh(X.T@X);ob=V[:,1];ob=ob*np.sign(ob@np.array([0,1,.4]));quer=np.cross(ob,a)
            mitte=(P[m]@quer).mean();x=(P@quer-mitte);R=np.ptp((P[m&(t>L*.3)&(t<L*.8)]@quer))/2;y=(t-L*.60)/(L*.37);e=(abs(x)/(R*.70))**3+abs(y)**3;h=N@ob;nag=np.clip((1.08-e)*6,0,1)*np.clip((h-.42)*5,0,1)*m;spitze=np.clip((y-.62)*8,0,1);C=C*(1-nag[:,None])+nag[:,None]*(np.array([1.0,.875,.875])*(1-spitze[:,None])+np.array([1.02,.965,.95])*spitze[:,None]);rd=np.exp(-((e-1.12)/.20)**2)*np.clip((h-.30)*4,0,1)*m;C*=1-(1-np.array([.90,.70,.68]))*rd[:,None]*.75
    # Hals und Kopfteil: Farben des Kopfnetzes uebernehmen
    Ce=np.zeros((len(uv),3));Ce[Q.ravel()]=C[T.ravel()];Y,m=splat(uv,Q,Ce,7);old=np.asarray(Image.open(S0+'app/data/'+wer+'_skin.webp').convert('RGB')).astype(float)/255;yy,xx=np.mgrid[0:B,0:B]/B;qx=(xx-.785)/.41+.24;qy=(yy-.03)/.41;k=(xx>.782)&(yy<.46);ix=np.clip((qx*1024).astype(int),0,1023);iy=np.clip((qy*1024).astype(int),0,1023);a=old[iy,ix];Y[k]=a[k]
    Y=np.stack([gaussian_filter(Y[:,:,c],.8) for c in range(3)],2);Image.fromarray((np.clip(Y/1.02,0,1)*255+.5).astype(np.uint8)).save(ZIEL+wer+'2_skin.webp',quality=93,method=6);Image.new('RGB',(8,8),(0,0,0)).save(ZIEL+wer+'2_vein.webp');print(wer,'Haut fertig, Verdeckung',np.percentile(ao,[1,10,50]).round(2))
for w in(sys.argv[1:] or 'fm'):mache(w)
