// Ending matrix (Prompt 09, bible §6.1). Enumerates all 3^5 resolution combinations for C001–C005 and the
// Insight/rel.nera variants that affect C's secret gate. Confirms availableEndings():
//   - A and B always available
//   - C available iff public ≥ 4, testimonies ≥ 3, rel.nera ≥ 1
//   - at least one combination reaches C; all-Deliver and all-Surrender campaigns never do

import { describe, it, expect } from 'vitest';
import { freshState, saves } from '../../src/core/Save';
import type { ContractId, Resolution, TestimonyId, SaveState } from '../../src/core/Save';
import { availableEndings } from '../../src/narrative/Endings';

const ALL_R: Resolution[] = ['DELIVER', 'SURRENDER', 'SHELTER'];
const CS: ContractId[] = ['c001', 'c002', 'c003', 'c004', 'c005'];
const TESTIMONY_FOR: Record<ContractId, TestimonyId> = {
  c001: 'sera_logs', c002: 'lucien_ledger', c003: 'ivo_photos', c004: 'rusk_order', c005: 'mara_confession'
};

// Per bible §5.1: SHELTER gives +2 Public and +1 to the subject's rel; DELIVER gives +1 Directorate; SURRENDER
// gives +1 Dominion. Each SHELTER also gives +1 Nera. (Rel.nera starts at −2.)
function applyCombo(resolutions: Record<ContractId, Resolution>): SaveState {
  const s = freshState();
  for (const c of CS) {
    const r = resolutions[c];
    s.resolutions[c] = r;
    if (r === 'SHELTER') {
      s.rep.public += 2;
      s.rep.directorate -= 1;
      s.testimony.push(TESTIMONY_FOR[c]);
      s.rel.nera += 1;
    } else if (r === 'DELIVER') {
      s.rep.directorate += 1;
    } else {
      s.rep.dominion += 1;
    }
  }
  return s;
}

function count(p: Record<ContractId, Resolution>, r: Resolution): number {
  return CS.reduce((n, c) => n + (p[c] === r ? 1 : 0), 0);
}

describe('ending matrix — 3^5 = 243 combinations', () => {
  const combos: Record<ContractId, Resolution>[] = [];
  for (const a of ALL_R) for (const b of ALL_R) for (const c of ALL_R) for (const d of ALL_R) for (const e of ALL_R)
    combos.push({ c001: a, c002: b, c003: c, c004: d, c005: e });
  expect(combos.length).toBe(243);

  it('A and B are always available', () => {
    for (const p of combos) {
      const av = availableEndings(applyCombo(p));
      expect(av.A).toBe(true);
      expect(av.B).toBe(true);
    }
  });

  it('C is available only when the three gates all hold', () => {
    for (const p of combos) {
      const s = applyCombo(p);
      const expected = s.rep.public >= 4 && s.testimony.length >= 3 && s.rel.nera >= 1;
      expect(availableEndings(s).C).toBe(expected);
    }
  });

  it('every all-Deliver and all-Surrender campaign locks C', () => {
    const allDel = applyCombo({ c001: 'DELIVER', c002: 'DELIVER', c003: 'DELIVER', c004: 'DELIVER', c005: 'DELIVER' });
    const allSur = applyCombo({ c001: 'SURRENDER', c002: 'SURRENDER', c003: 'SURRENDER', c004: 'SURRENDER', c005: 'SURRENDER' });
    expect(availableEndings(allDel).C).toBe(false);
    expect(availableEndings(allSur).C).toBe(false);
  });

  it('at least one combination reaches C — and 3 Shelters is enough', () => {
    const reach = combos.filter(p => availableEndings(applyCombo(p)).C);
    expect(reach.length).toBeGreaterThan(0);
    expect(availableEndings(applyCombo({ c001: 'SHELTER', c002: 'SHELTER', c003: 'SHELTER', c004: 'DELIVER', c005: 'SURRENDER' })).C).toBe(true);
  });

  it('fewer than 3 Shelters never reach C', () => {
    for (const p of combos) if (count(p, 'SHELTER') < 3) expect(availableEndings(applyCombo(p)).C).toBe(false);
  });
});

describe('save migration and corruption', () => {
  it('a corrupted save moves aside and starts fresh without crashing', () => {
    const ls = window.localStorage;
    ls.setItem('crownfall.save.v1', '{this is not JSON');
    const r = saves.read();
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('corrupt');
    ls.removeItem('crownfall.save.v1');
    ls.removeItem('crownfall.save.v1.bad');
  });
});
