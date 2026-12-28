"""Loop-Unterteilung als duenne Matrizen: dieselbe Rechnung wie im Programm (fein.js)"""
import numpy as np
from scipy.sparse import coo_matrix,csr_matrix
def loop(T,n):
    """T Dreiecke ueber verschweisste Punkte. -> S (neu x alt), T neu"""
    T=np.asarray(T);E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);opp=np.concatenate([T[:,2],T[:,0],T[:,1]]);K=np.sort(E,1);k=K[:,0].astype(np.int64)*n+K[:,1];u,first,inv,cnt=np.unique(k,return_index=True,return_inverse=True,return_counts=True);m=len(u);a=u//n;b=u%n
    R=[];C=[];V=[];ad=lambda r,c,v:(R.append(np.asarray(r)),C.append(np.asarray(c)),V.append(np.broadcast_to(v,np.shape(r)).astype(float)))
    in_=cnt==2;e=np.arange(m)
    ad(n+e,a,np.where(in_,.375,.5));ad(n+e,b,np.where(in_,.375,.5));q=in_[inv];ad(n+inv[q],opp[q],.125)
    g=np.zeros(n,int);np.add.at(g,a,1);np.add.at(g,b,1);rd=~in_;rb=np.zeros(n,int);np.add.at(rb,a[rd],1);np.add.at(rb,b[rd],1)
    be=np.where(g==3,3/16,3/(8*np.maximum(g,1)));innen=rb==0;ecke=(rb!=0)&((rb!=2)|(g==2))  # Ecken bleiben stehen
    d=np.where(innen,1-g*be,np.where(ecke,1,.75));ad(np.arange(n),np.arange(n),d)
    for x,y in((a,b),(b,a)):
        i=innen[x];ad(x[i],y[i],be[x[i]]);r=rd&(rb[x]==2)&~ecke[x];ad(x[r],y[r],.125)
    S=csr_matrix(coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(n+m,n)));l=len(T);x,y,z=n+inv[:l],n+inv[l:2*l],n+inv[2*l:]
    return S,np.concatenate([np.stack([T[:,0],x,z],1),np.stack([x,T[:,1],y],1),np.stack([z,y,T[:,2]],1),np.stack([x,y,z],1)])
def mitte(T,n):
    """gleiche Teilung, aber linear (fuer UV-Ecken)"""
    T=np.asarray(T);E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);K=np.sort(E,1);k=K[:,0].astype(np.int64)*n+K[:,1];u,inv=np.unique(k,return_inverse=True);m=len(u);a=u//n;b=u%n
    S=csr_matrix(coo_matrix((np.concatenate([np.ones(n),np.full(2*m,.5)]),(np.concatenate([np.arange(n),n+np.arange(m),n+np.arange(m)]),np.concatenate([np.arange(n),a,b]))),shape=(n+m,n)));l=len(T);x,y,z=n+inv[:l],n+inv[l:2*l],n+inv[2*l:]
    return S,np.concatenate([np.stack([T[:,0],x,z],1),np.stack([x,T[:,1],y],1),np.stack([z,y,T[:,2]],1),np.stack([x,y,z],1)])
