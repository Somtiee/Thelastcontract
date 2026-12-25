// Scene-aware score (Dec 2026). The cues are composed as code and rendered offline (tools/music/compose.py, no
// samples, no service) and listed in src/content/music.json. Bible §9: title theme, a bed per district with a
// stem-synced combat layer, a conversation underscore, the duel, a reveal sting and three ending themes.
//
// District cues play as two decoded AudioBuffers (base + combat) started on one clock and looped sample-exactly, so
// the combat layer fades in on the beat it left; only the current district's stems stay decoded. Every other cue
// (title, underscore, duel, sting, endings) streams through a media element into the music bus, so long music never
// sits decoded in memory. Nothing loads before the first gesture; district stems load when the district does.

import manifestJson from '../content/music.json';
import { events } from '../core/Events';
import { audio } from './AudioManager';

interface StemInfo { file: string }
interface CueInfo { loop: boolean; seconds: number; samples: number; stems: Record<string, StemInfo> }
const MANIFEST = (manifestJson as unknown as { cues: Record<string, CueInfo> }).cues;

/** Which bed each level plays. */
export const DISTRICT_CUE: Record<string, string> = {
  'stub-roof': 'rooftops', greybox: 'rooftops', 'old-veyra': 'old-veyra', underline: 'underline', glass: 'glass', spire: 'spire'
};
const LEVEL = 0.78;            // the score's place in the mix (bible §9: music -18 LUFS under dialogue at -16)
const LAME_DELAY = 1105 / 44100;
/** Per-cue trims, measured in game (the Glass bells read hotter than the file's average). */
const TRIM: Record<string, number> = { glass: 0.75 };

interface Layer { id: string; base: GainNode; combat: GainNode; tone: BiquadFilterNode; srcs: AudioBufferSourceNode[] }
interface Stream { id: string; el: HTMLAudioElement | null; gain: GainNode; node: AudioNode }

class Music {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private layer: Layer | null = null;
  private streams: Stream[] = [];
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private offs: Array<() => void> = [];
  private scene: 'none' | 'title' | 'game' | 'ending' = 'none';
  private district: string | null = null;
  private combat = false;
  private talking = false;
  private dueling = false;
  private refused = 0;
  /** For tests and the capture build: what is playing now. */
  now(): { scene: string; district: string | null; layer: string | null; combat: boolean; streams: string[]; refused: number } {
    return { scene: this.scene, district: this.district, layer: this.layer?.id ?? null, combat: this.combat, streams: this.streams.map(s => s.id), refused: this.refused };
  }

  install(): void {
    this.offs.push(
      events.on('audio:started', () => this.boot()),
      events.on('state:enter', e => { if (e.state === 'title') this.toTitle(); else if (e.state === 'game') this.scene = 'game'; }),
      events.on('level:enter', e => this.toDistrict(e.name)),
      events.on('encounter:start', e => { if (e.id.includes('duel')) this.toDuel(true); else this.setCombat(true); }),
      events.on('encounter:end', e => { if (e.id.includes('duel')) this.toDuel(false); this.setCombat(false); }),
      events.on('player:defeat', () => this.setCombat(false)),
      events.on('dialogue:start', () => this.setTalking(true)),
      events.on('dialogue:end', () => this.setTalking(false)),
      events.on('finale:reveal', () => this.sting()),
      events.on('ending:start', e => this.toEnding(e.id)),
      events.on('pause:change', e => this.ramp(this.out, e.paused ? LEVEL * 0.45 : LEVEL, 0.4))
    );
    if (audio.started_()) this.boot();
  }

  private boot(): void {
    if (this.ctx) return;
    const ctx = audio.context();
    const bus = audio.busInput('music');
    if (!ctx || !bus) return;
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = LEVEL; this.out.connect(bus);
    // A media element refused by the browser's autoplay policy restarts on the next gesture.
    const retry = (): void => { for (const s of this.streams) if (s.el && s.el.paused && !s.el.ended) void s.el.play().catch(() => { this.refused++; }); };
    window.addEventListener('pointerdown', retry, true);
    window.addEventListener('keydown', retry, true);
    this.offs.push(() => { window.removeEventListener('pointerdown', retry, true); window.removeEventListener('keydown', retry, true); });
    if (this.scene === 'title' || this.scene === 'none') this.toTitle();
    else if (this.district) { const d = this.district; this.district = null; this.toDistrict(d); }
  }

  private url(file: string): string { return `${import.meta.env.BASE_URL}${file}`; }

  private ramp(p: GainNode | null, v: number, tc: number): void {
    if (p && this.ctx) { p.gain.cancelScheduledValues(this.ctx.currentTime); p.gain.setTargetAtTime(v, this.ctx.currentTime, tc); }
  }

  // ── streamed cues ──────────────────────────────────────────────────────────────────────────────────────────────
  private play(id: string, { loop, level = 1, fade = 1.2 }: { loop: boolean; level?: number; fade?: number }): Stream | null {
    const ctx = this.ctx, info = MANIFEST[id];
    if (!ctx || !this.out || !info) return null;
    const gain = ctx.createGain(); gain.gain.value = 0;
    gain.connect(this.out);
    gain.gain.setTargetAtTime(level, ctx.currentTime, fade / 3);
    if (__DEV_HOOKS__ && audio.lockstep) {
      // Lockstep capture holds the context between frames; a media element would play on regardless, so the cue is
      // decoded into a buffer and plays on the context's clock instead.
      const s: Stream = { id, el: null, gain, node: gain };
      this.streams.push(s);
      void this.decode(info.stems.base!.file).then(b => {
        if (!b || !this.streams.includes(s) || !this.ctx) return;
        const src = this.ctx.createBufferSource(); src.buffer = b; src.loop = loop;
        src.connect(gain); src.start();
        src.onended = () => this.drop(s, 0.05);
        s.node = src;
      });
      return s;
    }
    const el = new Audio(this.url(info.stems.base!.file));
    el.loop = loop; el.preload = 'auto';
    const node = ctx.createMediaElementSource(el);
    node.connect(gain);
    const s: Stream = { id, el, gain, node };
    this.streams.push(s);
    el.addEventListener('ended', () => this.drop(s, 0.05));
    void el.play().catch(() => { this.refused++; });
    return s;
  }

  private drop(s: Stream, fade = 1.5): void {
    const i = this.streams.indexOf(s);
    if (i < 0) return;
    this.streams.splice(i, 1);
    this.ramp(s.gain, 0, fade / 3);
    window.setTimeout(() => {
      if (s.el) { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); }
      else try { (s.node as AudioBufferSourceNode).stop?.(); } catch { /* not started */ }
      s.node.disconnect(); s.gain.disconnect();
    }, fade * 1000 + 200);
  }

  private stopStreams(except?: string, fade = 1.5): void { for (const s of [...this.streams]) if (s.id !== except) this.drop(s, fade); }
  private stream(id: string): Stream | undefined { return this.streams.find(s => s.id === id); }

  // ── district layers ────────────────────────────────────────────────────────────────────────────────────────────
  private decode(file: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(file);
    if (!p) {
      const ctx = this.ctx!;
      p = fetch(this.url(file)).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => (b ? ctx.decodeAudioData(b) : null)).catch(() => null);
      this.buffers.set(file, p);
    }
    return p;
  }

  private async startLayer(id: string): Promise<void> {
    const ctx = this.ctx, info = MANIFEST[id];
    if (!ctx || !this.out || !info) return;
    if (this.layer?.id === id) return;
    this.stopLayer(2.0);
    const files = [info.stems.base!.file, info.stems.combat?.file].filter(Boolean) as string[];
    // Only this district's stems stay decoded.
    for (const k of [...this.buffers.keys()]) if (!files.includes(k)) this.buffers.delete(k);
    const bufs = await Promise.all(files.map(f => this.decode(f)));
    if (this.district !== id || !bufs[0] || this.layer) return;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 20000; tone.Q.value = 0.5;
    const trim = ctx.createGain(); trim.gain.value = TRIM[id] ?? 1;
    tone.connect(trim); trim.connect(this.out);
    const base = ctx.createGain(); base.gain.value = 0; base.connect(tone);
    const combat = ctx.createGain(); combat.gain.value = 0; combat.connect(tone);
    const loopLen = info.samples / 44100;
    const t0 = ctx.currentTime + 0.08;
    const srcs = bufs.map((b, i) => {
      const src = ctx.createBufferSource(); src.buffer = b;
      // Chrome and Firefox trim MP3 encoder delay (gapless); a decoder that does not leaves ~25 ms of lead-in.
      const lead = b!.duration - loopLen > 0.012 ? LAME_DELAY : 0;
      src.loop = true; src.loopStart = lead; src.loopEnd = Math.min(b!.duration, lead + loopLen);
      src.connect(i === 0 ? base : combat);
      src.start(t0, lead);
      return src;
    });
    this.layer = { id, base, combat, tone, srcs };
    this.applyLayer(2.5);
  }

  private stopLayer(fade: number): void {
    const l = this.layer;
    if (!l || !this.ctx) return;
    this.layer = null;
    this.ramp(l.base, 0, fade / 3); this.ramp(l.combat, 0, fade / 3);
    const at = this.ctx.currentTime + fade + 0.2;
    for (const s of l.srcs) { try { s.stop(at); } catch { /* ignore */ } }
    window.setTimeout(() => { l.tone.disconnect(); }, (fade + 0.4) * 1000);
  }

  /** Base / combat / tone levels for the current state. */
  private applyLayer(fade = 0.8): void {
    const l = this.layer;
    if (!l || !this.ctx) return;
    const club = l.id === 'underline';
    // In a conversation the bed gives way to the underscore, except in the Underline, where the band keeps playing
    // in the next room (low-passed, quieter).
    const baseLvl = this.dueling ? 0 : this.talking ? (club ? 0.42 : 0) : this.combat ? 0.85 : 1;
    const combatLvl = this.dueling || this.talking ? 0 : this.combat ? 1 : 0;
    this.ramp(l.base, baseLvl, fade / 3);
    this.ramp(l.combat, combatLvl, (this.combat ? 0.5 : 3.0) / 3);
    l.tone.frequency.setTargetAtTime(this.talking && club ? 900 : 20000, this.ctx.currentTime, 0.4);
  }

  // ── scenes ─────────────────────────────────────────────────────────────────────────────────────────────────────
  private toTitle(): void {
    this.scene = 'title'; this.district = null; this.combat = false; this.talking = false; this.dueling = false;
    if (!this.ctx) return;
    this.stopLayer(1.5);
    if (!this.stream('title')) { this.stopStreams(undefined, 1.0); this.play('title', { loop: true, fade: 3 }); }
  }

  private toDistrict(level: string): void {
    const id = DISTRICT_CUE[level] ?? null;
    this.scene = 'game';
    this.combat = false; this.dueling = false;
    if (!id || this.district === id && this.layer) return;
    this.district = id;
    if (!this.ctx) return;
    this.stopStreams(this.talking ? 'underscore' : undefined, 2.5);
    void this.startLayer(id);
  }

  private setCombat(on: boolean): void {
    if (on === this.combat) return;
    this.combat = on;
    this.applyLayer();
  }

  private setTalking(on: boolean): void {
    if (on === this.talking) return;
    this.talking = on;
    if (!this.ctx || this.scene === 'ending') return;
    const club = this.layer?.id === 'underline';
    if (on && !club && !this.dueling && this.scene === 'game') { if (!this.stream('underscore')) this.play('underscore', { loop: true, level: 0.85, fade: 2.5 }); }
    if (!on) { const s = this.stream('underscore'); if (s) this.drop(s, 2.5); }
    this.applyLayer(on ? 1.5 : 3.0);
  }

  private toDuel(on: boolean): void {
    this.dueling = on;
    if (!this.ctx) return;
    if (on && !this.stream('duel')) this.play('duel', { loop: true, fade: 1.0 });
    if (!on) { const s = this.stream('duel'); if (s) this.drop(s, 3.0); }
    this.applyLayer(on ? 0.8 : 3.0);
  }

  private sting(): void {
    if (!this.ctx) return;
    this.play('reveal', { loop: false, level: 1, fade: 0.05 });
    const l = this.layer;
    if (l) { this.ramp(l.base, 0.25, 0.1); window.setTimeout(() => this.applyLayer(4), 9000); }
  }

  private toEnding(id: 'A' | 'B' | 'C'): void {
    this.scene = 'ending'; this.combat = false; this.talking = false; this.dueling = false; this.district = null;
    if (!this.ctx) return;
    this.stopLayer(2.0);
    this.stopStreams(undefined, 2.0);
    this.play(`ending-${id.toLowerCase()}`, { loop: false, fade: 2.5 });
  }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; this.stopLayer(0.1); this.stopStreams(undefined, 0.1); }
}

export const music = new Music();
