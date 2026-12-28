"""Schritt 5: Verzeichnis der neuen Modelle schreiben -> pro/daten/manifest2.json"""
import json,os
S='/tmp/claude-0/s/361816611995/scratchpad/';O=S+'pro/modell/zw/';Z=S+'pro/daten/';alt=json.load(open(S+'app/data/manifest.json'));M={'hair':{}}
LM={'f':dict(cr=.862,na=1.016,ni=1.222,no=1.345,sx=.84,k=1.045),'m':dict(cr=.925,na=1.0925,ni=1.29,no=1.45,sx=1,k=1.03)}
for w in 'fm':
    q=json.load(open(O+w+'2_man.json'));m=q['man'];B={b:i for i,b in enumerate(m['bones'])};dy=m['joint'][B['leftUpperLeg']][1]*(1-1/LM[w]['k']);L={k:round(v+(dy if k in('cr','na','ni','no') else 0),4) for k,v in LM[w].items() if k!='k'}
    M[w]=dict(m,lm=L);kopf=O+w+'2_kopf.json'
    M[w+'h']=json.load(open(kopf)) if os.path.exists(kopf) else alt[w+'h'];print(w,L,'dy',round(dy,4))
for f in sorted(os.listdir(O)):
    if f.startswith('hair_') and f.endswith('.man.json'):M['hair'][f[5:-9]]=json.load(open(O+f))
M['kleid']={w:{f[5:-9]:json.load(open(O+f)) for f in sorted(os.listdir(O)) if f.startswith(w+'2_k_') and f.endswith('.man.json')} for w in 'fm'}
json.dump(M,open(Z+'manifest2.json','w'),separators=(',',':'))
