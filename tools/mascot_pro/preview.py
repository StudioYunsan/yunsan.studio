"""Quick shape check: build a species with flat colours and render a couple of views.
    python preview.py cat out_dir"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
import bl, stage, chibi, species

name, out = sys.argv[1], sys.argv[2]
bl.reset()
S = species.ALL[name]()
B = chibi.build(S)
coll = bl.collection(name)
fur_m = bl.principled('fur', '#e8913a', rough=0.6, sheen=0.3)
ob = bl.parts_to_object(B['fur'], name + '_Body', coll, fur_m)
mod = ob.modifiers.new('Subdivision', 'SUBSURF'); mod.levels = 2; mod.render_levels = 2
mats = {}
for P, key in B['details']:
    col = {'nose': '#c8576a', 'ink': '#2e2426', 'whisker': '#fff4e2', 'mouth': '#5a1f2a', 'tongue': '#e57a8a', 'teeth': '#fffaf0'}[key]
    mats.setdefault(key, bl.principled(key, col, rough=0.3))
    o = bl.parts_to_object([P], P.name, coll, mats[key])
    if key in ('nose', 'mouth', 'tongue'):
        m = o.modifiers.new('Subdivision', 'SUBSURF'); m.levels = 2; m.render_levels = 2
eye_m = bl.principled('eye', '#f2a03a', rough=0.1, coat=1.0)
for e in B['eyes']:
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=e['r'])
    me = bpy.data.meshes.new('eye'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('eye.' + e['side'], me); coll.objects.link(o)
    o.location = e['c']
    for p in me.polygons: p.use_smooth = True
    me.materials.append(eye_m)
stage.setup(res=(900, 900), samples=24)
for i, (yaw, pitch) in enumerate(((-28, 6), (0, 4), (-90, 4), (160, 10))):
    stage.camera(target=(0, 0, 0.52), yaw=yaw, pitch=pitch, dist=3.6, lens=60)
    stage.render(os.path.join(out, '%s_%d.png' % (name, i)))
print('verts', len(ob.data.vertices), 'faces', len(ob.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, name + '_preview.blend'))
