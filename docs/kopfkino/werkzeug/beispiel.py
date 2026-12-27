# Beispiel fuer die Seite: Ausschnitte einer Person aus EarSet hintereinander, 25 Werte je Sekunde, 9 Kanaele als int16
import numpy as np,json,sys
p=20; out='../daten/'
m=json.load(open(f'pod/{p}.json')); f=np.fromfile(f'pod/{p}.bin',np.float32)
def best(a,dur,c,quiet=False):
    o,n=m[a+'|left']; X=f[o:o+n*13].reshape(-1,13).astype(float).copy(); L=int(dur*25); e=np.abs(X[:,7:10]).sum(1) if quiet else np.abs(X[:,c]); s=np.convolve(e,np.ones(L),'valid'); s=s[50:-10]; i=(np.argmin(s) if quiet else np.argsort(s)[int(len(s)*.8)])+50; return X[i:i+L,1:10]
T=[('nod','nicken',7,7),('shake','Kopf schütteln',7,9),('tilt','Kopf neigen',8,8),('speaking','sprechen',10,7),('chewing','kauen',8,7),('walking','gehen',9,4),('running','laufen',9,4),('still','ganz ruhig sitzen, dann zeigt sich am Hals der Puls',38,0)]
R=[];parts=[];ey=0;ep=er=0
for a,t,d,c in T:
    X=best(a,d,c,a=='still'); X[:,0]=np.unwrap(X[:,0]); X[:,0]-=X[0,0]+0; 
    k=np.arange(len(X)); X[:,0]-=np.polyval(np.polyfit(k,X[:,0],1),k) if a in('walking','running','speaking','chewing','still') else 0
    for j,ref in ((1,ep),(2,er)):
        X[:,j]-=np.median(X[:,j]); X[:,j]+=(ref-X[0,j])*np.exp(-k/8)
    X[:,0]+=(ey-X[0,0])*np.exp(-k/8); ey,ep,er=X[-1,0],X[-1,1],X[-1,2]; parts.append([len(R) and sum(map(len,R)),t]); R.append(X)
X=np.concatenate(R); s=np.abs(X).max(0)*1.0001; I=np.round(X/s*32767).astype('<i2'); I.tofile(out+'probe.bin'); json.dump({'s':s.round(6).tolist(),'teile':parts},open(out+'probe.json','w'),ensure_ascii=False); print(X.shape,s.round(2),parts)
