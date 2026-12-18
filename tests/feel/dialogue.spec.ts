// Prompt 07 acceptance in the browser (capture build, ?dev=dialogue): every conversation plays to an end in its own
// district, the keys work (Space advances, 1–4 choose, holding Esc skips seen lines), the dialogue frames are legible
// and unclipped at 1920×1080 and 1024×640, the lens stays clear, a conversation starts in ≤ 50 ms once preloaded,
// four NPCs on screen cost ≤ 12 draw calls, and the nine NPCs stand animated on their marks (no T-poses).
// Screens go to docs/screens/07/.

import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screens/07';
mkdirSync(OUT, { recursive: true });

const D = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { const d = (window as any).__crownfall.dialogue; return d[f as string](...(a as unknown[])); }, [fn, args] as const);
const state = (page: Page) => D(page, 'state') as Promise<any>;

async function open(page: Page, id: string, entry?: string) {
  await page.goto(`/?dev=dialogue&id=${id}${entry ? `&entry=${entry}` : ''}`);
  await page.waitForFunction(() => (window as any).__crownfall?.dialogue?.state().active === true, null, { timeout: 60_000 });
}

/** Step until `pred` holds for the current line (choosing the first plain option at choices). */
async function stepUntil(page: Page, pred: (s: any) => boolean, max = 80) {
  for (let i = 0; i < max; i++) {
    const s = await state(page);
    if (pred(s)) return s;
    await D(page, 'finishTyping');
    if (s.choices) {
      const c = s.choices.find((x: any) => x.available && x.tone !== 'insight') ?? s.choices.find((x: any) => x.available);
      await D(page, 'choose', c.id);
    } else await D(page, 'advance');
    await page.waitForTimeout(30);
  }
  throw new Error('line not reached');
}

const RUNS: [string, string | undefined][] = [
  ['prologue', 'cold'], ['prologue', 'locker'], ['prologue', 'offers'], ['prologue', 'list'],
  ['hollow', 'c001'], ['hollow', 'c006'],
  ['c001', 'watch'], ['c001', 'sera'], ['c002', undefined], ['c003', undefined], ['c004', undefined], ['c005', undefined], ['c006', undefined]
];

test.describe('Dialogue (Prompt 07)', () => {
  for (const [id, entry] of RUNS) {
    test(`${id}${entry ? ':' + entry : ''} plays to an end with the lens clear`, async ({ page }) => {
      await open(page, id, entry);
      let clearMin = true;
      for (let i = 0; i < 400; i++) {
        const s = await state(page);
        if (!s.active) break;
        clearMin &&= s.lensClear;
        await D(page, 'finishTyping');
        if (s.choices) {
          const c = s.choices.find((x: any) => x.available && x.tone !== 'insight') ?? s.choices.find((x: any) => x.available);
          await D(page, 'choose', c.id);
        } else await D(page, 'advance');
        await page.waitForTimeout(20);
      }
      const s = await state(page);
      expect(s.active).toBe(false);
      expect(s.last?.trace.length ?? 0).toBeGreaterThan(0);
      expect(clearMin).toBe(true);
    });
  }

  test('keys: Space advances, 1–4 choose, mouse clicks advance', async ({ page }) => {
    await open(page, 'c002');
    const first = await state(page);
    await page.keyboard.press('Space');          // finishes the typing
    await page.keyboard.press('Space');          // goes on
    await page.waitForTimeout(80);
    const second = await state(page);
    expect(second.node).not.toBe(first.node);
    const atChoice = await stepUntil(page, s => !!s.choices);
    await page.keyboard.press('Space');          // the line finishes typing before the choices take a key
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(80);
    const after = await state(page);
    expect(after.node).not.toBe(atChoice.node);
    expect(after.trace.length).toBeGreaterThan(atChoice.trace.length);
    await page.mouse.click(960, 300);           // click: finish the typing / go on
    await page.waitForTimeout(80);
    expect((await state(page)).active).toBe(true);
  });

  test('holding Esc skips lines already seen, and only those', async ({ page }) => {
    await open(page, 'hollow', 'c002');
    await D(page, 'auto');
    expect((await state(page)).active).toBe(false);
    // Second time through, every line is seen: holding Esc runs it out without input.
    await D(page, 'start', 'hollow', 'c002');
    expect((await state(page)).seen).toBe(true);
    await page.keyboard.down('Escape');
    await page.waitForFunction(() => (window as any).__crownfall.dialogue.state().active === false, null, { timeout: 10_000 });
    await page.keyboard.up('Escape');
    // An unseen line does not skip: c003 opens on lines this save has never shown.
    await D(page, 'start', 'c003');
    const s = await state(page);
    expect(s.seen).toBe(false);
    await page.keyboard.down('Escape');
    await page.waitForTimeout(700);
    await page.keyboard.up('Escape');
    const s2 = await state(page);
    expect(s2.active).toBe(true);
    expect(s2.node).toBe(s.node);
  });

  test('radio lines: the glitch frame and the HOLLOW glyph', async ({ page }) => {
    await open(page, 'prologue', 'cold');
    const s = await state(page);
    expect(s.radio).toBe(true);
    expect(s.framing).toBe('wide');
    await expect(page.locator('.dlg.radio')).toHaveCount(1);
    await expect(page.locator('.dlg-portrait .dlg-glyph')).toBeVisible();
    await D(page, 'finishTyping');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/radio-1920.png` });
  });

  for (const [w, h] of [[1920, 1080], [1024, 640]] as const) {
    test(`legible and unclipped at ${w}×${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      // Lucien's offer: the longest lines and four choices.
      await open(page, 'c002');
      await D(page, 'resetSave');
      await D(page, 'start', 'c002');
      const offer = await stepUntil(page, s => s.node === 'offer');
      await D(page, 'finishTyping');
      await page.waitForTimeout(900);
      const m = await D(page, 'metrics') as any;
      expect(m.view.fits).toBe(true);
      expect(m.view.lineFont).toBeGreaterThanOrEqual(w < 1200 ? 18 : 26);
      expect(offer.speaker).toBe('lucien');
      await page.screenshot({ path: `${OUT}/dialogue-offer-${w}.png` });
      const decide = await stepUntil(page, s => !!s.choices && s.choices.length >= 3);
      await page.waitForTimeout(600);
      expect(((await D(page, 'metrics')) as any).view.fits).toBe(true);
      expect(decide.choices.length).toBeLessThanOrEqual(4);
      await page.screenshot({ path: `${OUT}/dialogue-choices-${w}.png` });
      // The reverse angle: over the partner onto Wraith.
      await open(page, 'c004');
      await stepUntil(page, s => s.speaker === 'wraith');
      await D(page, 'finishTyping');
      await page.waitForTimeout(900);
      expect((await state(page)).lensClear).toBe(true);
      await page.screenshot({ path: `${OUT}/dialogue-reverse-${w}.png` });
    });
  }

  test('a preloaded conversation starts in ≤ 50 ms', async ({ page }) => {
    await open(page, 'c004');
    await D(page, 'stop');
    const times: number[] = [];
    for (let i = 0; i < 3; i++) times.push(await D(page, 'start', 'c004', undefined, true) as number);
    console.log('[dialogue] start ms', times.map(t => t.toFixed(1)).join(', '));
    expect(Math.min(...times)).toBeLessThanOrEqual(50);
    expect(times[times.length - 1]!).toBeLessThanOrEqual(50);
  });

  test('NPC sheet: nine NPCs on their marks, animated, four on screen in ≤ 12 draw calls', async ({ page }) => {
    test.setTimeout(240_000);
    const groups: [string, string][] = [['old-veyra', 'prologue'], ['underline', 'c002'], ['glass', 'c004'], ['spire', 'c006']];
    const tiles: { id: string; png: Buffer; clip: string }[] = [];
    for (const [district, id] of groups) {
      await open(page, id);
      await D(page, 'stop');
      const placed = await D(page, 'placeOnMarks', district) as { id: string; clip: string; bones: number }[];
      for (const p of placed) {
        expect(p.clip).not.toBe('none');
        expect(p.bones).toBeGreaterThan(10);   // posed away from the bind pose: no T-pose
      }
      if (district === 'old-veyra') {
        await page.waitForTimeout(200);
        const m = await D(page, 'metrics') as any;
        expect(m.npcs).toBe(4);
        expect(m.npcDraws).toBeLessThanOrEqual(12);
        console.log('[dialogue] 4 NPCs:', m.npcDraws, 'NPC draw calls');
      }
      for (const p of placed) {
        expect(await D(page, 'frameNpc', p.id)).toBe(true);
        await page.waitForTimeout(900);
        tiles.push({ id: p.id, clip: p.clip, png: await page.screenshot({ clip: { x: 560, y: 90, width: 800, height: 900 } }) });
      }
    }
    expect(tiles.map(t => t.id).sort()).toEqual(['ivo', 'ledger', 'lucien', 'mara', 'nera', 'rusk', 'sera', 'steward', 'tamsin']);
    const W = 400, H = 450, PAD = 12, COLS = 5, LABEL = 26;
    const rows = Math.ceil(tiles.length / COLS);
    const comps: { input: Buffer; left: number; top: number }[] = [];
    for (let i = 0; i < tiles.length; i++) {
      const x = PAD + (i % COLS) * (W + PAD), y = PAD + Math.floor(i / COLS) * (H + LABEL + PAD);
      comps.push({ input: await sharp(tiles[i]!.png).resize(W, H).png().toBuffer(), left: x, top: y });
      const label = `${tiles[i]!.id.toUpperCase()} · ${tiles[i]!.clip}`;
      comps.push({ input: Buffer.from(`<svg width="${W}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="19" font-family="monospace" font-size="15" letter-spacing="2" fill="#b8c6d6">${label}</text></svg>`), left: x, top: y + H + 3 });
    }
    await sharp({ create: { width: COLS * W + (COLS + 1) * PAD, height: rows * (H + LABEL + PAD) + PAD, channels: 3, background: '#05060a' } })
      .composite(comps).png().toFile(`${OUT}/npcs.png`);
  });
});
