#!/usr/bin/env node
// Canon check (Prompt 03). Extracts every VC year, clock time, number next to "lives"/"people", stated age and
// character name from the book (src/content/book/*.md) and every string in src/content/**/*.json, and compares
// them with src/content/timeline.json and src/content/characters.json (bible §2–§5).
// Fails (exit 1) on any mismatch or misspelt name.  Usage: node tools/canon-check.mjs [--root <dir>] [--quiet]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const args = process.argv.slice(2);
const ROOT = args.includes('--root') ? args[args.indexOf('--root') + 1] : '.';
const QUIET = args.includes('--quiet');
const CONTENT = join(ROOT, 'src/content');

const timeline = JSON.parse(readFileSync(join(CONTENT, 'timeline.json'), 'utf8'));
const characters = JSON.parse(readFileSync(join(CONTENT, 'characters.json'), 'utf8'));
const PRESENT = timeline.presentYear;

// ---------------------------------------------------------------- canon sets
const years = new Set([PRESENT]);
for (const e of timeline.events) { years.add(e.year); if (e.yearEnd != null) years.add(e.yearEnd); }
const times = new Set(timeline.times.map(t => t.time));
const LIVES = timeline.canon.livesLost;

// Name tokens: full names, first and last names. "Dr." is a title, not a name.
const people = characters.map(c => {
  const parts = c.name.replace(/^Dr\.\s+/, '').split(/\s+/);
  return { id: c.id, age: c.age, full: parts.join(' '), first: parts[0], last: parts.length > 1 ? parts[parts.length - 1] : null };
});
const nameTokens = new Set(people.flatMap(p => [p.first, p.last].filter(Boolean)));
const firstToLast = new Map(people.filter(p => p.last).map(p => [p.first, p.last]));
const lastNames = new Set(people.map(p => p.last).filter(Boolean));

// Ordinary words and other proper nouns that sit one letter from a cast name. Add here only after checking that the
// flagged word is not a misspelling.
const ALLOW = new Set(['Wrath', 'Near', 'Neva', 'Mare', 'Mars', 'Marc', 'Maya', 'Vole', 'Male', 'Pale', 'Sale', 'Tale', 'Gale', 'Dale', 'Bale', 'Kale', 'Vane', 'Valley',
  'Seen', 'Send', 'Sent', 'Seal', 'Sear', 'Serf', 'Sere', 'Vent', 'Venn', 'Penn', 'Dusk', 'Rush', 'Risk', 'Husk', 'Musk', 'Tusk', 'Rust', 'Ruse', 'Moss', 'Boss', 'Loss', 'Toss', 'Vows',
  'Quilt', 'Quit', 'Quell', 'Ledge', 'Ledges', 'Legend', 'Lumen', 'Lucid', 'Anita', 'Tamsins', 'Sera', 'Mara', 'Nerd']);

const NUMWORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function wordNum(w) {
  w = w.toLowerCase();
  if (/^\d+$/.test(w)) return +w;
  if (w in NUMWORDS) return NUMWORDS[w];
  const m = /^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine)$/.exec(w);
  return m ? NUMWORDS[m[1]] + NUMWORDS[m[2]] : null;
}
const NUM = '(\\d+|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-(?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)';

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// ---------------------------------------------------------------- corpus
function walk(dir) {
  return readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
}
function jsonStrings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach(x => jsonStrings(x, out));
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (!k.startsWith('$')) jsonStrings(x, out); });
  return out;
}
const docs = [];
for (const p of walk(CONTENT)) {
  if (p.endsWith('.md')) docs.push({ file: relative(ROOT, p), text: readFileSync(p, 'utf8').replace(/^---[\s\S]*?---/, '') });
  else if (p.endsWith('.json')) docs.push({ file: relative(ROOT, p), text: jsonStrings(JSON.parse(readFileSync(p, 'utf8'))).join('\n') });
}

// ---------------------------------------------------------------- checks
const errors = [];
const stats = { years: 0, times: 0, lives: 0, ages: 0, names: 0 };
const fail = (doc, msg, ctx) => errors.push(`${doc.file}: ${msg}${ctx ? `  «${ctx.trim().slice(0, 110)}»` : ''}`);

for (const doc of docs) {
  const t = doc.text;
  for (const m of t.matchAll(/\bVC\s+(\d{1,3})\b/g)) { stats.years++; if (!years.has(+m[1])) fail(doc, `VC ${m[1]} is not a year in timeline.json`, t.slice(m.index - 40, m.index + 40)); }
  for (const m of t.matchAll(/\b(\d{1,2}):(\d{2})\b/g)) { stats.times++; const v = `${m[1].padStart(2, '0')}:${m[2]}`; if (!times.has(v)) fail(doc, `time ${m[0]} is not a canon time (${[...times].join(', ')})`, t.slice(m.index - 40, m.index + 40)); }
  // "N lives" is always a casualty count. "N people" counts only in a sentence that speaks of loss, so ordinary prose
  // ("five people on the list") is not mistaken for a toll.
  const LOSS = /\b(lost|died|dead|death|deaths|killed|drowned|toll|perished|memorial|plaque|mourn\w*)\b/i;
  for (const m of t.matchAll(new RegExp(`\\b${NUM}\\s+(lives|people)\\b`, 'gi'))) {
    if (m[2].toLowerCase() === 'people') {
      const start = Math.max(t.lastIndexOf('.', m.index), t.lastIndexOf('\n', m.index)) + 1;
      const endDot = t.indexOf('.', m.index); const end = endDot < 0 ? t.length : endDot;
      if (!LOSS.test(t.slice(start, end))) continue;
    }
    stats.lives++;
    const n = wordNum(m[1]);
    if (n !== LIVES) fail(doc, `"${m[0]}" disagrees with the canon toll of ${LIVES}`, t.slice(m.index - 40, m.index + 40));
  }

  // Sentence-level checks: ages and name pairs.
  for (const sentence of t.split(/(?<=[.!?])\s+|\n+/)) {
    const named = people.filter(p => new RegExp(`\\b(${p.full}|${p.first}${p.last ? `|${p.last}` : ''})\\b`).test(sentence));
    const ages = [...sentence.matchAll(/\b(?:aged|age of|at)\s+(\d{1,2})\b(?!\s*(?:Frost|Thaw|in the|:))|\b(\d{1,2})[- ]years?[- ]old\b/g)];
    if (ages.length && named.length === 1) {
      const p = named[0];
      const yr = /\bVC\s+(\d{1,3})\b/.exec(sentence);
      const expected = p.age - (PRESENT - (yr ? +yr[1] : PRESENT));
      for (const a of ages) { stats.ages++; const got = +(a[1] ?? a[2]); if (got !== expected) fail(doc, `${p.full} would be ${expected}${yr ? ` in VC ${yr[1]}` : ''}, text says ${got}`, sentence); }
    }
    for (const m of sentence.matchAll(/\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/g)) {
      if (firstToLast.has(m[1]) && lastNames.has(m[2]) && firstToLast.get(m[1]) !== m[2]) fail(doc, `"${m[0]}" mixes two characters' names`, sentence);
    }
  }
  for (const m of t.matchAll(/\b[A-Z][a-z]{3,}\b/g)) {
    const w = m[0];
    if (nameTokens.has(w)) { stats.names++; continue; }
    if (ALLOW.has(w)) continue;
    for (const n of nameTokens) {
      if (n.length < 4) continue;
      const d = lev(w, n);
      if (d > 0 && d <= (n.length >= 7 ? 2 : 1)) { fail(doc, `"${w}" looks like a misspelling of "${n}"`, t.slice(m.index - 40, m.index + 40)); break; }
    }
  }
}

if (!QUIET) console.log(`[canon] ${docs.length} files · ${stats.years} years · ${stats.times} times · ${stats.lives} casualty numbers · ${stats.ages} ages · ${stats.names} name mentions`);
if (errors.length) { console.error(`[canon] FAIL (${errors.length})`); for (const e of errors) console.error('  ' + e); process.exit(1); }
if (!QUIET) console.log('[canon] OK');
