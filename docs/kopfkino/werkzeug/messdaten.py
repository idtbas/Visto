# EarSet -> Nachrichten wie von Sensor Logger (headphone, standardisierte Achsen): t ms, yaw,pitch,roll, acc xyz m/s², rot xyz rad/s, gravity xyz m/s²
import numpy as np,json,os
from multiprocessing import Pool
from scipy.signal import butter,sosfiltfilt
G=9.80665
def achsen(d,s):
    st=d['still|'+s]; nod=d['nod|'+s]; sh=d['shake|'+s]; up=st[:,:3].mean(0); n=np.linalg.norm(up); up/=n
    def ax(x): g=x[:,3:]-np.median(x[:,3:],0); w,v=np.linalg.eigh(g.T@g); return v[:,-1]
    a=ax(nod); a-=up*(a@up); a/=np.linalg.norm(a)
    # Fliehkraft beim Kopfschuetteln zeigt vom Ohr zur Kopfmitte: links = nach rechts
    g=sh[:,3:]@up; w2=g**2; A=(sh[:,:3]@a); S=butter(2,[.5,6],'band',fs=25,output='sos'); c=np.corrcoef(sosfiltfilt(S,w2),sosfiltfilt(S,A))[0,1]; want=1 if s=='left' else -1
    if c*want<0: a=-a
    return np.stack([a,np.cross(up,a),up]),n,c
def wandle(x,t,M,n,bias):
    a=x[:,:3]@M.T/n; w=(x[:,3:]-bias)@M.T; N=len(x); R=np.eye(3)
    u=a[:15].mean(0); u/=np.linalg.norm(u) # oben im Kopfsystem
    f=np.array([0,1,0])-u*u[1]; f/=np.linalg.norm(f); R=np.stack([np.cross(f,u),f,u]) # Welt<-Kopf
    O=np.zeros((N,13)); last=t[0]-40
    for i in range(N):
        dt=(t[i]-last)/1000; last=t[i]; v=w[i]*dt; an=np.linalg.norm(v)
        if an>1e-9: k=v/an; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); R=R@(np.eye(3)+np.sin(an)*K+(1-np.cos(an))*K@K)
        uw=R@a[i]; e=np.cross(uw,[0,0,1.]); ga=.02 if abs(np.linalg.norm(a[i])-1)<.15 else .002; v=e*ga; an=np.linalg.norm(v)
        if an>1e-9: k=v/an; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); R=(np.eye(3)+np.sin(an)*K+(1-np.cos(an))*K@K)@R
        if i%50==0: U,_,Vt=np.linalg.svd(R); R=U@Vt
        # R = Rz(yaw) Rx(pitch) Ry(roll)
        pitch=np.arcsin(np.clip(R[2,1],-1,1)); roll=np.arctan2(-R[2,0],R[2,2]); yaw=np.arctan2(-R[0,1],R[1,1]); g=R.T@[0,0,1.]
        O[i]=[t[i],-yaw,-pitch,roll,*( (a[i]-g)*G),*w[i],*(g*G)]
    return O
def job(p):
    d=np.load(f'd{p}.npz'); o={}; info=[]
    for s in ('left','right'):
        try: M,n,c=achsen(d,s)
        except KeyError: continue
        bias=np.median(d['still|'+s][:,3:],0); info.append((p,s,round(float(c),2)))
        for k in d.files:
            if not k.endswith('|'+s): continue
            x=d[k].astype(float); t=d[k+'|t']; e=min(len(x),3400); o[k]=wandle(x[:e],t[:e],M,n,bias).astype(np.float64)
    np.savez_compressed(f'pod{p}.npz',**o)
    os.makedirs('pod',exist_ok=True); m={}
    b=b''
    for k,v in o.items(): q=v.copy(); q[:,0]-=q[0,0]; m[k]=[len(b)//4,len(q)]; b+=q.astype('<f4').tobytes()
    open(f'pod/{p}.bin','wb').write(b); json.dump(m,open(f'pod/{p}.json','w')); return info
if __name__=='__main__':
    with Pool(4) as P: r=P.map(job,range(30))
    print(sum(r,[]))
