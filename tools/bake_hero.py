# bakes the hero's CSS stack (city + filters, ink screen blend, accent colour tint) into one video
# usage (from the repo root): python3 tools/bake_hero.py assets/hero-blend.mp4 28
# keep the numbers below in step with the .hero-media rules in styles.css
import subprocess, numpy as np, sys
W, H, N = 1280, 720, 288
def frames(path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32) / 255
def sat(x, s):
    m = np.array([[0.213+0.787*s, 0.715-0.715*s, 0.072-0.072*s], [0.213-0.213*s, 0.715+0.285*s, 0.072-0.072*s], [0.213-0.213*s, 0.715-0.715*s, 0.072+0.928*s]], np.float32)
    return np.clip(x @ m.T, 0, 1)
con = lambda x, c: np.clip(x * c + (0.5 - 0.5 * c), 0, 1)
bri = lambda x, b: np.clip(x * b, 0, 1)
def lum(x): return x[..., 0:1] * 0.3 + x[..., 1:2] * 0.59 + x[..., 2:3] * 0.11
def setlum(c, l):
    d = l - lum(c); c = c + d; L = lum(c); n = c.min(-1, keepdims=True); x = c.max(-1, keepdims=True)
    c = np.where(n < 0, L + (c - L) * L / np.maximum(L - n, 1e-6), c)
    c = np.where(x > 1, L + (c - L) * (1 - L) / np.maximum(x - L, 1e-6), c)
    return c
bg = np.array([0x0c, 0x0a, 0x09], np.float32) / 255
acc = np.array([0xf0, 0xa5, 0x3a], np.float32) / 255
out = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryslow', '-crf', sys.argv[2], '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sys.argv[1]], stdin=subprocess.PIPE)
accf = np.broadcast_to(acc, (H, W, 3))
for city, ink in zip(frames(sys.argv[3] if len(sys.argv) > 3 else 'assets/src/hero-city.mp4'), frames('assets/hero-ink.mp4')):
    c = bri(con(sat(city, 0.9), 1.05), 0.95)
    base = bg * 0.1 + c * 0.9
    k = bri(con(sat(ink, 0.0), 1.15), 0.85)
    base = base * 0.4 + (1 - (1 - base) * (1 - k)) * 0.6
    base = base * 0.5 + setlum(accf, lum(base)) * 0.5
    out.stdin.write((np.clip(base, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
out.stdin.close(); out.wait()
