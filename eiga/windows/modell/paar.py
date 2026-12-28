"""Zuordnung der Punkte zwischen den Grundfiguren f und m, damit eine Verwandlung stufenlos fliesst. python3 -I paar.py <datenordner>
Koerper: gleiche UV-Ecke. Kopf: die Netze sind fast gleich gebaut, deshalb wird entlang der Dreiecke gelaufen."""
import json,base64,sys,heapq,collections
import numpy as np
from scipy.spatial import cKDTree
S=sys.argv[1].rstrip('/')+'/';m=json.load(open(S+'manifest2.json'));TY=dict(uint16=np.uint16,uint8=np.uint8,int8=np.int8,int16=np.int16,uint32=np.uint32);D={}
for b in 'fm':
  for part in ('','h'):
    raw=base64.b64decode(json.load(open(S+b+'2'+('_head' if part else '')+'.json'))['d'])
    for k,h in m[b+part]['buf'].items():
      a=np.frombuffer(raw,TY[h['t']],h['n'],h['o']);D[b+part,k]=a.reshape(-1,3)*np.array(h['sc'])+np.array(h['lo']) if 'lo' in h else a
LEER=65535
def koerper(a,b):
  ua,ub=[D[x,'bodyU'].reshape(-1,2).astype(float) for x in(a,b)];t=cKDTree(ub);d,i=t.query(ua,k=4);pa,pb=D[a,'bodyP'],D[b,'bodyP'];o=np.full(len(ua),LEER)
  # mehrere Ecken mit derselben UV: die auf derselben Seite
  for v in range(len(ua)):
    c=[j for j,e in zip(i[v],d[v]) if e<2.5]
    if c:o[v]=min(c,key=lambda j:abs(pa[v,0]-pb[j,0])+abs(pa[v,1]-pb[j,1]))
  gut=o<LEER;r=np.linalg.norm(pa[gut]-pb[o[gut]],axis=1);print('Koerper',a,'->',b,gut.mean().round(4),'weit',np.sort(r)[-3:].round(3));return o
def netz(b,k):
  s,c=m[b+'h']['groups'][k];I=D[b+'h','I'].astype(int)[s:s+c].reshape(-1,3);P=D[b+'h','P'];r=np.round(P*2e4).astype(int);u={};ids=np.zeros(len(P),int)-1
  for v in np.unique(I):ids[v]=u.setdefault(tuple(r[v]),len(u))
  X=np.zeros((len(u),3));
  for v in np.unique(I):X[ids[v]]=P[v]
  T=ids[I];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];E={}
  for t in T:
    for q in range(3):E[(t[q],t[(q+1)%3])]=t[(q+2)%3]
  return X,T,E,ids,np.unique(I)
def komponenten(T,n):
  p=list(range(n))
  def f(i):
    while p[i]!=i:p[i]=p[p[i]];i=p[i]
    return i
  for t in T:
    a,b,c=map(f,t);p[b]=a;p[f(c)]=f(a)
  return np.array([f(i) for i in range(n)])
def ausricht(X,Y,it=25):
  lo,hi=X.min(0),X.max(0);l2,h2=Y.min(0),Y.max(0);Q=(X-lo)/(hi-lo+1e-9)*(h2-l2)+l2;t=cKDTree(Y)
  for _ in range(it):
    _,q=t.query(Q);A=np.c_[X,X*X,np.ones(len(X))];Q=A@np.linalg.lstsq(A,Y[q],rcond=None)[0]
  return Q
def lauf(A,B,Q,ta,tb,tol):
  M={int(a):int(b) for a,b in zip(ta,tb)};Y=B[0];h=[];z=0
  def push(a,b):
    nonlocal z
    c=A[2].get((b,a));d=B[2].get((M[b],M[a]))
    if c is None or d is None or int(c) in M:return
    c=int(c);d=int(d);v=(Y[M[a]]-Q[a]+Y[M[b]]-Q[b])/2;e=np.linalg.norm(Y[d]-Q[c]-v)/(np.linalg.norm(Q[a]-Q[c])+np.linalg.norm(Q[b]-Q[c])+1e-4);z+=1;heapq.heappush(h,(e,z,c,d,b,a))
  for i in range(3):push(int(ta[i]),int(ta[(i+1)%3]))
  while h:
    e,_,c,d,b,a=heapq.heappop(h)
    if c in M or e>tol:continue
    M[c]=d;push(a,c);push(c,b);push(c,a);push(b,c)
  return M
def paare(A,B,tol,n):
  X,Y=A[0],B[0];K=komponenten(A[1],len(X));Q=ausricht(X,Y);erg=collections.defaultdict(collections.Counter);ca=Q[A[1]].mean(1);T=cKDTree(Y[B[1]].mean(1));rng=np.random.default_rng(1)
  for c in np.unique(K):
    ts=np.where(K[A[1][:,0]]==c)[0];nc=(K==c).sum();best=[]
    for t in rng.permutation(ts)[:n]:
      for u in T.query(ca[t],k=5)[1]:
        for r in range(3):
          M=lauf(A,B,Q,A[1][t],np.roll(B[1][u],-r),tol);a=np.array(list(M));b=np.array(list(M.values()));best.append((len(set(b))/nc-np.median(np.linalg.norm(Q[a]-Y[b],axis=1))*30,M))
    best.sort(key=lambda x:-x[0])
    for z,M in best[:12]:
      if z<best[0][0]-.15:continue
      for a,b in M.items():erg[a][b]+=1
  M={a:c.most_common(1)[0][0] for a,c in erg.items()};N=collections.defaultdict(list)
  for a,b in M.items():N[b].append(a)
  for b,l in N.items(): # doppelt vergeben: nur der naechste bleibt, die anderen werden spaeter aus den Nachbarn ergaenzt
    if len(l)>1:
      l.sort(key=lambda a:np.linalg.norm(Q[a]-Y[b]))
      for a in l[1:]:del M[a]
  return M
def beste(A,B,ua,ub):
  """gleich viele Punkte: die insgesamt guenstigste Zuordnung nach UV und Lage"""
  from scipy.optimize import linear_sum_assignment
  Q=ausricht(A[0],B[0]);C=np.linalg.norm(Q[:,None]-B[0][None],axis=2)*1000;U=np.full(C.shape,1e9);ea=collections.defaultdict(list);eb=collections.defaultdict(list)
  for v in A[4]:ea[A[3][v]].append(ua[v])
  for v in B[4]:eb[B[3][v]].append(ub[v])
  for i in range(len(A[0])):
    for j in range(len(B[0])):U[i,j]=min(np.abs(p-q).max() for p in ea[i] for q in eb[j])
  i,j=linear_sum_assignment(C*.35+U/60);return dict(zip(i.tolist(),j.tolist()))
def kopf():
  na,nb=len(D['fh','P']),len(D['mh','P']);A2B=np.full(na,LEER);B2A=np.full(nb,LEER);ua,ub=[D[x,'U'].reshape(-1,2).astype(float) for x in('fh','mh')]
  for k in range(8):
    A,B=netz('f',k),netz('m',k);M=paare(A,B,.9,120) if k==0 else beste(A,B,ua,ub);ea=collections.defaultdict(list);eb=collections.defaultdict(list)
    for v in A[4]:ea[A[3][v]].append(v)
    for v in B[4]:eb[B[3][v]].append(v)
    for a,b in M.items():
      for v in ea[a]:A2B[v]=min(eb[b],key=lambda q:np.abs(ua[v]-ub[q]).sum())
      for v in eb[b]:B2A[v]=min(ea[a],key=lambda q:np.abs(ub[v]-ua[q]).sum())
    for x,y,uu,vv in((A2B,B2A,ua,ub),(B2A,A2B,ub,ua)):
      for v in np.where(x<LEER)[0]:
        if np.abs(uu[v]-vv[x[v]]).max()>700:x[v]=LEER # Ausreisser ergaenzen die Nachbarn
    print('Kopf',k,len(A[0]),len(B[0]),'Paare',len(M),'UV-Abstand',np.percentile([np.abs(ua[v]-ub[A2B[v]]).max() for v in A[4] if A2B[v]<LEER],[50,95,100]).round(0))
  return A2B,B2A
o={'f':koerper('f','m'),'m':koerper('m','f')};o['fh'],o['mh']=kopf()
json.dump({k:base64.b64encode(v.astype(np.uint16).tobytes()).decode() for k,v in o.items()},open(S+'paar2.json','w'));print('ok',{k:int((v==LEER).sum()) for k,v in o.items()})
