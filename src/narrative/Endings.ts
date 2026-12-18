// Endings resolver (bible §6.1):
//
//   A. GUARDIAN  → always available.
//   B. SOVEREIGN → always available.
//   C. FREE CITY → available iff Public rep ≥ 4, testimonies ≥ 3, rel.nera ≥ 1.

import { SaveState } from '../core/Save';
import endingsJson from '../content/endings.json';
import type { EndingLine, EndingsFile, EpiloguePerson } from '../content/types';
import type { Resolution } from '../core/Save';
import { holds } from './Dialogue';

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

// ── Ending sequences and epilogue cards (Prompt 07 writes them; Prompt 09 stages them) ─────────────────────────────

const ENDINGS = endingsJson as unknown as EndingsFile;

/** The narration and the spoken lines of an ending, filtered by the cast state of the current save (bible §6.4). */
export function endingSequence(id: EndingId): { title: string; text: string[]; lines: EndingLine[] } {
  const e = ENDINGS.endings.find(x => x.id === id);
  if (!e) throw new Error(`no ending ${id}`);
  return { title: e.title, text: e.tier1.text, lines: e.tier1.lines.filter(l => holds(l.when)) };
}

/** One card per contract person, chosen by their resolution (the 15 resolution-only variants, bible §6.3). */
export function epilogueCards(s: SaveState): Array<{ person: EpiloguePerson; resolution: Resolution; text: string }> {
  const order: Array<[EpiloguePerson, 'c001' | 'c002' | 'c003' | 'c004' | 'c005']> = [['sera', 'c001'], ['lucien', 'c002'], ['ivo', 'c003'], ['rusk', 'c004'], ['mara', 'c005']];
  return order.flatMap(([person, c]) => {
    const r = s.resolutions[c];
    return r ? [{ person, resolution: r, text: ENDINGS.epilogue[person][r] }] : [];
  });
}
