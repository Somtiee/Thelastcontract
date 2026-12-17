#!/usr/bin/env node
// Word count for The Veyra Archives (bible §13). Counts prose in src/content/book/*.md (markup stripped) plus the
// Persons of Interest entries generated from src/content/characters.json. Fails under the 8,000-word cut-line floor
// or if a chapter from the bible's plan is missing. Usage: node tools/book-words.mjs [--json]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'src/content/book';
const PLAN = ['foreword', 'ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'afterword'];
const FLOOR = 8000, TARGET = 12000;

const words = s => (s.replace(/^---[\s\S]*?---/, '').replace(/^:::.*$/gm, '').replace(/[#*>_]/g, ' ').match(/[A-Za-z0-9'’-]+/g) || []).length;
const sealedWords = s => {
  // Stack-based, so a margin note nested inside a sealed block does not close the seal early.
  let n = 0; const stack = [];
  for (const line of s.split('\n')) {
    if (/^:::\s*$/.test(line)) { stack.pop(); continue; }
    if (/^:::\w/.test(line)) { stack.push(/^:::sealed/.test(line)); continue; }
    if (stack.includes(true)) n += words(line);
  }
  return n;
};

const rows = [];
for (const f of readdirSync(DIR).filter(f => f.endsWith('.md')).sort()) {
  const src = readFileSync(join(DIR, f), 'utf8');
  const id = /^id:\s*(\S+)/m.exec(src)?.[1];
  let total = words(src), sealed = sealedWords(src);
  if (/^generated:\s*persons/m.test(src)) {
    for (const c of JSON.parse(readFileSync('src/content/characters.json', 'utf8'))) {
      total += words(`${c.name} ${c.role} ${c.publicBio}`);
      for (const l of c.sealedLines || []) { const n = words(l.text); total += n; sealed += n; }
    }
  }
  rows.push({ file: f, id, total, sealed });
}
const sum = rows.reduce((a, r) => a + r.total, 0);
const missing = PLAN.filter(id => !rows.some(r => r.id === id));
if (process.argv.includes('--json')) console.log(JSON.stringify({ rows, sum, missing }));
else {
  for (const r of rows) console.log(`${r.file.padEnd(34)} ${String(r.total).padStart(6)}  (sealed ${r.sealed})`);
  console.log(`${'TOTAL'.padEnd(34)} ${String(sum).padStart(6)}  target ${TARGET}, floor ${FLOOR}`);
}
if (missing.length) { console.error('[book-words] missing chapters:', missing.join(', ')); process.exit(1); }
if (sum < FLOOR) { console.error(`[book-words] FAIL: ${sum} < ${FLOOR}`); process.exit(1); }
if (sum < TARGET) console.warn(`[book-words] below target (${sum} < ${TARGET}) but above the cut-line floor`);
