// Continuous sound for the city (Prompt 11 FINAL): a rain bed and low city hum on the ambience bus, and a
// dark looping score on the music bus built from the Contract motif. Everything is synthesised; nothing is
// fetched. Modes: 'title' (pad only), 'explore' (pad + slow arpeggio + soft pulse), 'combat' (adds a driving
// bass ostinato, hats and a harder pulse). A 100 ms look-ahead scheduler keeps the beat steady.

import { events } from '../core/Events';
import { audio } from './AudioManager';

type Mode = 'title' | 'explore' | 'combat';

const BPM = 84;
const BEAT = 60 / BPM;
// A natural minor, noir: Am – Fmaj7 – Dm9 – E7sus (root, then voicing), two bars each.
const CHORDS: number[][] = [
  [110, 220, 261.63, 329.63, 392.0],
  [87.31, 220, 261.63, 329.63, 349.23],
  [73.42, 220, 261.63, 293.66, 349.23],
  [82.41, 246.94, 293.66, 329.63, 440.0]
];
const MOTIF = [440, 523.25, 659.25, 783.99, 587.33];

export class Score {
  private ctx: AudioContext | null = null;
  private music: GainNode | null = null;
  private amb: GainNode | null = null;
  private combatGain: GainNode | null = null;
  private pulseGain: GainNode | null = null;
  private arpGain: GainNode | null = null;
  private delay: DelayNode | null = null;
  private timer = 0;
  private nextBeat = 0;
  private beat = 0;
  private mode: Mode = 'title';
  private offs: Array<() => void> = [];
  private thunderAt = 0;

  install(): void {
    this.offs.push(
      events.on('audio:started', () => this.boot()),
      events.on('state:enter', e => this.setMode(e.state === 'game' ? 'explore' : 'title')),
      events.on('encounter:start', () => this.setMode('combat')),
      events.on('encounter:end', () => this.setMode('explore')),
      events.on('player:respawn', () => { if (this.mode === 'combat') this.setMode('explore'); }),
      events.on('dialogue:start', () => this.level(0.35)),
      events.on('dialogue:end', () => this.level(1)),
      events.on('pause:change', e => this.level(e.paused ? 0.4 : 1))
    );
    if (audio.started_()) this.boot();
  }

  private boot(): void {
    if (this.ctx) return;
    const ctx = audio.context();
    const musicIn = audio.busInput('music');
    const ambIn = audio.busInput('ambience');
    if (!ctx || !musicIn || !ambIn) return;
    this.ctx = ctx;
    this.music = ctx.createGain(); this.music.gain.value = 0;
    this.music.connect(musicIn);
    this.amb = ctx.createGain(); this.amb.gain.value = 0;
    this.amb.connect(ambIn);
    this.combatGain = ctx.createGain(); this.combatGain.gain.value = 0; this.combatGain.connect(this.music);
    this.pulseGain = ctx.createGain(); this.pulseGain.gain.value = 0; this.pulseGain.connect(this.music);
    this.arpGain = ctx.createGain(); this.arpGain.gain.value = 0;
    // A dark echo for the arpeggio: dotted-eighth delay through a low-pass.
    this.delay = ctx.createDelay(2); this.delay.delayTime.value = BEAT * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.arpGain.connect(this.music); this.arpGain.connect(this.delay);
    this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(this.music);

    this.startRain();
    const t = ctx.currentTime;
    this.music.gain.setTargetAtTime(0.55, t, 1.2);
    this.amb.gain.setTargetAtTime(1, t, 1.5);
    this.nextBeat = t + 0.1;
    this.thunderAt = t + 14;
    this.applyMode(t);
    this.timer = window.setInterval(() => this.schedule(), 100);
  }

  /** Overall music level (dialogue / pause), as a ratio of the normal mix. */
  private level(r: number): void {
    if (!this.ctx || !this.music) return;
    this.music.gain.setTargetAtTime(0.55 * r, this.ctx.currentTime, 0.4);
  }

  setMode(m: Mode): void {
    this.mode = m;
    if (this.ctx) this.applyMode(this.ctx.currentTime);
  }

  private applyMode(t: number): void {
    const m = this.mode;
    this.combatGain!.gain.setTargetAtTime(m === 'combat' ? 0.9 : 0, t, 0.6);
    this.pulseGain!.gain.setTargetAtTime(m === 'title' ? 0 : m === 'combat' ? 0.9 : 0.35, t, 0.8);
    this.arpGain!.gain.setTargetAtTime(m === 'title' ? 0.05 : 0.14, t, 1.2);
  }

  private schedule(): void {
    const ctx = this.ctx!;
    while (this.nextBeat < ctx.currentTime + 0.25) {
      this.playBeat(this.beat, this.nextBeat);
      this.nextBeat += BEAT;
      this.beat++;
    }
    if (ctx.currentTime > this.thunderAt) { this.thunder(ctx.currentTime + 0.05); this.thunderAt = ctx.currentTime + 28 + Math.random() * 30; }
  }

  private playBeat(i: number, t: number): void {
    const bar = Math.floor(i / 4);
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length]!;
    if (i % 8 === 0) this.padChord(chord, t, BEAT * 8);
    // Pulse: a soft sub "heartbeat" on 1 and 3; on every beat in combat.
    if (i % 2 === 0 || this.mode === 'combat') this.kick(t, i % 4 === 0 ? 1 : 0.6);
    // Arpeggio: the motif notes over the chord, eighth notes, every other bar.
    if (bar % 2 === 1) {
      for (let k = 0; k < 2; k++) {
        const n = MOTIF[(i * 2 + k) % MOTIF.length]!;
        this.pluck(n, t + k * BEAT / 2, 0.5);
      }
    }
    // Combat layer: bass ostinato on eighths and hats on the off-beats.
    this.bass(chord[0]!, t); this.bass(chord[0]! * (i % 4 === 3 ? 1.5 : 1), t + BEAT / 2);
    this.hat(t + BEAT / 2);
  }

  private padChord(freqs: number[], t: number, dur: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 1.6); g.gain.setTargetAtTime(0, t + dur - 0.6, 0.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(1100, t + dur / 2); lp.frequency.linearRampToValueAtTime(420, t + dur);
    lp.connect(g); g.connect(this.music!);
    for (const f of freqs) for (const det of [-7, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 1.5);
    }
  }

  private pluck(f: number, t: number, v: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g); g.connect(this.arpGain!); o.start(t); o.stop(t + 0.65);
  }

  private kick(t: number, v: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(this.pulseGain!); o.start(t); o.stop(t + 0.4);
  }

  private bass(f: number, t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f / 2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.2);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(lp); lp.connect(g); g.connect(this.combatGain!); o.start(t); o.stop(t + 0.3);
  }

  private noiseBuf: AudioBuffer | null = null;
  private noise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    if (this.noiseBuf && this.noiseBuf.duration >= seconds) return this.noiseBuf;
    const n = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3; }
    }
    this.noiseBuf = b;
    return b;
  }

  private hat(t: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(); s.buffer = this.noise(4);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(hp); hp.connect(g); g.connect(this.combatGain!); s.start(t, Math.random() * 3, 0.06);
  }

  private startRain(): void {
    const ctx = this.ctx!;
    const buf = this.noise(4);
    // Near rain: bright hiss.
    const a = ctx.createBufferSource(); a.buffer = buf; a.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500;
    const ga = ctx.createGain(); ga.gain.value = 0.22;
    a.connect(hp); hp.connect(lp); lp.connect(ga); ga.connect(this.amb!); a.start();
    // City hum: low rumble.
    const b = ctx.createBufferSource(); b.buffer = buf; b.loop = true; b.playbackRate.value = 0.5;
    const lb = ctx.createBiquadFilter(); lb.type = 'lowpass'; lb.frequency.value = 160;
    const gb = ctx.createGain(); gb.gain.value = 0.35;
    b.connect(lb); lb.connect(gb); gb.connect(this.amb!); b.start();
    // Gusts: a slow LFO on the near rain.
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 0.08;
    lfo.connect(lg); lg.connect(ga.gain); lfo.start();
  }

  private thunder(t: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(); s.buffer = this.noise(4); s.playbackRate.value = 0.35;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    s.connect(lp); lp.connect(g); g.connect(this.amb!); s.start(t, 0, 5.5);
  }

  dispose(): void {
    for (const o of this.offs) o(); this.offs.length = 0;
    window.clearInterval(this.timer);
  }
}

export const score = new Score();
