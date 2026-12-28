"""Kleidungsstuecke ansehen (nur der Stoff, ohne Koerper). ../bl/bin/python -I schau.py bild.png P1,T1 ... """
import bpy,mathutils,numpy as np
def bild(datei,stuecke,blicke=((0,0),(150,0)),mitte=(0,1.15,0),gr=1.0,px=520):
    import os;teile=[]
    for i,(az,el) in enumerate(blicke):
        bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=10;sc.cycles.device='CPU';sc.render.resolution_x=px;sc.render.resolution_y=px;sc.render.film_transparent=False;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.7,1);w.node_tree.nodes['Background'].inputs[1].default_value=.55
        for P,T,f in stuecke:
            m=bpy.data.meshes.new('a');m.from_pydata(np.asarray(P).tolist(),[],np.asarray(T).tolist());m.polygons.foreach_set('use_smooth',np.ones(len(T),bool));o=bpy.data.objects.new('a',m);sc.collection.objects.link(o);k=bpy.data.materials.new('k');k.use_nodes=True;k.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*f,1);k.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.8;m.materials.append(k)
        a=np.radians(az);c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=gr;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);sc.camera=o;v=mathutils.Vector((np.sin(a)*np.cos(el),np.sin(el),np.cos(a)*np.cos(el)));o.location=mathutils.Vector(mitte)+v*4;z=v;x=mathutils.Vector((0,1,0)).cross(z).normalized();y=z.cross(x);o.matrix_world=mathutils.Matrix(((x.x,y.x,z.x,o.location.x),(x.y,y.y,z.y,o.location.y),(x.z,y.z,z.z,o.location.z),(0,0,0,1)))
        l=bpy.data.lights.new('l','SUN');l.energy=3.2;l.angle=.05;q=bpy.data.objects.new('l',l);sc.collection.objects.link(q);d=(z*.7+y*.9-x*.8).normalized();q.rotation_euler=d.to_track_quat('Z','Y').to_euler();sc.render.filepath=f'/tmp/claude-0/_s{i}.png';sc.view_settings.view_transform='Standard';bpy.ops.render.render(write_still=True);teile.append(f'/tmp/claude-0/_s{i}.png')
    from PIL import Image
    I=[Image.open(t).convert('RGB') for t in teile];B=Image.new('RGB',(px*len(I),px));[B.paste(im,(px*i,0)) for i,im in enumerate(I)];B.save(datei);[os.remove(t) for t in teile]
