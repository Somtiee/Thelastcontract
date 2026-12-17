// The Veyra Archives: a small Markdown dialect for the book (Prompt 03).
//   ---\nid: ch01\nnumber: 1\ntitle: …\nsubtitle: …\ngenerated: persons\n---   front matter
//   ## Heading · *italic* · **bold** · > quote · --- rule · blank line = paragraph break
//   :::sealed{unlock="c005" label="…"} … :::   spoiler seal (nests a margin note)
//   :::margin … :::                             a note in the unnamed hand

export type Block =
  | { t: 'p'; html: string }
  | { t: 'h2'; html: string }
  | { t: 'quote'; html: string }
  | { t: 'hr' }
  | { t: 'meta'; html: string }
  | { t: 'margin'; blocks: Block[] }
  | { t: 'sealed'; id: string; unlock: string; label: string; blocks: Block[] };

export interface Chapter {
  id: string;
  number: string;          // "1"… or "—" for foreword and afterword
  title: string;
  subtitle?: string;
  generated?: string;
  blocks: Block[];
  words: number;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Straight quotes to typographic ones; *em* and **strong**. Input is plain text; output is safe HTML. */
export function inline(src: string): string {
  let s = esc(src.trim());
  // A quote opens at the start, after space or an opening mark (also after `*` and an escaped entity's `;`).
  s = s.replace(/(^|[\s(\[—–*;-])"/g, '$1\u201C').replace(/"/g, '\u201D');
  s = s.replace(/(^|[\s(\[—–*;-])'/g, '$1\u2018').replace(/'/g, '\u2019');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  return s;
}

export function countWords(s: string): number {
  return (s.replace(/<[^>]+>/g, ' ').match(/[A-Za-z0-9'’\u2019-]+/g) || []).length;
}

function frontMatter(src: string): { meta: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: src.slice(m[0].length) };
}

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/(\w+)="([^"]*)"/g)) out[m[1]!] = m[2]!;
  return out;
}

/** Parse one chapter file. Seal ids are stable: `<chapter id>#<n>` in document order. */
export function parseChapter(src: string): Chapter {
  const { meta, body } = frontMatter(src.replace(/\r\n/g, '\n'));
  const id = meta.id ?? 'untitled';
  let sealN = 0;
  const root: Block[] = [];
  const stack: Block[][] = [root];
  let para: string[] = [];
  const flush = () => {
    if (!para.length) return;
    const text = para.join(' ');
    const top = stack[stack.length - 1]!;
    if (text.startsWith('> ')) top.push({ t: 'quote', html: inline(text.replace(/^>\s?/, '').replace(/\s>\s?/g, ' ')) });
    else top.push({ t: 'p', html: inline(text) });
    para = [];
  };
  for (const raw of body.split('\n')) {
    const line = raw.trimEnd();
    const open = /^:::(sealed|margin)(?:\{(.*)\})?\s*$/.exec(line);
    if (open) {
      flush();
      const block: Block = open[1] === 'margin'
        ? { t: 'margin', blocks: [] }
        : { t: 'sealed', id: `${id}#${++sealN}`, unlock: attrs(open[2] ?? '').unlock ?? 'manual', label: attrs(open[2] ?? '').label ?? 'Sealed section', blocks: [] };
      stack[stack.length - 1]!.push(block);
      stack.push(block.blocks);
      continue;
    }
    if (/^:::\s*$/.test(line)) { flush(); if (stack.length > 1) stack.pop(); continue; }
    if (/^##\s+/.test(line)) { flush(); stack[stack.length - 1]!.push({ t: 'h2', html: inline(line.replace(/^##\s+/, '')) }); continue; }
    if (/^---\s*$/.test(line)) { flush(); stack[stack.length - 1]!.push({ t: 'hr' }); continue; }
    if (!line.trim()) { flush(); continue; }
    para.push(line.trim());
  }
  flush();
  return { id, number: meta.number ?? '', title: meta.title ?? id, subtitle: meta.subtitle, generated: meta.generated, blocks: root, words: wordsIn(root) };
}

export function wordsIn(blocks: Block[]): number {
  let n = 0;
  for (const b of blocks) {
    if (b.t === 'margin' || b.t === 'sealed') n += wordsIn(b.blocks);
    else if (b.t !== 'hr') n += countWords(b.html);
  }
  return n;
}

/** Every seal in a block tree, depth first. */
export function sealsIn(blocks: Block[]): Extract<Block, { t: 'sealed' }>[] {
  const out: Extract<Block, { t: 'sealed' }>[] = [];
  for (const b of blocks) {
    if (b.t === 'sealed') { out.push(b); out.push(...sealsIn(b.blocks)); }
    else if (b.t === 'margin') out.push(...sealsIn(b.blocks));
  }
  return out;
}
