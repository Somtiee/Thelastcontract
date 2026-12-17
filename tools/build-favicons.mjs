#!/usr/bin/env node
// Rasterises public/favicon.svg to favicon-32.png and apple-touch-icon.png (180) with the local Chromium.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const svg = await readFile('public/favicon.svg', 'utf8');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [size, out] of [[32, 'public/favicon-32.png'], [180, 'public/apple-touch-icon.png']]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:#07080C">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: size, height: size } });
  console.log('[favicons] wrote', out);
}
await browser.close();
