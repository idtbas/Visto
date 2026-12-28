import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from naeh import *
from schau import bild
from PIL import Image
"""zeig.py f name ... : Kontaktbogen, nur Stoff"""
F=[(.62,.66,.74),(.75,.15,.12),(.9,.9,.9),(.1,.14,.35),(.75,.6,.3),(.2,.2,.22)]
w=sys.argv[1];L=Leib(w);B=[]
for n in sys.argv[2:]:
    D=np.load(O+f'{w}2_k_{n}.npz');A=L.hin(D['P'],D['W']);S=D['S'];T=D['T'];s=S[T[:,0]];h=(A[:,1].min()+A[:,1].max())/2;g=max(np.ptp(A[:,1]),np.ptp(A[:,0]))*1.06;f=f'/tmp/claude-0/k_{n}.png';bild(f,[(A,T[s==k],F[k]) for k in range(6) if (s==k).any()],mitte=(0,h,0),gr=g,blicke=((0,.0),(38,.1),(180,0)),px=480);B.append(Image.open(f))
sp=2 if len(B)>1 else 1;H=(len(B)+sp-1)//sp;Z=Image.new('RGB',(1440*sp,480*H));[Z.paste(b,(1440*(i%sp),480*(i//sp))) for i,b in enumerate(B)];Z.save('/tmp/claude-0/k.png')
