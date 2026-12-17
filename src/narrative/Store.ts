// Narrative store: pure reducers over the SaveState.
// Only this module mutates narrative state; everything else emits actions.

import { events } from '../core/Events';
import { saves, SaveState, Resolution, ContractId, TestimonyId, AbilityId, EndingId } from '../core/Save';

export type FactionKey = 'directorate' | 'dominion' | 'public';
export type RelKey = keyof SaveState['rel'];

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export const narrative = {
  state(): SaveState { return saves.get(); },

  addRep(faction: FactionKey, delta: number): number {
    const s = saves.get();
    const next = clamp(s.rep[faction] + delta, -10, 10);
    saves.patch({ rep: { ...s.rep, [faction]: next } });
    events.emit('rep:change', { faction, delta, total: next });
    return next;
  },

  addRel(key: RelKey, delta: number): number {
    const s = saves.get();
    const next = clamp(s.rel[key] + delta, -3, 3);
    saves.patch({ rel: { ...s.rel, [key]: next } });
    return next;
  },

  addInsight(delta: number): number {
    const s = saves.get();
    const next = clamp(s.insight + delta, 0, 20);
    saves.patch({ insight: next });
    return next;
  },

  foundClue(id: string): boolean {
    const s = saves.get();
    if (s.clues.includes(id)) return false;
    saves.patch({ clues: [...s.clues, id] });
    // Insight: 1 point per 3 clues.
    const nextClues = s.clues.length + 1;
    if (nextClues > 0 && nextClues % 3 === 0) this.addInsight(1);
    return true;
  },

  grantTestimony(id: TestimonyId): boolean {
    const s = saves.get();
    if (s.testimony.includes(id)) return false;
    saves.patch({ testimony: [...s.testimony, id] });
    return true;
  },

  unlockAbility(id: AbilityId): boolean {
    const s = saves.get();
    if (s.unlockedAbilities.includes(id)) return false;
    saves.patch({ unlockedAbilities: [...s.unlockedAbilities, id] });
    return true;
  },

  resolveContract(id: ContractId, resolution: Resolution): void {
    const s = saves.get();
    saves.patch({ resolutions: { ...s.resolutions, [id]: resolution } });
    events.emit('contract:resolved', { id, resolution });
  },

  markDialogueSeen(nodeId: string): void {
    const s = saves.get();
    if (!s.seenDialogue.includes(nodeId)) {
      saves.patch({ seenDialogue: [...s.seenDialogue, nodeId] });
    }
  },

  recordEnding(e: EndingId): void {
    const s = saves.get();
    if (!s.endingsSeen.includes(e)) {
      saves.patch({ endingsSeen: [...s.endingsSeen, e] });
      events.emit('ending:reached', { id: e });
    }
  },

  setFlag(k: string, v: boolean | number | string): void {
    const s = saves.get();
    saves.patch({ flags: { ...s.flags, [k]: v } });
  },

  revealShard(): void { saves.patch({ shardRevealed: true }); },

  /** A contract counts as complete once its resolution is recorded, or its `<id>Complete` flag is set (dev hooks,
   *  tests and later prompts may set the flag directly). Read-only; the book's spoiler seals use it. */
  contractComplete(id: ContractId): boolean {
    const s = saves.get();
    return s.resolutions[id] !== undefined || s.flags[`${id}Complete`] === true;
  },

  // Derived — testimonies count, shelters count.
  testimonyCount(): number { return saves.get().testimony.length; },
  shelterCount(): number {
    const r = saves.get().resolutions;
    return (['c001','c002','c003','c004','c005'] as ContractId[])
      .map(id => r[id]).filter(x => x === 'SHELTER').length;
  }
};
