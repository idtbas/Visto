"""Schneiderei: Kleidungsstuecke aus dem Koerper schneiden, in natuerlicher Haltung fallen lassen (Blender-Stoffsimulation), zurueckrechnen, fertig naehen.
../bl/bin/python -I naeh.py [name ...]"""
import bpy,sys,json,base64,time;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix,coo_matrix,diags,vstack,identity
from unterteil import loop
S0='/tmp/claude-0/s/361816611995/scratchpad/';ZIEL=S0+'pro/daten/';O=S0+'pro/modell/zw/'
def st(a,b,x):t=np.clip((np.asarray(x,float)-a)/(b-a),0,1);return t*t*(3-2*t)
def ein(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def normalen(P,T):
    n=np.zeros_like(P);c=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],c)
    return ein(n)
def lies(datei,buf):
    b=base64.b64decode(json.load(open(datei))['d']);A={}
    for k,h in buf.items():
        a=np.frombuffer(b,np.dtype(h['t']),h['n'],h['o'])
        if 'lo' in h:a=(a.reshape(-1,3)*np.array(h['sc'])+np.array(h['lo']))
        A[k]=a
    return A
def rotz(w):c,s=np.cos(w),np.sin(w);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def rotx(w):c,s=np.cos(w),np.sin(w);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def roty(w):c,s=np.cos(w),np.sin(w);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
class Leib:
    def __init__(s,wer):
        s.wer=wer;m=json.load(open(ZIEL+'manifest2.json'))[wer];A=lies(ZIEL+wer+'2.json',m['buf']);P=A['bodyP'];I=A['bodyI'].reshape(-1,3).astype(int);s.nv=len(P);k=np.round(P*2e4).astype(np.int64);_,rep,idd=np.unique(k,axis=0,return_index=True,return_inverse=True);idd=idd.ravel();s.id=idd;s.rep=rep;s.Pw=P[rep];n=len(rep);T=idd[I];s.Tw=T;nb=len(m['bones']);W=np.zeros((n,nb));J_=A['bodyJ'].reshape(-1,4)[rep];W_=A['bodyW'].reshape(-1,4)[rep]/255.
        for q in range(4):np.add.at(W,(np.arange(n),J_[:,q]),W_[:,q])
        s.W=W;s.bones=m['bones'];s.par=m['parent'];s.J=np.array(m['joint'],float);s.B={b:i for i,b in enumerate(m['bones'])};s.lm=m['lm'];S,T1=loop(T,n);s.S=S;s.P1=S@s.Pw;s.W1=S@W;s.T1=T1;s.N1=normalen(s.P1,T1);s.zone(P)
        A2=coo_matrix((np.ones(len(T)*6),(np.concatenate([T[:,0],T[:,1],T[:,2],T[:,1],T[:,2],T[:,0]]),np.concatenate([T[:,1],T[:,2],T[:,0],T[:,0],T[:,1],T[:,2]]))),shape=(n,n)).tocsr();A2.data[:]=1;g=np.asarray(A2.sum(1)).ravel();s.Gl=diags(1/(g+1))@(A2+identity(n))
        s.pose()
    def j(s,b):return s.J[s.B[b]]
    def zone(s,P):
        L=s.lm;P=s.P1;y=P[:,1];s.u=np.interp(y,[L['cr']-.3,L['cr'],L['na'],L['ni'],L['no'],L['no']+.3],[-.3/(L['na']-L['cr']),0,1,2,3,3+.3/.12]);arm=np.array([any(k in b for k in('UpperArm','LowerArm','Hand','Thumb','Index','Middle','Ring','Little')) for b in s.bones]);s.arm=s.W1[:,arm].sum(1);bein=np.array([any(k in b for k in('UpperLeg','LowerLeg','Foot','Toes')) for b in s.bones]);s.bein=s.W1[:,bein].sum(1);s.seite=np.sign(P[:,0])
    def lbs(s,R):
        n=len(s.bones);G=np.zeros((n,3,3));t=np.zeros((n,3))
        for i in range(n):
            r=R.get(i,np.eye(3));p=s.par[i]
            if p<0:G[i]=r;t[i]=s.J[i]
            else:G[i]=G[p]@r;t[i]=t[p]+G[p]@(s.J[i]-s.J[p])
        return G,t-np.einsum('nij,nj->ni',G,s.J)
    def pose(s,arm=58,schulter=5,ell=9,bein=2.5):
        s.gleich();R={}
        for sd,v in(('left',1),('right',-1)):R[s.B[sd+'Shoulder']]=rotz(-v*np.radians(schulter));R[s.B[sd+'UpperArm']]=rotz(-v*np.radians(arm-schulter));R[s.B[sd+'LowerArm']]=roty(-v*np.radians(ell));R[s.B[sd+'UpperLeg']]=rotz(v*np.radians(bein));R[s.B[sd+'Foot']]=rotz(-v*np.radians(bein))
        s.G,s.t=s.lbs(R);s.PA=s.hin(s.PP,s.W1);s.NA=normalen(s.PA,s.T1);s.baum=cKDTree(s.PA)
    def gleich(s,vox=.0085):
        """Schneidernetz: gleichmaessige Vierecke ueber dem ganzen Koerper, daraus die Schneiderpuppe ohne Mulden und Einzelheiten"""
        import bmesh,mathutils
        from mathutils.bvhtree import BVHTree
        G,t=s.lbs({s.B['leftUpperLeg']:rotz(np.radians(12)),s.B['rightUpperLeg']:rotz(-np.radians(12))});M=np.einsum('vb,bij->vij',s.W1,G);Q=np.einsum('vij,vj->vi',M,s.P1)+s.W1@t
        bpy.ops.wm.read_factory_settings(use_empty=True);m=bpy.data.meshes.new('k');m.from_pydata(Q.tolist(),[],s.T1.tolist());b=bmesh.new();b.from_mesh(m);bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary],sides=0);bmesh.ops.triangulate(b,faces=b.faces[:]);b.to_mesh(m);b.free();o=bpy.data.objects.new('k',m);bpy.context.scene.collection.objects.link(o);r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=vox;r.use_smooth_shade=True
        e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;V=np.zeros(len(e.vertices)*3);e.vertices.foreach_get('co',V);V=V.reshape(-1,3);F=np.array([p.vertices[:] for p in e.polygons]);n=len(V)
        d1=np.linalg.norm(V[F[:,0]]-V[F[:,2]],axis=1);d2=np.linalg.norm(V[F[:,1]]-V[F[:,3]],axis=1);k=(d1<=d2)[:,None];T=np.concatenate([np.where(k,F[:,[0,1,2]],F[:,[0,1,3]]),np.where(k,F[:,[0,2,3]],F[:,[1,2,3]])]);L,_=nachbar(T,n);baum=BVHTree.FromPolygons(Q.tolist(),s.T1.tolist())
        for q in range(9):
            V=V+.5*(L@V-V);ix=[];pt=[]
            for v in V:c,_,f,_=baum.find_nearest(mathutils.Vector(v));ix.append(f);pt.append(c)
            V=np.array(pt)
        tri=s.T1[np.array(ix)];a,b_,c=Q[tri[:,0]],Q[tri[:,1]],Q[tri[:,2]];v0,v1,v2=b_-a,c-a,V-a;d00=(v0*v0).sum(1);d01=(v0*v1).sum(1);d11=(v1*v1).sum(1);d20=(v2*v0).sum(1);d21=(v2*v1).sum(1);de=d00*d11-d01*d01+1e-18;y=(d11*d20-d01*d21)/de;z=(d00*d21-d01*d20)/de;w=np.clip(np.stack([1-y-z,y,z],1),0,1);w/=w.sum(1,keepdims=True)
        M0=csr_matrix((w.ravel(),(np.repeat(np.arange(n),3),tri.ravel())),shape=(n,len(s.P1)));s.S=M0@s.S;s.P1=M0@s.P1;s.W1=M0@s.W1;s.T1=T
        for q in('u','arm','bein'):setattr(s,q,M0@getattr(s,q))
        k=((1-s.arm)*st(-.45,-.1,s.u)*(1-st(3.0,3.4,s.u)))[:,None];P=s.P1.copy()
        for _ in range(26):P=P+.6*k*(L@P-P)
        N=normalen(P,T);Z=P+N*.0035*k;P=Z.copy()
        for _ in range(90):
            P=P+.6*k*(L@P-P);d=((P-Z)*N).sum(1);P=P+N*(np.maximum(0,-d)*k[:,0])[:,None]
        s.PP=P;s.NP=normalen(P,T);s.N1=normalen(s.P1,T);print(s.wer,'Schneidernetz',n)
    def hin(s,P,W):M=np.einsum('vb,bij->vij',W,s.G);return np.einsum('vij,vj->vi',M,P)+W@s.t
    def her(s,P,W):M=np.einsum('vb,bij->vij',W,s.G);return np.einsum('vij,vj->vi',np.linalg.inv(M),P-W@s.t)
def schneide(T,phi,snap=.18):
    """Dreiecke an phi=0 abschneiden -> (Matrix neu x alt, T, Randpunkte)"""
    phi=phi.copy();n=len(phi);E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);E=np.unique(np.sort(E,1),axis=0);a,b=E.T;kreuz=phi[a]*phi[b]<0;a,b=a[kreuz],b[kreuz];t=phi[a]/(phi[a]-phi[b]);Z={}
    # Punkte dicht an der Schnittlinie auf die Linie ziehen
    zieh={}
    for i,j,q in zip(np.r_[a,b],np.r_[b,a],np.r_[t,1-t]):
        if q<snap and (i not in zieh or q<zieh[i][1]):zieh[i]=(j,q)
    R=[np.arange(n)];C=[np.arange(n)];D=np.ones(n)
    for i,(j,q) in zieh.items():D[i]=1-q;R.append([i]);C.append([j]);phi[i]=0.
    V=[D]+[np.array([q]) for _,(j,q) in zieh.items()]
    kreuz=phi[a]*phi[b]<0;a,b=a[kreuz],b[kreuz];t=phi[a]/(phi[a]-phi[b]);m=len(a);R+=[n+np.arange(m)]*2;C+=[a,b];V+=[1-t,t];kn={(x,y):n+i for i,(x,y) in enumerate(zip(a.tolist(),b.tolist()))};K=lambda x,y:kn[(x,y) if x<y else (y,x)]
    aus=[];s=np.sign(phi)
    for tri in T:
        g=s[tri]
        if (g>=0).all() and (g>0).any():aus.append(tri.tolist());continue
        if (g<=0).all():continue
        P=[]
        for k in range(3):
            i,j=tri[k],tri[(k+1)%3]
            if s[i]>=0:P.append(int(i))
            if s[i]*s[j]<0:P.append(K(int(i),int(j)))
        for k in range(1,len(P)-1):aus.append([P[0],P[k],P[k+1]])
    aus=np.array(aus);M=csr_matrix(coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(n+m,n)));use,inv=np.unique(aus,return_inverse=True);return M[use],inv.reshape(-1,3)
def rand_(T):
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);k=np.sort(E,1);_,i,c=np.unique(k,axis=0,return_index=True,return_counts=True);return E[i[c==1]]
def ringe(T):
    """Randkanten zu geordneten Ringen"""
    E=rand_(T);nx={};
    for a,b in E:nx.setdefault(int(a),[]).append(int(b))
    R=[]
    while nx:
        a=next(iter(nx));r=[a]
        while True:
            l=nx.get(r[-1])
            if not l:break
            b=l.pop();
            if not l:del nx[r[-1]]
            if b==r[0]:break
            r.append(b)
        if len(r)>5:R.append(np.array(r))
    return R
def nachbar(T,n,rand_fest=True):
    """Glaettung: innen Mittel der Nachbarn, am Rand nur entlang des Rands"""
    a=np.concatenate([T[:,0],T[:,1],T[:,2],T[:,1],T[:,2],T[:,0]]);b=np.concatenate([T[:,1],T[:,2],T[:,0],T[:,0],T[:,1],T[:,2]]);A=coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)).tocsr();A.data[:]=1;E=rand_(T);r=np.zeros(n,bool);r[E.ravel()]=1;D=diags((~r).astype(float));Q=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr();A=D@A+Q;g=np.asarray(A.sum(1)).ravel();return diags(1/np.maximum(g,1))@A,r
def taubin(P,L,k=4,l=.5,m=-.52):
    for _ in range(k):P=P+l*(L@P-P);P=P+m*(L@P-P)
    return P
_sz=0
def sim(P,T,L,pin,weit=.05,frames=45,biege=.5,zug=15,masse=.3,abst=.004,selbst=False,druck=0,reib=5,schwer=1.):
    """Stofffall in Blender: P Start (A-Haltung)"""
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames+2;sc.gravity=(0,-9.81*schwer,0)
    def ob(n,P,T):m=bpy.data.meshes.new(n);m.from_pydata(P.tolist(),[],T.tolist());o=bpy.data.objects.new(n,m);sc.collection.objects.link(o);return o
    k=ob('leib',L.PA,L.T1);k.modifiers.new('c','COLLISION');k.collision.thickness_outer=.0015;k.collision.thickness_inner=.02;k.collision.cloth_friction=reib;k.collision.damping=.6
    o=ob('stoff',P,T);g=o.vertex_groups.new(name='fest')
    for i in np.where(pin>.01)[0]:g.add([int(i)],float(pin[i]),'REPLACE')
    c=o.modifiers.new('s','CLOTH');s=c.settings;s.quality=7;s.mass=masse/ max(1,1);s.air_damping=2.;s.tension_stiffness=zug;s.compression_stiffness=zug*.7;s.shear_stiffness=zug*.4;s.bending_stiffness=biege;s.tension_damping=8;s.compression_damping=8;s.shear_damping=8;s.vertex_group_mass='fest';s.pin_stiffness=1.;s.shrink_min=-weit
    if druck:s.use_pressure=True;s.uniform_pressure_force=druck
    c.collision_settings.use_collision=True;c.collision_settings.collision_quality=3;c.collision_settings.distance_min=abst
    if selbst:c.collision_settings.use_self_collision=True;c.collision_settings.self_distance_min=.003
    c.point_cache.frame_start=1;c.point_cache.frame_end=frames+2;t=time.time()
    for f in range(1,frames+1):sc.frame_set(f)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());Q=np.zeros(len(P)*3);e.data.vertices.foreach_get('co',Q);print(f'   Fall: {len(P)} Punkte, {time.time()-t:.0f} s');return Q.reshape(-1,3)
def raus(P,L,ab,k=3):
    """aus dem Koerper schieben (A-Haltung)"""
    for _ in range(k):
        d,i=L.baum.query(P,k=5);w=1/(d+.002);w/=w.sum(1,keepdims=True);n=ein((L.NA[i]*w[:,:,None]).sum(1));h=(((P[:,None]-L.PA[i])*L.NA[i]).sum(2)*w).sum(1);P=P+n*np.clip(ab-h,0,.02)[:,None]
    return P
def gross(M,T,ab=.06):
    """kleine lose Fetzen weglassen"""
    from scipy.sparse.csgraph import connected_components
    n=M.shape[0];A=coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(n,n));_,l=connected_components(A,False);g=np.bincount(l[T[:,0]]);ok=g[l[T[:,0]]]>ab*g.max();T=T[ok];u,inv=np.unique(T,return_inverse=True);return M[u],inv.reshape(-1,3)
class Stueck:
    """Ein Kleidungsstueck: Lage aus Stoff (Punkte als Mischung der Koerperpunkte plus Abstand)"""
    def __init__(s,L,phi,off,ruhe=24,glatt=.5,zone=None):
        s.L=L;M,T=schneide(L.T1,phi);M,T=gross(M,T);s.M=M;s.T=T;s.P0=M@L.PP;s.N0=ein(M@L.NP);s.W=M@L.W1;s.phi=np.maximum(0,M@phi);o=np.broadcast_to(off,len(L.P1)).astype(float);s.off=M@o;s.L_,s.rd=nachbar(T,len(s.P0));P=s.P0+s.N0*s.off[:,None]
        for _ in range(ruhe):
            P=P+glatt*(s.L_@P-P);d=((P-s.P0)*s.N0).sum(1);P=P+s.N0*np.maximum(0,s.off-d)[:,None]
        s.P=P;s.Bd=M@L.S  # Bindung an das Steuernetz
    def falle(s,pin,nach=3,ab=.0035,halt=None,**k):
        vor=s.P.copy()
        A=s.L.hin(s.P,s.W);
        for _ in range(8):A=A+.4*(s.L_@A-A)*(1-s.rd)[:,None]
        ab=np.maximum(ab,0)+0.*pin;A=raus(A,s.L,ab+.001,2);Q=sim(A,s.T,s.L,pin,**k);Q=taubin(Q,s.L_,nach);Q=raus(Q,s.L,ab);Q=taubin(Q,s.L_,1);s.P=s.L.her(Q,s.W)
        if halt is not None:s.P=s.P+halt[:,None]*(vor-s.P)
        s.A=s.L.hin(s.P,s.W);return s
    def feiner(s,k=1):
        for _ in range(k):
            S,T=loop(s.T,len(s.P));s.P=S@s.P;s.W=S@s.W;s.phi=S@s.phi;s.Bd=S@s.Bd;s.P0=S@s.P0;s.N0=ein(S@s.N0);s.off=S@s.off;s.T=T
            if hasattr(s,'A'):s.A=S@s.A
        s.L_,s.rd=nachbar(s.T,len(s.P));s.N=normalen(s.P,s.T);return s
