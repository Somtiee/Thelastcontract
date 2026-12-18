import { describe, it, expect } from 'vitest';
import characters from '../../src/content/characters.json';
import clues from '../../src/content/clues.json';
import contracts from '../../src/content/contracts.json';
import endings from '../../src/content/endings.json';
import prologue from '../../src/content/dialogue/prologue.json';
import strings from '../../src/content/strings.json';
import {
  validateCharacters, validateClues, validateContracts,
  validateDialogue, validateEndings, validateStrings
} from '../../src/content/validate';

describe('content files validate', () => {
  it('characters.json', () => {
    const r = validateCharacters(characters);
    if (!r.ok) console.error(r.errors);
    expect(r.ok).toBe(true);
  });
  it('clues.json has the 12 bible clues', () => {
    const r = validateClues(clues);
    if (!r.ok) console.error(r.errors);
    expect(r.ok).toBe(true);
    expect((clues as unknown[]).length).toBe(12);
  });
  it('contracts.json', () => {
    const r = validateContracts(contracts);
    if (!r.ok) console.error(r.errors);
    expect(r.ok).toBe(true);
  });
  it('endings.json has 3 endings', () => {
    const r = validateEndings(endings);
    expect(r.ok).toBe(true);
    expect((endings as { endings: unknown[] }).endings.length).toBe(3);
  });
  it('dialogue/prologue.json', () => {
    const r = validateDialogue(prologue);
    expect(r.ok).toBe(true);
  });
  it('strings.json contains menu items', () => {
    const r = validateStrings(strings);
    expect(r.ok).toBe(true);
    expect((strings as Record<string, string>)['menu.newGame']).toBeTruthy();
  });
});
