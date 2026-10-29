"""Marking fields for the fur painter. Everything is numpy over N sample points."""
import numpy as np
from paint import C, ss, mixc, fbm, hand_painted

INK = C('#2e2426')

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)

def blob(D, d0, width):
    """soft spot on the unit sphere of directions D around d0"""
    d0 = np.asarray(d0, np.float32); d0 = d0 / np.linalg.norm(d0)
    c = D @ d0
    return np.exp(-((1 - c) / (width * width)))

def seg_dist(X, a, b):
    """distance from 2D points X (N,2) to segment ab, and the parameter along it"""
    a = np.asarray(a, np.float32); b = np.asarray(b, np.float32)
    ab = b - a
    t = np.clip(((X - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(X - (a + t[:, None] * ab), axis=1), t

def stroke(X, pts, w0, w1, soft=0.004):
    """a tapered brush stroke along a 2D polyline; returns coverage 0..1"""
    best = np.zeros(len(X), np.float32)
    n = len(pts) - 1
    for i in range(n):
        d, t = seg_dist(X, pts[i], pts[i + 1])
        tt = (i + t) / n
        w = w0 + (w1 - w0) * tt
        w = w * np.clip(np.sin(np.clip(tt, 0.0, 1.0) * np.pi), 0, 1) ** 0.35   # pointed ends
        best = np.maximum(best, ss(w + soft, w - soft, d))
    return best

def eye_outline(P, eyes, width=0.0065, soft=0.0016):
    """a dark line on the fur where each eyeball meets it: the sticker outline of the brand's eyes"""
    m = np.zeros(len(P), np.float32)
    for e in eyes:
        d = np.linalg.norm(P - np.asarray(e['c'], np.float32), axis=1) - e['r']
        m = np.maximum(m, ss(width + soft, width - soft, d))
    return m

def lid_colour(names, T, CA, base, lash=INK, lash_t=0.93, inner=None):
    """lid shells: fur colour on the outside, a lash line at the edge, dark inside"""
    col = base.copy()
    col = mixc(col, lash, ss(lash_t - 0.04, lash_t + 0.02, T))
    if inner is None: inner = lash * 0.8
    col = mixc(col, inner, (CA > 0.5).astype(np.float32))
    return col
