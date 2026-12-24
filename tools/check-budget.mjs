#!/usr/bin/env node
// Enforce size budgets on dist/. Fails verify if over.

import { readdir, stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const BUDGET = {
  bytesBeforeTitleMiB: 3,
  totalMiB: 120,
  totalFiles: 600,          // ours, not the platform's (OpenGame refuses past 25,000). Raised from 400 in Dec 2026 for the voice: 300+ lines, one small file each, fetched only when spoken.
  entryGzKb: 700
};

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(p));
    else out.push(p);
  }
  return out;
}

async function main() {
  let files;
  try { files = await walk(DIST); }
  catch { console.error('[budget] dist/ missing; run build first'); process.exit(2); }
  if (!files.length) { console.error('[budget] dist empty'); process.exit(2); }

  const stats = await Promise.all(files.map(async f => ({ f, s: await stat(f) })));
  const total = stats.reduce((a, b) => a + b.s.size, 0);
  const totalMiB = total / (1024 * 1024);

  const index = await readFile(join(DIST, 'index.html'), 'utf8');
  // Collect assets reachable from index.html <script>/<link rel=stylesheet>/<link rel=preload as=font>/<img>
  const reachable = new Set(['index.html']);
  const re = /(?:src|href)=["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(index))) {
    const href = m[1];
    if (!href || /^(https?:|data:|mailto:)/.test(href)) continue;
    reachable.add(href.replace(/^\.\//, ''));
  }
  // Also walk the entry JS for direct imports it names in text
  const entry = [...reachable].find(p => /\.m?js$/.test(p));
  let entryGz = 0;
  if (entry) {
    const p = join(DIST, entry);
    try {
      const src = await readFile(p);
      entryGz = gzipSync(src).length;
    } catch { /* ignore */ }
  }
  let titleBytes = 0;
  for (const r of reachable) {
    try {
      const p = join(DIST, r);
      const st = await stat(p);
      titleBytes += st.size;
    } catch { /* missing */ }
  }
  const titleMiB = titleBytes / (1024 * 1024);

  const probs = [];
  if (totalMiB > BUDGET.totalMiB) probs.push(`total ${totalMiB.toFixed(2)} MiB > ${BUDGET.totalMiB} MiB`);
  if (stats.length > BUDGET.totalFiles) probs.push(`files ${stats.length} > ${BUDGET.totalFiles}`);
  if (titleMiB > BUDGET.bytesBeforeTitleMiB) probs.push(`title ${titleMiB.toFixed(2)} MiB > ${BUDGET.bytesBeforeTitleMiB} MiB`);
  const entryGzKb = Math.round(entryGz / 1024);
  if (entryGzKb > BUDGET.entryGzKb) probs.push(`entry.gz ${entryGzKb} KB > ${BUDGET.entryGzKb} KB`);

  console.log(`[budget] total ${totalMiB.toFixed(2)} MiB in ${stats.length} files`);
  console.log(`[budget] title-reachable ${titleMiB.toFixed(2)} MiB (${reachable.size} refs); entry gz ${entryGzKb} KB`);
  if (probs.length) { console.error('[budget] BUDGET FAIL\n - ' + probs.join('\n - ')); process.exit(1); }
  console.log('[budget] OK');
}

main().catch((e) => { console.error(e); process.exit(2); });
