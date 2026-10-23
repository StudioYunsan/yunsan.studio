"""
Build the Yunsan cat's 3D mesh from the two reference illustrations.

  assets/src/cat-front.png  (front view, transparent background)
  assets/src/cat-side.png   (side view, cat facing left, transparent background)

How it works
  * The front silhouette gives the head's half-width at every height, the side silhouette
    gives how far the face and the back of the skull reach at that height (a "visual hull").
  * The head is lofted as stacked rings between those limits; the ears are separate
    pyramids traced from the front silhouette.
  * Each facet's colour is sampled from the illustrations: front-facing facets from the
    front image, side/back facets from the side image (mirrored for the other side).
  * Eyes, nose and whisker anchors are measured from the front image so the renderer can
    draw crisp vector eyes on top.

Output: cat-mesh.js  (window.YUNSAN_CAT = { v, f, c, eyes, nose, mouth, whiskers })
Run:    python3 tools/build_cat_mesh.py
"""
import json, math, os, random
from PIL import Image, ImageFilter
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'assets', 'src')

FRONT = np.array(Image.open(os.path.join(SRC, 'cat-front.png')).convert('RGBA')).astype(np.float32)
SIDE = np.array(Image.open(os.path.join(SRC, 'cat-side.png')).convert('RGBA')).astype(np.float32)

def mask(arr, k=15):
    a = Image.fromarray((arr[..., 3] > 128).astype(np.uint8) * 255)
    a = a.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k))   # opening: drops whiskers
    return np.array(a) > 0

FM, SM = mask(FRONT), mask(SIDE)

def runs(row, min_len=6):
    out, start = [], None
    for i, v in enumerate(row):
        if v and start is None: start = i
        if not v and start is not None:
            if i - 1 - start > min_len: out.append((start, i - 1))
            start = None
    if start is not None and len(row) - 1 - start > min_len: out.append((start, len(row) - 1))
    return out

# ---- coordinate frame (front-image pixels → model units) -------------------------------
CX = 578.0          # front image centre line
UNIT = 487.0        # half the head width at eye level, in front pixels
Y0 = 760.0          # model y = 0 at this front-image row (just below the eyes)
# side image: features line up with the front image via ear tip, eye and chin
SIDE_SCALE = 0.684  # side px per front px
def fy_to_sy(fy): return 75.0 + (fy - 30.0) * SIDE_SCALE
XREF = 1150.0       # side-image x that maps to z = 0

def to_model_y(fy): return (Y0 - fy) / UNIT
def to_front_y(my): return Y0 - my * UNIT
def side_x_to_z(sx): return (XREF - sx) / SIDE_SCALE / UNIT
def z_to_side_x(z): return XREF - z * SIDE_SCALE * UNIT

# ---- head profile per height ---------------------------------------------------------
HEAD_TOP, CHIN = 292, 1218            # front-image rows
SIDE_BACK_SKULL_END = 420             # below this side row the outline is neck, not skull
SIDE_CHIN = 892

def head_halfwidth(fy):
    r = runs(FM[int(fy)])
    if not r: return 0.0
    l, rr = r[0][0], r[-1][1]
    return max(CX - l, rr - CX) / UNIT

def side_extents(fy):
    sy = int(round(fy_to_sy(fy)))
    r = runs(SM[min(max(sy, 0), SM.shape[0] - 1)])
    if not r: return None
    front = r[0][0]
    back = r[-1][1]
    # replace the neck with a rounded skull from the last skull row down to the chin
    if sy > SIDE_BACK_SKULL_END:
        top_back = runs(SM[SIDE_BACK_SKULL_END])[-1][1]
        t = min(1.0, (sy - SIDE_BACK_SKULL_END) / (SIDE_CHIN - SIDE_BACK_SKULL_END))
        back = 1080 + (top_back - 1080) * math.sqrt(max(0.0, 1 - t * t))
    return side_x_to_z(front), side_x_to_z(back)

# ---- colour sampling ------------------------------------------------------------------
def sample(arr, x, y):
    h, w = arr.shape[:2]
    xi, yi = int(round(x)), int(round(y))
    if not (0 <= xi < w and 0 <= yi < h): return None
    # small neighbourhood average, ignoring transparent pixels
    x0, x1, y0, y1 = max(0, xi - 3), min(w, xi + 4), max(0, yi - 3), min(h, yi + 4)
    patch = arr[y0:y1, x0:x1].reshape(-1, 4)
    patch = patch[patch[:, 3] > 160]
    if len(patch) == 0: return None
    return patch[:, :3].mean(axis=0)

def front_px(p): return CX + p[0] * UNIT, to_front_y(p[1])
def side_px(p): return z_to_side_x(p[2]), fy_to_sy(to_front_y(p[1]))

# the illustration's own palette: every facet snaps to the nearest of these
PALETTE = ['#3d3230', '#2a2024', '#e8962a', '#e3821a', '#eab145', '#cf6f1d', '#f2a856', '#f3e1b0', '#f2f0ec', '#d6d1ca', '#b45f24']
PAL_RGB = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in PALETTE], dtype=np.float32)

def quantize(rgb):
    d = ((PAL_RGB - rgb) ** 2 * np.array([0.3, 0.59, 0.11])).sum(axis=1)
    return PALETTE[int(np.argmin(d))]

def face_color(pts, n):
    wf = max(0.0, n[2]) ** 1.5 + max(0.0, n[1]) * 0.6
    ws = abs(n[0]) ** 1.5 + max(0.0, -n[2]) ** 1.5
    acc, wsum = np.zeros(3), 0.0
    cen = np.mean(pts, axis=0)
    samples = [tuple(cen)] + [tuple(cen + (np.array(q) - cen) * 0.35) for q in pts]
    for p in samples:
        if wf > 0.02:
            c = sample(FRONT, *front_px(p))
            if c is not None: acc += c * wf; wsum += wf
        if ws > 0.02:
            c = sample(SIDE, *side_px((abs(p[0]), p[1], p[2])))
            if c is not None: acc += c * ws; wsum += ws
    if wsum == 0: return '#e8962a'
    return quantize(acc / wsum)

# ---- build the head loft ---------------------------------------------------------------
random.seed(7)
N = 16                     # vertices around each ring
LEVELS = 14
verts, faces = [], []

def add_v(p):
    verts.append([round(float(p[0]), 4), round(float(p[1]), 4), round(float(p[2]), 4)])
    return len(verts) - 1

rows = [HEAD_TOP + (CHIN - HEAD_TOP) * (1 - math.cos(math.pi * i / (LEVELS - 1))) / 2 for i in range(LEVELS)]
rings = []
for li, fy in enumerate(rows):
    a = head_halfwidth(fy)
    ext = side_extents(fy)
    if ext is None or a <= 0: continue
    zf, zb = ext
    zc = (zf + zb) / 2
    hf, hb = zf - zc, zc - zb
    # taper the top of the skull and the chin into rounded caps
    t_top = (fy - HEAD_TOP) / 150.0                 # dome the skull so the ears own the top corners
    if t_top < 1:
        e = math.sin(t_top * math.pi / 2)
        a *= 0.6 + 0.4 * e; hf *= 0.8 + 0.2 * e; hb *= 0.75 + 0.25 * e
    y = to_model_y(fy)
    ring = []
    for k in range(N):
        th = 2 * math.pi * k / N + (math.pi / N if li % 2 else 0)   # stagger alternate rings → triangles, not quads
        c, s = math.cos(th), math.sin(th)
        # superellipse: flatter face, rounder skull
        ex = 2 / 2.4
        x = a * math.copysign(abs(c) ** ex, c)
        z = zc + (hf if s >= 0 else hb) * math.copysign(abs(s) ** (2 / 2.2), s)
        j = 0.02 * (random.random() - 0.5)
        ring.append(add_v((x + j, y + j, z + j)))
    rings.append(ring)

def tri(a, b, c): faces.append([a, b, c])

for r in range(len(rings) - 1):
    A, B = rings[r], rings[r + 1]
    for k in range(N):
        a0, a1 = A[k], A[(k + 1) % N]
        if r % 2 == 0:  # B is shifted +half step
            b0, bm1 = B[k], B[(k - 1) % N]
            tri(a0, b0, a1); tri(a0, bm1, b0)
        else:           # A is shifted
            b0, b1 = B[k], B[(k + 1) % N]
            tri(a0, b1, a1); tri(a0, b0, b1)

# caps
top_c = add_v((0, to_model_y(HEAD_TOP) + 0.08, np.mean([verts[i][2] for i in rings[0]])))
for k in range(N): tri(top_c, rings[0][(k + 1) % N], rings[0][k])
bot_c = add_v((0, to_model_y(CHIN) - 0.03, np.mean([verts[i][2] for i in rings[-1]]) + 0.02))
for k in range(N): tri(bot_c, rings[-1][k], rings[-1][(k + 1) % N])

head_face_count = len(faces)

# ---- ears (traced from the front silhouette) --------------------------------------------
EAR_FACES = []      # (face index, colour) pairs set explicitly
EAR_FRONT = set()
def ear(side):
    def edge(fy):
        r = runs(FM[fy])
        r = [x for x in r if ((x[0] + x[1]) / 2 - CX) * side > 0]
        if not r: return None
        rr = r[0] if side < 0 else r[-1]
        outer = rr[0] if side < 0 else rr[1]
        inner = rr[1] if side < 0 else rr[0]
        return (outer - CX) / UNIT, (inner - CX) / UNIT
    top = next(fy for fy in range(10, 120) if edge(fy))
    o_t, i_t = edge(top + 4)
    o_b, i_b = edge(276)
    tip_x, tip_y = (o_t + i_t) / 2, to_model_y(top)
    base_y = to_model_y(300)                       # inner base: where the ears meet the forehead
    out_y = to_model_y(410)                        # outer base runs down the side of the head
    o_low = head_halfwidth(410) * side
    ext = side_extents(300)
    zc = (ext[0] + ext[1]) / 2
    zf, zb = zc + 0.48, zc - 0.22
    ext2 = side_extents(410)
    zc2 = (ext2[0] + ext2[1]) / 2
    tip = add_v((tip_x, tip_y + 0.06, zc + 0.12))
    bo_f = add_v((o_low * 0.99, out_y, zc2 + 0.3))
    bi_f = add_v((i_b, base_y - 0.02, zf))
    bo_b = add_v((o_low * 0.95, out_y, zc2 - 0.32))
    bi_b = add_v((i_b * 0.85, base_y - 0.02, zb + 0.1))
    base_y = (base_y + out_y) / 2
    my = (base_y + tip_y) / 2
    mo = add_v(((o_low + tip_x) / 2 + 0.05 * side, my, (zf + zc) / 2 - 0.06))
    mi = add_v(((i_b + tip_x) / 2, my, (zf + zc) / 2))
    cin = add_v(((o_low + i_b) / 2 * 0.98, base_y + 0.16, zf - 0.2))        # inner ear hollow
    cup = add_v((tip_x * 0.98 + 0.02 * side, my + 0.06, zc + 0.02))
    amber, orange, light, dark, darker, burnt = '#eab145', '#e3821a', '#f2a856', '#3d3230', '#2a2024', '#cf6f1d'
    front = [((bi_f, bo_f, cin), dark), ((bo_f, mo, cin), light), ((mo, cup, cin), dark),
             ((cup, mi, cin), darker), ((mi, bi_f, cin), dark),
             ((mo, tip, cup), orange), ((tip, mi, cup), amber)]
    back = [((bo_f, bo_b, mo), orange), ((mo, bo_b, tip), burnt), ((bo_b, bi_b, tip), dark),
            ((bi_b, mi, tip), burnt), ((bi_b, bi_f, mi), orange)]
    for k, (f, col) in enumerate(front + back):
        faces.append(list(f)); EAR_FACES.append((len(faces) - 1, col))
        if k < len(front): EAR_FRONT.add(len(faces) - 1)

ear(-1); ear(1)

# ---- orient faces outward + colours --------------------------------------------------------
V = np.array(verts)
head_center = np.array([0, np.mean(V[:, 1]), np.mean(V[:, 2])])
colors = []
for i, f in enumerate(faces):
    p = [V[j] for j in f]
    n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / (np.linalg.norm(n) or 1)
    c = np.mean(p, axis=0)
    ref = c - head_center
    if i >= head_face_count:      # ear: outward from the ear's own centre
        ref = np.array([0.0, 0.15, 1.0]) if i in EAR_FRONT else np.array([0.0, 0.2, -1.0])
    if np.dot(n, ref) < 0:
        faces[i] = [f[0], f[2], f[1]]; n = -n
    colors.append(face_color([tuple(x) for x in p], n))
for i, col in EAR_FACES: colors[i] = col

# ---- features measured on the front image ---------------------------------------------------
def surface_z(x, y):
    """front-most z of the head at (x, y) in model units"""
    fy = to_front_y(y)
    a = head_halfwidth(fy); zf, zb = side_extents(fy)
    zc, hf = (zf + zb) / 2, zf - (zf + zb) / 2
    u = min(1.0, abs(x) / max(a, 1e-3))
    s = (1 - u ** 2.4) ** (1 / 2.4)
    return zc + hf * s ** (2 / 2.2 * 1.0)

def feat(px, py):
    x, y = (px - CX) / UNIT, to_model_y(py)
    return [round(x, 4), round(y, 4), round(surface_z(x, y) + 0.015, 4)]

out = {
    'v': verts,
    'earFrom': head_face_count,
    'f': faces,
    'c': colors,
    'eyes': [{'c': feat(377, 692), 'w': 0.205, 'h': 0.112}, {'c': feat(781, 692), 'w': 0.205, 'h': 0.112}],
    'nose': [feat(520, 905), feat(636, 905), feat(578, 965)],
    'mouth': [feat(578, 975), feat(578, 1015), feat(520, 1040), feat(636, 1040)],
    'whiskers': [feat(470, 960), feat(686, 960)]
}
js = '/* Generated by tools/build_cat_mesh.py from assets/src/cat-front.png + cat-side.png. Do not edit by hand. */\n'
js += 'window.YUNSAN_CAT = ' + json.dumps(out, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'cat-mesh.js'), 'w').write(js)
print('vertices', len(verts), 'faces', len(faces), 'bytes', len(js))
