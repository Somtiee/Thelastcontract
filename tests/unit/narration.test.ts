// The narrator's script (src/content/narration.json): every trigger points at something the game emits, every
// condition parses, every line has a voice file, and the voice-over stays inside the bible's limits.
import { describe, it, expect } from 'vitest';
import narrationJson from '../../src/content/narration.json';
import contractsJson from '../../src/content/contracts.json';
import vo from '../../src/content/vo.json';
import { voKey } from '../../src/audio/Voice';
import { parseCondition, RESOLUTIONS } from '../../src/narrative/DialogueDsl';

interface Entry { id: string; on: string; when?: string[]; delay?: number; lines: string[] }
const N = (narrationJson as { narration: Entry[] }).narration;
const contracts = ((contractsJson as any).contracts ?? contractsJson) as Array<{ id: string; steps: Array<{ id: string; encounter?: string }> }>;
const steps = new Set(contracts.flatMap(c => c.steps.map(s => `step:${c.id}.${s.id}`)));
const encounters = new Set(contracts.flatMap(c => c.steps.filter(s => s.encounter).map(s => `end:${s.encounter}`)));
const resolved = new Set(['c001', 'c002', 'c003', 'c004', 'c005'].flatMap(c => RESOLUTIONS.map(r => `resolved:${c}=${r}`)));

describe('narration', () => {
  it('has unique ids', () => {
    expect(new Set(N.map(e => e.id)).size).toBe(N.length);
  });
  it('triggers only on steps, fights and resolutions that exist', () => {
    for (const e of N) expect(steps.has(e.on) || encounters.has(e.on) || resolved.has(e.on), `${e.id}: ${e.on}`).toBe(true);
  });
  it('narrates every resolution of every contract', () => {
    for (const r of resolved) expect(N.some(e => e.on === r), r).toBe(true);
  });
  it('opens the prologue, every contract and the finale', () => {
    for (const c of ['prologue', 'c001', 'c002', 'c003', 'c004', 'c005', 'finale']) expect(N.some(e => e.id === `${c}.open`), c).toBe(true);
  });
  it('has conditions that parse', () => {
    for (const e of N) for (const w of e.when ?? []) expect('error' in parseCondition(w), `${e.id}: ${w}`).toBe(false);
  });
  it('voices every line', () => {
    const m = vo as Record<string, number>;
    for (const e of N) for (const l of e.lines) expect(m[voKey('narrator', l)], `${e.id}: ${l}`).toBeGreaterThan(0);
  });
  it('keeps lines short and never names what the game has not revealed', () => {
    for (const e of N) {
      expect(e.lines.length).toBeLessThanOrEqual(2);
      for (const l of e.lines) {
        expect(l.split(/\s+/).length, `${e.id}: ${l}`).toBeLessThanOrEqual(26);
        // The Shard and HOLLOW's identity are the game's reveals (bible §2.1); Wraith's real name is never said.
        if (!e.id.startsWith('finale')) expect(/shard|nera|hollow/i.test(l), `${e.id}: ${l}`).toBe(false);
      }
    }
  });
});
