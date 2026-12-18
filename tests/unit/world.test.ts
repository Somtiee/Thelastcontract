// Prompt 05 tests: every id in world-ids.json resolves to a real position in its district; all 12 clues have a
// matching interactable; the four district builders run without throwing.

import { describe, it, expect, afterAll } from 'vitest';
import * as THREE from 'three';
import clues from '../../src/content/clues.json';
import ids from '../../src/content/world-ids.json';
import { buildOldVeyra } from '../../src/world/districts/OldVeyra';
import { buildUnderline } from '../../src/world/districts/Underline';
import { buildGlassDistrict } from '../../src/world/districts/GlassDistrict';
import { buildSpire } from '../../src/world/districts/Spire';
import type { Level } from '../../src/world/Level';

const built: Record<string, Level> = {
  'old-veyra': buildOldVeyra(),
  'underline': buildUnderline(),
  'glass': buildGlassDistrict(),
  'spire': buildSpire()
};
afterAll(() => { for (const l of Object.values(built)) l.dispose(); });

describe('districts build', () => {
  for (const [name, l] of Object.entries(built)) {
    it(`${name} builds with a root, collision and spawn`, () => {
      expect(l.root).toBeInstanceOf(THREE.Group);
      expect(l.collision.bvh).not.toBeNull();
      expect(l.spawn.pos).toBeInstanceOf(THREE.Vector3);
      expect(Object.keys(l.points).length).toBeGreaterThan(0);
    });
  }
});

describe('world-ids.json resolves against district points', () => {
  const byId: Record<string, Set<string>> = {};
  for (const [name, l] of Object.entries(built)) byId[name] = new Set(Object.keys(l.points));

  const steps: { step: string; district: string; id: string }[] = [];
  const idsAny = ids as any;
  for (const key of Object.keys(idsAny)) {
    const rec = idsAny[key];
    if (!rec || typeof rec !== 'object') continue;
    if (rec.district && Array.isArray(rec.ids)) for (const id of rec.ids) steps.push({ step: key, district: rec.district, id });
    if (rec.district_a && Array.isArray(rec.ids_a)) for (const id of rec.ids_a) steps.push({ step: key, district: rec.district_a, id });
    if (rec.district_b && Array.isArray(rec.ids_b)) for (const id of rec.ids_b) steps.push({ step: key, district: rec.district_b, id });
  }

  it('has at least one id per contract step', () => {
    for (const k of ['prologue', 'c001', 'c002', 'c003', 'c004', 'c005', 'c006']) {
      expect(steps.some(s => s.step === k)).toBe(true);
    }
  });
  it('every id resolves to a real point in its district', () => {
    const missing = steps.filter(s => !byId[s.district]?.has(s.id));
    expect(missing).toEqual([]);
  });
  it('each arena centre resolves too', () => {
    const missing: string[] = [];
    for (const key of Object.keys(idsAny)) {
      const rec = idsAny[key];
      if (!rec?.arenas) continue;
      const district = rec.district ?? rec.district_a;
      for (const a of rec.arenas) if (!byId[district]?.has(a.centre)) missing.push(`${key}.${a.id}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('all 12 clues register as interactables', () => {
  it('each clue.XX from clues.json is registered somewhere', () => {
    const interactables = new Set<string>();
    for (const l of Object.values(built)) for (const it of l.interactables) interactables.add(it.id);
    const missing = (clues as { id: string }[]).map(c => c.id).filter(id => !interactables.has(id));
    expect(missing).toEqual([]);
  });
  it('a clue is placed in the district it belongs to (per clues.json)', () => {
    const wrong: string[] = [];
    for (const c of clues as { id: string; district: string }[]) {
      const level = (built as Record<string, Level>)[c.district];
      if (!level || !level.interactables.some(it => it.id === c.id)) wrong.push(c.id);
    }
    expect(wrong).toEqual([]);
  });
});
