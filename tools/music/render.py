"""Render a theme candidate to a seamless loop.

  python3 tools/music/render.py <song> <out.wav> [--lufs -17]

Prints the tempo and length. Encode for the site with:
  ffmpeg -i out.wav -c:a libmp3lame -b:a 112k assets/audio/music.mp3
"""
import re
import subprocess
import sys
import wave

import numpy as np

from songs import SONGS, master
from synth import SR


def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def lufs(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])


def main():
    song, out = sys.argv[1], sys.argv[2]
    target = float(sys.argv[sys.argv.index('--lufs') + 1]) if '--lufs' in sys.argv else -17.0
    lp, mix = SONGS[song]()
    gain = 1.0
    for _ in range(3):   # loudness through the soft clipper isn't linear, so settle it in a few passes
        write_wav(out, master(mix, gain))
        gain *= 10 ** ((target - lufs(out)) / 20)
    write_wav(out, master(mix, gain))
    print(f'{song}: {lp.bpm} BPM, {lp.bars} bars, {lp.N / SR:.2f} s, {lufs(out):.1f} LUFS')


if __name__ == '__main__':
    main()
