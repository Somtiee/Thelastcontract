#!/usr/bin/env node
// Scan dist/ and the current staged diff for API-key patterns.

import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const PATTERNS = [
  { name: 'openai-sk',        re: /\bsk-(?:proj-)?[A-Za-z0-9_\-]{20,}/g },
  { name: 'anthropic-sk-ant', re: /\bsk-ant-(?:api|admin)-[A-Za-z0-9\-]{10,}/g },
  { name: 'elevenlabs-xi',    re: /\bxi-api-key\b[^a-z]{0,10}[A-Za-z0-9_\-]{24,}/gi },
  { name: 'bearer-token',     re: /\bBearer\s+[A-Za-z0-9_\-.=]{20,}/g },
  { name: 'fal-key-env',      re: /\bFAL_KEY\s*=\s*['\"][A-Za-z0-9_\-:.]{16,}['\"]/g },
  { name: 'fal-live',         re: /\bkey-[0-9a-f]{8,}/gi },
  { name: 'meshy-key-env',    re: /\bMESHY(?:_API)?_KEY\s*=\s*['\"][A-Za-z0-9_\-]{12,}['\"]/g },
  { name: 'generic-env',      re: /\b(ELEVEN|ELEVENLABS|MESHY|FAL)[A-Z_]*\s*=\s*['\"][A-Za-z0-9_\-]{20,}['\"]/g },
  { name: 'aws-akid',         re: /\bAKIA[0-9A-Z]{16}/g },
  { name: 'private-key-head', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g }
];

// Allow these literal matches: they're known CC0/public identifiers in docs/, not secrets.
const ALLOW_IN_DOC_LITERAL = [];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(p));
    else out.push(p);
  }
  return out;
}

async function scanFile(p) {
  const buf = await readFile(p);
  const text = buf.toString('utf8');
  const hits = [];
  for (const pat of PATTERNS) {
    const m = text.match(pat.re);
    if (m) {
      for (const h of m) {
        if (ALLOW_IN_DOC_LITERAL.includes(h)) continue;
        hits.push({ pattern: pat.name, excerpt: h.slice(0, 40) });
      }
    }
  }
  return hits;
}

async function scanDist() {
  let files = [];
  try { files = await walk('dist'); } catch { return []; }
  const out = [];
  for (const f of files) {
    const st = await stat(f);
    if (st.size > 5 * 1024 * 1024) continue;
    if (/\.(wasm|basis|ktx2|glb|woff2?|ttf|otf|png|jpg|jpeg|webp|avif|mp3|ogg|opus)$/i.test(f)) continue;
    const hits = await scanFile(f);
    if (hits.length) out.push({ f, hits });
  }
  return out;
}

async function scanGitDiff() {
  // Only new or modified non-binary content.
  const out = [];
  const r = spawnSync('git', ['diff', '--cached', '-U0', '--no-color'], { encoding: 'utf8' });
  if (r.status !== 0 || !r.stdout) return out;
  const text = r.stdout;
  // Keep only lines added by the patch.
  const added = text.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).map(l => l.slice(1)).join('\n');
  for (const pat of PATTERNS) {
    const m = added.match(pat.re);
    if (m) out.push({ pattern: pat.name, count: m.length });
  }
  return out;
}

const distHits = await scanDist();
const diffHits = await scanGitDiff();

if (distHits.length) {
  console.error('[secrets] FOUND in dist/:');
  for (const h of distHits) console.error(' -', h.f, h.hits.map(x => x.pattern).join(','));
}
if (diffHits.length) {
  console.error('[secrets] FOUND in staged diff:', diffHits);
}
if (distHits.length || diffHits.length) process.exit(1);
console.log('[secrets] clean');
