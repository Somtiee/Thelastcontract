#!/usr/bin/env node
// Prompt 02 evidence: title phases at 1920×1080 and 1024×640, settings, credits, and the
// side-by-side compare-title.png (target 01 vs build). Needs `npm run build && npx vite preview --port 4173`.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const URL = process.env.URL || 'http://localhost:4173/';
const OUT = 'docs/screens/02';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const errors = [];
for (const [w, h] of [[1920, 1080], [1024, 640]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  // A fake save so Continue shows, as in the target.
  await ctx.addInitScript(() => localStorage.setItem('crownfall.save.v1', JSON.stringify({ version: 1 })));
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `${OUT}/title-gate-${w}x${h}.png` });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/title-menu-${w}x${h}.png` });
  if (w === 1920) {
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    await p.screenshot({ path: `${OUT}/settings-${w}x${h}.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    await p.screenshot({ path: `${OUT}/credits-${w}x${h}.png` });
  }
  await ctx.close();
}
// Side by side: concept target (left) vs the build (right), both 1920×1080 scaled to half.
const cmp = await b.newPage({ viewport: { width: 1920, height: 600 } });
const img = f => `data:image/${f.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(f).toString('base64')}`;
await cmp.setContent(`<body style="margin:0;background:#000;display:flex;gap:0;font:500 14px/1 monospace;color:#B8C6D6">
  <figure style="margin:0;width:960px"><img src="${img('docs/visual-targets/01-title.jpg')}" width="960"><figcaption style="padding:12px">TARGET 01 · concept (HTML/canvas mockup)</figcaption></figure>
  <figure style="margin:0;width:960px"><img src="${img(`${OUT}/title-menu-1920x1080.png`)}" width="960"><figcaption style="padding:12px">BUILD · title menu, fake save present · 1920×1080</figcaption></figure></body>`);
await cmp.waitForTimeout(400);
await cmp.screenshot({ path: `${OUT}/compare-title.png` });
await b.close();
console.log('[screens-02] done', errors.length ? errors : 'no console errors');
