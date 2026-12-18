// Finale orchestration (Prompt 09, bible §5.9 and §6). This module:
//  • exposes `revealSubject006()` — which drives the C006 reveal card in the Hollow List, sets the flag
//    and emits a `finale:reveal` event for audio/VFX.
//  • computes the Spire ascent waves: the faction with the lowest rep sends forces; both do if both ≤ 0.
//  • holds helpers for the Crown Chamber (the 07 dialogue entry point and the final-choice branch).

import { events } from '../core/Events';
import { narrative } from './Store';
import type { SaveState } from '../core/Save';
import type { EnemyKind, Faction } from '../combat/Enemy';
import type { Encounter } from '../combat/EncounterDirector';

export interface SpirePlan {
  factions: Faction[];           // which side(s) send forces (warden, hound or both)
  boss: EnemyKind;               // 'warden-sentinel' for Directorate, 'hound' (alpha) for Dominion
}

/** Which faction(s) oppose Wraith in the Spire ascent, from §5.9. */
export function spirePlan(s: SaveState): SpirePlan {
  const dRep = s.rep.directorate;
  const uRep = s.rep.dominion;
  const both = dRep <= 0 && uRep <= 0;
  if (both) return { factions: ['warden', 'hound'], boss: dRep <= uRep ? 'warden-sentinel' : 'hound' };
  return dRep <= uRep
    ? { factions: ['warden'], boss: 'warden-sentinel' }
    : { factions: ['hound'],  boss: 'hound' };
}

/** Build the three ascent encounters (one per landing) from the current save. */
export function spireEncounters(s: SaveState): [Encounter, Encounter, Encounter] {
  const p = spirePlan(s);
  const mkWave = (kinds: EnemyKind[], at: string): { spawns: Array<{ kind: EnemyKind; at: string; faction: Faction }> } => ({
    spawns: kinds.map(kind => ({ kind, at, faction: kind === 'hound' ? 'hound' : 'warden' }))
  });
  const sidePick: EnemyKind[] = p.factions.includes('warden') && p.factions.includes('hound')
    ? ['warden-drone', 'hound']
    : p.factions[0] === 'warden' ? ['warden-drone', 'warden-drone'] : ['hound', 'hound'];
  const a1: Encounter = {
    id: 'finale.ascent.1', arena: 'spire.arena1', radius: 7, winCondition: 'clearAll',
    waves: [mkWave(sidePick, 'spire_arena1')]
  };
  const a2: Encounter = {
    id: 'finale.ascent.2', arena: 'spire.arena2', radius: 7, winCondition: 'clearAll',
    waves: [mkWave([...sidePick, 'warden-frame'], 'spire_arena2')]
  };
  const a3: Encounter = {
    id: 'finale.ascent.3', arena: 'spire.arena3', radius: 7, winCondition: 'clearAll',
    waves: [mkWave([p.boss], 'spire_arena3')]
  };
  return [a1, a2, a3];
}

/** Open the C006 dossier card in the Hollow List. Idempotent. */
export function revealSubject006(): void {
  if (narrative.state().flags['subject006Revealed'] === true) return;
  narrative.setFlag('subject006Revealed', true);
  narrative.revealShard();
  events.emit('finale:reveal', { at: Date.now() });
}

/** The final-choice shortcut: record the ending choice, then let ending sequencer run. */
export function chooseEnding(id: 'A' | 'B' | 'C'): void {
  narrative.setFlag('finalChoice', id);
  narrative.recordEnding(id);
  events.emit('ending:reached', { id });
}
