// The one ability registry (bible §8.5). Unlocks live in the narrative store's `unlockedAbilities`; this module only
// describes the nodes and answers "may the player do X?". Prompt 06 adds the combat effects to the same table, and the
// ability screen (K) reads it. There is no second flag system.

import type { AbilityId } from '../core/Save';
import { narrative } from '../narrative/Store';

export type Tree = 'ghost' | 'mind' | 'resonance';

export interface AbilityNode {
  id: AbilityId;
  tree: Tree;
  tier: 1 | 2 | 3;
  name: string;
  cost: number;      // Insight points (tier I is free at the start)
  summary: string;
}

export const ABILITIES: Record<AbilityId, AbilityNode> = {
  ghost1: { id: 'ghost1', tree: 'ghost', tier: 1, name: 'Phase Dash', cost: 0, summary: 'Q: 6 m in 0.18 s, untouchable for 0.15 s. 0.8 s cooldown.' },
  ghost2: { id: 'ghost2', tree: 'ghost', tier: 2, name: 'Glide + Double Dash', cost: 1, summary: 'Hold Space in the air to glide (fall ≤ 2.5 m/s). Two dash charges.' },
  ghost3: { id: 'ghost3', tree: 'ghost', tier: 3, name: 'Shadow Step', cost: 2, summary: 'C: 4 s unseen by Wardens.' },
  mind1: { id: 'mind1', tree: 'mind', tier: 1, name: 'Echo Sense', cost: 0, summary: 'F: reveals clues, enemies and routes within 25 m.' },
  mind2: { id: 'mind2', tree: 'mind', tier: 2, name: 'Insight', cost: 1, summary: 'Insight dialogue options (✦); clue highlights at 40 m.' },
  mind3: { id: 'mind3', tree: 'mind', tier: 3, name: 'Recall', cost: 2, summary: 'Reconstructs a scene memory; one more ✦ option per conversation.' },
  resonance1: { id: 'resonance1', tree: 'resonance', tier: 1, name: 'Pulse Strike + Aegis', cost: 0, summary: 'LMB: 3-hit combo. RMB: parry.' },
  resonance2: { id: 'resonance2', tree: 'resonance', tier: 2, name: 'Shockwave', cost: 1, summary: 'R: area knockback, spends Resonance.' },
  resonance3: { id: 'resonance3', tree: 'resonance', tier: 3, name: 'Overdrive', cost: 2, summary: 'V: 6 s of doubled strike speed and auto-parry.' }
};

/** Movement gates read by the controller. */
export const GATES = {
  dash: 'ghost1',
  glide: 'ghost2',
  doubleDash: 'ghost2',
  shadowStep: 'ghost3'
} as const satisfies Record<string, AbilityId>;

export function hasAbility(id: AbilityId): boolean {
  return narrative.state().unlockedAbilities.includes(id);
}

export function can(gate: keyof typeof GATES): boolean {
  return hasAbility(GATES[gate]);
}

/** Prompt 07's dialogue runner reads this: an option is available if MIND II is owned, or any of the option's
 *  linked clues has been found. Pass the option's id (any string) and the clue ids it unlocks on. */
export function isInsightAvailable(_optionId: string, linkedClues: string[] = []): boolean {
  if (hasAbility('mind2')) return true;
  const state = narrative.state();
  return linkedClues.some(id => state.clues.includes(id));
}
