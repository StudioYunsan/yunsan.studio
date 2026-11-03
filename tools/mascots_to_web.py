"""
Export the Yunsan mascots from Blender to the website.

    python tools/mascots_to_web.py           # with the bpy module (pip install bpy)
    blender -b --python tools/mascots_to_web.py

Reads assets/src/yunsan_<name>.blend (made by tools/build_mascots.py, or edited by hand) and writes
  assets/<name>.glb   - the model for the 3D viewer in the Studio section (three.js, cat-glb.js)
  mascot-meshes.js    - the same meshes for the lightweight canvas renderer (cat3d.js), used for the
                        peeks, the form avatar, Coach Panda and the viewer when WebGL is off

Faces keep the attributes build_mascots.py gives them (ys_part, ys_eye, ys_layer). Faces you add by
hand have none and count as fur. Embedded scripts are never run.
"""
import bpy, bmesh, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMES = ['panda', 'rabbit', 'fox']

def lin_to_srgb(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055

def hexcol(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(lin_to_srgb(c) * 255))) for c in rgb[:3])

def export(name):
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'assets', 'src', 'yunsan_%s.blend' % name), load_ui=False)
    obj = next(o for o in bpy.data.objects if o.type == 'MESH' and name in o.name.lower())

    # ---------- canvas mesh ----------
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    bm = bmesh.new(); bm.from_mesh(me)
    layer = {k: bm.faces.layers.int.get(k) for k in ('ys_part', 'ys_eye', 'ys_layer')}
    def val(f, k): return f[layer[k]] if layer[k] is not None else 0
    tri = bmesh.ops.triangulate(bm, faces=bm.faces[:])   # new faces keep the attributes
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    mw = obj.matrix_world
    # Blender (x, y, z) with front = -Y, up = Z  ->  site (x, y, z) with up = Y, toward viewer = +Z
    V = [[round(v[0], 4), round(v[2], 4), round(-v[1], 4)] for v in (mw @ vert.co for vert in bm.verts)]
    mats = obj.material_slots
    # order: fur and ears, then noses and mouths (drawn a little in front), then each eye's layers in turn
    faces = sorted(bm.faces, key=lambda f: (val(f, 'ys_eye') > 0, val(f, 'ys_eye'), val(f, 'ys_layer'), val(f, 'ys_part') == 2, f.index))
    F, C, THIN, eyes, bias, patch = [], [], [], {}, [None, None], set()
    for face in faces:
        i = len(F)
        F.append([vv.index for vv in face.verts])
        m = mats[face.material_index].material if face.material_index < len(mats) else None
        C.append(hexcol(m.diffuse_color) if m else '#cccccc')
        e = sorted(ed.calc_length() for ed in face.edges)
        if val(face, 'ys_part') == 3 or (e[-1] > 0 and face.calc_area() / (e[-1] ** 2) < 0.02):
            THIN.append(i)
        eye = val(face, 'ys_eye')
        if val(face, 'ys_part') == 4: patch.add(i)   # the panda's eye patches: part of the eye group, but they don't blink
        if eye:
            eyes.setdefault(eye, [i, i])[1] = i
        elif val(face, 'ys_part') == 2:
            bias[0] = i if bias[0] is None else bias[0]; bias[1] = i
    eye_faces = [eyes[k] for k in sorted(eyes)]
    lids = []
    for r in eye_faces:
        vs = sorted(set(v for i in range(r[0], r[1] + 1) if i not in patch for v in F[i]))
        c = [round(sum(V[v][a] for v in vs) / len(vs), 4) for a in range(3)]
        lids.append({'v': vs, 'c': c})
    bm.free(); ev.to_mesh_clear()
    data = {'v': V, 'f': F, 'c': C, 'thin': THIN, 'eyeFaces': eye_faces, 'lids': lids,
            'bias': [[bias[0], bias[1], 0.2]] if bias[0] is not None else [], 'source': 'blender'}
    print('%s: %d verts, %d tris, %d eyes' % (name, len(V), len(F), len(eye_faces)))

    # ---------- glTF ----------
    for slot in mats:
        m = slot.material
        if not m: continue
        m.use_nodes = True
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            bsdf.inputs['Base Color'].default_value = (*m.diffuse_color[:3], 1)
            bsdf.inputs['Roughness'].default_value = 0.85
            bsdf.inputs['Metallic'].default_value = 0.0
        m.use_backface_culling = False
    for p in obj.data.polygons:
        p.use_smooth = False
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    out = os.path.join(ROOT, 'assets', name + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_animations=False, export_attributes=False)
    print('assets/%s.glb: %d bytes' % (name, os.path.getsize(out)))
    return data

if __name__ == '__main__':
    all_data = {n: export(n) for n in NAMES}
    with open(os.path.join(ROOT, 'mascot-meshes.js'), 'w') as fh:
        fh.write('/* Generated by tools/mascots_to_web.py from assets/src/yunsan_<name>.blend. Do not edit by hand. */\n')
        fh.write('window.YUNSAN_MASCOTS = ' + json.dumps(all_data, separators=(',', ':')) + ';\n')
    print('mascot-meshes.js:', os.path.getsize(os.path.join(ROOT, 'mascot-meshes.js')), 'bytes')
