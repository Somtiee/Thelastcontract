import { existsSync } from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseChapter, sealsIn, inline } from '../../src/book/parse';
import { chapters } from '../../src/book/content';
import { autoUnlocked, isOpen, type ProgressView } from '../../src/book/unlocks';
import { loadBook, saveBook, freshBook, BOOK_KEY } from '../../src/book/storage';
import { narrative } from '../../src/narrative/Store';
import { saves } from '../../src/core/Save';
import timeline from '../../src/content/timeline.json';
import characters from '../../src/content/characters.json';
import factions from '../../src/content/factions.json';

const progress: ProgressView = { contractComplete: id => narrative.contractComplete(id), state: () => narrative.state() };
const chapter = (id: string) => chapters().find(c => c.id === id)!;
const openSeals = (id: string) => sealsIn(chapter(id).blocks).filter(s => isOpen(s.id, s.unlock, progress, new Set()));

describe('book parser', () => {
  it('parses front matter, headings, nested seal and margin blocks', () => {
    const ch = parseChapter('---\nid: t\nnumber: 3\ntitle: Test\n---\nOne "two" it\'s.\n\n## Head\n\n:::sealed{unlock="c005" label="L"}\nInside.\n:::margin\nNote.\n:::\nAfter note.\n:::\n\nEnd *em*.');
    expect(ch.id).toBe('t');
    expect(ch.number).toBe('3');
    expect(ch.blocks.map(b => b.t)).toEqual(['p', 'h2', 'sealed', 'p']);
    const seal = ch.blocks[2] as Extract<typeof ch.blocks[number], { t: 'sealed' }>;
    expect(seal).toMatchObject({ id: 't#1', unlock: 'c005', label: 'L' });
    expect(seal.blocks.map(b => b.t)).toEqual(['p', 'margin', 'p']);
    expect((ch.blocks[3] as any).html).toBe('End <em>em</em>.');
  });

  it('escapes HTML and sets typographic quotes', () => {
    expect(inline('<b>"Hi," she said, \'twice\'</b>')).toBe('&lt;b&gt;\u201CHi,\u201D she said, \u2018twice\u2019&lt;/b&gt;');
  });
});

describe('book content (bible §13)', () => {
  const plan = ['foreword', 'ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'afterword'];

  it('has every chapter of the plan, in order', () => {
    expect(chapters().map(c => c.id)).toEqual(plan);
  });

  it('is at least 12,000 words', () => {
    expect(chapters().reduce((a, c) => a + c.words, 0)).toBeGreaterThanOrEqual(12000);
  });

  it('seals the right parts', () => {
    expect(sealsIn(chapter('ch06').blocks).map(s => s.unlock)).toEqual(['c005']);
    expect(sealsIn(chapter('ch07').blocks).map(s => s.unlock)).toEqual(['c005']);
    expect(chapter('ch08').blocks.every(b => b.t === 'sealed')).toBe(true);
    expect(sealsIn(chapter('ch10').blocks).map(s => [s.unlock, s.label])).toEqual([['ending:A', 'The Guardian'], ['ending:B', 'The Sovereign'], ['ending:C', 'The Free City']]);
    expect(chapter('afterword').blocks.every(b => b.t === 'sealed')).toBe(true);
    for (const id of ['foreword', 'ch01', 'ch02', 'ch03', 'ch04', 'ch05']) expect(sealsIn(chapter(id).blocks)).toHaveLength(0);
  });

  it('builds Persons of Interest from characters.json, with sealed lines per entry', () => {
    const ch = chapter('ch09');
    const names = ch.blocks.filter(b => b.t === 'h2').map(b => (b as any).html);
    expect(names).toEqual((characters as any[]).map(c => c.name));
    const lines = (characters as any[]).reduce((a, c) => a + (c.sealedLines?.length ?? 0), 0);
    expect(sealsIn(ch.blocks)).toHaveLength(lines);
  });

  it('keeps seal ids unique', () => {
    const ids = chapters().flatMap(c => sealsIn(c.blocks).map(s => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('canon data', () => {
  it('timeline holds the core facts', () => {
    expect(timeline.presentYear).toBe(214);
    expect(timeline.canon.livesLost).toBe(37);
    expect(timeline.canon.keyActivation).toBe('03:12');
    expect(timeline.canon.unrestBegins).toBe('03:40');
    const years = timeline.events.map(e => e.year);
    for (const y of [0, 151, 183, 189, 196, 199, 204, 207, 209, 211, 214]) expect(years).toContain(y);
  });
  it('characters carry every dossier field', () => {
    const ids = (characters as any[]).map(c => c.id);
    expect(ids).toEqual(['wraith', 'nera', 'sera', 'lucien', 'ivo', 'rusk', 'mara', 'tamsin', 'ledger']);
    for (const c of characters as any[]) {
      for (const k of ['id', 'name', 'age', 'role', 'look', 'voiceSignature', 'publicBio']) expect(c[k], `${c.id}.${k}`).toBeTruthy();
      for (const k of ['subject', 'knownAssociates', 'lastSeen', 'risk']) expect(c.dossier[k], `${c.id}.dossier.${k}`).toBeTruthy();
      // Prompt 07: in-engine portraits (tools/shoot-portraits.mjs), a 3:4 dossier and a square bust, shipped in public/.
      expect(c.portraitDossier).toBe(`assets/portraits/${c.id}-dossier.webp`);
      expect(c.portraitBust).toBe(`assets/portraits/${c.id}-bust.webp`);
      expect(existsSync(`public/${c.portraitDossier}`), c.portraitDossier).toBe(true);
      expect(existsSync(`public/${c.portraitBust}`), c.portraitBust).toBe(true);
    }
  });
  it('factions cover the four powers', () => {
    expect((factions as any[]).map(f => f.id)).toEqual(['directorate', 'dominion', 'night-division', 'people']);
  });
});

describe('spoiler seals follow the narrative store', () => {
  beforeEach(() => { saves.reset(); });

  it('a fresh game opens nothing', () => {
    for (const c of chapters()) expect(openSeals(c.id)).toHaveLength(0);
  });

  it('c005Complete opens Chapter 8 and the Chapter 6 and 7 seals, and nothing that needs an ending', () => {
    narrative.setFlag('c005Complete', true);
    expect(openSeals('ch08')).toHaveLength(1);
    expect(openSeals('ch06')).toHaveLength(1);
    expect(openSeals('ch07')).toHaveLength(1);
    expect(openSeals('ch10')).toHaveLength(0);
    expect(openSeals('afterword')).toHaveLength(0);
  });

  it('a recorded Contract 005 resolution counts as complete too', () => {
    narrative.resolveContract('c005', 'SHELTER');
    expect(autoUnlocked('c005', progress)).toBe(true);
  });

  it("endingsSeen ['A'] opens only The Guardian in Three Futures (and the afterword, which any ending opens)", () => {
    saves.patch({ endingsSeen: ['A'] });
    expect(openSeals('ch10').map(s => s.label)).toEqual(['The Guardian']);
    expect(openSeals('afterword')).toHaveLength(1);
    expect(openSeals('ch08')).toHaveLength(0);
  });

  it('a manual break opens exactly one seal', () => {
    const [first] = sealsIn(chapter('ch10').blocks);
    expect(isOpen(first!.id, first!.unlock, progress, new Set([first!.id]))).toBe(true);
    const others = sealsIn(chapter('ch10').blocks).slice(1);
    expect(others.some(s => isOpen(s.id, s.unlock, progress, new Set([first!.id])))).toBe(false);
  });
});

describe('book storage (crownfall.book.v1)', () => {
  it('round-trips position, bookmarks and broken seals, and survives junk', () => {
    localStorage.clear();
    expect(loadBook()).toEqual(freshBook());
    saveBook({ v: 1, last: { chapter: 'ch03', page: 4, frac: 0.5 }, bookmarks: [{ chapter: 'ch01', page: 2, frac: 0.4, at: 1 }], broken: ['ch10#1'] });
    expect(loadBook()).toMatchObject({ last: { chapter: 'ch03', page: 4 }, bookmarks: [{ chapter: 'ch01', page: 2 }], broken: ['ch10#1'] });
    localStorage.setItem(BOOK_KEY, '{not json');
    expect(loadBook()).toEqual(freshBook());
  });
});

describe('canon-check (tools/canon-check.mjs)', () => {
  const run = (root?: string) => spawnSync(process.execPath, ['tools/canon-check.mjs', ...(root ? ['--root', root] : []), '--quiet'], { encoding: 'utf8' });
  const mutate = (file: string, from: string, to: string) => {
    const root = mkdtempSync(join(tmpdir(), 'canon-'));
    cpSync('src/content', join(root, 'src/content'), { recursive: true });
    const p = join(root, file);
    const src = readFileSync(p, 'utf8');
    expect(src).toContain(from);
    writeFileSync(p, src.replace(from, to));
    const r = run(root);
    rmSync(root, { recursive: true, force: true });
    return r;
  };

  it('passes on the shipped content', () => { expect(run().status).toBe(0); });
  it('fails when 37 becomes 36 in a copy', () => {
    const r = mutate('src/content/book/07-night-of-glass.md', 'is 37 lives', 'is 36 lives');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('36 lives');
  });
  it('fails on a misspelt name', () => { expect(mutate('src/content/book/07-night-of-glass.md', 'Lucien Vale accepted', 'Lucian Vale accepted').status).toBe(1); });
  it('fails on a wrong age', () => { expect(mutate('src/content/book/06-crown-with-no-head.md', 'at 48, Sera Venn', 'at 47, Sera Venn').status).toBe(1); });
  it('fails on a year that is not in the timeline', () => { expect(mutate('src/content/book/03-night-work.md', 'VC 183', 'VC 184').status).toBe(1); });
  it('fails on a time that is not canon', () => { expect(mutate('src/content/book/07-night-of-glass.md', 'timed at 03:40', 'timed at 03:45').status).toBe(1); });
});
