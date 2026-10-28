"""
Quad-only building blocks for the Yunsan mascot pack.

Every part is a tube swept along a path, closed at each end by a rounded grid cap, so the whole
model is quads with clean edge loops (rings around each limb, loops around the head). Each part
records where its UV seams go (one line along the back or inside of the tube, and a ring where
each cap meets it) so Blender's angle-based unwrap gives one tidy island per tube and one per cap.

Vectors are plain tuples in Blender space: X right (the character's left), -Y front, Z up.
"""
import math

def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def length(a): return math.sqrt(dot(a, a))
def norm(a):
    l = length(a) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)
def lerp(a, b, t): return add(a, mul(sub(b, a), t))
def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t

def rot_axis(v, axis, ang):
    """rotate v around a unit axis (Rodrigues)"""
    c, s = math.cos(ang), math.sin(ang)
    return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)))

def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return add(add(mul(p0, u * u * u), mul(p1, 3 * u * u * t)), add(mul(p2, 3 * u * t * t), mul(p3, t * t * t)))


def square_ring(k):
    """the 4k grid points around the edge of a k x k square, counter-clockwise, and where each
    lands on the unit circle (a squircle mapping, so the cap's grid meets the ring exactly)"""
    per = [(k, j) for j in range(0, k)] + [(k - j, k) for j in range(0, k)] + \
          [(0, k - j) for j in range(0, k)] + [(j, 0) for j in range(0, k)]
    # start at the middle of the right edge so index 0 sits on the +side axis
    per = per[k // 2:] + per[:k // 2]
    return per, [disk(g, k) for g in per]

def disk(g, k):
    a, b = 2.0 * g[0] / k - 1, 2.0 * g[1] / k - 1
    return (a * math.sqrt(max(0.0, 1 - b * b / 2)), b * math.sqrt(max(0.0, 1 - a * a / 2)))


class Part:
    """one mesh shell: verts, quad faces, seam edges and per-vertex data for texturing and skinning"""
    def __init__(self, name, kind):
        self.name, self.kind = name, kind
        self.V, self.F, self.seams = [], [], set()
        self.t = []        # 0..1 along the part (for weights and markings)
        self.ang = []      # (cos, sin) around the part
        self.uvscale = 1.0 # texel-density boost when packing (faces get more pixels)
    def v(self, p, t=0.0, ang=(1.0, 0.0)):
        self.V.append(tuple(p)); self.t.append(t); self.ang.append(ang)
        return len(self.V) - 1
    def seam(self, a, b): self.seams.add((min(a, b), max(a, b)))


def tube(name, kind, centers, radii, k=4, ref=(0, 0, 1), caps=(0.6, 0.6), cap_rings=(2, 2),
         seam_dir=None, profile=None, warp=None, uvscale=1.0):
    """sweep a ring of 4k points along centers (a list of points) with radii [(rx, ry)].
    ref: a vector the ring's 'y' axis leans toward (ry is measured along it).
    caps: dome length at each end as a fraction of the end radius (0 = flat), None for an open end.
    seam_dir: the ring direction (in the ring's x/y plane, as an angle) the UV seam runs along.
    profile(t, (cx, cy)) -> (sx, sy): reshape the ring (scoops, flat soles).
    warp(p, t) -> p: a last displacement of every vertex."""
    P = Part(name, kind); P.uvscale = uvscale
    n = len(centers)
    per, ring = square_ring(k)
    segs = len(ring)
    # arc-length parameter
    L = [0.0]
    for i in range(1, n): L.append(L[-1] + length(sub(centers[i], centers[i - 1])))
    total = L[-1] or 1.0
    T = []
    for i in range(n):
        a, b = centers[max(0, i - 1)], centers[min(n - 1, i + 1)]
        T.append(norm(sub(b, a)))
    # parallel-transported frames
    up = norm(sub(ref, mul(T[0], dot(ref, T[0]))))
    frames = []
    for i in range(n):
        if i:
            up = norm(sub(up, mul(T[i], dot(up, T[i]))))
        side = norm(cross(up, T[i]))
        frames.append((side, up))
    # rotate the ring so index 0 points along seam_dir
    shift = 0
    if seam_dir is not None:
        best = max(range(segs), key=lambda j: ring[j][0] * math.cos(seam_dir) + ring[j][1] * math.sin(seam_dir))
        shift = best
    order = [(j + shift) % segs for j in range(segs)]

    def ring_point(i, j, scale=1.0, adv=0.0, tparam=None):
        cx, cy = ring[order[j]]
        t = L[i] / total if tparam is None else tparam
        rx, ry = radii[i]
        sx, sy = (1.0, 1.0) if profile is None else profile(t, (cx, cy))
        side, upv = frames[i]
        p = add(centers[i], add(mul(side, cx * rx * sx * scale), mul(upv, cy * ry * sy * scale)))
        return add(p, mul(T[i], adv))

    R = []
    for i in range(n):
        t = L[i] / total
        R.append([P.v(ring_point(i, j), t, ring[order[j]]) for j in range(segs)])
    for i in range(n - 1):
        for j in range(segs):
            j2 = (j + 1) % segs
            P.F.append((R[i][j], R[i][j2], R[i + 1][j2], R[i + 1][j]))
        P.seam(R[i][0], R[i + 1][0])

    def cap(end):
        i = 0 if end == 0 else n - 1
        clen = caps[end]
        if clen is None: return
        sign = -1 if end == 0 else 1
        r_end = max(radii[i])
        depth = clen * r_end
        rings = [R[i]]
        nr = cap_rings[end]
        tval = 0.0 if end == 0 else 1.0
        for q in range(1, nr + 1):
            th = (q / (nr + 1)) * (math.pi / 2) * 0.82
            rr = [P.v(ring_point(i, j, math.cos(th), sign * depth * math.sin(th), tval), tval, ring[order[j]]) for j in range(segs)]
            for j in range(segs):
                j2 = (j + 1) % segs
                P.F.append((rings[-1][j], rings[-1][j2], rr[j2], rr[j]))
            P.seam(rings[-1][0], rr[0])   # the lengthwise seam runs on to the cap, so the tube opens flat
            rings.append(rr)
        th_last = (nr / (nr + 1)) * (math.pi / 2) * 0.82
        last = rings[-1]
        for j in range(segs): P.seam(last[j], last[(j + 1) % segs])
        # grid patch: boundary = last ring
        gid = {}
        inv = {per[order[j]]: j for j in range(segs)}
        for gx in range(k + 1):
            for gy in range(k + 1):
                if (gx, gy) in inv:
                    gid[(gx, gy)] = last[inv[(gx, gy)]]
                else:
                    dx, dy = disk((gx, gy), k)
                    r = math.sqrt(dx * dx + dy * dy)
                    c = math.cos(th_last)
                    side, upv = frames[i]
                    rx, ry = radii[i]
                    sx, sy = (1.0, 1.0) if profile is None else profile(tval, (dx, dy))
                    p = add(centers[i], add(mul(side, dx * rx * sx * c), mul(upv, dy * ry * sy * c)))
                    p = add(p, mul(T[i], sign * depth * math.sqrt(max(0.0, 1 - (c * r) ** 2))))
                    gid[(gx, gy)] = P.v(p, tval, (dx, dy))
        for gx in range(k):
            for gy in range(k):
                P.F.append((gid[(gx, gy)], gid[(gx + 1, gy)], gid[(gx + 1, gy + 1)], gid[(gx, gy + 1)]))
    cap(0); cap(1)
    if warp:
        P.V = [warp(p, P.t[idx]) for idx, p in enumerate(P.V)]
    return P


def ellipsoid(name, kind, center, radii, k=6, rings=8, axis=(0, 0, 1), ref=(0, -1, 0), seam_dir=None, warp=None, uvscale=1.0):
    """a closed blob: a tube along axis whose radius follows a circle, capped with small grids"""
    axis = norm(axis)
    pts, rr = [], []
    lo, hi = -0.86, 0.86
    for q in range(rings):
        s = lo + (hi - lo) * q / (rings - 1)
        th = math.asin(s)
        pts.append(add(center, mul(axis, radii[2] * s)))
        rr.append((radii[0] * math.cos(th), radii[1] * math.cos(th)))
    caps = (1 - 0.86 ** 2) ** 0.5
    # cap depth so the dome reaches the pole: remaining height / end radius
    d = radii[2] * (1 - 0.86) / max(rr[0])
    return tube(name, kind, pts, rr, k=k, ref=ref, caps=(d, d), cap_rings=(1, 1), seam_dir=seam_dir, warp=warp, uvscale=uvscale)


def sphere_dirs_warp(center, fn):
    """warp helper: displace a point by fn(unit direction from center, distance)"""
    def w(p, t):
        d = sub(p, center)
        r = length(d) or 1e-6
        return add(center, fn(mul(d, 1 / r), r))
    return w


def strip(name, kind, pts, widths, normal_fn, thick=0.004):
    """a thin flat ribbon (mouth lines, brows) with a little thickness so it reads from any side:
    a 4-sided tube with a squashed section"""
    radii = [(w, thick) for w in widths]
    ref = normal_fn(pts[len(pts) // 2])
    return tube(name, kind, pts, radii, k=1, ref=ref, caps=(0.5, 0.5), cap_rings=(0, 0))


def lid_shell(name, c, r, side, up, fwd, edge, span=math.radians(200), thick=0.12, n_th=10, n_ph=9):
    """an eyelid: a thick slice of a sphere around the eyeball. Longitude lines run between the
    poles on the eye's side axis; the shell covers the angles [edge - span, edge] measured from
    up toward fwd, so its front edge is the lid line. Closed (outer, inner, walls), all quads."""
    P = Part(name, 'lid')
    th0, th1 = math.radians(16), math.radians(164)
    def pt(th, ph, rr):
        ring = add(mul(up, math.cos(ph)), mul(fwd, math.sin(ph)))
        return add(c, mul(add(mul(side, math.cos(th) * rr), mul(ring, math.sin(th) * rr)), 1))
    G = {}
    for layer, rr in ((0, r), (1, r * (1 - thick))):
        for i in range(n_th + 1):
            th = mix(th0, th1, i / n_th)
            for j in range(n_ph + 1):
                ph = edge - span + span * j / n_ph
                # t: 0 at the back, 1 at the lid line; ang: (layer, along side)
                G[(layer, i, j)] = P.v(pt(th, ph, rr), j / n_ph, (layer, i / n_th))
    for layer in (0, 1):
        for i in range(n_th):
            for j in range(n_ph):
                q = (G[(layer, i, j)], G[(layer, i + 1, j)], G[(layer, i + 1, j + 1)], G[(layer, i, j + 1)])
                P.F.append(q if layer == 0 else q[::-1])
    # walls around the border
    border = [(i, 0) for i in range(n_th)] + [(n_th, j) for j in range(n_ph)] + \
             [(n_th - i, n_ph) for i in range(n_th)] + [(0, n_ph - j) for j in range(n_ph)]
    for a in range(len(border)):
        b = (a + 1) % len(border)
        P.F.append((G[(0,) + border[a]], G[(1,) + border[a]], G[(1,) + border[b]], G[(0,) + border[b]]))
    for i in range(n_th):   # seams: around the outer border so the outer face is one island
        P.seam(G[(0, i, 0)], G[(0, i + 1, 0)]); P.seam(G[(0, i, n_ph)], G[(0, i + 1, n_ph)])
        P.seam(G[(1, i, 0)], G[(1, i + 1, 0)]); P.seam(G[(1, i, n_ph)], G[(1, i + 1, n_ph)])
    for j in range(n_ph):
        P.seam(G[(0, 0, j)], G[(0, 0, j + 1)]); P.seam(G[(0, n_th, j)], G[(0, n_th, j + 1)])
        P.seam(G[(1, 0, j)], G[(1, 0, j + 1)]); P.seam(G[(1, n_th, j)], G[(1, n_th, j + 1)])
    return P
