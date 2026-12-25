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

// Dec 2026: the Spire's ramp stopped at 4.5 m and its landing markers stood over the hollow centre of each landing,
// so the Crown Chamber (and the ending) could not be reached on foot. These checks walk the geometry as a capsule
// would: floor under every marker at its own height, and a ramp from the base to the chamber door with no step over
// the controller's 0.35 m, head room all the way, and a bridge onto each landing.
describe('the Spire can be climbed on foot', () => {
  const l = built['spire']!;
  const down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
  const floorAt = (x: number, z: number, fromY: number): number | null => {
    const h = l.collision.raycast(new THREE.Vector3(x, fromY, z), down, 6);
    return h ? h.point.y : null;
  };
  it('every landing marker and the chamber stand on floor at their own height', () => {
    for (const n of ['spire_base', 'spire_arena1', 'spire_arena2', 'spire_arena3', 'spire_chamber']) {
      const p = l.points[n]!.pos;
      const y = floorAt(p.x, p.z, p.y + 1);
      expect(y, `${n} has floor under it`).not.toBeNull();
      expect(Math.abs(y! - (p.y - 0.2)), `${n} floor is at its height`).toBeLessThan(0.3);
    }
  });
  it('the ramp climbs from the base to the chamber door in steps a capsule can take, with head room', () => {
    const R = 12.5, A0 = -Math.PI / 2, turns = 2.5, rise = 20, n = 900;
    let last = 0, highest = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = A0 + t * turns * Math.PI * 2;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      const y = floorAt(x, z, t * rise + 1.2);
      expect(y, `floor on the ramp at ${(t * 100).toFixed(0)} %`).not.toBeNull();
      expect(y! - last, `step at ${(t * 100).toFixed(0)} %`).toBeLessThan(0.35);
      const roof = l.collision.raycast(new THREE.Vector3(x, y! + 0.05, z), up, 2.2);
      expect(roof, `head room on the ramp at ${(t * 100).toFixed(0)} %`).toBeNull();
      last = y!; highest = Math.max(highest, y!);
    }
    expect(highest).toBeGreaterThan(19.7);
  });
  it('a bridge joins the ramp to each landing and to the chamber door', () => {
    const legs: [number, number, number, string][] = [[0, 12.5, 4, 'spire_arena1'], [12.5, 0, 10, 'spire_arena2'], [0, -12.5, 16, 'spire_arena3'], [0, 12.5, 20, 'spire_chamber']];
    for (const [x0, z0, y, n] of legs) {
      const p = l.points[n]!.pos;
      for (let k = 0; k <= 20; k++) {
        const x = x0 + (p.x - x0) * k / 20, z = z0 + (p.z - z0) * k / 20;
        const f = floorAt(x, z, y + 1.2);
        expect(f, `floor from the ramp to ${n} (${k}/20)`).not.toBeNull();
        expect(Math.abs(f! - y), `level from the ramp to ${n} (${k}/20)`).toBeLessThan(0.35);
      }
    }
  });
});
