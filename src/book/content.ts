// Loads the book's chapters (bundled into the lazy book chunk only) and builds Chapter 9, Persons of Interest,
// from characters.json, the same file the game's dossiers read.

import { parseChapter, inline, wordsIn, type Block, type Chapter } from './parse';
import characters from '../content/characters.json';
import type { CharacterEntry } from '../content/types';

const files = import.meta.glob('../content/book/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function persons(intro: Chapter): Chapter {
  const blocks: Block[] = [...intro.blocks];
  for (const c of characters as CharacterEntry[]) {
    blocks.push({ t: 'h2', html: inline(c.name) });
    const meta = [c.codename && c.contractNumber ? `Contract ${String(c.contractNumber).padStart(3, '0')} · ${c.codename}` : c.codename, c.age ? `Age ${c.age}` : null, c.role]
      .filter(Boolean).join(' · ');
    blocks.push({ t: 'meta', html: inline(meta) });
    blocks.push({ t: 'p', html: inline(c.publicBio) });
    (c.sealedLines ?? []).forEach((l, i) => {
      blocks.push({ t: 'sealed', id: `${intro.id}#${c.id}-${i + 1}`, unlock: l.unlock, label: `${c.name}: ${l.label}`, blocks: [{ t: 'p', html: inline(l.text) }] });
    });
  }
  return { ...intro, blocks, words: wordsIn(blocks) };
}

let cache: Chapter[] | null = null;

/** All chapters in book order (file names are numbered). */
export function chapters(): Chapter[] {
  if (cache) return cache;
  cache = Object.keys(files).sort().map(k => {
    const ch = parseChapter(files[k]!);
    return ch.generated === 'persons' ? persons(ch) : ch;
  });
  return cache;
}
