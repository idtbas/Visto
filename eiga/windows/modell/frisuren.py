"""Alle Frisuren. python3 -I frisuren.py [name ...]"""
import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from haar import *
K={}
def neuF(wer,seed):
    if wer not in K:K[wer]=Kopf(wer)
    F=Frisur(K[wer],wer,seed);kappe(F);return F
def pony_fransen(F,n=15,y=.088,seite=.0,breite=.0175,w=66,streu=.008,spitz=2.2):
    for i,a in enumerate(np.linspace(-w,w,n)):
        l=.5-.5*np.cos(i*2.4);bogen(F,a*.42+F.r.uniform(-3,3),.196-.012*abs(a)/w,a*1.04+seite*(8+10*l)+F.r.uniform(-3,3),y+l*.010-.034*(abs(a)/w)**3+F.r.uniform(-streu,streu)*.6,breite*F.r.uniform(.8,1.2),offm=.014+F.r.uniform(-.001,.003),off1=.009+F.r.uniform(0,.004),spitz=spitz,dicke=.3)
def pony_gerade(F,n=13,y=.084,w=60,breite=.0195):
    for i,a in enumerate(np.linspace(-w,w,n)):bogen(F,a*.40,.196-.010*abs(a)/w,a*1.0+F.r.uniform(-1,1),y-.010*(abs(a)/w)**4+F.r.uniform(-.0025,.0025),breite*F.r.uniform(.9,1.15),offm=.014+(i%2)*.0016,off1=.0095+(i%2)*.0016,stumpf=.80,dicke=.26)
    for a in(-38,-14,9,31):bogen(F,a*.4,.196,a*1.05+4,y-.004,.0065,offm=.0175,off1=.013,spitz=2.,dicke=.4)
def pony_vorhang(F,tx=0,y=.028,n=5,breite=.017,kurz=.0):
    for sd in(1,-1):
        for i in range(n+3):q=i/(n+2);bogen(F,sd*(5+q*22)+tx,.199-.006*q,sd*(50+q*22),y+.046*(1-q)**1.5+kurz+F.r.uniform(-.004,.004),breite*(1.25-.3*q)*F.r.uniform(.9,1.12),off0=.007,offm=.023-.007*q,off1=.016+.008*(1-q),ease=1.15,spitz=2.6,dicke=.30,art='pony')
        for a,b,c in((7,30,.092),(5,38,.080)):bogen(F,sd*a+tx,.198,sd*b,c,.0055,offm=.022,off1=.011,ease=1.7,spitz=1.8)
def pony_seite(F,sd=1,tx=22,y=.066,n=10,breite=.020):
    for i in range(n):q=i/(n-1);bogen(F,-sd*(tx-2-q*5),.199-.006*q,sd*(-tx+18+q*88),y+.034*(1-q)**1.2-.010*q+F.r.uniform(-.004,.004),breite*F.r.uniform(.85,1.2),off0=.007,offm=.021-.003*q,off1=.010+.003*(i%2),ease=1.7,spitz=2.2,dicke=.33)
    for i in range(5):q=i/4;bogen(F,-sd*(tx+3+q*9),.198-.004*q,-sd*(tx+12+q*36),y+.018-.034*q,breite*.9,offm=.016,off1=.010,ease=1.5,spitz=2.3)
    for i in range(6):q=i/5;bogen(F,-sd*(tx-12)+sd*q*16,.192-.004*q,sd*(50+q*24),.124-.036*q,breite*1.2,off0=.006,offm=.012,off1=.008,ease=1.0,spitz=2.8,dicke=.24)
    bogen(F,-sd*(tx-1),.200,sd*8,.080,.006,offm=.024,off1=.014,spitz=1.8)
def seiten(F,y_ende=-.02,n=4,breite=.016,az=60,spitz=2.3,welle=None,off=.010):
    for sd in(1,-1):
        a=sd*(az+np.linspace(-9,11,n));p=F.K.bei(a,np.full(n,.158)+F.r.uniform(-.004,.004,n));p+=ein(p-C)*.006
        def feld(q,t):f=np.broadcast_to(UNT,q.shape).copy();k=st(.02,-.05,q[:,1])*st(-.24,-.15,q[:,1]);f[:,2]+=1.8*k*st(.088,.060,q[:,2]);f[:,0]-=.6*k*np.sign(q[:,0])*st(.070,.095,abs(q[:,0]));return f
        F.lege(F.lauf(p,feld(p,0),feld,.9,off+F.r.uniform(0,.003,n),ende=y_ende+F.r.uniform(-.012,.012,n)),breite*F.r.uniform(.8,1.15,n),.34,spitz,'seite',welle=welle)
def fein_(F,n=16,breite=.0042,ab=.6,weit=1.):
    """einzelne feine Haare ueber den grossen Straehnen"""
    q=[l for l in F.L if l['art'] in('deck','pony','seite','kurz')];
    for i in F.r.choice(len(q),min(n,len(q)),False):
        l=q[i];w=l['w'].copy();t=np.linspace(0,1,len(w))[:,None];aus=ein(w-np.array([0,.09,-.01]));w=w+aus*(.004+.005*t*weit)+F.r.uniform(-.010,.010,3)*t**1.5*weit;F.lege([w],breite*F.r.uniform(.7,1.3),.5,1.8,l['art'],welle=l['welle'])
def lang(name,seed,pony,tx=0.,y=-.36,welle=None,aussen=0,streu=.03,feder=(.36,0,.4),seite=-.045,off=.012,breite=.022,n=14):
    F=neuF('f',seed);deck(F,tx=tx,n=n,nw=15,y_ende=y,streu=streu,welle=welle,aussen=aussen,off=off,breite=breite);unter(F,n=24,y_ende=y+.02,streu=streu,welle=welle,breite=.026);seiten(F,seite,3,welle=welle);pony(F);fein_(F);baue(F,name,feder=feder)
def bob(name,seed,pony,y=-.030,tx=0.,innen=1,welle=None,streu=.007,breite=.020):
    F=neuF('f',seed);deck(F,tx=tx,n=14,nw=16,y_ende=y,streu=streu,off=.014,breite=breite,welle=welle,spitz=3.2);unter(F,n=26,y_ende=y+.006,streu=streu,off=.009,breite=.022,spitz=3.4,welle=welle)
    for l in F.L:
        w=l['w'];k=st(.03,y,w[:,1])[:,None];ri=ein(w*np.array([1,0,1]));l['w']=w-ri*k*.012*innen
    seiten(F,y-.012,3);pony(F);fein_(F,12);baue(F,name,feder=(.55,0,.42))
def kurz(name,seed,wer='m',laenge=(.085,.125),lift=.018,pony=None,n=(13,17,22),tx=.0,breite=.030,kamm=(0,0),ziel=None,unterteil=True,wild=.5,dicke=.24):
    """Kurzhaar: Reihen spitzer Buescheln, die sich ueberlappen"""
    F=neuF(wer,seed);r=F.r;KK=F.K;w0=KK.haut(np.array([[tx*.5,.205,-.035]])-C)[0]
    def reihe(m,e0,laenge,off,luft,br,az0=-180,az1=180,art='kurz'):
        a=np.radians(np.linspace(az0,az1,m,endpoint=az1-az0<359)+r.uniform(-7,7,m));d=np.stack([np.sin(a),np.zeros(m),np.cos(a)],1);p=KK.haut(ein(np.array([0,np.sin(e0),-.25*np.cos(e0)])+d*np.cos(e0)));p=np.where(p[:,1:2]>linie(np.degrees(np.arctan2(p[:,0],p[:,2])),wer)[:,None]+.004,p,KK.bei(np.degrees(a),linie(np.degrees(a),wer)+.010));p+=ein(p-C)*.004;zu=r.normal(0,wild*.5,m)
        def feld(q,t):
            f=ein(q-w0+d*.02);s=np.cross(ein(q-C),f);f=f+s*(zu*t**.7)[:,None]+np.array([kamm[0],0,kamm[1]]);f=ein(tangente(KK,q,f));g=(.25*st(.4,.9,t)+.55*st(.16,.04,q[:,1]))[:,None];return f*(1-g)+UNT*g
        F.lege(F.lauf(p,feld(p,np.zeros(m)),feld,laenge*r.uniform(.85,1.2,m),off,luft=luft*r.uniform(.3,1.2,m),traeg=.62),br*r.uniform(.8,1.2,m),dicke,1.75,art,wurzel=.7)
    l0,l1=laenge
    if unterteil:reihe(n[2],.10,l0*.62,.006,lift*.35,breite*.95,58,302);reihe(n[2]-2,.42,l0*.8,.008,lift*.5,breite,48,312)
    reihe(n[1],.80,l0,.011,lift*.8,breite*1.1);reihe(n[0],1.18,l1,.015,lift,breite*1.15);reihe(7,1.42,l1*.95,.019,lift*1.1,breite*1.1)
    if pony:pony(F)
    fein_(F,12,.0045,weit=.25);baue(F,name,feder=(.62,0,.45))
def pony_stachel(F,n=11,y=.076,sd=1,breite=.024,w=60,streu=.010,schwung=16):
    for i,a in enumerate(np.linspace(-w,w,n)):bogen(F,a*.45-sd*6,.186-.010*abs(a)/w,a*1.0+sd*schwung*F.r.uniform(.4,1.2),y+F.r.uniform(-streu,streu)-.012*(abs(a)/w)**2,breite*F.r.uniform(.8,1.25),offm=.018+F.r.uniform(-.002,.004),off1=.012+F.r.uniform(-.001,.006),spitz=1.8,dicke=.26,ease=1.7)
ALLE={}
def fr(f):ALLE[f.__name__.rstrip('_')]=f;return f
@fr
def hime():lang('hime',3,lambda F:pony_gerade(F),seite=.006,y=-.40,streu=.010)
@fr
def seide():lang('seide',5,lambda F:pony_fransen(F,seite=.4),y=-.42)
@fr
def wellen():lang('wellen',7,lambda F:pony_seite(F),tx=-.022,y=-.36,welle=(.014,.115,.06,.9),aussen=.15)
@fr
def romantik():lang('romantik',9,lambda F:pony_vorhang(F),y=-.42,welle=(.010,.150,.05,.7),aussen=.08)
@fr
def scheitel():lang('scheitel',11,lambda F:pony_vorhang(F,tx=-9,y=.004,n=5),tx=-.014,y=-.33,welle=(.018,.105,.05,1.),aussen=.22)
@fr
def mitte():lang('mitte',13,lambda F:pony_vorhang(F,y=-.012,n=5),y=-.40)
@fr
def bob_():bob('bob',15,lambda F:pony_fransen(F,seite=.2,y=.090))
@fr
def lob():bob('lob',17,lambda F:pony_vorhang(F,y=.016),y=-.075,innen=.4,welle=(.006,.12,.04,.7),streu=.012)
@fr
def wolf():
    kurz('wolf',19,'f',(.110,.140),.004,lambda F:(pony_fransen(F,y=.080,streu=.014,w=56),seiten(F,-.035,3,.013),unter(F,30,y_ende=-.058,streu=.018,breite=.028,luft=.010,spitz=1.9),unter(F,24,y_ende=-.028,streu=.014,breite=.028,luft=.008,off=.012,y=.130,spitz=1.9)),wild=.45)
@fr
def stufen():
    kurz('stufen',21,'f',(.108,.138),.003,lambda F:(pony_seite(F,y=.070),seiten(F,-.02,3,.014),unter(F,30,y_ende=-.046,streu=.010,breite=.028,luft=.006,spitz=2.1),unter(F,24,y_ende=-.018,streu=.012,breite=.028,luft=.006,off=.012,y=.130,spitz=2.1)),wild=.32)
@fr
def flauschig():kurz('flauschig',23,'f',(.098,.130),.009,lambda F:(pony_fransen(F,n=14,y=.086,streu=.012,seite=-.3,breite=.018),seiten(F,-.005,3,.014),unter(F,28,y_ende=-.020,streu=.012,breite=.028,luft=.012,spitz=1.9)),wild=.55)
@fr
def seitlich():
    lang('seitlich',25,lambda F:pony_seite(F,sd=-1,y=.060),tx=.022,y=-.17,streu=.02,welle=(.007,.13,.02,.6))
@fr
def kurz_():kurz('kurz',27,'m',(.095,.130),.007,lambda F:pony_stachel(F))
@fr
def wuschel():kurz('wuschel',29,'m',(.100,.140),.014,lambda F:pony_stachel(F,n=13,y=.072,streu=.014,schwung=9),wild=.8,breite=.029)
@fr
def scheitel_m():kurz('scheitel_m',31,'m',(.085,.125),.006,lambda F:pony_seite(F,y=.088,n=7,tx=26),wild=.22,kamm=(.35,-.1))
@fr
def zurueck():
    import haar;alt=haar.HAARLINIE['m'];haar.HAARLINIE['m']=[(0,.146),(18,.149),(32,.147),(44,.130),(56,.106),(66,.082),(74,.060)]+[q for q in alt if q[0]>74] # tieferer Ansatz als bei Frisuren mit Pony
    def locke(F):
        for a,b,y,w in((9,21,.092,.011),(12,30,.104,.008),(5,-9,.112,.006)):bogen(F,a,.158,b,y,w,offm=.024,off1=.012,spitz=1.6,dicke=.26,ease=1.5)
    try:kurz('zurueck',33,'m',(.100,.150),.012,locke,wild=.18,kamm=(0,-1.3),n=(15,18,21),breite=.027)
    finally:haar.HAARLINIE['m']=alt
def zopfring(F,p,r=.013,mat=1):
    a=np.linspace(0,2*np.pi,25);b=np.linspace(0,2*np.pi,11);n=ein(np.asarray(p[1],float));u=ein(np.cross(n,[0,1,.01]));v=np.cross(n,u);X=np.array([[np.asarray(p[0])+(u*np.cos(x)+v*np.sin(x))*(r+.0042*np.cos(y))+n*.0062*np.sin(y) for y in b] for x in a]);k=11;i=(np.arange(24)[:,None]*k+np.arange(10)[None]).ravel();T=np.stack([i,i+1,i+k,i+k,i+1,i+k+1],1).reshape(-1,3);F.__dict__.setdefault('extra',[]).append((X.reshape(-1,3),np.stack(np.meshgrid(b/6.3,a/6.3),2).reshape(-1,2),T,mat))
def straff(F,A,n=34,breite=.017,az0=0,off=.008,hoch=.004):
    """alles laeuft glatt zum Zopfansatz A"""
    A=np.asarray(A,float);az=np.linspace(-172,180,n);y=linie(az,F.wer)+hoch;p=F.K.bei(az,y);p+=ein(p-C)*.0012;a=F.K.haut((A-C)[None])[0]
    def feld(q,t):return tangente(F.K,q,a-q)+(a-q)*.4
    W=F.lauf(p,feld(p,0),feld,np.linalg.norm(p-a,axis=1)*1.22,off*(.35+.65*st(.02,-.03,p[:,2])),traeg=.45);W=[np.concatenate([w[np.linalg.norm(w-a,axis=1)>.012],[a+(A-a)*.6]]) for w in W];F.lege([w if len(w)>5 else np.linspace(w[0],A,8) for w in W],breite*F.r.uniform(.9,1.2,n),.12,6.,'flach',wurzel=.85)
def schweif(F,A,d,n=22,y=-.30,breite=.020,welle=None,streu=.03,rund=.012,weit=.5):
    A=np.asarray(A,float);d=ein(np.asarray(d,float));u=ein(np.cross(d,[0,1,.01]));v=np.cross(d,u);a=np.linspace(0,2*np.pi,n,endpoint=False)+F.r.uniform(-.1,.1,n);r=np.where(np.arange(n)%3==0,.45,1.)*rund;p=A+(u*np.cos(a)[:,None]+v*np.sin(a)[:,None])*r[:,None];v0=ein(d+(p-A)/rund*weit)
    def feld(q,t):f=v0*(1-st(.0,.20,t))[:,None];return f*.9+UNT*(st(0,.10,t)*1.)[:,None]+np.array([0,0,-.02])
    F.lege(F.lauf(p,v0,feld,1.1,.010,ende=y+F.r.uniform(-streu,streu,n),traeg=.86),breite*F.r.uniform(.8,1.2,n),.36,2.2,'schweif',wurzel=.40,welle=welle)
@fr
def pferde():
    F=neuF('f',35);A=(0,.196,-.105);straff(F,(0,.186,-.092));schweif(F,A,(0,.55,-1),y=-.24,welle=(.010,.16,.10,.6));zopfring(F,((0,.192,-.098),(0,.45,-1)));pony_fransen(F,seite=.3);seiten(F,-.02,2,.011,welle=(.004,.1,.05,.6));baue(F,'pferde',feder=(.32,0,.36))
@fr
def zoepfe():
    F=neuF('f',37)
    for sd in(1,-1):schweif(F,(sd*.098,.160,-.030),(sd*1.,.30,-.25),n=15,y=-.30,breite=.018,welle=(.008,.17,.10,.7),rund=.010);zopfring(F,((sd*.090,.156,-.028),(sd*1.,.30,-.25)),.011)
    K_=F.K;n=22
    for sd in(1,-1):
        u=np.linspace(0,1,n);a=K_.haut(np.stack([np.zeros(n),np.cos((u-.32)*3.3),np.sin(-(u-.32)*3.3)],1));a+=ein(a-C)*.005;e=np.array([sd*.082,.152,-.026])
        def feld(q,t):return tangente(K_,q,e-q)+(e-q)*.4
        W=F.lauf(a+np.array([sd*.002,0,0]),feld(a,0),feld,np.linalg.norm(a-e,axis=1)*1.2,.008,traeg=.45);F.lege([np.concatenate([w[np.linalg.norm(w-e,axis=1)>.010],[e]]) if (np.linalg.norm(w-e,axis=1)>.010).sum()>5 else np.linspace(w[0],e,8) for w in W],.017,.30,6.,'flach',wurzel=.75)
    pony_fransen(F,y=.086,seite=0);seiten(F,-.03,2,.012);baue(F,'zoepfe',feder=(.32,0,.36))
@fr
def dutt():
    F=neuF('f',39);A=np.array([0,.150,-.108]);straff(F,(0,.146,-.092),breite=.018);r=F.r
    for i in range(16):
        a=np.linspace(0,1,34)*2*np.pi*r.uniform(.75,1.05)+i*.9;R=.030+.004*np.sin(i*2.1);z=(i%4-1.5)*.0085;w=np.stack([np.cos(a)*(R-abs(z)*.45),np.sin(a)*(R-abs(z)*.45),np.full(34,-z)],1)+A+np.array([0,.004,-.012]);F.lege([w],.017*r.uniform(.85,1.2),.55,5.,'knoten',wurzel=.5,um=0)
    for i in range(9):
        a=np.linspace(0,1,26)*2*np.pi*.8+i*1.3;R=.0145-.004*(i%3);w=np.stack([np.cos(a)*R,np.sin(a)*R,np.full(26,-.017+.004*(i%3))],1)+A+np.array([0,.004,-.012]);F.lege([w],.017,.6,5.,'knoten',wurzel=.6,um=0)
    pony_vorhang(F,y=.020,n=4,breite=.013);seiten(F,-.055,2,.0085,welle=(.007,.075,.08,1.),az=70);baue(F,'dutt')
@fr
def undercut():
    F=neuF('m',41);kappe(F,.0022);r=F.r;KK=F.K;n=26
    for j,(z0,z1,l,o,lu) in enumerate([(.055,-.075,.120,.010,.002),(.050,-.060,.135,.015,.003),(.045,-.030,.140,.020,.004)]):
        m=n-j*7;u=np.linspace(0,1,m);p=KK.haut(np.stack([np.full(m,-.050+j*.014)+r.uniform(-.006,.006,m),np.full(m,.09),z0+(z1-z0)*u],1));p+=ein(p-C)*.006
        def feld(q,t,u=u):f=np.zeros_like(q);f[:,0]=1;f[:,2]=.25*(1-u)-.55*u;f=ein(tangente(KK,q,f));g=(.8*st(.19,.11,q[:,1])*st(0,.05,q[:,0]))[:,None];return f*(1-g)+UNT*g
        F.lege(F.lauf(p,feld(p,0),feld,l*r.uniform(.9,1.15,m),o,luft=lu,traeg=.72),.028*r.uniform(.8,1.2,m),.26,1.8,'kurz',wurzel=.7)
    pony_seite(F,y=.080,n=6,tx=24,breite=.018);fein_(F,10);baue(F,'undercut',feder=(.62,0,.45))
if __name__=='__main__':
    for k in(sys.argv[1:] or ALLE):ALLE[k]()
