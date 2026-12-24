import { test, expect, type Page, type Request } from '@playwright/test';

// Prompt 03 acceptance: The Veyra Archives (bible §10.4, §13).
const SAVE_KEY = 'crownfall.save.v1';
const BOOK_KEY = 'crownfall.book.v1';
const SIZES: [number, number][] = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];
const SHOT = (name: string) => `docs/screens/03/${name}.png`;

/** Block every request that is not to the game's own origin, and record what was fetched. */
async function offline(page: Page): Promise<string[]> {
  const urls: string[] = [];
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    return route.abort();
  });
  page.on('request', (r: Request) => urls.push(r.url()));
  return urls;
}

async function openArchives(page: Page) {
  await page.waitForSelector('#title-ui');
  await page.keyboard.press('Enter');
  await expect(page.locator('#title-ui')).toHaveAttribute('data-phase', 'menu');
  await page.locator('#title-menu li[data-id="archives"]').click();
  await page.waitForSelector('#archives');
}
const data = (page: Page) => page.locator('#archives').evaluate(el => ({ ...(el as HTMLElement).dataset }));

/** Turn to the last page of the open chapter, checking on every page that no text is clipped. */
async function readToEnd(page: Page): Promise<{ pages: number; maxTurnMs: number }> {
  let d = await data(page);
  const pages = +d.pages!;
  const step = d.layout === 'spread' ? 2 : 1;
  let maxTurnMs = 0;
  for (let guard = 0; guard < 200; guard++) {
    const clip = await page.evaluate(() => {
      const f = document.querySelector<HTMLElement>('.bk-flow')!;
      return { over: f.scrollHeight - f.clientHeight };
    });
    expect(clip.over, `vertical overflow on ${d.chapter} p${d.page}`).toBeLessThanOrEqual(1);
    if (+d.page! + step >= pages) break;
    await page.keyboard.press('ArrowRight');
    const next = await data(page);
    expect(+next.page!).toBe(+d.page! + step);
    maxTurnMs = Math.max(maxTurnMs, +next.turnMs!);
    d = next;
  }
  return { pages, maxTurnMs };
}

test('fresh and offline: the Archives open and every unsealed chapter reads to the end; the chunk loads only on open', async ({ page }) => {
  const urls = await offline(page);
  await page.goto('/');
  await page.waitForSelector('#title-ui');
  await page.waitForTimeout(500);
  expect(urls.some(u => /\/assets\/book-[^/]*\.js$/.test(u)), 'book chunk fetched before the Archives opened').toBe(false);
  const titleRequests = urls.length;

  await openArchives(page);
  expect(urls.slice(titleRequests).some(u => /\/assets\/book-[^/]*\.js$/.test(u))).toBe(true);
  expect(urls.every(u => u.startsWith('http://localhost') || u.startsWith('data:'))).toBe(true);
  await expect(page.locator('#archives')).toHaveAttribute('data-view', 'contents');

  await expect(page.locator('.bk-toc-item')).toHaveCount(13, { timeout: 15_000 });   // the contents render after the chunk loads
  const ids = await page.locator('.bk-toc-item').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.chapter!));
  expect(ids).toHaveLength(13);
  let totalPages = 0, worstTurn = 0;
  for (const id of ids) {
    await page.locator(`.bk-toc-item[data-chapter="${id}"]`).click();
    await expect(page.locator('#archives')).toHaveAttribute('data-chapter', id);
    const r = await readToEnd(page);
    totalPages += r.pages; worstTurn = Math.max(worstTurn, r.maxTurnMs);
    await page.keyboard.press('Home');
    await expect(page.locator('#archives')).toHaveAttribute('data-view', 'contents');
  }
  console.log(`[archives] read ${ids.length} chapters, ${totalPages} pages at 1920×1080; worst page-turn script cost ${worstTurn.toFixed(2)} ms`);
  expect(worstTurn).toBeLessThan(16);

  // Sealed text never reaches the DOM while sealed.
  await page.locator('.bk-toc-item[data-chapter="ch07"]').click();
  expect(await page.locator('#archives').innerText()).not.toContain('Twenty-eight minutes');
  await expect(page.locator('.bk-seal')).toHaveCount(1);
});

test('c005Complete unlocks Chapter 8 and not the Three Futures', async ({ page }) => {
  await page.addInitScript(([k]) => localStorage.setItem(k!, JSON.stringify({ version: 1, flags: { c005Complete: true } })), [SAVE_KEY]);
  await page.goto('/');
  await openArchives(page);
  await page.locator('.bk-toc-item[data-chapter="ch08"]').click();
  await expect(page.locator('.bk-seal')).toHaveCount(0);
  await expect(page.locator('.bk-unsealed')).toHaveCount(1);
  await page.keyboard.press('Home');
  await page.locator('.bk-toc-item[data-chapter="ch10"]').click();
  await expect(page.locator('.bk-seal')).toHaveCount(3);

});

test('endingsSeen [A] unlocks only The Guardian (and the afterword), not Chapter 8', async ({ page }) => {
  await page.addInitScript(([k]) => localStorage.setItem(k!, JSON.stringify({ version: 1, endingsSeen: ['A'] })), [SAVE_KEY]);
  await page.goto('/');
  await openArchives(page);
  await page.locator('.bk-toc-item[data-chapter="ch10"]').click();
  await expect(page.locator('.bk-unsealed')).toHaveCount(1);
  await expect(page.locator('.bk-unsealed h2')).toHaveText('The Guardian');
  await expect(page.locator('.bk-seal')).toHaveCount(2);
  await page.keyboard.press('Home');
  await page.locator('.bk-toc-item[data-chapter="ch08"]').click();
  await expect(page.locator('.bk-seal')).toHaveCount(1);
});

test('breaking a seal asks first, is remembered, and Re-seal all closes it again', async ({ page }) => {
  await page.goto('/');
  await openArchives(page);
  await page.locator('.bk-toc-item[data-chapter="ch10"]').click();
  await page.locator('.bk-break').first().click();
  await expect(page.locator('.k-modal')).toBeVisible();
  await page.keyboard.press('Escape');                       // keep it sealed
  await expect(page.locator('.bk-seal')).toHaveCount(3);
  await page.locator('.bk-break').first().click();
  await page.locator('.k-modal .k-btn', { hasText: 'Break the seal' }).click();
  await expect(page.locator('.bk-seal')).toHaveCount(2);
  await page.reload();
  await openArchives(page);                                   // reopens at the last position, Chapter 10
  await expect(page.locator('#archives')).toHaveAttribute('data-chapter', 'ch10');
  await expect(page.locator('.bk-seal')).toHaveCount(2);
  await page.locator('.bk-reseal').click();
  await page.locator('.k-modal .k-btn', { hasText: 'Re-seal all' }).click();
  await expect(page.locator('.bk-seal')).toHaveCount(3);
});

test('a reload restores the chapter and page, and bookmarks persist', async ({ page }) => {
  await page.goto('/');
  await openArchives(page);
  await page.locator('.bk-toc-item[data-chapter="ch03"]').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const before = await data(page);
  expect(+before.page!).toBeGreaterThan(0);
  await page.keyboard.press('KeyB');
  await expect(page.locator('#archives')).toHaveAttribute('data-marked', 'true');
  await page.reload();
  await openArchives(page);
  const after = await data(page);
  expect(after.chapter).toBe('ch03');
  expect(after.page).toBe(before.page);
  await expect(page.locator('#archives')).toHaveAttribute('data-marked', 'true');
  await page.keyboard.press('Home');
  await expect(page.locator('.bk-mark-item[data-chapter="ch03"]')).toHaveCount(1);
});

test('Play works from a page, and Esc walks back to the title menu', async ({ page }) => {
  await page.goto('/');
  await openArchives(page);
  await page.locator('.bk-toc-item[data-chapter="ch01"]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#archives')).toHaveAttribute('data-view', 'contents');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.state === 'title');
  await expect(page.locator('#archives')).toHaveCount(0);
  await expect(page.locator('#title-menu li.is-active')).toHaveAttribute('data-id', 'archives');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#archives');
  await page.locator('.bk-play').click();
  await page.waitForFunction(() => document.body.dataset.state === 'game');
  await expect(page.locator('#archives')).toHaveCount(0);
});

for (const [w, h] of SIZES) {
  test(`layout at ${w}×${h}: no clipped text; screenshots`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await openArchives(page);
    await page.waitForTimeout(250);
    const headFits = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.bk-head, .bk-foot')].every(e => e.scrollWidth <= e.clientWidth + 1));
    expect(headFits).toBe(true);
    await page.screenshot({ path: SHOT(`contents-${w}x${h}`) });
    await page.locator('.bk-toc-item[data-chapter="ch02"]').click();
    const d = await data(page);
    expect(d.layout).toBe(w >= 1280 ? 'spread' : 'single');
    if (d.layout === 'spread') await page.keyboard.press('ArrowRight');  // the spread with the margin note
    else { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); }
    await page.waitForTimeout(300);
    // Margin notes on visible pages stay inside the book.
    const notesInside = await page.evaluate(() => {
      const book = document.querySelector('.bk-clip')!.getBoundingClientRect();
      return [...document.querySelectorAll('.bk-margin')].every(n => {
        const r = n.getBoundingClientRect();
        const visible = r.right > book.left && r.left < book.right;
        return !visible || (r.right <= book.right + 1 && r.bottom <= book.bottom + 1);
      });
    });
    expect(notesInside).toBe(true);
    await page.screenshot({ path: SHOT(`chapter-${w}x${h}`) });
    await readToEnd(page);
    await page.keyboard.press('Home');
    await page.locator('.bk-toc-item[data-chapter="ch06"]').click();
    const d6 = await data(page);
    for (let p = 0; p + (d6.layout === 'spread' ? 2 : 1) < +d6.pages!; p += d6.layout === 'spread' ? 2 : 1) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: SHOT(`seal-${w}x${h}`) });
  });
}
