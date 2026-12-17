import { describe, it, expect, beforeEach } from 'vitest';
import { saves } from '../../src/core/Save';
import { narrative } from '../../src/narrative/Store';

beforeEach(() => { saves.reset(); });

describe('narrative reducers', () => {
  it('addRep clamps to [-10, 10]', () => {
    narrative.addRep('public', 20);
    expect(saves.get().rep.public).toBe(10);
    narrative.addRep('public', -40);
    expect(saves.get().rep.public).toBe(-10);
  });

  it('addRel clamps nera to [-3, 3]', () => {
    narrative.addRel('nera', 10);
    expect(saves.get().rel.nera).toBe(3);
  });

  it('every 3 clues add 1 insight', () => {
    narrative.foundClue('a');
    narrative.foundClue('b');
    narrative.foundClue('c');
    expect(saves.get().insight).toBe(1);
    narrative.foundClue('d');
    narrative.foundClue('e');
    narrative.foundClue('f');
    expect(saves.get().insight).toBe(2);
  });

  it('shelterCount counts shelters', () => {
    narrative.resolveContract('c001', 'SHELTER');
    narrative.resolveContract('c002', 'DELIVER');
    narrative.resolveContract('c003', 'SHELTER');
    expect(narrative.shelterCount()).toBe(2);
  });
});
