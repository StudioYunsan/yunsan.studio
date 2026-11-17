"""The opener's burst of cuts: 10 real moments, Minecraft reel and Daisy Sue alternating, cut on the theme's
124 BPM grid (a 16th = 60/124/4 s). Output: a silent 9:16 mp4 whose timeline is the opener's own clock
(t=0 is when the opener starts; the first cut shows at B). main.js (opener) holds the same grid: if a shot's
length changes here, change AT/LEN/ROLL there.

  python3 tools/render_opener.py <minecraft-final-60fps.mp4> <daisy-sue-1080.mp4> assets/opener/opener-cuts.mp4 60 24

Sources: the Minecraft plush reel's final export (brent_showreel_V3_Final, 1080p60) and the Daisy Sue video
(assets/work/daisy-sue-1080.mp4 works too). Real footage only: in-points below are times in those files."""
import subprocess, sys, os, numpy as np
from PIL import Image
MC = sys.argv[1]; DH = sys.argv[2]; OUT = sys.argv[3]; FPS = int(sys.argv[4]) if len(sys.argv) > 4 else 60
W, H = 540, 960
B = 0.071                      # first cut (so the impact, 20 sixteenths later, stays at 2.49 s)
S = 60 / 124 / 4               # a 16th at 124 BPM
# (from 16th, to 16th, source, in-point s, crop centre x 0..1, what it is)
SHOTS = [
    (0, 2, 'mc', 0.22, .50, 'TODAY hook: the laugh'),
    (2, 4, 'dh', 2.10, .66, 'Burger Shack: the burger flies in'),
    (4, 6, 'mc', 2.00, .50, 'Mystery box: ??? slams in'),
    (6, 8, 'dh', 4.28, .50, 'Paint-stroke wipe slices the pizza'),
    (8, 10, 'mc', 5.07, .50, 'Plush carousel: the fox pops in'),
    (10, 12, 'dh', 3.60, .50, 'Food props pop'),
    (12, 13, 'mc', 20.13, .50, 'Explosion'),
    (13, 14, 'dh', 6.62, .50, '24 HOURS 3D title'),
    (14, 15, 'mc', 20.67, .50, 'Colour-bar glitch'),
    (15, 16, 'dh', 5.07, .50, 'Red stroke reveal + X'),
]
END = B + 16 * S
SRC = {'mc': MC, 'dh': DH}
PUNCH = 1.10
tmp = OUT + '.frames'; os.makedirs(tmp, exist_ok=True)
def grab(src, t0, dur, cx):
    # frames from t0 at FPS, cropped 9:16 around cx, a little oversized for the punch
    ow, oh = int(W * PUNCH) // 2 * 2, int(H * PUNCH) // 2 * 2
    vf = f"fps={FPS},crop=ih*9/16:ih:max(0\\,min(iw-ih*9/16\\,iw*{cx}-ih*9/32)):0,scale={ow}:{oh}:flags=lanczos"
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, t0):.4f}', '-t', f'{dur + 0.2:.4f}', '-i', src, '-vf', vf,
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    n = len(raw) // (ow * oh * 3)
    return [Image.frombuffer('RGB', (ow, oh), raw[i * ow * oh * 3:(i + 1) * ow * oh * 3]) for i in range(n)], ow, oh
nframes = int(np.ceil(END * FPS))
frames = [None] * nframes
for a, b, s, tin, cx, what in SHOTS:
    t_a = 0 if a == 0 else B + a * S
    t_b = B + b * S
    f_a, f_b = int(np.ceil(t_a * FPS - 1e-6)), min(nframes, int(np.ceil(t_b * FPS - 1e-6)))
    shot_start = B + a * S
    src_frames, ow, oh = grab(SRC[s], tin - (shot_start - t_a), (f_b - f_a) / FPS, cx)
    for j, f in enumerate(range(f_a, f_b)):
        im = src_frames[min(j, len(src_frames) - 1)]
        # a punch-in on the cut: from 10% larger to fit, eased out over ~80 ms
        k = max(0.0, (f / FPS - shot_start)) / 0.085
        z = 1 + (PUNCH - 1) * (1 - min(1, k)) ** 3
        cw, ch = W * z, H * z
        l, tp = (ow - cw) / 2, (oh - ch) / 2
        frames[f] = im.resize((W, H), Image.LANCZOS, box=(l, tp, l + cw, tp + ch))
    print(f'{a:2d}-{b:2d}  {s}  {tin:6.2f}s  frames {f_a}-{f_b - 1}  {what}')
for i, im in enumerate(frames):
    im.save(f'{tmp}/{i:04d}.png')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{tmp}/%04d.png', '-c:v', 'libx264', '-preset', 'veryslow',
                '-crf', sys.argv[5] if len(sys.argv) > 5 else '24', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', '-an', OUT], check=True)
# a still for each word card when the video can't play (slow connections): the frame a third into its first cut
words = [0, 4, 8, 10, 12, 14]
for i, w in enumerate(words):
    f = int((B + w * S + S * .6) * FPS)
    frames[f].resize((270, 480), Image.LANCZOS).save(f'{OUT[:-4]}-{i}.webp', quality=72)
print(OUT, os.path.getsize(OUT), 'bytes', nframes, 'frames')
