"""
The mascot rig: a clean FK deform skeleton (game-engine and glTF friendly), bone collections for the
animator, and smooth skin weights computed along each limb chain.

Hierarchy
  root
  └ hips ─ spine ─ chest ─ neck ─ head ─ ear1 ─ ear2 (─ ear3)   eye, lid (blinks), mouth (talking), nose
     │                      └ upperarm ─ forearm ─ hand
     ├ thigh ─ shin ─ foot
     └ tail1 ─ tail2 ─ …
Bones are named Blender-style (.L / .R) so the X-axis mirror tools and pose flipping work.
"""
import bpy, math
from mathutils import Vector, Matrix

PARENT = {
    'hips': 'root', 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'mouth': 'head', 'nose': 'head',
}
def parent_of(b):
    if b in PARENT: return PARENT[b]
    base, _, side = b.partition('.')
    if base.startswith('ear'):
        i = int(base[3:]); return 'head' if i == 1 else 'ear%d.%s' % (i - 1, side)
    if base.startswith('tail'):
        i = int(base[4:]); return 'hips' if i == 1 else 'tail%d' % (i - 1)
    return {'thigh': 'hips', 'shin': 'thigh', 'foot': 'shin', 'upperarm': 'chest', 'forearm': 'upperarm', 'hand': 'forearm',
            'eye': 'head', 'lid': 'head', 'lidlow': 'head'}[base] + ('.' + side if base in ('shin', 'foot', 'forearm', 'hand') else '')

GROUPS = {'Body': ('root', 'hips', 'spine', 'chest', 'neck', 'head'), 'Arms': ('upperarm', 'forearm', 'hand'),
          'Legs': ('thigh', 'shin', 'foot'), 'Face': ('eye', 'lid', 'lidlow', 'mouth', 'nose'), 'Ears': ('ear',), 'Tail': ('tail',)}

def make_armature(name, bones, coll):
    arm = bpy.data.armatures.new(name)
    arm.display_type = 'OCTAHEDRAL'
    ob = bpy.data.objects.new(name, arm); coll.objects.link(ob)
    ob.show_in_front = True
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.view_layer.objects: o.select_set(o == ob)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    order = sorted(bones, key=lambda b: depth(b))
    for b in order:
        h, t = bones[b]
        e = eb.new(b); e.head = Vector(h); e.tail = Vector(t)
        d = (e.tail - e.head).normalized()
        # bend axis = local X: Z points to the front unless the bone itself runs front-back
        e.align_roll(Vector((0, 0, 1)) if abs(d.y) > 0.7 else Vector((0, -1, 0)))
        e.use_deform = b != 'root'
    for b in order:
        if b == 'root': continue
        p = parent_of(b)
        eb[b].parent = eb[p]
        eb[b].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    # bone collections for the animator
    for gname, keys in GROUPS.items():
        bc = arm.collections.new(gname)
        for b in arm.bones:
            if b.name.split('.')[0].rstrip('0123456789') in keys or b.name.split('.')[0] in keys:
                bc.assign(b)
    for pb in ob.pose.bones: pb.rotation_mode = 'QUATERNION'
    return ob

def depth(b):
    d = 0
    while b != 'root':
        b = parent_of(b); d += 1
    return d

# ---------------------------------------------------------------- weights ----------------------------------------------------------------
def _ss(e0, e1, x):
    if e1 == e0: return 1.0 if x >= e0 else 0.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)

def chain_weights(p, chain, bones, blend=0.35):
    """weights of point p over a chain of bones, blending smoothly across each joint"""
    segs = [(Vector(bones[b][0]), Vector(bones[b][1])) for b in chain]
    L = [0.0]
    for a, b in segs: L.append(L[-1] + (b - a).length)
    best, s = 1e9, 0.0
    for i, (a, b) in enumerate(segs):
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.dot(ab), 1e-12)))
        d = (p - (a + ab * t)).length
        if d < best: best, s = d, L[i] + t * (L[i + 1] - L[i])
    n = len(chain)
    A = []
    for i in range(n + 1):
        if i == 0: A.append(1.0); continue
        if i == n: A.append(0.0); continue
        bw = blend * min(L[i] - L[i - 1], L[i + 1] - L[i])
        A.append(_ss(L[i] - bw, L[i] + bw, s))
    return {chain[i]: A[i] - A[i + 1] for i in range(n) if A[i] - A[i + 1] > 1e-4}

def skin(ob, arm_ob, bones, vertex_rule):
    """vertex_rule(index, co) -> {bone: weight}"""
    groups = {}
    for v in ob.data.vertices:
        w = vertex_rule(v.index, v.co)
        tot = sum(w.values()) or 1
        for b, x in w.items():
            if b not in groups: groups[b] = ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)
            groups[b].add([v.index], x / tot, 'REPLACE')
    mod = ob.modifiers.new('Armature', 'ARMATURE'); mod.object = arm_ob
    # armature before subdivision
    ob.modifiers.move(len(ob.modifiers) - 1, 0)
    ob.parent = arm_ob

def body_rule(ob, bones):
    me = ob.data
    vp = [0] * len(me.vertices); me.attributes['ys_vpart'].data.foreach_get('value', vp)
    names = list(ob['ys_parts'])
    tails = sorted([b for b in bones if b.startswith('tail')], key=lambda b: int(b[4:]))
    def rule(i, co):
        nm = names[vp[i]]
        base, _, side = nm.partition('.')
        if base == 'head': return {'head': 1.0}
        if base == 'lid': return {'lid.' + side: 1.0}
        if base == 'lidlow': return {'lidlow.' + side: 1.0}
        if base == 'torso': return chain_weights(co, ['hips', 'spine', 'chest', 'neck'], bones, 0.5)
        if base == 'leg': return chain_weights(co, ['thigh.' + side, 'shin.' + side, 'foot.' + side], bones, 0.4)
        if base == 'arm': return chain_weights(co, ['upperarm.' + side, 'forearm.' + side, 'hand.' + side], bones, 0.4)
        if base == 'ear':
            ch = sorted([b for b in bones if b.startswith('ear') and b.endswith('.' + side)])
            return chain_weights(co, ch, bones, 0.45)
        if base == 'tail': return chain_weights(co, tails, bones, 0.5)
        if base == 'cheek': return {'head': 1.0}
        if base == 'tuft': return chain_weights(co, ['spine', 'chest', 'neck'], bones, 0.5)
        return {'head': 1.0}
    return rule

def detail_rule(ob, has_nose):
    me = ob.data
    vp = [0] * len(me.vertices); me.attributes['ys_vpart'].data.foreach_get('value', vp)
    names = list(ob['ys_parts'])
    def rule(i, co):
        nm = names[vp[i]]
        if nm in ('mouth_cavity', 'tongue', 'teeth_lower'): return {'mouth': 1.0}
        if has_nose and nm.startswith('nose'): return {'nose': 1.0}
        return {'head': 1.0}
    return rule

def eye_rule(ob):
    def rule(i, co): return {'eye.L' if co.x > 0 else 'eye.R': 1.0}
    return rule
