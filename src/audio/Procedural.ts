// Procedural fallback (Prompt 10, bible §9.4). WebAudio-only: rain from filtered noise with droplet clicks,
// synth pads, a sequencer that plays the 5-note Contract motif with a falling fourth at the end, and UI
// clicks. No audio files required; this is the game's guaranteed sound bed.

import type { BusId } from './AudioManager';
import { applyRadio } from './RadioFilter';

export interface Procedural {
  play(id: string, opts: { bus: Exclude<BusId, 'master'>; volume?: number; radio?: boolean; loop?: boolean; pitch?: number }): void;
}

interface Deps { duckNode(bus: Exclude<BusId, 'master'>): AudioNode }

// A → C → E → G → F (i.e. 5 notes, minor, with a falling fourth at the end): 220 Hz, 261.63, 329.63, 392, 293.66.
const MOTIF_HZ = [220, 261.63, 329.63, 392, 293.66];

export function makeProcedural(ctx: AudioContext, deps: Deps): Procedural {
  const now = (): number => ctx.currentTime;

  const route = (node: AudioNode, bus: Exclude<BusId, 'master'>, opts: { radio?: boolean; volume?: number }): void => {
    const vg = ctx.createGain(); vg.gain.value = opts.volume ?? 1;
    node.connect(vg);
    const dest = opts.radio ? applyRadio(ctx, vg) : vg;
    dest.connect(deps.duckNode(bus));
  };

  function uiClick(freq: number, bus: Exclude<BusId, 'master'>, volume = 0.3): void {
    const t = now();
    const osc = ctx.createOscillator(); osc.frequency.value = freq; osc.type = 'triangle';
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g);
    route(g, bus, { volume: 1 });
    osc.start(t); osc.stop(t + 0.12);
  }

  function pad(freqs: number[], ms: number, bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now();
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.4); g.gain.setTargetAtTime(0, t + ms / 1000, 0.4);
    for (const f of freqs) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + Math.random() * 400;
      o.connect(lp); lp.connect(g);
      o.start(t); o.stop(t + ms / 1000 + 0.4);
    }
    route(g, bus, { volume: 1 });
  }

  function motif(bus: Exclude<BusId, 'master'>, volume: number): void {
    // Play the 5-note motif every 2 seconds, the last note a falling fourth below the fourth note.
    const spb = 0.45;
    for (let i = 0; i < MOTIF_HZ.length; i++) {
      const t = now() + i * spb;
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = MOTIF_HZ[i]!;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 0.95);
      o.connect(g);
      route(g, bus, { volume: 1 });
      o.start(t); o.stop(t + spb);
    }
  }

  function rain(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now();
    const bufferSize = ctx.sampleRate * 2;
    const noise = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = volume;
    src.connect(bp); bp.connect(g);
    route(g, bus, { volume: 1 });
    src.start(t);
  }

  function strike(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now();
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(volume * 0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g);
    route(g, bus, { volume: 1 });
    o.start(t); o.stop(t + 0.22);
  }

  function footstep(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now();
    const bufferSize = Math.floor(ctx.sampleRate * 0.08);
    const b = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.4;
    const src = ctx.createBufferSource(); src.buffer = b;
    const g = ctx.createGain(); g.gain.value = volume;
    src.connect(g);
    route(g, bus, { volume: 1 });
    src.start(t);
  }

  // ── Combat foley (Dec 2026 feel pass) ─────────────────────────────────────────────────────────────────────────
  // Layered synthesis: a transient click, a band-passed noise body, a pitched thump with tanh harmonics (so it
  // survives laptop speakers), and for heavy blows a metallic crack and a short room tail. Every play varies pitch
  // ±3 % and gain ±1.5 dB, so a combo never repeats one sample.
  const noiseBuf = (() => {
    const n = Math.floor(ctx.sampleRate * 1.5), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  })();
  const shaper = (() => {
    const w = ctx.createWaveShaper(), c = new Float32Array(1024);
    for (let i = 0; i < c.length; i++) { const x = (i / (c.length - 1)) * 2 - 1; c[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
    w.curve = c; return w;
  })();
  let roomIn: GainNode | null = null;
  const room = (bus: Exclude<BusId, 'master'>): AudioNode => {
    if (roomIn) return roomIn;
    const conv = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 0.7), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 200 ? i / 200 : 1); }
    conv.buffer = ir;
    roomIn = ctx.createGain(); roomIn.gain.value = 0.32;
    roomIn.connect(conv); conv.connect(deps.duckNode(bus));
    return roomIn;
  };
  const vary = (): number => 1 + (Math.random() * 2 - 1) * 0.03;
  const varyGain = (): number => Math.pow(10, ((Math.random() * 2 - 1) * 1.5) / 20);

  function noiseHit(t: number, out: AudioNode, opts: { type: BiquadFilterType; f: number; f2?: number; q: number; a: number; d: number; v: number }): void {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = opts.type; f.Q.value = opts.q;
    f.frequency.setValueAtTime(opts.f, t);
    if (opts.f2) f.frequency.exponentialRampToValueAtTime(opts.f2, t + opts.a + opts.d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(opts.v, t + opts.a); g.gain.exponentialRampToValueAtTime(0.0001, t + opts.a + opts.d);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.2); src.stop(t + opts.a + opts.d + 0.05);
  }

  function thump(t: number, out: AudioNode, f0: number, f1: number, dur: number, v: number): void {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const pre = ctx.createGain(); pre.gain.value = 1.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.4);
    const sh = ctx.createWaveShaper(); sh.curve = shaper.curve;
    o.connect(pre); pre.connect(sh); sh.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur * 1.5);
  }

  function ring(t: number, out: AudioNode, freqs: number[], dur: number, v: number): void {
    for (const fr of freqs) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v / freqs.length, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
    }
  }

  function swing(bus: Exclude<BusId, 'master'>, volume: number, heavy: boolean): void {
    const t = now(), k = vary(), out = ctx.createGain(); out.gain.value = volume * varyGain();
    route(out, bus, {});
    const d = heavy ? 0.26 : 0.15;
    // A whoosh: a band of noise swept up and back down, like cloth and air.
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(380 * k, t); f.frequency.exponentialRampToValueAtTime((heavy ? 1500 : 2400) * k, t + d * 0.55); f.frequency.exponentialRampToValueAtTime(500 * k, t + d);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random()); src.stop(t + d + 0.05);
    // The coat snapping at the end of the swing.
    noiseHit(t + d * 0.6, out, { type: 'highpass', f: 3000, q: 0.7, a: 0.002, d: 0.035, v: heavy ? 0.12 : 0.07 });
  }

  function impact(bus: Exclude<BusId, 'master'>, volume: number, heavy: boolean, kill: boolean): void {
    const t = now(), k = vary(), out = ctx.createGain(); out.gain.value = volume * varyGain();
    route(out, bus, {});
    const tail = ctx.createGain(); tail.gain.value = heavy || kill ? 1 : 0.45; out.connect(tail); tail.connect(room(bus));
    // Transient: a few milliseconds of bright noise (the knuckle on plate).
    noiseHit(t, out, { type: 'highpass', f: 2200 * k, q: 0.8, a: 0.0015, d: 0.02, v: 0.75 });
    // Body: a mid crunch.
    noiseHit(t, out, { type: 'bandpass', f: (heavy ? 700 : 1050) * k, f2: 380 * k, q: 1.1, a: 0.002, d: heavy ? 0.12 : 0.07, v: 0.85 });
    // Weight: a falling thump with harmonics.
    thump(t, out, (heavy ? 120 : 165) * k, (heavy ? 40 : 58) * k, heavy ? 0.16 : 0.09, heavy ? 0.85 : 0.6);
    // Resonance: Wraith's harness discharges into the plate.
    if (heavy || kill) ring(t + 0.004, out, [1320 * k, 1990 * k, 2710 * k], 0.28, 0.16);
    if (kill) {
      // A machine coming apart: a lower boom, scattered metal pings, a short electrical crackle.
      thump(t + 0.02, out, 90 * k, 30 * k, 0.32, 0.7);
      for (let i = 0; i < 6; i++) ring(t + 0.05 + Math.random() * 0.3, out, [2000 + Math.random() * 3200], 0.12 + Math.random() * 0.12, 0.07);
      for (let i = 0; i < 9; i++) noiseHit(t + 0.06 + Math.random() * 0.4, out, { type: 'highpass', f: 4500, q: 0.6, a: 0.001, d: 0.012, v: 0.18 });
    }
  }

  function shockwave(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now(), out = ctx.createGain(); out.gain.value = volume * varyGain();
    route(out, bus, {});
    out.connect(room(bus));
    noiseHit(t, out, { type: 'highpass', f: 1800, q: 0.7, a: 0.001, d: 0.03, v: 0.8 });
    thump(t, out, 85, 26, 0.55, 1.0);
    noiseHit(t, out, { type: 'lowpass', f: 3200, f2: 160, q: 0.9, a: 0.004, d: 0.75, v: 0.7 });   // the rumble rolling out
    ring(t + 0.01, out, [196, 392.5, 587, 880], 0.9, 0.12);                                     // the Resonance hum
  }

  function parry(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now(), k = vary(), out = ctx.createGain(); out.gain.value = volume * varyGain();
    route(out, bus, {});
    out.connect(room(bus));
    noiseHit(t, out, { type: 'highpass', f: 2600, q: 0.8, a: 0.001, d: 0.025, v: 0.6 });
    ring(t, out, [1245 * k, 1867 * k, 3112 * k, 4370 * k], 0.55, 0.32);   // a bright, inharmonic bell: the Aegis
    thump(t, out, 220, 90, 0.06, 0.3);
  }

  function stamp(bus: Exclude<BusId, 'master'>, volume: number): void {
    const t = now();
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
    const g = ctx.createGain(); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g);
    route(g, bus, { volume: 1 });
    o.start(t); o.stop(t + 0.22);
  }

  return {
    play(id, opts): void {
      const b = opts.bus;
      const v = opts.volume ?? 1;
      switch (id) {
        case 'ui.focus':         return uiClick(520, b, 0.18 * v);
        case 'ui.confirm':       return uiClick(720, b, 0.26 * v);
        case 'ui.back':          return uiClick(360, b, 0.22 * v);
        case 'ui.toggle':        return uiClick(620, b, 0.18 * v);
        case 'ui.start':         return uiClick(820, b, 0.3 * v);
        case 'ui.error':         return uiClick(180, b, 0.28 * v);
        case 'ui.stamp':         return stamp(b, 0.32 * v);
        case 'player.jump':      return uiClick(640, b, 0.22 * v);
        case 'player.land':      return footstep(b, 0.42 * v);
        case 'player.dash':      return uiClick(900, b, 0.25 * v);
        case 'player.footstep':  return footstep(b, 0.3 * v);
        case 'combat.strike':    return strike(b, 0.5 * v);
        case 'combat.swing':     return swing(b, 0.32 * v, false);
        case 'combat.swing.heavy': return swing(b, 0.4 * v, true);
        case 'combat.impact':    return impact(b, 0.62 * v, false, false);
        case 'combat.impact.heavy': return impact(b, 0.7 * v, true, false);
        case 'combat.kill':      return impact(b, 0.75 * v, true, true);
        case 'combat.parry':     return parry(b, 0.45 * v);
        case 'combat.shockwave': return shockwave(b, 0.8 * v);
        case 'hit.land':         return strike(b, 0.4 * v);
        case 'enemy.defeated':   return stamp(b, 0.4 * v);
        case 'ambience.rain':    return rain(b, 0.4 * v);
        case 'music.title':      return motif(b, 0.22 * v);
        case 'music.district':   return motif(b, 0.18 * v);
        case 'music.ending':     return motif(b, 0.3 * v);
        case 'music.combat':     return motif(b, 0.26 * v);
        case 'music.reveal':     return stamp(b, 0.6 * v);
        case 'finale.reveal':    return stamp(b, 0.7 * v);
        case 'contract.stamp':   return stamp(b, 0.5 * v);
        case 'rep.pulse':        return uiClick(440, b, 0.2 * v);
        case 'notice':           return uiClick(600, b, 0.2 * v);
        default:                 return uiClick(440, b, 0.16 * v);
      }
    }
  };
}
