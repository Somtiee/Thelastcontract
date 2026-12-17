// Endings resolver (bible §6.1):
//
//   A. GUARDIAN  → always available.
//   B. SOVEREIGN → always available.
//   C. FREE CITY → available iff Public rep ≥ 4, testimonies ≥ 3, rel.nera ≥ 1.

import { SaveState } from '../core/Save';

export type EndingId = 'A' | 'B' | 'C';

export interface EndingAvailability {
  A: true;
  B: true;
  C: boolean;
  blockers: string[];   // human-readable reasons C is hidden
}

export function availableEndings(s: SaveState): EndingAvailability {
  const blockers: string[] = [];
  if (s.rep.public < 4) blockers.push(`public ${s.rep.public} < 4`);
  if (s.testimony.length < 3) blockers.push(`testimonies ${s.testimony.length} < 3`);
  if (s.rel.nera < 1) blockers.push(`nera ${s.rel.nera} < 1`);
  return { A: true, B: true, C: blockers.length === 0, blockers };
}

// The full list for UI consumers.
export function endingList(s: SaveState): Array<{ id: EndingId; available: boolean }> {
  const av = availableEndings(s);
  return [
    { id: 'A', available: true },
    { id: 'B', available: true },
    { id: 'C', available: av.C }
  ];
}
