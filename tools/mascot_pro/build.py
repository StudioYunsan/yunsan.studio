"""
Build one Yunsan mascot: model, UVs, textures, materials, rig, animations, LODs.

    python build.py cat [--out DIR] [--tex 2048] [--no-anim]

Writes DIR/<name>/ with the .blend and its textures/ (see export.py for the .glb/.fbx files).
"""
import sys, os, math, argparse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import bl, chibi, species, paint, eyes as eyemod, rig, anim, clips

DETAIL_MATS = {
    'nose':    dict(base='#d0596a', rough=0.28, coat=0.6),
    'ink':     dict(base='#2e2426', rough=0.6),
    'whisker': dict(base='#fff3e0', rough=0.5),
    'mouth':   dict(base='#5c1f2b', rough=0.5),
    'tongue':  dict(base='#ec7d8c', rough=0.35, sss=0.2),
    'teeth':   dict(base='#fffaf0', rough=0.25, coat=0.4),
    'darknose': dict(base='#2a2022', rough=0.25, coat=0.7),
}

def title(name): return name[:1].upper() + name[1:]

def build(name, out, tex=2048, animate=True):
    T = title(name)
    bl.reset()
    S = species.ALL[name]()
    B = chibi.build(S)
    os.makedirs(os.path.join(out, 'textures'), exist_ok=True)
    root = bl.collection(T)

    # ---------------- fur ----------------
    fur_parts = B['fur']
    body = bl.parts_to_object(fur_parts, T + '_Body', root)
    bl.unwrap(body, fur_parts)
    stats = bl.uv_stats(body)
    ctx = {'HC': S['head_c'], 'eyes': B['eyes'], 'S': S}
    names = [P.name for P in fur_parts]
    img, lidmask = paint.paint(body, names, species.PAINT[name](ctx), size=tex, mask_parts=('lid', 'lidlow'))
    body.data.materials.append(bpy.data.materials.new('placeholder'))

    # ---------------- details ----------------
    det_parts = [P for P, k in B['details']]
    det_keys = [k for P, k in B['details']]
    details = bl.parts_to_object(det_parts, T + '_Details', root)
    keys = sorted(set(det_keys))
    for k in keys:
        details.data.materials.append(bl.principled('M_%s_%s' % (T, title(k)), **DETAIL_MATS[k]))
    pf = [0] * len(details.data.polygons); details.data.attributes['ys_part'].data.foreach_get('value', pf)
    for p in details.data.polygons:
        p.material_index = keys.index(det_keys[pf[p.index]])
    bl.unwrap(details, det_parts)
    sub = details.modifiers.new('Subdivision', 'SUBSURF'); sub.levels = 1; sub.render_levels = 2

    # ---------------- eyes ----------------
    eimg = eyemod.eye_texture(1024, pupil=S.get('pupil', 'round'), **S.get('eye_tex', {}))
    eye_path = os.path.join(out, 'textures', '%s_Eye_BaseColor.png' % T)
    ei = paint.to_image(eimg, '%s_Eye_BaseColor' % T, eye_path)
    ei.filepath = '//textures/%s_Eye_BaseColor.png' % T
    eye_m = bl.principled('M_%s_Eye' % T, image=ei, rough=0.08, coat=1.0, spec=0.6)
    eye_m.diffuse_color = (0.9, 0.5, 0.1, 1)
    eye_obs = [eyemod.eyeball('%s_Eye.%s' % (T, e['side']), e, root, eye_m) for e in B['eyes']]
    bl.activate(eye_obs[0]); eye_obs[1].select_set(True)
    bpy.ops.object.join()
    eyes_ob = bpy.context.active_object; eyes_ob.name = T + '_Eyes'

    # soft baked occlusion, painted into the colour the way a texture artist would (needs the other parts in place)
    tmp = paint.to_image(img, 'tmp_paint')
    body.data.materials.clear()
    tmp_m = bl.principled('tmp', image=tmp); body.data.materials.append(tmp_m)
    sub = body.modifiers.new('Subdivision', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
    ao = bl.bake_ao(body, tex)
    body.modifiers.remove(sub); body.data.materials.clear(); bpy.data.materials.remove(tmp_m); bpy.data.images.remove(tmp)
    occl = np.clip(ao, 0, 1) ** 0.8
    occl = occl * (1 - lidmask) + lidmask   # lids live inside the head at rest: no occlusion on them
    img = img * (0.62 + 0.38 * occl[..., None])
    fur_path = os.path.join(out, 'textures', '%s_BaseColor.png' % T)
    fur_img = paint.to_image(img, '%s_BaseColor' % T, fur_path)
    fur_img.filepath = '//textures/%s_BaseColor.png' % T
    fur_m = bl.principled('M_%s_Fur' % T, image=fur_img, rough=0.62, sheen=0.35, spec=0.35)
    fur_m.diffuse_color = (*img[tex // 2, tex // 2], 1)
    body.data.materials.append(fur_m)
    sub = body.modifiers.new('Subdivision', 'SUBSURF'); sub.levels = 1; sub.render_levels = 2
    sub.uv_smooth = 'PRESERVE_BOUNDARIES'


    # ---------------- rig ----------------
    bones = B['bones']
    arm = rig.make_armature(T + '_Rig', bones, root)
    rig.skin(body, arm, bones, rig.body_rule(body, bones))
    rig.skin(details, arm, bones, rig.detail_rule(details, 'nose' in bones))
    rig.skin(eyes_ob, arm, bones, rig.eye_rule(eyes_ob))
    mh, mt = bones['mouth']
    mouth_n = tuple((mt[i] - mh[i]) for i in range(3))
    ln = sum(x * x for x in mouth_n) ** 0.5; mouth_n = tuple(x / ln for x in mouth_n)
    acts = []
    if animate:
        P = anim.Poser(arm, bones, B['eyes'], mouth_n)
        for cname, secs, fn, loop in clips.clip_list(name, S['char']):
            acts.append(anim.bake(arm, P, cname, secs, fn, loop))
            print('  clip %s: %.1fs' % (cname, secs))
        P.clear(); P.apply()
        for pb in arm.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)

    print('%s: body %d quads, details %d faces, uv %s' % (name, len(body.data.polygons), len(details.data.polygons), stats))
    return {'S': S, 'B': B, 'body': body, 'details': details, 'eyes': eyes_ob, 'root': root, 'uv': stats, 'arm': arm, 'acts': acts}

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('name'); ap.add_argument('--out', default=os.path.join(HERE, 'out'))
    ap.add_argument('--tex', type=int, default=2048); ap.add_argument('--render', default='')
    ap.add_argument('--no-anim', action='store_true'); ap.add_argument('--poses', default='')
    a = ap.parse_args(sys.argv[1:])
    out = os.path.join(a.out, a.name)
    R = build(a.name, out, a.tex, animate='--no-anim' not in sys.argv)
    blend = os.path.join(out, 'yunsan_%s.blend' % a.name)
    bpy.ops.wm.save_as_mainfile(filepath=blend, relative_remap=True)
    if a.poses:
        import stage
        stage.setup(res=(480, 480), samples=12)
        os.makedirs(a.poses, exist_ok=True)
        ad = R['arm'].animation_data
        for act in R['acts']:
            ad.action = act
            f0, f1 = act.frame_range
            for k, f in enumerate(np.linspace(f0, f1 - 1, 4).astype(int)):
                bpy.context.scene.frame_set(int(f))
                stage.camera(target=(0, 0, 0.5), yaw=-30, pitch=6, dist=4.2, lens=60)
                stage.render(os.path.join(a.poses, '%s_%s_%d.png' % (a.name, act.name, k)))
        ad.action = None
    if a.render:
        import stage
        stage.setup(res=(900, 900), samples=32)
        os.makedirs(a.render, exist_ok=True)
        for i, (yaw, pitch, dist, tz) in enumerate(((-28, 6, 3.6, 0.52), (0, 3, 3.6, 0.52), (-90, 4, 3.6, 0.52), (155, 10, 3.6, 0.52), (-15, 2, 1.7, 0.70))):
            stage.camera(target=(0, 0, tz), yaw=yaw, pitch=pitch, dist=dist, lens=60)
            stage.render(os.path.join(a.render, '%s_%d.png' % (a.name, i)))
