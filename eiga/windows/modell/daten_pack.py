import numpy as np
class Pack:
    def __init__(s):s.b=bytearray();s.h={}
    def add(s,n,a,**k):
        while len(s.b)%4:s.b.append(0)
        a=np.ascontiguousarray(a);s.h[n]={'o':len(s.b),'n':int(a.size),'t':a.dtype.name,**k};s.b+=a.tobytes()
    def pos(s,n,P):lo=P.min(0);sc=np.maximum(P.max(0)-lo,1e-6)/65535;s.add(n,np.round((P-lo)/sc).astype(np.uint16),lo=[float(x) for x in lo],sc=[float(x) for x in sc])
    def uv(s,n,U):s.add(n,np.round(np.clip(U,-1,3)*8192+8192).astype(np.uint16))
    def skin(s,n,W):
        o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w=w/w.sum(1,keepdims=True);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);s.add(n+'J',np.where(q>0,o,0).astype(np.uint8));s.add(n+'W',q.astype(np.uint8))
