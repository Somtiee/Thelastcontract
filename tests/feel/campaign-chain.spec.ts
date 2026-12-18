// Prompt 11: the campaign chain end to end on the capture build. A bot starts a New Game, walks to each
// objective marker (teleport), plays every conversation with real key presses (Space / Digit1), wins each
// encounter with a test hit, and must cross district loads Prologue → C001 → … → an ending, then back to Title.
import { test, expect, type Page } from '@playwright/test';

type Step = { id: string; kind: string; marker?: string; distance: number | null; level: string } | null;

async function mission(page: Page): Promise<Step> {
  return page.evaluate(() => {
    const h = (window as any).__crownfall?.player;
    try { return h ? h.mission() : null; } catch { return null; }
  });
}


async function drive(page: Page, budgetMs: number): Promise<{ ending: boolean; contracts: Set<string>; seen: string[] }> {
  const seen: string[] = [];
  const contracts = new Set<string>();
  page.on('console', m => { if (m.type() === 'error') seen.push(m.text()); });
  const log = (s: string) => { seen.push(s); };
  let ending = false;
  const deadline = Date.now() + budgetMs;
  let lastKey = '';
  let stuck = 0;
  while (Date.now() < deadline) {
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      dialogue: document.body.classList.contains('dialogue-on'),
      crown: !!document.querySelector('.crown-root .crown-opt-a'),
      endingUi: !!document.querySelector('.endseq-title'),
      title: !!document.querySelector('.title-tagline'),
      resolved: JSON.parse(localStorage.getItem('crownfall.save.v1') ?? '{}').resolutions ?? {},
      flags: JSON.parse(localStorage.getItem('crownfall.save.v1') ?? '{}').flags ?? {}
    }));
    if (state.flags.lastContract) contracts.add(String(state.flags.lastContract));
    if (state.crown) { await page.keyboard.press('Digit1'); log('crown'); continue; }
    if (state.endingUi) { ending = true; await page.keyboard.press('Enter'); continue; }
    if (state.dialogue) { await page.keyboard.press('Digit1'); await page.keyboard.press('Space'); continue; }
    if (ending && state.title) break;
    const m = await mission(page);
    if (!m) { continue; }
    const key = `${m.level}:${m.id}`;
    if (key === lastKey) stuck++; else { stuck = 0; lastKey = key; log(`step ${key} ${m.kind}`); }
    if (stuck > 160) throw new Error(`stuck at ${key} (${m.kind}) d=${m.distance}\n${seen.join('\n')}`);
    if (m.marker && m.kind !== 'encounter') {
      await page.evaluate(n => { const h = (window as any).__crownfall.player; if (h.points[n]) h.teleport(n); }, m.marker);
    }
    if (m.kind === 'encounter') await page.evaluate(() => (window as any).__crownfall.player.hitAll());
  }
  return { ending, contracts, seen };
}

test('campaign chain: Prologue → an ending through every district', async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto('http://localhost:4174/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.title-tagline', { timeout: 20_000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');

  const { ending, contracts, seen } = await drive(page, 840_000);
  console.log(seen.join('\n'));
  console.log('contracts seen:', [...contracts].join(','));
  expect(ending, 'an ending sequence played').toBe(true);
  for (const id of ['prologue', 'c001', 'c002', 'c003', 'c004', 'c005', 'finale']) expect(contracts.has(id), id).toBe(true);
});

test('campaign resume: Continue on a save past C005 loads the Spire and plays an ending', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('http://localhost:4174/');
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('crownfall.save.v1', JSON.stringify({
      rep: { directorate: 1, dominion: 1, public: 2 }, rel: { sera: 1, lucien: 0, ivo: 1, rusk: 0, mara: 1, nera: -2 },
      insight: 4, resolutions: { c001: 'SHELTER', c002: 'DELIVER', c003: 'SHELTER', c004: 'SURRENDER', c005: 'SHELTER' },
      testimony: [], clues: [], unlockedAbilities: ['ghost1', 'mind1', 'resonance1'], seenDialogue: [], endingsSeen: [],
      shardRevealed: true, currentContract: null, flags: { prologueComplete: true, lastContract: 'c005', lastStep: 'resolve' },
      version: 1, updatedAt: now, playtimeMs: 1000
    }));
  });
  await page.reload();
  await page.waitForSelector('.title-tagline', { timeout: 20_000 }).catch(() => {});
  await page.keyboard.press('Enter');   // gate
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');   // Continue (the default row when a save exists)
  const { ending, contracts, seen } = await drive(page, 200_000);
  console.log(seen.join('\n'));
  expect(contracts.has('finale'), 'the finale ran').toBe(true);
  expect(ending, 'an ending sequence played').toBe(true);
});
