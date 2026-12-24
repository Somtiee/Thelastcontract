// Dialogue voice (Dec 2026). Every spoken line has a pre-rendered MP3 (tools/voice/render-vo.py, Kokoro-82M stock
// voices, offline) at assets/vo/<speaker>/<key>.mp3, where key = FNV-1a 32 of "speaker|line". src/content/vo.json lists
// the keys with their lengths, so the subtitles type at the voice's pace and a line with no file stays silent text.
//
// Lines play on the voice bus; HOLLOW and broadcasts go through the radio filter, and HOLLOW adds a granular flutter.
// While a line plays the music bus sits 6 dB lower and the ambience 4 dB lower (bible §9: music ducks 6 dB under VO).
// Files load per conversation (prefetch) and decode on first use; nothing loads before the title.

import manifestJson from '../content/vo.json';
import { audio } from './AudioManager';
import { applyRadio } from './RadioFilter';

const MANIFEST = manifestJson as Record<string, number>;
const RADIO_SPEAKERS = new Set(['hollow', 'broadcast']);
const DUCK = { music: 0.5, ambience: 0.63 };
/** Lines are mastered at -16 LUFS; through the master glue this sits dialogue at about -16 in the mix (bible §9.3). */
const LEVEL = 0.6;

/** FNV-1a 32-bit, hex; the same function as tools/voice/render-vo.py. */
export function voKey(speaker: string, line: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(`${speaker}|${line}`)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

class Voice {
  private bytes = new Map<string, Promise<ArrayBuffer | null>>();
  private decoded = new Map<string, Promise<AudioBuffer | null>>();
  private cur: { src: AudioBufferSourceNode; out: GainNode } | null = null;
  /** A line asked for whose buffer is still loading. */
  private loading = false;
  private ducked = false;
  /** For tests and the capture build: the last line started. */
  last: { speaker: string; key: string; dur: number } | null = null;

  /** The line's length in seconds if it is voiced, else null. */
  duration(speaker: string, line: string): number | null { return MANIFEST[voKey(speaker, line)] ?? null; }

  private url(speaker: string, key: string): string { return `${import.meta.env.BASE_URL}assets/vo/${speaker}/${key}.mp3`; }

  /** Fetch (not decode) the files of these lines ahead of time. */
  prefetch(lines: Array<{ speaker: string; line: string }>): void {
    for (const l of lines) {
      const key = voKey(l.speaker, l.line);
      if (!(key in MANIFEST) || this.bytes.has(key)) continue;
      this.bytes.set(key, fetch(this.url(l.speaker, key)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    }
  }

  private buffer(speaker: string, key: string): Promise<AudioBuffer | null> {
    let d = this.decoded.get(key);
    if (d) return d;
    const ctx = audio.context();
    if (!ctx) return Promise.resolve(null);
    if (!this.bytes.has(key)) this.bytes.set(key, fetch(this.url(speaker, key)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    d = this.bytes.get(key)!.then(b => (b ? ctx.decodeAudioData(b.slice(0)) : null)).catch(() => null);
    this.decoded.set(key, d);
    return d;
  }

  /** Speak a line (stopping the one before). Returns its length in seconds, or null if it has no voice. */
  say(speaker: string, line: string, opts: { radio?: boolean } = {}): number | null {
    this.stop();
    const key = voKey(speaker, line);
    const dur = MANIFEST[key];
    if (dur === undefined) return null;
    this.last = { speaker, key, dur };
    const token = this.last;
    this.loading = true;
    void this.buffer(speaker, key).then(buf => {
      if (this.last === token) this.loading = false;
      const ctx = audio.context();
      const bus = audio.busInput('voice');
      if (!buf || !ctx || !bus || this.last !== token) return;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const out = ctx.createGain(); out.gain.value = LEVEL;
      let node: AudioNode = src;
      if (speaker === 'hollow') {
        // A granular flutter: the signal breaks up very slightly at 38 Hz, like a voice assembled from packets.
        const flutter = ctx.createGain(); flutter.gain.value = 0.86;
        const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 38;
        const depth = ctx.createGain(); depth.gain.value = 0.14;
        lfo.connect(depth); depth.connect(flutter.gain); lfo.start(); lfo.stop(ctx.currentTime + buf.duration + 0.5);
        src.connect(flutter); node = flutter;
      }
      if (opts.radio || RADIO_SPEAKERS.has(speaker)) node = applyRadio(ctx, node);
      node.connect(out); out.connect(bus);
      src.onended = () => { if (this.cur?.src === src) { this.cur = null; this.duck(false); } };
      src.start();
      this.cur = { src, out };
      this.duck(true);
    });
    return dur;
  }

  /** A bark: a short line in the world that never interrupts a conversation line and ducks nothing. `level` < 1 for
   *  passers-by. Returns its length, or null if it has no voice or a line is already playing. */
  bark(speaker: string, line: string, level = 1): number | null {
    if (this.cur) return null;
    const key = voKey(speaker, line);
    const dur = MANIFEST[key];
    if (dur === undefined) return null;
    void this.buffer(speaker, key).then(buf => {
      const ctx = audio.context();
      const bus = audio.busInput('voice');
      if (!buf || !ctx || !bus || this.cur) return;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const out = ctx.createGain(); out.gain.value = level * LEVEL;
      let node: AudioNode = src;
      if (RADIO_SPEAKERS.has(speaker)) node = applyRadio(ctx, node);
      else if (level < 1) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; node.connect(lp); node = lp; }
      node.connect(out); out.connect(bus);
      src.start();
    });
    return dur;
  }

  /** True while a spoken line is loading or playing (barks excluded): the narrator waits for it. */
  busy(): boolean { return this.loading || this.cur !== null; }

  /** Stop the current line with a short fade. */
  stop(): void {
    this.loading = false;
    const c = this.cur; this.cur = null; this.last = null;
    const ctx = audio.context();
    if (c && ctx) {
      c.out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      try { c.src.stop(ctx.currentTime + 0.1); } catch { /* already stopped */ }
    }
    this.duck(false);
  }

  private duck(on: boolean): void {
    if (on === this.ducked) return;
    this.ducked = on;
    const ctx = audio.context();
    if (!ctx) return;
    for (const [bus, g] of Object.entries(DUCK) as Array<[keyof typeof DUCK, number]>) {
      const n = audio.busInput(bus) as GainNode | null;
      n?.gain.setTargetAtTime(on ? g : 1, ctx.currentTime, on ? 0.08 : 0.35);
    }
  }
}

export const voice = new Voice();
