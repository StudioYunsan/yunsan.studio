"""Yunsan Studio: a small numpy synth that renders the site's theme as a seamless loop.

Everything is placed on a circular timeline of exactly the loop length, so note tails, delay
and reverb wrap around to the start and the loop has no seam. Songs live in songs.py.

  python3 tools/music/render.py <song> out.wav
"""
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# ---------------------------------------------------------------- filters (FFT masks)
def fft_filter(x, lo=None, hi=None, order=2):
    """Zero-phase high/low pass via an FFT mask. Circular, so it is safe on the loop."""
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(x.shape[0], 1 / SR)
    m = np.ones_like(f)
    if hi:
        m *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        with np.errstate(divide='ignore'):
            m *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
    if x.ndim == 2:
        m = m[:, None]
    return np.fft.irfft(X * m, n=x.shape[0], axis=0)


def shelf(x, f0, gain_db):
    """High shelf above f0 (negative gain tames the top end)."""
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(x.shape[0], 1 / SR)
    g = 10 ** (gain_db / 20)
    m = 1 + (g - 1) / (1 + (f0 / np.maximum(f, 1e-6)) ** 2)
    return np.fft.irfft(X * m[:, None], n=x.shape[0], axis=0)


# ---------------------------------------------------------------- oscillators
def env_adsr(n, a, d, s, r_start, r):
    """Amplitude envelope in samples: attack, decay to sustain, release from r_start."""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = t > r_start
    e[rel] *= np.exp(-(t[rel] - r_start) / max(r, 1e-4))
    return e


def additive(f, n, cutoff, shape='saw', detune=0.0, phase=None, reso=0.0):
    """Band-limited saw/square with a time-varying 2-pole low pass (cutoff is an array in Hz)."""
    t = np.arange(n) / SR
    out = np.zeros(n)
    kmax = int(min(18000, np.max(cutoff) * 5) / f)
    ks = range(1, max(kmax, 1) + 1)
    ph0 = rng.uniform(0, 2 * np.pi) if phase is None else phase
    ff = f * (1 + detune)
    for k in ks:
        if shape == 'square' and k % 2 == 0:
            continue
        fk = ff * k
        if fk > 18000:
            break
        r = fk / cutoff
        g = 1 / np.sqrt(1 + r ** 4)
        if reso:
            g = g * (1 + reso * np.exp(-((r - 1) ** 2) * 6))
        out += g * np.sin(2 * np.pi * fk * t + ph0 * k) / k
    return out


def sine(f, n, ph=0.0):
    return np.sin(2 * np.pi * f * np.arange(n) / SR + ph)


# ---------------------------------------------------------------- instruments: (freq, length s, vel) -> stereo
def inst_pluck(f, dur, vel, bright=5200, decay=0.22, shape='saw', width=0.004):
    n = int((dur + 0.6) * SR)
    t = np.arange(n) / SR
    cut = 500 + bright * np.exp(-t / 0.09) + 600 * vel
    e = env_adsr(n, 0.003, decay, 0.0, dur, 0.08)
    L = additive(f, n, cut, shape, -width / 2)
    R = additive(f, n, cut, shape, width / 2)
    return np.stack([L * e, R * e], 1) * vel * 0.45


def inst_lead(f, dur, vel, bright=3000):
    n = int((dur + 0.4) * SR)
    t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.3, 0, 1)
    cut = 900 + bright * np.exp(-t / 0.25) + 700
    e = env_adsr(n, 0.008, 0.3, 0.55, dur, 0.09)
    # vibrato by resampling time: cheap and fine for short notes
    tw = np.cumsum(vib) / SR
    out = np.zeros(n)
    for k in range(1, 30):
        fk = f * k
        if fk > 16000:
            break
        if k % 2 == 0:
            amp = 0.45 / k          # hollow-ish: soft evens, so it sings rather than buzzes
        else:
            amp = 1 / k
        out += amp / np.sqrt(1 + (fk / cut) ** 4) * np.sin(2 * np.pi * fk * tw)
    out *= e * vel * 0.35
    return np.stack([out, out], 1)


def inst_ep(f, dur, vel):
    """Electric piano: FM sine with a bell that fades, light tremolo."""
    n = int((dur + 1.2) * SR)
    t = np.arange(n) / SR
    idx = (1.6 * vel + 0.4) * np.exp(-t / 0.35)
    body = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    bell = 0.18 * np.exp(-t / 0.12) * np.sin(2 * np.pi * f * 7.0 * t)
    e = env_adsr(n, 0.002, 1.4, 0.0, dur, 0.25)
    sig = (body + bell) * e * vel * 0.28
    trem = 0.12 * np.sin(2 * np.pi * 4.5 * t)
    return np.stack([sig * (1 + trem), sig * (1 - trem)], 1)


def inst_marimba(f, dur, vel):
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.32)
           + 0.35 * np.sin(2 * np.pi * f * 3.95 * t) * np.exp(-t / 0.06)
           + 0.12 * np.sin(2 * np.pi * f * 9.9 * t) * np.exp(-t / 0.02))
    a = np.clip(t / 0.0015, 0, 1)
    sig *= a * vel * 0.42
    return np.stack([sig, sig], 1)


def inst_bell(f, dur, vel):
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.6)
           + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.25)
           + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.08))
    sig *= np.clip(t / 0.001, 0, 1) * vel * 0.2
    return np.stack([sig, sig], 1)


def inst_bass(f, dur, vel, bright=900, shape='saw'):
    n = int((dur + 0.15) * SR)
    t = np.arange(n) / SR
    cut = 160 + bright * np.exp(-t / 0.07) * vel
    e = env_adsr(n, 0.003, 0.35, 0.65, dur, 0.04)
    sig = additive(f, n, cut, shape) * 0.8 + 0.45 * sine(f, n)
    sig *= e * vel * 0.5
    return np.stack([sig, sig], 1)


def inst_pad(f, dur, vel, cutoff=1400):
    n = int((dur + 1.0) * SR)
    t = np.arange(n) / SR
    cut = np.full(n, cutoff) * (1 + 0.15 * np.sin(2 * np.pi * 0.25 * t))
    e = env_adsr(n, 0.35, 1.0, 1.0, dur, 0.5)
    L = additive(f, n, cut, 'saw', -0.006) + additive(f, n, cut, 'saw', 0.003)
    R = additive(f, n, cut, 'saw', 0.006) + additive(f, n, cut, 'saw', -0.003)
    return np.stack([L * e, R * e], 1) * vel * 0.12


def inst_stab(f, dur, vel):
    """Short chord stab: bright saw, quick filter close (for offbeat chords)."""
    return inst_pluck(f, min(dur, 0.18), vel, bright=3800, decay=0.12, width=0.008) * 0.8


INST = dict(pluck=inst_pluck, lead=inst_lead, ep=inst_ep, marimba=inst_marimba, bell=inst_bell,
            bass=inst_bass, pad=inst_pad, stab=inst_stab)


# ---------------------------------------------------------------- drums (one-shots, a few variants each)
def noise(n):
    return rng.uniform(-1, 1, n)


def drum_kick(punch=1.0):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 54 + 110 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / 0.16)
    click = fft_filter(noise(n), lo=1500, hi=6000) * np.exp(-t / 0.004) * 0.35
    s = np.tanh((body + click) * 1.6 * punch) * 0.9
    return np.stack([s, s], 1)


def drum_clap():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    nz = fft_filter(noise(n), lo=900, hi=5200)
    e = np.zeros(n)
    for i, off in enumerate([0, 0.011, 0.022]):
        e += np.where(t >= off, np.exp(-(t - off) / 0.007), 0) * 0.6
    e += np.where(t >= 0.03, np.exp(-(t - 0.03) / 0.11), 0)
    s = nz * e * 0.55
    L = s
    R = np.roll(s, 40)
    return np.stack([L, R], 1)


def drum_snare():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    tone_ = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.5
    nz = fft_filter(noise(n), lo=1200, hi=9000) * np.exp(-t / 0.14) * 0.6
    s = (tone_ + nz) * 0.75
    return np.stack([s, np.roll(s, 25)], 1)


def drum_hat(open_=False):
    n = int((0.35 if open_ else 0.08) * SR)
    t = np.arange(n) / SR
    nz = fft_filter(noise(n), lo=7000, hi=14000)
    s = nz * np.exp(-t / (0.09 if open_ else 0.018)) * (0.55 if open_ else 0.5)
    return np.stack([s, s], 1)


def drum_shaker():
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    nz = fft_filter(noise(n), lo=5000, hi=11000)
    e = np.clip(t / 0.012, 0, 1) * np.exp(-t / 0.03)
    s = nz * e * 0.3
    return np.stack([s, s], 1)


def drum_rim():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * 1700 * t) * 0.5 + fft_filter(noise(n), lo=2000, hi=7000) * 0.5) * np.exp(-t / 0.012) * 0.35
    return np.stack([s, s], 1)


def drum_crash():
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    nz = fft_filter(noise(n), lo=4000, hi=13000)
    s = nz * np.exp(-t / 0.7) * 0.16
    return np.stack([s, np.roll(s, 300)], 1)


def fx_riser(beats_len, bpm):
    """Filtered noise swell that ends on the downbeat."""
    n = int(beats_len * 60 / bpm * SR)
    t = np.arange(n) / SR
    x = noise(n)
    out = np.zeros(n)
    # sweep by summing a few band passes weighted along time
    bands = [(400, 1200), (900, 2500), (2000, 5000), (4000, 9000)]
    for i, (lo, hi) in enumerate(bands):
        w = np.clip(1 - abs(t / t[-1] * (len(bands) - 1) - i), 0, 1)
        out += fft_filter(x, lo=lo, hi=hi) * w
    out *= (t / t[-1]) ** 2 * 0.22
    return np.stack([out, np.roll(out, 200)], 1)


# ---------------------------------------------------------------- the mixer
class Loop:
    def __init__(self, bpm, bars):
        self.bpm = bpm
        self.bars = bars
        self.beat = 60 / bpm
        self.N = int(round(bars * 4 * self.beat * SR))
        self.buses = {}

    def bus(self, name):
        if name not in self.buses:
            self.buses[name] = np.zeros((self.N, 2))
        return self.buses[name]

    def place(self, name, sig, beat, pan=0.0, gain=1.0, jitter=0.0):
        b = self.bus(name)
        s = int(round((beat * self.beat + (rng.normal(0, jitter) if jitter else 0)) * SR)) % self.N
        sig = sig * gain
        if pan:
            sig = sig * np.array([np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))]) * np.sqrt(2)
        n = sig.shape[0]
        first = min(n, self.N - s)
        b[s:s + first] += sig[:first]
        if n > first:
            b[:n - first] += sig[first:]

    def note(self, bus, inst, beat, dur_beats, midi, vel=0.8, pan=0.0, jitter=0.004, **kw):
        sig = INST[inst](mtof(midi), dur_beats * self.beat, vel, **kw)
        self.place(bus, sig, beat, pan, 1.0, jitter)

    # ---- effects (all circular)
    def delay(self, x, beats, fb=0.35, mix=0.3, hi=4000, pingpong=True):
        d = int(round(beats * self.beat * SR))
        wet = np.zeros_like(x)
        src = fft_filter(x, lo=300, hi=hi)
        g = 1.0
        for i in range(1, 7):
            g *= fb
            r = np.roll(src, d * i, axis=0) * g
            if pingpong and i % 2 == 1:
                r = r[:, ::-1]
            wet += r
        return wet * mix

    def reverb(self, x, secs=1.8, mix=0.2, hi=6000, lo=350):
        n = int(secs * 1.6 * SR)
        t = np.arange(n) / SR
        ir = np.stack([noise(n), noise(n)], 1) * np.exp(-t * 6.9 / secs)[:, None]
        ir[: int(0.012 * SR)] = 0   # a little pre-delay keeps it from smearing the attacks
        ir = fft_filter(ir, lo=lo, hi=hi)
        ir /= np.sqrt(np.sum(ir ** 2, 0, keepdims=True))
        src = fft_filter(x, lo=lo)
        X = np.fft.rfft(src, axis=0)
        IR = np.fft.rfft(np.pad(ir, ((0, self.N - n), (0, 0))), axis=0)
        return np.fft.irfft(X * IR, n=self.N, axis=0) * mix

    def sidechain(self, depth=0.5, tau=0.11, every=1.0):
        t = np.arange(self.N) / SR
        ph = (t / (self.beat * every)) % 1 * self.beat * every
        g = 1 - depth * np.exp(-ph / tau)
        k = int(0.006 * SR)   # soften the drop so held notes don't click
        g = np.convolve(np.concatenate([g[-k:], g, g[:k]]), np.ones(k) / k, 'same')[k:-k]
        return g[:, None]
