# Blender 5, offline. The only coordinates are scan pixels and display layers.
from pathlib import Path
from mathutils import Vector
import sys, json, math, hashlib, re, argparse, bpy, bmesh

def need(ok, msg):
    if not ok: raise ValueError(msg)

cli = argparse.ArgumentParser()
cli.add_argument('definition',type=Path)
cli.add_argument('output',type=Path)
a = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
base, out = a.definition.resolve().parent, a.output.resolve()
d = json.loads(a.definition.read_text(encoding='utf-8-sig'))
stem = d['slug']
need(re.fullmatch(r'[A-Za-z0-9_-]{1,50}',stem) and d['schema']==1, 'schema or slug')
out.mkdir(parents=True,exist_ok=True)
photo=(base/d['picture']).resolve()
need(photo.parent==base and photo.suffix.lower() in ('.png','.jpg','.jpeg'), 'local image required')
need(hashlib.sha256(photo.read_bytes()).hexdigest()==d['imageHash'],'source image has changed')
W,H = d['size']
u,v,width,height=d['bounds']
need(0<=u<u+width<=W and 0<=v<v+height<=H,'plate must be inside the scan')
cx,cy=(u+width/2,v+height/2)
F={f['id']:f for f in d['features']}
need(len(F)==len(d['features']) and d['sourceIds'] and len(F)>0,'source and unique objects required')
for f in F.values():
    x,y,p,q=f['box']
    need(f['shown'] and f['limit'] and f['loc'] and 0<=x<x+p<=W and 0<=y<y+q<=H,'source window or boundary missing')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
if hasattr(bpy.context.preferences.filepaths,'file_preview_type'):
    bpy.context.preferences.filepaths.file_preview_type='NONE'
scene=bpy.context.scene
scene.unit_settings.system='NONE'
scene['caption']=d['title']+' | '+d['note']
scene['origin']=d['imageHash']
scene.render.resolution_x,scene.render.resolution_y,scene.render.resolution_percentage=1600,1080,100
scene.render.engine='CYCLES'
scene.cycles.samples=18
scene.world=bpy.data.worlds.new('Paper studio')
scene.world.color=(.78,.77,.65)
img=bpy.data.images.load(str(photo))
need(tuple(img.size)==(W,H),'page dimensions changed')
img.pack()
img.filepath='//'+photo.name
mats={}
colors={'edge':'997456','back':'e0c899','sheet':'fff9ea','water':'347c7b','shore':'194d53','land':'fffef5','cut':'b89063','rim':'37605c','road':'ebc281','bridge':'a33e21','top':'e67c44','rimtop':'4d776c'}
for role,col in colors.items():
    mat=bpy.data.materials.new(role)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    rgba=tuple((int(col[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1.0,)
    shader.inputs['Base Color'].default_value=rgba
    shader.inputs['Roughness'].default_value=.87
    mat.diffuse_color=rgba
    if role in ('land','sheet'):
        node=mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image=img
        node.location=(-560,230)
        mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
    mats[role]=mat
groups={}
for i, name in [('base','图纸与装帧')]+[(f['id'],f['title']) for f in F.values()]:
    col=bpy.data.collections.new(name)
    scene.collection.children.link(col)
    groups[i]=col
parts=[]
# Use the same evaluated triangles for the Blender file, the portable mesh and the browser.
def make(sid,title,low,top,vv,ff):
    me=bpy.data.meshes.new(title)
    me.from_pydata([((x-cx)/100,(cy-y)/100,z*min(3,max(.12,width/1518))/100) for x,y,z in vv],[],ff)
    me.update()
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me);bm.free()
    me.update()
    me.materials.append(mats[low]);me.materials.append(mats[top])
    uv=me.uv_layers.new(name='Scan')
    xx=[[round(p.co.x*100+cx,3),round(cy-p.co.y*100,3),round(p.co.z*100,3)] for p in me.vertices]
    gg=[[],[]]
    for poly in me.polygons:
        layer=int(poly.normal.z>.92)
        poly.material_index=layer
        gg[layer].extend(poly.vertices)
        for j in poly.loop_indices:
            x,y,_=xx[me.loops[j].vertex_index]
            uv.data[j].uv=(x/W,1-y/H)
    ob=bpy.data.objects.new(title,me)
    ob['plate_id']=sid
    ob['source_ids']=' / '.join(d['sourceIds'])
    ob['source_sha256']=d['imageHash']
    ob['limitation']=F[sid]['limit'] if sid in F else d['note']
    groups[sid].objects.link(ob)
    parts.append(dict(id=sid,title=title,roles=[low,top],v=[a for p in xx for a in p],i=gg))
def points(p):
    need(all(0<=x<=W and 0<=y<=H for x,y in p),'control point outside source')
    return p
def solid(sid,title,p,b,t,m,n):
    p=points(p)
    k=len(p)
    need(k>=3,'polygon too short')
    faces=[tuple(range(k)),tuple(range(k,k*2))]
    for j in range(k):faces.append((j,(j+1)%k,(j+1)%k+k,j+k))
    make(sid,title,m,n,[(x,y,z) for z in [b,t] for x,y in p],faces)
def strips(sid,title,paths,thick,b,t,m,n,closed=False):
    thick*=min(3,max(.12,width/1518))
    verts=[];faces=[]
    for p in paths:
        p=points(p)
        start=len(verts)
        N=len(p)
        need(N>=2,'stroke too short')
        for j,(x,y) in enumerate(p):
            def normal(a,c):
                dx=p[c][0]-p[a][0];dy=p[c][1]-p[a][1];r=math.hypot(dx,dy)
                need(r>0,'repeated vertex')
                return Vector((-dy/r,dx/r))
            back=normal(j-1,j) if j or closed else normal(0,1)
            ahead=normal(j,(j+1)%N) if j<N-1 or closed else back
            avg=(back+ahead).normalized()
            shift=avg*(thick*.5/max(.65,avg.dot(back)))
            for z in [b,t]:
                for s in [-1,1]:verts.append((x+s*shift.x,y+s*shift.y,z))
        for j in range(N if closed else N-1):
            l=start+j*4;r=start+((j+1)%N)*4
            faces.extend([(l,l+1,r+1,r),(l+2,r+2,r+3,l+3),(l,r,r+2,l+2),(l+1,l+3,r+3,r+1)])
        if not closed:
            for j in (start,start+(N-1)*4): faces.append((j,j+2,j+3,j+1))
    make(sid,title,m,n,verts,faces)

def rect(p):
    p=min(p,u,v,W-u-width,H-v-height)
    return [(u-p,v-p),(u+width+p,v-p),(u+width+p,v+height+p),(u-p,v+height+p)]
solid('base','装帧底托',rect(7),-31,-9,'edge','back')
solid('base','原图纸面',rect(0),-9,0,'back','sheet')
for x in d['areas']:
    i=x['id'];p=x['points'];t=F[i]['title']
    if x['kind']=='water':
        solid(i,t,p,.05,2,'shore','water')
        strips(i,t+' · 摹线',[p],1.8,1.9,3,'shore','shore',True)
    elif x['kind']=='land':
        solid(i,t,p,0,16,'cut','land')
        strips(i,t+' · 外廓',[p],8.4,15.8,25,'rim','rimtop',True)
    else: raise ValueError('unknown area type')
for x in d['paths']:
    i=x['id'];t=F[i]['title'];pp=x['paths']
    if x['kind']=='line':strips(i,t,pp,4.1,16.1,18.5,'cut','road')
    elif x['kind'] in ('link','symbol'):strips(i,t,pp,14.5,20.2,29,'bridge','top')
    else:raise ValueError('unknown path type')
need(set(p['id'] for p in parts)==set(F)|{'base'},'feature without matching geometric evidence')
cam=bpy.data.objects.new('图版相机',bpy.data.cameras.new('Page'))
scene.collection.objects.link(cam);scene.camera=cam
cam.data.type='ORTHO';cam.data.ortho_scale=max(width*1.24,height*1.6)/100
cam.location=(3,-14,16);cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
sun=bpy.data.objects.new('阅图灯',bpy.data.lights.new('Studio','SUN'))
scene.collection.objects.link(sun);sun.data.energy=2.4;sun.data.angle=.16
sun.rotation_euler=Vector((.6,-.6,-1)).to_track_quat('-Z','Y').to_euler()
bpy.ops.wm.save_as_mainfile(filepath=str(out/(stem+'.blend')),compress=True)
status=bpy.ops.export_scene.gltf(filepath=str(out/(stem+'.glb')),export_format='GLB',export_extras=True,export_cameras=False,export_lights=False,export_yup=True)
need('FINISHED' in status,'GLB export failed')
outdata={'slug':stem,'hash':d['imageHash'],'definition':hashlib.sha256(a.definition.read_bytes()).hexdigest(),'version':bpy.app.version_string,'parts':parts}
(out/(stem+'.mesh.json')).write_text(json.dumps(outdata,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print('MODEL_OK',stem,len(parts),sum(len(g) for p in parts for g in p['i'])//3)
