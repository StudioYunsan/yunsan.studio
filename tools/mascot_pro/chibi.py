"""
The shared chibi body: a big head, a pear-shaped body, stubby arms and legs, plus whatever each
species adds (ears, tail, snout). Every number is in metres; the characters stand about 1 m tall
with their feet on the ground at z = 0 and face -Y (Blender's Front view).

A species is a dict of parameters (see species.py). build(S) returns:
  fur      - Parts that share the fur texture (head, body, limbs, ears, tail, eyelids)
  details  - (Part, material key) pairs: nose, mouth, whiskers, teeth, mouth cavity
  eyes     - eyeball placements
  bones    - rest positions for the rig
"""
import math
from geo import *

def head_surface(S):
    HC, (rx, ry, rz) = S['head_c'], S['head_r']
    warp = S.get('head_warp')
    def surf(u):
        u = norm(u)
        r = 1 / math.sqrt((u[0] / rx) ** 2 + (u[1] / ry) ** 2 + (u[2] / rz) ** 2)
        p = add(HC, mul(u, r))
        return warp(p) if warp else p
    def normal(u):
        u = norm(u)
        p = surf(u)
        e1 = norm(cross(u, (0, 0, 1) if abs(u[2]) < 0.9 else (1, 0, 0)))
        e2 = norm(cross(u, e1))
        a = sub(surf(add(u, mul(e1, 0.004))), p)
        b = sub(surf(add(u, mul(e2, 0.004))), p)
        n = norm(cross(a, b))
        return n if dot(n, u) > 0 else mul(n, -1)
    return surf, normal

def bump(d, d0, width):
    """smooth bump on the unit sphere around direction d0, width in radians-ish"""
    c = dot(d, norm(d0))
    return math.exp(-((1 - c) / (width * width)))

def build(S):
    fur, details, bones = [], [], {}
    HC = S['head_c']
    surf, normal = head_surface(S)

    # ---- head: a vertical ellipsoid tube, seam down the back ----
    rx, ry, rz = S['head_r']
    warp = S.get('head_warp')
    head = ellipsoid('head', 'head', HC, (rx, ry, rz), k=S.get('head_k', 8), rings=S.get('head_rings', 13),
                     axis=(0, 0, 1), ref=(0, -1, 0), seam_dir=-math.pi / 2,
                     warp=(lambda p, t: warp(p)) if warp else None, uvscale=1.6)
    fur.append(head)

    # ---- body ----
    prof = S['torso']   # [(z, rx, ry, y offset)]
    cen = [(0, y, z) for (z, a, b, y) in prof]
    rad = [(a, b) for (z, a, b, y) in prof]
    torso = tube('torso', 'torso', cen, rad, k=6, ref=(0, -1, 0), caps=(0.45, 0.35), cap_rings=(2, 1),
                 seam_dir=-math.pi / 2, warp=S.get('torso_warp'))
    fur.append(torso)

    # ---- legs (hip -> knee -> ankle -> toe, one tube, flat sole) ----
    for side, sx in (('L', 1), ('R', -1)):
        pts = [(x * sx, y, z) for (x, y, z) in S['leg_path']]
        rads = S['leg_r']
        sole = S.get('sole', 0.0)
        def legwarp(p, t, sole=sole, w=0.016):
            x = (p[2] - sole) / w   # soft clamp: a flat sole that rounds into the toes
            if x >= 1: return p
            f = 0.0 if x <= -1 else (x + 1) ** 2 / 4
            return (p[0], p[1], sole + w * f)
        dense = resample(pts, rads, S.get('leg_rings', 9))
        leg = tube('leg.' + side, 'leg', dense[0], dense[1], k=4, ref=(0, -1, 0), caps=(0.4, 0.8), cap_rings=(1, 2),
                   seam_dir=math.pi / 2 if False else (math.pi if sx > 0 else 0), warp=legwarp)
        fur.append(leg)
        bones['thigh.' + side] = (pts[0], pts[1])
        bones['shin.' + side] = (pts[1], pts[2])
        bones['foot.' + side] = (pts[2], pts[3])

    # ---- arms ----
    for side, sx in (('L', 1), ('R', -1)):
        pts = [(x * sx, y, z) for (x, y, z) in S['arm_path']]
        dense = resample(pts, S['arm_r'], S.get('arm_rings', 9))
        arm = tube('arm.' + side, 'arm', dense[0], dense[1], k=4, ref=(0, -1, 0), caps=(0.4, 0.9), cap_rings=(1, 2),
                   seam_dir=(math.pi if sx > 0 else 0))
        fur.append(arm)
        bones['upperarm.' + side] = (pts[0], pts[1])
        bones['forearm.' + side] = (pts[1], pts[2])
        bones['hand.' + side] = (pts[2], pts[3])

    # ---- ears ----
    if 'ears' in S:
        for side, sx in (('L', 1), ('R', -1)):
            E = S['ears']
            pts, rads = E['path'](sx, surf, normal)
            ear = tube('ear.' + side, 'ear', pts, rads, k=E.get('k', 4), ref=E['front'](sx), caps=(0.3, E.get('tip', 0.5)),
                       cap_rings=(1, 1), seam_dir=-math.pi / 2, profile=E.get('profile'))
            fur.append(ear)
            nb = E.get('bones', 2)
            chain = split_path(pts, nb)
            for i in range(nb):
                bones['ear%d.%s' % (i + 1, side)] = chain[i]

    # ---- tail ----
    if 'tail' in S:
        T = S['tail']
        pts, rads = T['pts'], T['r']
        tail = tube('tail', 'tail', pts, rads, k=T.get('k', 4), ref=T.get('ref', (0, 0, 1)), caps=(0.3, T.get('tip', 0.9)),
                    cap_rings=(1, 2), seam_dir=-math.pi / 2, warp=T.get('warp'))
        fur.append(tail)
        nb = T.get('bones', 4)
        chain = split_path(pts, nb)
        for i in range(nb):
            bones['tail%d' % (i + 1)] = chain[i]

    # fur tufts: little curved, flattened cones (cheek ruffs, a chest tuft) that break up the silhouette
    for i, tf in enumerate(S.get('tufts', [])):
        for sx in ((1, -1) if tf.get('mirror', True) else (1,)):
            for j, (d, ang, ln, wd) in enumerate(tf['items']):
                d = (d[0] * sx, d[1], d[2])
                if tf['on'] == 'head':
                    base, n = surf(d), normal(d)
                else:
                    base, n = tf['at'](d), norm(d)
                base = sub(base, mul(n, wd * 0.9))
                out_dir = norm(add(n, (ang[0] * sx, ang[1], ang[2])))
                side = norm(cross(out_dir, (0, 0, 1))) if abs(out_dir[2]) < 0.95 else (1, 0, 0)
                curl = mul(norm(cross(side, out_dir)), tf.get('curl', 0.3) * ln)
                p3 = add(base, mul(out_dir, ln))
                pts = [bezier(base, add(base, mul(out_dir, ln * 0.4)), add(add(base, mul(out_dir, ln * 0.8)), mul(curl, 0.5)), add(p3, curl), t / 5) for t in range(6)]
                rads = [(wd * (1 - 0.92 * (t / 5) ** 1.2), wd * 0.45 * (1 - 0.9 * (t / 5))) for t in range(6)]
                P = tube('%s.%s%d' % (tf['kind'], 'L' if sx > 0 else 'R', j), tf['kind'], pts, rads, k=2,
                         ref=n, caps=(0.3, 0.6), cap_rings=(0, 1))
                fur.append(P)
    for extra in S.get('extra_fur', []):
        fur += extra(surf, normal)

    # ---- eyes and lids ----
    eyes = []
    for side, sx in (('L', 1), ('R', -1)):
        ed = S['eye_dir']; ed = (ed[0] * sx, ed[1], ed[2])
        p, n = surf(ed), normal(ed)
        re = S['eye_r']
        c = sub(p, mul(n, re * S.get('eye_sink', 0.5)))
        # look direction: mostly forward, a little outward like the surface
        look = norm(lerp((0, -1, 0), n, S.get('eye_splay', 0.35)))
        sd = norm(cross((0, 0, 1), look)); upv = norm(cross(look, sd))
        eyes.append({'side': side, 'c': c, 'r': re, 'look': look, 'sideax': sd, 'up': upv, 'rest': S.get('lid_rest', 15), 'rest_low': S.get('lidlow_rest', 30)})
        fur.append(lid_shell('lid.' + side, c, re * 1.085, sd, upv, look, math.radians(S.get('lid_rest', 15)),
                             thick=1 - 1.025 / 1.085))
        low = lid_shell('lidlow.' + side, c, re * 1.07, sd, mul(upv, -1), look, math.radians(S.get('lidlow_rest', 30)),
                        span=math.radians(150), thick=1 - 1.02 / 1.07)
        low.kind = 'lidlow'
        fur.append(low)
        bones['lidlow.' + side] = (c, add(c, mul(look, re * 0.8)))
        bones['eye.' + side] = (c, add(c, mul(look, re * 1.2)))
        bones['lid.' + side] = (c, add(c, mul(look, re * 1.0)))

    # ---- body bones ----
    tz = [z for (z, a, b, y) in prof]
    ty = S['torso'][0][3]
    hip = (0, ty, tz[0] + (tz[-1] - tz[0]) * 0.15)
    bones['root'] = ((0, 0, 0), (0, 0.15, 0))
    bones['hips'] = (hip, (0, ty, mix(tz[0], tz[-1], 0.4)))
    bones['spine'] = (bones['hips'][1], (0, ty, mix(tz[0], tz[-1], 0.72)))
    bones['chest'] = (bones['spine'][1], (0, ty, tz[-1] - 0.01))
    bones['neck'] = (bones['chest'][1], (0, HC[1] * 0.5 + ty * 0.5, HC[2] - S['head_r'][2] * 0.55))
    bones['head'] = (bones['neck'][1], (0, HC[1], HC[2] + S['head_r'][2] * 1.1))
    mouth = S['mouth_dir']
    mp, mn = surf(mouth), normal(mouth)
    bones['mouth'] = (sub(mp, mul(mn, 0.03)), add(sub(mp, mul(mn, 0.03)), mul(mn, 0.05)))

    nd = S.get('nose_dir')
    if nd:
        npnt, nn = surf(nd), normal(nd)
        bones['nose'] = (sub(npnt, mul(nn, 0.02)), add(npnt, mul(nn, 0.03)))
    for d in S.get('details', []):
        details += d(surf, normal)

    return {'fur': fur, 'details': details, 'eyes': eyes, 'bones': bones, 'surf': surf, 'normal': normal}


def resample(pts, rads, n):
    """a smooth Catmull-Rom path through pts with n rings, radii interpolated"""
    out, rr = [], []
    m = len(pts) - 1
    for i in range(n):
        s = i / (n - 1) * m
        seg = min(int(s), m - 1)
        t = s - seg
        p0 = pts[max(seg - 1, 0)]; p1 = pts[seg]; p2 = pts[seg + 1]; p3 = pts[min(seg + 2, m)]
        t2, t3 = t * t, t * t * t
        p = tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
                         (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3) for k in range(3))
        out.append(p)
        r0, r1 = rads[seg], rads[seg + 1]
        e = t * t * (3 - 2 * t)
        rr.append((mix(r0[0], r1[0], e), mix(r0[1], r1[1], e)))
    return out, rr

def split_path(pts, nb):
    """split a polyline into nb bones of equal arc length"""
    L = [0.0]
    for i in range(1, len(pts)): L.append(L[-1] + length(sub(pts[i], pts[i - 1])))
    def at(s):
        s *= L[-1]
        for i in range(1, len(pts)):
            if L[i] >= s:
                t = (s - L[i - 1]) / ((L[i] - L[i - 1]) or 1)
                return lerp(pts[i - 1], pts[i], t)
        return pts[-1]
    return [(at(i / nb), at((i + 1) / nb)) for i in range(nb)]
