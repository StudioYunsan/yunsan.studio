"""
Animation for the mascot rig.

Poses are written as rotations around the world axes at each bone's pivot (degrees):
  X+  lean / nod forward (top goes toward the front), or lift a tail that points back
  Y+  tilt the top toward the character's left (+X)
  Z+  turn toward the character's left
They are converted to each bone's local space, so a clip reads the same whatever the bone rolls are.
Legs are solved with two-bone IK every frame so feet stay planted on the ground (or follow a path),
then everything is baked to keys on the deform bones, ready for glTF / FBX and game engines.
"""
import math, bpy
from mathutils import Vector, Matrix, Quaternion, Euler

FPS = 24

# ---------------------------------------------------------------- curves ----------------------------------------------------------------
def ss(e0, e1, x):
    if e1 == e0: return 1.0 if x >= e0 else 0.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
def sn(t, period, phase=0.0): return math.sin(2 * math.pi * (t / period + phase))
def cs(t, period, phase=0.0): return math.cos(2 * math.pi * (t / period + phase))
def env(t, t0, t1, a=0.15, r=0.15):
    """1 between t0 and t1 with smooth attack/release"""
    return ss(t0 - a, t0, t) * (1 - ss(t1, t1 + r, t))
def blink(t, t0, close=0.07, hold=0.04, open_=0.12):
    """0 open .. 1 closed: a quick close, a short hold, a slower open"""
    if t < t0 or t > t0 + close + hold + open_: return 0.0
    if t < t0 + close: return ss(t0, t0 + close, t)
    if t < t0 + close + hold: return 1.0
    return 1 - ss(t0 + close + hold, t0 + close + hold + open_, t)
def noise1(t, seed=0, freq=1.0):
    """smooth 1D value noise in [-1, 1]"""
    x = t * freq + seed * 17.13
    i = math.floor(x); f = x - i
    def h(n):
        v = math.sin(n * 127.1 + seed * 311.7) * 43758.5453
        return (v - math.floor(v)) * 2 - 1
    u = f * f * (3 - 2 * f)
    return h(i) * (1 - u) + h(i + 1) * u
def bounce_ease(x):
    """overshoot settle (0 -> 1)"""
    x = max(0.0, min(1.0, x))
    return 1 - math.exp(-6 * x) * math.cos(9 * x)
def arc(x):
    """0..1 -> parabola 0..1..0"""
    return max(0.0, 4 * x * (1 - x))

# ---------------------------------------------------------------- poser ----------------------------------------------------------------
class Poser:
    def __init__(self, arm_ob, rest_bones, eyes, mouth_normal):
        self.ob = arm_ob
        self.bones = rest_bones
        self.R = {b.name: b.matrix_local.to_3x3().normalized() for b in arm_ob.data.bones}
        self.eyes = {e['side']: e for e in eyes}
        self.mouth_n = Vector(mouth_normal)
        self.legs = [s for s in ('L', 'R') if 'thigh.' + s in self.R]
        self.clear()

    def clear(self):
        self.q = {}; self.l = {}; self.s = {}; self.feet = {s: (Vector(), 0.0, 0.0) for s in self.legs}

    def rot(self, b, x=0.0, y=0.0, z=0.0):
        if b not in self.R: return self
        q = Euler((math.radians(x), math.radians(y), math.radians(z)), 'XYZ').to_quaternion()
        self.q[b] = q @ self.q.get(b, Quaternion())
        return self
    def rot_axis(self, b, axis, deg):
        if b not in self.R: return self
        q = Quaternion(Vector(axis).normalized(), math.radians(deg))
        self.q[b] = q @ self.q.get(b, Quaternion())
        return self
    def aim(self, b, direction, k=1.0):
        """swing bone b so it points along direction (world), blended by k"""
        if b not in self.R: return self
        h, t = self.bones[b]
        rest = (Vector(t) - Vector(h)).normalized()
        d = Vector(direction).normalized()
        q = rest.rotation_difference(d)
        q = Quaternion().slerp(q, max(0.0, min(1.0, k)))
        self.q[b] = q @ self.q.get(b, Quaternion())
        return self
    def loc(self, b, x=0.0, y=0.0, z=0.0):
        if b not in self.R: return self
        self.l[b] = self.l.get(b, Vector()) + Vector((x, y, z)); return self
    def scale(self, b, x, y=None, z=None):
        if b not in self.R: return self
        self.s[b] = Vector((x, x if y is None else y, x if z is None else z)); return self
    def foot(self, side, offset=(0, 0, 0), pitch=0.0, yaw=0.0):
        """move a foot from its rest spot (world metres), pitch it (toe down +) and turn it"""
        if side in self.feet: self.feet[side] = (Vector(offset), pitch, yaw)
        return self

    # --- shared helpers ---
    def lids(self, closed, side=None, tilt=0.0):
        """0 open .. 1 closed (can go negative to open wider). tilt: rotate the lid line (+ = angry)"""
        for s, e in self.eyes.items():
            if side and s != side: continue
            full = 150 - e.get('rest', 20)
            self.rot_axis('lid.' + s, e['sideax'], full * closed)
            if tilt: self.rot_axis('lid.' + s, e['look'], tilt * (1 if s == 'L' else -1))
        return self
    def lids_low(self, raised, side=None):
        """lower lids: 0 hidden .. 1 up to the middle of the eye"""
        for s, e in self.eyes.items():
            if side and s != side: continue
            full = 118 - e.get("rest_low", 30)
            self.rot_axis('lidlow.' + s, e['sideax'], -full * raised)
        return self
    def happy(self, k):
        """smiling eyes: the lower lids push up, the upper ones come down a touch"""
        return self.lids_low(0.62 * k).lids(0.22 * k)
    def look(self, yaw=0.0, pitch=0.0):
        for s in self.eyes: self.rot('eye.' + s, pitch, 0, yaw)
        return self
    def mouth(self, opened, wide=1.0):
        """0 closed .. 1 open"""
        o = max(0.0, opened)
        n = self.mouth_n
        self.loc('mouth', *(n * (0.021 * min(1.0, o * 3))))
        self.scale('mouth', 0.75 + 0.25 * wide + 0.1 * o, 1.0, 0.35 + 0.75 * o)
        return self

    def apply(self, frame=None):
        pose = self.ob.pose
        for pb in pose.bones:
            n = pb.name
            R = self.R[n]
            q = self.q.get(n)
            if q is not None:
                Rq = R.to_quaternion()
                pb.rotation_quaternion = Rq.inverted() @ q @ Rq
            else:
                pb.rotation_quaternion = Quaternion()
            v = self.l.get(n)
            pb.location = (R.inverted() @ v) if v is not None else Vector()
            s = self.s.get(n)
            pb.scale = s if s is not None else Vector((1, 1, 1))
        if self.legs:
            bpy.context.view_layer.update()
            for side in self.legs: self.ik_leg(side)

    def ik_leg(self, side):
        arm = self.ob.data; pose = self.ob.pose
        th, sh, ft = 'thigh.' + side, 'shin.' + side, 'foot.' + side
        H0 = Vector(self.bones[th][0]); K0 = Vector(self.bones[th][1]); A0 = Vector(self.bones[sh][1])
        l1, l2 = (K0 - H0).length, (A0 - K0).length
        off, pitch, yaw = self.feet[side]
        root = pose.bones['root'].matrix @ arm.bones['root'].matrix_local.inverted()
        A = root @ (A0 + off)
        H = pose.bones[th].matrix.translation.copy()
        d = A - H
        dist = max(abs(l1 - l2) + 1e-4, min(d.length, (l1 + l2) * 0.999))
        u = d.normalized()
        A = H + u * dist
        hipm = pose.bones['hips'].matrix.to_3x3()
        pole = hipm @ Vector((0, -1, 0)) + (K0 - (H0 + (A0 - H0) * ((K0 - H0).dot(A0 - H0) / (A0 - H0).length_squared))) * 4
        perp = (pole - u * pole.dot(u))
        perp = perp.normalized() if perp.length > 1e-6 else Vector((0, -1, 0))
        ca = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
        a = math.acos(max(-1.0, min(1.0, ca)))
        K = H + u * math.cos(a) * l1 + perp * math.sin(a) * l1
        def place(bone, head, tail, rest_h, rest_t):
            M0 = arm.bones[bone].matrix_local.to_3x3()
            Rm = (rest_t - rest_h).normalized().rotation_difference((tail - head).normalized()).to_matrix()
            M = (Rm @ M0).to_4x4(); M.translation = head
            pose.bones[bone].matrix = M
            bpy.context.view_layer.update()
        place(th, H, K, H0, K0)
        place(sh, K, A, K0, A0)
        # foot: keep its rest orientation (turned with the root), then pitch/yaw it
        M0 = arm.bones[ft].matrix_local.to_3x3()
        rootq = root.to_quaternion()
        side_ax = rootq @ Vector((1, 0, 0))
        q = Quaternion(Vector((0, 0, 1)), math.radians(yaw)) @ Quaternion(side_ax, math.radians(pitch)) @ rootq
        M = (q.to_matrix() @ M0).to_4x4(); M.translation = A
        pose.bones[ft].matrix = M
        bpy.context.view_layer.update()

# ---------------------------------------------------------------- baking ----------------------------------------------------------------
def bake(arm_ob, P, name, seconds, pose_fn, loop=True):
    """sample pose_fn(P, t) every frame into a new action pushed onto its own NLA track"""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    ad = arm_ob.animation_data or arm_ob.animation_data_create()
    ad.action = act
    n = int(round(seconds * FPS))
    prev = {}
    for f in range(n + 1):
        t = (f % n if loop else f) / FPS
        P.clear(); pose_fn(P, t); P.apply()
        for pb in arm_ob.pose.bones:
            q = pb.rotation_quaternion.copy()
            if pb.name in prev and prev[pb.name].dot(q) < 0: q.negate()
            pb.rotation_quaternion = q; prev[pb.name] = q
            pb.keyframe_insert('rotation_quaternion', frame=f + 1, group=pb.name)
            pb.keyframe_insert('location', frame=f + 1, group=pb.name)
            pb.keyframe_insert('scale', frame=f + 1, group=pb.name)
    prune(act)
    act.frame_range = (1, n + 1)
    try:
        act.use_frame_range = True; act.use_cyclic = loop
    except Exception: pass
    tr = ad.nla_tracks.new(); tr.name = name
    st = tr.strips.new(name, 1, act); st.name = name
    tr.mute = True
    ad.action = None
    return act


def fcurves_of(act):
    """the F-curves of an action (Blender 4.4+ keeps them in layers/strips/channel bags)"""
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            for bag in strip.channelbags: out.append((bag, list(bag.fcurves)))
    return out

def prune(act, tol=2e-4):
    """collapse channels that never move (rest location, unit scale, identity rotation) to a single rest key,
    so files stay small but switching actions in Blender still puts every bone back to rest"""
    for bag, fcs in fcurves_of(act):
        groups = {}
        for fc in fcs:
            groups.setdefault((fc.data_path, ), []).append(fc)
        for (path,), fcl in groups.items():
            rest = 1.0 if path.endswith('scale') else 0.0
            def flat(fc, r):
                return all(abs(k.co[1] - r) < tol for k in fc.keyframe_points)
            if path.endswith('rotation_quaternion'):
                still = all(flat(fc, 1.0 if fc.array_index == 0 else 0.0) for fc in fcl)
            else:
                still = all(flat(fc, rest) for fc in fcl)
            if still:
                for fc in fcl:
                    f0, v = fc.keyframe_points[0].co[0], (1.0 if path.endswith('rotation_quaternion') and fc.array_index == 0 else rest)
                    fc.keyframe_points.clear(); fc.keyframe_points.insert(f0, v)
