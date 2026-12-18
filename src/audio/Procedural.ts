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
        case 'combat.parry':     return uiClick(1200, b, 0.35 * v);
        case 'combat.shockwave': return strike(b, 0.8 * v);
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
