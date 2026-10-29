"""The theme candidates. Each song builds a Loop, writes its parts, and mixes them down.

Beats count from 0 at the loop start; a bar is 4 beats. Melodies are (beat, note, length in beats)."""
import numpy as np
from synth import Loop, SR, fft_filter, shelf, rng, drum_kick, drum_clap, drum_snare, drum_hat, drum_shaker, \
    drum_rim, drum_crash, fx_riser

NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def n(name):
    """'Bb4' -> MIDI number."""
    p = NAMES[name[0]]
    i = 1
    while i < len(name) and name[i] in '#b':
        p += 1 if name[i] == '#' else -1
        i += 1
    return p + 12 * (int(name[i:]) + 1)


def melody(lp, bus, inst, notes, at, vel=0.8, transpose=0, pan=0.0, **kw):
    for b, name, d in notes:
        lp.note(bus, inst, at + b, d, n(name) + transpose, vel * rng.uniform(0.92, 1.0), pan, **kw)


def drums_one(lp, name, sig_fn, beats, bars, vel=1.0, pan=0.0, jitter=0.0, variants=3):
    sigs = [sig_fn() for _ in range(variants)]
    for bar in bars:
        for b in beats:
            v = vel * rng.uniform(0.85, 1.0)
            lp.place(name, sigs[rng.integers(variants)], bar * 4 + b, pan, v, jitter)


def mixdown(lp, sc_depth=0.45, rev=0.18, delay_bus=('lead',), delay_beats=0.75, shelf_db=-1.0, extra=None):
    """kick + drums stay dry-ish; everything musical ducks under the kick, then shared delay and reverb."""
    B = lp.buses
    z = np.zeros((lp.N, 2))
    sc = lp.sidechain(depth=sc_depth)
    GAIN = {'kick': 0.75, 'bass': 0.8, 'lead': 1.45, 'lead2': 1.3, 'chords': 1.35, 'arp': 1.2}
    for k in B:
        B[k] = B[k] * GAIN.get(k, 1.0)
    music = sum((B.get(k, z) for k in B if k not in ('kick', 'drums', 'fx')), z.copy())
    dly = sum((lp.delay(B[k], delay_beats, fb=0.38, mix=0.32) for k in delay_bus if k in B), z.copy())
    music = (music + dly) * sc
    drums = B.get('drums', z) + B.get('fx', z)
    verb = lp.reverb(music * 0.8 + B.get('snare_verb', z) * 0 + drums * 0.35, secs=2.0, mix=rev)
    out = B.get('kick', z) + drums + music + verb * sc
    out = fft_filter(out, lo=28, order=2)
    out = shelf(out, 9000, shelf_db)
    return out


def master(x, gain):
    """Soft clipper so peaks round off instead of snapping."""
    y = np.tanh(x * gain * 1.1) / 1.1
    return y / max(1.0, np.max(np.abs(y)) / 0.97)


# ======================================================================= A: Daylight (future funk, F major)
def daylight():
    lp = Loop(124, 32)
    prog = [  # (bass root, chord voicing)
        ('Bb1', ['Bb3', 'D4', 'F4', 'A4']),
        ('C2', ['C4', 'E4', 'G4', 'A4']),
        ('A1', ['A3', 'C4', 'E4', 'G4']),
        ('D2', ['A3', 'C4', 'D4', 'F4']),
    ]
    for bar in range(32):
        root, chord = prog[bar % 4]
        r = n(root)
        at = bar * 4
        sec = bar // 8
        # electric piano: sparse in the opening, syncopated after
        hits = [(0, 1.5), (2.75, 1.0)] if sec == 0 else [(0, 0.75), (1.5, 0.5), (2.75, 0.5), (3.5, 0.4)]
        for b, d in hits:
            for i, c in enumerate(chord):
                lp.note('chords', 'ep', at + b, d, n(c), 0.55 + 0.1 * (b == 0), pan=(i - 1.5) * 0.25)
        lp.note('pad', 'pad', at, 4, n(chord[0]) - 12, 0.5, cutoff=900)
        lp.note('pad', 'pad', at, 4, n(chord[2]), 0.35, cutoff=900)
        # bass
        for b, iv, d in [(0, 0, .4), (.75, 12, .2), (1.5, 0, .4), (2.5, 0, .25), (2.75, 12, .25), (3.25, 7, .25), (3.5, 12, .4)]:
            lp.note('bass', 'bass', at + b, d, r + iv, 0.9 if b == 0 else 0.75, bright=1300)

    hook_a = [(0, 'D5', .5), (.75, 'C5', .25), (1, 'D5', .5), (1.5, 'F5', 1), (3, 'E5', .5), (3.5, 'D5', .5),
              (4, 'C5', .75), (4.75, 'A4', .25), (5, 'G4', .5), (5.5, 'A4', 1.5), (7.5, 'C5', .5),
              (8, 'C5', .5), (8.75, 'A4', .25), (9, 'C5', .5), (9.5, 'E5', 1), (11, 'D5', .5), (11.5, 'C5', .5)]
    end_1 = [(12, 'A4', .75), (12.75, 'F4', .25), (13, 'A4', .5), (13.5, 'C5', .5), (14, 'D5', 1.5)]
    end_2 = [(12, 'A4', .5), (12.5, 'C5', .5), (13, 'D5', .5), (13.5, 'F5', .5), (14, 'E5', .5), (14.5, 'D5', .5),
             (15, 'C5', .5), (15.5, 'A4', .5)]
    hook_b = [(0, 'F5', .75), (.75, 'E5', .25), (1, 'D5', .5), (1.5, 'F5', .5), (2, 'A5', 1), (3, 'G5', .5), (3.5, 'F5', .5),
              (4, 'E5', .75), (4.75, 'D5', .25), (5, 'C5', .5), (5.5, 'E5', .5), (6, 'G5', 1.5), (7.5, 'E5', .5),
              (8, 'E5', .5), (8.5, 'C5', .5), (9, 'E5', .5), (9.5, 'A5', 1), (10.5, 'G5', .5), (11, 'E5', .5), (11.5, 'C5', .5),
              (12, 'D5', .75), (12.75, 'C5', .25), (13, 'D5', .5), (13.5, 'F5', 1), (14.5, 'E5', .5), (15, 'D5', 1)]
    for at in (32, 48):
        melody(lp, 'lead', 'pluck', hook_a + (end_1 if at == 32 else end_2), at, 0.85, bright=4200, decay=0.3, shape='square')
    for at in (64, 80):
        melody(lp, 'lead', 'pluck', hook_b, at, 0.85, bright=4600, decay=0.3, shape='square')
        melody(lp, 'lead2', 'bell', hook_b, at, 0.5, transpose=12, pan=0.3)
    for at in (96, 112):
        melody(lp, 'lead', 'pluck', hook_a + (end_1 if at == 96 else end_2), at, 0.9, bright=4800, decay=0.3, shape='square')
        melody(lp, 'lead2', 'bell', hook_a + (end_1 if at == 96 else end_2), at, 0.45, transpose=12, pan=-0.3)

    kick = [drum_kick(1.0)]
    drums_one(lp, 'kick', lambda: kick[0], [0, 1, 2, 3], range(32), 0.95, variants=1)
    drums_one(lp, 'drums', drum_clap, [1, 3], range(4, 32), 0.8, jitter=0.002)
    drums_one(lp, 'drums', drum_clap, [1, 3], range(0, 4), 0.45, jitter=0.002)
    drums_one(lp, 'drums', lambda: drum_hat(True), [.5, 1.5, 2.5, 3.5], range(8, 32), 0.55, pan=0.15)
    drums_one(lp, 'drums', drum_hat, [0, .25, .75, 1, 1.25, 1.75, 2, 2.25, 2.75, 3, 3.25, 3.75], range(32), 0.5, pan=-0.2, jitter=0.003)
    drums_one(lp, 'drums', drum_shaker, [i / 4 for i in range(16)], range(16, 32), 0.6, pan=0.35, jitter=0.004)
    for bar in (0, 8, 16, 24):
        lp.place('drums', drum_crash(), bar * 4, 0, 0.8)
    for bar in (7, 15, 23, 31):
        lp.place('fx', fx_riser(4, lp.bpm), bar * 4, 0, 0.7 if bar != 15 else 0.4)
    return lp, mixdown(lp, sc_depth=0.4, rev=0.2, delay_bus=('lead', 'lead2'), delay_beats=0.75)


# ======================================================================= B: Paper Planes (bouncy pop, C major)
def paper_planes():
    lp = Loop(132, 32)
    prog = [('C2', ['E4', 'G4', 'C5']), ('B1', ['D4', 'G4', 'B4']), ('A1', ['E4', 'A4', 'C5']), ('F1', ['F4', 'A4', 'C5'])]
    riff = [['G5', 'E5', 'G5', 'A5', 'G5', 'E5'], ['G5', 'D5', 'G5', 'A5', 'B5', 'A5'],
            ['A5', 'E5', 'A5', 'B5', 'C6', 'B5'], ['A5', 'F5', 'A5', 'C6', 'A5', 'G5']]
    pos = [0, .75, 1.5, 2, 2.75, 3.5]
    top = [[(0, 'E6', 1.5), (2, 'D6', .5), (2.5, 'C6', 1.5)], [(0, 'D6', 2.5), (3, 'B5', 1)],
           [(0, 'C6', 1), (1, 'E6', 2), (3, 'D6', 1)], [(0, 'C6', 1.5), (1.5, 'A5', .5), (2, 'G5', 2)]]
    for bar in range(32):
        root, chord = prog[bar % 4]
        r = n(root)
        at = bar * 4
        sec = bar // 8
        for b in [.5, 1.5, 2.5, 3.5]:   # offbeat skank
            for i, c in enumerate(chord):
                lp.note('chords', 'stab', at + b, .25, n(c), 0.5, pan=(i - 1) * 0.3)
        if sec in (1, 3) or (sec == 2 and bar % 2 == 0):
            for i, (b, name) in enumerate(zip(pos, riff[bar % 4])):
                lp.note('lead', 'marimba', at + b, .5, n(name) - 12 * (sec == 2), 0.85)
        if sec >= 2:
            for b, name, d in top[bar % 4]:
                lp.note('lead2', 'bell', at + b, d, n(name), 0.55, pan=0.2)
        if sec == 0 and bar % 2 == 1:   # opening: a hint of the riff
            for i, (b, name) in enumerate(zip(pos[:3], riff[bar % 4])):
                lp.note('lead', 'marimba', at + b, .5, n(name) - 12, 0.6)
        lp.note('pad', 'pad', at, 4, n(chord[0]) - 12, 0.4, cutoff=1100)
        for b, iv, d in [(0, 0, .5), (.75, 0, .5), (1.5, 12, .4), (2, 0, .4), (2.75, 0, .5), (3.5, 12, .4)]:
            lp.note('bass', 'bass', at + b, d, r + iv, 0.85, bright=1100, shape='square')

    kick = drum_kick(1.1)
    drums_one(lp, 'kick', lambda: kick, [0, .75, 2, 2.75], range(32), 0.95, variants=1)
    drums_one(lp, 'drums', drum_snare, [1, 3], range(32), 0.75)
    drums_one(lp, 'drums', drum_clap, [1, 3], range(8, 32), 0.5)
    drums_one(lp, 'drums', drum_hat, [i / 2 for i in range(8)], range(32), 0.6, pan=-0.2, jitter=0.002)
    drums_one(lp, 'drums', drum_hat, [3.25, 3.75], [b for b in range(32) if b % 2 == 1], 0.45, pan=-0.2)
    drums_one(lp, 'drums', drum_shaker, [i / 4 for i in range(16)], range(8, 32), 0.7, pan=0.35, jitter=0.004)
    drums_one(lp, 'drums', drum_rim, [1.75, 3.25], range(16, 32), 0.6, pan=0.4)
    for bar in (0, 8, 16, 24):
        lp.place('drums', drum_crash(), bar * 4, 0, 0.7)
    for bar in (7, 15, 23, 31):
        lp.place('fx', fx_riser(2, lp.bpm), bar * 4 + 2, 0, 0.6)
    return lp, mixdown(lp, sc_depth=0.3, rev=0.16, delay_bus=('lead2',), delay_beats=0.75)


# ======================================================================= C: Night Run (synthwave drive, A minor)
def night_run():
    lp = Loop(126, 32)
    prog = [('A1', ['A3', 'C4', 'E4'], 'Am'), ('F1', ['A3', 'C4', 'F4'], 'F'),
            ('C2', ['G3', 'C4', 'E4'], 'C'), ('G1', ['G3', 'B3', 'D4'], 'G')]
    for bar in range(32):
        root, chord, _ = prog[bar % 4]
        r = n(root)
        at = bar * 4
        sec = bar // 8
        c = sorted(n(x) for x in chord)
        arp = [c[0], c[1], c[2], c[0] + 12, c[1] + 12, c[0] + 12, c[2], c[1]]
        for i in range(16):
            lp.note('arp', 'pluck', at + i / 4, .2, arp[i % 8], 0.5 + 0.15 * (i % 4 == 0), pan=0.35 * (1 if i % 2 else -1),
                    bright=2600 + 600 * sec, decay=0.1)
        lp.note('pad', 'pad', at, 4, c[0], 0.55, cutoff=1300)
        lp.note('pad', 'pad', at, 4, c[2], 0.45, cutoff=1300)
        for i in range(8):
            lp.note('bass', 'bass', at + i / 2, .35, r + (12 if i % 2 else 0), 0.85, bright=1000)

    hook = [(0, 'A4', .5), (.5, 'C5', .5), (1, 'E5', 1), (2, 'D5', .5), (2.5, 'C5', .5), (3, 'D5', .5), (3.5, 'E5', .5),
            (4, 'F5', 1), (5, 'E5', .5), (5.5, 'C5', 1.5), (7, 'A4', .5), (7.5, 'C5', .5),
            (8, 'G5', 1), (9, 'E5', .5), (9.5, 'C5', .5), (10, 'E5', .5), (10.5, 'G5', .5), (11, 'A5', .5), (11.5, 'G5', .5),
            (12, 'D5', 1.5), (13.5, 'B4', .5), (14, 'D5', .5), (14.5, 'E5', 1.5)]
    for at in (32, 48, 96, 112):
        melody(lp, 'lead', 'lead', hook, at, 0.8)
    for at in (64, 80):   # second half: the hook an octave up on bells, lead rests
        melody(lp, 'lead2', 'bell', hook, at, 0.6, transpose=12)
        melody(lp, 'lead', 'lead', hook[:8], at, 0.7)
    for at in (96, 112):
        melody(lp, 'lead2', 'bell', hook, at, 0.35, transpose=12, pan=0.3)

    kick = drum_kick(1.0)
    drums_one(lp, 'kick', lambda: kick, [0, 1, 2, 3], range(32), 0.95, variants=1)
    drums_one(lp, 'snare_dry', drum_snare, [1, 3], range(32), 0.8)
    drums_one(lp, 'drums', lambda: drum_hat(True), [.5, 1.5, 2.5, 3.5], range(32), 0.5, pan=0.15)
    drums_one(lp, 'drums', drum_hat, [i / 4 for i in range(16)], range(8, 32), 0.4, pan=-0.25, jitter=0.002)
    for bar in (0, 8, 16, 24):
        lp.place('drums', drum_crash(), bar * 4, 0, 0.75)
    for bar in (7, 15, 23, 31):
        lp.place('fx', fx_riser(4, lp.bpm), bar * 4, 0, 0.6)
    # the big gated-reverb snare of the genre
    sn = lp.buses.pop('snare_dry')
    lp.buses['drums'] += sn + lp.reverb(sn, secs=0.9, mix=0.6, hi=7000, lo=500)
    return lp, mixdown(lp, sc_depth=0.5, rev=0.2, delay_bus=('lead', 'lead2'), delay_beats=0.75)


SONGS = {'daylight': daylight, 'paper-planes': paper_planes, 'night-run': night_run}
