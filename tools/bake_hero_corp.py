# Corporate hero bake: turns the dark amber bokeh (assets/hero-blend.mp4) into coloured lights on paper,
# instead of the old invert + fade (which left pale beige smudges on white).
# usage (repo root): python3 tools/bake_hero_corp.py LOOK OUT.mp4 CRF [W START DUR]   (or STILL=sec ... OUT.png 0 for one frame)
# live: python3 tools/bake_hero_corp.py amber assets/hero-blend-corp.mp4 28; poster = STILL=0 frame as webp q78
#   LOOK = amber (brand amber/burnt-orange lights)  |  sunset (amber lights, the reddest ones rose)
import subprocess, numpy as np, sys, os
look, out, crf = sys.argv[1], sys.argv[2], sys.argv[3]
OW = int(sys.argv[4]) if len(sys.argv) > 4 else 1280
SRC, W, H = 'assets/hero-blend.mp4', 1280, 720
OH = OW * 9 // 16
cut = ['-ss', sys.argv[5], '-t', sys.argv[6]] if len(sys.argv) > 6 else []
still = os.environ.get('STILL')
if still: cut = ['-ss', still, '-frames:v', '1']
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
paper = hx('#f7f3ec')
# gradient map by light strength: faint -> warm sand, mid -> brand amber, strong -> burnt orange
stops = [(0.0, hx('#f2c98a')), (0.45, hx('#f0a53a')), (0.75, hx('#e0761f')), (1.0, hx('#b8450f'))]
rose = hx('#ef5b82')
def gmap(t):
    o = np.zeros(t.shape + (3,), np.float32)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        m = (t >= a) & (t <= b); k = ((t - a) / (b - a))[..., None]
        o = np.where(m[..., None], ca + (cb - ca) * k, o)
    return o
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
def frames():
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", *cut[:2], '-i', SRC, *cut[2:], '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32) / 255
def bake(c):
    mx = c.max(-1)
    a = np.clip((mx - 0.04) / 0.62, 0, 1)                  # light strength (black sky -> 0)
    ink = gmap(a)
    if look == 'sunset':
        # the reddest lights (tail lights) go rose
        red = np.clip((c[..., 0] - c[..., 1] * 1.25) * 4, 0, 1)
        ink = ink * (1 - red[..., None] * 0.6) + rose * red[..., None] * 0.6
    alpha = (a ** 0.85 * 0.9)[..., None]
    bg = paper * (1 - 0.06 * yy)                            # a touch warmer toward the street
    return np.clip(bg * (1 - alpha) + ink * alpha, 0, 1)
if still:
    f = bake(next(frames()))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-i', '-', '-vf', f'scale={OW}:{OH}', out], input=(f * 255 + .5).astype(np.uint8).tobytes())
    sys.exit()
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
    '-vf', f'scale={OW}:{OH}:flags=lanczos,noise=alls=1:allf=t', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', crf, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for f in frames(): enc.stdin.write((bake(f) * 255 + .5).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
