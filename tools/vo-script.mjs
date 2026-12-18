#!/usr/bin/env node
// Writes docs/VO_SCRIPT.md from the content (bible §7.2–§7.3): every line that carries a `vo` id, grouped by tier,
// with the casting direction (emotion, pace, radio or clean) and the file the audio prompt (Prompt 10) will write.
// The lines come from the JSON, so the script never drifts from what the game shows; tools/dialogue-lint.mjs checks
// the two agree.   node tools/vo-script.mjs

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const C = 'src/content';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const lines = new Map();   // vo id → { speaker, line, radio }
for (const f of readdirSync(`${C}/dialogue`).filter(f => f.endsWith('.json'))) {
  for (const n of read(`${C}/dialogue/${f}`).nodes) if (n.vo) lines.set(n.vo, { speaker: n.speaker, line: n.line, radio: !!n.radio, subtitle: n.subtitle });
}
for (const b of read(`${C}/barks.json`).barks) if (b.vo) lines.set(b.vo, { speaker: b.speaker, line: b.line, radio: false });
const NAMES = Object.fromEntries(Object.entries(read(`${C}/cast.json`).speakers).map(([k, v]) => [k, v.name]));

// Direction per line: emotion · pace. Radio comes from the content (band-pass 300 Hz–3.4 kHz, 30 ms static pre-roll at runtime).
const D = {
  // Tier 1 — HOLLOW briefings and the cold open
  'vo.prologue.hollow.cold': [1, 'archival, a verdict read aloud', 'slow, clipped'],
  'vo.hollow.c001': [1, 'archival, precise', 'slow, clipped'],
  'vo.hollow.c002': [1, 'archival, a warning under it', 'slow, clipped'],
  'vo.hollow.c003': [1, 'archival, a smile she hides', 'slow, clipped'],
  'vo.hollow.c004': [1, 'archival, cold', 'slow, clipped'],
  'vo.hollow.c005': [1, 'archival cracking, personal; heavier glitch', 'slow, breaks mid-line'],
  'vo.hollow.c006': [1, 'flat, final; the sixth card', 'very slow'],
  // Tier 1 — one signature line per character on meeting
  'vo.c001.sera.meet': [1, 'startled, then sharp recognition', 'quick bursts, a pause before "I read everything"'],
  'vo.c002.lucien.meet': [1, 'warm, savouring, dangerous', 'slow, musical'],
  'vo.c003.ivo.meet': [1, 'terrified turning to fury', 'fast, breathless'],
  'vo.c004.rusk.meet': [1, 'flat, unafraid', 'measured'],
  'vo.prologue.mara.offer': [1, 'stern, holding something back', 'short clauses, long gaps'],
  'vo.c006.nera.reveal': [1, 'raw, steady on purpose', 'warm, faster than HOLLOW'],
  // Tier 1 — reveal and ending lines
  'vo.c005.mara.shard': [1, 'quiet certainty', 'slow; a silence before "The Shard"'],
  'vo.c005.wraith.shard': [1, 'tired, honest', 'slow, unhurried'],
  'vo.c006.nera.wrongway': [1, 'confession, close to tears, not crying', 'runs on, then stops'],
  'vo.c006.wraith.own': [1, 'owning it; no self-pity', 'slow, low, close-mic'],
  'vo.c006.nera.name': [1, 'tender; the name itself is ducked out of the mix', 'one breath'],
  'vo.c006.nera.core': [1, 'steady, a dare', 'measured'],
  'vo.c006.wraith.a': [1, 'resigned duty', 'slow'],
  'vo.c006.nera.a': [1, 'bittersweet, letting go', 'gentle'],
  'vo.c006.wraith.b': [1, 'cool, seductive', 'slow'],
  'vo.c006.nera.b': [1, 'hurt hardening to resolve', 'clipped'],
  'vo.c006.wraith.c': [1, 'quiet hope', 'slow, warming'],
  'vo.c006.nera.c': [1, 'hope, a callback', 'soft, smiling'],
  // Tier 2 — key revelation per contract
  'vo.c001.sera.reveal': [2, 'urgent, guilty', 'quick, then the numbers land one by one'],
  'vo.c002.lucien.reveal': [2, 'the smile gone; grief', 'very slow'],
  'vo.c003.ivo.reveal': [2, 'awe, the breath caught', 'fast, then slows on "wrong way"'],
  'vo.c004.rusk.reveal': [2, 'cold, a door closing', 'measured, the question unhurried'],
  'vo.c005.mara.channel': [2, 'confession as report', 'short clauses, flat'],
  // Tier 2 — Wraith barks
  'vo.bark.wraith.parry': [2, 'dry', 'quick'], 'vo.bark.wraith.strike': [2, 'dry, firm', 'quick'],
  'vo.bark.wraith.shockwave': [2, 'calm', 'one beat'], 'vo.bark.wraith.dash': [2, 'dry', 'whisper'],
  'vo.bark.wraith.hurt': [2, 'grunt into wry', 'quick'], 'vo.bark.wraith.resync': [2, 'self-mocking', 'slow'],
  'vo.bark.wraith.glide': [2, 'a rare pleasure', 'easy'], 'vo.bark.wraith.wardens': [2, 'weary', 'flat'],
  'vo.bark.wraith.hounds': [2, 'sardonic', 'flat'], 'vo.bark.wraith.vault': [2, 'dry', 'quick'],
  // Tier 3 [CUT-LINE] — already tagged so a later pass can record them
  'vo.prologue.wraith.paperwork': [3, 'dry, the joke on the last word', 'slow'],
  'vo.prologue.lucien.card': [3, 'warm, written voice', 'slow, musical'],
  'vo.c001.sera.crown': [3, 'bitter wit', 'quick'],
  'vo.c002.lucien.offer': [3, 'paternal, persuasive', 'slow, savouring'],
  'vo.c004.wraith.lock': [3, 'first unguarded line', 'slow, low'],
  'vo.c005.mara.enough': [3, 'spent, commanding', 'short'],
  'vo.c005.mara.hid': [3, 'maternal, haunted', 'short clauses, a silence before "I hid you"'],
  'vo.c005.mara.quill': [3, 'a gift she did not want to give', 'slow']
};

const missing = [...lines.keys()].filter(k => !D[k]);
const orphan = Object.keys(D).filter(k => !lines.has(k));
if (missing.length || orphan.length) { console.error('[vo-script] direction missing for', missing, 'or no line for', orphan); process.exit(1); }

const esc = (s) => s.replace(/\|/g, '\\|');
const table = (tier) => {
  const rows = [...lines.entries()].filter(([k]) => D[k][0] === tier);
  return ['| Line id | Character | Line | Direction (emotion · pace · treatment) | File |', '|---|---|---|---|---|',
    ...rows.map(([k, v]) => `| \`${k}\` | ${NAMES[v.speaker] ?? v.speaker} | ${esc(v.subtitle === '—' ? '[his name — ducked; subtitle "—"]' : v.line)} | ${D[k][1]} · ${D[k][2]} · ${v.radio ? 'radio' : 'clean'} | \`public/assets/audio/vo/${k.slice(3)}.ogg\` |`)].join('\n') + `\n\n${rows.length} lines.`;
};

const md = `# VO script — THE LAST CONTRACT: CROWNFALL

Generated by \`node tools/vo-script.mjs\` from the dialogue content (bible §7.2 casting brief, §7.3 scope). Do not edit
by hand: change the line in \`src/content/\` and run the tool again. \`npm run dialogue-lint\` fails if this file and the
content disagree.

- **Treatment.** *radio* lines are recorded clean and processed at runtime (band-pass 300 Hz–3.4 kHz, light
  distortion, a 30 ms static pre-roll), so one file serves both; *clean* lines play dry and close.
- **Files** are mono Ogg Vorbis, 48 kHz, peak −3 dBFS, 150 ms head and tail; the file name is the line id.
- **Lines without VO** play as text with the character's voice texture (\`src/content/cast.json\`).
- Nothing here has been recorded or generated yet (Prompt 10 owns audio; no service is approved for it).

Casting (bible §7.2): Wraith low dry baritone, slow · HOLLOW processed alto, slow and clipped; Nera warm alto, fast ·
Sera older crisp mezzo, quick bursts · Lucien rich warm baritone, slow and savouring · Ivo light nasal tenor, very fast
· Rusk flat contralto, measured · Mara low gravel alto, short clauses and long silences · Broadcast bright synthetic.

## Tier 1 — must ship (~25)

${table(1)}

## Tier 2 — should ship (~15)

${table(2)}

## Tier 3 — cut-line, tagged for later

${table(3)}
`;
writeFileSync('docs/VO_SCRIPT.md', md);
console.log(`[vo-script] docs/VO_SCRIPT.md · ${lines.size} lines`);
