#!/usr/bin/env node
// Renders the character portraits in-engine (Prompt 07; fal is not approved, so this is the free route): drives the
// dev-only portrait studio (?dev=portraits, src/dev/PortraitStudio.ts) in a capture build, writes
//   public/assets/portraits/<id>-dossier.webp (3:4) and <id>-bust.webp (square),
// records the paths in src/content/characters.json, and composes the contact sheet docs/screens/07/portraits.png.
//
// Usage: npm run preview:capture (port 4174) in one shell, then: node tools/shoot-portraits.mjs [baseUrl]
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const base = process.argv[2] ?? 'http://localhost:4174';
const OUT = 'public/assets/portraits';
const SHEET = 'docs/screens/07/portraits.png';
await mkdir(OUT, { recursive: true });
await mkdir('docs/screens/07', { recursive: true });

const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const page = await b.newPage({ viewport: { width: 800, height: 1100 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); else if (m.text().startsWith('[portrait]')) console.log(m.text()); });
await page.goto(`${base}/?dev=portraits`);
await page.waitForFunction(() => window.__crownfall?.portraits, null, { timeout: 60000 });
const ids = await page.evaluate(() => window.__crownfall.portraits.ids);

// characters.json is hand-formatted: patch the two fields in place rather than re-serialising the whole file.
let charsText = await readFile('src/content/characters.json', 'utf8');
function setPortraits(id) {
  const at = charsText.indexOf(`"id": "${id}"`);
  if (at < 0) return false;
  for (const [field, kind] of [['portraitDossier', 'dossier'], ['portraitBust', 'bust']]) {
    const re = new RegExp(`"${field}": (null|"[^"]*")`, 'g');
    re.lastIndex = at;
    const m = re.exec(charsText);
    if (!m) return false;
    const v = `"${field}": "assets/portraits/${id}-${kind}.webp"`;
    charsText = charsText.slice(0, m.index) + v + charsText.slice(m.index + m[0].length);
  }
  return true;
}
const tiles = [];
for (const id of ids) {
  for (const kind of ['dossier', 'bust']) {
    const url = await page.evaluate(([i, k]) => window.__crownfall.portraits.render(i, k), [id, kind]);
    const png = Buffer.from(url.split(',')[1], 'base64');
    const file = `${OUT}/${id}-${kind}.webp`;
    await sharp(png).webp({ quality: 80 }).toFile(file);
    if (kind === 'dossier') tiles.push({ id, png });
    console.log('[portraits]', file);
  }
  if (!setPortraits(id)) console.warn('[portraits] no characters.json entry for', id);
}
JSON.parse(charsText);   // still valid
await writeFile('src/content/characters.json', charsText);
await b.close();

// Contact sheet: the nine dossiers, 5 + 4, at 300 × 400 with the id beneath.
const W = 300, H = 400, PAD = 16, LABEL = 28, COLS = 5;
const rows = Math.ceil(tiles.length / COLS);
const sheetW = COLS * W + (COLS + 1) * PAD, sheetH = rows * (H + LABEL) + (rows + 1) * PAD;
const comps = [];
for (let i = 0; i < tiles.length; i++) {
  const x = PAD + (i % COLS) * (W + PAD), y = PAD + Math.floor(i / COLS) * (H + LABEL + PAD);
  comps.push({ input: await sharp(tiles[i].png).resize(W, H).png().toBuffer(), left: x, top: y });
  const svg = `<svg width="${W}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="20" font-family="monospace" font-size="15" letter-spacing="3" fill="#b8c6d6">${tiles[i].id.toUpperCase()}</text></svg>`;
  comps.push({ input: Buffer.from(svg), left: x, top: y + H + 4 });
}
await sharp({ create: { width: sheetW, height: sheetH, channels: 3, background: '#05060a' } }).composite(comps).png().toFile(SHEET);
console.log('[portraits] sheet', SHEET);
if (errors.length) { console.error('[portraits] page errors:\n' + errors.join('\n')); process.exit(1); }
