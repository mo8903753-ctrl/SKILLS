"""Original fictional tabletop receiver. Blender 5. Use only for testing the pipelines."""
import bpy as b, sys, math
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
def material(name,c,m=0,r=.38):
    a=b.data.materials.new(name)
    a.diffuse_color=(*c,1)
    a.metallic=m
    a.roughness=r
    a.use_nodes=True
    bs=a.node_tree.nodes.get('Principled BSDF').inputs
    bs['Base Color'].default_value=(*c,1)
    bs['Metallic'].default_value=m
    bs['Roughness'].default_value=r
    return a
ivory=material('stone',(.79,.73,.58),.32)
ink=material('ink',(.012,.014,.012),.23)
copper=material('signal',(.92,.105,.01),.42,.23)
tin=material('silver',(.45,.44,.38),.9,.29)
def part(name,size,loc,mat,edge=.001,cyl=False):
    if cyl:b.ops.mesh.primitive_cylinder_add(vertices=96,radius=size[0]/2,depth=size[1],rotation=(math.pi/2,0,0),location=loc)
    else:
        b.ops.mesh.primitive_cube_add(location=loc)
        b.context.object.dimensions=size
    o=b.context.object
    o.name=name
    o.data.materials.append(mat)
    b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    mod=o.modifiers.new('edge','BEVEL')
    mod.width=edge
    mod.segments=5
    o.modifiers.new('normals','WEIGHTED_NORMAL')
    return o
part('Body',(.24,.081,.126),(0,0,.071),ivory,.012)
part('Baffle',(.135,.002,.095),(-.035,-.0416,.071),ink,.0008)
for j in range(32):part('Fin%02d'%j,(.0022,.004,.094),(-.100+j*.0042,-.0447,.071),ivory,.001)
part('Ring',(.059,.004),(.07,-.0426,.062),ink,.001,True)
part('Dial',(.054,.014),(.07,-.0518,.062),copper,.002,True)
part('Pointer',(.0016,.0006,.01),(.07,-.0592,.081),ivory,.0002)
for j in range(9):part('Mark%02d'%j,(.0015,.0008,.004 if j%4==0 else .002),(.046+j*.006,-.041,.109),ink,.0003)
for x in [-.08,.08]:part('Stand',(.028,.045,.0079),(x,0,.00395),ink,.002)
dial=b.data.objects['Dial']
marker=b.data.objects['Pointer']
old=marker.matrix_world.copy()
marker.parent=dial
marker.matrix_world=old
b.ops.export_scene.gltf(filepath=str(out/'study.glb'),export_apply=True,export_cameras=False,export_lights=False)
b.ops.wm.save_as_mainfile(filepath=str(out/'study.blend'))
if '--render' not in sys.argv:sys.exit(0)
s.render.engine='CYCLES'
s.cycles.samples=6
s.cycles.use_denoising=True
s.render.resolution_percentage=100
s.render.image_settings.file_format='WEBP'
s.render.image_settings.quality=89
s.world=b.data.worlds.new('Sky')
s.world.color=(.36,.37,.42)
s.view_settings.look='AgX - Medium High Contrast'
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,energy,sz in [((-.4,-.38,.65),10,.38),((.34,.2,.35),6,.2)]:
    b.ops.object.light_add(type='AREA',location=loc)
    o=b.context.object;o.data.energy=energy;o.data.size=sz;aim(o,(0,0,0))
ground=material('Backdrop',(.35,.28,.19))
part('Floor',(200,200,.01),(0,0,-.0051),ground)
b.ops.object.camera_add()
s.camera=cam=b.context.object
cam.data.lens=58
for name,loc,target,bg in [
 ('portrait',(.31,-.93,.32),(0,0,.068),(.155,.17,.126)),
 ('lead',(.31,-.67,.27),(0,0,.068),(.155,.17,.126)),
 ('edge',(-.26,-.27,.16),(-.02,0,.076),(.35,.28,.19)),
 ('tone',(.135,-.218,.132),(.057,-.05,.068),(.18,.18,.18)),
 ('face',(0,-.55,.17),(0,0,.065),(.85,.812,.78)),
 ('angle',(.48,-.45,.37),(0,0,.055),(.4,.102,.033)),
 ('top',(-.08,-.21,.55),(0,0,.067),(.22,.27,.3))]:
    if '--portrait' in sys.argv and name!='portrait': continue
    ground.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*bg,1)
    cam.location=loc;aim(cam,target)
    s.render.resolution_x,s.render.resolution_y=(820,1440) if name=="portrait" else (1440,900)
    s.render.filepath=str(out/(name+'.webp'))
    b.ops.render.render(write_still=True)
