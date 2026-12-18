#!/usr/bin/env node
// Dialogue lint (Prompt 07). Checks every conversation in src/content/dialogue/, the ending lines and epilogue cards in
// endings.json, the barks, and docs/VO_SCRIPT.md, and fails (exit 1) on:
//   • graph: unknown or unreachable nodes, broken next / choice targets, dead ends without `end`, conditional fallbacks
//   • language: conditions / effects the runtime cannot read (the same grammar file, src/narrative/DialogueDsl.ts),
//     unknown store keys, clue ids, abilities, Testimonies, contracts or speakers
//   • resolutions: each contract has DELIVER, SURRENDER and SHELTER with the bible's exact numbers (§5.1, §5.4–§5.8);
//     every SHELTER gives rel.nera +1 and a Testimony; every DELIVER/SURRENDER costs Public −1
//   • voice: Wraith ≤ 2 sentences a line outside Nera scenes; Rusk never says "I"; Lucien says "friend"; Ivo
//     interrupts himself; Mara's clauses stay short and she says "Kid" exactly once in the whole game (§4, §7.2)
//   • content: banned words (graphic violence, real weapons, §8.4); canon years, clock times and the toll (§2)
//   • VO: every `vo` id in content is in docs/VO_SCRIPT.md and every script row names a line that exists
//
//   node tools/dialogue-lint.mjs [--content <dir>] [--vo <file>] [--quiet]

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseCondition, parseEffect } from '../src/narrative/DialogueDsl.ts';

const args = process.argv.slice(2);
const opt = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const CONTENT = opt('--content', 'src/content');
const VO = opt('--vo', 'docs/VO_SCRIPT.md');
const QUIET = args.includes('--quiet');

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const characters = read(join(CONTENT, 'characters.json'));
const cast = read(join(CONTENT, 'cast.json')).speakers;
const clues = new Set(read(join(CONTENT, 'clues.json')).map(c => c.id));
const timeline = read(join(CONTENT, 'timeline.json'));
const endingsFile = read(join(CONTENT, 'endings.json'));
const barksFile = read(join(CONTENT, 'barks.json'));
const DIALOGUE_DIR = join(CONTENT, 'dialogue');
const files = readdirSync(DIALOGUE_DIR).filter(f => f.endsWith('.json')).sort().map(f => ({ name: f, data: read(join(DIALOGUE_DIR, f)) }));

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const stats = { files: files.length, nodes: 0, choices: 0, lines: 0, conditions: 0, effects: 0 };

// ── Speakers ──────────────────────────────────────────────────────────────────────────────────────────────────────
const SPEAKERS = new Set(Object.keys(cast));
for (const c of characters) if (!cast[c.id]) fail('cast.json', `character '${c.id}' has no speaker entry`);

// ── Content rules ─────────────────────────────────────────────────────────────────────────────────────────────────
const BANNED = /\b(blood\w*|gore|gory|corpse\w*|severed|disembowel\w*|decapitat\w*|torture\w*|kill shot|headshot|firearm\w*|gun\w*|rifle\w*|pistol\w*|revolver\w*|shotgun\w*|bullet\w*|grenade\w*|ammo|ammunition|AK[- ]?47|M16|AR[- ]?15|Glock|Uzi|Kalashnikov|9mm|\.45)\b/i;
const YEARS = new Set([timeline.presentYear, ...timeline.events.flatMap(e => [e.year, e.yearEnd].filter(v => v != null))]);
const TIMES = new Set(timeline.times.map(t => t.time));
const NUMWORD = { thirty: 30, 'thirty-seven': 37, 'thirty-six': 36, 'thirty-eight': 38, forty: 40, twenty: 20 };
function textRules(where, text) {
  stats.lines++;
  const b = BANNED.exec(text); if (b) fail(where, `banned word '${b[0]}' (bible §8.4)`);
  for (const m of text.matchAll(/\bVC\s+(\d{1,3})\b/g)) if (!YEARS.has(+m[1])) fail(where, `VC ${m[1]} is not in timeline.json`);
  for (const m of text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)) { const v = `${m[1].padStart(2, '0')}:${m[2]}`; if (!TIMES.has(v)) fail(where, `${m[0]} is not a canon time`); }
  for (const m of text.matchAll(/\b(\d+|[a-z]+(?:-[a-z]+)?)\s+(lives|people)\b/gi)) {
    const n = /^\d+$/.test(m[1]) ? +m[1] : NUMWORD[m[1].toLowerCase()];
    if (n !== undefined && n >= 20 && n !== timeline.canon.livesLost) fail(where, `'${m[0]}' disagrees with the toll of ${timeline.canon.livesLost}`);
  }
}

const sentences = (t) => t.replace(/…/g, '.').split(/(?<=[.!?])["')\]]*\s+/).map(s => s.trim()).filter(s => /[A-Za-z]/.test(s));
let kidCount = 0;
const speakerSeen = { lucien: new Map(), ivo: new Map() };
function voiceRules(where, speaker, line, { neraScene }) {
  if (speaker === 'wraith' && !neraScene) {
    const n = sentences(line).length;
    if (n > 2) fail(where, `Wraith speaks ${n} sentences (max 2 outside Nera scenes)`);
  }
  if (speaker === 'rusk' && /\b(I|I'm|I've|I'd|I'll|me|my|myself|mine)\b/.test(line)) fail(where, `Rusk says "I" (she says "the office")`);
  if (speaker === 'mara') {
    kidCount += (line.match(/\bKid\b/g) ?? []).length;
    for (const clause of line.split(/[,.;:!?—…]+/)) {
      const words = clause.trim().split(/\s+/).filter(Boolean).length;
      if (words > 10) fail(where, `Mara clause of ${words} words (short military clauses, max 10): '${clause.trim()}'`);
    }
  } else if (/\bKid\b/.test(line)) fail(where, `only Mara calls him "Kid"`);
  if (speaker === 'lucien' || speaker === 'ivo') {
    const m = speakerSeen[speaker]; const file = where.split(':')[0];
    m.set(file, (m.get(file) ?? false) || (speaker === 'lucien' ? /\bfriends?\b/i.test(line) : /\S—/.test(line)));
  }
}

// ── Conditions and effects ────────────────────────────────────────────────────────────────────────────────────────
function checkConditions(where, list) {
  for (const c of list ?? []) {
    stats.conditions++;
    const r = parseCondition(c);
    if ('error' in r) { fail(where, r.error); continue; }
    for (const id of r.clues) if (!clues.has(id)) fail(where, `unknown clue '${id}'`);
  }
}
function checkEffects(where, list) {
  const parsed = [];
  for (const e of list ?? []) {
    stats.effects++;
    const r = parseEffect(e);
    if ('error' in r) { fail(where, r.error); continue; }
    if (r.kind === 'clue' && !clues.has(r.id)) fail(where, `unknown clue '${r.id}'`);
    parsed.push(r);
  }
  return parsed;
}

// The bible's numbers per resolution choice (§5.1 table; §5.5, §5.7, §5.8 custom effects). Order-free.
const EXPECTED = {
  c001: { DELIVER: ['rep.directorate+2', 'rep.public-1', 'rel.sera-2'], SURRENDER: ['rep.dominion+2', 'rep.public-1', 'rel.sera-1'],
          SHELTER: ['rep.public+2', 'rep.directorate-1', 'rep.dominion-1', 'rel.sera+2', 'rel.nera+1', 'testimony:sera_logs'] },
  c002: { SURRENDER: ['rep.dominion+3', 'rel.lucien+2', 'rep.directorate-2', 'rep.public-1'], DELIVER: ['rep.directorate+3', 'rep.dominion-3', 'rel.lucien-3', 'rep.public-1'],
          SHELTER: ['rep.public+2', 'rep.dominion-1', 'rel.lucien+1', 'rel.nera+1', 'testimony:lucien_ledger'] },
  c003: { DELIVER: ['rep.directorate+2', 'rep.public-1', 'rel.ivo-2'], SURRENDER: ['rep.dominion+2', 'rep.public-1', 'rel.ivo-1'],
          SHELTER: ['rep.public+2', 'rep.directorate-1', 'rep.dominion-1', 'rel.ivo+2', 'rel.nera+1', 'testimony:ivo_photos'] },
  c004: { DELIVER: ['rep.directorate+2', 'rel.rusk+1', 'rep.public-1'], SURRENDER: ['rep.dominion+3', 'rep.directorate-3', 'rep.public-1'],
          SHELTER: ['rep.public+2', 'rep.directorate-2', 'rel.nera+1', 'testimony:rusk_order'] },
  c005: { DELIVER: ['rep.directorate+2', 'rel.mara+2', 'rep.public-1'], SURRENDER: ['rep.dominion+2', 'rel.mara-3', 'rep.public-1'],
          SHELTER: ['rep.public+2', 'rep.directorate-2', 'rel.nera+1', 'testimony:mara_confession'] }
};
const GATES = { c002: { SHELTER: 'rel.lucien>=1 | clue:clue.05' }, c004: { SHELTER: 'testimony>=1 | flag:c004_insight' }, c005: { SHELTER: 'rel.mara>=0 | testimony>=2' } };

// ── Dialogue graphs ───────────────────────────────────────────────────────────────────────────────────────────────
const voIds = new Map();   // vo id → where
const contractsSeen = new Set();
for (const { name, data: d } of files) {
  const F = `dialogue/${name}`;
  if (`${d.id}.json` !== name) fail(F, `id '${d.id}' does not match the file name`);
  const nodes = new Map();
  for (const n of d.nodes ?? []) {
    stats.nodes++;
    if (nodes.has(n.id)) fail(`${F}#${n.id}`, 'duplicate node id');
    nodes.set(n.id, n);
  }
  const neraScene = d.partner === 'nera';
  const entries = d.entries ?? (d.nodes?.length ? [d.nodes[0].id] : []);
  for (const e of entries) if (!nodes.has(e)) fail(F, `entry '${e}' is not a node`);
  if (d.partner && !SPEAKERS.has(d.partner)) fail(F, `unknown partner '${d.partner}'`);

  const targets = (n) => {
    const out = [];
    if (n.next !== undefined) out.push(...(Array.isArray(n.next) ? n.next : [n.next]));
    for (const c of n.choices ?? []) out.push(...(Array.isArray(c.next) ? c.next : [c.next]));
    return out;
  };
  for (const n of nodes.values()) {
    const W = `${F}#${n.id}`;
    if (!SPEAKERS.has(n.speaker)) fail(W, `unknown speaker '${n.speaker}'`);
    if (typeof n.line !== 'string' || !n.line.trim()) fail(W, 'empty line');
    else { textRules(W, n.line); voiceRules(`${F}:${n.id}`, n.speaker, n.line, { neraScene }); }
    if (n.vo) { if (voIds.has(n.vo)) fail(W, `vo id '${n.vo}' also used at ${voIds.get(n.vo)}`); voIds.set(n.vo, W); }
    checkConditions(W, n.conditions);
    checkEffects(W, n.effects);
    for (const list of [n.next, ...(n.choices ?? []).map(c => c.next)]) if (Array.isArray(list)) {
      if (list.length < 2) fail(W, 'a candidate list needs at least two nodes');
      const last = nodes.get(list[list.length - 1]);
      if (last?.conditions?.length) fail(W, `the last candidate '${last.id}' must be unconditional (the fallback)`);
    }
    for (const t of targets(n)) if (!nodes.has(t)) fail(W, `target '${t}' does not exist`);
    if (n.next === undefined && !n.choices?.length && n.end !== true) fail(W, 'dead end: no next, no choices and no end');
    if (n.end === true && (n.next !== undefined || n.choices?.length)) fail(W, 'end node also continues');
    if (n.choices?.length) {
      if (n.choices.length < 2 || n.choices.length > 4) fail(W, `${n.choices.length} choices (bible §7.1: 2–4)`);
      const ids = new Set();
      for (const c of n.choices) {
        stats.choices++;
        const C = `${W}/${c.id}`;
        if (ids.has(c.id)) fail(C, 'duplicate choice id'); ids.add(c.id);
        if (!['measured', 'pressing', 'insight', 'silent'].includes(c.tone)) fail(C, `unknown tone '${c.tone}'`);
        if (!c.label?.trim()) fail(C, 'empty label');
        else { textRules(C, c.label); if (c.label.length > 72) fail(C, 'label longer than 72 characters (a short paraphrase)'); }
        if (c.tone === 'insight') {
          if (!c.insightClue) fail(C, '✦ choice needs insightClue (bible §5.1: MIND II or the linked clue)');
          else if (!clues.has(c.insightClue)) fail(C, `unknown insightClue '${c.insightClue}'`);
        } else if (c.insightClue) fail(C, 'insightClue on a non-insight choice');
        checkConditions(C, c.conditions);
        const effects = checkEffects(C, c.effects);
        if (c.secret && !c.locked) fail(C, 'a secret choice needs its locked text');
        const resolve = effects.find(e => e.kind === 'resolve');
        if (c.resolution || resolve) {
          if (!d.contract) { fail(C, 'resolution in a file with no contract'); continue; }
          if (!resolve || resolve.contract !== d.contract || resolve.resolution !== c.resolution) fail(C, `resolution ${c.resolution} must record resolve:${d.contract}=${c.resolution}`);
          const want = EXPECTED[d.contract]?.[c.resolution];
          const got = (c.effects ?? []).filter(e => !e.startsWith('resolve:') && !e.startsWith('flag:'));
          if (want) {
            const a = [...want].sort().join(' '), b = [...got].sort().join(' ');
            if (a !== b) fail(C, `effects [${b}] differ from the bible's [${a}]`);
          }
          if (c.resolution === 'SHELTER' && !got.includes('rel.nera+1')) fail(C, 'every SHELTER gives rel.nera +1');
          if (c.resolution !== 'SHELTER' && !got.includes('rep.public-1')) fail(C, 'every DELIVER / SURRENDER costs Public −1');
          const gate = GATES[d.contract]?.[c.resolution];
          if (gate && (c.conditions ?? []).join(' & ') !== gate) fail(C, `gate must be '${gate}'`);
          if (gate && !c.locked) fail(C, 'a gated resolution shows locked with its requirement');
        }
      }
    }
  }
  // Reachability.
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) { const id = stack.pop(); if (seen.has(id) || !nodes.has(id)) continue; seen.add(id); stack.push(...targets(nodes.get(id))); }
  for (const id of nodes.keys()) if (!seen.has(id)) fail(`${F}#${id}`, 'unreachable from every entry');
  // Each reachable node can reach an end.
  const canEnd = new Set([...nodes.values()].filter(n => n.end === true).map(n => n.id));
  for (let changed = true; changed;) {
    changed = false;
    for (const n of nodes.values()) if (!canEnd.has(n.id) && targets(n).some(t => canEnd.has(t))) { canEnd.add(n.id); changed = true; }
  }
  for (const id of seen) if (!canEnd.has(id)) fail(`${F}#${id}`, 'cannot reach an end');
  // Three resolutions.
  if (d.contract) {
    contractsSeen.add(d.contract);
    const res = new Set([...nodes.values()].flatMap(n => (n.choices ?? []).map(c => c.resolution).filter(Boolean)));
    for (const r of ['DELIVER', 'SURRENDER', 'SHELTER']) if (!res.has(r)) fail(F, `contract ${d.contract} has no ${r}`);
    // Receiver rule: a SURRENDER outside C002 must reach both the Lucien and the Ledger variant.
    if (d.contract !== 'c002') for (const n of nodes.values()) for (const c of n.choices ?? []) if (c.resolution === 'SURRENDER') {
      const t = Array.isArray(c.next) ? c.next : [c.next];
      const variants = (Array.isArray(c.next) ? c.next : nodes.get(c.next)?.next) ?? [];
      const cands = Array.isArray(variants) ? variants : [variants];
      const all = [...t, ...cands].map(id => nodes.get(id)).filter(Boolean);
      if (!all.some(x => (x.conditions ?? []).includes('free:lucien'))) fail(`${F}#${n.id}/${c.id}`, 'SURRENDER needs a free:lucien variant and a Ledger fallback (receiver rule)');
    }
  }
}
for (const c of ['c001', 'c002', 'c003', 'c004', 'c005']) if (!contractsSeen.has(c)) fail('dialogue/', `no conversation resolves ${c}`);
for (const [who, m] of Object.entries(speakerSeen)) for (const [file, ok] of m) if (!ok) fail(file, who === 'lucien' ? 'Lucien never says "friend"' : 'Ivo never interrupts himself (—)');

// ── Endings, epilogue cards, barks ────────────────────────────────────────────────────────────────────────────────
for (const e of endingsFile.endings ?? []) {
  const E = `endings.json#${e.id}`;
  for (const t of e.tier1?.text ?? []) textRules(E, t);
  (e.tier1?.lines ?? []).forEach((l, i) => {
    const W = `${E}.lines[${i}]`;
    if (!SPEAKERS.has(l.speaker)) fail(W, `unknown speaker '${l.speaker}'`);
    textRules(W, l.line);
    voiceRules(`endings:${e.id}`, l.speaker, l.line, { neraScene: true });
    checkConditions(W, l.when);
  });
}
for (const p of ['sera', 'lucien', 'ivo', 'rusk', 'mara']) for (const r of ['DELIVER', 'SURRENDER', 'SHELTER']) {
  const t = endingsFile.epilogue?.[p]?.[r];
  if (typeof t !== 'string' || !t.trim()) fail('endings.json', `epilogue card ${p}/${r} missing`);
  else textRules(`endings.json#epilogue.${p}.${r}`, t);
}
for (const b of barksFile.barks ?? []) {
  const W = `barks.json#${b.id}`;
  if (!SPEAKERS.has(b.speaker)) fail(W, `unknown speaker '${b.speaker}'`);
  textRules(W, b.line);
  voiceRules(`barks:${b.id}`, b.speaker, b.line, { neraScene: false });
  checkConditions(W, b.when);
  if (b.vo) { if (voIds.has(b.vo)) fail(W, `vo id '${b.vo}' reused`); voIds.set(b.vo, W); }
}
if (kidCount !== 1) fail('voice', `Mara says "Kid" ${kidCount} times (exactly once, bible §4.7)`);

// ── VO script ─────────────────────────────────────────────────────────────────────────────────────────────────────
if (existsSync(VO)) {
  const rows = [...readFileSync(VO, 'utf8').matchAll(/^\|\s*`(vo\.[\w.]+)`\s*\|/gm)].map(m => m[1]);
  const scripted = new Set(rows);
  for (const id of rows) if (!voIds.has(id)) fail('VO_SCRIPT.md', `row '${id}' names no line in the content`);
  for (const [id, where] of voIds) if (!scripted.has(id)) fail(where, `vo id '${id}' is not in VO_SCRIPT.md`);
  stats.vo = rows.length;
} else fail('VO_SCRIPT.md', `missing (${VO})`);

if (!QUIET) console.log(`[dialogue-lint] ${stats.files} files · ${stats.nodes} nodes · ${stats.choices} choices · ${stats.lines} lines · ${stats.conditions} conditions · ${stats.effects} effects · ${stats.vo ?? 0} VO rows`);
if (errors.length) { console.error(`[dialogue-lint] FAIL (${errors.length})`); for (const e of errors) console.error('  ' + e); process.exit(1); }
if (!QUIET) console.log('[dialogue-lint] OK');
