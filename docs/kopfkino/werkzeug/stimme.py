#!/usr/bin/env python3
"""Sucht zu jedem Satz aus drehbuch.txt die echte Aufnahme in den Thorsten-Voice-Datensätzen (keine künstliche Stimme), säubert sie, ergänzt Höhen und gleicht die Pegel an.
Aufruf: stimme.py <Ordner mit thorsten-de_v03 und thorsten-emotional_v02> <Ziel>"""
import sys, os, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfiltfilt, stft, istft, sosfilt
from concurrent.futures import ProcessPoolExecutor
T=sys.argv[1].rstrip('/')+'/'; ZIEL=sys.argv[2]; N={} 
for l in open(T+'thorsten-de_v03/metadata.csv',encoding='utf8'):
    a=l.rstrip('\n').split('|'); N.setdefault(a[1],[]).append(T+f'thorsten-de_v03/wavs/{a[0]}.wav')
E={l.rstrip('\n').split('|')[1]:l.split('|')[0] for l in open(T+'thorsten-emotional_v02/thorsten-emotional-metadata.csv',encoding='utf8') if '|' in l}
def putz(x,fs,still,stil):
    x=x-x.mean(); x=resample_poly(x,320,147) if fs==22050 else x; fs=48000
    x=sosfiltfilt(butter(2,60,'high',fs=fs,output='sos'),x)
    f,t,X=stft(x,fs,nperseg=1024,noverlap=768); M=np.abs(X); e=(M**2)[(f>150)&(f<6000)].sum(0); g=np.argsort(e)[:max(4,len(e)//12)]; r=np.sqrt((M[:,g]**2).mean(1))+1e-9
    # sanfte Entrauschung: Wiener mit geglättetem Verstärkungsverlauf
    G=np.sqrt(np.maximum(1-(1.6*r[:,None]/np.maximum(M,1e-9))**2,.02 if stil!='whisper' else .06)); from scipy.ndimage import uniform_filter; G=uniform_filter(G,(5,3)); X=X*G; M=np.abs(X)
    # Höhen über 10,3 kHz aus dem Band darunter ergänzen, mit der Hüllkurve weitergeführt
    k0=int(10200/fs*1024); br=int(4200/fs*1024); q=X[k0-br:k0]; steig=np.arange(1,2*br+1)/br
    oben=np.concatenate([q*np.exp(1j*2*np.pi*np.random.RandomState(1).rand(br,1)),q*np.exp(1j*2*np.pi*np.random.RandomState(2).rand(br,1))]); lo=(np.abs(X[k0-br:k0-br//2])**2).mean(0)**.5+1e-9; hi=(np.abs(X[k0-br//2:k0])**2).mean(0)**.5+1e-9; fall=np.clip(hi/lo,.25,.8)
    env=fall[None]**(steig[:,None]*2)*.75; Y=X.copy(); n=min(len(oben),X.shape[0]-k0); w=np.clip(np.arange(n)/12,0,1)[:,None]; Y[k0:k0+n]=X[k0:k0+n]*(1-w)+(oben*env)[:n]*w; Y[k0+n:]=0
    y=istft(Y,fs,nperseg=1024,noverlap=768)[1][:len(x)]
    # Zischlaute zähmen
    s=sosfiltfilt(butter(2,[5000,10000],'band',fs=fs,output='sos'),y); es=np.sqrt(np.convolve(s**2,np.ones(480)/480,'same')); ey=np.sqrt(np.convolve(y**2,np.ones(480)/480,'same'))+1e-9; v=es/ey; red=np.clip((v-.45)*1.6,0,.6); red=np.convolve(red,np.ones(240)/240,'same'); y=y-s*red
    # schneiden
    e=np.sqrt(np.convolve(y**2,np.ones(960)/960,'same')); th=max(e.max()*.012,1e-5); i=np.where(e>th)[0]; a,b=max(0,i[0]-900),min(len(y),i[-1]+4300); y=y[a:b]; y[:300]*=np.linspace(0,1,300); y[-2400:]*=np.cos(np.linspace(0,np.pi/2,2400))**2
    # leichte Dichte und Pegel: Effektivwert der lauten Teile
    e=np.sqrt(np.convolve(y**2,np.ones(2400)/2400,'same'))+1e-6; ziel=np.percentile(e,80); gain=(ziel/np.maximum(e,ziel*.25))**.28; y=y*np.convolve(np.pad(gain,1200,'edge'),np.ones(2401)/2401,'valid')[:len(y)]
    l=np.sqrt(np.mean(np.sort(np.convolve(y**2,np.ones(2400)/2400,'same'))[-len(y)//2:])); y=y*(.1/l); p=np.abs(y).max(); 
    if p>.8: y=np.tanh(y/.8*1.0)*.8/np.tanh(p/.8)*min(1,p) if p>1 else y
    return y
def eins(a):
    w,i,s,t=a; W=N.get(t,[]) if s=='n' else ([T+f'thorsten-emotional_v02/{s}/{E[t]}.wav'] if t in E else []); W=[p for p in W if os.path.exists(p)]
    if not W: return (w,i,s,t,None,0)
    p=W[0]; x,fs=sf.read(p); x=x.mean(1) if x.ndim>1 else x; y=putz(x.astype(float),fs,0,s); os.makedirs(f'{ZIEL}/{w}',exist_ok=True); sf.write(f'{ZIEL}/{w}/{i}.wav',y.astype(np.float32),48000,subtype='FLOAT'); return (w,i,s,t,len(W),round(len(y)/48000,2))
if __name__=='__main__':
    L=[];w=''
    for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'drehbuch.txt'),encoding='utf8'):
        l=l.rstrip('\n')
        if l.startswith('@'): w=l[1:]
        elif l and l[0]!='#':
            i,s,t=l.split('|',2)
            if t: L.append((w,i,s,t))
    with ProcessPoolExecutor(4) as P: R=list(P.map(eins,L,chunksize=4))
    for r in R:
        if r[4] is None: print('FEHLT',r)
    from collections import defaultdict; D=defaultdict(float)
    for r in R: D[r[0]]+=r[5]
    print({k:round(v,1) for k,v in D.items()}, len(R))
