"""Eyeballs: a UV sphere whose front pole is the pupil, and a painted iris texture (the brand's amber)."""
import math
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
from paint import C, ss, mixc

def eye_texture(size=1024, pupil='round', iris=('#ffd35c', '#f6a524', '#d9661a'), ring='#3a2117', sclera='#fdf7ee',
                iris_r=0.375, pupil_w=0.16, pupil_h=0.16, seed=1):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (x + 0.5) / size - 0.5; v = (y + 0.5) / size - 0.5
    r = np.sqrt(u * u + v * v); a = np.arctan2(v, u)
    col = np.zeros((size, size, 3), np.float32); col[:] = C(sclera)
    # sclera: soft warm shade toward the edge and under the top lid
    col = mixc(col, C('#e9d9c4'), ss(0.3, 0.5, r) * 0.6)
    col = mixc(col, C('#d8c2a8'), ss(0.0, 0.42, v) * ss(0.25, 0.48, r) * 0.0)
    # iris: radial gradient with fibres
    t = np.clip(r / iris_r, 0, 1)
    fib = (np.sin(a * 37 + np.sin(a * 11) * 2) * 0.5 + 0.5) * (np.sin(a * 83 + 1.3) * 0.5 + 0.5)
    ic = mixc(mixc(np.broadcast_to(C(iris[0]), col.shape), C(iris[1]), ss(0.15, 0.6, t)), C(iris[2]), ss(0.55, 0.98, t))
    ic = ic * (1 - 0.13 * fib[..., None] * ss(0.2, 0.9, t)[..., None])
    ic = mixc(ic, C('#fff0b0'), ss(0.45, 0.0, np.abs(t - 0.42)) * 0.0)
    # a darker crescent at the top of the iris (the lid's shadow) for depth
    ic = mixc(ic, C(iris[2]) * 0.7, ss(0.05, 0.35, v) * 0.35)
    inside = ss(iris_r + 0.004, iris_r - 0.004, r)
    col = mixc(col, ic, inside)
    # limbal ring
    col = mixc(col, C(ring), ss(0.022, 0.0, np.abs(r - iris_r + 0.012)) * 0.95)
    # pupil
    if pupil == 'slit':
        pr = np.sqrt((u / pupil_w) ** 2 + (v / pupil_h) ** 2)
        pr = np.maximum(pr, (np.abs(u) / pupil_w) * (1 + 0.0 * np.abs(v)))
    else:
        pr = np.sqrt((u / pupil_w) ** 2 + (v / pupil_h) ** 2)
    col = mixc(col, C('#140d0c'), ss(1.04, 0.96, pr))
    # painted catchlights: a big soft one up-left, a small one down-right
    def blob(cx, cy, rx, ry, s):
        q = np.sqrt(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2)
        return ss(1.0, 0.8, q) * s
    col = mixc(col, C('#ffffff'), blob(-0.11, 0.13, 0.075, 0.062, 1.0))
    col = mixc(col, C('#ffffff'), blob(0.10, -0.12, 0.032, 0.03, 0.9))
    return np.clip(col, 0, 1)

def eyeball(name, e, coll, mat, segs=24, rings=16):
    """sphere with the pole on the look axis, UVs projected from the front (back half -> sclera corner)"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=e['r'])
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            if co.z > -0.25 * e['r']:
                l[uvl].uv = (0.5 + 0.5 * co.x / e['r'], 0.5 + 0.5 * co.y / e['r'])
            else:
                l[uvl].uv = (0.03, 0.03)
        f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    R = Matrix((e['sideax'], e['up'], e['look'])).transposed()   # columns: local x, y, z
    me.transform(R.to_4x4())
    me.transform(Matrix.Translation(Vector(e['c'])))
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    me.materials.append(mat)
    return ob
