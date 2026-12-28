"""Ansicht mit Blender (Cycles, CPU). Rumpf traegt immer einen glatten Anzug. ../bl/bin/python blick.py f A|P bild.png [ausschnitt]"""
import sys,bpy,numpy as np;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
O='/tmp/claude-0/s/361816611995/scratchpad/pro/modell/zw/'
def leer():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=24;s.cycles.use_denoising=True;s.render.film_transparent=False;s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.68,.75,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
    l=bpy.data.lights.new('s','SUN');l.energy=2.6;l.angle=.15;o=bpy.data.objects.new('s',l);o.rotation_euler=(.75,.25,.7);s.collection.objects.link(o);return s
def farbe(n,c,r=.6):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;return m
def netz(name,P,F,mats,idx=None,sub=0,glatt=True):
    """unsere Achsen: y oben, z vorn -> Blender: z oben, -y vorn"""
    P=np.asarray(P);Q=np.stack([P[:,0],-P[:,2],P[:,1]],1);m=bpy.data.meshes.new(name);m.from_pydata(Q.tolist(),[],[list(map(int,f)) for f in F]);
    for x in mats:m.materials.append(x)
    if idx is not None:m.polygons.foreach_set('material_index',np.asarray(idx,np.int32))
    m.polygons.foreach_set('use_smooth',np.full(len(m.polygons),glatt));m.update();o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o)
    if sub:d=o.modifiers.new('s','SUBSURF');d.levels=d.render_levels=sub
    return o
def kamera(ziel,winkel,hoehe,breite,hoch=0,abst=4):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(hoehe,breite);o=bpy.data.objects.new('c',c);a=np.radians(winkel);e=np.radians(hoch);d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]);z=np.array([ziel[0],-ziel[2],ziel[1]]);o.location=(z+d*abst).tolist();o.rotation_euler=(np.pi/2-e,0,a);s.collection.objects.link(o);return o
def bild(cam,w,h,pfad):
    s=bpy.context.scene;s.camera=cam;s.render.resolution_x=w;s.render.resolution_y=h;s.render.filepath=pfad;bpy.ops.render.render(write_still=True)
def anzug(P,F,maske,n=14,ab=.0035):
    """glatter Anzug ueber dem Rumpf: Netz im Bereich geglaettet und nach aussen gesetzt"""
    from passen import nachbarn
    A=nachbarn(F,len(P));Q=P.copy();k=maske[:,None]
    for _ in range(n):Q=Q*(1-.6*k)+.6*k*(A@Q)
    N=np.zeros_like(Q);F=np.asarray(F);c=np.cross(Q[F[:,2]]-Q[F[:,0]],Q[F[:,3]]-Q[F[:,1]])
    for i in range(4):np.add.at(N,F[:,i],c)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);return Q+N*ab*k
def zusammen(L,aus):
    from PIL import Image
    I=[Image.open(p) for p in L];w=sum(i.width for i in I);h=max(i.height for i in I);o=Image.new('RGB',(w,h));x=0
    for i in I:o.paste(i,(x,0));x+=i.width
    o.save(aus)
if __name__=='__main__':
    from koerper import HB,BI
    wer,wo,aus=sys.argv[1:4];aus_=sys.argv[4] if len(sys.argv)>4 else 'ganz';D=np.load(O+wer+'2.npz');P=D[wo] if wo!='alt' else D['P'];F=D['F'];w=D['w'];b=np.zeros(len(P),bool);b[D['body']]=1
    arm=w[:,[i for i,x in enumerate(HB) if any(k in x for k in('LowerArm','Hand','Thumb','Index','Middle','Ring','Little'))]].sum(1);ua=w[:,[BI['leftUpperArm'],BI['rightUpperArm']]].sum(1);ul=w[:,[BI['leftUpperLeg'],BI['rightUpperLeg']]].sum(1);ll=w[:,[i for i,x in enumerate(HB) if any(k in x for k in('LowerLeg','Foot','Toes'))]].sum(1);ko=w[:,[BI['head'],BI['leftEye'],BI['rightEye']]].sum(1);T=D['T'];q=D['pA']
    kn=q[BI['leftLowerLeg']][1];hy=q[BI['leftUpperLeg']][1];tl=(hy-P[:,1])/(hy-kn);m=np.clip(1-arm*1.5-ll*2-ko*2,0,1)*(tl<.62)*(P[:,1]<q[BI['neck']][1]-.005);m=m*(1-(ua>.8)*1.)
    Q=anzug(P,F,m);s=leer();mats=[farbe('haut',(.80,.52,.42)),farbe('anzug',(.045,.07,.14),.5)];idx=(m[F].mean(1)>.5).astype(int);netz('k',Q,F,mats,idx,1)
    G={'ganz':[((0,.86,0),a,1.75,.95,0) for a in(0,45,90,180)],'hand':[(tuple(P[w[:,BI['leftHand']]>.5].mean(0)+[0,-.03,0]),a,.24,.24,e) for a,e in((0,0),(90,0),(180,0),(270,0))],'schulter':[((.05,q[BI['neck']][1]-.03,0),a,.46,.46,e) for a,e in((0,10),(50,20),(180,10),(230,20))],'bein':[((.09,q[BI['leftLowerLeg']][1]-.05,0),a,1.0,.5,0) for a in(0,45,90,180)],'fuss':[(tuple(P[w[:,BI['leftToes']]>.5].mean(0)+[0,.03,-.05]),a,.30,.30,e) for a,e in((0,25),(60,20),(90,5),(180,10))]}[aus_]
    L=[]
    for i,(z,a,h,b_,e) in enumerate(G):p=f'/tmp/claude-0/_b{i}.png';W=int(640*b_/h) if b_<h else 640;bild(kamera(z,a,h,b_,e),W,640,p);L.append(p)
    zusammen(L,aus)
