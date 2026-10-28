"""
Marketplace imagery for one mascot, from its pack .blend (export.py output):

  renders/<name>_hero.png          3/4 beauty shot
  renders/<name>_turnaround.png    front, side, back, three-quarter back
  renders/<name>_expressions.png   five close-ups from the clips
  renders/<name>_poses.png         eight action frames
  renders/<name>_wireframe.png     LOD1 quad cage over clay (what buyers check first)
  renders/<name>_uv.png            the fur texture with its UV layout drawn on top

    python render.py cat --pack pack_dir [--samples 96] [--size 1600]
"""
import sys, os, argparse, json, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
import stage, bl, clips

def title(n): return n[:1].upper() + n[1:]

SHOTS = {   # (clip, frame) picks per mascot: neutral, a mood, happy, talking, signature
    'cat':    {'mood': ('Idle', 50), 'sig': ('Stretch', 32), 'sig2': ('Stretch', 18)},
    'panda':  {'mood': ('Idle', 55), 'sig': ('Doze', 60), 'sig2': ('Doze', 74)},
    'rabbit': {'mood': ('Idle', 20), 'sig': ('Binky', 18), 'sig2': ('Binky', 12)},
    'fox':    {'mood': ('Idle', 76), 'sig': ('Sneak', 12), 'sig2': ('Sneak', 30)},
}

def setup(name, samples, size):
    T = title(name)
    sc = stage.setup(res=(size, size), samples=samples)
    arm = bpy.data.objects[T + '_Rig']
    return T, arm

def pose(arm, clip, frame):
    for pb in arm.pose.bones:   # start from rest, so nothing carries over from the previous clip
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
    arm.animation_data.action = bpy.data.actions[clip] if clip else None
    bpy.context.scene.frame_set(frame)

def head_pos(arm):
    pb = arm.pose.bones['head']
    return arm.matrix_world @ ((pb.head + pb.tail) * 0.5)

def shot(path, target, yaw, pitch, dist, lens=60):
    stage.camera(target=tuple(target), yaw=yaw, pitch=pitch, dist=dist, lens=lens)
    stage.render(path)

def grid(paths, cols, out, cell):
    """compose renders with Blender's own image API (no PIL in the bundled Python)"""
    import numpy as np
    rows = (len(paths) + cols - 1) // cols
    canvas = np.ones((rows * cell, cols * cell, 4), np.float32)
    for i, p in enumerate(paths):
        im = bpy.data.images.load(p)
        if im.size[0] != cell: im.scale(cell, cell)
        px = np.zeros(cell * cell * 4, np.float32); im.pixels.foreach_get(px)
        px = px.reshape(cell, cell, 4)
        r, c = i // cols, i % cols
        y0 = (rows - 1 - r) * cell
        canvas[y0:y0 + cell, c * cell:(c + 1) * cell] = px
        bpy.data.images.remove(im)
    img = bpy.data.images.new(os.path.basename(out), cols * cell, rows * cell, alpha=False)
    img.pixels.foreach_set(canvas.ravel())
    img.filepath_raw = out; img.file_format = 'PNG'; img.save()
    bpy.data.images.remove(img)
    for p in paths: os.remove(p)

def main(name, pack, samples, size):
    d = os.path.join(pack, name)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(d, 'yunsan_%s.blend' % name))
    T, arm = setup(name, samples, size)
    rd = os.path.join(d, 'renders'); os.makedirs(rd, exist_ok=True)
    tmp = os.path.join(rd, '_tmp'); os.makedirs(tmp, exist_ok=True)
    S = SHOTS[name]
    sig = clips.SIGNATURE[name][0]
    walk = 'Hop' if 'Hop' in bpy.data.actions else 'Walk'

    # hero
    pose(arm, 'Idle', 1)
    shot(os.path.join(rd, '%s_hero.png' % name), (0, 0, 0.55), -30, 7, 3.3)
    # turnaround (rest pose)
    pose(arm, None, 1)
    ps = []
    for i, yaw in enumerate((0, -90, 180, 135)):
        p = os.path.join(tmp, 't%d.png' % i); ps.append(p)
        shot(p, (0, 0, 0.55), yaw, 4, 3.4)
    grid(ps, 4, os.path.join(rd, '%s_turnaround.png' % name), size // 2)
    # expressions
    ps = []
    for i, (clip, f) in enumerate((('Idle', 1), S['mood'], ('Celebrate', 22), ('Talk', 10), S['sig'])):
        pose(arm, clip, f)
        p = os.path.join(tmp, 'e%d.png' % i); ps.append(p)
        shot(p, head_pos(arm) + Vector((0, 0, 0.02)), -18, 4, 1.45)
    grid(ps, 5, os.path.join(rd, '%s_expressions.png' % name), size // 2)
    # poses
    ps = []
    picks = [('Idle', 30), (walk, 4), (walk, 10), ('Wave', 34), ('Celebrate', 20), ('Talk', 22), S['sig2'], S['sig']]
    for i, (clip, f) in enumerate(picks):
        pose(arm, clip, f)
        p = os.path.join(tmp, 'p%d.png' % i); ps.append(p)
        h = head_pos(arm)
        shot(p, (0, 0, 0.5 + max(0.0, h.z - 0.72) * 0.6), -28 + 10 * (i % 2), 6, 3.6)
    grid(ps, 4, os.path.join(rd, '%s_poses.png' % name), size // 2)
    # wireframe of the LOD1 cage
    pose(arm, None, 1)
    lc = bpy.context.view_layer.layer_collection.children[T]
    lc.children[T + '_LOD0'].hide_viewport = True; bpy.data.collections[T + '_LOD0'].hide_render = True
    lc.children[T + '_LOD1'].hide_viewport = False; bpy.data.collections[T + '_LOD1'].hide_render = False
    clay = bl.principled('Clay', '#d8ccbf', rough=0.7)
    wire_m = bl.principled('Wire', '#2a2224', rough=0.5)
    for ob in list(bpy.data.collections[T + '_LOD1'].objects):
        if ob.type != 'MESH': continue
        ob.data.materials.clear(); ob.data.materials.append(clay)
        w = ob.copy(); w.data = ob.data.copy(); w.name = ob.name + '_wire'
        bpy.data.collections[T + '_LOD1'].objects.link(w)
        m = w.modifiers.new('Wire', 'WIREFRAME'); m.thickness = 0.0016; m.use_replace = True; m.use_even_offset = True
        w.data.materials.clear(); w.data.materials.append(wire_m)
    shot(os.path.join(rd, '%s_wireframe.png' % name), (0, 0, 0.55), -30, 7, 3.3)
    os.rmdir(tmp)
    # UV layout over the texture
    body = bpy.data.objects[T + '_Body_LOD0']
    me = body.data; uv = me.uv_layers.active.data
    polys = [[tuple(uv[l].uv) for l in p.loop_indices] for p in me.polygons]
    with open(os.path.join(tmp + '_uv.json'), 'w') as fh: json.dump(polys, fh)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('name'); ap.add_argument('--pack', required=True)
    ap.add_argument('--samples', type=int, default=96); ap.add_argument('--size', type=int, default=1600)
    a = ap.parse_args(sys.argv[1:])
    main(a.name, a.pack, a.samples, a.size)
