"""Offline synthesis kit for the CROWNFALL score (tools/music/compose.py). Build time only; src/ never imports it.

Everything here is plain DSP on numpy arrays at 44.1 kHz: band-limited wavetable oscillators, FM, Karplus-Strong
plucks, formant voices, synthesised drums, and the mix effects (filters, ping-pong delay, convolution reverb from a
generated impulse, sidechain, glue compression, a look-ahead limiter). No samples, no third-party sound.
"""
import numpy as np
import scipy.signal as ss

SR = 44100
TAB = 4096
_tables: dict = {}


def mtof(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=float) - 69.0) / 12.0)


def secs(n):
    return int(round(n * SR))


# ── oscillators ─────────────────────────────────────────────────────────────────────────────────────────────────────
def _table(kind, nh):
    key = (kind, nh)
    if key in _tables:
        return _tables[key]
    ph = np.arange(TAB) / TAB * 2 * np.pi
    k = np.arange(1, nh + 1)
    if kind == 'saw':
        amp = 1.0 / k
    elif kind == 'square':
        amp = np.where(k % 2 == 1, 1.0 / k, 0.0)
    elif kind == 'tri':
        amp = np.where(k % 2 == 1, ((-1.0) ** ((k - 1) // 2)) / (k * k), 0.0)
    else:
        raise ValueError(kind)
    w = np.sin(np.outer(ph, k)) @ amp
    w /= np.max(np.abs(w))
    w = np.append(w, w[0])
    _tables[key] = w
    return w


def osc(kind, freq, n, phase=None, cents=None, seed=0):
    """Band-limited oscillator. freq: Hz scalar or per-sample array; cents: per-sample detune (vibrato)."""
    f = np.full(n, float(freq)) if np.isscalar(freq) else np.asarray(freq, dtype=float)[:n]
    if cents is not None:
        f = f * 2.0 ** (np.asarray(cents)[:n] / 1200.0)
    if kind == 'sine':
        p0 = np.random.default_rng(seed).random() if phase is None else phase
        return np.sin(2 * np.pi * (p0 + np.cumsum(f) / SR))
    nh = int(max(1, min(80, 10000.0 / max(1.0, float(np.max(f))))))
    tab = _table(kind, nh)
    p0 = np.random.default_rng(seed).random() if phase is None else phase
    ph = (p0 + np.cumsum(f) / SR) % 1.0
    idx = ph * TAB
    i0 = idx.astype(np.int64)
    fr = idx - i0
    return tab[i0] * (1 - fr) + tab[i0 + 1] * fr


def noise(n, seed=0):
    return np.random.default_rng(seed).standard_normal(n)


def vibrato(n, rate=5.5, depth=10.0, delay=0.25, seed=0):
    t = np.arange(n) / SR
    ramp = np.clip((t - delay) / 0.4, 0, 1)
    ph = np.random.default_rng(seed).random() * 2 * np.pi
    return depth * ramp * np.sin(2 * np.pi * rate * t + ph)


# ── envelopes ───────────────────────────────────────────────────────────────────────────────────────────────────────
def adsr(dur, a=0.01, d=0.2, s=0.7, r=0.3, curve=4.0):
    """Gate length `dur` s plus release `r`. Linear attack, exponential decay/release."""
    n_on = max(1, secs(dur))
    n_r = max(1, secs(r))
    t = np.arange(n_on) / SR
    att = np.clip(t / max(a, 1e-4), 0, 1)
    dec = s + (1 - s) * np.exp(-np.maximum(t - a, 0) * curve / max(d, 1e-4))
    on = np.where(t < a, att, dec)
    lvl = on[-1]
    rel = lvl * np.exp(-np.arange(n_r) / SR * 6.9 / r)
    return np.concatenate([on, rel])


def perc(dur, decay):
    t = np.arange(secs(dur)) / SR
    return np.exp(-t * 6.9 / decay)


# ── filters ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def _sos(kind, fc, order=2):
    fc = np.clip(np.asarray(fc, dtype=float), 10, SR / 2 * 0.95)
    if kind == 'bp':
        return ss.butter(order, [fc[0] / (SR / 2), fc[1] / (SR / 2)], btype='band', output='sos')
    return ss.butter(order, float(fc) / (SR / 2), btype={'lp': 'low', 'hp': 'high'}[kind], output='sos')


def lp(x, fc, order=2):
    return ss.sosfilt(_sos('lp', fc, order), x, axis=-1)


def hp(x, fc, order=2):
    return ss.sosfilt(_sos('hp', fc, order), x, axis=-1)


def bp(x, lo, hi, order=2):
    return ss.sosfilt(_sos('bp', [lo, hi], order), x, axis=-1)


def peak(x, fc, gain_db, q=1.0):
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]
    a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return ss.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def shelf(x, fc, gain_db, high=True):
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / 2 * np.sqrt(2)
    c = np.cos(w)
    if high:
        b = [A * ((A + 1) + (A - 1) * c + 2 * np.sqrt(A) * al), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - 2 * np.sqrt(A) * al)]
        a = [(A + 1) - (A - 1) * c + 2 * np.sqrt(A) * al, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - 2 * np.sqrt(A) * al]
    else:
        b = [A * ((A + 1) - (A - 1) * c + 2 * np.sqrt(A) * al), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - 2 * np.sqrt(A) * al)]
        a = [(A + 1) + (A - 1) * c + 2 * np.sqrt(A) * al, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - 2 * np.sqrt(A) * al]
    return ss.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def lp_sweep(x, fcs, q=0.75, block=256):
    """Resonant low-pass whose cutoff follows the per-sample array `fcs` (RBJ biquad, updated per block)."""
    y = np.empty_like(x)
    zi = np.zeros(2)
    for s0 in range(0, len(x), block):
        fc = float(np.clip(fcs[min(s0, len(fcs) - 1)], 20, SR * 0.45))
        w = 2 * np.pi * fc / SR
        al = np.sin(w) / (2 * q)
        c = np.cos(w)
        b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / (1 + al)
        a = np.array([1, -2 * c / (1 + al), (1 - al) / (1 + al)])
        seg = x[s0:s0 + block]
        y[s0:s0 + block], zi = ss.lfilter(b, a, seg, zi=zi)
    return y


# ── stereo helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
def pan(x, p=0.0):
    """Mono → stereo, equal power; p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def width(st, w):
    m = (st[0] + st[1]) / 2
    s = (st[0] - st[1]) / 2 * w
    return np.stack([m + s, m - s])


def sat(x, drive=1.0):
    return np.tanh(x * drive) / np.tanh(drive)


# ── instruments (mono unless noted; caller pans) ────────────────────────────────────────────────────────────────────
def supersaw(m, dur, voices=5, spread=14, a=1.2, r=2.0, cutoff=(500, 1400, 600), seed=0, kind='saw'):
    env = adsr(dur, a=a, d=1.0, s=0.9, r=r)
    n = len(env)
    out = np.zeros((2, n))
    rng = np.random.default_rng(seed)
    for v in range(voices):
        det = (v - (voices - 1) / 2) / max(1, (voices - 1) / 2) * spread
        drift = det + 3 * np.sin(2 * np.pi * (0.1 + 0.2 * rng.random()) * np.arange(n) / SR + rng.random() * 6)
        x = osc(kind, mtof(m), n, cents=drift, seed=seed * 31 + v)
        out += pan(x, (v / max(1, voices - 1)) * 1.6 - 0.8 if voices > 1 else 0)
    t = np.linspace(0, 1, n)
    c0, c1, c2 = cutoff
    fcs = np.where(t < 0.5, c0 + (c1 - c0) * (t / 0.5), c1 + (c2 - c1) * ((t - 0.5) / 0.5))
    out = np.stack([lp_sweep(out[0], fcs), lp_sweep(out[1], fcs)])
    return out * env / voices


def strings(m, dur, a=0.5, r=1.2, bright=2600, seed=0):
    env = adsr(dur, a=a, d=0.6, s=0.85, r=r)
    n = len(env)
    out = np.zeros((2, n))
    for v in range(4):
        vib = vibrato(n, rate=5.2 + 0.4 * v, depth=9, delay=0.15, seed=seed + v) + (v - 1.5) * 5
        x = osc('saw', mtof(m), n, cents=vib, seed=seed * 7 + v)
        out += pan(x, -0.6 + 0.4 * v)
    out = lp(out, bright)
    out = peak(out, 1200, -3, 0.7)
    return out * env / 4


def epiano(m, dur, vel=0.8, seed=0):
    """FM electric piano: 1:1 modulator with a decaying index, a 14:1 tine click, slow tremolo."""
    f = float(mtof(m))
    n = secs(dur + 1.6)
    t = np.arange(n) / SR
    idx = (1.6 * vel + 0.4) * np.exp(-t * 2.2)
    mod = np.sin(2 * np.pi * f * t)
    car = np.sin(2 * np.pi * f * t + idx * mod)
    tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 60) * 0.15 * vel
    amp = np.exp(-t * (1.0 + f / 900)) * np.clip(t / 0.003, 0, 1)
    gate = np.ones(n)
    off = secs(dur)
    gate[off:] = np.exp(-np.arange(n - off) / SR * 8)
    return (car * amp + tine) * gate * vel


def piano(m, dur, vel=0.8, detune=4.0, seed=0):
    """A slightly detuned upright: inharmonic partials, two strings per note, hammer thump."""
    f0 = float(mtof(m))
    n = secs(dur + 2.5)
    t = np.arange(n) / SR
    x = np.zeros(n)
    B = 0.0004
    rng = np.random.default_rng(seed)
    for k in range(1, 14):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > 9000:
            break
        a = (vel ** (1 + k * 0.15)) / k ** 1.1
        dec = (2.5 + f0 / 200) * (1 + 0.35 * k)
        for s, dc in ((0, 0), (1, detune + rng.random() * 1.5)):
            ph = rng.random() * 6.28
            x += a * np.sin(2 * np.pi * fk * 2 ** (dc / 1200) * t + ph) * np.exp(-t * dec * (1 if s == 0 else 1.15)) * 0.5
    x += lp(noise(n, seed), 1200) * np.exp(-t * 40) * 0.05 * vel
    gate = np.ones(n)
    off = secs(dur)
    gate[off:] = np.exp(-np.arange(n - off) / SR * 6)
    return x * gate * np.clip(t / 0.002, 0, 1)


def reed(m, dur, a=0.08, r=0.25, seed=0):
    """Accordion-like reed: two square reeds tuned a little apart (musette), nasal band, bellows swell."""
    env = adsr(dur, a=a, d=0.3, s=0.85, r=r)
    n = len(env)
    x = osc('square', mtof(m), n, cents=np.full(n, -6.0), seed=seed) + osc('saw', mtof(m), n, cents=np.full(n, 7.0), seed=seed + 1) * 0.7
    x = bp(x, 300, 3800)
    x = peak(x, 1500, 5, 1.2)
    bellows = 1 + 0.08 * np.sin(2 * np.pi * 0.7 * np.arange(n) / SR)
    return x * env * bellows * 0.5


def trumpet(m, dur, mute=True, vel=0.8, seed=0):
    """Brass lead with a filter that opens on the attack, delayed vibrato and breath; `mute` = harmon-like nasal band."""
    env = adsr(dur, a=0.04, d=0.25, s=0.75, r=0.18)
    n = len(env)
    vib = vibrato(n, rate=5.4, depth=14, delay=0.35, seed=seed)
    scoop = -40 * np.exp(-np.arange(n) / SR * 30)
    x = osc('saw', mtof(m), n, cents=vib + scoop, seed=seed)
    t = np.arange(n) / SR
    fcs = 700 + 2600 * vel * np.exp(-t * 3) + 900 * vel
    x = lp_sweep(x, fcs, q=1.1)
    x += bp(noise(n, seed + 9), 1200, 4000) * 0.04 * env
    if mute:
        x = bp(x, 700, 3200)
        x = peak(x, 1700, 9, 2.0)
        x = peak(x, 600, -8, 1.0)
    return sat(x * env * 1.4, 1.5) * 0.6


def clarinet(m, dur, seed=0):
    env = adsr(dur, a=0.06, d=0.2, s=0.85, r=0.2)
    n = len(env)
    x = osc('square', mtof(m), n, cents=vibrato(n, 5.0, 8, 0.4, seed), seed=seed)
    x = lp(x, 2200)
    x += bp(noise(n, seed), 1500, 5000) * 0.03
    return x * env * 0.55


def upright(m, dur, vel=0.8, seed=0):
    """Plucked upright bass: Karplus-Strong string, low-passed, with a finger thump."""
    f = float(mtof(m))
    N = int(SR / f)
    n = secs(min(dur, 2.0) + 0.6)
    exc = np.zeros(n)
    burst = lp(noise(N, seed), 900 + 1500 * vel)
    exc[:N] = burst
    g = 0.996
    a = np.zeros(N + 2)
    a[0] = 1
    a[N] -= g * 0.5
    a[N + 1] -= g * 0.5
    y = ss.lfilter([1.0], a, exc)
    y = lp(y, 1400)
    t = np.arange(n) / SR
    y += np.sin(2 * np.pi * f * t) * np.exp(-t * 3.5) * 0.6
    gate = np.ones(n)
    off = secs(dur)
    gate[off:] = np.exp(-np.arange(n - off) / SR * 14)
    y = y * gate
    return y / (np.max(np.abs(y)) + 1e-9) * vel


def synthbass(m, dur, vel=0.9, cutoff=900, seed=0, drive=2.0):
    env = adsr(dur, a=0.004, d=0.18, s=0.6, r=0.06)
    n = len(env)
    x = osc('saw', mtof(m), n, seed=seed) * 0.7 + osc('square', mtof(m), n, cents=np.full(n, -5.0), seed=seed + 1) * 0.45
    t = np.arange(n) / SR
    x = lp_sweep(x, 120 + cutoff * vel * np.exp(-t * 9) + 80, q=1.4)
    return sat(x * env * 1.2, drive) * 0.7


def sub(m, dur, a=0.01, r=0.15):
    env = adsr(dur, a=a, d=0.3, s=0.95, r=r)
    n = len(env)
    f = mtof(m)
    x = osc('sine', f, n, phase=0) + 0.12 * osc('sine', f * 2, n, phase=0)
    return x * env


def bell(m, dur=4.0, vel=0.7, ratio=3.5, index=2.2, seed=0):
    """Glassy FM bell: inharmonic modulator ratio, index decaying faster than the tone."""
    f = float(mtof(m))
    n = secs(dur)
    t = np.arange(n) / SR
    idx = index * np.exp(-t * 2.5)
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * ratio * t))
    amp = np.exp(-t * (1.2 + f / 2500)) * np.clip(t / 0.002, 0, 1)
    return x * amp * vel


def tubular(m, dur=6.0, vel=0.8):
    """A tolling bell: additive minor-third partial set with long decay."""
    f = float(mtof(m))
    n = secs(dur)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for r_, a_, d_ in ((0.5, 0.6, 0.3), (1.0, 1.0, 0.45), (1.19, 0.5, 0.6), (1.5, 0.45, 0.7), (2.0, 0.5, 0.9), (2.52, 0.3, 1.2), (3.0, 0.2, 1.6), (4.07, 0.12, 2.2)):
        x += a_ * np.sin(2 * np.pi * f * r_ * t) * np.exp(-t * d_)
    return x * np.clip(t / 0.002, 0, 1) * vel * 0.35


FORMANTS = {'a': ((750, 1.0), (1150, 0.55), (2700, 0.25)), 'o': ((450, 1.0), (800, 0.5), (2830, 0.12)), 'u': ((330, 1.0), (700, 0.35), (2400, 0.08))}


def choir(m, dur, vowel='a', a=1.2, r=1.8, voices=5, seed=0):
    env = adsr(dur, a=a, d=1.0, s=0.9, r=r)
    n = len(env)
    out = np.zeros((2, n))
    for v in range(voices):
        vib = vibrato(n, 5.0 + 0.3 * v, 18, 0.2, seed + v) + (v - voices / 2) * 6
        x = osc('saw', mtof(m), n, cents=vib, seed=seed * 13 + v)
        y = np.zeros(n)
        for fc, g in FORMANTS[vowel]:
            y += bp(x, fc * 0.88, fc * 1.12) * g
        y += bp(noise(n, seed + v), 2000, 6000) * 0.02
        out += pan(y, -0.7 + 1.4 * v / max(1, voices - 1))
    return out * env / voices * 2.2


def brass(m, dur, vel=0.85, seed=0):
    """Section brass: three detuned saws through a swelling low-pass (stabs and swells)."""
    env = adsr(dur, a=0.03, d=0.3, s=0.7, r=0.2)
    n = len(env)
    x = sum(osc('saw', mtof(m), n, cents=np.full(n, d) + vibrato(n, 5, 6, 0.3, seed + i), seed=seed + i) for i, d in enumerate((-8, 0, 7)))
    t = np.arange(n) / SR
    x = lp_sweep(x, 400 + 3000 * vel * (1 - np.exp(-t * 18)) * np.exp(-t * 1.5) + 600, q=0.9)
    return sat(x * env * 0.6, 1.8) * 0.55


def pluck(m, dur, cutoff=3000, decay=0.35, seed=0, kind='saw'):
    n = secs(dur + decay)
    t = np.arange(n) / SR
    x = osc(kind, mtof(m), n, seed=seed)
    x = lp_sweep(x, 200 + cutoff * np.exp(-t * 12), q=1.2)
    return x * np.exp(-t * 6.9 / decay) * np.clip(t / 0.002, 0, 1)


# ── drums (mono) ────────────────────────────────────────────────────────────────────────────────────────────────────
def kick(vel=1.0, tone=52, punch=130, decay=0.42, seed=0):
    n = secs(decay + 0.05)
    t = np.arange(n) / SR
    f = tone + (punch - tone) * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.9 / decay)
    x += hp(noise(n, seed), 2500) * np.exp(-t * 400) * 0.25
    return sat(x * 1.3, 1.6) * vel


def snare(vel=1.0, decay=0.2, tone=185, seed=0):
    n = secs(decay + 0.05)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t * 30)
    wires = bp(noise(n, seed), 1200, 9000) * np.exp(-t * 6.9 / decay)
    return (body * 0.6 + wires) * vel * 0.8


def rim(vel=1.0, seed=0):
    n = secs(0.06)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 1700 * t) * np.exp(-t * 90) + bp(noise(n, seed), 2000, 6000) * np.exp(-t * 120) * 0.6
    return x * vel * 0.6


def clap(vel=1.0, seed=0):
    n = secs(0.35)
    t = np.arange(n) / SR
    nz = bp(noise(n, seed), 900, 5000)
    env = np.zeros(n)
    for k, o in enumerate((0, 0.011, 0.023)):
        i = secs(o)
        env[i:] += np.exp(-(t[: n - i]) * 180) * (0.8 if k < 2 else 1)
    env += np.exp(-np.maximum(t - 0.025, 0) * 14) * (t > 0.025) * 0.5
    return nz * env * vel * 0.7


def hat(vel=1.0, open_=False, seed=0):
    d = 0.32 if open_ else 0.045
    n = secs(d + 0.02)
    t = np.arange(n) / SR
    metal = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (205.3, 304.4, 369.6, 522.7, 540.0, 800.0))
    x = hp(metal * 0.3 + noise(n, seed) * 0.6, 7000)
    return x * np.exp(-t * 6.9 / d) * vel * 0.35


def ride(vel=1.0, seed=0):
    n = secs(1.4)
    t = np.arange(n) / SR
    metal = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((3200, 4140, 5170, 6420, 7380, 9010)))
    x = bp(metal * 0.25 + noise(n, seed) * 0.3, 3000, 12000)
    ping = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 18) * 0.2
    return (x * np.exp(-t * 3.2) + ping) * vel * 0.3


def brush(vel=1.0, sweep=0.22, seed=0):
    n = secs(sweep + 0.1)
    t = np.arange(n) / SR
    env = np.clip(t / 0.012, 0, 1) * np.exp(-t * 6.9 / sweep)
    return bp(noise(n, seed), 2500, 9000) * env * vel * 0.45


def tom(vel=1.0, tone=110, seed=0):
    n = secs(0.6)
    t = np.arange(n) / SR
    f = tone * (1 + 0.6 * np.exp(-t * 20))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + lp(noise(n, seed), 2000) * np.exp(-t * 40) * 0.3
    return sat(x, 1.3) * vel * 0.8


def taiko(vel=1.0, tone=62, seed=0):
    n = secs(1.3)
    t = np.arange(n) / SR
    f = tone * (1 + 0.5 * np.exp(-t * 14))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.6)
    x += lp(noise(n, seed), 900) * np.exp(-t * 18) * 0.6
    x += bp(noise(n, seed + 1), 1500, 5000) * np.exp(-t * 90) * 0.25
    return sat(x * 1.2, 1.4) * vel


def crash(vel=1.0, seed=0):
    n = secs(3.0)
    t = np.arange(n) / SR
    x = hp(noise(n, seed), 4000) * np.exp(-t * 1.4) + bp(noise(n, seed + 1), 2500, 7000) * np.exp(-t * 3) * 0.5
    return x * vel * 0.3


def swell(dur, vel=1.0, seed=0):
    """Reverse-cymbal riser into the downbeat."""
    n = secs(dur)
    t = np.arange(n) / SR
    x = hp(noise(n, seed), 3000) * (t / dur) ** 3
    return x * vel * 0.3


def boom(vel=1.0, seed=0):
    """Cinematic low hit: sub drop plus a distant rumble."""
    n = secs(4.0)
    t = np.arange(n) / SR
    f = 32 + 50 * np.exp(-t * 6)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.1)
    x += lp(noise(n, seed), 300) * np.exp(-t * 1.6) * 0.5
    return sat(x * 1.4, 1.5) * vel


# ── effects ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def impulse(rt60=3.0, pre=0.02, bright=7000, damp=2200, seed=1, er=True):
    n = secs(rt60 * 1.15)
    t = np.arange(n) / SR
    g = np.random.default_rng(seed)
    chans = []
    for c in range(2):
        nz = g.standard_normal(n) * np.exp(-6.91 * t / rt60)
        dark = lp(nz, damp)
        w = np.clip(t / (rt60 * 0.6), 0, 1)
        y = lp(nz * (1 - w) + dark * w, bright)
        y *= np.clip(t / 0.01, 0, 1)
        if er:
            for k in range(7):
                i = secs(0.007 + 0.011 * k + 0.004 * g.random())
                y[i] += (0.5 - 0.05 * k) * (1 if g.random() > 0.5 else -1) * 3
        chans.append(np.concatenate([np.zeros(secs(pre)), y]))
    ir = np.stack(chans)
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


def reverb(st, ir, mix=1.0):
    wet = np.stack([ss.fftconvolve(st[0], ir[0])[: st.shape[1]], ss.fftconvolve(st[1], ir[1])[: st.shape[1]]])
    return wet * mix


def delay(st, t, fb=0.4, mix=0.3, lpf=3500, hpf=200, pingpong=True, taps=8):
    n = st.shape[1]
    d = secs(t)
    out = np.zeros_like(st)
    tap = hp(lp(st, lpf), hpf)
    for k in range(1, taps + 1):
        if d * k >= n:
            break
        tap = lp(tap, lpf) * fb if k > 1 else tap
        sh = tap[::-1] if (pingpong and k % 2 == 1) else tap
        out[:, d * k:] += sh[:, : n - d * k]
    return out * mix


def sidechain(st, hits, depth=0.5, release=0.18, attack=0.004):
    """Duck `st` on each hit time (s): fast dip, exponential return."""
    n = st.shape[1]
    g = np.ones(n)
    rel = np.arange(secs(release * 4)) / SR
    shape = 1 - depth * np.exp(-rel * 6.9 / (release * 4) * 4)
    att = secs(attack)
    for h in hits:
        i = secs(h)
        if i >= n:
            continue
        seg = shape[: n - i]
        g[i:i + len(seg)] = np.minimum(g[i:i + len(seg)], seg)
        if att and i - att >= 0:
            g[i - att:i] = np.minimum(g[i - att:i], np.linspace(1, 1 - depth, att))
    return st * g


def compress(st, thresh_db=-18, ratio=3.0, attack=0.01, release=0.15, makeup_db=0.0, block=64):
    lvl = np.max(np.abs(st), axis=0)
    nb = int(np.ceil(len(lvl) / block))
    pad = np.pad(lvl, (0, nb * block - len(lvl)))
    blk = np.sqrt(np.mean(pad.reshape(nb, block) ** 2, axis=1) * 2 + 1e-12)
    db = 20 * np.log10(blk + 1e-9)
    over = np.maximum(db - thresh_db, 0)
    gr = over - over / ratio
    sm = np.zeros(nb)
    a_c = np.exp(-block / (SR * attack))
    r_c = np.exp(-block / (SR * release))
    s = 0.0
    for i in range(nb):
        c = a_c if gr[i] > s else r_c
        s = c * s + (1 - c) * gr[i]
        sm[i] = s
    g = 10 ** ((-np.repeat(sm, block)[: st.shape[1]] + makeup_db) / 20)
    return st * g


def limit(st, ceiling_db=-1.5, look=0.004, release=0.08, block=32):
    """Look-ahead peak limiter computed at block rate (instant attack over the look-ahead, exponential release)."""
    from scipy.ndimage import minimum_filter1d
    ceil = 10 ** (ceiling_db / 20)
    n = st.shape[1]
    pk = np.max(np.abs(st), axis=0)
    nb = int(np.ceil(n / block))
    pkb = np.pad(pk, (0, nb * block - n)).reshape(nb, block).max(axis=1)
    need = np.minimum(1.0, ceil / (pkb + 1e-12))
    la = max(1, int(round(look * SR / block)))
    need = minimum_filter1d(need, size=2 * la + 1)
    r = np.exp(-block / (SR * release))
    g = np.empty(nb)
    cur = 1.0
    for i, v in enumerate(need):
        cur = v if v < cur else cur * r + (1 - r) * v
        g[i] = cur
    gs = np.interp(np.arange(n), np.arange(nb) * block + block / 2, g)
    return np.clip(st * gs, -ceil, ceil)


def _minfilt(x, size):
    from scipy.ndimage import minimum_filter1d
    return minimum_filter1d(x, size=size)
