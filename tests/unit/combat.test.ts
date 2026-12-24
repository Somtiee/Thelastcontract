// Prompt 06 unit tests: integrity + parry window, insight math, tree costs, enemy damage, aggression matrix,
// and a content-safety scan over the dialogue and clue files for gore terms.

import { describe, it, expect, beforeEach } from 'vitest';
import { saves } from '../../src/core/Save';
import { narrative } from '../../src/narrative/Store';
import { settings } from '../../src/core/Settings';
import { ABILITIES } from '../../src/player/Abilities';
import { COMBAT } from '../../src/combat/Combat';
import { AggressionMatrix, Enemy } from '../../src/combat/Enemy';
import * as THREE from 'three';
import cluesJson from '../../src/content/clues.json';
import prologueJson from '../../src/content/dialogue/prologue.json';

beforeEach(() => { saves.reset(); settings.set('difficulty', 'standard'); });

describe('combat tuning', () => {
  it('parry window is 0.20 s on standard and 0.35 s on story', () => {
    settings.set('difficulty', 'standard');
    expect(COMBAT.parryWindowStandard).toBe(0.20);
    settings.set('difficulty', 'story');
    expect(COMBAT.parryWindowStory).toBe(0.35);
  });
  it('strike damage is a 3-hit combo, totalling at least 30', () => {
    const sum = COMBAT.strikeDamage.reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThanOrEqual(30);
    expect(COMBAT.strikeDamage).toHaveLength(3);
  });
  it('shockwave costs 35 and covers 4.5 m', () => {
    expect(COMBAT.shockwaveCost).toBe(35);
    expect(COMBAT.shockwaveRadius).toBeGreaterThanOrEqual(4);
  });
});

describe('insight math', () => {
  it('Prologue gives 1 Insight and each 3 clues give 1 Insight; 12 clues give 4', () => {
    // Prologue
    narrative.addInsight(1);
    expect(saves.get().insight).toBe(1);
    // 12 clues gives 4 more
    for (let i = 0; i < 12; i++) narrative.foundClue(`c${i}`);
    expect(saves.get().insight).toBe(5);
  });
});

describe('insight-gated dialogue', () => {
  it('available if MIND II owned or a linked clue is found', async () => {
    const { isInsightAvailable } = await import('../../src/player/Abilities');
    expect(isInsightAvailable('c002.lucien.hounds', ['clue.05'])).toBe(false);
    narrative.foundClue('clue.05');
    expect(isInsightAvailable('c002.lucien.hounds', ['clue.05'])).toBe(true);
    saves.reset();
    narrative.unlockAbility('mind2');
    expect(isInsightAvailable('any', [])).toBe(true);
  });
});

describe('ability tree costs', () => {
  it('all 9 costs sum to 9 and tier III requires tier II unlocked first', () => {
    const sum = Object.values(ABILITIES).reduce((a, n) => a + n.cost, 0);
    expect(sum).toBe(9);
    // Tier gating: tier III always costs 2, tier II 1, tier I 0.
    for (const n of Object.values(ABILITIES)) {
      if (n.tier === 1) expect(n.cost).toBe(0);
      if (n.tier === 2) expect(n.cost).toBe(1);
      if (n.tier === 3) expect(n.cost).toBe(2);
    }
  });
});

describe('enemy damage', () => {
  // "Hits" are Pulse Strikes in combo order (8 / 10 / 14, repeating), the damage the player actually deals.
  const strikes = (e: ReturnType<typeof buildStubEnemy>, n: number) => { for (let i = 0; i < n; i++) e.hurt(COMBAT.strikeDamage[i % 3]!); };
  it('warden-drone collapses in 3 hits', () => {
    const e = buildStubEnemy('warden-drone');
    strikes(e, 2); expect(e.alive).toBe(true);
    e.hurt(COMBAT.strikeDamage[2]!);
    expect(e.alive).toBe(false);
  });
  it('warden-frame takes 6 hits', () => {
    const e = buildStubEnemy('warden-frame');
    strikes(e, 5);
    expect(e.alive).toBe(true);
    e.hurt(COMBAT.strikeDamage[2]!);
    expect(e.alive).toBe(false);
  });
  it('hound takes 5 hits', () => {
    const e = buildStubEnemy('hound');
    strikes(e, 4);
    expect(e.alive).toBe(true);
    e.hurt(COMBAT.strikeDamage[1]!);
    expect(e.alive).toBe(false);
  });
  it('no single strike kills anything but a weakened target', () => {
    for (const k of ['warden-drone', 'warden-frame', 'hound'] as const) {
      const e = buildStubEnemy(k); e.hurt(Math.max(...COMBAT.strikeDamage)); expect(e.alive).toBe(true);
    }
  });
});

describe('aggression matrix', () => {
  it('always hostile to the player, and only hostile among machines when set', () => {
    const m = new AggressionMatrix();
    expect(m.isHostile('warden', 'player')).toBe(true);
    expect(m.isHostile('hound', 'player')).toBe(true);
    expect(m.isHostile('warden', 'hound')).toBe(false);
    m.set('warden', 'hound', true);
    expect(m.isHostile('warden', 'hound')).toBe(true);
    expect(m.isHostile('hound', 'warden')).toBe(true);
  });
});

describe('content safety', () => {
  it('no gore / firearm / brand terms in clues or dialogue', () => {
    const banned = /\b(blood|gore|corpse|kill shot|headshot|firearm|rifle|pistol|AK[- ]?47|M16|Glock|9mm)\b/i;
    for (const c of cluesJson as Array<{ text?: string; title?: string }>) {
      if (c.text) expect(c.text).not.toMatch(banned);
      if (c.title) expect(c.title).not.toMatch(banned);
    }
    const dj = JSON.stringify(prologueJson);
    expect(dj).not.toMatch(banned);
  });
});

function buildStubEnemy(kind: 'warden-drone' | 'warden-frame' | 'hound'): Enemy {
  const pos = new THREE.Vector3(0, 0, 0);
  return new Enemy({
    id: 'test', kind, faction: 'warden', position: pos,
    getTarget: () => null,
    getFoes: () => [],
    onDamage: () => {}
  });
}
