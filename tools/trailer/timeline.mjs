// Resolve a cut into absolute frames and seconds, and its sound cues (Prompt 12).
import { readFileSync, existsSync } from 'node:fs';
import { CUTS, BEAT, FPS, frameOf } from './cut.mjs';

const RAW = 'marketing/raw';
const json = p => JSON.parse(readFileSync(p, 'utf8'));

/** The game's own event → cue table (src/audio/EventMap.ts), read as text so tools never import src/ at runtime. */
export function eventCues() {
  const src = readFileSync('src/audio/EventMap.ts', 'utf8');
  const out = {};
  for (const m of src.matchAll(/'([a-z0-9:._-]+)':\s*\{([^}]*)\}/g)) {
    const cue = /cue:\s*'([a-z.]+)'/.exec(m[2]); if (!cue) continue;
    const vol = /volume:\s*([\d.]+)/.exec(m[2]);
    out[m[1]] = { cue: cue[1], volume: vol ? +vol[1] : 1 };
  }
  return out;
}

function resolveFrom(seg) {
  if (typeof seg.from === 'number') return seg.from;
  const m = /^parry-(\d+)$/.exec(seg.from ?? '');
  if (m) {
    const ev = existsSync(`${RAW}/${seg.shot}/events.json`) ? json(`${RAW}/${seg.shot}/events.json`) : [];
    const hit = ev.find(e => e.heard.some(n => /parry|reflect/.test(n)));
    return Math.max(0, (hit ? hit.frame : 100) - +m[1]);
  }
  return 0;
}

export function resolve(cutName) {
  const cut = CUTS[cutName];
  let beat = 0;
  const segs = cut.segments.map(s => {
    const startBeat = beat; beat += s.beats;
    const f0 = frameOf(startBeat), f1 = frameOf(beat);
    return { ...s, startBeat, t0: f0 / FPS, frames: f1 - f0, f0, from: s.shot ? resolveFrom(s) : 0 };
  });
  const totalFrames = frameOf(beat);
  return { name: cut.name, segs, totalBeats: beat, totalFrames, seconds: totalFrames / FPS };
}

export function soundPlan(cutName) {
  const { segs, totalBeats, seconds } = resolve(cutName);
  const cues = eventCues();
  const modes = [{ beat: 0, mode: 'title' }], sfx = [], thunder = [0.15];
  let explore = false;
  for (const s of segs) {
    if (s.mode) modes.push({ beat: s.startBeat, mode: s.mode });
    if (!explore && s.shot?.startsWith('D')) { modes.push({ beat: s.startBeat, mode: 'explore' }); explore = true; }
    if (s.hit) sfx.push({ t: s.t0 + 0.02, id: s.hit, volume: 1 });
    if (s.thunder) thunder.push(s.t0);
    if (s.shot && existsSync(`${RAW}/${s.shot}/events.json`)) {
      for (const e of json(`${RAW}/${s.shot}/events.json`)) {
        if (e.frame < s.from || e.frame >= s.from + s.frames) continue;
        for (const n of e.heard) { const c = cues[n]; if (c && !c.cue.startsWith('music.') && !c.cue.startsWith('ambience.')) sfx.push({ t: s.t0 + (e.frame - s.from) / FPS, id: c.cue, volume: c.volume }); }
      }
    }
  }
  modes.sort((a, b) => a.beat - b.beat);
  return { seconds: seconds + 0.6, bpm: 60 / BEAT, modes, levels: [], thunder, sfx, fadeOut: 1.6, totalBeats };
}
