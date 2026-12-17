import { describe, it, expect } from 'vitest';
import { availableEndings } from '../../src/narrative/Endings';
import { freshState, SaveState } from '../../src/core/Save';

function state(overrides: Partial<SaveState>): SaveState {
  return { ...freshState(), ...overrides };
}

describe('availableEndings (bible §6.1)', () => {
  it('A and B are always available', () => {
    const s = state({});
    const a = availableEndings(s);
    expect(a.A).toBe(true);
    expect(a.B).toBe(true);
  });

  it('all-SHELTER with 5 testimonies and strong nera makes C available', () => {
    const s = state({
      rep: { directorate: -3, dominion: -3, public: 8 },
      rel: { sera: 2, lucien: 1, ivo: 2, rusk: 2, mara: 1, nera: 2 },
      testimony: ['sera_logs', 'lucien_ledger', 'ivo_photos', 'rusk_order', 'mara_confession'],
      resolutions: { c001:'SHELTER', c002:'SHELTER', c003:'SHELTER', c004:'SHELTER', c005:'SHELTER' }
    });
    const a = availableEndings(s);
    expect(a.C).toBe(true);
    expect(a.blockers).toHaveLength(0);
  });

  it('only 2 testimonies: C is hidden', () => {
    const s = state({
      rep: { directorate: 0, dominion: 0, public: 6 },
      rel: { sera: 0, lucien: 0, ivo: 0, rusk: 0, mara: 0, nera: 2 },
      testimony: ['sera_logs', 'ivo_photos']
    });
    const a = availableEndings(s);
    expect(a.C).toBe(false);
    expect(a.blockers.join(',')).toMatch(/testimonies/);
  });

  it('public rep 3: C is hidden', () => {
    const s = state({
      rep: { directorate: 0, dominion: 0, public: 3 },
      rel: { sera: 0, lucien: 0, ivo: 0, rusk: 0, mara: 0, nera: 2 },
      testimony: ['sera_logs', 'ivo_photos', 'rusk_order']
    });
    const a = availableEndings(s);
    expect(a.C).toBe(false);
    expect(a.blockers.join(',')).toMatch(/public/);
  });

  it('rel.nera 0: C is hidden', () => {
    const s = state({
      rep: { directorate: 0, dominion: 0, public: 6 },
      rel: { sera: 0, lucien: 0, ivo: 0, rusk: 0, mara: 0, nera: 0 },
      testimony: ['sera_logs', 'ivo_photos', 'rusk_order']
    });
    const a = availableEndings(s);
    expect(a.C).toBe(false);
    expect(a.blockers.join(',')).toMatch(/nera/);
  });

  it('exact threshold: public 4, 3 testimonies, nera 1 makes C available', () => {
    const s = state({
      rep: { directorate: 0, dominion: 0, public: 4 },
      rel: { sera: 0, lucien: 0, ivo: 0, rusk: 0, mara: 0, nera: 1 },
      testimony: ['sera_logs', 'ivo_photos', 'rusk_order']
    });
    const a = availableEndings(s);
    expect(a.C).toBe(true);
  });
});
