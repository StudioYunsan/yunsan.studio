"""
The clips. Every mascot gets the same set, each played in its own character:

  Idle       4 s loop   the personality piece (see each IDLE below)
  Walk       in place, loop (the rabbit hops)
  Wave       hello, starts and ends in the rest pose
  Celebrate  anticipation, jump, landing
  Talk       3 s loop of chatter for voice-overs
  Peek       pops up from below frame, looks around, ducks (the website's peeks)
  Signature  cat Stretch, panda Doze, rabbit Binky, fox Sneak

Character (C) numbers set the tempo, how bouncy, how big the tail and ears move, and so on.
"""
import math
from anim import ss, sn, cs, env, blink, noise1, bounce_ease, arc

def tails(P): return sorted([b for b in P.R if b.startswith('tail')], key=lambda b: int(b[4:]))
def ears(P, side): return sorted([b for b in P.R if b.startswith('ear') and b.endswith('.' + side)])

# ---------------------------------------------------------------- shared layers ----------------------------------------------------------------
def breathe(P, t, C, period=None, amp=1.0):
    period = period or C['breath']
    b = sn(t, period)
    P.rot('chest', -1.2 * amp * b).scale('chest', 1 + 0.012 * amp * b, 1 + 0.018 * amp * b, 1 + 0.008 * amp * b)
    P.rot('head', 0.8 * amp * b)
    return b

def tail_wave(P, t, C, amp=None, period=None, lift=0.0, phase=0.0, lag=0.12):
    amp = C['tail_amp'] if amp is None else amp
    period = period or C['tail_period']
    tb = tails(P)
    for i, b in enumerate(tb):
        k = (i + 1) / len(tb)
        P.rot(b, lift * (0.6 + 0.4 * k), 0, amp * (0.5 + k) / 1.5 * sn(t, period, phase - i * lag))

def ear_twitch(P, side, w, back=25.0, out=15.0):
    """w 0..1: an ear swivels back and out"""
    sx = 1 if side == 'L' else -1
    for i, b in enumerate(ears(P, side)):
        P.rot(b, -back * w * (1 if i == 0 else 0.5), out * w * sx)

def ears_bob(P, t, C, v, lag=0.0):
    """ears flop with the body's vertical speed v (positive = moving up -> ears lag down/back)"""
    for side in ('L', 'R'):
        sx = 1 if side == 'L' else -1
        for i, b in enumerate(ears(P, side)):
            P.rot(b, -C['ear_floppy'] * v * (0.6 + 0.6 * i), C['ear_floppy'] * 0.3 * abs(v) * sx)

def arms_rest(P, C, inward=None):
    inward = C['arm_in'] if inward is None else inward
    for side, sx in (('L', 1), ('R', -1)):
        P.rot('upperarm.' + side, -4, inward * sx, 0).rot('forearm.' + side, -C['elbow'], 0, 0)

def raise_arm(P, side, abduct=0.0, forward=0.0, elbow=0.0, twist=0.0):
    """lift the arm: abduct = up and out to the side, forward = up in front (degrees, 180 = straight up);
    together they aim between the two. elbow bends the forearm forward."""
    sx = 1 if side == 'L' else -1
    el = math.radians(min(175.0, math.hypot(abduct, forward)))
    if el > 1e-4:
        h = math.atan2(max(forward, 0.0), max(abduct, 0.0)) if (abduct > 0 or forward > 0) else 0.0
        d = (sx * math.sin(el) * math.cos(h), -math.sin(el) * math.sin(h), -math.cos(el))
        P.aim('upperarm.' + side, d, ss(0.0, math.radians(20), el))
    if twist: P.rot('upperarm.' + side, 0, 0, twist * sx)
    P.rot('forearm.' + side, -elbow, 0, 0)

def head_look(P, yaw=0.0, pitch=0.0, tilt=0.0, neck=0.35):
    P.rot('neck', pitch * neck, tilt * neck, yaw * neck)
    P.rot('head', pitch * (1 - neck), tilt * (1 - neck), yaw * (1 - neck))

def blinks(P, t, times, C, extra=0.0, side=None):
    b = max([blink(t, t0, *C['blink_speed']) for t0 in times] + [0.0])
    P.lids(min(1.0, C['lid_droop'] + b * (1 - C['lid_droop']) + extra), side)
    return b

# ---------------------------------------------------------------- idles ----------------------------------------------------------------
def idle_cat(P, t, C):
    """confident and curious: weight shift, the slow 'I trust you' blink, an ear flick at a sound, a curious tilt"""
    L = 4.0
    breathe(P, t, C)
    shift = sn(t, L)
    P.loc('hips', 0.006 * shift, 0, -0.002 * abs(shift)).rot('hips', 0, 2.0 * shift, 0).rot('chest', 0, -2.4 * shift, 0)
    arms_rest(P, C)
    tilt = env(t, 2.6, 3.5, 0.35, 0.4)
    head_look(P, yaw=6 * sn(t, L, 0.1) + 10 * tilt, pitch=-2 + 2 * sn(t, L / 2), tilt=-1.5 * shift + 14 * tilt)
    P.look(yaw=8 * env(t, 0.6, 1.5, 0.08, 0.1) - 6 * env(t, 1.6, 2.3, 0.08, 0.1) + 6 * tilt)
    slow = env(t, 1.85, 2.3, 0.35, 0.4)   # the slow cat blink
    blinks(P, t, [0.25, 3.75], C, extra=slow * 0.85)
    tw = env(t, 1.0, 1.1, 0.04, 0.12) + 0.8 * env(t, 1.32, 1.4, 0.04, 0.15)
    ear_twitch(P, 'L', min(1.0, tw), 30, 18)
    ear_twitch(P, 'R', 0.15 * tilt)
    tail_wave(P, t, C, lift=8 + 4 * sn(t, L, 0.3))
    P.rot('nose', 0, 0, 0).scale('nose', 1 + 0.06 * env(t, 0.55, 0.62, 0.03, 0.03) * abs(sn(t, 0.08)))
    P.mouth(0.0)

def idle_panda(P, t, C):
    """gentle and sleepy: a heavy, swaying breath, droopy half-lids, a slow nod, arms swinging loose"""
    L = 4.0
    b = breathe(P, t, C, period=4.0, amp=2.2)
    sway = sn(t, L)
    P.rot('hips', 0, 3.5 * sway, 0).loc('hips', 0.008 * sway, 0, -0.004 + 0.003 * b).rot('chest', 1.5, -1.5 * sway, 0)
    for side, sx in (('L', 1), ('R', -1)):
        P.rot('upperarm.' + side, -3 + 3 * sn(t, L, 0.25), (C['arm_in'] - 5 * sway * sx) * sx, 0).rot('forearm.' + side, -C['elbow'] - 4, 0, 0)
    nod = env(t, 2.0, 2.8, 0.6, 0.7)
    head_look(P, yaw=-4 * sway, pitch=4 * nod + 2, tilt=-4 * sway)
    blinks(P, t, [], C, extra=0.35 * nod + 0.08 * (b * 0.5 + 0.5))
    P.look(yaw=-5 * sway, pitch=3 * nod)
    for side in ('L', 'R'):
        ear_twitch(P, side, 0.15 * env(t, 3.3, 3.5, 0.08, 0.2) if side == 'R' else 0.0)
    tail_wave(P, t, C, lift=0)
    P.mouth(0.12 * nod)

def idle_rabbit(P, t, C):
    """hyper and jumpy: always bouncing on its toes, twitchy nose and ears, snapping glances, double blinks"""
    L = 4.0
    hop = abs(sn(t, 0.5))
    P.loc('hips', 0, 0, -0.008 + 0.012 * hop).rot('chest', -2 * hop)
    for s in ('L', 'R'): P.foot(s, (0, 0, 0), pitch=6 * hop)
    breathe(P, t, C, period=1.0, amp=0.8)
    arms_rest(P, C)
    for side, sx in (('L', 1), ('R', -1)):
        P.rot('forearm.' + side, -20 - 4 * hop, 0, 0).rot('hand.' + side, -10, 0, 0)
    # glances: quick snaps with overshoot
    keys = [(0.0, 0, 0), (0.7, 18, 4), (1.6, -20, -2), (2.4, -6, 8), (3.3, 10, 0), (4.0, 0, 0)]
    yaw = pitch = 0.0
    for (t0, y0, p0), (t1, y1, p1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            k = bounce_ease((t - t0) / 0.25)
            yaw, pitch = y0 + (y1 - y0) * k, p0 + (p1 - p0) * k
    head_look(P, yaw, pitch, tilt=0.15 * yaw, neck=0.25)
    P.look(yaw=yaw * 0.6, pitch=-pitch * 0.5)
    blinks(P, t, [0.4, 0.62, 2.9], C)
    for side, sx in (('L', 1), ('R', -1)):
        tw = env(t, 1.1 if side == 'L' else 1.25, 1.2 if side == 'L' else 1.33, 0.03, 0.08) + env(t, 3.0, 3.06, 0.02, 0.07) * (side == 'R')
        tw += 0.6 * env(t, 2.2, 2.32, 0.03, 0.1) * (side == 'L')
        for i, b in enumerate(ears(P, side)):
            P.rot(b, -18 * tw * (1 + i * 0.5) + 3 * sn(t, 0.5, i * 0.1) * (i > 0), 10 * tw * sx)
    tw = abs(sn(t, 0.12)) * (env(t, 0.2, 0.9, 0.05, 0.05) + env(t, 2.0, 2.6, 0.05, 0.05))
    P.scale('nose', 1 + 0.12 * tw, 1, 1 - 0.08 * tw).rot('nose', -6 * tw)
    tail_wave(P, t, C, amp=6, period=0.5)
    P.mouth(0.0)

def idle_fox(P, t, C):
    """sly and clever: smug half-lids, shifty eyes then the head follows, a slow showy tail swish"""
    L = 4.0
    breathe(P, t, C)
    lean = sn(t, L)
    P.rot('hips', 0, 2.5 * lean, 3 * lean).rot('chest', 2, -2 * lean, -3 * lean).loc('hips', 0.005 * lean, 0, 0)
    arms_rest(P, C)
    P.rot('upperarm.R', -6, 0, 0).rot('forearm.R', -10, 0, 0)
    # eyes go first, the head catches up a beat later
    eye = 14 * (env(t, 0.5, 1.3, 0.1, 0.12) - env(t, 1.7, 2.5, 0.1, 0.12))
    head = 18 * (env(t, 0.75, 1.4, 0.35, 0.3) - env(t, 1.95, 2.6, 0.35, 0.3))
    smug = env(t, 2.9, 3.6, 0.3, 0.3)
    head_look(P, yaw=head, pitch=-3 + 3 * smug, tilt=-8 * smug - 3 * lean)
    P.look(yaw=eye + 0.3 * head - 0.0, pitch=-2)
    blinks(P, t, [2.65], C, extra=0.18 * smug)
    P.lids(0, tilt=6 + 6 * smug).lids_low(0.22 + 0.25 * smug)
    tw = env(t, 3.2, 3.28, 0.04, 0.1)
    ear_twitch(P, 'R', tw, 25, 15)
    tail_wave(P, t, C, lift=4 * sn(t, L, 0.2))
    P.mouth(0.0)

IDLE = {'cat': idle_cat, 'panda': idle_panda, 'rabbit': idle_rabbit, 'fox': idle_fox}

# ---------------------------------------------------------------- walk ----------------------------------------------------------------
def walk(P, t, C):
    W = C['walk']
    T = W['period']; ph = (t / T) % 1.0
    s, lift = W['stride'], W['lift']
    for side, off in (('L', 0.0), ('R', 0.5)):
        p = (ph + off) % 1.0
        if p < 0.5:
            k = p / 0.5
            y = -s / 2 + s * k; z = 0.0; pitch = 0.0
        else:
            k = (p - 0.5) / 0.5
            e = k * k * (3 - 2 * k)
            y = s / 2 - s * e; z = lift * arc(k); pitch = W.get('toe', 18) * math.sin(math.pi * k) * (1 if k < 0.6 else -0.3)
        P.foot(side, (0, y, z + W.get('tiptoe', 0.0)), pitch=pitch + W.get('tiptoe_pitch', 0.0))
    bob = -math.cos(4 * math.pi * ph)
    P.loc('hips', W['sway'] * sn(t, T), 0, W['bob'] * (bob - 1) * 0.5 - W.get('crouch', 0.0))
    P.rot('hips', W.get('lean', 0), W['roll'] * sn(t, T), W['twist'] * sn(t, T, 0.25))
    P.rot('chest', 0, -W['roll'] * 0.6 * sn(t, T), -W['twist'] * 1.6 * sn(t, T, 0.25))
    for side, sgn in (('L', 1), ('R', -1)):
        sw = W['arm'] * sn(t, T, 0.25) * sgn
        P.rot('upperarm.' + side, sw, C['arm_in'] * (1 if side == 'L' else -1), 0)
        P.rot('forearm.' + side, -C['elbow'] - W.get('elbow', 10) - 6 * max(0.0, -sw / max(W['arm'], 1)), 0, 0)
    head_look(P, yaw=W['twist'] * 0.8 * sn(t, T, 0.25), pitch=-W.get('lean', 0) * 0.8 + 1.5 * bob * W.get('nod', 1.0), tilt=-W['roll'] * 0.5 * sn(t, T))
    ears_bob(P, t, C, -bob * 0.5 * W.get('ear', 1.0))
    tail_wave(P, t, C, amp=W.get('tail', C['tail_amp']), period=T, lift=W.get('tail_lift', 10))
    blinks(P, t, [T * 0.3], C)
    P.look(0, 0)

def hop(P, t, C):
    """the rabbit's walk: a springy hop in place"""
    W = C['walk']; T = W['period']; ph = (t / T) % 1.0
    # 0-.18 crouch, .18-.3 push, .3-.75 air, .75-.88 land squash, .88-1 recover
    crouch = ss(0.0, 0.18, ph) * (1 - ss(0.18, 0.3, ph)) + ss(0.75, 0.82, ph) * (1 - ss(0.86, 1.0, ph))
    air = ss(0.22, 0.3, ph) * (1 - ss(0.72, 0.78, ph))
    h = W['height'] * arc(max(0.0, min(1.0, (ph - 0.24) / 0.52)))
    P.loc('root', 0, 0, h)
    P.loc('hips', 0, 0, -0.035 * crouch)
    P.rot('hips', 10 * crouch - 6 * air, 0, 0).rot('chest', -4 * air + 4 * crouch)
    for side in ('L', 'R'):
        P.foot(side, (0, 0.02 * air, -h * 0.25 * air + 0.03 * air), pitch=-25 * air + 10 * crouch)
    for side, sx in (('L', 1), ('R', -1)):
        P.rot('upperarm.' + side, -25 * air + 15 * crouch, (C['arm_in'] - 10 * air) * sx, 0).rot('forearm.' + side, -30 * air - C['elbow'], 0, 0)
    vel = math.cos(math.pi * max(0.0, min(1.0, (ph - 0.24) / 0.52))) * air
    ears_bob(P, t, C, vel * 1.3)
    head_look(P, pitch=-6 * air + 6 * crouch)
    tail_wave(P, t, C, amp=4, period=T)
    P.lids(C['lid_droop'] - 0.25 * air)

# ---------------------------------------------------------------- wave / celebrate / talk / peek ----------------------------------------------------------------
def wave(P, t, C):
    L = 2.8
    up = ss(0.1, 0.55, t) * (1 - ss(2.2, 2.7, t))
    breathe(P, t, C)
    arms_rest(P, C)
    w = sn(t - 0.55, 0.42) * env(t, 0.6, 2.1, 0.15, 0.2)
    raise_arm(P, 'R', abduct=140 * up, forward=18 * up, elbow=18 * up)
    P.rot('forearm.R', 0, -30 * w, 0).rot('hand.R', 0, -15 * w, 0)
    P.rot('chest', 0, -5 * up, 6 * up).rot('hips', 0, 2 * up, 0)
    head_look(P, yaw=-6 * up, pitch=-3 * up, tilt=-10 * up + 3 * w)
    happy = env(t, 0.5, 2.0, 0.2, 0.3)
    P.lids(C['lid_droop'] * (1 - happy)).happy(happy)
    P.mouth(0.35 * happy + 0.15 * abs(w) * happy)
    ear_twitch(P, 'R', 0.3 * up)
    tail_wave(P, t, C, amp=C['tail_amp'] * 1.4, period=0.7, lift=12 * up)

def celebrate(P, t, C):
    """anticipation (crouch, arms back), jump with arms up, land with a squash, settle"""
    h = C.get('jump', 0.16)
    crouch = ss(0.05, 0.35, t) * (1 - ss(0.35, 0.45, t)) + 0.8 * ss(0.95, 1.02, t) * (1 - ss(1.08, 1.35, t))
    air = ss(0.38, 0.45, t) * (1 - ss(0.92, 0.98, t))
    k = max(0.0, min(1.0, (t - 0.42) / 0.55))
    P.loc('root', 0, 0, h * arc(k))
    P.loc('hips', 0, 0, -0.045 * crouch)
    P.rot('hips', 14 * crouch - 4 * air).rot('chest', -8 * air + 6 * crouch)
    for side in ('L', 'R'):
        P.foot(side, (0, 0.01 * air, 0.02 * air), pitch=-30 * air)
    up = ss(0.36, 0.5, t) * (1 - ss(1.25, 1.6, t))
    for side in ('L', 'R'):
        raise_arm(P, side, abduct=125 * up, forward=35 * up, elbow=25 * up)
        P.rot('upperarm.' + side, 25 * crouch * (1 - up))
    head_look(P, pitch=-12 * air + 8 * crouch, tilt=4 * sn(t, 0.5) * air)
    vel = math.cos(math.pi * k) * air
    ears_bob(P, t, C, vel * 1.5 + 0.6 * crouch)
    joy = env(t, 0.38, 1.4, 0.08, 0.2)
    P.lids(C['lid_droop'] * (1 - joy)).happy(joy)
    P.mouth(0.85 * joy)
    tail_wave(P, t, C, amp=C['tail_amp'] * 1.6, period=0.45, lift=20 * air + 10 * joy)

def talk(P, t, C):
    L = 3.0
    breathe(P, t, C)
    arms_rest(P, C)
    syl = abs(sn(t, 0.32)) * (0.55 + 0.45 * noise1(t, 3, 2.0)) * (1 - env(t, 1.45, 1.75, 0.05, 0.05))
    syl = max(0.0, syl)
    P.mouth(syl * 0.8, wide=0.9 + 0.3 * noise1(t, 7, 1.5))
    gest = env(t, 0.3, 1.3, 0.25, 0.3)
    raise_arm(P, 'L', abduct=20 * gest, forward=45 * gest, elbow=55 * gest)
    P.rot('hand.L', 0, 0, 25 * gest * sn(t, 0.6))
    g2 = env(t, 1.8, 2.7, 0.25, 0.3)
    raise_arm(P, 'R', abduct=15 * g2, forward=40 * g2, elbow=60 * g2)
    head_look(P, yaw=8 * noise1(t, 1, 0.8) + 8 * gest - 8 * g2, pitch=-3 * syl + 2 * noise1(t, 2, 1.2), tilt=5 * noise1(t, 5, 0.7))
    blinks(P, t, [1.6], C)
    P.lids(0, tilt=-4 * gest)
    ears_bob(P, t, C, 0.2 * noise1(t, 9, 2.0))
    tail_wave(P, t, C)

def peek(P, t, C):
    """from below the frame: pop up, look left, look right, blink, duck"""
    rise = bounce_ease((t - 0.15) / 0.5) if t > 0.15 else 0.0
    duck = ss(2.55, 2.9, t)
    show = rise * (1 - duck)
    P.loc('root', 0, 0, -0.95 + 0.55 * show)
    yaw = 25 * env(t, 0.75, 1.3, 0.15, 0.15) - 25 * env(t, 1.55, 2.05, 0.15, 0.15)
    head_look(P, yaw=yaw, pitch=-6 * show + 8 * duck, tilt=0.25 * yaw)
    P.look(yaw=yaw * 0.6)
    arms_rest(P, C)
    for side in ('L', 'R'):
        raise_arm(P, side, forward=70 * show, elbow=60 * show, abduct=10)
    vel = (1 - min(1.0, max(0.0, (t - 0.15) / 0.5))) * (t > 0.15) - duck * 0.8
    ears_bob(P, t, C, vel)
    blinks(P, t, [1.42, 2.2], C)
    P.mouth(0.15 * env(t, 0.5, 0.75, 0.05, 0.15))
    tail_wave(P, t, C)

# ---------------------------------------------------------------- signatures ----------------------------------------------------------------
def sig_cat_stretch(P, t, C):
    """the big cat stretch: lean, arms forward, yawn with the eyes shut, tail straight up, shake it off"""
    s = ss(0.2, 1.0, t) * (1 - ss(2.2, 2.7, t))
    yawn = env(t, 0.8, 1.9, 0.35, 0.3)
    shake = env(t, 2.65, 3.15, 0.05, 0.1)
    breathe(P, t, C, amp=0.6)
    P.rot('hips', 0, 0, 0).loc('hips', 0, 0.015 * s, -0.025 * s)
    P.rot('spine', 10 * s).rot('chest', 14 * s)
    for side in ('L', 'R'):
        raise_arm(P, side, forward=80 * s, abduct=5, elbow=-5 * s)
        P.rot('hand.' + side, 20 * s)
    head_look(P, pitch=-30 * yawn - 8 * s, tilt=6 * yawn)
    P.rot('head', 0, 18 * sn(t, 0.13) * shake, 0)
    P.lids(C['lid_droop'] * (1 - yawn) + 0.95 * yawn)
    P.mouth(1.0 * yawn, wide=0.8)
    ear_twitch(P, 'L', 0.6 * yawn, 30, 25); ear_twitch(P, 'R', 0.6 * yawn, 30, 25)
    for i, b in enumerate(tails(P)):
        P.rot(b, 20 * s + 6 * sn(t, 0.18, -i * 0.1) * s * (i / 4), 0, 3 * sn(t, 0.12) * s)
    tail_wave(P, t, C, amp=C['tail_amp'] * (1 - s), lift=6)

def sig_panda_doze(P, t, C):
    """nodding off: the head sinks, eyes close, a little snore... then it jolts awake and droops again"""
    L = 4.0
    sink = ss(0.0, 2.6, t) * (1 - ss(2.75, 2.85, t)) + 0.0
    jolt = env(t, 2.8, 3.1, 0.04, 0.6)
    b = breathe(P, t, C, period=1.6, amp=2.5 * (0.5 + sink))
    P.rot('hips', 0, 2 * sn(t, L), 0).rot('chest', 8 * sink - 4 * jolt).loc('hips', 0, 0, -0.01 * sink)
    for side, sx in (('L', 1), ('R', -1)):
        P.rot('upperarm.' + side, 4 * sink, (C['arm_in'] + 4 * sink) * sx, 0).rot('forearm.' + side, -C['elbow'] - 6, 0, 0)
    head_look(P, pitch=16 * sink - 12 * jolt, tilt=8 * sink * sn(t, 8.0, 0.1) + 5 * sink, yaw=4 * sink)
    lid = 0.55 + 0.45 * ss(0.4, 2.0, t)
    lid = lid * (1 - ss(2.78, 2.85, t)) + (-0.25) * jolt + (0.55 * ss(3.3, 4.0, t))
    P.lids(lid)
    P.mouth(0.25 * sink * (0.6 + 0.4 * b))
    for side in ('L', 'R'):
        ear_twitch(P, side, -0.8 * jolt + 0.2 * sink, 20, 10)

def sig_rabbit_binky(P, t, C):
    """the happy rabbit leap: crouch, spring up with a mid-air twist and kick, land, wiggle"""
    crouch = ss(0.0, 0.25, t) * (1 - ss(0.25, 0.32, t)) + ss(0.95, 1.0, t) * (1 - ss(1.05, 1.3, t))
    k = max(0.0, min(1.0, (t - 0.3) / 0.65))
    air = ss(0.28, 0.33, t) * (1 - ss(0.92, 0.97, t))
    P.loc('root', 0, 0, 0.24 * arc(k))
    twist = math.sin(math.pi * k) * air
    P.rot('root', 0, 18 * twist, 35 * twist)
    P.loc('hips', 0, 0, -0.04 * crouch)
    P.rot('hips', 12 * crouch - 10 * air, 0, 0).rot('chest', -6 * air)
    kick = env(k, 0.35, 0.6, 0.12, 0.15) * air
    P.foot('L', (0.05 * kick, 0.06 * kick, 0.05 * air), pitch=-30 * air)
    P.foot('R', (-0.05 * kick, 0.06 * kick, 0.05 * air), pitch=-30 * air)
    for side in ('L', 'R'):
        raise_arm(P, side, abduct=40 * air, forward=30 * air, elbow=40 * air)
    vel = math.cos(math.pi * k) * air
    ears_bob(P, t, C, vel * 1.6 + 0.6 * crouch)
    head_look(P, pitch=-8 * air, tilt=-15 * twist)
    P.lids(C['lid_droop']).happy(env(t, 0.4, 1.2, 0.1, 0.2))
    P.mouth(0.7 * env(t, 0.35, 1.0, 0.1, 0.2))
    wig = env(t, 1.1, 1.4, 0.05, 0.1)
    P.rot('hips', 0, 0, 10 * sn(t, 0.12) * wig)
    tail_wave(P, t, C, amp=6 + 14 * wig, period=0.15)

def sig_fox_sneak(P, t, C):
    """tiptoe sneak: crouched, paws up, high careful steps, scanning with sly eyes, tail low"""
    T = 2.0; ph = (t / T) % 1.0
    for side, off in (('L', 0.0), ('R', 0.5)):
        p = (ph + off) % 1.0
        if p < 0.6:
            k = p / 0.6; y = -0.035 + 0.07 * k; z = 0.0
        else:
            k = (p - 0.6) / 0.4; e = k * k * (3 - 2 * k); y = 0.035 - 0.07 * e; z = 0.055 * arc(k)
        P.foot(side, (0, y, z + 0.012), pitch=30 + (15 * arc(k) if p >= 0.6 else 0))
    P.loc('hips', 0, 0, -0.03 + 0.006 * abs(sn(t, T / 2)))
    P.rot('hips', 10, 0, 6 * sn(t, T)).rot('spine', 8).rot('chest', 6, 0, -6 * sn(t, T))
    for side in ('L', 'R'):
        raise_arm(P, side, forward=55, abduct=8, elbow=85)
        P.rot('hand.' + side, 45, 0, 0)
    scan = 22 * sn(t, T, 0.1)
    head_look(P, yaw=scan, pitch=-14, tilt=-0.2 * scan)
    P.look(yaw=-12 * sn(t, T / 2), pitch=-4)
    P.lids(C['lid_droop'] + 0.15, tilt=10).lids_low(0.3)
    for side in ('L', 'R'):
        ear_twitch(P, side, 0.25 + 0.2 * sn(t, T, 0.3 if side == 'L' else 0.7), 20, 10)
    for i, b in enumerate(tails(P)):
        P.rot(b, -10 - 4 * i, 0, 10 * sn(t, T, -i * 0.12))

SIGNATURE = {'cat': ('Stretch', 3.4, sig_cat_stretch, False), 'panda': ('Doze', 4.0, sig_panda_doze, True),
             'rabbit': ('Binky', 1.6, sig_rabbit_binky, False), 'fox': ('Sneak', 2.0, sig_fox_sneak, True)}

def clip_list(name, C):
    out = [('Idle', 4.0, lambda P, t: IDLE[name](P, t, C), True)]
    if C['walk'].get('hop'):
        out.append(('Hop', C['walk']['period'], lambda P, t: hop(P, t, C), True))
    else:
        out.append(('Walk', C['walk']['period'], lambda P, t: walk(P, t, C), True))
    out += [('Wave', 2.8, lambda P, t: wave(P, t, C), False),
            ('Celebrate', 1.75, lambda P, t: celebrate(P, t, C), False),
            ('Talk', 3.0, lambda P, t: talk(P, t, C), True),
            ('Peek', 3.0, lambda P, t: peek(P, t, C), False)]
    nm, L, fn, loop = SIGNATURE[name]
    out.append((nm, L, lambda P, t: fn(P, t, C), loop))
    return out
