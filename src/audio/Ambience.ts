// District soundscapes (Dec 2026; bible §9.2 ambience: rain in three intensities, city hum, canal water, crowd market,
// wind on rooftops, indoor hall). Beds are synthesised live from two noise buffers of coprime lengths (so nothing
// repeats audibly); the crowd beds are files built from the game's own voice lines (tools/music/crowd.py), decoded
// mono. Spot sounds (distant sirens, the tram bell, a passing car, a train under the Underline, drips, a Directorate
// chime, thunder) fire on their own random clocks per district. Indoors (Level.interiors) everything from outside goes
// through a low-pass and the room's own tone comes up.

import { events } from '../core/Events';
import { audio } from './AudioManager';

type Spot = 'siren' | 'tram' | 'car' | 'train' | 'drip' | 'chime' | 'thunder' | 'gust';
interface Profile { rain: number; rainTone: number; wind: number; city: number; canal: number; crowd: number; room: number; spots: Partial<Record<Spot, [number, number]>> }

/** Levels per district (0..1) and spot-sound intervals in seconds [min, max]. */
const PROFILES: Record<string, Profile> = {
  'stub-roof': { rain: 1.0, rainTone: 7000, wind: 0.7, city: 0.7, canal: 0, crowd: 0, room: 0, spots: { siren: [35, 70], thunder: [25, 55], car: [9, 20], gust: [12, 26] } },
  greybox: { rain: 0.6, rainTone: 7000, wind: 0.3, city: 0.5, canal: 0, crowd: 0, room: 0, spots: {} },
  'old-veyra': { rain: 1.0, rainTone: 6500, wind: 0.25, city: 0.6, canal: 0.55, crowd: 0.12, room: 0.6, spots: { tram: [45, 85], siren: [50, 100], thunder: [30, 65], car: [14, 30], drip: [3, 9] } },
  underline: { rain: 0.18, rainTone: 3500, wind: 0, city: 0.45, canal: 0.7, crowd: 0.55, room: 0.8, spots: { train: [40, 75], drip: [0.8, 3.5] } },
  glass: { rain: 0.85, rainTone: 9000, wind: 0.45, city: 0.55, canal: 0, crowd: 0, room: 0.7, spots: { car: [6, 14], chime: [70, 130], siren: [60, 120], thunder: [40, 80] } },
  spire: { rain: 0.55, rainTone: 8000, wind: 1.0, city: 0.3, canal: 0, crowd: 0, room: 0.9, spots: { gust: [8, 18], thunder: [22, 45] } }
};

class Ambience {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private outside: GainNode | null = null;
  private muffle: BiquadFilterNode | null = null;
  private inside: GainNode | null = null;
  private bed: Record<'rain' | 'rainBody' | 'wind' | 'city' | 'canal' | 'room', GainNode> | null = null;
  private rainTone: BiquadFilterNode | null = null;
  private crowd: { node: GainNode; src: AudioBufferSourceNode | null; file: string | null } | null = null;
  private nA: AudioBuffer | null = null;
  private nB: AudioBuffer | null = null;
  private district: string | null = null;
  private indoor = false;
  private next = new Map<Spot, number>();
  private timer = 0;
  private offs: Array<() => void> = [];
  private active = false;
  /** For tests: what is set now. */
  now(): { district: string | null; indoor: boolean; active: boolean; spots: string[] } {
    return { district: this.district, indoor: this.indoor, active: this.active, spots: [...this.next.keys()] };
  }

  install(): void {
    this.offs.push(
      events.on('audio:started', () => this.boot()),
      events.on('level:enter', e => this.setDistrict(e.name)),
      events.on('state:enter', e => { if (e.state === 'title') this.setDistrict('title'); }),
      events.on('ending:start', () => this.setDistrict('ending')),
      events.on('pause:change', e => this.ramp(this.out, e.paused ? 0.35 : 1, 0.3))
    );
    if (audio.started_()) this.boot();
  }

  private noise(seconds: number, seed: number): AudioBuffer {
    const ctx = this.ctx!;
    const n = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    let s = seed;
    const rnd = (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; };
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = rnd(); }
    return b;
  }

  private loop(buf: AudioBuffer, rate = 1): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
    src.start(0, Math.random() * buf.duration);
    return src;
  }

  private filt(type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
    const b = this.ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b;
  }

  private gain(v = 0): GainNode { const g = this.ctx!.createGain(); g.gain.value = v; return g; }

  private ramp(p: GainNode | null, v: number, tc: number): void {
    if (p && this.ctx) { p.gain.cancelScheduledValues(this.ctx.currentTime); p.gain.setTargetAtTime(v, this.ctx.currentTime, tc); }
  }

  private lfo(target: AudioParam, rate: number, depth: number, type: OscillatorType = 'sine'): void {
    const o = this.ctx!.createOscillator(); o.type = type; o.frequency.value = rate;
    const g = this.gain(depth); o.connect(g); g.connect(target); o.start();
  }

  private boot(): void {
    if (this.ctx) return;
    const ctx = audio.context(), bus = audio.busInput('ambience');
    if (!ctx || !bus) return;
    this.ctx = ctx;
    this.nA = this.noise(7.3, 11); this.nB = this.noise(11.9, 23);
    this.out = this.gain(1); this.out.connect(bus);
    this.muffle = this.filt('lowpass', 20000, 0.5); this.muffle.connect(this.out);
    this.outside = this.gain(1); this.outside.connect(this.muffle);
    this.inside = this.gain(1); this.inside.connect(this.out);
    const bed = { rain: this.gain(), rainBody: this.gain(), wind: this.gain(), city: this.gain(), canal: this.gain(), room: this.gain() };
    // Rain: a bright near hiss (its top set per district: glass rings brighter) and a softer body, gusting slowly.
    this.rainTone = this.filt('lowpass', 7000);
    this.loop(this.nA).connect(this.filt('highpass', 1100)).connect(this.rainTone).connect(bed.rain);
    this.loop(this.nB, 0.8).connect(this.filt('bandpass', 650, 0.5)).connect(bed.rainBody);
    this.lfo(bed.rain.gain, 0.07, 0.05);
    // Wind: band-passed noise whose centre wanders, with a slow swell.
    const wbp = this.filt('bandpass', 420, 1.6);
    this.loop(this.nB, 0.5).connect(wbp).connect(bed.wind);
    this.lfo(wbp.frequency, 0.05, 180); this.lfo(bed.wind.gain, 0.11, 0.12);
    // City: a low rumble and a faint mid-band traffic wash.
    this.loop(this.nA, 0.4).connect(this.filt('lowpass', 150)).connect(bed.city);
    const wash = this.gain(0.25); this.loop(this.nB, 0.6).connect(this.filt('bandpass', 900, 0.4)).connect(wash).connect(bed.city);
    // Canal: water lapping, a low-passed noise pumped at an uneven slow rate.
    const lap = this.gain(0.6);
    this.loop(this.nA, 0.7).connect(this.filt('lowpass', 520, 1.2)).connect(lap).connect(bed.canal);
    this.lfo(lap.gain, 0.37, 0.35); this.lfo(lap.gain, 0.23, 0.25, 'triangle');
    // Room tone: a building's air (very low hum and a breath of ventilation).
    const hum = ctx.createOscillator(); hum.frequency.value = 50; const hg = this.gain(0.05); hum.connect(this.filt('lowpass', 200)).connect(hg).connect(bed.room); hum.start();
    this.loop(this.nB, 0.3).connect(this.filt('bandpass', 300, 0.8)).connect(this.gain(0.35)).connect(bed.room);
    bed.rain.connect(this.outside); bed.rainBody.connect(this.outside); bed.wind.connect(this.outside);
    bed.city.connect(this.outside); bed.canal.connect(this.outside); bed.room.connect(this.inside);
    this.bed = bed;
    this.crowd = { node: this.gain(0), src: null, file: null };
    this.crowd.node.connect(this.out);
    this.timer = window.setInterval(() => this.tick(), 250);
    this.apply(0.1);
  }

  setDistrict(name: string): void {
    this.district = name;
    this.next.clear();
    this.apply(2.0);
  }

  /** Called every frame by Play with whether the player stands inside a roofed interior. */
  setIndoor(on: boolean): void {
    if (on === this.indoor) return;
    this.indoor = on;
    this.apply(0.6);
  }

  private apply(fade: number): void {
    if (!this.ctx || !this.bed) return;
    const d = this.district;
    const title = d === 'title';
    const p: Profile | null = d && PROFILES[d] ? PROFILES[d] : title ? { rain: 0.8, rainTone: 6000, wind: 0.2, city: 0.4, canal: 0, crowd: 0, room: 0, spots: { thunder: [30, 60] } } : null;
    this.active = !!p;
    const tc = fade / 3;
    const b = this.bed;
    const k = p ?? { rain: 0, rainTone: 6000, wind: 0, city: 0, canal: 0, crowd: 0, room: 0, spots: {} };
    this.ramp(b.rain, 0.045 * k.rain, tc); this.ramp(b.rainBody, 0.05 * k.rain, tc);
    this.rainTone!.frequency.setTargetAtTime(k.rainTone, this.ctx.currentTime, tc);
    this.ramp(b.wind, 0.1 * k.wind, tc); this.ramp(b.city, 0.06 * k.city, tc); this.ramp(b.canal, 0.08 * k.canal, tc);
    // Indoors: the outside drops and darkens, the room comes up; the Underline's club is a crowd of its own.
    const inside = this.indoor && !!p;
    this.muffle!.frequency.setTargetAtTime(inside ? 650 : 20000, this.ctx.currentTime, inside ? 0.15 : 0.3);
    this.ramp(this.outside, inside ? 0.45 : 1, tc);
    this.ramp(b.room, inside ? 0.09 * k.room : 0, tc);
    const club = inside && d === 'underline';
    const file = club ? 'club' : k.crowd > 0 ? 'crowd' : null;
    const lvl = club ? 1.8 : 2.0 * k.crowd * (inside ? 0.3 : 1);
    void this.setCrowd(file, lvl, tc);
  }

  private crowdBufs = new Map<string, Promise<AudioBuffer | null>>();
  private async setCrowd(file: string | null, lvl: number, tc: number): Promise<void> {
    const c = this.crowd, ctx = this.ctx;
    if (!c || !ctx) return;
    if (file === c.file) { this.ramp(c.node, lvl, tc); return; }
    this.ramp(c.node, 0, 0.4);
    const old = c.src; c.src = null; c.file = file;
    if (old) window.setTimeout(() => { try { old.stop(); } catch { /* ignore */ } }, 1500);
    if (!file) return;
    let p = this.crowdBufs.get(file);
    if (!p) {
      p = fetch(`${import.meta.env.BASE_URL}assets/ambience/${file}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => (b ? ctx.decodeAudioData(b) : null)).catch(() => null);
      this.crowdBufs.set(file, p);
    }
    const buf = await p;
    if (!buf || c.file !== file) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(c.node); src.start(0, Math.random() * buf.duration);
    c.src = src;
    window.setTimeout(() => { if (c.src === src) this.ramp(c.node, lvl, tc); }, 1200);
  }

  // ── spot sounds ────────────────────────────────────────────────────────────────────────────────────────────────
  private tick(): void {
    if (!this.ctx || !this.active) return;
    const p = this.district ? PROFILES[this.district] ?? (this.district === 'title' ? { spots: { thunder: [30, 60] as [number, number] } } : null) : null;
    if (!p) return;
    const now = this.ctx.currentTime;
    for (const [spot, [lo, hi]] of Object.entries(p.spots) as Array<[Spot, [number, number]]>) {
      const at = this.next.get(spot);
      if (at === undefined) { this.next.set(spot, now + lo * (0.3 + Math.random() * 0.7)); continue; }
      if (now >= at) { this.fire(spot, now + 0.05); this.next.set(spot, now + lo + Math.random() * (hi - lo)); }
    }
  }

  private panner(x: number): StereoPannerNode { const p = this.ctx!.createStereoPanner(); p.pan.value = x; return p; }

  /** One shot of band-passed noise with an envelope, into the outside group. */
  private burst(t: number, dur: number, f: number, q: number, peak: number, attack: number, rate = 1, panFrom = 0, panTo = 0, dest: AudioNode = this.outside!): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.nA; src.playbackRate.value = rate;
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    const pn = this.panner(panFrom); pn.pan.setValueAtTime(panFrom, t); pn.pan.linearRampToValueAtTime(panTo, t + dur);
    src.connect(this.filt('bandpass', f, q)).connect(g).connect(pn).connect(dest);
    src.start(t, Math.random() * 5, dur + 0.1);
  }

  private tone(t: number, f: number, dur: number, peak: number, type: OscillatorType, pan: number, ratio = 0, index = 0, lpf = 6000, dest: AudioNode = this.outside!): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    if (ratio) {
      const m = ctx.createOscillator(); m.frequency.value = f * ratio;
      const mg = this.gain(f * index); mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
      m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + dur + 0.1);
    }
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(this.filt('lowpass', lpf)).connect(g).connect(this.panner(pan)).connect(dest);
    o.start(t); o.stop(t + dur + 0.1);
  }

  private fire(spot: Spot, t: number): void {
    const ctx = this.ctx!;
    const side = Math.random() < 0.5 ? -1 : 1;
    switch (spot) {
      case 'siren': {
        // A distant wail drifting across, falling slightly in pitch as it passes.
        const dur = 9;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        const base = 700 + Math.random() * 120;
        o.frequency.setValueAtTime(base, t);
        for (let k = 0; k < 4; k++) { o.frequency.linearRampToValueAtTime(base * 1.7, t + k * 2.2 + 1.1); o.frequency.linearRampToValueAtTime(base, t + (k + 1) * 2.2); }
        o.detune.setValueAtTime(0, t); o.detune.linearRampToValueAtTime(-60, t + dur);
        const g = this.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.02, t + 3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
        const pn = this.panner(side * 0.8); pn.pan.linearRampToValueAtTime(-side * 0.6, t + dur);
        o.connect(this.filt('bandpass', 1100, 1.2)).connect(this.filt('lowpass', 1800)).connect(g).connect(pn).connect(this.outside!);
        o.start(t); o.stop(t + dur + 0.1);
        break;
      }
      case 'tram': {
        // Two bell strikes, then the tram's rumble going by.
        for (const dt of [0, 0.42]) this.tone(t + dt, 1320, 2.2, 0.03, 'sine', side * 0.5, 2.76, 1.2, 4000);
        this.burst(t + 0.3, 7, 180, 0.6, 0.05, 2.5, 0.6, side * 0.7, -side * 0.7);
        break;
      }
      case 'car':
        this.burst(t, 3.2, 1400, 0.5, 0.035, 1.4, 1, side * 0.9, -side * 0.9);
        this.burst(t, 3.2, 120, 0.7, 0.04, 1.5, 0.5, side * 0.9, -side * 0.9);
        break;
      case 'train': {
        // Under the slab: a long rumble with wheel clacks.
        this.burst(t, 10, 90, 0.7, 0.1, 3.5, 0.4, -side * 0.5, side * 0.5);
        for (let k = 0; k < 18; k++) this.burst(t + 2 + k * 0.36 + (k % 2) * 0.08, 0.25, 240, 1.5, 0.025, 0.005, 0.8, 0, 0);
        break;
      }
      case 'drip': {
        // A falling chirp, a little echo; heard indoors and out.
        const f = 1500 + Math.random() * 1200;
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.05);
        const g = this.gain(0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        const dl = ctx.createDelay(1); dl.delayTime.value = 0.13 + Math.random() * 0.1; const fb = this.gain(0.3);
        const pn = this.panner((Math.random() * 2 - 1) * 0.8);
        o.connect(g).connect(pn); pn.connect(this.out!); pn.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(this.out!);
        o.start(t); o.stop(t + 0.15);
        break;
      }
      case 'chime':
        // The Directorate's public-address chime, two falling notes, far off and reverberant.
        this.tone(t, 988, 2.6, 0.025, 'sine', side * 0.3, 1, 0.6, 5000);
        this.tone(t + 0.55, 740, 3.2, 0.025, 'sine', side * 0.3, 1, 0.6, 5000);
        events.emit('ambience:chime', { at: t });
        break;
      case 'thunder':
        this.burst(t, 6, 70, 0.6, 0.16, 0.5, 0.35, side * 0.3, -side * 0.2);
        this.burst(t + 0.15, 2.5, 300, 0.5, 0.04, 0.08, 0.5, side * 0.4, side * 0.1);
        break;
      case 'gust':
        this.burst(t, 5, 500 + Math.random() * 400, 1.2, 0.05, 2.2, 0.7, side * 0.6, -side * 0.6);
        break;
    }
  }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; window.clearInterval(this.timer); }
}

export const ambience = new Ambience();
