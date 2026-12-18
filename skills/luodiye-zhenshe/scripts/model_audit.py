"""Run in Blender on a trusted scene. World-space surface intersections are candidates only."""
import bpy, sys, json, itertools
from pathlib import Path
from mathutils.bvhtree import BVHTree
scene=bpy.context.scene
deps=bpy.context.evaluated_depsgraph_get()
trees={}
meshes=[]
for obj in scene.objects:
    if obj.type!='MESH' or obj.hide_render:continue
    o=obj.evaluated_get(deps)
    mesh=o.to_mesh()
    try:
        vs=[o.matrix_world@v.co for v in mesh.vertices]
        if not vs or not mesh.polygons:continue
        trees[o.name]=BVHTree.FromPolygons(vs,[list(p.vertices) for p in mesh.polygons])
        dims=[max(axis)-min(axis) for axis in zip(*vs)]
        meshes.append(dict(name=o.name,scene_dimensions=dims,materials=len(mesh.materials),faces=len(mesh.polygons)))
    finally:o.to_mesh_clear()
if not trees:raise RuntimeError('No meshes')
pairs=[]
for a,b in itertools.combinations(trees,2):
    n=len(trees[a].overlap(trees[b]))
    if n:pairs.append(dict(a=a,b=b,candidate_pairs=n))
out=Path(sys.argv[sys.argv.index('--')+1])
with out.open('x',encoding='utf8') as f:
    json.dump(dict(frame=scene.frame_current,scale=scene.unit_settings.scale_length,units=scene.unit_settings.system,
                   meshes=meshes,surface_checks=pairs),f,ensure_ascii=False,indent=2)
