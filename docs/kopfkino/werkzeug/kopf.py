# Backt das Kopfmodell: ICT-FaceKit (MIT) -> kopf.bin/kopf.json/haut.png
import numpy as np,json,sys,trimesh
from PIL import Image,ImageFilter
from multiprocessing import Pool
D='ict/' # FaceXModel aus ICT-FaceKit
OUT=sys.argv[1] if len(sys.argv)>1 else '../daten/'
def verts(n): return np.array([[float(x) for x in l.split()[1:4]] for l in open(D+n+'.obj') if l.startswith('v ')])
VT=[];FV=[];FT=[]
for l in open(D+'generic_neutral_mesh.obj'):
    if l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('f '):
        q=[x.split('/') for x in l.split()[1:]]; FV.append([int(a[0])-1 for a in q]); FT.append([int(a[1])-1 for a in q])
VT=np.array(VT)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
EYE=np.array([3.116,3.602,7.982]); ER=1.577; GROSS=1.06
def warp(P):
    P=P.copy()
    for s in (1,-1):
        c=EYE*[s,1,1]; d=(P-c)*[1,1.1,.75]; r=np.linalg.norm(d,axis=1); k=(GROSS-1)*(1-ss(1.7,5.6,r)); f=(P[:,0]*s>-.3); P=np.where(f[:,None],P+(P-c)*[1,1.06,.55]*k[:,None],P)
    # Kiefer etwas schmaler, Hals etwas schlanker, Nase etwas kleiner
    y=P[:,1]; j=(1-ss(-7.5,1.5,y))*ss(-16,-9,y); P[:,0]*=1-.055*j; h=(1-ss(-12,-8.5,y))*ss(-18.5,-14,y); P[:,0]*=1-.05*h
    n=np.exp(-((P[:,0]/2.2)**2+((P[:,1]+.4)/2.4)**2+((P[:,2]-11.5)/2.6)**2)); P[:,0]*=1-.10*n; P[:,2]-=.35*n
    y=P[:,1]; t=1-ss(-11.5,-7.0,y); cz=-1.9; x=P[:,0]; z=P[:,2]-cz; r=np.hypot(x,z)+1e-9; R=6.1+1.1*ss(-9.5,-13.2,y)*0+1.3*(1-ss(-13.4,-9.0,y)); rr=np.where(r>R,R+(r-R)*.10,r); k=1+(rr/r-1)*t; P[:,0]=x*k; P[:,2]=cz+z*k
    return P
B0=verts('generic_neutral_mesh')
EX=['jawOpen','jawLeft','jawRight','jawForward','mouthClose','mouthFunnel','mouthPucker','mouthLeft','mouthRight','mouthSmile_L','mouthSmile_R','mouthFrown_L','mouthFrown_R','mouthStretch_L','mouthStretch_R','mouthPress_L','mouthPress_R','mouthUpperUp_L','mouthUpperUp_R','mouthLowerDown_L','mouthLowerDown_R','mouthShrugLower','mouthShrugUpper','mouthRollLower','cheekPuff_L','cheekPuff_R','cheekSquint_L','cheekSquint_R','noseSneer_L','noseSneer_R','browDown_L','browDown_R','browInnerUp_L','browInnerUp_R','browOuterUp_L','browOuterUp_R','eyeBlink_L','eyeBlink_R','eyeSquint_L','eyeSquint_R','eyeWide_L','eyeWide_R','eyeLookDown_L','eyeLookDown_R','eyeLookUp_L','eyeLookUp_R']
ID={'identity000':0.0}
def main():
    with Pool(4) as p: E=p.map(verts,EX)
    B=warp(B0); M=[warp(e)-B for e in E]
    tooth=[(17006,17398),(18858,19616),(21130,21496)]
    skip=lambda i:any(a<=i<b for a,b in tooth)
    parts=[('haut',0,9230),('kopf',9230,11144),('hoehle',11144,13226),('lid',13226,14034),('gaumen',14034,17006),('zahn',17006,21496)]
    key={};bv=[];uv=[];tri=[];grp=[]
    for n,a,b in parts:
        s=len(tri)
        for i in range(a,b):
            if n=='zahn' and skip(i): continue
            q=[]
            for v,t in zip(FV[i],FT[i]):
                k=(v,t)
                if k not in key: key[k]=len(bv); bv.append(v); uv.append(VT[t]%1 if n!='haut' else VT[t])
                q.append(key[k])
            for j in range(1,len(q)-1): tri+=[q[0],q[j],q[j+1]]
        grp.append((n,s,len(tri)-s))
    bv=np.array(bv);uv=np.array(uv);tri=np.array(tri); used=np.unique(bv); mp=-np.ones(len(B),int); mp[used]=np.arange(len(used)); bv=mp[bv]; P=B[used]; M=[m[used] for m in M]
    print('Punkte',len(P),'Ecken',len(bv),'Dreiecke',len(tri)//3,grp)
    # Umgebungsschatten: Strahlen ab jedem Punkt
    T=bv[tri].reshape(-1,3); eye=[trimesh.creation.icosphere(3,ER*GROSS) for _ in 'ab']
    for e,s in zip(eye,(1,-1)): e.apply_translation(EYE*[s,1,1]-[0,0,.06])
    solid=np.concatenate([np.arange(s//3,(s+c)//3) for n,s,c in grp if True]); m=trimesh.util.concatenate([trimesh.Trimesh(P,T[solid],process=False)]+eye)
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P); [np.add.at(N,T[:,i],fn) for i in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    rng=np.random.default_rng(1); K=160; ao=np.zeros(len(P))
    from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
    I=RI(m)
    g=(np.arange(K)+.5)/K; ph=np.pi*(1+5**.5)*np.arange(K); S=np.stack([np.cos(ph)*np.sqrt(1-g),np.sin(ph)*np.sqrt(1-g),np.sqrt(g)],1) # cos-gewichtet
    a=np.where(np.abs(N[:,[0]])>.8,[[0,1.,0]],[[1.,0,0]]); U=np.cross(N,a);U/=np.linalg.norm(U,axis=1)[:,None]+1e-12;W=np.cross(N,U)
    for s in S:
        d=U*s[0]+W*s[1]+N*s[2]; o=P+N*.03+d*.02; loc,ri,_=I.intersects_location(o,d,multiple_hits=False); r=np.linalg.norm(loc-o[ri],axis=1); h=np.zeros(len(P)); h[ri]=np.exp(-r/6.); ao+=1-h
    ao/=K; print('ao',ao.min(),ao.mean())
    # Drehgewicht fuer den Hals: 1 Kopf, 0 Rumpf; Hoehe laengs der Halsachse (hinten hoeher als vorn)
    h=P[:,1]+.42*(P[:,2]-2.); w=ss(-12.4,-4.2,h)
    # speichern
    lo=P.min(0);hi=P.max(0); q=lambda x,l,r:np.clip(np.round((x-l)/r*65535),0,65535).astype('<u2')
    buf=[];meta=dict(n=len(P),c=len(bv),lo=lo.tolist(),hi=hi.tolist(),grp=grp,parts={},morph=[],eye=(EYE).tolist(),er=ER*GROSS)
    def put(n,x):
        o=sum(map(len,buf)); b=x.tobytes(); b+=b'\0'*(-len(b)%4); buf.append(b); meta['parts'][n]=[o,x.size,x.dtype.str[1:]]
    put('pos',q(P,lo,hi-lo)); put('uv',q(uv,0,1)); put('map',bv.astype('<u2')); put('tri',tri.astype('<u2')); put('ao',np.clip(ao*255,0,255).astype('u1')); put('w',np.clip(w*255,0,255).astype('u1'))
    for n,d in zip(EX,M):
        i=np.where(np.abs(d).max(1)>.012)[0]; s=np.abs(d).max(); meta['morph'].append(n); put('i:'+n,i.astype('<u2')); put('d:'+n,np.round(d[i]/s*32767).astype('<i2')); meta['parts']['d:'+n].append(float(s))
    open(OUT+'kopf.bin','wb').write(b''.join(buf)); json.dump(meta,open(OUT+'kopf.json','w'),separators=(',',':')); print('bin',sum(map(len,buf)))
    np.savez('bk.npz',P=P,bv=bv,uv=uv,tri=tri,ao=ao,N=N,B=B,grp=np.array([(s,c) for _,s,c in grp]))
if __name__=='__main__': main()
