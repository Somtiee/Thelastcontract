// Prompt 07: the dialogue runner, every contract's resolution numbers against the bible (§5.1, §5.4–§5.8), the ✦ and
// Shelter gates, the cast-state variants, the endings, and the lint (including proof that a broken link fails it).

import { describe, it, expect, beforeEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saves, type SaveState } from '../../src/core/Save';
import { narrative } from '../../src/narrative/Store';
import { DialogueRunner, loadDialogue, dialogueIds, type LineView } from '../../src/narrative/Dialogue';
import { parseCondition, parseEffect } from '../../src/narrative/DialogueDsl';
import { endingSequence, epilogueCards } from '../../src/narrative/Endings';
import { validateDialogue } from '../../src/content/validate';
import type { DialogueFile } from '../../src/content/types';

beforeEach(() => { saves.reset(); });

/** Walk a conversation: pick per node from `picks`, else the first available non-✦ choice. Returns the runner. */
function walk(file: DialogueFile, picks: Record<string, string> = {}, entry?: string): DialogueRunner {
  const r = new DialogueRunner(file);
  let v: LineView | null = r.start(entry);
  for (let guard = 0; v && guard < 400; guard++) {
    if (v.choices) {
      const want = picks[v.nodeId];
      const c = want ? v.choices.find(x => x.id === want) : v.choices.find(x => x.available && x.tone !== 'insight');
      if (!c) throw new Error(`no choice '${want}' at ${file.id}#${v.nodeId}: ${v.choices.map(x => `${x.id}${x.available ? '' : '(locked)'}`).join(', ')}`);
      if (!c.available) throw new Error(`choice ${c.id} is locked at ${file.id}#${v.nodeId}`);
      v = r.choose(c.id);
    } else v = r.advance();
  }
  expect(r.ended).toBe(true);
  return r;
}

const snap = (s: SaveState) => JSON.parse(JSON.stringify({ rep: s.rep, rel: s.rel, testimony: s.testimony, resolutions: s.resolutions }));
function diff(before: ReturnType<typeof snap>, after: ReturnType<typeof snap>) {
  const out: Record<string, number | string | string[]> = {};
  for (const k of ['directorate', 'dominion', 'public'] as const) if (after.rep[k] !== before.rep[k]) out[`rep.${k}`] = after.rep[k] - before.rep[k];
  for (const k of Object.keys(after.rel)) if (after.rel[k] !== before.rel[k]) out[`rel.${k}`] = after.rel[k] - before.rel[k];
  const t = after.testimony.filter((x: string) => !before.testimony.includes(x));
  if (t.length) out.testimony = t;
  for (const k of Object.keys(after.resolutions)) if (after.resolutions[k] !== before.resolutions[k]) out[`resolution.${k}`] = after.resolutions[k];
  return out;
}

// The bible's numbers, written out by hand from §5.1 and the contract sections (not read from the content).
const BIBLE: Record<string, Record<string, Record<string, unknown>>> = {
  c001: {
    deliver: { 'rep.directorate': 2, 'rep.public': -1, 'rel.sera': -2, 'resolution.c001': 'DELIVER' },
    surrender: { 'rep.dominion': 2, 'rep.public': -1, 'rel.sera': -1, 'resolution.c001': 'SURRENDER' },
    shelter: { 'rep.public': 2, 'rep.directorate': -1, 'rep.dominion': -1, 'rel.sera': 2, 'rel.nera': 1, testimony: ['sera_logs'], 'resolution.c001': 'SHELTER' }
  },
  c002: {
    accept: { 'rep.dominion': 3, 'rel.lucien': 2, 'rep.directorate': -2, 'rep.public': -1, 'resolution.c002': 'SURRENDER' },
    deliver: { 'rep.directorate': 3, 'rep.dominion': -3, 'rel.lucien': -3, 'rep.public': -1, 'resolution.c002': 'DELIVER' },
    shelter: { 'rep.public': 2, 'rep.dominion': -1, 'rel.lucien': 1, 'rel.nera': 1, testimony: ['lucien_ledger'], 'resolution.c002': 'SHELTER' }
  },
  c003: {
    deliver: { 'rep.directorate': 2, 'rep.public': -1, 'rel.ivo': -2, 'resolution.c003': 'DELIVER' },
    surrender: { 'rep.dominion': 2, 'rep.public': -1, 'rel.ivo': -1, 'resolution.c003': 'SURRENDER' },
    shelter: { 'rep.public': 2, 'rep.directorate': -1, 'rep.dominion': -1, 'rel.ivo': 2, 'rel.nera': 1, testimony: ['ivo_photos'], 'resolution.c003': 'SHELTER' }
  },
  c004: {
    deliver: { 'rep.directorate': 2, 'rel.rusk': 1, 'rep.public': -1, 'resolution.c004': 'DELIVER' },
    surrender: { 'rep.dominion': 3, 'rep.directorate': -3, 'rep.public': -1, 'resolution.c004': 'SURRENDER' },
    shelter: { 'rep.public': 2, 'rep.directorate': -2, 'rel.nera': 1, testimony: ['rusk_order'], 'resolution.c004': 'SHELTER' }
  },
  c005: {
    deliver: { 'rep.directorate': 2, 'rel.mara': 2, 'rep.public': -1, 'resolution.c005': 'DELIVER' },
    surrender: { 'rep.dominion': 2, 'rel.mara': -3, 'rep.public': -1, 'resolution.c005': 'SURRENDER' },
    shelter: { 'rep.public': 2, 'rep.directorate': -2, 'rel.nera': 1, testimony: ['mara_confession'], 'resolution.c005': 'SHELTER' }
  }
};
const ENTRY: Record<string, string> = { c001: 'sera' };
const DECIDE: Record<string, string> = { c001: 's10', c002: 'decide', c003: 'decide', c004: 'r10', c005: 'decide' };
// What each gated SHELTER needs before the conversation (the gate is tested separately).
const PREP: Record<string, () => void> = {
  c002: () => { saves.patch({ rel: { ...saves.get().rel, lucien: 1 } }); },
  c004: () => { narrative.grantTestimony('sera_logs'); }
};

describe('dialogue content', () => {
  it('every conversation validates and loads', async () => {
    const ids = dialogueIds();
    expect(ids).toEqual(expect.arrayContaining(['prologue', 'hollow', 'c001', 'c002', 'c003', 'c004', 'c005', 'c006']));
    for (const id of ids) {
      const f = await loadDialogue(id);
      const r = validateDialogue(f);
      if (!r.ok) console.error(id, r.errors);
      expect(r.ok).toBe(true);
    }
  });

  it('plays every entry of every conversation to an end with default picks', async () => {
    for (const id of dialogueIds()) {
      const f = await loadDialogue(id);
      for (const entry of f.entries ?? [f.nodes[0]!.id]) { saves.reset(); walk(f, {}, entry); }
    }
  });

  it('the DSL rejects what it cannot read', () => {
    expect('error' in parseCondition('rep.publik>=1')).toBe(true);
    expect('error' in parseCondition('ability:mind9')).toBe(true);
    expect('error' in parseEffect('testimony:nobody')).toBe(true);
    expect('error' in parseEffect('rel.nera+=1')).toBe(true);
    expect('error' in parseCondition('rel.nera>=1 | clue:clue.05')).toBe(false);
  });
});

describe('contract resolutions match the bible numbers (store diff)', () => {
  for (const [cid, outcomes] of Object.entries(BIBLE)) {
    for (const [choice, expected] of Object.entries(outcomes)) {
      it(`${cid} → ${choice}`, async () => {
        const f = await loadDialogue(cid);
        if (choice === 'shelter') PREP[cid]?.();
        const before = snap(saves.get());
        walk(f, { [DECIDE[cid]!]: choice }, ENTRY[cid]);
        const d = diff(before, snap(saves.get()));
        // c004's prep testimony is not part of the diff (it was granted before the snapshot).
        expect(d).toEqual(expected);
      });
    }
  }
});

describe('✦ Insight options (bible §5.1)', () => {
  const insightAt = async (cid: string, node: string, choice: string) => {
    const f = await loadDialogue(cid);
    const r = new DialogueRunner(f);
    let v = r.start(ENTRY[cid]);
    for (let g = 0; v && v.nodeId !== node && g < 100; g++) v = v.choices ? r.choose(v.choices.find(c => c.available && c.tone !== 'insight')!.id) : r.advance();
    expect(v?.nodeId).toBe(node);
    return v!.choices!.find(c => c.id === choice);
  };
  it('C001 "Who else knew the timing?" is hidden without MIND II or clue.03', async () => {
    expect(await insightAt('c001', 's8', 'timing')).toBeUndefined();
  });
  it('is visible with MIND II, and says so', async () => {
    narrative.unlockAbility('mind2');
    const c = await insightAt('c001', 's8', 'timing');
    expect(c?.available).toBe(true);
    expect(c?.unlockedBy).toBe('Mind II');
    expect(c?.icon).toBe('✦');
  });
  it('is visible with the linked clue (tenant\'s diary), and names it', async () => {
    narrative.foundClue('clue.03');
    const c = await insightAt('c001', 's8', 'timing');
    expect(c?.available).toBe(true);
    expect(c?.unlockedBy).toMatch(/^Clue: /);
  });
  it('C002 insight (clue.05) gives rel.lucien +1', async () => {
    narrative.foundClue('clue.05');
    const f = await loadDialogue('c002');
    walk(f, { l2: 'hijack', decide: 'accept' });
    expect(saves.get().rel.lucien).toBe(3);   // +1 insight, +2 Accept His Hand
  });
  it('C003 insight records clue.08 when it was not found', async () => {
    narrative.unlockAbility('mind2');
    walk(await loadDialogue('c003'), { i6: 'stamp', decide: 'shelter' });
    expect(saves.get().clues).toContain('clue.08');
  });
});

describe('gated SHELTER options', () => {
  const decideView = async (cid: string) => {
    const f = await loadDialogue(cid);
    const r = new DialogueRunner(f);
    let v = r.start(ENTRY[cid]);
    for (let g = 0; v && v.nodeId !== DECIDE[cid] && g < 100; g++) v = v.choices ? r.choose(v.choices.find(c => c.available && c.tone !== 'insight')!.id) : r.advance();
    return v!;
  };
  it('C004 Shelter the Order is unavailable with 0 Testimonies and no ✦ answer', async () => {
    const s = (await decideView('c004')).choices!.find(c => c.id === 'shelter')!;
    expect(s.available).toBe(false);
    expect(s.locked).toMatch(/Testimony/);
  });
  it('C004 Shelter the Order is available with 1 Testimony', async () => {
    narrative.grantTestimony('ivo_photos');
    expect((await decideView('c004')).choices!.find(c => c.id === 'shelter')!.available).toBe(true);
  });
  it('C004 Shelter the Order is available after the ✦ answer', async () => {
    narrative.foundClue('clue.09');
    walk(await loadDialogue('c004'), { r6: 'liaison', r10: 'shelter' });
    expect(saves.get().resolutions.c004).toBe('SHELTER');
  });
  it('C002 Shelter the Ledger shows locked without trust or the Horizon serial', async () => {
    const s = (await decideView('c002')).choices!.find(c => c.id === 'shelter')!;
    expect(s.available).toBe(false);
    expect(s.locked).toBeTruthy();
  });
  it('C005 Shelter needs rel.mara ≥ 0 or two Testimonies', async () => {
    saves.patch({ rel: { ...saves.get().rel, mara: -1 } });
    expect((await decideView('c005')).choices!.find(c => c.id === 'shelter')!.available).toBe(false);
    narrative.grantTestimony('sera_logs'); narrative.grantTestimony('ivo_photos');
    expect((await decideView('c005')).choices!.find(c => c.id === 'shelter')!.available).toBe(true);
  });
});

describe('cast state and receivers', () => {
  it('SURRENDER goes to Lucien while he is free, to Ledger once he was delivered', async () => {
    const f = await loadDialogue('c003');
    expect(walk(f, { decide: 'surrender' }).trace).toContain('su1_lucien');
    saves.reset(); narrative.resolveContract('c002', 'DELIVER');
    const t = walk(f, { decide: 'surrender' }).trace;
    expect(t).toContain('su1_ledger');
    expect(t).not.toContain('su1_lucien');
  });
  it('C005 reveals the Shard; Mara says "Kid" once', async () => {
    const r = walk(await loadDialogue('c005'), { decide: 'deliver' });
    expect(saves.get().shardRevealed).toBe(true);
    const f = await loadDialogue('c005');
    const said = r.trace.map(id => f.nodes.find(n => n.id === id)!).filter(n => n.speaker === 'mara').map(n => n.line).join(' ');
    expect(said.match(/\bKid\b/g)?.length).toBe(1);
  });
  it('the Crown Chamber: at rel.nera ≥ 1 she says his name (subtitle "—", duckName cue)', async () => {
    const f = await loadDialogue('c006');
    expect(walk(f, { core: 'guardian' }).trace).toContain('noname');
    saves.reset(); saves.patch({ rel: { ...saves.get().rel, nera: 1 } });
    const r = new DialogueRunner(f);
    let v = r.start(); let name: LineView | null = null;
    for (let g = 0; v && g < 100; g++) { if (v.nodeId === 'name') name = v; v = v.choices ? r.choose(v.choices.find(c => c.available)!.id) : r.advance(); }
    expect(name?.subtitle).toBe('—');
    expect(name?.cue).toBe('duckName');
  });
  it('ending C shows as a blurred "[There may have been another way]" until it is earned', async () => {
    const f = await loadDialogue('c006');
    const at = () => { const r = new DialogueRunner(f); let v = r.start(); for (let g = 0; v && v.nodeId !== 'core' && g < 100; g++) v = v.choices ? r.choose(v.choices.find(c => c.available)!.id) : r.advance(); return v!.choices!; };
    const locked = at().find(c => c.secret);
    expect(locked?.label).toBe('[There may have been another way]');
    expect(locked?.available).toBe(false);
    saves.patch({ rep: { ...saves.get().rep, public: 4 }, rel: { ...saves.get().rel, nera: 1 }, testimony: ['sera_logs', 'ivo_photos', 'rusk_order'] });
    const free = at().find(c => c.id === 'free');
    expect(free?.available).toBe(true);
    expect(free?.label).toBe('Split the Shard into three keys.');
  });
  it('ending B: an empty chair when Lucien was delivered', () => {
    narrative.resolveContract('c002', 'DELIVER');
    const b = endingSequence('B').lines.map(l => l.line).join(' ');
    expect(b).toMatch(/chair is empty/);
    expect(b).not.toMatch(/hand above the hand/);
  });
  it('fifteen epilogue cards: one per person per resolution', () => {
    for (const r of ['DELIVER', 'SURRENDER', 'SHELTER'] as const) {
      saves.reset();
      for (const c of ['c001', 'c002', 'c003', 'c004', 'c005'] as const) narrative.resolveContract(c, r);
      const cards = epilogueCards(saves.get());
      expect(cards).toHaveLength(5);
      expect(new Set(cards.map(c => c.text)).size).toBe(5);
    }
  });
  it('seen lines are tracked, and a whole conversation can be skipped', async () => {
    const f = await loadDialogue('hollow');
    const r = new DialogueRunner(f);
    expect(r.start('c001')!.seen).toBe(false);
    r.advance();
    expect(saves.get().seenDialogue).toContain('hollow.c001');
    const again = new DialogueRunner(f);
    expect(again.start('c001')!.seen).toBe(true);
    again.stop(true);
    expect(again.ended && again.skipped).toBe(true);
  });
});

describe('dialogue-lint', () => {
  it('passes on the shipped content', () => {
    expect(() => execFileSync('node', ['tools/dialogue-lint.mjs', '--quiet'], { stdio: 'pipe' })).not.toThrow();
  });
  it('fails when a link is broken', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cf-lint-'));
    try {
      cpSync('src/content', dir, { recursive: true });
      const p = join(dir, 'dialogue/c001.json');
      const f = JSON.parse(readFileSync(p, 'utf8'));
      f.nodes.find((n: { id: string }) => n.id === 'w2').next = 's4_missing';
      writeFileSync(p, JSON.stringify(f));
      let out = '';
      try { execFileSync('node', ['tools/dialogue-lint.mjs', '--content', dir], { stdio: 'pipe' }); } catch (e) { out = String((e as { stderr: Buffer }).stderr); }
      expect(out).toMatch(/target 's4_missing' does not exist/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('fails when Rusk says "I" or a resolution number drifts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cf-lint-'));
    try {
      cpSync('src/content', dir, { recursive: true });
      const p = join(dir, 'dialogue/c004.json');
      const f = JSON.parse(readFileSync(p, 'utf8'));
      f.nodes.find((n: { id: string }) => n.id === 'r2').line = 'I acted within the Charter.';
      f.nodes.find((n: { id: string }) => n.id === 'r10').choices[0].effects[1] = 'rep.directorate+5';
      writeFileSync(p, JSON.stringify(f));
      let out = '';
      try { execFileSync('node', ['tools/dialogue-lint.mjs', '--content', dir], { stdio: 'pipe' }); } catch (e) { out = String((e as { stderr: Buffer }).stderr); }
      expect(out).toMatch(/Rusk says "I"/);
      expect(out).toMatch(/differ from the bible/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
