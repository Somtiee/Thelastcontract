#!/usr/bin/env python3
"""The CROWNFALL score, composed as code and rendered offline (no service, no samples). Build time only.

    /home/user/tts/venv/bin/python tools/music/compose.py [cue ...]      (numpy, scipy, pyloudnorm; ffmpeg on PATH)

Writes public/assets/music/<cue>.mp3 (and <cue>-combat.mp3 for a district's stem-synced combat layer) plus the
manifest src/content/music.json. Bible §9: neo-noir, rain, sub-bass, detuned analog pads, the five-note Contract
theme (minor, ending on a falling fourth, a question left unanswered); Glass: FM bells and high strings; Underline:
upright bass, brushes, muted trumpet; Old Veyra: a detuned piano and an accordion-like reed; Spire: choir and the full
theme. Music sits at -18 LUFS. Loops are rendered circular (the tail past the loop point is folded back onto the
start), so a loop restarts seamlessly; a district's base and combat stems share tempo, length and harmony.
"""
import json
import os
import subprocess
import sys

import numpy as np
import pyloudnorm

sys.path.insert(0, os.path.dirname(__file__))
from synth import *  # noqa: E402,F401,F403
import synth as S  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'music')
CACHE = os.path.join(ROOT, 'tools', '.cache', 'music')
MANIFEST = os.path.join(ROOT, 'src', 'content', 'music.json')
TARGET_LUFS = -18.0

# ── harmony ─────────────────────────────────────────────────────────────────────────────────────────────────────────
NOTES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
QUAL = {
    'M': (0, 4, 7), 'm': (0, 3, 7), 'M7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), '7': (0, 4, 7, 10), 'm9': (0, 3, 7, 10, 14),
    'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'sus4': (0, 5, 7), '7sus': (0, 5, 7, 10), 'm7b5': (0, 3, 6, 10),
    '7b9': (0, 4, 7, 10, 13), 'm6': (0, 3, 7, 9), 'M7#11': (0, 4, 7, 11, 18), 'sus2': (0, 2, 7), '5': (0, 7, 12), 'mM7': (0, 3, 7, 11),
}
THEME_CALL = [(0, 0, 1), (1, 3, 1), (2, 7, 1.5), (3.5, 10, 0.5), (4, 5, 3.5)]          # A C E G | D  (falling fourth)
THEME_ANSWER = [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -1, 3.5)]              # D C B A | G# (left open)


def ch(name):
    """'Am7' → (root pitch class, quality); a slash bass is 'C/G'."""
    bass = None
    if '/' in name:
        name, b = name.split('/')
        bass = NOTES[b]
    r = name[:2] if len(name) > 1 and name[1] in '#b' else name[:1]
    q = name[len(r):] or 'M'
    if q == 'm':
        q = 'm'
    return NOTES[r], q, bass


def voicing(name, low=50, n=4):
    """Close-ish chord voicing starting at or above `low`."""
    r, q, _ = ch(name)
    ivs = QUAL[q]
    base = low + ((r - low) % 12)
    notes = sorted({base + i for i in ivs})
    while len(notes) < n:
        notes.append(notes[len(notes) - len(ivs)] + 12)
    return notes[:n] if n else notes


def bass_note(name, low=33):
    r, _, b = ch(name)
    pc = b if b is not None else r
    return low + ((pc - low) % 12)


def tones(name):
    r, q, _ = ch(name)
    return [(r + i) % 12 for i in QUAL[q]]


def near(pc, center):
    """The pitch of class pc closest to center."""
    c = center + ((pc - center) % 12)
    return c - 12 if c - center > 6 else c


# ── cue ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
class Cue:
    def __init__(self, name, bpm, bars, meter=4, loop=True, swing=0.0, tail=7.0, seed=1):
        self.name, self.bpm, self.bars, self.meter, self.loop, self.swing = name, bpm, bars, meter, loop, swing
        self.spb = 60.0 / bpm
        self.L = bars * meter * self.spb
        self.n = secs(self.L + tail)
        self.tracks = {}
        self.kicks = {}
        self.rng = np.random.default_rng(seed)
        self.seed = seed

    def t(self, bar, beat=0.0):
        pos = bar * self.meter + beat
        if self.swing:
            whole = np.floor(pos)
            frac = pos - whole
            if abs(frac - 0.5) < 1e-6:
                pos = whole + 0.5 + self.swing / 6.0
        return pos * self.spb

    def beats(self, b):
        return b * self.spb

    def track(self, name, stem='base', gain=1.0, hpf=None, lpf=None, rev=0.0, ir='hall', dly=None, duck=0.0, comp=None, eq=()):
        self.tracks[name] = dict(stem=stem, buf=np.zeros((2, self.n)), gain=gain, hpf=hpf, lpf=lpf, rev=rev, ir=ir, dly=dly, duck=duck, comp=comp, eq=eq)

    def put(self, track, x, t, gain=1.0, p=0.0):
        tr = self.tracks[track]
        st = pan(x, p) if x.ndim == 1 else x
        i = secs(t)
        if i >= self.n:
            return
        m = min(st.shape[1], self.n - i)
        tr['buf'][:, i:i + m] += st[:, :m] * gain

    def hit(self, stem, t):
        self.kicks.setdefault(stem, []).append(t)

    def render(self):
        irs = {
            'hall': S.impulse(3.2, pre=0.025, bright=7000, damp=2400, seed=3),
            'room': S.impulse(0.9, pre=0.008, bright=8000, damp=3500, seed=4),
            'plate': S.impulse(2.2, pre=0.01, bright=10000, damp=5000, seed=5, er=False),
            'cathedral': S.impulse(6.5, pre=0.04, bright=5000, damp=1800, seed=6),
            'club': S.impulse(1.4, pre=0.012, bright=6000, damp=2600, seed=7),
        }
        stems, sends = {}, {}
        for name, tr in self.tracks.items():
            x = tr['buf'] * tr['gain']
            if not np.any(x):
                continue
            if tr['hpf']:
                x = hp(x, tr['hpf'])
            if tr['lpf']:
                x = lp(x, tr['lpf'])
            for fc, g, q in tr['eq']:
                x = peak(x, fc, g, q)
            if tr['comp']:
                x = compress(x, *tr['comp'])
            if tr['duck'] and self.kicks.get(tr['stem']):
                x = sidechain(x, self.kicks[tr['stem']], depth=tr['duck'])
            if tr['dly']:
                b, fb, mix = tr['dly']
                x = x + delay(x, self.beats(b), fb=fb, mix=mix)
            stems.setdefault(tr['stem'], np.zeros((2, self.n)))
            stems[tr['stem']] += x
            if tr['rev']:
                key = (tr['stem'], tr['ir'])
                sends.setdefault(key, np.zeros((2, self.n)))
                sends[key] += x * tr['rev']
        for (stem, irn), s in sends.items():
            stems[stem] += reverb(s, irs[irn])
        out = {}
        L = secs(self.L)
        for stem, x in stems.items():
            if self.loop:
                y = x[:, :L].copy()
                tail = x[:, L:]
                k = min(tail.shape[1], L)
                y[:, :k] += tail[:, :k]
            else:
                y = x
                nz = np.nonzero(np.max(np.abs(y), axis=0) > 1e-4)[0]
                y = y[:, : (nz[-1] + secs(0.3)) if len(nz) else 1]
                fade = secs(1.0)
                y[:, -fade:] *= np.linspace(1, 0, fade)
            out[stem] = y
        return out


# ── master ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def master(stems, lead='base'):
    meter = pyloudnorm.Meter(SR)
    glued = {k: compress(hp(v, 30), -20, 2.0, 0.02, 0.25) for k, v in stems.items()}
    ref = glued[lead]
    loud = meter.integrated_loudness(ref.T)
    g = 10 ** ((TARGET_LUFS - loud) / 20)
    res = {}
    for k, v in glued.items():
        res[k] = limit(v * g, -2.0)
    return res, loud


def write(cue, stems):
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)
    import scipy.io.wavfile as wf
    files = {}
    meter = pyloudnorm.Meter(SR)
    for stem, x in stems.items():
        fn = cue.name if stem == 'base' else f'{cue.name}-{stem}'
        wav = os.path.join(CACHE, fn + '.wav')
        wf.write(wav, SR, (np.clip(x.T, -1, 1) * 32767).astype(np.int16))
        mp3 = os.path.join(OUT, fn + '.mp3')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', mp3], check=True)
        files[stem] = {'file': f'assets/music/{fn}.mp3', 'lufs': round(meter.integrated_loudness(x.T), 1),
                       'peak_db': round(20 * np.log10(np.max(np.abs(x)) + 1e-9), 1), 'bytes': os.path.getsize(mp3)}
    return files


# ── composing helpers ───────────────────────────────────────────────────────────────────────────────────────────────
def prog_at(prog, bar):
    return prog[bar % len(prog)]


def chord_of(prog, bar, beat=0):
    c = prog_at(prog, bar)
    if isinstance(c, list):  # [(beat, name), ...]
        cur = c[0][1]
        for b, nm in c:
            if beat >= b:
                cur = nm
        return cur
    return c


def theme(cue, track, inst, root, bar, phrase=THEME_CALL, octave=0, gain=1.0, p=0.0, legato=0.95, vel=0.8, **kw):
    for beat, iv, dur in phrase:
        m = root + iv + 12 * octave
        x = inst(m, cue.beats(dur) * legato, **({'vel': vel} if inst in (trumpet, epiano, piano, brass, upright) else {}), **kw)
        cue.put(track, x, cue.t(bar, beat), gain, p)


# ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# CUES
# ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
def old_veyra():
    """Old Veyra: rain-soaked tenements. D minor, 84 BPM. A detuned upright piano, an accordion-like reed carrying the
    theme, a soft trip-hop kit and upright bass; the combat layer adds a double-time break, a driving bass and stabs."""
    c = Cue('old-veyra', 84, 32, swing=0.25, seed=11)
    prog = ['Dm', 'Bb', 'Gm7', [(0, 'A7sus'), (2, 'A7')], 'Dm', 'F/C', 'BbM7', 'A7']
    c.track('pad', gain=0.5, hpf=120, rev=0.5)
    c.track('piano', gain=0.9, hpf=90, rev=0.35, ir='room', eq=((3000, -2, 0.8),))
    c.track('reed', gain=0.55, hpf=200, rev=0.45, ir='hall')
    c.track('bass', gain=0.85, lpf=1500, rev=0.08, ir='room')
    c.track('drums', gain=0.55, hpf=40, rev=0.15, ir='room')
    c.track('cbreak', stem='combat', gain=0.85, rev=0.12, ir='room', comp=(-16, 3, 0.005, 0.1, 2))
    c.track('cbass', stem='combat', gain=0.75, lpf=3000, duck=0.35)
    c.track('cstab', stem='combat', gain=0.55, hpf=150, rev=0.25, ir='room', duck=0.3)
    c.track('cstr', stem='combat', gain=0.5, hpf=120, rev=0.3, duck=0.25)
    for bar in range(32):
        name = chord_of(prog, bar)
        for m in voicing(name, 50, 4):
            c.put('pad', supersaw(m, c.beats(4) * 0.98, voices=3, spread=10, a=0.6, r=1.5, cutoff=(500, 900, 500), seed=bar * 5 + m), c.t(bar), 0.35)
        # piano: broken chords in eighths (root, fifth, tenth, fifth...), softer in the outer bars
        vs = voicing(name, 55, 4)
        pattern = [vs[0] - 12, vs[1], vs[2], vs[3], vs[2], vs[1], vs[2], vs[3]]
        dyn = 0.45 if bar < 4 or bar >= 30 else 0.62
        for k, m in enumerate(pattern):
            if bar >= 24 and k in (2, 6):
                continue
            nm = chord_of(prog, bar, k / 2)
            if nm != name:
                vs2 = voicing(nm, 55, 4)
                m = [vs2[0] - 12, vs2[1], vs2[2], vs2[3], vs2[2], vs2[1], vs2[2], vs2[3]][k]
            c.put('piano', piano(m, c.beats(0.9), vel=dyn * (1.0 if k % 2 == 0 else 0.8), seed=bar * 8 + k), c.t(bar, k / 2), 0.5, p=-0.15 + 0.05 * (m % 7))
        # bass: half notes from bar 4, with a walk-up into each bar from bar 16
        if bar >= 4:
            b = bass_note(name, 38)
            c.put('bass', upright(b, c.beats(1.8), 0.8, seed=bar), c.t(bar, 0))
            nm2 = chord_of(prog, bar, 2)
            c.put('bass', upright(bass_note(nm2, 38) + (7 if nm2 == name else 0), c.beats(1.6), 0.65, seed=bar + 50), c.t(bar, 2))
        # drums: from bar 8, kick on 1 and the and-of-2, rim on 3, swung brush hats
        if 8 <= bar < 31:
            c.put('drums', kick(0.7, tone=50, punch=110, decay=0.35), c.t(bar, 0))
            c.put('drums', kick(0.45, tone=50, punch=110, decay=0.3), c.t(bar, 1.5))
            c.put('drums', rim(0.6, seed=bar), c.t(bar, 2))
            for e in range(8):
                c.put('drums', brush(0.35 if e % 2 else 0.5, 0.12, seed=bar * 8 + e), c.t(bar, e / 2), 1.0, p=0.3)
            if bar % 4 == 3:
                c.put('drums', snare(0.35, 0.15, seed=bar), c.t(bar, 3.5))
        # reed: long chord tones (bars 8-15), the theme (16-23), an answer an octave down on piano (24-27)
        if 8 <= bar < 16:
            top = voicing(name, 62, 3)[2]
            c.put('reed', reed(top, c.beats(3.6), a=0.25, seed=bar), c.t(bar), 0.7, p=0.25)
    theme(c, 'reed', reed, 62, 16, THEME_CALL, p=0.2)
    theme(c, 'reed', reed, 62, 18, THEME_ANSWER, p=0.2)
    theme(c, 'reed', reed, 62, 20, [(0, 0, 1), (1, 3, 1), (2, 7, 1), (3, 12, 1), (4, 10, 2), (6, 5, 2)], p=0.2)
    theme(c, 'reed', reed, 62, 22, [(0, 3, 1), (1, 2, 1), (2, 0, 2), (4, -1, 3.5)], p=0.2)
    theme(c, 'piano', piano, 62, 24, THEME_CALL, gain=0.7, vel=0.7)
    theme(c, 'piano', piano, 62, 26, THEME_ANSWER, gain=0.7, vel=0.6)

    # ── combat layer ──
    K = [0, 7, 10]          # 16th steps of a bar (double-time feel)
    SN = [4, 12]
    for bar in range(32):
        name = chord_of(prog, bar)
        for s in range(16):
            t = c.t(bar, s / 4)
            if s in K or (bar % 2 == 1 and s == 14):
                c.put('cbreak', kick(1.0, tone=48, punch=140, decay=0.3, seed=s), t)
                c.hit('combat', t)
            if s in SN:
                c.put('cbreak', snare(1.0, 0.2, seed=bar * 16 + s), t)
            elif s in (15, 9) and bar % 2:
                c.put('cbreak', snare(0.3, 0.1, seed=bar * 16 + s), t)
            c.put('cbreak', hat(0.55 if s % 2 == 0 else 0.3, open_=(s == 6), seed=bar * 16 + s), t, 1.0, p=0.35)
        if bar % 8 == 0:
            c.put('cbreak', crash(1.0, seed=bar), c.t(bar))
        if bar % 4 == 3:
            for k, tn in enumerate((150, 120, 95, 75)):
                c.put('cbreak', tom(0.8, tn, seed=bar + k), c.t(bar, 3 + k * 0.25))
        b = bass_note(name, 38)
        for e in range(8):
            nm = chord_of(prog, bar, e / 2)
            bb = bass_note(nm, 38)
            m = bb + (12 if e in (3, 7) else 0)
            c.put('cbass', synthbass(m, c.beats(0.42), 0.9, cutoff=1100, seed=e), c.t(bar, e / 2))
        for s in (3, 6, 11, 14):
            if s == 14 and bar % 2 == 0:
                continue
            nm = chord_of(prog, bar, s / 4)
            for m in voicing(nm, 60, 3):
                c.put('cstab', piano(m, c.beats(0.2), 0.9, seed=s + m), c.t(bar, s / 4), 0.45)
        for s in range(16):
            nm = chord_of(prog, bar, s / 4)
            r = bass_note(nm, 50)
            m = [r, r, r + 7, r, r + 12, r, r + 7, r + 10][s % 8]
            c.put('cstr', pluck(m, c.beats(0.2), cutoff=2200, decay=0.18, seed=s), c.t(bar, s / 4), 0.5, p=-0.3 if s % 2 else 0.3)
    return c


def pad_bar(c, track, name, bar, beats=4, low=50, n=4, gain=0.35, cutoff=(450, 1000, 500), voices=3, a=0.8, r=1.8, kind='saw'):
    for m in voicing(name, low, n):
        c.put(track, supersaw(m, c.beats(beats) * 0.98, voices=voices, spread=11, a=a, r=r, cutoff=cutoff, seed=bar * 7 + m, kind=kind), c.t(bar), gain)


def title():
    """Title theme (2:00 loop). A minor, 72 BPM. Pads and rain, the theme on clarinet, then muted trumpet over strings,
    a full statement with brass and choir, and a wind-down back to the opening chord."""
    c = Cue('title', 72, 36, seed=21)
    prog = ['Am', 'FM7', 'Dm9', [(0, 'E7sus'), (2, 'E7')], 'Am', 'FM7', 'BbM7', [(0, 'E7sus'), (2, 'E7')]]
    c.track('pad', gain=0.55, hpf=90, rev=0.6)
    c.track('keys', gain=0.6, hpf=120, rev=0.45, dly=(0.75, 0.3, 0.18))
    c.track('lead', gain=0.75, hpf=180, rev=0.5)
    c.track('str', gain=0.55, hpf=110, rev=0.55)
    c.track('choir', gain=0.45, hpf=150, rev=0.6, ir='cathedral')
    c.track('brass', gain=0.45, hpf=90, rev=0.5)
    c.track('bells', gain=0.4, hpf=300, rev=0.6, dly=(1.5, 0.35, 0.25))
    c.track('low', gain=0.8, lpf=400)
    c.track('drums', gain=0.5, hpf=35, rev=0.25, ir='room')
    for bar in range(36):
        name = chord_of(prog, bar)
        quiet = bar < 4 or bar >= 32
        pad_bar(c, 'pad', name, bar, gain=0.3 if quiet else 0.36, cutoff=(400, 900, 450) if quiet else (500, 1300, 600))
        c.put('low', sub(bass_note(name, 33), c.beats(3.9), a=0.4, r=0.6), c.t(bar), 0.5)
        if bar % 4 == 0:
            c.put('bells', tubular(69 if bar % 8 == 0 else 64, 6.0, 0.6), c.t(bar), 0.8, p=0.2)
        if 4 <= bar < 32:
            for b in (0, 2):
                nm = chord_of(prog, bar, b)
                for m in voicing(nm, 57, 4):
                    c.put('keys', epiano(m, c.beats(1.8), 0.45 + 0.1 * (b == 0), seed=bar + m), c.t(bar, b), 0.35, p=-0.2 + (m % 5) * 0.1)
        if 12 <= bar < 32:
            for m in voicing(name, 60, 3):
                c.put('str', strings(m, c.beats(3.9), a=0.8, r=1.5, seed=bar + m), c.t(bar), 0.45)
        if 20 <= bar < 28:
            for m in voicing(name, 55, 3):
                c.put('choir', choir(m, c.beats(3.9), 'o', seed=bar + m), c.t(bar), 0.5)
            c.put('drums', kick(0.7, tone=46, punch=100, decay=0.5), c.t(bar, 0))
            c.put('drums', kick(0.5, tone=46, punch=100, decay=0.4), c.t(bar, 2))
            c.put('drums', rim(0.5, seed=bar), c.t(bar, 1)); c.put('drums', rim(0.6, seed=bar + 1), c.t(bar, 3))
            for e in range(8):
                c.put('drums', brush(0.3, 0.14, seed=bar * 8 + e), c.t(bar, e / 2), p=0.3)
        if 12 <= bar < 20 or 28 <= bar < 31:
            c.put('drums', kick(0.45, tone=44, punch=90, decay=0.6), c.t(bar, 0))
        if 16 <= bar < 28 and bar % 2 == 0:
            for k in range(8):
                m = voicing(name, 72, 4)[[0, 1, 2, 3, 2, 1, 2, 3][k]]
                c.put('bells', bell(m, 2.0, 0.35, seed=k), c.t(bar, k / 2), 0.5, p=-0.4 + 0.1 * k)
    theme(c, 'lead', clarinet, 69, 4, THEME_CALL, p=0.1)
    theme(c, 'lead', clarinet, 69, 6, THEME_ANSWER, p=0.1)
    theme(c, 'lead', clarinet, 57, 8, THEME_CALL, p=0.1, gain=0.9)
    theme(c, 'lead', clarinet, 57, 10, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -2, 1.5), (5.5, -1, 2)], p=0.1, gain=0.9)
    theme(c, 'lead', trumpet, 69, 12, THEME_CALL, p=-0.1, vel=0.6)
    theme(c, 'lead', trumpet, 69, 14, THEME_ANSWER, p=-0.1, vel=0.6)
    theme(c, 'lead', trumpet, 69, 16, [(0, 0, 1), (1, 3, 1), (2, 7, 1), (3, 12, 1), (4, 10, 2), (6, 7, 2)], p=-0.1, vel=0.65)
    theme(c, 'lead', trumpet, 69, 18, [(0, 5, 1.5), (1.5, 3, 0.5), (2, 2, 2), (4, -1, 3.5)], p=-0.1, vel=0.6)
    for o, (bar, ph) in enumerate(((20, THEME_CALL), (22, THEME_ANSWER), (24, THEME_CALL), (26, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, 5, 3.5)]))):
        theme(c, 'str', strings, 69, bar, ph, gain=0.9, a=0.08, r=0.6)
        theme(c, 'str', strings, 57, bar, ph, gain=0.6, a=0.08, r=0.6)
        theme(c, 'brass', brass, 57, bar, ph, vel=0.7, gain=0.5)
    theme(c, 'keys', epiano, 69, 30, THEME_CALL, gain=0.6, vel=0.5)
    return c


def underscore():
    """Conversation underscore (1:04 loop). A minor, 60 BPM. No rhythm: a dark pad, low strings, sparse e-piano
    fragments of the theme, so lines sit on top."""
    c = Cue('underscore', 60, 16, seed=31)
    prog = ['Am', 'Am/G', 'FM7', 'E7sus', 'Dm9', 'Am/C', 'BbM7#11', 'E7']
    c.track('pad', gain=0.55, hpf=80, lpf=2500, rev=0.6)
    c.track('str', gain=0.4, hpf=60, lpf=1800, rev=0.5)
    c.track('keys', gain=0.45, hpf=200, rev=0.6, dly=(1.0, 0.35, 0.25))
    c.track('low', gain=0.6, lpf=300)
    for bar in range(16):
        name = chord_of(prog, bar)
        pad_bar(c, 'pad', name, bar, gain=0.32, cutoff=(350, 700, 380), a=1.2, r=2.5)
        c.put('low', sub(bass_note(name, 33), c.beats(3.95), a=0.6, r=0.8), c.t(bar), 0.4)
        for m in voicing(name, 45, 2):
            c.put('str', strings(m, c.beats(3.9), a=1.0, r=1.5, bright=1400, seed=bar + m), c.t(bar), 0.5)
    frag = [(0, 0, 1), (1, 3, 1), (2, 7, 2)]
    for bar, root in ((2, 69), (6, 72), (10, 69), (14, 64)):
        theme(c, 'keys', epiano, root, bar, frag, vel=0.35, gain=0.8)
    c.put('keys', epiano(74, c.beats(3), 0.3), c.t(12, 2), 0.6)
    return c


def rooftops():
    """The prologue rooftops (the stub roof). B minor, 96 BPM. A pulsing bass and arpeggio under rain-lit pads, the
    theme on a synth lead; the combat layer adds a four-on-the-floor kit, a distorted bass and string stabs."""
    c = Cue('rooftops', 96, 32, seed=41)
    prog = ['Bm', 'G', 'Em7', [(0, 'F#7sus'), (2, 'F#7')]]
    c.track('pad', gain=0.55, hpf=100, rev=0.55, duck=0.0)
    c.track('pulse', gain=0.6, lpf=1600, rev=0.1)
    c.track('arp', gain=0.38, hpf=250, rev=0.35, dly=(0.75, 0.4, 0.3))
    c.track('lead', gain=0.6, hpf=200, rev=0.45, dly=(0.75, 0.3, 0.2))
    c.track('perc', gain=0.45, hpf=50, rev=0.15, ir='room')
    c.track('cdr', stem='combat', gain=0.9, rev=0.1, ir='room', comp=(-16, 3, 0.004, 0.1, 2))
    c.track('cbass', stem='combat', gain=0.7, duck=0.4, lpf=2500)
    c.track('cstr', stem='combat', gain=0.55, hpf=150, rev=0.35, duck=0.25)
    c.track('cbrass', stem='combat', gain=0.5, hpf=100, rev=0.4)
    for bar in range(32):
        name = chord_of(prog, bar)
        pad_bar(c, 'pad', name, bar, gain=0.32, cutoff=(500, 1200, 550))
        for e in range(8):
            nm = chord_of(prog, bar, e / 2)
            c.put('pulse', synthbass(bass_note(nm, 35), c.beats(0.4), 0.6 if e % 2 else 0.75, cutoff=600, drive=1.2, seed=e), c.t(bar, e / 2), 0.7)
        if bar >= 8:
            for s in range(16):
                nm = chord_of(prog, bar, s / 4)
                vs = voicing(nm, 66, 4)
                m = vs[[0, 1, 2, 3, 2, 1, 3, 2][s % 8]] + (12 if s in (6, 14) else 0)
                c.put('arp', pluck(m, c.beats(0.2), cutoff=2500, decay=0.25, seed=s), c.t(bar, s / 4), 0.5, p=-0.4 if s % 2 else 0.4)
        if bar >= 8 and bar < 31:
            for e in range(8):
                c.put('perc', hat(0.3 if e % 2 else 0.18, seed=bar * 8 + e), c.t(bar, e / 2), p=0.3)
        if bar >= 16 and bar < 31:
            c.put('perc', kick(0.55, tone=48, punch=100, decay=0.4), c.t(bar, 0))
            c.put('perc', rim(0.4, seed=bar), c.t(bar, 3))
        # combat
        for b in range(4):
            t = c.t(bar, b)
            c.put('cdr', kick(1.0, tone=46, punch=150, decay=0.32), t); c.hit('combat', t)
            if b in (1, 3):
                c.put('cdr', clap(0.8, seed=bar + b), t); c.put('cdr', snare(0.6, 0.18, seed=bar + b), t)
        for s in range(16):
            c.put('cdr', hat(0.5 if s % 4 == 2 else 0.25, open_=(s % 4 == 2), seed=bar * 16 + s), c.t(bar, s / 4), p=-0.3)
        if bar % 8 == 0:
            c.put('cdr', crash(0.9, seed=bar), c.t(bar))
        if bar % 8 == 7:
            c.put('cdr', swell(c.beats(4), 0.8, seed=bar), c.t(bar))
            for k, tn in enumerate((160, 130, 105, 85)):
                c.put('cdr', tom(0.9, tn, seed=k), c.t(bar, 3 + k * 0.25))
        for s in range(16):
            nm = chord_of(prog, bar, s / 4)
            r = bass_note(nm, 35)
            m = r + [0, 0, 12, 0, 0, 12, 0, 10][s % 8]
            if s % 4 != 3:
                c.put('cbass', synthbass(m, c.beats(0.2), 0.95, cutoff=1600, drive=3.0, seed=s), c.t(bar, s / 4), 0.6)
        for s in (0, 3, 6, 10, 12):
            nm = chord_of(prog, bar, s / 4)
            for m in voicing(nm, 59, 3):
                c.put('cstr', strings(m, c.beats(0.22), a=0.005, r=0.12, seed=s + m), c.t(bar, s / 4), 0.6)
        if bar % 2 == 0:
            for m in voicing(name, 50, 3):
                c.put('cbrass', brass(m, c.beats(0.6), 0.9, seed=m), c.t(bar), 0.6)
    theme(c, 'lead', trumpet, 71, 16, THEME_CALL, vel=0.55, mute=False)
    theme(c, 'lead', trumpet, 71, 18, THEME_ANSWER, vel=0.55, mute=False)
    theme(c, 'lead', trumpet, 71, 24, THEME_CALL, vel=0.6, mute=False)
    theme(c, 'lead', trumpet, 71, 26, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -2, 3.5)], vel=0.55, mute=False)
    return c


def walking_line(c, prog, bar, beat0, low=36):
    """Four walking-bass notes for a bar: root, chord tone, chord tone, chromatic approach to the next root."""
    name = chord_of(prog, bar)
    nxt = chord_of(prog, bar + 1)
    r = bass_note(name, low)
    ts = tones(name)
    a = near(ts[1], r + 4) if len(ts) > 1 else r + 4
    b = near(ts[2], r + 7) if len(ts) > 2 else r + 7
    target = bass_note(nxt, low)
    appr = target + (1 if c.rng.random() < 0.5 else -1)
    return [r, a, b, appr]


def underline():
    """The Underline and the Velvet Lock: a jazz club under the Glass slab. G minor swing, 104 BPM. Walking upright
    bass, brushes and ride, rootless piano comping, a muted trumpet on the theme; the combat layer turns it into a
    shout chorus: sticks, brass stabs and a baritone riff."""
    c = Cue('underline', 104, 32, swing=0.9, seed=51)
    prog = ['Am7b5', 'D7b9', 'Gm7', 'Gm7', 'Cm7', 'F7', 'BbM7', 'EbM7', 'Am7b5', 'D7b9', 'Gm7', 'Eb7', 'Am7b5', 'D7b9', 'Gm6', 'D7b9']
    c.track('bass', gain=0.9, lpf=1800, rev=0.12, ir='club')
    c.track('kit', gain=0.5, hpf=60, rev=0.2, ir='club')
    c.track('piano', gain=0.55, hpf=150, rev=0.3, ir='club', eq=((2500, -2, 0.8),))
    c.track('tpt', gain=0.75, hpf=250, rev=0.35, ir='club')
    c.track('pad', gain=0.35, hpf=150, lpf=2200, rev=0.5)
    c.track('ckit', stem='combat', gain=0.8, hpf=40, rev=0.15, ir='club', comp=(-16, 3, 0.004, 0.12, 2))
    c.track('cbrass', stem='combat', gain=0.6, hpf=120, rev=0.3, ir='club')
    c.track('cbari', stem='combat', gain=0.6, lpf=2500, rev=0.12, ir='club')
    for bar in range(32):
        name = chord_of(prog, bar)
        line = walking_line(c, prog, bar, 0, 36)
        for b, m in enumerate(line):
            c.put('bass', upright(m, c.beats(0.95), 0.85 if b == 0 else 0.7, seed=bar * 4 + b), c.t(bar, b))
        # brushes: a swish on each beat, a tap on 2 and 4; ride pattern
        for b in range(4):
            c.put('kit', brush(0.45, 0.3, seed=bar * 4 + b), c.t(bar, b), p=-0.2)
            c.put('kit', ride(0.45 if b % 2 else 0.35, seed=bar * 4 + b), c.t(bar, b), p=0.35)
            if b % 2 == 1:
                c.put('kit', ride(0.25, seed=bar * 4 + b + 99), c.t(bar, b + 0.5), p=0.35)
                c.put('kit', snare(0.18, 0.12, tone=200, seed=bar + b), c.t(bar, b))
        c.put('kit', kick(0.25, tone=55, punch=90, decay=0.25), c.t(bar, 0))
        # piano: rootless voicings, Charleston (1 and the and-of-2), sometimes anticipating the next bar
        vs = [m for m in voicing(name, 58, 5)[1:]]
        hits = [(0, 0.8), (1.5, 0.6)] if bar % 4 != 3 else [(0, 0.7), (2.5, 0.6), (3.5, 0.5)]
        for beat, v in hits:
            for m in vs:
                c.put('piano', piano(m, c.beats(0.45 if beat else 0.9), v * 0.7, detune=2, seed=bar + m), c.t(bar, beat), 0.45)
        if bar >= 16:
            for m in voicing(name, 60, 3):
                c.put('pad', strings(m, c.beats(3.8), a=0.8, r=1.0, bright=1600, seed=bar + m), c.t(bar), 0.35)
        # combat: sticks, shout-chorus brass, baritone riff
        for b in range(4):
            t = c.t(bar, b)
            c.put('ckit', ride(0.8, seed=bar * 4 + b), t, p=0.35)
            c.put('ckit', ride(0.55, seed=bar * 4 + b + 7), c.t(bar, b + 0.5), p=0.35)
            if b in (1, 3):
                c.put('ckit', snare(0.9, 0.2, seed=bar + b), t)
            if b in (0, 2) or (b == 3 and bar % 2):
                c.put('ckit', kick(0.85, tone=50, punch=120, decay=0.3), t); c.hit('combat', t)
            c.put('ckit', hat(0.4, seed=bar + b), t, p=-0.3)
        if bar % 4 == 3:
            for k, tn in enumerate((170, 140, 115, 90)):
                c.put('ckit', tom(0.8, tn, seed=k), c.t(bar, 2 + k * 0.5))
        if bar % 8 == 0:
            c.put('ckit', crash(0.9, seed=bar), c.t(bar))
        for beat in ((0, 2.5) if bar % 2 == 0 else (1.5, 3.5)):
            nm = chord_of(prog, bar if beat < 3.5 else bar + 1)
            for m in voicing(nm, 60, 4):
                c.put('cbrass', brass(m, c.beats(0.45), 0.95, seed=m), c.t(bar, beat), 0.55)
        r = bass_note(name, 40)
        for k, (beat, iv) in enumerate(((0, 0), (0.5, 0), (1.5, 3), (2, 5), (2.5, 6), (3, 7))):
            c.put('cbari', brass(r + iv, c.beats(0.35), 0.8, seed=k), c.t(bar, beat), 0.6)
    # melody: rests through the first eight bars, then the theme, an answer, and a freer second chorus
    G = 67
    theme(c, 'tpt', trumpet, G, 8, THEME_CALL, vel=0.7)
    theme(c, 'tpt', trumpet, G, 10, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -2, 3.5)], vel=0.65)
    theme(c, 'tpt', trumpet, G, 12, [(0, 3, 0.5), (0.5, 5, 0.5), (1, 7, 1), (2, 10, 1.5), (3.5, 12, 0.5), (4, 10, 1), (5, 7, 1), (6, 6, 2)], vel=0.7)
    theme(c, 'tpt', trumpet, G, 14, [(0, 7, 1.5), (1.5, 5, 0.5), (2, 3, 1), (3, 2, 1), (4, 0, 3.5)], vel=0.6)
    rng = np.random.default_rng(5)
    for bar in range(20, 28):
        name = chord_of(prog, bar)
        ts = tones(name)
        beat = 0.0
        while beat < 4:
            dur = [0.5, 0.5, 1.0, 1.5][rng.integers(0, 4)]
            if rng.random() < 0.2:
                beat += 0.5
                continue
            m = near(ts[rng.integers(0, len(ts))], 72)
            c.put('tpt', trumpet(m, c.beats(min(dur, 4 - beat)) * 0.9, vel=0.6, seed=bar), c.t(bar, beat), 0.8)
            beat += dur
    theme(c, 'tpt', trumpet, G, 28, THEME_CALL, vel=0.55)
    theme(c, 'tpt', trumpet, G, 30, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, 5, 3.5)], vel=0.5)
    return c


def longbell(m, d, seed=0):
    return bell(m, max(d, 3.0), 0.6, ratio=1.0, index=1.2, seed=seed)


def glass():
    """The Glass District: a cold Directorate tower city. E minor, 112 BPM. Glassy FM bell arpeggios through a
    ping-pong delay, high strings, a sterile reverb; the combat layer is cold techno: a hard kick, claps, rolling bass."""
    c = Cue('glass', 112, 32, seed=61)
    prog = ['Emadd9', 'CM7#11', 'Am9', [(0, 'B7sus'), (2, 'B7')]]
    c.track('bells', gain=0.45, hpf=400, rev=0.4, ir='plate', dly=(0.75, 0.45, 0.35))
    c.track('str', gain=0.5, hpf=300, rev=0.5, ir='plate')
    c.track('pad', gain=0.45, hpf=150, lpf=4000, rev=0.5, ir='plate')
    c.track('low', gain=0.7, lpf=250)
    c.track('tick', gain=0.35, hpf=3000, rev=0.2, ir='plate')
    c.track('lead', gain=0.55, hpf=400, rev=0.5, ir='plate', dly=(1.5, 0.35, 0.3))
    c.track('ckick', stem='combat', gain=0.9, comp=(-14, 4, 0.003, 0.08, 2))
    c.track('cperc', stem='combat', gain=0.6, hpf=200, rev=0.2, ir='plate')
    c.track('cbass', stem='combat', gain=0.7, duck=0.5, lpf=2000)
    c.track('cstab', stem='combat', gain=0.45, hpf=300, rev=0.35, ir='plate', dly=(0.75, 0.35, 0.25), duck=0.3)
    for bar in range(32):
        name = chord_of(prog, bar)
        pad_bar(c, 'pad', name, bar, low=52, gain=0.28, cutoff=(800, 2500, 900), kind='saw', voices=2)
        c.put('low', sub(bass_note(name, 28), c.beats(3.95), a=0.3, r=0.5), c.t(bar), 0.5)
        vs = voicing(name, 71, 4)
        for s in range(16):
            if bar < 4 and s % 2:
                continue
            nm = chord_of(prog, bar, s / 4)
            vs = voicing(nm, 71, 4)
            m = vs[[0, 2, 1, 3, 2, 0, 3, 1][s % 8]] + (12 if s in (7, 15) else 0)
            c.put('bells', bell(m, 1.6, 0.42 if s % 4 == 0 else 0.3, ratio=3.5, index=1.6, seed=s), c.t(bar, s / 4), 0.5, p=-0.5 + (s % 4) * 0.33)
        if bar >= 8:
            for m in voicing(name, 76, 2):
                c.put('str', strings(m, c.beats(3.9), a=1.0, r=1.4, bright=5000, seed=bar + m), c.t(bar), 0.4)
            for s in range(16):
                c.put('tick', hat(0.25 if s % 4 == 2 else 0.12, seed=bar * 16 + s), c.t(bar, s / 4), p=0.5 - (s % 2))
        for b in range(4):
            t = c.t(bar, b)
            c.put('ckick', kick(1.0, tone=44, punch=160, decay=0.3), t); c.hit('combat', t)
            if b in (1, 3):
                c.put('cperc', clap(0.9, seed=bar + b), t)
            c.put('cperc', hat(0.5, open_=True, seed=bar + b), c.t(bar, b + 0.5), p=0.3)
        for s in range(16):
            c.put('cperc', hat(0.3 if s % 2 else 0.18, seed=bar * 16 + s + 5), c.t(bar, s / 4), p=-0.3)
            if s % 4 != 0:
                nm = chord_of(prog, bar, s / 4)
                c.put('cbass', synthbass(bass_note(nm, 40), c.beats(0.2), 0.9, cutoff=1500, drive=2.5, seed=s), c.t(bar, s / 4), 0.6)
        if bar % 8 == 0:
            c.put('cperc', crash(0.8, seed=bar), c.t(bar))
        if bar % 8 == 7:
            c.put('cperc', swell(c.beats(4), 0.9, seed=bar), c.t(bar))
        for s in (2, 7, 10):
            nm = chord_of(prog, bar, s / 4)
            for m in voicing(nm, 64, 3):
                c.put('cstab', bell(m, 0.6, 0.6, ratio=2.0, index=4.0, seed=s), c.t(bar, s / 4), 0.5)
    theme(c, 'lead', longbell, 76, 16, THEME_CALL, gain=1.0)
    theme(c, 'lead', longbell, 76, 18, THEME_ANSWER, gain=1.0)
    theme(c, 'str', strings, 76, 24, THEME_CALL, gain=1.0, a=0.1, r=0.8, bright=5000)
    theme(c, 'str', strings, 76, 26, THEME_ANSWER, gain=1.0, a=0.1, r=0.8, bright=5000)
    return c


def spire():
    """The Spire and the Crown Chamber. C minor, 72 BPM. Choir pads, a tolling bell, low brass and the full theme on
    horns and choir; the combat layer is a double-time taiko ensemble, spiccato strings and brass."""
    c = Cue('spire', 72, 24, seed=71)
    prog = ['Cm', 'Ab', 'Fm', [(0, 'Gsus4'), (2, 'G')], 'Cm', 'Eb/Bb', 'Ab', 'G']
    c.track('choir', gain=0.6, hpf=120, rev=0.65, ir='cathedral')
    c.track('bell', gain=0.55, hpf=150, rev=0.6, ir='cathedral')
    c.track('brass', gain=0.55, hpf=60, rev=0.5, ir='cathedral')
    c.track('str', gain=0.5, hpf=80, rev=0.55, ir='cathedral')
    c.track('low', gain=0.7, lpf=300)
    c.track('drum', gain=0.6, hpf=30, rev=0.35, ir='cathedral')
    c.track('ctaiko', stem='combat', gain=0.9, hpf=30, rev=0.3, ir='hall', comp=(-14, 3, 0.005, 0.15, 2))
    c.track('cstr', stem='combat', gain=0.6, hpf=120, rev=0.35, ir='hall')
    c.track('cbrass', stem='combat', gain=0.55, hpf=80, rev=0.4, ir='hall')
    c.track('cchoir', stem='combat', gain=0.45, hpf=150, rev=0.5, ir='cathedral')
    for bar in range(24):
        name = chord_of(prog, bar)
        for m in voicing(name, 55, 4):
            c.put('choir', choir(m, c.beats(3.95), 'a', a=1.0, r=2.0, seed=bar + m), c.t(bar), 0.5)
        c.put('low', sub(bass_note(name, 24), c.beats(3.95), a=0.5, r=1.0), c.t(bar), 0.55)
        c.put('brass', brass(bass_note(name, 36), c.beats(3.8), 0.5, seed=bar), c.t(bar), 0.5)
        if bar % 2 == 0:
            c.put('bell', tubular(60, 7.0, 0.8), c.t(bar), 0.9, p=-0.2)
        if bar >= 8:
            c.put('drum', taiko(0.6 if bar % 4 else 0.85, seed=bar), c.t(bar), p=0.1)
            for m in voicing(name, 48, 3):
                c.put('str', strings(m, c.beats(3.9), a=0.7, r=1.5, bright=2000, seed=bar + m), c.t(bar), 0.45)
        # combat
        pat = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1]
        for s, on in enumerate(pat):
            if on:
                t = c.t(bar, s / 4)
                c.put('ctaiko', taiko(0.95 if s % 4 == 0 else 0.6, tone=58 + (s % 3) * 8, seed=bar * 16 + s), t, p=-0.3 + (s % 3) * 0.3)
                if s % 4 == 0:
                    c.hit('combat', t)
            if s % 2 == 0:
                c.put('ctaiko', rim(0.35, seed=s), c.t(bar, s / 4), p=0.5)
        if bar % 8 == 0:
            c.put('ctaiko', boom(0.9, seed=bar), c.t(bar))
        for s in range(8):
            nm = chord_of(prog, bar, s / 2)
            r = bass_note(nm, 48)
            for m in (r, r + 12):
                c.put('cstr', strings(m, c.beats(0.3), a=0.005, r=0.15, seed=s + m), c.t(bar, s / 2), 0.55)
        for beat in (0, 1.5, 3):
            for m in voicing(name, 48, 3):
                c.put('cbrass', brass(m, c.beats(0.5), 0.95, seed=m), c.t(bar, beat), 0.5)
        if bar % 2 == 0:
            for m in voicing(name, 60, 3):
                c.put('cchoir', choir(m, c.beats(1.8), 'o', a=0.05, r=0.8, seed=bar + m), c.t(bar), 0.6)
    theme(c, 'brass', brass, 60, 8, THEME_CALL, vel=0.75, gain=0.9)
    theme(c, 'brass', brass, 60, 10, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -1, 3.5)], vel=0.7, gain=0.9)
    theme(c, 'choir', choir, 72, 16, THEME_CALL, gain=0.9, vowel='o', a=0.15, r=0.8)
    theme(c, 'choir', choir, 72, 18, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, 7, 3.5)], gain=0.9, vowel='o', a=0.15, r=0.8)
    theme(c, 'str', strings, 72, 20, THEME_CALL, gain=0.9, a=0.08)
    theme(c, 'str', strings, 72, 22, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, 5, 3.5)], gain=0.9, a=0.08)
    return c


def duel():
    """Mara Voss: the duel in the Crown Chamber. B minor, 144 BPM, one stem. Driving drums and taiko, a string
    ostinato, choir, and the theme on full brass: the teacher's song turned against the student."""
    c = Cue('duel', 144, 40, seed=81)
    prog = ['Bm', 'G', 'D/F#', 'Em', 'Bm', 'G', 'Em', 'F#7']
    c.track('dr', gain=0.85, hpf=35, rev=0.15, ir='hall', comp=(-14, 3, 0.004, 0.1, 2))
    c.track('taiko', gain=0.7, hpf=30, rev=0.3, ir='hall')
    c.track('bass', gain=0.65, duck=0.35, lpf=2200)
    c.track('str', gain=0.55, hpf=120, rev=0.3, ir='hall', duck=0.2)
    c.track('choir', gain=0.5, hpf=150, rev=0.5, ir='cathedral')
    c.track('brass', gain=0.65, hpf=80, rev=0.4, ir='hall')
    for bar in range(40):
        name = chord_of(prog, bar)
        intro = bar < 4
        for b in range(4):
            t = c.t(bar, b)
            if not intro or b == 0:
                c.put('dr', kick(1.0, tone=46, punch=150, decay=0.3), t); c.hit('base', t)
            if b in (1, 3) and not intro:
                c.put('dr', snare(1.0, 0.22, seed=bar + b), t)
        if not intro:
            for s in range(8):
                c.put('dr', hat(0.45 if s % 2 else 0.3, seed=bar * 8 + s), c.t(bar, s / 2), p=0.3)
            if bar % 2:
                c.put('taiko', taiko(0.7, seed=bar), c.t(bar, 2.5), p=-0.3)
                c.put('taiko', taiko(0.8, tone=54, seed=bar + 1), c.t(bar, 3), p=0.3)
        if bar % 8 == 0:
            c.put('dr', crash(1.0, seed=bar), c.t(bar)); c.put('taiko', boom(0.9, seed=bar), c.t(bar))
        if bar % 8 == 7:
            for k, tn in enumerate((180, 150, 120, 95, 80, 70, 60, 55)):
                c.put('dr', tom(0.85, tn, seed=k), c.t(bar, 2 + k * 0.25))
        for e in range(8):
            nm = chord_of(prog, bar, e / 2)
            c.put('bass', synthbass(bass_note(nm, 35) + (12 if e % 4 == 3 else 0), c.beats(0.4), 0.95, cutoff=1400, drive=2.5, seed=e), c.t(bar, e / 2), 0.6)
        for s in range(16):
            nm = chord_of(prog, bar, s / 4)
            r = bass_note(nm, 54)
            m = r + [0, 7, 12, 7, 0, 7, 15, 7][s % 8] * (1 if s % 8 != 6 else 1)
            c.put('str', strings(m, c.beats(0.2), a=0.004, r=0.1, seed=s), c.t(bar, s / 4), 0.5, p=-0.3 if s % 2 else 0.3)
        for m in voicing(name, 55, 3):
            c.put('choir', choir(m, c.beats(3.9), 'a', a=0.5, r=1.0, seed=bar + m), c.t(bar), 0.5)
    for bar in (8, 24):
        theme(c, 'brass', brass, 59, bar, [(b * 2, iv, d * 2) for b, iv, d in THEME_CALL[:4]] , vel=0.95)
        theme(c, 'brass', brass, 59, bar + 2, [(0, 5, 7)], vel=0.95)
        theme(c, 'brass', brass, 59, bar + 4, [(b * 2, iv, d * 2) for b, iv, d in THEME_ANSWER[:4]], vel=0.9)
        theme(c, 'brass', brass, 59, bar + 6, [(0, -1, 7)], vel=0.9)
    for bar in (16, 32):
        theme(c, 'brass', trumpet, 71, bar, [(b * 2, iv, d * 2) for b, iv, d in THEME_CALL[:4]], vel=0.85, mute=False)
        theme(c, 'brass', trumpet, 71, bar + 2, [(0, 5, 7)], vel=0.85, mute=False)
    return c


def reveal():
    """The finale reveal sting (8 s): a low hit, a choir cluster, the tolling bell and a string swell."""
    c = Cue('reveal', 60, 2, loop=False, seed=91)
    c.track('hit', gain=0.9, rev=0.4, ir='cathedral')
    c.track('choir', gain=0.6, hpf=120, rev=0.7, ir='cathedral')
    c.track('str', gain=0.55, hpf=80, rev=0.6, ir='cathedral')
    c.put('hit', boom(1.0), 0)
    c.put('hit', tubular(60, 8.0, 1.0), 0.05)
    for m in (55, 58, 60, 62, 63):
        c.put('choir', choir(m, 4.5, 'a', a=0.4, r=2.5, seed=m), 0.1, 0.5)
    for m in (36, 48, 55, 63):
        c.put('str', strings(m, 5.0, a=2.5, r=2.0, seed=m), 0.0, 0.5)
    return c


def ending_a():
    """Ending A, Guardian: an orchestral theme in a major key, slightly too clean. A major, 66 BPM."""
    c = Cue('ending-a', 66, 24, loop=False, seed=101)
    prog = ['A', 'F#m', 'D', 'E', 'A', 'C#m', 'D', [(0, 'Esus4'), (2, 'E')], 'F#m', 'D', 'A', 'E', 'D', 'A/C#', 'Bm7', [(0, 'Esus4'), (2, 'E')],
            'A', 'F#m', 'D', 'E', 'D', 'E', 'A', 'A']
    c.track('str', gain=0.6, hpf=70, rev=0.55)
    c.track('brass', gain=0.5, hpf=70, rev=0.5)
    c.track('bells', gain=0.4, hpf=300, rev=0.6)
    c.track('choir', gain=0.4, hpf=150, rev=0.6, ir='cathedral')
    c.track('low', gain=0.7, lpf=300)
    c.track('timp', gain=0.5, rev=0.4)
    major_call = [(0, 0, 1), (1, 4, 1), (2, 7, 1.5), (3.5, 9, 0.5), (4, 4, 3.5)]
    major_ans = [(0, 2, 1), (1, 4, 1), (2, 7, 1), (3, 11, 1), (4, 12, 3.5)]
    for bar in range(24):
        name = chord_of(prog, bar)
        for m in voicing(name, 52, 4):
            c.put('str', strings(m, c.beats(3.9), a=0.6, r=1.6, seed=bar + m), c.t(bar), 0.4)
        c.put('low', sub(bass_note(name, 33), c.beats(3.9), a=0.3, r=0.8), c.t(bar), 0.45)
        if bar >= 8:
            for m in voicing(name, 55, 3):
                c.put('choir', choir(m, c.beats(3.9), 'o', seed=bar + m), c.t(bar), 0.45)
        if bar % 4 == 0:
            c.put('timp', taiko(0.5, tone=55, seed=bar), c.t(bar))
            c.put('bells', tubular(69, 6.0, 0.5), c.t(bar), 0.8)
        if bar >= 16:
            for m in voicing(name, 48, 3):
                c.put('brass', brass(m, c.beats(3.6), 0.6, seed=bar + m), c.t(bar), 0.4)
    for bar, ph in ((4, major_call), (6, major_ans), (12, major_call), (14, [(0, 2, 1), (1, 4, 1), (2, 7, 1), (3, 9, 1), (4, 7, 3.5)]), (16, major_call), (18, major_ans)):
        theme(c, 'str', strings, 69, bar, ph, gain=0.9, a=0.08, r=0.7)
        if bar >= 12:
            theme(c, 'brass', brass, 57, bar, ph, vel=0.75, gain=0.7)
    for m in voicing('A', 57, 4):
        c.put('bells', bell(m + 12, 5.0, 0.5, ratio=1.0, index=1.0), c.t(22), 0.6)
    return c


def ending_b():
    """Ending B, Sovereign: the Velvet Lock in crimson. A slow jazz ballad in D minor, 63 BPM: piano, upright bass,
    brushes and the theme on muted trumpet, ending on a question."""
    c = Cue('ending-b', 63, 22, loop=False, swing=0.6, seed=111)
    prog = ['Dm9', 'Gm7', 'Em7b5', 'A7b9', 'Dm9', 'Bb7', 'Em7b5', 'A7b9',
            'Gm7', 'C7', 'FM7', 'BbM7', 'Em7b5', 'A7b9', 'Dm9', 'Dm9', 'Gm7', 'A7b9', 'Dm9', 'Gm6', 'Dm9', 'Dm9']
    c.track('piano', gain=0.65, hpf=90, rev=0.35, ir='club')
    c.track('bass', gain=0.85, lpf=1500, rev=0.12, ir='club')
    c.track('kit', gain=0.4, hpf=80, rev=0.25, ir='club')
    c.track('tpt', gain=0.8, hpf=250, rev=0.45, ir='club')
    c.track('str', gain=0.35, hpf=120, lpf=2000, rev=0.5)
    for bar in range(22):
        name = chord_of(prog, bar)
        for b, v in ((0, 0.6), (2, 0.45)):
            for m in voicing(name, 55, 5):
                c.put('piano', piano(m, c.beats(1.9), v, detune=2.5, seed=bar + m + b), c.t(bar, b), 0.4)
        c.put('bass', upright(bass_note(name, 36), c.beats(1.9), 0.8, seed=bar), c.t(bar))
        c.put('bass', upright(bass_note(name, 36) + 7, c.beats(1.9), 0.6, seed=bar + 9), c.t(bar, 2))
        if 2 <= bar < 20:
            for b in range(4):
                c.put('kit', brush(0.35, 0.4, seed=bar * 4 + b), c.t(bar, b), p=-0.2)
            c.put('kit', snare(0.12, 0.1, tone=200, seed=bar), c.t(bar, 3))
        if bar >= 8:
            for m in voicing(name, 60, 3):
                c.put('str', strings(m, c.beats(3.9), a=1.0, r=1.5, bright=1600, seed=bar + m), c.t(bar), 0.4)
    D = 62
    theme(c, 'tpt', trumpet, D + 12, 4, THEME_CALL, vel=0.55)
    theme(c, 'tpt', trumpet, D + 12, 6, THEME_ANSWER, vel=0.5)
    theme(c, 'tpt', trumpet, D + 12, 12, THEME_CALL, vel=0.6)
    theme(c, 'tpt', trumpet, D + 12, 14, [(0, 5, 1), (1, 3, 1), (2, 2, 1), (3, 0, 1), (4, -2, 3.5)], vel=0.55)
    theme(c, 'tpt', trumpet, D + 12, 18, [(0, 0, 1), (1, 3, 1), (2, 7, 2), (4, 10, 1), (5, 5, 6)], vel=0.45)
    return c


def ending_c():
    """Ending C, Free City: dawn on the Sel footbridge. The theme begins in D minor on the reed and piano, then turns
    to F major as the strings come in; it ends on an open chord, three lights."""
    c = Cue('ending-c', 76, 28, loop=False, seed=121)
    prog = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C', 'F', 'F',
            'Dm', 'Bb', 'F', 'C/E', 'Dm', 'Bb', 'Gm7', 'C', 'Bb', 'C', 'Fsus2', 'Fsus2']
    c.track('piano', gain=0.6, hpf=90, rev=0.4, ir='hall')
    c.track('reed', gain=0.55, hpf=200, rev=0.45, ir='hall')
    c.track('str', gain=0.55, hpf=80, rev=0.55)
    c.track('low', gain=0.6, lpf=300)
    c.track('bells', gain=0.4, hpf=300, rev=0.6)
    for bar in range(28):
        name = chord_of(prog, bar)
        vs = voicing(name, 55, 4)
        for k, m in enumerate([vs[0] - 12, vs[1], vs[2], vs[3], vs[2], vs[1], vs[2], vs[3]]):
            c.put('piano', piano(m, c.beats(0.9), 0.45 if k % 2 else 0.55, seed=bar * 8 + k), c.t(bar, k / 2), 0.45)
        c.put('low', sub(bass_note(name, 33), c.beats(3.9), a=0.3, r=0.8), c.t(bar), 0.4)
        if bar >= 8:
            for m in voicing(name, 55, 3):
                c.put('str', strings(m, c.beats(3.9), a=0.8, r=1.6, seed=bar + m), c.t(bar), 0.45)
    theme(c, 'reed', reed, 62, 4, THEME_CALL)
    theme(c, 'reed', reed, 62, 6, THEME_ANSWER)
    maj = [(0, 0, 1), (1, 4, 1), (2, 7, 1.5), (3.5, 9, 0.5), (4, 7, 3.5)]
    theme(c, 'str', strings, 65, 10, maj, gain=0.9, a=0.08, r=0.8)
    theme(c, 'reed', reed, 65, 12, [(0, 2, 1), (1, 4, 1), (2, 7, 1), (3, 9, 1), (4, 12, 3.5)])
    theme(c, 'str', strings, 62, 16, THEME_CALL, gain=0.9, a=0.08, r=0.8)
    theme(c, 'reed', reed, 65, 18, maj)
    theme(c, 'reed', reed, 65, 22, [(0, 7, 1), (1, 9, 1), (2, 12, 1.5), (3.5, 14, 0.5), (4, 12, 7)])
    for k, m in enumerate((65, 72, 79)):
        c.put('bells', bell(m + 12, 6.0, 0.45, ratio=1.0, index=0.8), c.t(26, k * 0.6), 0.6, p=-0.5 + 0.5 * k)
    return c


CUES = {'title': title, 'underscore': underscore, 'rooftops': rooftops, 'old-veyra': old_veyra, 'underline': underline,
        'glass': glass, 'spire': spire, 'duel': duel, 'reveal': reveal, 'ending-a': ending_a, 'ending-b': ending_b, 'ending-c': ending_c}


def main(argv):
    names = argv or list(CUES)
    manifest = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {'_note': '', 'cues': {}}
    manifest['_note'] = ('Composed as code and rendered offline by tools/music/compose.py (numpy synthesis, no samples, no service). '
                         'loop: the file is a seamless loop of exactly `samples` samples at 44.1 kHz; stems of one cue share its clock.')
    for nm in names:
        cue = CUES[nm]()
        stems = cue.render()
        mastered, loud = master(stems)
        files = write(cue, mastered)
        manifest['cues'][cue.name] = {'bpm': cue.bpm, 'bars': cue.bars, 'loop': cue.loop, 'seconds': round(mastered['base'].shape[1] / SR, 3),
                                      'samples': int(mastered['base'].shape[1]), 'stems': files}
        print(f'[music] {cue.name}: {cue.bars} bars @ {cue.bpm} bpm, {mastered["base"].shape[1] / SR:.1f} s, raw {loud:.1f} LUFS → '
              + ', '.join(f'{k} {v["lufs"]} LUFS / {v["peak_db"]} dBFS / {v["bytes"] // 1024} KB' for k, v in files.items()))
    json.dump(manifest, open(MANIFEST, 'w'), indent=1)
    open(MANIFEST, 'a').write('\n')


if __name__ == '__main__':
    main(sys.argv[1:])
