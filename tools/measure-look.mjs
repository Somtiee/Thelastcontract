#!/usr/bin/env node
// Measures LOOK.md frame statements on a screenshot: deep-shadow share at Rec.709 luma thresholds
// (LOOK.md uses luma ≤ 16/255) and saturated-pixel share (HSV S ≥ .45, V ≥ .35). Usage: node tools/measure-look.mjs <img>...
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await b.newPage();
for (const f of process.argv.slice(2)) {
  const data = (await readFile(f)).toString('base64');
  const mime = f.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const r = await page.evaluate(async ({ data, mime }) => {
    const img = new Image(); img.src = `data:${mime};base64,${data}`; await img.decode();
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data; const T = [8, 12, 16, 20, 24], dk = [0, 0, 0, 0, 0]; let sat = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2], y = .2126 * R + .7152 * G + .0722 * B;
      for (let k = 0; k < T.length; k++) if (y <= T[k]) dk[k]++;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      if (mx >= 89 && (mx - mn) / mx >= .45) sat++;
    }
    return { dk: dk.map(v => (v / n * 100).toFixed(1)).join(" "), sat: sat / n };
  }, { data, mime });
  console.log(`${f}\tluma≤8,12,16,20,24: ${r.dk}\tsaturated ${(r.sat * 100).toFixed(2)}%`);
}
await b.close();
