# 반지 화면의 그림(public/img의 phone-*, bands, dish, box, ring)을 만드는 Blender 장면.
# 모양·재질·조명을 모두 이 파일에서 직접 만든다. 받아 온 사진이나 모델은 없다. 폰 화면 그림만 이 사이트의 재는 화면을 찍은 것.
#   pip install bpy   (Blender 5.2, Python 3.13)
#   python scripts/pictures/render.py 장면 폭 높이 표본수 [화면그림 원의세로위치 출력이름]
#   장면: hero(폰 위의 반지) bands dish box top.  그다음 node scripts/pictures/export.mjs 로 webp를 만든다.
# 치수는 mm. 반지 안지름은 모두 17.3mm(국내 14호), top은 한 변이 30mm라 재는 화면에서 크기가 그대로 맞는다.
import bpy, sys, math
from mathutils import Vector, Matrix
name,W,H,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); tex=sys.argv[5] if len(sys.argv)>5 else None; cy=float(sys.argv[6]) if len(sys.argv)>6 else 422; out=sys.argv[7] if len(sys.argv)>7 else name
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
def mat(n,color=(1,1,1),metal=0,rough=.5,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
gold=mat('gold',(.86,.56,.27),1,.12); white=mat('white',(.80,.79,.78),1,.13)
gem=mat('gem',(1,1,1),0,0,Transmission_Weight=1,IOR=2.42)
def add(ob,m,parent=None,smooth=True):
    if m: ob.data.materials.append(m)
    if ob.name not in col.objects: col.objects.link(ob)
    if parent: ob.parent=parent
    if smooth: ob.data.polygons.foreach_set('use_smooth',[True]*len(ob.data.polygons))
    return ob
def empty(parent=None):
    e=bpy.data.objects.new('e',None); col.objects.link(e); e.parent=parent; return e
def lathe(pts,m,parent=None,n=256,closed=True): # (r,z) 옆모습을 돌린다
    v=[];f=[];k=len(pts)
    for i in range(n):
        a=2*math.pi*i/n; v+=[(r*math.cos(a),r*math.sin(a),z) for r,z in pts]
    for i in range(n):
        j=(i+1)%n
        for q in range(k if closed else k-1): p=(q+1)%k; f.append((i*k+q,j*k+q,j*k+p,i*k+p))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.validate(); me.update()
    return add(bpy.data.objects.new('l',me),m,parent)
def band(Ri,T,Wd,m,p=2.5,parent=None):
    pts=[]
    for i in range(80):
        t=i/80*2*math.pi;c,s=math.cos(t),math.sin(t); pts.append((Ri+T/2+math.copysign(abs(c)**(2/p),c)*T/2, math.copysign(abs(s)**(2/p),s)*Wd/2))
    return lathe(pts,m,parent)
def hull(v,m,parent):
    import bmesh; b=bmesh.new(); [b.verts.new(p) for p in v]; bmesh.ops.convex_hull(b,input=b.verts); me=bpy.data.meshes.new('h'); b.to_mesh(me); b.free(); return add(bpy.data.objects.new('h',me),m,parent,False)
def tube(pts,r,m,parent):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.resolution_u=16; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for q,p in zip(s.bezier_points,pts): q.co=p; q.handle_left_type=q.handle_right_type='AUTO'
    c.materials.append(m); o=bpy.data.objects.new('t',c); col.objects.link(o); o.parent=parent; return o
def ball(p,r,m,parent):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=p); o=bpy.context.object; o.parent=parent; o.data.materials.append(m); [setattr(f,'use_smooth',True) for f in o.data.polygons]
def P(r,a,z): return (r*math.cos(a),r*math.sin(a),z)
def solitaire(R=2.6,m=gold,Ri=8.65,parent=None): # 축은 z, 알은 +x
    g=empty(parent); band(Ri,1.7,2.1,m,2.5,g); s=empty(g); s.location=(Ri+1.5,0,0); s.rotation_euler=(0,math.pi/2,0); q=math.pi/8; d=.86*R; z=2.55; v=[]
    for i in range(8): v+=[P(R*.56,i*2*q,z+.32*R),P(R*.78,(i*2+1)*q,z+.2*R),P(R*.24,(i*2+1)*q,z-d*.77)]
    for i in range(16): v+=[P(R,i*q,z+.03*R),P(R,i*q,z-.03*R)]
    hull(v+[(0,0,z-d)],gem,s)
    for i in range(4):
        a=math.pi/4+i*math.pi/2; pts=[P(.3,a,-.4),P(R*.62,a,.9),P(R*1.03,a,2.45),P(R*.93,a,3.05)]; tube(pts,.24,m,s); ball(pts[-1],.3,m,s)
    bpy.ops.mesh.primitive_torus_add(major_radius=R*.56,minor_radius=.17,major_segments=80,minor_segments=16,location=(0,0,.75)); t=bpy.context.object; t.parent=s; t.data.materials.append(m); [setattr(f,'use_smooth',True) for f in t.data.polygons]
    return g
def rbox(w,d,h,x,y,z,m,r,parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=r; b.segments=10; o.data.materials.append(m); [setattr(f,'use_smooth',True) for f in o.data.polygons]; o.parent=parent; return o
def rrect(w,h,r,n=24):
    p=[]
    for cx,cy_,a in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): t=math.radians(a+90*i/n); p.append((cx+r*math.cos(t),cy_+r*math.sin(t)))
    return p
def light(x,y,z,sx,sy,power,at=(0,0,0),color=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power*1000; l.color=color; o=bpy.data.objects.new('a',l); col.objects.link(o); o.location=(x,y,z); o.rotation_euler=(Vector(at)-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
floor=True; world=.55; dark=.16
if name=='hero':
    SW,SH=71.0,71.0*844/390; B=2.1; T=7.8; ph=empty()
    def slab(w,h,r,z0,z1,m,bev=0):
        p=rrect(w,h,r); n=len(p); me=bpy.data.meshes.new('s'); me.from_pydata([(x,y,z0) for x,y in p]+[(x,y,z1) for x,y in p],[],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]); o=add(bpy.data.objects.new('s',me),m,ph,False)
        if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=6; b.limit_method='ANGLE'; b.angle_limit=.9; o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
        return o
    slab(SW+2*B,SH+2*B,10.5,0,T,mat('case',(.055,.055,.06),1,.34),.9); slab(SW+2*B-2.2,SH+2*B-2.2,9.4,T-.2,T+.03,mat('glass',(.002,.002,.002),0,.04))
    s=slab(SW,SH,8,T-.1,T+.05,None); me=s.data; me.uv_layers.new(name='uv')
    for l in me.loops: c=me.vertices[l.vertex_index].co; me.uv_layers[0].data[l.index].uv=(c.x/SW+.5,c.y/SH+.5)
    m=mat('scr',(0,0,0),0,.05); nt=m.node_tree; i=nt.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(__import__("os").path.abspath(tex)); b=nt.nodes['Principled BSDF']; nt.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.05; me.materials.append(m)
    r=solitaire(2.4,parent=ph); r.location=(0,(.5-cy/844)*SH,T+.05+1.2); r.rotation_euler=(0,math.radians(5),.75)
    ph.rotation_euler=(0,0,math.radians(-13))
    cam=((0,-190,238),(2,1,0),32.5); light(-190,-40,150,130,130,330); light(210,20,90,50,180,150); light(40,300,70,260,60,260); light(-30,-260,60,160,50,60); world=.5
elif name=='bands':
    a=empty(); band(8.65,1.5,6.4,gold,3.4,a); a.rotation_euler=(math.pi/2,0,math.radians(38)); a.location=(-7.2,3,10.15)
    b=empty(); band(8.65,1.5,2.2,white,2.4,b); b.rotation_euler=(math.pi/2,0,math.radians(-24)); b.location=(9.2,-5,10.15)
    cam=((0,-96,31),(.6,0,8.6),27); light(-50,-20,85,110,70,75); light(75,-30,45,26,90,46); light(0,70,50,150,34,34); light(-75,-60,22,20,70,22); light(20,-90,60,60,12,14)
elif name=='dish':
    p=[(24,1.2),(29.5,2.3),(33.6,5.6),(35.2,8.6),(36.0,9.0),(36.7,8.5),(35.6,5.2),(31,1.2),(26,0)]; c=[]
    for i in range(len(p)-1):
        q0,q1,q2,q3=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for k in range(10): t=k/10; c.append(tuple(.5*((2*q1[j])+(-q0[j]+q2[j])*t+(2*q0[j]-5*q1[j]+4*q2[j]-q3[j])*t*t+(-q0[j]+3*q1[j]-3*q2[j]+q3[j])*t**3) for j in (0,1)))
    lathe([(0.01,1.2)]+c+[(26,0),(0.01,0)],mat('china',(.86,.86,.85),0,.22,Coat_Weight=1,Coat_Roughness=.03),n=256,closed=False)
    r=solitaire(3.0); r.location=(-1,-4,2.85); r.rotation_euler=(0,math.radians(5.5),math.radians(-42))
    cam=((0,-90,76),(0,-1,1),43); light(-90,50,110,110,80,130); light(110,10,70,40,100,60); light(0,-110,60,120,30,22)
elif name=='box':
    red=mat('red',(.25,.008,.01),0,.42,Coat_Weight=.25,Coat_Roughness=.3); inn=mat('inn',(.82,.80,.78),0,.85,Sheen_Weight=.6)
    nt=red.node_tree; t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.6; t.inputs['Detail'].default_value=3; bm=nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value=.09; bm.inputs['Distance'].default_value=.3; co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],t.inputs['Vector']); nt.links.new(t.outputs[0],bm.inputs['Height']); nt.links.new(bm.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
    g=empty(); w=lambda *a,**k: rbox(*a,parent=k.get('p',g))
    w(58,54,4,0,0,2,red,1.3); w(58,3,25,0,-25.5,12.5,red,1.2); w(58,3,25,0,25.5,12.5,red,1.2); w(3,54,25,27.5,0,12.5,red,1.2); w(3,54,25,-27.5,0,12.5,red,1.2)
    w(51.6,23.9,20,0,-12.05,12.6,inn,5.5); w(51.6,23.9,20,0,12.05,12.6,inn,5.5)
    L=empty(g); L.location=(0,27,25.4); L.rotation_euler=(math.radians(-104),0,0)
    w(58,54,3,0,-27,17,red,1.2,p=L); w(58,3,18,0,-52.5,9,red,1.2,p=L); w(58,3,18,0,-1.5,9,red,1.2,p=L); w(3,54,18,27.5,-27,9,red,1.2,p=L); w(3,54,18,-27.5,-27,9,red,1.2,p=L); w(51,46,5,0,-27,13.2,inn,2.4,p=L)
    r=solitaire(2.9); r.rotation_euler=(math.pi/2,-math.pi/2,0); h=empty(g); r.parent=h; h.location=(0,0,27.3)
    g.rotation_euler=(0,0,math.radians(-24)); cam=((0,-196,92),(5,6,34),33.5); light(-90,-60,150,110,90,210); light(130,-40,80,40,120,120); light(-20,-150,40,130,30,40)
elif name=='top':
    r=solitaire(2.4); r.rotation_euler=(0,0,math.radians(52)); floor=False; cam=((0,0,900),(0,0,0),0); light(-90,70,190,130,130,330); light(120,-30,80,40,150,150); light(10,-130,110,150,40,120); dark=.34; world=.25
w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=world; sc.world=w; nt=w.node_tree; lp=nt.nodes.new('ShaderNodeLightPath'); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='FLOAT'; mx.inputs[2].default_value=world; mx.inputs[3].default_value=dark; nt.links.new(lp.outputs['Is Glossy Ray'],mx.inputs[0]); nt.links.new(mx.outputs[0],nt.nodes['Background'].inputs[1])
if floor:
    bpy.ops.mesh.primitive_plane_add(size=4000,location=(0,0,-.01)); f=bpy.context.object; f.data.materials.append(mat('f',(.9,.9,.9),0,1,Specular_IOR_Level=0)); f.is_shadow_catcher=True
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); col.objects.link(o); sc.camera=o; o.location=cam[0]; o.rotation_euler=(Vector(cam[1])-Vector(cam[0])).to_track_quat('-Z','Y').to_euler(); c.clip_end=9000
if name=='top': c.type='ORTHO'; c.ortho_scale=30; o.rotation_euler=(0,0,0)
else: c.angle=math.radians(cam[2])
sc.render.engine='CYCLES'; cy_=sc.cycles; cy_.samples=N; cy_.use_denoising=True; cy_.denoiser='OPENIMAGEDENOISE'; cy_.max_bounces=16; cy_.transmission_bounces=14; cy_.caustics_reflective=True; cy_.caustics_refractive=True; cy_.sample_clamp_indirect=6; cy_.time_limit=50
sc.render.threads_mode='FIXED'; sc.render.threads=6
sc.render.film_transparent=True; sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=__file__.replace('\\','/').rsplit('/',1)[0]+'/'+out+'.png'
bpy.ops.render.render(write_still=True)
