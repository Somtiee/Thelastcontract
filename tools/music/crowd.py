#!/usr/bin/env python3
"""Crowd murmur beds built from the game's own voice lines (public/assets/vo, Kokoro-82M stock voices rendered offline
by tools/voice/render-vo.py). Dozens of snippets are pitch-shifted, low-passed, panned and overlapped until no word can
be made out, then folded into a seamless loop. Build time only.

    /home/user/tts/venv/bin/python tools/music/crowd.py

Writes public/assets/ambience/crowd.mp3 (market) and club.mp3 (the Velvet Lock: closer, warmer, with glasses).
"""
import glob
import os
import subprocess
import sys
import tempfile

import numpy as np
import pyloudnorm

sys.path.insert(0, os.path.dirname(__file__))
import synth as S  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'ambience')
SR = S.SR


def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def build(name, seconds, density, lpf, room, lufs, clinks=0, seed=1):
    rng = np.random.default_rng(seed)
    files = [f for f in glob.glob(os.path.join(ROOT, 'public/assets/vo/*/*.mp3')) if '/hollow/' not in f and '/broadcast/' not in f and '/narrator/' not in f]
    L = int(seconds * SR)
    tail = int(3 * SR)
    mix = np.zeros((2, L + tail))
    cache = {}
    t = 0.0
    while t < seconds:
        f = files[rng.integers(0, len(files))]
        if f not in cache:
            cache[f] = load(f)
        x = cache[f]
        a = rng.integers(0, max(1, len(x) - SR))
        seg = x[a:a + int(SR * rng.uniform(0.8, 2.4))]
        rate = 2 ** (rng.uniform(-2.5, 2.0) / 12)
        idx = np.arange(0, len(seg) - 1, rate)
        seg = np.interp(idx, np.arange(len(seg)), seg)
        fade = min(len(seg) // 4, int(0.12 * SR))
        if fade > 0:
            seg[:fade] *= np.linspace(0, 1, fade)
            seg[-fade:] *= np.linspace(1, 0, fade)
        dist = rng.uniform(0.25, 1.0)
        seg = S.lp(seg, lpf * (1.2 - 0.6 * dist)) * (0.9 - 0.6 * dist)
        st = S.pan(seg, rng.uniform(-0.9, 0.9))
        i = int(t * SR)
        m = min(st.shape[1], mix.shape[1] - i)
        mix[:, i:i + m] += st[:, :m]
        t += rng.exponential(1.0 / density)
    for _ in range(clinks):
        i = rng.integers(0, L)
        f0 = rng.uniform(2600, 4200)
        n = int(0.4 * SR)
        tt = np.arange(n) / SR
        c = (np.sin(2 * np.pi * f0 * tt) + 0.5 * np.sin(2 * np.pi * f0 * 2.76 * tt)) * np.exp(-tt * 14) * rng.uniform(0.04, 0.12)
        st = S.pan(c, rng.uniform(-0.8, 0.8))
        m = min(n, mix.shape[1] - i)
        mix[:, i:i + m] += st[:, :m]
    mix = S.hp(mix, 160)
    mix = mix + S.reverb(mix, S.impulse(room, pre=0.015, bright=5000, damp=2000, seed=seed)) * 0.5
    y = mix[:, :L].copy()
    y[:, :tail] += mix[:, L:L + tail]
    meter = pyloudnorm.Meter(SR)
    y *= 10 ** ((lufs - meter.integrated_loudness(y.T)) / 20)
    y = S.limit(y, -3.0)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        import scipy.io.wavfile as wf
        wf.write(tmp.name, SR, (y.T * 32767).astype(np.int16))
        out = os.path.join(OUT, f'{name}.mp3')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp.name, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', out], check=True)
    print(f'[crowd] {name}: {seconds} s, {len(cache)} source lines, {meter.integrated_loudness(y.T):.1f} LUFS, {os.path.getsize(out) // 1024} KB')


if __name__ == '__main__':
    build('crowd', 48, density=7.0, lpf=1500, room=1.6, lufs=-30, seed=3)
    build('club', 40, density=5.0, lpf=2000, room=1.1, lufs=-30, clinks=30, seed=4)
