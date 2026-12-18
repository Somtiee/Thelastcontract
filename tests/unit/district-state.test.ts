// District-state applier (Prompt 09, bible §8.6). Pure function tests for viewFor().

import { describe, it, expect } from 'vitest';
import { freshState } from '../../src/core/Save';
import { viewFor, applyView } from '../../src/narrative/DistrictState';
import type { StateAnchors } from '../../src/world/StateAnchors';

describe('viewFor — the district view derived from save state', () => {
  it('starts amber and propaganda, lights on, middle patrol density', () => {
    const v = viewFor(freshState());
    expect(v.lampsOn).toBe(true);
    expect(v.posters).toBe('propaganda');
    expect(v.broadcast).toBe('propaganda');
    expect(v.patrolDensity).toBe(1);
    expect(v.lanternHex).toBe(0xFFB547);
  });

  it('C001 DELIVER turns the lamps off', () => {
    const s = freshState(); s.resolutions['c001'] = 'DELIVER';
    expect(viewFor(s).lampsOn).toBe(false);
  });

  it('Dominion rep ≥ 3 spreads red lanterns', () => {
    const s = freshState(); s.rep.dominion = 3;
    expect(viewFor(s).lanternHex).toBe(0xFF3D4A);
  });

  it('Public ≥ 4 goes cyan when Dominion is not high', () => {
    const s = freshState(); s.rep.public = 4;
    expect(viewFor(s).lanternHex).toBe(0x7FD8FF);
  });

  it('C003 SHELTER prints Ivo posters and broadcasts him', () => {
    const s = freshState(); s.resolutions['c003'] = 'SHELTER';
    const v = viewFor(s);
    expect(v.posters).toBe('ivo');
    expect(v.broadcast).toBe('ivo_broadcast');
  });

  it('C004 DELIVER broadcasts Rusk resigning (when Ivo is not on)', () => {
    const s = freshState(); s.resolutions['c004'] = 'DELIVER';
    expect(viewFor(s).broadcast).toBe('rusk_resigns');
  });

  it('patrols scale with Directorate rep', () => {
    const lo = freshState(); lo.rep.directorate = -5;
    const hi = freshState(); hi.rep.directorate = 5;
    expect(viewFor(lo).patrolDensity).toBe(0);
    expect(viewFor(hi).patrolDensity).toBe(2);
  });
});

describe('applyView — only touches what differs', () => {
  it('only calls setters for the fields that change', () => {
    const calls: string[] = [];
    const anchors: StateAnchors = {
      state: { lampsOn: true, lanternHex: 0xFFB547, posters: 'propaganda', patrolDensity: 1, broadcast: 'propaganda' },
      setLamps(on: boolean) { calls.push(`lamps=${on}`); this.state.lampsOn = on; },
      setLanternHex(hex: number) { calls.push(`lantern=${hex.toString(16)}`); this.state.lanternHex = hex; },
      setPostersVariant(v) { calls.push(`posters=${v}`); this.state.posters = v; },
      setPatrolDensity(d) { calls.push(`patrols=${d}`); this.state.patrolDensity = d; },
      setBroadcast(k) { calls.push(`broadcast=${k}`); this.state.broadcast = k; },
      tick() {}
    };
    // Apply a view that only changes lamps.
    applyView({ ...viewFor(freshState()), lampsOn: false }, anchors);
    expect(calls).toEqual(['lamps=false']);
  });
});
