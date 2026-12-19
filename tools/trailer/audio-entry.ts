// Offline render of the game's own soundtrack for the trailer (Prompt 12). It imports the shipped Score (src/audio/
// Score.ts) and Procedural SFX (src/audio/Procedural.ts) unchanged, wires them exactly as Score.boot() does, and plays
// them into an OfflineAudioContext on the trailer's beat plan. Bundled by tools/trailer/audio.mjs; never part of src/.
import { Score } from '../../src/audio/Score';
import { makeProcedural } from '../../src/audio/Procedural';

type Mode = 'title' | 'explore' | 'combat';
export interface Plan {
  seconds: number;
  bpm: number;
  modes: { beat: number; mode: Mode }[];          // mode changes, on beats
  levels: { t: number; r: number }[];              // music level (1 = the game's normal mix; 0.35 = dialogue)
  thunder: number[];                               // seconds
  sfx: { t: number; id: string; volume?: number }[];
  fadeOut: number;                                 // seconds of fade at the end
}

async function render(plan: Plan): Promise<string> {
  const sr = 48000;
  const off = new OfflineAudioContext(2, Math.ceil(sr * plan.seconds), sr);
  const master = off.createGain(); master.connect(off.destination);
  master.gain.setValueAtTime(1, Math.max(0, plan.seconds - plan.fadeOut));
  master.gain.linearRampToValueAtTime(0.0001, plan.seconds);

  // The same graph as Score.boot(), on the offline context.
  const s = new Score() as unknown as Record<string, any>;
  s.ctx = off;
  s.music = off.createGain(); s.music.gain.value = 0.55; s.music.connect(master);
  s.amb = off.createGain(); s.amb.gain.value = 1; s.amb.connect(master);
  s.combatGain = off.createGain(); s.combatGain.gain.value = 0; s.combatGain.connect(s.music);
  s.pulseGain = off.createGain(); s.pulseGain.gain.value = 0; s.pulseGain.connect(s.music);
  s.arpGain = off.createGain(); s.arpGain.gain.value = 0;
  const beat = 60 / plan.bpm;
  s.delay = off.createDelay(2); s.delay.delayTime.value = beat * 0.75;
  const fb = off.createGain(); fb.gain.value = 0.38;
  const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
  s.arpGain.connect(s.music); s.arpGain.connect(s.delay);
  s.delay.connect(lp); lp.connect(fb); fb.connect(s.delay); lp.connect(s.music);
  s.startRain();

  const modeAt = (i: number): Mode => { let m: Mode = 'title'; for (const c of plan.modes) if (c.beat <= i) m = c.mode; return m; };
  let last: Mode | null = null;
  for (let i = 0; i * beat < plan.seconds; i++) {
    const t = i * beat;
    const m = modeAt(i);
    s.mode = m;
    if (m !== last) { s.applyMode(t); last = m; }
    s.playBeat(i, t);
  }
  for (const l of plan.levels) s.music.gain.setTargetAtTime(0.55 * l.r, l.t, 0.25);
  for (const t of plan.thunder) s.thunder(t);

  // SFX through the game's Procedural synth, which plays "now": suspend the render at each cue time.
  const sfxBus = off.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  const proc = makeProcedural(off as unknown as AudioContext, { duckNode: () => sfxBus });
  const q = 128 / sr;
  const groups = new Map<number, Plan['sfx']>();
  for (const c of plan.sfx) { const k = Math.round(c.t / q) * q; groups.set(k, [...(groups.get(k) ?? []), c]); }
  for (const [t, cues] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    if (t <= 0 || t >= plan.seconds) continue;
    void off.suspend(t).then(() => { for (const c of cues) proc.play(c.id, { bus: 'sfx', volume: c.volume ?? 1 }); void off.resume(); });
  }

  const buf = await off.startRendering();
  // 16-bit PCM WAV, base64.
  const n = buf.length, ch = 2, bytes = 44 + n * ch * 2;
  const dv = new DataView(new ArrayBuffer(bytes));
  const w = (o: number, str: string) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true);
  dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0, o = 44; i < n; i++) { for (const v of [L[i]!, R[i]!]) { dv.setInt16(o, Math.max(-1, Math.min(1, v)) * 32767, true); o += 2; } }
  const u8 = new Uint8Array(dv.buffer); let bin = '';
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(bin);
}

(window as unknown as { renderTrailerAudio: typeof render }).renderTrailerAudio = render;
