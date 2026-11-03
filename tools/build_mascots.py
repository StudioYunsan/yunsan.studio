"""
Build the Yunsan mascots (panda, rabbit, fox) in Blender, in the same faceted low-poly style
as the cat: a jittered icosphere head shaped by hand-tuned bulges, patchwork facet colours,
lofted ears and layered sticker eyes (outline, amber iris, pupil, glint) like the cat's.

    python tools/build_mascots.py            # with the bpy module (pip install bpy)
    blender -b --python tools/build_mascots.py

Writes assets/src/yunsan_<name>.blend for each mascot. Then run tools/mascots_to_web.py to
export them to the site (assets/<name>.glb and mascot-meshes.js). You can also edit the
.blend files by hand in Blender and only run the export.

Conventions match the cat: front = Blender's Front view (-Y), Z up, each material's Viewport
Display colour is the facet colour. Face attributes tell the exporter what each facet is:
  ys_part   0 fur, 1 ear, 2 nose/mouth (drawn in front of the face), 3 thin strand (whisker)
  ys_eye    0 not an eye, 1 / 2 the left / right eye
  ys_layer  stacking order inside an eye (outline, iris, pupil, glint)
"""
import bpy, bmesh, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------- small vector maths in site space: x right, y up, z toward the viewer ----------
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a)) or 1
    return (a[0] / l, a[1] / l, a[2] / l)
def lerp(a, b, t): return add(a, mul(sub(b, a), t))
def hsh(*xs):
    h = math.sin(sum(x * k for x, k in zip(xs, (127.1, 311.7, 74.7, 19.3)))) * 43758.5453
    return h - math.floor(h)
def pick(pal, *xs): return pal[int(hsh(*xs) * len(pal)) % len(pal)]
def bump(u, cx, cy, sx, sy, front=1.0):
    """a soft bump on the unit sphere centred on the direction (cx, cy, +z)"""
    return math.exp(-(((u[0] - cx) / sx) ** 2 + ((u[1] - cy) / sy) ** 2)) * max(0.0, u[2]) ** front

class Model:
    def __init__(self, name):
        self.name, self.V, self.F = name, [], []   # F: (verts, colour, part, eye, layer)
    def vert(self, p):
        self.V.append(tuple(p)); return len(self.V) - 1
    def face(self, idx, col, part=0, eye=0, layer=0, out=None):
        """add a triangle; with out (a point inside the solid) it is turned to face away from it"""
        if out is not None:
            a, b, c = (self.V[i] for i in idx)
            if dot(cross(sub(b, a), sub(c, a)), sub(a, out)) < 0: idx = (idx[0], idx[2], idx[1])
        self.F.append((tuple(idx), col, part, eye, layer))

    # a head: an icosphere whose unit directions go through shape(u) -> point, coloured by colour(u)
    def head(self, shape, colour, subdiv=3, jitter=0.06):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
        dirs = [(v.co.x, v.co.z, -v.co.y) for v in bm.verts]
        base = len(self.V)
        for u in dirs:
            k = 1 + (hsh(u[0] * 9.1, u[1] * 7.3, u[2] * 5.7) - 0.5) * jitter
            self.vert(mul(shape(norm(u)), k))
        for f in bm.faces:
            ids = [base + v.index for v in f.verts]
            uc = norm(add(add(dirs[f.verts[0].index], dirs[f.verts[1].index]), dirs[f.verts[2].index]))
            self.face(ids, colour(uc, len(self.F)), out=(0, 0, 0))
        bm.free()

    def blob(self, centre, radii, colour, part=0, subdiv=2, rot=None):
        """a small faceted ellipsoid (panda ears, noses)"""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
        base = len(self.V)
        for v in bm.verts:
            p = (v.co.x * radii[0], v.co.z * radii[1], -v.co.y * radii[2])
            if rot: p = rot(p)
            self.vert(add(centre, p))
        for f in bm.faces:
            self.face([base + v.index for v in f.verts], colour(len(self.F)), part, out=centre)
        bm.free()

    def ear(self, base, up, front, rings, inner, rim, back, tip=None, tip_from=1.1, part=1):
        """a lofted ear. rings: [(height, half width, depth)], the front scooped into an inner panel"""
        up, front = norm(up), norm(front)
        side = norm(cross(up, front))
        R = []
        for (h, w, d) in rings:
            c = add(base, mul(up, h))
            R.append([self.vert(add(c, mul(side, -w))),                                   # L
                      self.vert(add(add(c, mul(side, -w * 0.62)), mul(front, d * 0.35))),  # inner edge, left
                      self.vert(add(c, mul(front, -d * 0.15))),                             # scooped centre
                      self.vert(add(add(c, mul(side, w * 0.62)), mul(front, d * 0.35))),   # inner edge, right
                      self.vert(add(c, mul(side, w))),                                    # R
                      self.vert(add(c, mul(front, -d)))])                                 # back ridge
        top = add(base, mul(up, rings[-1][0] + rings[-1][1] * 1.2))
        t = self.vert(top)
        n = len(rings)
        for k in range(n - 1):
            a, b = R[k], R[k + 1]
            frac = (rings[k][0] + rings[k + 1][0]) / 2 / rings[-1][0]
            for j in range(6):
                j2 = (j + 1) % 6
                if j in (1, 2): col = inner(k, j)
                elif j in (0, 3): col = rim(k, j)
                else: col = back(k, j)
                if tip and frac > tip_from: col = tip(k, j)
                axis = add(add(base, mul(up, (rings[k][0] + rings[k + 1][0]) / 2)), mul(front, -rings[k][2] * 0.3))
                o = axis if j not in (1, 2) else add(axis, mul(front, -2))
                self.face((a[j], b[j], b[j2]), col, part, out=o)
                self.face((a[j], b[j2], a[j2]), col, part, out=o)
        last = R[-1]
        for j in range(6):
            j2 = (j + 1) % 6
            col = (tip or (inner if j in (1, 2) else rim if j in (0, 3) else back))(n, j)
            o = add(base, mul(up, rings[-1][0] * 0.6)) if j not in (1, 2) else add(add(top, mul(up, -1)), mul(front, -2))
            self.face((last[j], t, last[j2]), col, part, out=o)

    def eye(self, c, n, w, h, tilt, which, iris, outline='#2e2426', pupil='#1d1517', glint='#fff8ec', round_=False, under=None):
        """sticker eye like the cat's: an outline fan, an amber iris fan, a pupil and a glint, each a
        hair further out along the face normal n"""
        n = norm(n)
        u = norm(cross((0, 1, 0), n))
        v = norm(cross(n, u))
        side = 1 if c[0] > 0 else -1
        ct, st = math.cos(tilt * side), math.sin(tilt * side)
        def at(x, y, off):
            x, y = x * side, y
            rx, ry = x * ct - y * st, x * st + y * ct
            return add(add(add(c, mul(n, off)), mul(u, rx)), mul(v, ry))
        if round_:
            ring = [(math.cos(a), math.sin(a)) for a in (i * math.pi / 5 for i in range(10))]
        else:   # almond, pointier at the outer corner
            ring = [(-1, -0.08), (-0.6, 0.62), (0.1, 0.95), (0.72, 0.66), (1, 0.1), (0.66, -0.55), (0.05, -0.85), (-0.6, -0.6)]
        def fan(scale_w, scale_h, off, col, layer, pts=ring, dy=0.0):
            cc = self.vert(at(0, dy * h, off))
            ids = [self.vert(at(p[0] * w * scale_w, (p[1] + dy) * h * scale_h, off)) for p in pts]
            for i in range(len(ids)):
                self.face((cc, ids[i], ids[(i + 1) % len(ids)]), col if isinstance(col, str) else col(i), 0, which, layer, out=add(c, mul(n, -1)))
        if under:   # a patch the eye sits in (the panda's), laid on the head; it does not blink
            uc, ring_pts, cols = under
            cc = self.vert(uc); ids = [self.vert(q) for q in ring_pts]
            for i in range(len(ids)):
                self.face((cc, ids[i], ids[(i + 1) % len(ids)]), cols[i % len(cols)], 4, which, 0, out=add(c, mul(n, -1)))
        fan(1.16, 1.22, 0.0, outline, 1)
        fan(0.96, 0.98, 0.012, lambda i: iris[i % len(iris)], 2)
        if round_:
            fan(0.52, 0.58, 0.022, pupil, 3)
        else:
            fan(0.16, 0.86, 0.022, pupil, 3, pts=[(0, 1), (1, 0), (0, -1), (-1, 0)])
        g = [self.vert(at(-0.42 * w, 0.5 * h, 0.03)), self.vert(at(-0.08 * w, 0.62 * h, 0.03)), self.vert(at(-0.3 * w, 0.22 * h, 0.03))]
        self.face(g, glint, 0, which, 4, out=add(c, mul(n, -1)))

    def strand(self, a, b, width, col, part=3):
        """a thin sliver (a whisker or a mouth line), drawn from both sides"""
        d = norm(sub(b, a)); s = norm(cross(d, (0, 0, 1)))
        if abs(dot(d, (0, 0, 1))) > 0.9: s = (1, 0, 0)
        p0 = self.vert(add(a, mul(s, width))); p1 = self.vert(add(a, mul(s, -width))); p2 = self.vert(b)
        self.face((p0, p1, p2), col, part)

    def strip(self, pts, width, col, part=3):
        for i in range(len(pts) - 1): self.strand(pts[i], pts[i + 1], width, col, part)
        if len(pts) > 2: self.strand(pts[-1], pts[-2], width, col, part)


def surface(shape, d):
    """a point on the (unjittered) head in direction d, and the outward normal there"""
    d = norm(d)
    p = shape(d)
    e1 = norm(cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)))
    e2 = norm(cross(d, e1))
    a = sub(shape(norm(add(d, mul(e1, 0.01)))), p)
    b = sub(shape(norm(add(d, mul(e2, 0.01)))), p)
    n = norm(cross(a, b))
    if dot(n, d) < 0: n = mul(n, -1)
    return p, n

# warm palettes, close to the cat's
IRIS = ['#f28a1e', '#e8901e', '#ebae42', '#d97e28']
INK = '#2e2426'

# ---------------------------------------------------------------- panda ----------------------------------------------------------------
def panda():
    M = Model('panda')
    FUR = ['#f6f1e8', '#ece3d4', '#fbf8f1', '#e6dac6', '#f2e8d8', '#efe5d2']
    DARK = ['#2e2628', '#3a3034', '#241e20', '#463a38', '#33292b']
    MUZ = ['#fbf6ee', '#f3eadc', '#fffaf2']
    BLUSH = ['#f0a07a', '#eb9372']
    EYES = [(-0.37, 0.05), (0.37, 0.05)]
    def shape(u):
        x, y, z = u
        x *= 1.1 * (1 + 0.1 * max(0, -y))      # fuller cheeks
        y *= 0.94
        z *= 0.94
        m = bump(u, 0, -0.38, 0.36, 0.26)       # muzzle
        return add((x, y, z), mul(u, 0.2 * m))
    def patch(u):
        if u[2] < 0.3: return False
        for (ex, ey) in EYES:
            s = 1 if ex > 0 else -1
            dx, dy = u[0] - ex - 0.01 * s, u[1] - ey + 0.05
            a = 0.42 * s   # droopy ovals, tipped in toward the nose
            px, py = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
            if (px / 0.15) ** 2 + (py / 0.22) ** 2 < 1: return True
        return False
    def colour(u, i):
        if patch(u): return pick(DARK, *u)   # under the sticker patch, so no light seams show at its edge
        if bump(u, 0, -0.38, 0.3, 0.22) > 0.45: return pick(MUZ, *u)
        if u[2] > 0.3 and -0.5 < u[1] < -0.28 and 0.56 < abs(u[0]) < 0.8: return pick(BLUSH, *u)
        return pick(FUR, *u)
    M.head(shape, colour)
    for s in (-1, 1):   # round black ears
        p, n = surface(shape, (0.66 * s, 0.7, -0.08))
        M.blob(add(p, mul(n, 0.06)), (0.33, 0.31, 0.17), lambda i: pick(DARK, i * 1.3), part=1,
               rot=lambda q, s=s: (q[0] * math.cos(0.5 * s) - q[1] * math.sin(0.5 * s), q[0] * math.sin(0.5 * s) + q[1] * math.cos(0.5 * s), q[2]))
    for k, (ex, ey) in enumerate(EYES):
        s = 1 if ex > 0 else -1
        ring = []
        for i in range(12):   # the droopy patch: a tilted oval traced over the head
            a = i * math.pi / 6
            px, py = 0.19 * math.cos(a), 0.27 * math.sin(a)
            t = 0.42 * s
            dx, dy = px * math.cos(t) - py * math.sin(t), px * math.sin(t) + py * math.cos(t)
            x, y = ex + 0.01 * s + dx, ey - 0.05 + dy
            q, qn = surface(shape, (x, y, math.sqrt(max(0.05, 1 - x * x - y * y))))
            ring.append(add(q, mul(qn, 0.03)))
        x, y = ex + 0.01 * s, ey - 0.05
        q, qn = surface(shape, (x, y, math.sqrt(1 - x * x - y * y)))
        p, n = surface(shape, (ex, ey, 0.9))
        M.eye(add(p, mul(n, 0.045)), n, 0.13, 0.11, 0.25, k + 1, IRIS, under=(add(q, mul(qn, 0.035)), ring, [pick(DARK, k, i) for i in range(12)]))
    p, n = surface(shape, (0, -0.24, 1))
    M.blob(add(p, mul(n, 0.02)), (0.14, 0.085, 0.08), lambda i: pick(DARK, i), part=2)
    # little w mouth under the nose
    q, _ = surface(shape, (0, -0.36, 1)); q = add(q, (0, 0, 0.03))
    M.strip([add(q, (-0.13, -0.02, -0.02)), add(q, (-0.065, -0.07, 0)), add(q, (0, -0.0, 0.01))], 0.012, INK, part=2)
    M.strip([add(q, (0, -0.0, 0.01)), add(q, (0.065, -0.07, 0)), add(q, (0.13, -0.02, -0.02))], 0.012, INK, part=2)
    return M

# ---------------------------------------------------------------- rabbit ----------------------------------------------------------------
def rabbit():
    M = Model('rabbit')
    FUR = ['#f6eee2', '#efe2cf', '#faf5ec', '#e9dac3', '#f3e7d6']
    SAND = ['#d9b994', '#cfa97f', '#e2c6a2', '#c79c72']
    PINK = ['#f2a48a', '#eb8f78', '#f6b89e', '#ee9d86']
    WHITE = ['#fffaf3', '#f8f1e6']
    def shape(u):
        x, y, z = u
        x *= 0.95 * (1 + 0.16 * max(0, -y) * (1 - abs(y)))   # round cheeks
        y *= 1.0
        z *= 0.92
        m = bump(u, 0, -0.3, 0.3, 0.24)
        return add((x, y, z), mul(u, 0.12 * m))
    def colour(u, i):
        if bump(u, 0, -0.32, 0.3, 0.22) > 0.4: return pick(WHITE, *u)
        if u[2] > 0.35 and -0.42 < u[1] < -0.12 and 0.48 < abs(u[0]) < 0.78: return pick(PINK, *u)
        if (u[0] < -0.2 and u[1] > 0.25) or (u[1] > 0.55 and u[0] < 0.15):   # a sandy patch over one eye, like the cat's calico
            return pick(SAND, *u)
        return pick(FUR, *u)
    M.head(shape, colour)
    for s in (-1, 1):
        p, n = surface(shape, (0.3 * s, 0.94, -0.05))
        up = norm((0.24 * s, 1, -0.12))
        base = add(p, mul(n, -0.12))
        M.ear(base, up, (0.25 * s * 0 + 0, 0.1, 1), [(0, 0.15, 0.1), (0.4, 0.24, 0.12), (0.82, 0.24, 0.12), (1.15, 0.17, 0.1)],
              inner=lambda k, j: pick(PINK, k, j, 1), rim=lambda k, j, s=s: pick(SAND if s < 0 else FUR, k, j, 2),
              back=lambda k, j, s=s: pick(SAND if s < 0 else FUR, k, j, 3))
    for k, ex in enumerate((-0.44, 0.44)):
        p, n = surface(shape, (ex, 0.12, 0.86))
        M.eye(add(p, mul(n, 0.035)), n, 0.15, 0.16, 0.0, k + 1, IRIS, round_=True)
    p, n = surface(shape, (0, -0.2, 1))
    c = add(p, mul(n, 0.03))   # pink nose: a little upside-down triangle
    a, b, d = M.vert(add(c, (-0.085, 0.04, -0.01))), M.vert(add(c, (0.085, 0.04, -0.01))), M.vert(add(c, (0, -0.055, 0.02)))
    M.face((a, b, d), PINK[1], 2, out=add(c, (0, 0, -1)))
    q, _ = surface(shape, (0, -0.33, 1)); q = add(q, (0, 0, 0.035))
    M.strip([add(c, (0, -0.055, 0.02)), add(q, (0, 0.0, 0.01))], 0.01, INK, part=2)
    M.strip([add(q, (-0.13, 0.02, -0.03)), add(q, (-0.06, -0.035, 0)), add(q, (0, 0, 0.01)), add(q, (0.06, -0.035, 0)), add(q, (0.13, 0.02, -0.03))], 0.011, INK, part=2)
    for s in (-1, 1):   # two buck teeth
        t0 = add(q, (0.005 * s, -0.01, 0.0))
        ids = [M.vert(add(t0, (0, 0, 0))), M.vert(add(t0, (0.05 * s, 0, -0.005))), M.vert(add(t0, (0.05 * s, -0.08, -0.005))), M.vert(add(t0, (0, -0.085, 0)))]
        M.face((ids[0], ids[1], ids[2]), '#fffdf8', 2, out=add(t0, (0, 0, -1)))
        M.face((ids[0], ids[2], ids[3]), '#f3ece0', 2, out=add(t0, (0, 0, -1)))
        for s2 in (0,):
            pass
    for s in (-1, 1):   # whiskers
        root = add(surface(shape, (0.2 * s, -0.27, 0.95))[0], (0, 0, 0.02))
        for j, dy in enumerate((0.1, 0.0, -0.1)):
            M.strand(root, add(root, (s * (0.9 - j * 0.08), dy - 0.04, -0.15)), 0.008, '#f3d6ae' if j != 1 else '#fff6ea')
    return M

# ---------------------------------------------------------------- fox ----------------------------------------------------------------
def fox():
    M = Model('fox')
    ORANGE = ['#e2702a', '#f28a1e', '#d9622a', '#e8901e', '#f6a24e', '#c8682a']
    WHITE = ['#f6f2ea', '#f6deba', '#efe6da', '#fbf6ee']
    DARK = ['#3a2a2a', '#2e2224', '#4e3636']
    def snout(u): return bump(u, 0, -0.3, 0.26, 0.24, front=2)
    def shape(u):
        x, y, z = u
        # an upside-down triangle from the front: wide at the cheeks, narrowing to the jaw
        x *= 1.12 * (1 - 0.1 * max(0, y)) * (1 - 0.62 * max(0, -y - 0.05))
        y *= 0.84
        z *= 0.86
        # cheek ruff: the outer cheek faces flare out and down into a point on each side
        r = math.exp(-((y + 0.12) / 0.2) ** 2) * max(0.0, abs(u[0]) - 0.55) * 1.6
        x += math.copysign(r * 0.7, x); y -= r * 0.3
        s = snout(u)
        return add((x * (1 - 0.45 * s), y * (1 - 0.2 * s), z), (0, -0.05 * s, 0.8 * s))
    def colour(u, i):
        s = snout(u)
        if s > 0.2 and u[1] < -0.34: return pick(WHITE, *u)                  # under the snout
        if u[1] < -0.16 and abs(u[0]) > 0.2 and u[2] > -0.3: return pick(WHITE, *u)    # white cheeks and ruff
        if u[1] < -0.55: return pick(WHITE, *u)
        return pick(ORANGE, *u)
    M.head(shape, colour)
    for s in (-1, 1):
        p, n = surface(shape, (0.5 * s, 0.82, -0.08))
        up = norm((0.42 * s, 1, -0.05))
        M.ear(add(p, mul(n, -0.12)), up, (0, 0.15, 1), [(0, 0.34, 0.16), (0.35, 0.28, 0.13), (0.62, 0.17, 0.09), (0.82, 0.08, 0.05)],
              inner=lambda k, j: pick(WHITE, k, j, 1), rim=lambda k, j: pick(ORANGE, k, j, 2),
              back=lambda k, j: pick(ORANGE, k, j, 3), tip=lambda k, j: pick(DARK, k, j, 4), tip_from=0.62)
    for k, ex in enumerate((-0.36, 0.36)):
        p, n = surface(shape, (ex, 0.12, 0.92))
        M.eye(add(p, mul(n, 0.035)), n, 0.14, 0.085, -0.32, k + 1, IRIS)
    tip = max(M.V, key=lambda p: p[2])   # the snout's front vertex
    M.blob(add(tip, (0, 0.03, -0.01)), (0.11, 0.075, 0.08), lambda i: pick(DARK, i), part=2)
    q = add(surface(shape, (0, -0.42, 1))[0], (0, 0, 0.02))
    M.strip([add(tip, (0, -0.06, 0.03)), add(q, (0, 0, 0.02))], 0.01, INK, part=2)
    M.strip([add(q, (-0.12, 0.03, -0.06)), add(q, (0, 0, 0.02)), add(q, (0.12, 0.03, -0.06))], 0.011, INK, part=2)
    for s in (-1, 1):
        root = add(surface(shape, (0.16 * s, -0.3, 0.97))[0], (0, 0, 0.0))
        for j, dy in enumerate((0.06, -0.04)):
            M.strand(root, add(root, (s * (0.62 - j * 0.08), dy, -0.25)), 0.007, '#3a2a2a')
    return M

# ---------------------------------------------------------------- write .blend ----------------------------------------------------------------
def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def to_blend(M):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('Yunsan%sHead' % M.name.title())
    me.from_pydata([(p[0], -p[2], p[1]) for p in M.V], [], [f[0] for f in M.F])
    me.update()
    cols = sorted(set(f[1] for f in M.F))
    for h in cols:
        m = bpy.data.materials.new('Yunsan%s_%s' % (M.name.title(), h[1:]))
        rgb = [srgb_to_lin(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        m.diffuse_color = (*rgb, 1)
        me.materials.append(m)
    for attr in ('ys_part', 'ys_eye', 'ys_layer'):
        me.attributes.new(attr, 'INT', 'FACE')
    for i, f in enumerate(M.F):
        poly = me.polygons[i]
        poly.material_index = cols.index(f[1])
        poly.use_smooth = False
        me.attributes['ys_part'].data[i].value = f[2]
        me.attributes['ys_eye'].data[i].value = f[3]
        me.attributes['ys_layer'].data[i].value = f[4]
    ob = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(ob)
    path = os.path.join(ROOT, 'assets', 'src', 'yunsan_%s.blend' % M.name)
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print('%s: %d verts, %d tris -> %s' % (M.name, len(M.V), len(M.F), os.path.relpath(path, ROOT)))

if __name__ == '__main__':
    only = [a for a in sys.argv[1:] if a in ('panda', 'rabbit', 'fox')]
    for build in (panda, rabbit, fox):
        if not only or build.__name__ in only:
            to_blend(build())
