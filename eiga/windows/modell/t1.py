import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from naeh import *
L=Leib('f');P=L.P1;x,y,z=np.abs(P[:,0]),P[:,1],P[:,2];nk=L.j('neck');print(len(P),nk,L.lm)
r=np.hypot(P[:,0]/.066,(z-nk[2]-.004)/np.where(z>nk[2],.068,.062));hals=np.where(y>nk[1]-.10,(r-1)*.066,1.);ell=L.j('leftLowerArm')[0];sl=L.j('leftUpperArm')[0]
phi=np.minimum(np.minimum(hals,np.where(L.arm>.4,1.,y-(L.lm['cr']+.035))),np.where(L.arm>.2,sl+.60*(ell-sl)-x,1.));phi=np.where(L.arm>.9,np.minimum(phi,sl+.60*(ell-sl)-x),phi)
off=.006+.012*st(1.28,1.08,y)*(1-L.arm)+.006*L.arm*st(sl,sl+.08,x)
s=Stueck(L,phi,off,30);pin=np.where(s.phi<.02,1.,0.)*(s.P0[:,1]>nk[1]-.10)*(np.abs(s.P0[:,0])<.11);print(len(s.P),len(s.T),len(ringe(s.T)),pin.sum())
s.falle(pin,weit=.06);s.feiner();np.savez(O+'t1.npz',P=s.P,A=s.A,T=s.T,LA=L.PA,LT=L.T1)
