// Spoiler seals: which sealed sections the player's progress has opened. Reads the narrative store through its
// public API only; the book keeps no flag system of its own (manual breaks live in crownfall.book.v1).

import type { ContractId, EndingId, SaveState } from '../core/Save';

export interface ProgressView {
  contractComplete(id: ContractId): boolean;
  state(): SaveState;
}

const CONTRACTS: ContractId[] = ['c001', 'c002', 'c003', 'c004', 'c005'];

/** Unlock keys: c001–c005 (that contract complete), `ending` (any ending seen), `ending:A|B|C`, `manual` (never). */
export function autoUnlocked(key: string, p: ProgressView): boolean {
  if ((CONTRACTS as string[]).includes(key)) return p.contractComplete(key as ContractId);
  const seen = p.state().endingsSeen;
  if (key === 'ending') return seen.length > 0;
  const m = /^ending:([ABC])$/.exec(key);
  if (m) return seen.includes(m[1] as EndingId);
  return false;
}

/** The line printed on a seal's cover, saying what opens it. */
export function unlockHint(key: string): string {
  if ((CONTRACTS as string[]).includes(key)) return `Opens after Contract ${key.slice(1)}`;
  if (key === 'ending') return 'Unlocked by completing the game';
  const m = /^ending:([ABC])$/.exec(key);
  if (m) return 'Unlocked by reaching this ending';
  return 'Sealed';
}

export function isOpen(id: string, key: string, p: ProgressView, broken: ReadonlySet<string>): boolean {
  return broken.has(id) || autoUnlocked(key, p);
}

/** Record the ending on the narrative store so autoUnlocked() opens the book essays sealed to it. The book
 * reader re-reads on open; nothing else is needed. */
export function unlockFromEnding(_id: EndingId): void { /* endings are already recorded by narrative.recordEnding */ }
