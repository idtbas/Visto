# Schreibt ohr_klang.h. Ohrkurven klangfarbentreu machen: Unterschied zwischen den Ohren bleibt, die gemeinsame Färbung geht größtenteils weg (nach Merimaa 2009, hier zu ANTEIL)
import re,sys,numpy as np
import os; D=os.path.dirname(os.path.abspath(__file__)); P=D+'/ohr.h'; s=open(P).read(); i=s.index('= {')+2; kopf=s[:i]
a=np.array([int(x) for x in re.findall(r'-?\d+',s[i:])][:5*36*64]).reshape(5,36,64)/8192
NF=1024; fs=48000; f=np.fft.rfftfreq(NF,1/fs); M=np.abs(np.fft.rfft(a,NF)); ANTEIL=.75
def glatt(X,okt): # Leistung über eine Bandbreite mitteln
    out=np.empty_like(X); c=np.concatenate([np.zeros(X.shape[:-1]+(1,)),np.cumsum(X**2,-1)],-1)
    for k in range(len(f)):
        l=int(np.floor(k*2**(-okt/2))); h=max(int(np.ceil(k*2**(okt/2))),l+1); h=min(h,len(f)-1); l=min(l,h)
        out[...,k]=np.sqrt((c[...,h+1]-c[...,l])/(h+1-l))
    return out
G=glatt(M,1/2); R=G[:,(-np.arange(36))%36]                       # anderes Ohr: gespiegelte Richtung
S=np.sqrt((G**2+R**2)/2); w=np.clip((np.log2(np.maximum(f,1)/200))/1.5,0,1)*ANTEIL
H=G/S**w; H*= (1/ np.maximum(H[...,:3].mean(-1,keepdims=True),1e-6))
H*=1/(1+(f/17500)**8)**.5
L=np.log(np.maximum(H,1e-3)); voll=np.concatenate([L,L[...,-2:0:-1]],-1); c=np.fft.ifft(voll).real; c[...,1:NF//2]*=2; c[...,NF//2+1:]=0
h=np.fft.ifft(np.exp(np.fft.fft(c))).real[...,:64]; h*=np.concatenate([np.ones(44),.5+.5*np.cos(np.pi*np.arange(20)/20)])
q=np.clip(np.round(h*8192),-32767,32767).astype(int)
W=np.abs(np.fft.rfft(h,NF)); fr=np.array([125,250,500,1000,2000,3000,4000,6000,8000,12000]); ix=np.round(fr*NF/fs).astype(int)
print('Hz        ',*[f'{x:6d}' for x in fr])
for n,X in (('vorher',M),('nachher',W)):
    for az in (0,3,9,18,27): print(f'{n:8s}{az*10:3d}',*[f'{x:6.1f}' for x in 20*np.log10(X[2,az,ix])])
    T=20*np.log10(np.sqrt((X**2+X[:,(-np.arange(36))%36]**2)/2)); print(n,'Färbung beider Ohren zusammen, Streuung dB 300-10k:',round(float(T[...,(f>300)&(f<10000)].std()),2))
t='// Erzeugt mit kern/ohr.py aus ohr.h: Unterschiede zwischen den Ohren wie gemessen, gemeinsame Klangfärbung zu drei Vierteln entfernt. Einheit 1/8192\nstatic const short OHR[5][36][64] = {'+' '+',\n'.join('{ '+',\n'.join('{ '+', '.join(map(str,q[j,k]))+' }' for k in range(36))+' }' for j in range(5))+' };\n'; open(D+'/ohr_klang.h','w').write(t)
