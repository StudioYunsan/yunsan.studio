"""
Turn a built mascot (.blend from build.py) into the deliverables:

  <out>/<name>/yunsan_<name>.blend          LOD0 (live Subdivision), LOD1, LOD2, rig, all clips, textures packed
  <out>/<name>/textures/                    2048 base colour maps (PNG)
  <out>/<name>/glb/yunsan_<name>_LOD0..2.glb  rigged, all clips (glTF 2.0, JPEG textures)
  <out>/<name>/fbx/yunsan_<name>.fbx        LOD1 + rig + all clips, textures embedded (Unity / Unreal)
  <out>/<name>/web/yunsan_<name>_web.glb    for the site: LOD1, 1024 WebP textures, quantised (see the site's speed rules)

    python export.py cat --src build_dir --out pack_dir
"""
import sys, os, argparse, shutil, subprocess, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import glbprune

def title(n): return n[:1].upper() + n[1:]

def apply_mod(ob, name):
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=name)

def dup(ob, name, coll):
    o = ob.copy(); o.data = ob.data.copy(); o.name = name; o.data.name = name
    coll.objects.link(o)
    return o

def tri_count(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = ob.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles(); n = len(me.loop_triangles)
    ob.evaluated_get(dg).to_mesh_clear()
    return n

def clean(ob):
    """drop the generator's bookkeeping so the buyer's file is tidy"""
    for a in [a.name for a in ob.data.attributes if a.name.startswith('ys_')]:
        ob.data.attributes.remove(ob.data.attributes[a])
    if 'ys_parts' in ob: del ob['ys_parts']

def make_lods(name):
    T = title(name)
    root = bpy.data.collections[T]
    arm = bpy.data.objects[T + '_Rig']
    base = [bpy.data.objects[T + s] for s in ('_Body', '_Details', '_Eyes')]
    lods = {0: [], 1: [], 2: []}
    for i in (0, 1, 2):
        c = bpy.data.collections.new('%s_LOD%d' % (T, i)); root.children.link(c)
        lods[i] = c
    for ob in base:
        for c in ob.users_collection: c.objects.unlink(ob)
        lods[0].objects.link(ob)
        ob.name = ob.name + '_LOD0'; ob.data.name = ob.name
    out = {0: base, 1: [], 2: []}
    for ob in base:
        nm = ob.name.replace('_LOD0', '')
        o1 = dup(ob, nm + '_LOD1', lods[1])
        for m in [m for m in o1.modifiers if m.type == 'SUBSURF']: o1.modifiers.remove(m)
        out[1].append(o1)
        o2 = dup(ob, nm + '_LOD2', lods[2])
        for m in [m for m in o2.modifiers if m.type in ('SUBSURF', 'ARMATURE')]: o2.modifiers.remove(m)
        ratio = {'_Body': 0.36, '_Details': 0.5, '_Eyes': 0.35}[next(s for s in ('_Body', '_Details', '_Eyes') if s in nm)]
        d = o2.modifiers.new('Decimate', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
        apply_mod(o2, 'Decimate')
        a = o2.modifiers.new('Armature', 'ARMATURE'); a.object = arm
        out[2].append(o2)
    for o in out[0] + out[1] + out[2]: clean(o)
    # LOD0 is what an artist works on; the others are hidden until needed
    for i in (1, 2):
        lc = bpy.context.view_layer.layer_collection.children[T].children['%s_LOD%d' % (T, i)]
        lc.hide_viewport = True
        lods[i].hide_render = True
    return out

def select_only(obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]

def export_glb(path, obs, image_format='JPEG', step=1):
    """export with every clip; hidden LOD collections are shown for the duration"""
    lcs = [lc for lc in bpy.context.view_layer.layer_collection.children[0].children]
    saved = [(lc, lc.hide_viewport, lc.collection.hide_render) for lc in lcs]
    for lc in lcs: lc.hide_viewport = False
    select_only(obs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                              export_frame_step=step, export_def_bones=False, export_skins=True, export_morph=False,
                              export_cameras=False, export_lights=False, export_image_format=image_format,
                              export_jpeg_quality=92, export_extras=False, export_attributes=False,
                              export_optimize_animation_size=True, export_reset_pose_bones=True)
    for lc, h, r in saved: lc.hide_viewport = h
    glbprune.prune(path, path)
    return os.path.getsize(path)

def export_fbx(path, obs):
    lcs = [lc for lc in bpy.context.view_layer.layer_collection.children[0].children]
    saved = [(lc, lc.hide_viewport) for lc in lcs]
    for lc in lcs: lc.hide_viewport = False
    select_only(obs)
    bpy.ops.export_scene.fbx(filepath=path, use_selection=True, apply_scale_options='FBX_SCALE_UNITS', axis_forward='-Z', axis_up='Y',
                             use_mesh_modifiers=True, mesh_smooth_type='FACE', add_leaf_bones=False, primary_bone_axis='Y',
                             secondary_bone_axis='X', armature_nodetype='NULL', bake_anim=True, bake_anim_use_all_actions=True,
                             bake_anim_use_nla_strips=False, bake_anim_force_startend_keying=True, bake_anim_simplify_factor=0.5,
                             path_mode='COPY', embed_textures=True, object_types={'ARMATURE', 'MESH'})
    for lc, h in saved: lc.hide_viewport = h
    return os.path.getsize(path)

def web_optimise(src, dst):
    """the site's rule (PR #32): quantised GLBs that three.js loads natively; WebP textures at 1024"""
    cmd = ['npx', '-y', '@gltf-transform/cli@4', 'optimize', src, dst, '--compress', 'quantize', '--texture-compress', 'webp',
           '--texture-size', '1024', '--simplify', 'false', '--instance', 'false', '--flatten', 'false', '--join', 'false']
    subprocess.run(cmd, check=True, cwd='/tmp', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return os.path.getsize(dst)

def main(name, src, out):
    T = title(name)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(src, name, 'yunsan_%s.blend' % name))
    d = os.path.join(out, name)
    for sub in ('glb', 'fbx', 'web', 'textures'):
        os.makedirs(os.path.join(d, sub), exist_ok=True)
    for f in os.listdir(os.path.join(src, name, 'textures')):
        shutil.copy(os.path.join(src, name, 'textures', f), os.path.join(d, 'textures', f))
    L = make_lods(name)
    arm = bpy.data.objects[T + '_Rig']
    stats = {'name': name, 'lods': {}, 'files': {}}
    for i in (0, 1, 2):
        stats['lods']['LOD%d' % i] = sum(tri_count(o) for o in L[i])
    for i in (0, 1, 2):
        p = os.path.join(d, 'glb', 'yunsan_%s_LOD%d.glb' % (name, i))
        stats['files'][os.path.relpath(p, d)] = export_glb(p, [arm] + L[i])
    p = os.path.join(d, 'fbx', 'yunsan_%s.fbx' % name)
    stats['files'][os.path.relpath(p, d)] = export_fbx(p, [arm] + L[1])
    # web: LOD1 straight from Blender, then glTF Transform
    raw = os.path.join('/tmp', 'yunsan_%s_web_raw.glb' % name)
    export_glb(raw, [arm] + L[1], image_format='JPEG', step=2)
    p = os.path.join(d, 'web', 'yunsan_%s_web.glb' % name)
    stats['files'][os.path.relpath(p, d)] = web_optimise(raw, p)
    # the buyer's .blend: textures packed in, opens on the rig in pose mode-ready state
    for img in bpy.data.images:
        if img.source == 'FILE': img.filepath = '//textures/' + os.path.basename(img.filepath)
    bpy.ops.file.pack_all()
    bpy.context.scene.frame_start = 1; bpy.context.scene.frame_end = 96
    blend = os.path.join(d, 'yunsan_%s.blend' % name)
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    stats['files']['yunsan_%s.blend' % name] = os.path.getsize(blend)
    stats['clips'] = [a.name for a in bpy.data.actions]
    stats['bones'] = len(arm.data.bones)
    with open(os.path.join(d, 'stats.json'), 'w') as fh: json.dump(stats, fh, indent=1)
    print(json.dumps(stats, indent=1))

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('name'); ap.add_argument('--src', required=True); ap.add_argument('--out', required=True)
    a = ap.parse_args(sys.argv[1:])
    main(a.name, a.src, a.out)
