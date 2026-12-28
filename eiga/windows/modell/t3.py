import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from naeh import *
L=Leib('f')
def prof(P,name):
    q=(P[:,0]>.02)&(np.abs(P[:,1]-1.25)<.07)&(P[:,2]>.05)&(P[:,0]<.13);i=np.where(q)[0][np.argmax(P[q][:,2])];a=P[i];d=np.hypot(P[:,0]-a[0],P[:,1]-a[1]);v=P[:,2]>.03;print(name,a.round(4),[round(float((a[2]-P[v&(d>=r)&(d<r+.004)][:,2].mean())*1000),1) for r in np.arange(.002,.05,.004)])
prof(L.Pw,'Steuer');prof(L.P1,'Koerper');prof(L.PP,'Puppe')
D=np.load(O+'t1.npz');
