#!/usr/bin/env node
// Fail on absolute http(s):// URLs in dist/ JS/CSS/HTML, outside an allow-list of known-safe literals.

import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const ALLOW_HOSTS = new Set([
  'www.w3.org',          // the SVG namespace literal
  // OpenGame SDK endpoints (reached only after host init handshake, never before user input)
  'opengame.io',
  'admin.opengame.io',
  'api.opengame.gg',
  // SDK local-dev fallbacks; only reached when host runs on localhost
  'localhost:4590',
  'localhost:4591',
  '127.0.0.1:4590',
  '127.0.0.1:4591'
]);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(p));
    else out.push(p);
  }
  return out;
}

const URL_RE = /https?:\/\/[A-Za-z0-9.\-]+(?::\d+)?(?:\/[^\s"'`<>()]*)?/g;

async function scan() {
  let files = [];
  try { files = await walk('dist'); } catch { console.error('dist missing'); process.exit(2); }
  const offenders = [];
  for (const f of files) {
    if (!/\.(m?js|css|html?)$/i.test(f)) continue;
    const st = await stat(f);
    if (st.size > 20 * 1024 * 1024) continue;
    const text = (await readFile(f)).toString('utf8');
    const m = text.match(URL_RE);
    if (!m) continue;
    for (const u of m) {
      try {
        const url = new URL(u);
        if (!ALLOW_HOSTS.has(url.host)) offenders.push({ f, u });
      } catch { /* ignore */ }
    }
  }
  if (offenders.length) {
    console.error('[urls] disallowed absolute URLs in dist/:');
    for (const o of offenders) console.error(' -', o.f, o.u);
    process.exit(1);
  }
  console.log('[urls] clean');
}
scan();
