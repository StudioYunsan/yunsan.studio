# bake the hero city for the camera test: a natural "Rec.709 monitor" grade (a) and a warm film-LUT grade (b)
import subprocess, numpy as np, sys
W, H = 1280, 720
mode, outp, crf = sys.argv[1], sys.argv[2], sys.argv[3]
def frames(path):
    p = subprocess.Popen(['ffmpeg','-v','error','-i',path,'-f','rawvideo','-pix_fmt','rgb24','-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W*H*3)
        if len(b) < W*H*3: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32)/255
def sat(x, s):
    l = x[..., :1]*0.2126 + x[..., 1:2]*0.7152 + x[..., 2:3]*0.0722
    return np.clip(l + (x - l)*s, 0, 1)
def lum(x): return x[..., :1]*0.2126 + x[..., 1:2]*0.7152 + x[..., 2:3]*0.0722
def scurve(x, k): return np.clip(x + k*x*(1-x)*(2*x-1)*-1*-1, 0, 1)
out = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-',
  '-c:v','libx264','-preset','slow','-crf',crf,'-pix_fmt','yuv420p','-movflags','+faststart',outp], stdin=subprocess.PIPE)
for city, ink in zip(frames('assets/src/hero-city.mp4'), frames('assets/hero-ink.mp4')):
    k = np.clip(lum(ink)*1.15 - 0.075, 0, 1)*0.85
    k = np.broadcast_to(k, city.shape)
    base = city*0.4 + (1-(1-city)*(1-k))*0.6
    if mode == 'a':      # monitor with a 709 LUT: true colour, clean blacks, a touch cool in the shadows
        c = sat(base, 1.12)
        l = lum(c)
        c = c + (np.array([-0.012, 0.0, 0.018], np.float32))*(1-l)*(l < 0.35)
        c = np.clip((c - 0.015)/0.985, 0, 1)**1.06 * 0.92
    else:                # warm film LUT: teal shadows, warm highlights, slightly lifted blacks
        c = sat(base, 0.86)
        l = lum(c)
        sh = np.array([0.02, 0.07, 0.08], np.float32); hi = np.array([1.0, 0.82, 0.6], np.float32)
        c = c*(1-0.28*l) + hi*c*0.28*l
        c = c + sh*(1-l)**3*0.6
        c = np.clip(c*0.94 + 0.012, 0, 1)
    out.stdin.write((np.clip(c, 0, 1)*255 + 0.5).astype(np.uint8).tobytes())
out.stdin.close(); out.wait()
