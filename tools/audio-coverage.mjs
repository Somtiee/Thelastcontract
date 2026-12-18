#!/usr/bin/env node
// Audio coverage check (Prompt 10): every event type declared in src/core/Events.ts must have a row in
// src/audio/EventMap.ts's AUDIO_EVENTS (either a cue or `null` for a deliberate silence).

import { readFileSync } from 'node:fs';

const EVENTS_PATH  = 'src/core/Events.ts';
const MAP_PATH     = 'src/audio/EventMap.ts';

function listEventKeys(src) {
  const re = /^\s*'([a-z][a-z0-9:_-]*)'\s*:/gmi;
  const keys = new Set();
  let m;
  while ((m = re.exec(src)) !== null) keys.add(m[1]);
  return keys;
}

const eventsSrc = readFileSync(EVENTS_PATH, 'utf8');
const mapSrc    = readFileSync(MAP_PATH, 'utf8');
// Keep only the event-map section (not the event-bus file we pulled earlier).
const mapKeys = listEventKeys(mapSrc);
const evKeys  = listEventKeys(eventsSrc);

const missing = [];
for (const k of evKeys) if (!mapKeys.has(k)) missing.push(k);
const stale = [];
for (const k of mapKeys) if (!evKeys.has(k)) stale.push(k);

if (missing.length || stale.length) {
  if (missing.length) {
    console.error('[audio] events with no mapping in AUDIO_EVENTS:');
    for (const k of missing) console.error('  ' + k);
  }
  if (stale.length) {
    console.error('[audio] mapping entries not declared in Events.ts:');
    for (const k of stale) console.error('  ' + k);
  }
  process.exit(1);
}
console.log(`[audio] coverage OK — ${evKeys.size} events, all mapped`);
