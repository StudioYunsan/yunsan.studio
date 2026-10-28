"""
The four Yunsan mascots. Shared chibi proportions, each with its own build and attitude:

  cat     Yun's lead. Confident and curious. Amber tabby, slit pupils, long S tail.
  panda   Gentle and sleepy. Chunky, droopy patches, round ears, stub tail.
  rabbit  Hyper and jumpy. Long ears, big feet, cotton tail, sandy patch over one eye.
  fox     Sly and clever. Pointed snout, black-tipped ears and socks, huge brush tail.
"""
import math
from geo import *
from chibi import bump

def bez_path(p0, p1, p2, p3, n):
    return [bezier(p0, p1, p2, p3, i / (n - 1)) for i in range(n)]

def taper(n, r0, r1, flat=1.0, bulge=None):
    out = []
    for i in range(n):
        t = i / (n - 1)
        r = mix(r0, r1, t)
        if bulge: r *= 1 + bulge(t)
        out.append((r, r * flat))
    return out

def on_face(surf, normal, HC, q, off):
    d = norm(sub(q, HC))
    return add(surf(d), mul(normal(d), off))

def face_curve(surf, normal, HC, centre_dir, pts2d, off=0.002):
    """points given in a 2D frame (x right, y up) on the face around centre_dir, projected onto the head"""
    c = surf(centre_dir); n = normal(centre_dir)
    right = norm(cross((0, 0, 1), n)); right = mul(right, -1) if right[0] < 0 else right
    up = norm(cross(n, right))
    if up[2] < 0: up = mul(up, -1)
    out = []
    for (x, y) in pts2d:
        q = add(c, add(mul(right, x), mul(up, y)))
        out.append(on_face(surf, normal, HC, q, off))
    return out

def scoop(depth=0.4, rim=0.3):
    """ear cross-section: the front (ring +y) is pushed back between the rims, fading at base and tip"""
    def prof(t, c):
        cx, cy = c
        k = smooth(0.0, 0.18, t) * smooth(1.0, 0.75, t)
        if cy > 0:
            inner = smooth(1.0 - rim * 0.4, 1.0 - rim * 1.6, abs(cx))
            return (1.0, mix(1.0, -depth, inner * k))
        return (1.0, 1.0)
    return prof

def whisker(name, root, tip, mid_lift, r0=0.0034, r1=0.0009):
    mid = add(lerp(root, tip, 0.5), (0, 0, mid_lift))
    pts = [bezier(root, lerp(root, mid, 0.66), lerp(tip, mid, 0.66), tip, i / 5) for i in range(6)]
    return tube(name, 'whisker', pts, taper(6, r0, r1), k=1, ref=(0, 0, 1), caps=(0.5, 1.0), cap_rings=(0, 0))

def mouth_parts(surf, normal, HC, mdir, shape, width=0.05, thick=0.0045, cavity=(0.045, 0.04, 0.02)):
    """the mouth line (an ink ribbon) and the cavity hidden just under the skin (the mouth bone pulls it out)"""
    if shape == 'w':
        pts2 = [(-1, 0.25), (-0.75, -0.08), (-0.45, -0.32), (-0.18, -0.14), (0, 0.08), (0.18, -0.14), (0.45, -0.32), (0.75, -0.08), (1, 0.25)]
    elif shape == 'smile':
        pts2 = [(-1, 0.3), (-0.6, -0.1), (-0.2, -0.3), (0.2, -0.3), (0.6, -0.1), (1, 0.3)]
    else:   # 'y': a short drop from the nose then the w
        pts2 = shape
    pts = face_curve(surf, normal, HC, mdir, [(x * width, y * width) for x, y in pts2], off=0.0015)
    n = normal(mdir)
    line = tube('mouth_line', 'ink', pts, [(thick, thick * 0.45)] * len(pts), k=1, ref=n, caps=(0.6, 0.6), cap_rings=(0, 0))
    c = sub(surf(mdir), mul(n, cavity[2] + 0.02))
    cav = ellipsoid('mouth_cavity', 'mouth', add(c, (0, 0, -cavity[1] * 0.35)), cavity, k=4, rings=6, axis=n, ref=(0, 0, 1))
    return [(line, 'ink'), (cav, 'mouth')]

def tongue(surf, normal, HC, mdir, cavity):
    n = normal(mdir)
    c = sub(surf(mdir), mul(n, cavity[2] + 0.017))
    c = add(c, (0, 0, -cavity[1] * 0.55))
    return (ellipsoid('tongue', 'tongue', c, (cavity[0] * 0.62, cavity[1] * 0.42, cavity[2] * 0.75), k=4, rings=6, axis=n, ref=(0, 0, 1)), 'tongue')

# ---------------------------------------------------------------- cat ----------------------------------------------------------------
def cat():
    HC = (0, 0.0, 0.70)
    def head_warp(p):
        d = sub(p, HC); r = length(d); u = mul(d, 1 / r)
        k = 1.0
        k += 0.10 * bump(u, (0.75, -0.35, -0.45), 0.55)  # cheek fluff L
        k += 0.10 * bump(u, (-0.75, -0.35, -0.45), 0.55)  # cheek fluff R
        k += 0.10 * bump(u, (0, -0.85, -0.5), 0.32)   # muzzle
        k -= 0.06 * bump(u, (0, -0.55, 0.85), 0.5)    # flatter brow
        k -= 0.05 * bump(u, (0, 0, -1), 0.6)          # chin tuck
        return add(HC, mul(u, r * k))
    def ear_path(sx, surf, normal):
        d = norm((0.52 * sx, 0.02, 0.85))
        p, n = surf(d), normal(d)
        base = sub(p, mul(n, 0.045))
        up = norm(add(mul(n, 0.75), (0.12 * sx, 0.04, 0.55)))
        tip = add(base, mul(up, 0.22))
        pts = [lerp(base, tip, t) for t in (0, 0.2, 0.42, 0.64, 0.84, 1.0)]
        rads = [(0.088, 0.034), (0.085, 0.032), (0.068, 0.026), (0.047, 0.019), (0.026, 0.011), (0.01, 0.005)]
        return pts, rads
    tail_pts = bez_path((0, 0.12, 0.17), (0, 0.33, 0.12), (0.10, 0.36, 0.42), (0.02, 0.27, 0.60), 11)
    S = {
        'name': 'cat',
        'head_c': HC, 'head_r': (0.30, 0.255, 0.252), 'head_warp': head_warp,
        'torso': [(0.115, 0.10, 0.095, 0.02), (0.15, 0.15, 0.135, 0.02), (0.22, 0.17, 0.152, 0.015), (0.30, 0.16, 0.145, 0.01),
                  (0.38, 0.135, 0.125, 0.005), (0.45, 0.10, 0.095, 0.0), (0.50, 0.075, 0.072, 0.0)],
        'leg_path': [(0.075, 0.02, 0.19), (0.09, 0.0, 0.11), (0.095, -0.01, 0.05), (0.095, -0.075, 0.035)],
        'leg_r': [(0.068, 0.068), (0.058, 0.058), (0.054, 0.056), (0.05, 0.045)],
        'arm_path': [(0.105, 0.0, 0.44), (0.16, -0.015, 0.35), (0.19, -0.03, 0.265), (0.197, -0.035, 0.228)],
        'arm_r': [(0.048, 0.048), (0.040, 0.040), (0.040, 0.040), (0.047, 0.047)],
        'ears': {'path': ear_path, 'front': lambda sx: norm((0.3 * sx, -1, 0.15)), 'profile': scoop(0.45, 0.35), 'tip': 0.4},
        'tail': {'pts': tail_pts, 'r': taper(11, 0.042, 0.028, bulge=lambda t: 0.25 * smooth(0.7, 1.0, t)), 'bones': 5, 'tip': 0.9},
        'eye_dir': (0.40, -0.87, 0.06), 'eye_r': 0.08, 'eye_sink': 0.55, 'eye_splay': 0.3,
        'mouth_dir': (0, -0.80, -0.50),
        'char': {'breath': 2.0, 'tail_amp': 14, 'tail_period': 4.0, 'ear_floppy': 5, 'arm_in': 5, 'elbow': 8,
                 'blink_speed': (0.07, 0.04, 0.12), 'lid_droop': 0.0, 'jump': 0.16,
                 'walk': {'period': 1.0, 'stride': 0.09, 'lift': 0.04, 'bob': 0.008, 'sway': 0.006, 'roll': 3, 'twist': 5,
                          'arm': 18, 'tail_lift': 14, 'tail': 10, 'lean': 3}},
        'tufts': [{'on': 'head', 'kind': 'cheek', 'curl': -0.25, 'items': [
                      ((0.90, -0.12, -0.40), (0.2, 0.5, -0.2), 0.065, 0.042),
                      ((0.84, -0.20, -0.52), (0.1, 0.45, -0.5), 0.06, 0.04),
                      ((0.75, -0.28, -0.62), (0.0, 0.3, -0.8), 0.05, 0.034)]},
                  {'on': 'body', 'kind': 'tuft', 'curl': 0.25, 'at': lambda d: (d[0] * 0.04, -0.095, 0.415 + d[2] * 0.02), 'mirror': False,
                   'items': [((0.0, -1, 0.0), (0.0, -1.2, -1.4), 0.05, 0.03), ((0.5, -1, -0.3), (0.3, -1.2, -1.4), 0.042, 0.026),
                             ((-0.5, -1, -0.3), (-0.3, -1.2, -1.4), 0.042, 0.026)]}],
        'pupil': 'slit', 'lid_rest': 38, 'eye_tex': {'iris_r': 0.43, 'pupil_w': 0.05, 'pupil_h': 0.25},
    }
    nose_dir = norm((0, -0.86, -0.36))
    S['nose_dir'] = nose_dir
    def details(surf, normal):
        out = []
        p, n = surf(nose_dir), normal(nose_dir)
        def nose_w(q, t):   # rounded triangle, point down
            d = sub(q, p)
            down = -d[2]
            return (q[0] * (1 - 0.55 * smooth(-0.01, 0.02, down)) + p[0] * 0.55 * smooth(-0.01, 0.02, down), q[1], q[2])
        out.append((ellipsoid('nose', 'nose', add(p, mul(n, 0.004)), (0.034, 0.022, 0.016), k=4, rings=6, axis=n, ref=(0, 0, 1), warp=nose_w), 'nose'))
        out += mouth_parts(surf, normal, HC, norm((0, -0.80, -0.52)), [(0, 0.55), (0, 0.2), (-0.4, -0.15), (-0.8, -0.12), (-1.05, 0.1)], width=0.045)
        out += [(tube('mouth_line_r', 'ink', face_curve(surf, normal, HC, norm((0, -0.80, -0.52)), [(x * 0.045, y * 0.045) for x, y in [(0, 0.2), (0.4, -0.15), (0.8, -0.12), (1.05, 0.1)]], off=0.0015),
                      [(0.0045, 0.002)] * 4, k=1, ref=normal(norm((0, -0.8, -0.5))), caps=(0.6, 0.6), cap_rings=(0, 0)), 'ink')]
        out.append(tongue(surf, normal, HC, norm((0, -0.80, -0.52)), (0.045, 0.04, 0.02)))
        for sx in (1, -1):
            for j, (dz, lift) in enumerate(((0.012, 0.012), (-0.004, 0.0), (-0.02, -0.014))):
                root = on_face(surf, normal, HC, add(surf(norm((0.13 * sx, -0.84, -0.40))), (0, 0, dz)), -0.004)
                tip = add(root, (sx * (0.19 - j * 0.015), 0.03 + j * 0.01, dz * 2.4 + 0.016 - j * 0.03))
                out.append((whisker('whisker', root, tip, lift), 'whisker'))
        return out
    S['details'] = [details]
    return S

# ---------------------------------------------------------------- painting ----------------------------------------------------------------
import numpy as np
from paint import C, ss, mixc, fbm, hand_painted
import marks as mk

def side_of(names):
    return np.array([1.0 if str(n).endswith('.L') else -1.0 if str(n).endswith('.R') else 0.0 for n in names], np.float32)

def kind_of(names):
    return np.array([str(n).split('.')[0] for n in names])

def paint_lids(col, kind, names, T, CA, base, low_edge, lash=None):
    m = kind == 'lid'
    if m.any():
        col[m] = mk.lid_colour(names[m], T[m], CA[m], np.broadcast_to(base, (m.sum(), 3)).copy(), lash=mk.INK if lash is None else lash)
    m = kind == 'lidlow'
    if m.any():
        col[m] = mk.lid_colour(names[m], T[m], CA[m], np.broadcast_to(base, (m.sum(), 3)).copy(), lash=low_edge, lash_t=0.95)

def cat_paint(ctx):
    HC = np.asarray(ctx['HC'], np.float32)
    OL, O, OD, ST = C('#f6ab4e'), C('#e9862c'), C('#d46a1f'), C('#b2501b')
    CREAM, WHITE, PINK, BROWN = C('#fbe3bd'), C('#fdf5e8'), C('#f3a28e'), C('#4d3128')
    def fn(names, P, N, T, CA, SA):
        kind = kind_of(names); sx = side_of(names)
        col = np.zeros((len(P), 3), np.float32)
        # ---- head ----
        m = kind == 'head'
        if m.any():
            p = P[m]; n = N[m]; D = mk.unit(p - HC)
            c = mixc(np.broadcast_to(OL, p.shape), O, ss(-0.5, 0.9, D[:, 2]))
            c = mixc(c, OD, ss(0.55, 0.95, D[:, 2]) * 0.6)
            cheek = np.maximum(mk.blob(D, (0.42, -0.80, -0.16), 0.30), mk.blob(D, (-0.42, -0.80, -0.16), 0.30))
            c = mixc(c, CREAM, ss(0.45, 0.75, cheek))
            muz = np.maximum(np.maximum(mk.blob(D, (0.15, -0.86, -0.47), 0.24), mk.blob(D, (-0.15, -0.86, -0.47), 0.24)),
                             mk.blob(D, (0, -0.55, -0.83), 0.36))
            muz = np.maximum(muz, mk.blob(D, (0, -0.95, -0.25), 0.16))
            c = mixc(c, WHITE, ss(0.42, 0.62, muz + fbm(p, 30, 2, 4) * 0.05))
            # forehead M and crown stripes
            front = ss(0.25, -0.1, D[:, 1])
            X = np.stack([D[:, 0], D[:, 2]], 1)
            s = mk.stroke(X, [(0, 0.38), (0.0, 0.52), (0, 0.68)], 0.034, 0.04)
            for k in (1, -1):
                s = np.maximum(s, mk.stroke(X, [(0.10 * k, 0.40), (0.13 * k, 0.53), (0.12 * k, 0.68)], 0.028, 0.032))
            s = s * front
            Y = np.stack([D[:, 0], D[:, 1]], 1)
            top = ss(0.45, 0.65, D[:, 2])
            s2 = mk.stroke(Y, [(0, -0.35), (0, 0.1), (0, 0.6)], 0.034, 0.03)
            for k in (1, -1):
                s2 = np.maximum(s2, mk.stroke(Y, [(0.13 * k, -0.32), (0.16 * k, 0.1), (0.13 * k, 0.55)], 0.028, 0.022))
            s = np.maximum(s, s2 * top)
            # back of the head: soft vertical bars
            back = ss(0.1, 0.5, D[:, 1])
            ang = np.arctan2(D[:, 0], D[:, 1])
            bars = ss(0.45, 0.65, np.sin(ang * 7 + fbm(p, 12, 2, 2) * 1.2)) * ss(-0.6, 0.0, D[:, 2]) * back
            s = np.maximum(s, bars * 0.9)
            # cheek streaks
            Z = np.stack([D[:, 1], D[:, 2]], 1)
            side = ss(0.62, 0.8, np.abs(D[:, 0]))
            s3 = np.maximum(mk.stroke(Z, [(-0.33, -0.02), (-0.15, -0.05), (0.0, -0.02)], 0.02, 0.016),
                            mk.stroke(Z, [(-0.30, -0.16), (-0.12, -0.18), (0.02, -0.14)], 0.018, 0.014))
            s = np.maximum(s, s3 * side)
            c = mixc(c, ST, s * (1 - ss(0.4, 0.6, muz)) * 0.92)
            blush = np.maximum(mk.blob(D, (0.6, -0.65, -0.3), 0.2), mk.blob(D, (-0.6, -0.65, -0.3), 0.2))
            c = mixc(c, PINK, ss(0.3, 0.9, blush) * 0.35)
            c = hand_painted(c, p, n)
            c = mixc(c, mk.INK, mk.eye_outline(p, ctx['eyes']))
            col[m] = c
        # ---- body ----
        m = kind == 'torso'
        if m.any():
            p = P[m]; n = N[m]
            c = mixc(np.broadcast_to(OL, p.shape), O, ss(0.1, 0.5, p[:, 2]))
            belly = ((p[:, 0] / 0.12) ** 2 + ((p[:, 2] - 0.27) / 0.19) ** 2)
            bel = ss(1.15, 0.85, belly + fbm(p, 25, 2, 7) * 0.12) * ss(0.02, -0.06, p[:, 1])
            c = mixc(c, WHITE, bel)
            backw = ss(-0.1, 0.5, n[:, 1])
            bands = ss(0.3, 0.55, np.sin(p[:, 2] * (2 * np.pi / 0.075) + fbm(p, 9, 2, 3) * 1.6 + np.abs(p[:, 0]) * 14))
            c = mixc(c, ST, bands * backw * ss(0.1, 0.16, p[:, 2]) * 0.9)
            col[m] = hand_painted(c, p, n)
        # ---- arms / legs ----
        for kd in ('arm', 'leg'):
            m = kind == kd
            if not m.any(): continue
            p = P[m]; n = N[m]; t = T[m]
            c = mixc(np.broadcast_to(OL, p.shape), O, ss(0.0, 0.8, n[:, 2] * -0.5 + 0.5) * 0.5)
            outer = ss(-0.3, 0.4, CA[m])
            rings = (np.exp(-((t - 0.32) / 0.05) ** 2) + np.exp(-((t - 0.55) / 0.045) ** 2)) * outer
            c = mixc(c, ST, ss(0.4, 0.7, rings) * 0.9)
            paw = 0.78 if kd == 'arm' else 0.66
            c = mixc(c, WHITE, ss(paw - 0.03, paw + 0.03, t + fbm(p, 40, 2, 5) * 0.02))
            if kd == 'leg':
                pad = ss(-0.55, -0.8, n[:, 2]) * ss(0.7, 0.8, t)
                c = mixc(c, PINK, pad)
            col[m] = hand_painted(c, p, n)
        # ---- tail ----
        m = kind == 'tail'
        if m.any():
            p = P[m]; n = N[m]; t = T[m]
            c = np.broadcast_to(O, p.shape).copy()
            r = ss(0.2, 0.55, np.sin(t * 2 * np.pi * 4.2 - 0.6)) * ss(0.12, 0.2, t)
            c = mixc(c, ST, r * 0.9)
            c = mixc(c, BROWN, ss(0.88, 0.94, t))
            col[m] = hand_painted(c, p, n)
        # ---- ears ----
        m = kind == 'ear'
        if m.any():
            p = P[m]; n = N[m]; t = T[m]
            inner = ss(0.15, 0.45, SA[m]) * ss(0.85, 0.6, np.abs(CA[m]))
            c = np.broadcast_to(O, p.shape).copy()
            ic = mixc(np.broadcast_to(PINK, p.shape), CREAM, ss(0.2, 0.9, t))
            tuft = ss(0.4, 0.9, fbm(p * np.array([3, 3, 0.6]), 60, 2, 8)) * ss(0.1, 0.5, t)
            ic = mixc(ic, WHITE, tuft * 0.7)
            c = mixc(c, ic, inner)
            c = mixc(c, BROWN, ss(0.72, 0.8, t) * (1 - inner * 0.6))
            col[m] = hand_painted(c, p, n)
        # ---- lids ----
        m = kind == 'cheek'
        if m.any():
            col[m] = hand_painted(mixc(np.broadcast_to(O, (m.sum(), 3)), CREAM, ss(0.25, 0.85, T[m])), P[m], N[m], 0.6)
        m = kind == 'tuft'
        if m.any():
            col[m] = hand_painted(np.broadcast_to(WHITE, (m.sum(), 3)).copy(), P[m], N[m], 0.6)
        paint_lids(col, kind, names, T, CA, O, O * 0.82)
        return col
    return fn



# ---------------------------------------------------------------- panda ----------------------------------------------------------------
def panda():
    HC = (0, 0.0, 0.69)
    def head_warp(p):
        d = sub(p, HC); r = length(d); u = mul(d, 1 / r)
        k = 1.0
        k += 0.09 * bump(u, (0.7, -0.4, -0.55), 0.6) + 0.09 * bump(u, (-0.7, -0.4, -0.55), 0.6)   # round jowls
        k += 0.11 * bump(u, (0, -0.86, -0.48), 0.34)   # muzzle
        k -= 0.04 * bump(u, (0, -0.5, 0.86), 0.5)
        k -= 0.04 * bump(u, (0, 0, -1), 0.6)
        return add(HC, mul(u, r * k))
    def ear_path(sx, surf, normal):
        d = norm((0.62 * sx, 0.06, 0.78))
        p, n = surf(d), normal(d)
        base = sub(p, mul(n, 0.04))
        up = norm(add(mul(n, 0.8), (0.2 * sx, 0.05, 0.3)))
        tip = add(base, mul(up, 0.11))
        pts = [lerp(base, tip, t) for t in (0, 0.3, 0.6, 1.0)]
        rads = [(0.06, 0.03), (0.085, 0.038), (0.09, 0.038), (0.07, 0.03)]
        return pts, rads
    S = {
        'name': 'panda',
        'head_c': HC, 'head_r': (0.315, 0.27, 0.262), 'head_warp': head_warp,
        'torso': [(0.11, 0.11, 0.105, 0.02), (0.15, 0.17, 0.155, 0.02), (0.22, 0.19, 0.172, 0.015), (0.30, 0.18, 0.165, 0.01),
                  (0.38, 0.15, 0.14, 0.005), (0.45, 0.11, 0.105, 0.0), (0.50, 0.08, 0.078, 0.0)],
        'leg_path': [(0.085, 0.02, 0.18), (0.1, 0.0, 0.11), (0.105, -0.01, 0.05), (0.105, -0.075, 0.037)],
        'leg_r': [(0.074, 0.074), (0.065, 0.065), (0.06, 0.062), (0.054, 0.048)],
        'arm_path': [(0.115, 0.0, 0.44), (0.175, -0.015, 0.35), (0.205, -0.03, 0.265), (0.212, -0.035, 0.228)],
        'arm_r': [(0.055, 0.055), (0.047, 0.047), (0.046, 0.046), (0.052, 0.052)],
        'ears': {'path': ear_path, 'front': lambda sx: norm((0.35 * sx, -1, 0.1)), 'profile': scoop(0.25, 0.4), 'tip': 0.9, 'bones': 1},
        'tail': {'pts': [(0, 0.14, 0.16), (0, 0.185, 0.155), (0, 0.215, 0.15)], 'r': [(0.045, 0.04), (0.05, 0.045), (0.04, 0.035)],
                 'bones': 1, 'tip': 0.9},
        'eye_dir': (0.37, -0.88, 0.02), 'eye_r': 0.066, 'eye_sink': 0.5, 'eye_splay': 0.3,
        'mouth_dir': (0, -0.80, -0.52),
        'pupil': 'round', 'lid_rest': 46, 'lidlow_rest': 30,
        'eye_tex': {'iris_r': 0.40, 'pupil_w': 0.17, 'pupil_h': 0.17, 'iris': ('#f7c86a', '#c98a3a', '#7a4a22'), 'ring': '#24160f'},
        'char': {'breath': 4.0, 'tail_amp': 4, 'tail_period': 4.0, 'ear_floppy': 3, 'arm_in': 9, 'elbow': 10,
                 'blink_speed': (0.12, 0.07, 0.25), 'lid_droop': 0.12, 'jump': 0.1,
                 'walk': {'period': 1.3, 'stride': 0.07, 'lift': 0.03, 'bob': 0.006, 'sway': 0.016, 'roll': 7, 'twist': 4,
                          'arm': 10, 'tail_lift': 0, 'tail': 4, 'lean': 1, 'toe': 8}},
    }
    nose_dir = norm((0, -0.87, -0.34)); S['nose_dir'] = nose_dir
    S['patch'] = {'tilt': 0.5, 'rx': 0.075, 'ry': 0.105, 'down': 0.018, 'out': 0.008}
    def details(surf, normal):
        out = []
        p, n = surf(nose_dir), normal(nose_dir)
        def nose_w(q, t):
            d = sub(q, p); down = -d[2]
            k = 0.45 * smooth(-0.015, 0.025, down)
            return (q[0] * (1 - k) + p[0] * k, q[1], q[2])
        out.append((ellipsoid('nose', 'nose', add(p, mul(n, 0.006)), (0.05, 0.03, 0.022), k=4, rings=6, axis=n, ref=(0, 0, 1), warp=nose_w), 'darknose'))
        md = norm((0, -0.80, -0.55))
        out += mouth_parts(surf, normal, HC, md, [(0, 0.6), (0, 0.15), (-0.45, -0.2), (-0.85, -0.1), (-1.05, 0.12)], width=0.04, cavity=(0.04, 0.036, 0.02))
        out += [(tube('mouth_line_r', 'ink', face_curve(surf, normal, HC, md, [(x * 0.04, y * 0.04) for x, y in [(0, 0.15), (0.45, -0.2), (0.85, -0.1), (1.05, 0.12)]], off=0.0015),
                      [(0.0045, 0.002)] * 4, k=1, ref=normal(md), caps=(0.6, 0.6), cap_rings=(0, 0)), 'ink')]
        out.append(tongue(surf, normal, HC, md, (0.04, 0.036, 0.02)))
        return out
    S['details'] = [details]
    return S

def panda_paint(ctx):
    HC = np.asarray(ctx['HC'], np.float32)
    W, W2, MUZ, B, B2, PINK = C('#f7f3ec'), C('#e9e1d3'), C('#fbf6ec'), C('#2c2527'), C('#3b3134'), C('#f0a58c')
    PT = ctx['S']['patch']
    def patch(p):
        m = np.zeros(len(p), np.float32)
        for e in ctx['eyes']:
            sx = 1.0 if e['side'] == 'L' else -1.0
            d = p - np.asarray(e['c'], np.float32)
            x = d @ np.asarray(e['sideax'], np.float32) - PT['out'] * sx
            y = d @ np.asarray(e['up'], np.float32) + PT['down']
            a = PT['tilt'] * sx
            px, py = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)
            q = (px / PT['rx']) ** 2 + (py / PT['ry']) ** 2 + fbm(p, 40, 2, 11) * 0.12
            front = (d @ np.asarray(e['look'], np.float32)) > -0.06
            m = np.maximum(m, ss(1.05, 0.92, q) * front)
        return m
    def fn(names, P, N, T, CA, SA):
        kind = kind_of(names); col = np.zeros((len(P), 3), np.float32)
        m = kind == 'head'
        if m.any():
            p, n = P[m], N[m]; D = mk.unit(p - HC)
            c = mixc(np.broadcast_to(W, p.shape), W2, ss(-0.2, -0.9, D[:, 2]) * 0.6)
            muz = mk.blob(D, (0, -0.86, -0.48), 0.32)
            c = mixc(c, MUZ, ss(0.4, 0.7, muz))
            blush = np.maximum(mk.blob(D, (0.62, -0.62, -0.32), 0.18), mk.blob(D, (-0.62, -0.62, -0.32), 0.18))
            c = mixc(c, PINK, ss(0.3, 0.9, blush) * 0.3)
            c = hand_painted(c, p, n, 0.8)
            c = mixc(c, mixc(np.broadcast_to(B, p.shape), B2, ss(-0.5, 0.5, fbm(p, 20, 2, 3))), patch(p))
            c = mixc(c, mk.INK * 0.8, mk.eye_outline(p, ctx['eyes']))
            col[m] = c
        m = kind == 'torso'
        if m.any():
            p, n = P[m], N[m]
            c = np.broadcast_to(W, p.shape).copy()
            band = ss(0.335, 0.36, p[:, 2] + fbm(p, 14, 2, 4) * 0.01)
            chest = ss(0.085, 0.06, np.abs(p[:, 0])) * ss(0.0, -0.06, p[:, 1]) * ss(0.47, 0.43, p[:, 2])
            c = mixc(c, B, band * (1 - chest))
            c = mixc(c, W2, ss(0.25, 0.12, p[:, 2]) * 0.3)
            col[m] = hand_painted(c, p, n, 0.8)
        for kd in ('arm', 'leg', 'ear'):
            m = kind == kd
            if not m.any(): continue
            p, n = P[m], N[m]
            c = mixc(np.broadcast_to(B, p.shape), B2, ss(-0.4, 0.6, fbm(p, 18, 2, 6)) * 0.6)
            if kd == 'leg':
                pad = ss(-0.55, -0.8, n[:, 2]) * ss(0.7, 0.8, T[m])
                c = mixc(c, C('#5a4644'), pad)
            col[m] = hand_painted(c, p, n, 0.6)
        m = kind == 'tail'
        if m.any(): col[m] = hand_painted(np.broadcast_to(W, (m.sum(), 3)).copy(), P[m], N[m], 0.8)
        paint_lids(col, kind, names, T, CA, B2, B * 0.9, lash=C('#120d0e'))
        return col
    return fn

# ---------------------------------------------------------------- rabbit ----------------------------------------------------------------
def rabbit():
    HC = (0, 0.0, 0.69)
    def head_warp(p):
        d = sub(p, HC); r = length(d); u = mul(d, 1 / r)
        k = 1.0
        k += 0.08 * bump(u, (0.55, -0.6, -0.55), 0.4) + 0.08 * bump(u, (-0.55, -0.6, -0.55), 0.4)   # chubby cheeks
        k += 0.07 * bump(u, (0.13, -0.88, -0.42), 0.22) + 0.07 * bump(u, (-0.13, -0.88, -0.42), 0.22)   # muzzle puffs
        k -= 0.05 * bump(u, (0, -0.5, 0.86), 0.5)
        return add(HC, mul(u, r * k))
    def ear_path(sx, surf, normal):
        d = norm((0.30 * sx, 0.08, 0.95))
        p, n = surf(d), normal(d)
        base = sub(p, mul(n, 0.05))
        up = norm(add(mul(n, 0.5), (0.18 * sx, 0.06, 0.8)))
        H = 0.36
        if sx < 0:   # the right ear flops over halfway up: the rabbit's tell
            side = (sx, 0, 0)
            pts = []
            for i in range(8):
                t = i / 7
                bend = smooth(0.45, 1.0, t)
                dirv = norm(lerp(up, norm(add(mul(side, 1.0), (0, 0.15, -0.35))), bend))
                if i == 0: pts.append(base)
                else: pts.append(add(pts[-1], mul(dirv, H / 7)))
        else:
            pts = [add(base, mul(up, H * t)) for t in [i / 7 for i in range(8)]]
        rads = taper(8, 0.05, 0.03, flat=0.42, bulge=lambda t: 0.35 * math.sin(math.pi * min(1.0, t * 1.2)))
        rads[0] = (0.045, 0.022)
        return pts, rads
    S = {
        'name': 'rabbit',
        'head_c': HC, 'head_r': (0.285, 0.255, 0.265), 'head_warp': head_warp,
        'torso': [(0.11, 0.10, 0.095, 0.02), (0.15, 0.15, 0.14, 0.02), (0.22, 0.165, 0.15, 0.015), (0.30, 0.155, 0.142, 0.01),
                  (0.38, 0.13, 0.12, 0.005), (0.45, 0.095, 0.09, 0.0), (0.50, 0.07, 0.068, 0.0)],
        'leg_path': [(0.075, 0.02, 0.18), (0.09, 0.0, 0.11), (0.095, -0.0, 0.05), (0.098, -0.11, 0.035)],
        'leg_r': [(0.066, 0.066), (0.056, 0.056), (0.054, 0.056), (0.056, 0.046)],
        'arm_path': [(0.10, 0.0, 0.44), (0.15, -0.015, 0.355), (0.178, -0.03, 0.27), (0.184, -0.035, 0.235)],
        'arm_r': [(0.045, 0.045), (0.038, 0.038), (0.037, 0.037), (0.043, 0.043)],
        'ears': {'path': ear_path, 'front': lambda sx: norm((0.25 * sx, -1, 0.1)), 'profile': scoop(0.5, 0.3), 'tip': 0.7, 'bones': 3, 'k': 4},
        'tail': {'pts': [(0, 0.125, 0.17), (0, 0.17, 0.165), (0, 0.205, 0.165)], 'r': [(0.05, 0.05), (0.065, 0.065), (0.055, 0.055)],
                 'bones': 1, 'tip': 0.9},
        'eye_dir': (0.40, -0.86, 0.06), 'eye_r': 0.084, 'eye_sink': 0.52, 'eye_splay': 0.32,
        'mouth_dir': (0, -0.80, -0.52),
        'pupil': 'round', 'lid_rest': 14, 'lidlow_rest': 30,
        'eye_tex': {'iris_r': 0.42, 'pupil_w': 0.2, 'pupil_h': 0.2, 'iris': ('#ffd35c', '#f2a024', '#c8561a')},
        'char': {'breath': 1.0, 'tail_amp': 6, 'tail_period': 0.5, 'ear_floppy': 10, 'arm_in': 6, 'elbow': 18,
                 'blink_speed': (0.05, 0.03, 0.08), 'lid_droop': 0.0, 'jump': 0.22,
                 'walk': {'hop': True, 'period': 0.625, 'height': 0.11}},
    }
    nose_dir = norm((0, -0.88, -0.32)); S['nose_dir'] = nose_dir
    S['patch_dir'] = (0.5, -0.55, 0.62)
    def details(surf, normal):
        out = []
        p, n = surf(nose_dir), normal(nose_dir)
        def nose_w(q, t):
            d = sub(q, p); down = -d[2]
            k = 0.6 * smooth(-0.01, 0.02, down)
            return (q[0] * (1 - k) + p[0] * k, q[1], q[2])
        out.append((ellipsoid('nose', 'nose', add(p, mul(n, 0.003)), (0.026, 0.017, 0.012), k=4, rings=6, axis=n, ref=(0, 0, 1), warp=nose_w), 'nose'))
        md = norm((0, -0.80, -0.52))
        out += mouth_parts(surf, normal, HC, md, [(0, 0.7), (0, 0.2), (-0.4, -0.15), (-0.8, -0.1), (-1.0, 0.1)], width=0.04, cavity=(0.04, 0.036, 0.02))
        out += [(tube('mouth_line_r', 'ink', face_curve(surf, normal, HC, md, [(x * 0.04, y * 0.04) for x, y in [(0, 0.2), (0.4, -0.15), (0.8, -0.1), (1.0, 0.1)]], off=0.0015),
                      [(0.0042, 0.002)] * 4, k=1, ref=normal(md), caps=(0.6, 0.6), cap_rings=(0, 0)), 'ink')]
        out.append(tongue(surf, normal, HC, md, (0.04, 0.036, 0.02)))
        for sx in (1, -1):   # buck teeth
            tdir = norm((0.012 * sx, -0.80, -0.6))
            tp, tn = surf(tdir), normal(tdir)
            out.append((ellipsoid('teeth', 'teeth', add(tp, mul(tn, -0.002)), (0.0105, 0.004, 0.017), k=2, rings=5, axis=(0, 0, 1), ref=tn), 'teeth'))
        for sx in (1, -1):
            for j, (dz, lift) in enumerate(((0.01, 0.01), (-0.008, -0.004))):
                root = on_face(surf, normal, HC, add(surf(norm((0.11 * sx, -0.86, -0.40))), (0, 0, dz)), -0.004)
                tip = add(root, (sx * (0.15 - j * 0.015), 0.03, dz * 2 + 0.01 - j * 0.03))
                out.append((whisker('whisker', root, tip, lift, 0.0026, 0.0007), 'whisker'))
        return out
    S['details'] = [details]
    return S

def rabbit_paint(ctx):
    HC = np.asarray(ctx['HC'], np.float32)
    CR, CR2, SAND, SAND2, PINK, WHITE = C('#f8f0e4'), C('#ecdcc6'), C('#d8b088'), C('#c89a6c'), C('#f2a48a'), C('#fffbf4')
    pd = ctx['S']['patch_dir']
    def sand_amount(p, D=None, kind=None):
        return None
    def fn(names, P, N, T, CA, SA):
        kind = kind_of(names); sx = side_of(names); col = np.zeros((len(P), 3), np.float32)
        m = kind == 'head'
        if m.any():
            p, n = P[m], N[m]; D = mk.unit(p - HC)
            c = mixc(np.broadcast_to(CR, p.shape), CR2, ss(-0.3, -0.95, D[:, 2]) * 0.5)
            sand = mk.blob(D, pd, 0.55) + fbm(p, 12, 2, 2) * 0.08
            c = mixc(c, mixc(np.broadcast_to(SAND, p.shape), SAND2, ss(0.2, 0.9, D[:, 2])), ss(0.42, 0.5, sand))
            muz = np.maximum(mk.blob(D, (0.13, -0.88, -0.42), 0.24), mk.blob(D, (-0.13, -0.88, -0.42), 0.24))
            muz = np.maximum(muz, mk.blob(D, (0, -0.6, -0.8), 0.3))
            c = mixc(c, WHITE, ss(0.45, 0.65, muz))
            blush = np.maximum(mk.blob(D, (0.58, -0.66, -0.3), 0.17), mk.blob(D, (-0.58, -0.66, -0.3), 0.17))
            c = mixc(c, PINK, ss(0.3, 0.9, blush) * 0.4)
            c = hand_painted(c, p, n, 0.8)
            c = mixc(c, mk.INK, mk.eye_outline(p, ctx['eyes']))
            col[m] = c
        m = kind == 'ear'
        if m.any():
            p, n, t = P[m], N[m], T[m]
            outer = np.where((sx[m] > 0)[:, None], mixc(np.broadcast_to(SAND, p.shape), SAND2, ss(0.3, 1.0, t)), np.broadcast_to(CR, p.shape))
            inner = ss(0.15, 0.45, SA[m]) * ss(0.85, 0.55, np.abs(CA[m])) * ss(0.05, 0.15, t)
            ic = mixc(np.broadcast_to(PINK, p.shape), C('#f7c9b4'), ss(0.3, 1.0, t))
            col[m] = hand_painted(mixc(outer, ic, inner), p, n, 0.8)
        m = kind == 'torso'
        if m.any():
            p, n = P[m], N[m]
            c = np.broadcast_to(CR, p.shape).copy()
            belly = ((p[:, 0] / 0.11) ** 2 + ((p[:, 2] - 0.27) / 0.18) ** 2)
            c = mixc(c, WHITE, ss(1.15, 0.85, belly + fbm(p, 25, 2, 7) * 0.12) * ss(0.02, -0.06, p[:, 1]))
            sp = ss(0.5, 0.75, np.exp(-(((p[:, 0] - 0.08) / 0.09) ** 2 + ((p[:, 2] - 0.3) / 0.1) ** 2)) + fbm(p, 14, 2, 9) * 0.15) * ss(0.0, 0.05, p[:, 1])
            c = mixc(c, SAND, sp)
            col[m] = hand_painted(c, p, n, 0.8)
        for kd in ('arm', 'leg'):
            m = kind == kd
            if not m.any(): continue
            p, n, t = P[m], N[m], T[m]
            c = np.broadcast_to(CR, p.shape).copy()
            c = mixc(c, WHITE, ss(0.6, 0.7, t))
            if kd == 'leg':
                c = mixc(c, PINK, ss(-0.55, -0.8, n[:, 2]) * ss(0.72, 0.8, t))
            col[m] = hand_painted(c, p, n, 0.8)
        m = kind == 'tail'
        if m.any(): col[m] = hand_painted(np.broadcast_to(WHITE, (m.sum(), 3)).copy(), P[m], N[m], 0.6)
        lidbase = np.where((sx > 0)[:, None], SAND, CR)
        for kd in ('lid', 'lidlow'):
            mm = kind == kd
            if mm.any():
                col[mm] = mk.lid_colour(names[mm], T[mm], CA[mm], lidbase[mm].copy(), lash=mk.INK if kd == 'lid' else SAND2, lash_t=0.93 if kd == 'lid' else 0.95)
        return col
    return fn

# ---------------------------------------------------------------- fox ----------------------------------------------------------------
def fox():
    HC = (0, 0.0, 0.69)
    def snout(u): return bump(u, (0, -0.9, -0.42), 0.3) ** 1.3
    def head_warp(p):
        d = sub(p, HC); r = length(d); u = mul(d, 1 / r)
        k = 1.0
        for sx in (1, -1):   # cheek ruff: the lower outer cheek flares out into a soft point
            k += 0.16 * bump(u, (0.82 * sx, -0.25, -0.5), 0.3)
        k -= 0.05 * bump(u, (0, -0.5, 0.86), 0.5)
        q = add(HC, mul(u, r * k))
        s = snout(u)
        zc = HC[2] - 0.1
        # a long, narrow muzzle: pushed forward, pinched at the sides, its top and bottom drawn together
        return (q[0] * (1 - 0.55 * s), q[1] - 0.17 * s, q[2] + (zc - q[2]) * 0.4 * s)
    def ear_path(sx, surf, normal):
        d = norm((0.5 * sx, 0.04, 0.86))
        p, n = surf(d), normal(d)
        base = sub(p, mul(n, 0.05))
        up = norm(add(mul(n, 0.7), (0.2 * sx, 0.02, 0.6)))
        tip = add(base, mul(up, 0.27))
        pts = [lerp(base, tip, t) for t in (0, 0.2, 0.42, 0.64, 0.84, 1.0)]
        rads = [(0.1, 0.036), (0.098, 0.034), (0.08, 0.028), (0.056, 0.02), (0.03, 0.012), (0.01, 0.005)]
        return pts, rads
    tail_pts = bez_path((0, 0.12, 0.17), (0.02, 0.36, 0.08), (0.20, 0.42, 0.30), (0.16, 0.30, 0.50), 12)
    S = {
        'name': 'fox',
        'head_c': HC, 'head_r': (0.29, 0.25, 0.245), 'head_warp': head_warp,
        'torso': [(0.115, 0.095, 0.09, 0.02), (0.15, 0.145, 0.13, 0.02), (0.22, 0.16, 0.145, 0.015), (0.30, 0.15, 0.138, 0.01),
                  (0.38, 0.128, 0.118, 0.005), (0.45, 0.095, 0.09, 0.0), (0.50, 0.07, 0.068, 0.0)],
        'leg_path': [(0.072, 0.02, 0.19), (0.085, 0.0, 0.11), (0.09, -0.01, 0.05), (0.09, -0.08, 0.034)],
        'leg_r': [(0.062, 0.062), (0.05, 0.05), (0.047, 0.05), (0.048, 0.042)],
        'arm_path': [(0.1, 0.0, 0.44), (0.152, -0.015, 0.35), (0.182, -0.03, 0.265), (0.188, -0.035, 0.228)],
        'arm_r': [(0.044, 0.044), (0.036, 0.036), (0.035, 0.035), (0.042, 0.042)],
        'ears': {'path': ear_path, 'front': lambda sx: norm((0.3 * sx, -1, 0.1)), 'profile': scoop(0.45, 0.35), 'tip': 0.4},
        'tail': {'pts': tail_pts, 'r': taper(12, 0.05, 0.04, bulge=lambda t: 1.35 * math.sin(math.pi * min(1.0, t * 1.05)) ** 0.8), 'bones': 5, 'tip': 0.7, 'k': 5},
        'eye_dir': (0.38, -0.88, 0.1), 'eye_r': 0.074, 'eye_sink': 0.55, 'eye_splay': 0.28,
        'mouth_dir': (0, -0.84, -0.54),
        'tufts': [{'on': 'head', 'kind': 'cheek', 'curl': -0.3, 'items': [
                      ((0.88, -0.22, -0.40), (0.4, 0.4, -0.3), 0.08, 0.036),
                      ((0.80, -0.30, -0.54), (0.25, 0.35, -0.6), 0.07, 0.032),
                      ((0.66, -0.40, -0.64), (0.1, 0.2, -0.85), 0.055, 0.028)]},
                  {'on': 'body', 'kind': 'tuft', 'curl': 0.25, 'at': lambda d: (d[0] * 0.04, -0.09, 0.415 + d[2] * 0.02), 'mirror': False,
                   'items': [((0.0, -1, 0.0), (0.0, -1.2, -1.4), 0.05, 0.03), ((0.5, -1, -0.3), (0.3, -1.2, -1.4), 0.042, 0.026),
                             ((-0.5, -1, -0.3), (-0.3, -1.2, -1.4), 0.042, 0.026)]}],
        'pupil': 'slit', 'lid_rest': 52, 'lidlow_rest': 30,
        'eye_tex': {'iris_r': 0.43, 'pupil_w': 0.06, 'pupil_h': 0.24, 'iris': ('#ffd04a', '#f39a1c', '#c4501a')},
        'char': {'breath': 2.0, 'tail_amp': 20, 'tail_period': 4.0, 'ear_floppy': 4, 'arm_in': 5, 'elbow': 10,
                 'blink_speed': (0.07, 0.05, 0.13), 'lid_droop': 0.0, 'jump': 0.16,
                 'walk': {'period': 0.875, 'stride': 0.09, 'lift': 0.05, 'bob': 0.009, 'sway': 0.005, 'roll': 2, 'twist': 6,
                          'arm': 14, 'tail_lift': 4, 'tail': 16, 'lean': 4, 'toe': 22}},
    }
    S['snout'] = snout
    def details(surf, normal):
        out = []
        best = S['nose_dir']
        p, n = surf(best), normal(best)
        out.append((ellipsoid('nose', 'nose', add(p, mul(n, 0.004)), (0.034, 0.022, 0.02), k=4, rings=6, axis=n, ref=(0, 0, 1)), 'darknose'))
        md = S['mouth_dir']
        out += mouth_parts(surf, normal, HC, md, [(-1.0, 0.25), (-0.5, -0.05), (0, -0.12), (0.5, -0.02), (0.95, 0.3), (1.15, 0.42)], width=0.045, cavity=(0.042, 0.03, 0.02))
        out.append(tongue(surf, normal, HC, md, (0.042, 0.03, 0.02)))
        for sx in (1, -1):
            for j, (dz, lift) in enumerate(((0.008, 0.008), (-0.008, -0.006))):
                root = on_face(surf, normal, HC, add(surf(norm((0.08 * sx, -0.9, -0.42))), (0, 0.02, dz)), -0.004)
                tip = add(root, (sx * (0.13 - j * 0.015), 0.04, dz * 2 + 0.012 - j * 0.025))
                out.append((whisker('whisker', root, tip, lift, 0.0026, 0.0007), 'ink'))
        return out
    S['details'] = [details]
    # the nose sits on the snout's most forward point, the mouth just under it
    from chibi import head_surface
    surf, _ = head_surface(S)
    best = max([norm((0, -0.88, -0.42 + 0.02 * i)) for i in range(-8, 9)], key=lambda d: -surf(d)[1])
    S['nose_dir'] = best
    S['mouth_dir'] = norm(add(best, (0, 0.05, -0.24)))
    return S

def fox_paint(ctx):
    HC = np.asarray(ctx['HC'], np.float32)
    OR, OR2, ORD, WH, WH2, BK = C('#ea7a2c'), C('#f39a46'), C('#c95a1f'), C('#fbf5ea'), C('#efe3d2'), C('#2e2325')
    snout = ctx['S']['snout']
    def fn(names, P, N, T, CA, SA):
        kind = kind_of(names); col = np.zeros((len(P), 3), np.float32)
        m = kind == 'head'
        if m.any():
            p, n = P[m], N[m]; D = mk.unit(p - HC)
            c = mixc(np.broadcast_to(OR2, p.shape), OR, ss(-0.3, 0.6, D[:, 2]))
            c = mixc(c, ORD, ss(0.6, 0.95, D[:, 2]) * 0.5)
            # white mask: under the snout, the cheeks and the ruff
            front = ss(0.25, -0.15, D[:, 1])
            ax = np.abs(D[:, 0])
            edge = -0.16 + 0.26 * ss(0.36, 0.78, ax) - 0.28 * ss(0.2, 0.07, ax)   # rises up the cheeks, dips for the orange bridge
            low = ss(edge + 0.04, edge - 0.04, D[:, 2] + fbm(p, 25, 2, 6) * 0.02) * front
            low = np.maximum(low, ss(-0.4, -0.5, D[:, 2]) * front)
            cheek = np.maximum(mk.blob(D, (0.72, -0.4, -0.45), 0.34), mk.blob(D, (-0.72, -0.4, -0.45), 0.34))
            w = np.maximum(low, ss(0.5, 0.7, cheek))
            w = np.clip(w + fbm(p, 30, 2, 4) * 0.06, 0, 1)
            c = mixc(c, WH, ss(0.45, 0.6, w))
            # brows: two cream dots, the fox's 'thinking' marks
            c = hand_painted(c, p, n, 0.9)
            c = mixc(c, mk.INK, mk.eye_outline(p, ctx['eyes']))
            col[m] = c
        m = kind == 'ear'
        if m.any():
            p, n, t = P[m], N[m], T[m]
            inner = ss(0.15, 0.45, SA[m]) * ss(0.85, 0.6, np.abs(CA[m]))
            c = mixc(np.broadcast_to(OR, p.shape), WH2, inner * ss(0.05, 0.2, t))
            back = ss(0.2, -0.2, SA[m])
            c = mixc(c, BK, ss(0.6, 0.68, t + 0.12 * back))
            col[m] = hand_painted(c, p, n, 0.8)
        m = kind == 'torso'
        if m.any():
            p, n = P[m], N[m]
            c = mixc(np.broadcast_to(OR2, p.shape), OR, ss(0.15, 0.45, p[:, 2]))
            belly = ((p[:, 0] / 0.1) ** 2 + ((p[:, 2] - 0.3) / 0.2) ** 2)
            c = mixc(c, WH, ss(1.15, 0.85, belly + fbm(p, 25, 2, 7) * 0.12) * ss(0.02, -0.06, p[:, 1]))
            col[m] = hand_painted(c, p, n, 0.9)
        for kd, sock in (('arm', 0.55), ('leg', 0.42)):
            m = kind == kd
            if not m.any(): continue
            p, n, t = P[m], N[m], T[m]
            c = np.broadcast_to(OR, p.shape).copy()
            c = mixc(c, BK, ss(sock - 0.05, sock + 0.05, t + fbm(p, 30, 2, 5) * 0.04))
            col[m] = hand_painted(c, p, n, 0.7)
        m = kind == 'tail'
        if m.any():
            p, n, t = P[m], N[m], T[m]
            c = mixc(np.broadcast_to(OR2, p.shape), OR, ss(0.0, 0.5, t))
            c = mixc(c, ORD, ss(-0.2, 0.6, n[:, 2] * -1) * 0.25)
            c = mixc(c, WH, ss(0.76, 0.84, t + fbm(p, 20, 2, 8) * 0.05))
            col[m] = hand_painted(c, p, n, 0.9)
        for kd in ('cheek', 'tuft'):
            m = kind == kd
            if m.any(): col[m] = hand_painted(mixc(np.broadcast_to(WH2, (m.sum(), 3)), WH, ss(0.1, 0.7, T[m])), P[m], N[m], 0.6)
        paint_lids(col, kind, names, T, CA, OR, OR * 0.8)
        return col
    return fn

PAINT = {'cat': cat_paint, 'panda': panda_paint, 'rabbit': rabbit_paint, 'fox': fox_paint}
ALL = {'cat': cat, 'panda': panda, 'rabbit': rabbit, 'fox': fox}
