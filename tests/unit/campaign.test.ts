// Prompt 08: contract director + consequences smoke-test. A unit-level stand-in for the full campaign bot:
// it drives each of the five contracts through the narrative store under each policy and asserts the end
// state differs per policy (bible §5).

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { events } from '../../src/core/Events';
import { narrative } from '../../src/narrative/Store';
import { saves } from '../../src/core/Save';
import { applyContractConsequences } from '../../src/narrative/ContractConsequences';
import type { ContractId, Resolution } from '../../src/core/Save';

const IDS: ContractId[] = ['c001', 'c002', 'c003', 'c004', 'c005'];

function runPolicy(p: Resolution): { worldChanges: string[]; resolutions: Record<string, Resolution> } {
  // Reset state.
  saves.reset();
  const worldChanges: string[] = [];
  const off = events.on('world:apply', e => worldChanges.push(`${e.contract}:${e.change}`));
  const resolutions: Record<string, Resolution> = {};
  for (const id of IDS) {
    narrative.resolveContract(id, p);
    applyContractConsequences(id);
    resolutions[id] = narrative.state().resolutions[id]!;
  }
  off();
  return { worldChanges, resolutions };
}

describe('campaign — 4 policies', () => {
  beforeEach(() => { saves.reset(); });
  afterEach(() => { saves.reset(); });

  it('all-DELIVER applies the Directorate dressing for each contract', () => {
    const { worldChanges, resolutions } = runPolicy('DELIVER');
    expect(Object.values(resolutions).every(r => r === 'DELIVER')).toBe(true);
    expect(worldChanges).toContain('c001:records.lamps.off');
    expect(worldChanges).toContain('c002:ledger.directorate');
    expect(worldChanges).toContain('c003:ivo.silenced');
    expect(worldChanges).toContain('c004:rusk.resigns');
    expect(worldChanges).toContain('c005:mara.directorate');
  });

  it('all-SURRENDER applies the Dominion dressing', () => {
    const { worldChanges } = runPolicy('SURRENDER');
    expect(worldChanges).toContain('c001:lanterns.lit');
    expect(worldChanges).toContain('c002:dominion.rising');
    expect(worldChanges).toContain('c003:ivo.underline');
    expect(worldChanges).toContain('c004:rusk.compromised');
    expect(worldChanges).toContain('c005:mara.standdown');
  });

  it('all-SHELTER applies the public-ledger dressing', () => {
    const { worldChanges } = runPolicy('SHELTER');
    expect(worldChanges).toContain('c001:tenants.checkpoints');
    expect(worldChanges).toContain('c002:ledger.shelter');
    expect(worldChanges).toContain('c003:ivo.posters');
    expect(worldChanges).toContain('c004:rusk.whistleblower');
    expect(worldChanges).toContain('c005:mara.harbored');
  });

  it('mixed policy stores one resolution per contract', () => {
    saves.reset();
    const mix: Record<ContractId, Resolution> = { c001: 'DELIVER', c002: 'SURRENDER', c003: 'SHELTER', c004: 'DELIVER', c005: 'SHELTER' };
    for (const id of IDS) { narrative.resolveContract(id, mix[id]); applyContractConsequences(id); }
    const stored = narrative.state().resolutions;
    for (const id of IDS) expect(stored[id]).toBe(mix[id]);
  });
});

describe('contract-director events', () => {
  beforeEach(() => { saves.reset(); });
  it('emits contract:resolved then contract:consequences, in that order', () => {
    saves.reset();
    const seen: string[] = [];
    const off1 = events.on('contract:resolved', () => seen.push('resolved'));
    const off2 = events.on('contract:consequences', () => seen.push('consequences'));
    narrative.resolveContract('c001', 'DELIVER');
    applyContractConsequences('c001');
    off1(); off2();
    expect(seen).toEqual(['resolved', 'consequences']);
  });
});
