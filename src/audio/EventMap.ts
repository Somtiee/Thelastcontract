// Event → sound mapping (Prompt 10). The audio-coverage tool reads AUDIO_EVENTS to verify every event the
// game emits has a mapping (either a cue or an explicit `null` meaning: silent on purpose). Keep this in
// sync with src/core/Events.ts.

import { events } from '../core/Events';
import { audio } from './AudioManager';
import type { BusId } from './AudioManager';

export interface Mapping { cue: string | null; bus?: Exclude<BusId, 'master'>; radio?: boolean; volume?: number }

export const AUDIO_EVENTS: Record<string, Mapping> = {
  'audio:started':      { cue: null },
  'level:enter':        { cue: null },   // Music and Ambience switch scene (src/audio/Music.ts, Ambience.ts)
  'ambience:chime':     { cue: null },   // the chime itself is synthesised by Ambience; Barks follows it with a broadcast
  'bark':               { cue: null },   // the bark is the voice line (src/ui/Barks.ts)
  'narration:line':     { cue: null },   // the narrator's line is the voice (src/ui/Narration.ts)
  'narration:end':      { cue: null },
  'subtitle':           { cue: null },   // text only (src/ui/Barks.ts shows it)
  'city:dressed':       { cue: null },
  'broadcast:message':  { cue: null },
  'contract:consequences': { cue: null },
  'combat:swing':       { cue: null },                               // handled below (light / heavy)
  'combat:impact':      { cue: null },                               // handled below (light / heavy / kill)
  'combat:whiff':       { cue: null },
  'contract:resolved':  { cue: 'contract.stamp', bus: 'sfx', volume: 0.8 },
  'dialogue:choice':    { cue: 'ui.focus', bus: 'sfx', volume: 0.4 },
  'dialogue:cue':       { cue: null },
  'dialogue:end':       { cue: null },
  'dialogue:line':      { cue: null },
  'dialogue:start':     { cue: 'ui.confirm', bus: 'sfx', volume: 0.4 },
  'duel:hit':           { cue: 'combat.strike', bus: 'sfx', volume: 0.5 },
  'duel:yield':         { cue: 'enemy.defeated', bus: 'sfx', volume: 0.9 },
  'echo:ping':          { cue: 'ui.toggle', bus: 'sfx', volume: 0.3 },
  'encounter:end':      { cue: 'ui.start', bus: 'sfx', volume: 0.5 },
  'encounter:start':    { cue: 'music.combat', bus: 'music', volume: 0.6 },
  'ending:end':         { cue: null },
  'ending:reached':     { cue: null },
  'ending:start':       { cue: 'music.ending', bus: 'music', volume: 0.8 },
  'enemy:defeated':     { cue: 'enemy.defeated', bus: 'sfx', volume: 0.35 },
  'finale:reveal':      { cue: 'finale.reveal', bus: 'music', volume: 0.9 },
  'fx:ring':            { cue: null },
  'fx:spark':           { cue: null },
  'hit:land':           { cue: null },                               // handled below: machine-on-machine only
  'hit:parry':          { cue: 'combat.parry', bus: 'sfx' },
  'hit:shockwave':      { cue: 'combat.shockwave', bus: 'sfx' },
  'input:action':       { cue: null },
  'input:pointerlock':  { cue: null },
  'insight:gain':       { cue: 'ui.confirm', bus: 'sfx', volume: 0.6 },
  'interact:focus':     { cue: null },
  'interact:use':       { cue: 'ui.confirm', bus: 'sfx', volume: 0.5 },
  'mission:complete':   { cue: 'ui.start', bus: 'sfx', volume: 0.6 },
  'mission:flag':       { cue: null },
  'mission:step':       { cue: 'ui.toggle', bus: 'sfx', volume: 0.4 },
  'notice':             { cue: 'notice', bus: 'sfx', volume: 0.4 },
  'pause:change':       { cue: null },
  'perf:toggle':        { cue: null },
  'player:dash':        { cue: 'player.dash', bus: 'sfx' },
  'player:death':       { cue: 'combat.shockwave', bus: 'sfx', volume: 0.9 },
  'player:defeat':      { cue: 'combat.shockwave', bus: 'sfx', volume: 0.6 },
  'player:footstep':    { cue: 'player.footstep', bus: 'sfx', volume: 0.6 },
  'player:glide':       { cue: null },
  'player:hit':         { cue: 'hit.land', bus: 'sfx', volume: 0.7 },
  'player:integrity':   { cue: null },
  'player:jump':        { cue: 'player.jump', bus: 'sfx' },
  'player:land':        { cue: 'player.land', bus: 'sfx' },
  'player:resonance':   { cue: null },
  'player:respawn':     { cue: 'ui.start', bus: 'sfx', volume: 0.4 },
  'player:splash':      { cue: 'player.land', bus: 'sfx', volume: 0.7 },
  'player:vault':       { cue: 'player.land', bus: 'sfx', volume: 0.5 },
  'ready':              { cue: null },
  'rep:change':         { cue: 'rep.pulse', bus: 'sfx', volume: 0.6 },
  'rep:pulse':          { cue: null },
  'save:read':          { cue: null },
  'save:write':         { cue: null },
  'settings:change':    { cue: null },
  'state:enter':        { cue: null },
  'state:exit':         { cue: null },
  'ui:screen':          { cue: null },
  'ui:sound':           { cue: null },                               // handled below by kind
  'viewport:resize':    { cue: null },
  'world:apply':        { cue: null }
};

/** Install the automatic bindings. Returns an unsubscribe. */
export function installAudioBindings(): () => void {
  const offs: Array<() => void> = [];
  for (const [ev, m] of Object.entries(AUDIO_EVENTS)) {
    if (!m.cue) continue;
    const cue = m.cue; const bus = m.bus ?? 'sfx'; const volume = m.volume;
    offs.push(events.on(ev as Parameters<typeof events.on>[0], () => audio.play(cue, { bus, volume })));
  }
  offs.push(events.on('ui:sound', e => audio.play(`ui.${e.kind}`, { bus: 'sfx' })));
  // Combat: the swing on the clip's start, the impact on its contact frame (the player's strike leads the mix).
  offs.push(events.on('combat:swing', e => audio.play(e.heavy ? 'combat.swing.heavy' : 'combat.swing', { bus: 'sfx' })));
  offs.push(events.on('combat:impact', e => audio.play(e.kill ? 'combat.kill' : e.heavy ? 'combat.impact.heavy' : 'combat.impact', { bus: 'sfx' })));
  // Player strikes sound through combat:impact; hits between machines (C003) and on the player keep a plain cue.
  offs.push(events.on('hit:land', e => {
    if (e.kind === 'enemy' && e.by === 'player') return;
    audio.play('hit.land', { bus: 'sfx', volume: e.kind === 'player' ? 0.9 : 0.6 });
  }));
  return () => { for (const o of offs) o(); };
}
