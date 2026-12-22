"""Blender --background --factory-startup --python-exit-code 1 -P check_model.py -- file.glb audit.json X Y Z tolerance (mm)"""
import hashlib,bpy,sys,json,itertools,math
from mathutils.bvhtree import BVHTree
from pathlib import Path
source,out,*values=sys.argv[sys.argv.index('--')+1:]
expect=list(map(float,values[:3]))
tol=float(values[3])
if len(expect)!=3 or min(expect)<=0 or tol<0 or not all(map(math.isfinite,expect+[tol])):raise ValueError('dimensions')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
deps=bpy.context.evaluated_depsgraph_get()
meshes={}; box={};faces=0
for obj in bpy.context.scene.objects:
    if obj.type!='MESH' or obj.hide_render:continue
    o=obj.evaluated_get(deps)
    m=o.to_mesh()
    try:
        pts=[o.matrix_world@v.co for v in m.vertices]
        if not pts or not m.polygons:raise ValueError(obj.name)
        meshes[obj.name]=BVHTree.FromPolygons(pts,[tuple(p.vertices) for p in m.polygons])
        box[obj.name]=[[min(row),max(row)] for row in zip(*pts)]
        faces+=sum(len(f.vertices)-2 for f in m.polygons)
    finally:o.to_mesh_clear()
if not box:raise ValueError('empty')
size=[round((max(a[1] for a in axis)-min(a[0] for a in axis))*1000,4) for axis in zip(*box.values())]
pairs=[]
for a,b in itertools.combinations(meshes,2):
    if any(x[0]>y[1] or y[0]>x[1] for x,y in zip(box[a],box[b])):continue
    n=len(meshes[a].overlap(meshes[b]))
    if n:pairs.append([a,b,n])
ok=all(abs(a-b)<=tol for a,b in zip(expect,size))
materials={m.name:list(m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value) for m in bpy.data.materials if m.node_tree and m.node_tree.nodes.get('Principled BSDF')}
report=dict(sha256=hashlib.sha256(Path(source).read_bytes()).hexdigest(),material_inputs=materials,size_mm=size,expected_mm=expect,tolerance_mm=tol,dimension_pass=ok,parts=list(box),triangles=faces,review_intersections=pairs)
Path(out).open('x').write(json.dumps(report,indent=2,ensure_ascii=False))
print('dimensions',size,'pass',ok,'review',len(pairs))
if not ok or pairs:raise RuntimeError('Review GLB audit')
