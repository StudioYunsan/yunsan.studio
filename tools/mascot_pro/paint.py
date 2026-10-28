"""
Texture painting without a GPU: rasterise the UV layout with numpy, find the 3D point under every
texel, and ask the species' colour function what colour the fur is there. Markings are fields in 3D
(so they flow across UV seams without a break), with soft anti-aliased edges, a hand-painted value
wobble and a light top-to-bottom gradient. Then the islands are bled outward so mipmaps don't pick
up the background.
"""
import numpy as np
import bpy

# ---------------------------------------------------------------- colour helpers ----------------------------------------------------------------
def C(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def mixc(a, b, t):
    """mix colour arrays (N,3) or (3,) by weights (N,)"""
    t = np.asarray(t, dtype=np.float32)[..., None]
    return a * (1 - t) + b * t

def _hash(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF).astype(np.float32) / 65535.0

def noise3(P, freq, seed=0):
    """smooth value noise in [-1, 1] at points P (N,3)"""
    q = P * freq
    i = np.floor(q).astype(np.int64)
    f = q - i
    u = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                out = out + w * _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, seed)
    return out * 2 - 1

def fbm(P, freq, octaves=3, seed=0):
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        s = s + a * noise3(P, freq * (2 ** o), seed + o * 17)
        tot += a; a *= 0.5
    return s / tot

def hand_painted(col, P, N, strength=1.0, seed=3):
    """value wobble, a faint warm/cool drift and light from above: what a texture artist adds by hand"""
    v = fbm(P, 9.0, 3, seed) * 0.045 * strength + fbm(P, 38.0, 2, seed + 5) * 0.018 * strength
    col = col * (1 + v[:, None])
    warm = fbm(P, 4.0, 2, seed + 9) * 0.03 * strength
    col = col + np.stack([warm, warm * 0.3, -warm], 1)
    top = np.clip(N[:, 2], -1, 1)
    col = col * (1 + 0.06 * top[:, None] * strength)
    return np.clip(col, 0, 1)

# ---------------------------------------------------------------- rasteriser ----------------------------------------------------------------
def mesh_arrays(ob):
    me = ob.data
    me.calc_loop_triangles()
    nv = len(me.vertices)
    pos = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', pos); pos = pos.reshape(-1, 3)
    nor = np.zeros(nv * 3, np.float32); me.vertex_normals.foreach_get('vector', nor); nor = nor.reshape(-1, 3)
    def pt(name):
        a = np.zeros(nv, np.float32); me.attributes[name].data.foreach_get('value', a); return a
    t, ca, sa = pt('ys_t'), pt('ys_ca'), pt('ys_sa')
    nt = len(me.loop_triangles)
    tv = np.zeros(nt * 3, np.int64); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
    tl = np.zeros(nt * 3, np.int64); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tp = np.zeros(nt, np.int64); me.loop_triangles.foreach_get('polygon_index', tp)
    nl = len(me.loops)
    uv = np.zeros(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    fp = np.zeros(len(me.polygons), np.int64); me.attributes['ys_part'].data.foreach_get('value', fp)
    return dict(pos=pos, nor=nor, t=t, ca=ca, sa=sa, tv=tv, tuv=uv[tl], tpart=fp[tp])

def rasterise(tuv, size):
    """for every texel centre inside a triangle: (texel index, triangle, barycentric weights)"""
    pix, tri, bar = [], [], []
    U = tuv * size - 0.5
    for k in range(len(U)):
        a, b, c = U[k]
        x0, x1 = int(np.floor(min(a[0], b[0], c[0]))), int(np.ceil(max(a[0], b[0], c[0])))
        y0, y1 = int(np.floor(min(a[1], b[1], c[1]))), int(np.ceil(max(a[1], b[1], c[1])))
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        xs = xs.ravel().astype(np.float32); ys = ys.ravel().astype(np.float32)
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12: continue
        w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
        w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
        w2 = 1 - w0 - w1
        e = -1e-3
        m = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not m.any(): continue
        pix.append((ys[m] * size + xs[m]).astype(np.int64)); tri.append(np.full(m.sum(), k)); bar.append(np.stack([w0[m], w1[m], w2[m]], 1))
    return np.concatenate(pix), np.concatenate(tri), np.concatenate(bar).astype(np.float32)

def bleed(img, filled, passes=24):
    """grow the islands outward into empty texels"""
    img = img.copy(); filled = filled.copy()
    for _ in range(passes):
        acc = np.zeros_like(img); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sh = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += np.roll(np.roll(img, dy, 0), dx, 1) * sh[..., None]
            cnt += sh
        grow = (~filled) & (cnt > 0)
        img[grow] = acc[grow] / cnt[grow][:, None]
        filled = filled | grow
    img[~filled] = img[filled].mean(0)
    return img

def paint(ob, part_names, colour_fn, size=2048, mask_parts=()):
    """returns an (size, size, 3) sRGB array. colour_fn(part_names_per_sample, P, N, t, ca, sa) -> (N,3)"""
    A = mesh_arrays(ob)
    pix, tri, bar = rasterise(A['tuv'], size)
    # a texel may be hit by two triangles along a shared edge: keep the last, they agree anyway
    tv = A['tv'][tri]
    def interp(arr):
        if arr.ndim == 1: return (arr[tv] * bar).sum(1)
        return (arr[tv] * bar[..., None]).sum(1)
    P = interp(A['pos']); N = interp(A['nor'])
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    T, CA, SA = interp(A['t']), interp(A['ca']), interp(A['sa'])
    part = A['tpart'][tri]
    names = np.array(part_names, dtype=object)[part]
    col = colour_fn(names, P, N, T, CA, SA)
    img = np.zeros((size * size, 3), np.float32); filled = np.zeros(size * size, bool)
    img[pix] = col; filled[pix] = True
    img = bleed(img.reshape(size, size, 3), filled.reshape(size, size))
    if mask_parts:
        msk = np.zeros(size * size, np.float32)
        hit = np.array([str(n).split('.')[0] in mask_parts for n in names])
        msk[pix[hit]] = 1.0
        msk = bleed(np.repeat(msk.reshape(size, size, 1), 3, 2), filled.reshape(size, size), passes=8)[..., 0]
        return img, msk
    return img

def to_image(arr, name, path=None, alpha=None):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = arr
    if alpha is not None: rgba[..., 3] = alpha
    im.pixels.foreach_set(rgba.ravel())
    if path:
        im.filepath_raw = path
        im.file_format = 'PNG'
        im.save()
    return im
