# EarSet (Montanari u. a. 2023, CC BY 4.0): Messungen im Ohr auf 25 Werte je Sekunde und auf die Form bringen, die AirPods liefern (Schwerkraft abgezogen)
import pandas as pd,numpy as np,os
from scipy.signal import butter,sosfiltfilt
D='/tmp/claude-0/s/361816611995/scratchpad/earset/d/Dataset/'; O='/tmp/claude-0/s/361816611995/scratchpad/earset/h25.npz'
A=['still','speaking','chewing','mouth-stretch','nod','shake','tilt','swallowing','lip-puller','chin-raiser','walking']
def roh(p,a,s):
    f=f'{D}P{p}/EARBUDS/{p}-{a}-imu-{s}.csv'
    if not os.path.exists(f): return None
    d=pd.read_csv(f).iloc[:,1:7].apply(pd.to_numeric,errors='coerce').dropna().values.astype(float)
    return np.c_[d[:,:3]/16384,d[:,3:]/65.5*np.pi/180]
def frei(d,hz=100):
    # Schwerkraft mitfuehren: mit der Drehrate drehen, langsam zur gemessenen Richtung ziehen
    g=d[:30,:3].mean(0); b=np.median(d[:,3:],0)*0; o=np.empty_like(d); o[:,3:]=d[:,3:]; k=1/hz/1.0
    for i in range(len(d)):
        w=d[i,3:]-b; g=g-np.cross(w,g)/hz; g=g+(d[i,:3]-g)*k; o[i,:3]=d[i,:3]-g
    return o
if __name__=='__main__':
    sos=butter(4,11,fs=100,output='sos'); R={}
    for p in range(30):
        for a in A:
            for s in ['left','right']:
                d=roh(p,a,s)
                if d is None or len(d)<3000: print('fehlt',p,a,s, None if d is None else len(d)); continue
                x=sosfiltfilt(sos,frei(d),axis=0)[::4]; R[f'{p}|{a}|{s}']=x.astype(np.float32)
    np.savez(O,**R); print(len(R))
    # dasselbe roh fuer node
    import json; idx={}; buf=[]; n=0
    for k,v in R.items(): idx[k]=[n,len(v)]; buf.append(v.ravel()); n+=v.size
    np.concatenate(buf).tofile(O.replace('.npz','.f32')); json.dump(idx,open(O.replace('.npz','.json'),'w'))
