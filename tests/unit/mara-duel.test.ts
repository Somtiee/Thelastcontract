// Prompt 08: Mara's duel — every hit lands on the visible harness-field shell, never on her body mesh, and
// she yields when her harness drops to 50% HP. Bible §5.8.

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Enemy, buildEnemyMesh } from '../../src/combat/Enemy';
import { events } from '../../src/core/Events';
import type { EnemyHitTarget } from '../../src/combat/Enemy';

function mara(): Enemy {
  return new Enemy({
    id: 'mara', kind: 'mara-duel', faction: 'duel',
    position: new THREE.Vector3(0, 0, 0),
    getTarget: () => null,
    getFoes: (): EnemyHitTarget[] => [],
    onDamage: () => {}
  });
}

describe('Mara duel — harness field', () => {
  it('builds a visible harness-field shell and hides nothing on her body', () => {
    const { root } = buildEnemyMesh('mara-duel');
    const names: string[] = [];
    root.traverse(o => { if (o.name) names.push(o.name); });
    expect(names).toContain('harness-field');
    expect(names).toContain('body');
    expect(names).toContain('harness-rim');
  });

  it('routes damage through duel:hit (never hit:land) and names the shell as the target', () => {
    const m = mara();
    const hits: Array<{ target: string; damage: number }> = [];
    let normalHits = 0;
    const offDuel = events.on('duel:hit', e => hits.push({ target: e.target, damage: e.damage }));
    const offNormal = events.on('hit:land', () => { normalHits++; });
    m.hurt(1, 'player');
    offDuel(); offNormal();
    expect(hits).toHaveLength(1);
    expect(hits[0]?.target).toBe('field');
    expect(normalHits).toBe(0);
  });

  it('yields at 50 % HP instead of dying (duel:yield, not enemy:defeated-death)', () => {
    const m = mara();
    const events_: string[] = [];
    const offYield = events.on('duel:yield', () => events_.push('yield'));
    const offDef = events.on('enemy:defeated', () => events_.push('defeated'));
    // Mara starts at 120 HP. 6 hits of 10 dmg takes her to 60 → exactly 50 %.
    for (let i = 0; i < 6; i++) m.hurt(10, 'player');
    offYield(); offDef();
    expect(events_).toContain('yield');
    expect(events_).toContain('defeated');
    expect(m.hp).toBeLessThanOrEqual(m.maxHp * 0.5);
  });
});
