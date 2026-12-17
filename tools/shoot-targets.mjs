#!/usr/bin/env node
// Screenshots every concept-target mockup at 1920×1080 into docs/visual-targets/NN-name.jpg (reference only; never shipped).
import { chromium } from 'playwright';
import { copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const M = resolve('docs/visual-targets/mockups');
const TARGETS = [
  ['01-title', 'title.html'], ['02-book-spread', 'book-spread.html'], ['03-gameplay-hud', 'gameplay-hud.html'],
  ['04-dialogue', 'dialogue.html'], ['05-hollow-list', 'hollow-list.html'], ['06-ability-tree', 'ability-tree.html'],
  ['07-pause', 'pause.html'], ['08-defeat', 'defeat.html'], ['09-old-veyra', 'district-old-veyra.html'],
  ['10-underline', 'district-underline.html'], ['11-glass-district', 'district-glass.html'], ['12-spire', 'spire.html'],
  ['13-resolution-stamp', 'resolution-stamp.html'], ['14-ending-a-guardian', 'endings.html?e=A'],
  ['15-ending-b-sovereign', 'endings.html?e=B'], ['16-ending-c-free-city', 'endings.html?e=C'], ['17-loading', 'loading.html']
];
const only = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const page = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
for (const [name, file] of TARGETS) {
  if (only && !name.includes(only)) continue;
  await page.goto(`file://${M}/${file}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `docs/visual-targets/${name}.jpg`, type: 'jpeg', quality: 86 });
  console.log('[targets]', name);
}
await copyFile('docs/screens/02/logo-scales.png', 'docs/visual-targets/18-logo-favicon.png');
await b.close();
if (errors.length) { console.error(errors); process.exit(1); }
