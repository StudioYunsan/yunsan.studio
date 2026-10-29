"""Blender helpers for the mascot pack: turn geo.Parts into objects, unwrap, materials, scene."""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    sc.render.fps = 24
    return sc

def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c

def parts_to_object(parts, name, coll, mat=None):
    """join Parts into one mesh. Face attribute ys_part = index in parts; vertex attributes ys_t,
    ys_ca, ys_sa (position along / around the part) are kept for texturing and weights."""
    verts, faces, seams, part_of_face, vt, va, part_of_vert = [], [], [], [], [], [], []
    for pi, P in enumerate(parts):
        base = len(verts)
        verts += P.V; vt += P.t; va += P.ang
        part_of_vert += [pi] * len(P.V)
        for f in P.F:
            faces.append(tuple(base + i for i in f)); part_of_face.append(pi)
        seams += [(base + a, base + b) for a, b in P.seams]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update(calc_edges=True)
    a = me.attributes.new('ys_part', 'INT', 'FACE')
    a.data.foreach_set('value', part_of_face)
    for nm, vals in (('ys_t', vt), ('ys_ca', [x[0] for x in va]), ('ys_sa', [x[1] for x in va])):
        at = me.attributes.new(nm, 'FLOAT', 'POINT')
        at.data.foreach_set('value', vals)
    ap = me.attributes.new('ys_vpart', 'INT', 'POINT')
    ap.data.foreach_set('value', part_of_vert)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    # consistent outward normals, seams
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    sset = set(seams)
    for e in bm.edges:
        i, j = e.verts[0].index, e.verts[1].index
        if (min(i, j), max(i, j)) in sset: e.seam = True
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    if mat: me.materials.append(mat)
    ob['ys_parts'] = [P.name for P in parts]
    return ob

def activate(ob):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)

def unwrap(ob, parts, margin=0.004):
    """angle-based unwrap along the marked seams, texel density weighted per part, then pack"""
    activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, correct_aspect=True, margin=margin)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # boost texel density of some parts (the head) by scaling their islands around their centre
    me = ob.data
    uv = me.uv_layers.active.data
    pf = [0] * len(me.polygons); me.attributes['ys_part'].data.foreach_get('value', pf)
    for pi, P in enumerate(parts):
        if P.uvscale == 1.0: continue
        loops = [li for p in me.polygons if pf[p.index] == pi for li in p.loop_indices]
        if not loops: continue
        cx = sum(uv[l].uv.x for l in loops) / len(loops); cy = sum(uv[l].uv.y for l in loops) / len(loops)
        for l in loops:
            uv[l].uv.x = cx + (uv[l].uv.x - cx) * P.uvscale
            uv[l].uv.y = cy + (uv[l].uv.y - cy) * P.uvscale
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='ANY', scale=True,
                            merge_overlap=False, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')

def uv_stats(ob):
    """area-weighted stretch summary: ratio of uv area to 3d area per face, normalised"""
    me = ob.data
    uv = me.uv_layers.active.data
    ratios, a3 = [], []
    for p in me.polygons:
        vs = [me.vertices[v].co for v in p.vertices]
        us = [uv[l].uv for l in p.loop_indices]
        A = 0.0; B = 0.0
        for i in range(1, len(vs) - 1):
            A += ((vs[i] - vs[0]).cross(vs[i + 1] - vs[0])).length / 2
            B += abs((us[i] - us[0]).cross(us[i + 1] - us[0])) / 2
        if A > 1e-12: ratios.append(B / A); a3.append(A)
    tot = sum(a3)
    mean = sum(r * a for r, a in zip(ratios, a3)) / tot
    dev = sum(abs(r / mean - 1) * a for r, a in zip(ratios, a3)) / tot
    cover = sum(r * a for r, a in zip(ratios, a3))
    return {'uv_coverage': round(cover, 3), 'area_distortion': round(dev, 3)}

def hexrgb(h, lin=True):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    if lin: c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return c

def principled(name, base=None, image=None, rough=0.55, sheen=0.0, coat=0.0, spec=0.5, sss=0.0, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
        b.inputs['Sheen Roughness'].default_value = 0.4
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.05
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (0.02, 0.008, 0.005)
        b.inputs['Subsurface Scale'].default_value = 0.02
    if image is not None:
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = image; tex.location = (-400, 200)
        nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    elif base:
        b.inputs['Base Color'].default_value = (*hexrgb(base), 1)
    if base:
        m.diffuse_color = (*hexrgb(base), 1)
    return m

def bake_ao(ob, size, samples=48, distance=0.12):
    """Cycles ambient-occlusion bake of ob (everything else visible occludes it); returns an (h, w) array"""
    import numpy as np
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    w = sc.world or bpy.data.worlds.new('BakeWorld'); sc.world = w
    w.light_settings.distance = distance
    img = bpy.data.images.new(ob.name + '_AO', size, size, alpha=False, float_buffer=True)
    m = ob.data.materials[0]
    nt = m.node_tree
    node = nt.nodes.new('ShaderNodeTexImage'); node.image = img
    for n in nt.nodes: n.select = False
    node.select = True; nt.nodes.active = node
    activate(ob)
    sc.render.bake.margin = 16
    sc.render.bake.margin_type = 'EXTEND'
    bpy.ops.object.bake(type='AO', margin=16, use_clear=True)
    px = np.zeros(size * size * 4, np.float32); img.pixels.foreach_get(px)
    nt.nodes.remove(node); bpy.data.images.remove(img)
    return px.reshape(size, size, 4)[..., 0]
