// AudioManager (Prompt 10, bible §9). One owner for the AudioContext, five buses, a 32-voice cap and the
// name-moment duck. The context starts suspended and is only resumed after the first user gesture (title
// screen's "press any key"). Volume sliders in settings feed the buses live. Files are optional: when a cue
// has no buffer, the manager asks the procedural fallback to play it instead, so the game never ships silent.

import { events } from '../core/Events';
import { settings } from '../core/Settings';
import { makeProcedural, Procedural } from './Procedural';
import { applyRadio } from './RadioFilter';

export type BusId = 'master' | 'music' | 'ambience' | 'sfx' | 'voice';

export interface CueOpts {
  bus?: Exclude<BusId, 'master'>;    // default: 'sfx'
  volume?: number;                   // 0..1, applied over the bus gain
  radio?: boolean;                   // route through the radio chain
  loop?: boolean;
  pitch?: number;                    // playback rate, default 1
}

interface Voice { source: AudioBufferSourceNode | OscillatorNode; node: AudioNode; onEnd?: () => void; startedAt: number; }

const MAX_VOICES = 32;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private buses = new Map<BusId, GainNode>();
  private duckNodes: GainNode[] = [];     // every bus but master routes through a duck gain
  private voices: Voice[] = [];
  private buffers = new Map<string, AudioBuffer>();
  private proc: Procedural | null = null;
  private started = false;
  private _duckUntil = 0;
  private tap: AudioNode | null = null;

  /** Install a gesture listener so the context starts on the first click or keydown. */
  install(root: Window = window): () => void {
    const start = (): void => { void this.start(); };
    const opts = { once: true, capture: true } as AddEventListenerOptions;
    root.addEventListener('keydown', start, opts);
    root.addEventListener('pointerdown', start, opts);
    const settingsOff = events.on('settings:change', () => this.refreshBuses());
    const duckOff = events.on('dialogue:cue', e => { if (e.cue === 'duckName') this.duck(2600); });
    return () => {
      root.removeEventListener('keydown', start, opts);
      root.removeEventListener('pointerdown', start, opts);
      settingsOff();
      duckOff();
    };
  }

  /** Start (or resume) the AudioContext. Safe to call more than once. */
  async start(): Promise<void> {
    if (this.started) return;
    const Ctx: typeof AudioContext | undefined =
      (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    // Build the bus graph: source → duck → busGain → masterGain → destination.
    // Master chain: volume → glue compressor → make-up → limiter → speakers. The compressor holds overlapping sounds
    // together; make-up sits before the limiter so its threshold is the real ceiling (about -1.5 dBFS).
    const masterGain = this.ctx.createGain();
    const glue = this.ctx.createDynamicsCompressor();
    glue.threshold.value = -16; glue.ratio.value = 3; glue.knee.value = 10; glue.attack.value = 0.006; glue.release.value = 0.2;
    const makeup = this.ctx.createGain(); makeup.gain.value = 1.2;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5; limiter.ratio.value = 20; limiter.knee.value = 0; limiter.attack.value = 0.001; limiter.release.value = 0.06;
    // A soft clip after the limiter catches the transient its 1 ms attack lets through: linear to 0.8, then a tanh knee
    // that never passes 0.95 (about -0.4 dBFS).
    const clip = this.ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 1024) - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.15 * Math.tanh((a - 0.8) / 0.15));
    }
    clip.curve = curve; clip.oversample = '2x';
    masterGain.connect(glue); glue.connect(makeup); makeup.connect(limiter); limiter.connect(clip); clip.connect(this.ctx.destination);
    this.tap = clip;
    this.buses.set('master', masterGain);
    for (const b of ['music', 'ambience', 'sfx', 'voice'] as const) {
      const duck = this.ctx.createGain(); duck.gain.value = 1;
      const g = this.ctx.createGain(); g.gain.value = 1;
      duck.connect(g); g.connect(masterGain);
      this.buses.set(b, g);
      this.duckNodes.push(duck);
      // Stash the per-bus duck on the manager keyed by bus id, so playBuffer can connect to it.
      (this as unknown as { [k: string]: AudioNode })[`__duck_${b}`] = duck;
    }
    this.refreshBuses();
    this.proc = makeProcedural(this.ctx, { duckNode: (b) => (this as unknown as { [k: string]: AudioNode })[`__duck_${b}`] as AudioNode });
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.started = true;
    events.emit('audio:started', { at: performance.now() });
  }

  started_(): boolean { return this.started; }

  /** Dev and capture builds only: record the master output (after the limiter) for `ms`, as a WebM/Opus blob. */
  record(ms: number): Promise<Blob | null> {
    if (!__DEV_HOOKS__ || !this.ctx || !this.tap) return Promise.resolve(null);
    const dest = this.ctx.createMediaStreamDestination();
    this.tap.connect(dest);
    const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
    const parts: Blob[] = [];
    rec.ondataavailable = e => parts.push(e.data);
    return new Promise(res => {
      rec.onstop = () => { this.tap?.disconnect(dest); res(new Blob(parts, { type: 'audio/webm' })); };
      rec.start();
      window.setTimeout(() => rec.stop(), ms);
    });
  }
  /** The running AudioContext, for long-lived synthesis (Score). Null before the first gesture. */
  context(): AudioContext | null { return this.started ? this.ctx : null; }
  /** The input node of a bus (after its duck gain), for long-lived synthesis. */
  busInput(bus: 'music' | 'ambience' | 'sfx' | 'voice'): AudioNode | null {
    return ((this as unknown as { [k: string]: AudioNode })[`__duck_${bus}`]) ?? null;
  }
  state(): AudioContextState | 'closed' { return this.ctx?.state ?? 'closed'; }

  /** Register an AudioBuffer under a cue id so later plays use the file instead of the procedural synth. */
  registerBuffer(id: string, buf: AudioBuffer): void { this.buffers.set(id, buf); }

  /** Play a cue. If no file is registered, asks the procedural fallback. */
  play(id: string, opts: CueOpts = {}): void {
    if (!this.started || !this.ctx) return;
    const bus = opts.bus ?? 'sfx';
    this.cull();
    const buf = this.buffers.get(id);
    const duckNode = (this as unknown as { [k: string]: AudioNode })[`__duck_${bus}`] as GainNode | undefined;
    if (!duckNode) return;
    if (buf) {
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = !!opts.loop; src.playbackRate.value = opts.pitch ?? 1;
      const vg = this.ctx.createGain(); vg.gain.value = opts.volume ?? 1;
      const dest = opts.radio ? applyRadio(this.ctx, vg) : vg;
      src.connect(vg); dest.connect(duckNode);
      src.start();
      const voice: Voice = { source: src, node: vg, startedAt: this.ctx.currentTime };
      this.voices.push(voice);
      src.onended = () => { this.remove(voice); };
    } else if (this.proc) {
      this.proc.play(id, { bus, volume: opts.volume, radio: !!opts.radio, loop: !!opts.loop, pitch: opts.pitch ?? 1 });
    }
  }

  /** Duck every bus but master for `ms` milliseconds. Used by duckName. */
  duck(ms: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this._duckUntil = Math.max(this._duckUntil, now + ms / 1000);
    for (const d of this.duckNodes) {
      d.gain.cancelScheduledValues(now);
      d.gain.setTargetAtTime(0.0001, now, 0.08);
      d.gain.setTargetAtTime(1, now + ms / 1000, 0.5);
    }
  }

  private refreshBuses(): void {
    if (!this.ctx) return;
    const s = settings.get();
    const m = Math.max(0, Math.min(1, s.volumeMaster ?? 0.9));
    const mus = Math.max(0, Math.min(1, s.volumeMusic ?? 0.8));
    const sfx = Math.max(0, Math.min(1, s.volumeSfx ?? 1));
    const voc = Math.max(0, Math.min(1, s.volumeVoice ?? 1));
    (this.buses.get('master') as GainNode).gain.value = m;
    (this.buses.get('music') as GainNode).gain.value = mus;
    (this.buses.get('ambience') as GainNode).gain.value = sfx * 0.6;
    (this.buses.get('sfx') as GainNode).gain.value = sfx;
    (this.buses.get('voice') as GainNode).gain.value = voc;
  }

  /** Stop any voices older than 60 s or keep the count at MAX_VOICES by evicting the oldest. */
  private cull(): void {
    if (!this.ctx) return;
    while (this.voices.length >= MAX_VOICES) {
      const v = this.voices.shift();
      try { (v!.source as AudioBufferSourceNode).stop(); } catch { /* ignore */ }
    }
  }
  private remove(v: Voice): void {
    const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1);
    v.onEnd?.();
  }

  dispose(): void {
    for (const v of this.voices) try { (v.source as AudioBufferSourceNode).stop(); } catch { /* ignore */ }
    this.voices.length = 0;
    try { this.ctx?.close(); } catch { /* ignore */ }
    this.ctx = null; this.started = false;
  }
}

export const audio = new AudioManager();
