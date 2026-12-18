import { test, expect, type Page } from '@playwright/test';

const SAVE_KEY = 'crownfall.save.v1';
const SETTINGS_KEY = 'crownfall.settings.v1';

async function toMenu(page: Page) {
  await page.waitForSelector('#title-ui');
  await page.keyboard.press('Enter');
  await expect(page.locator('#title-ui')).toHaveAttribute('data-phase', 'menu');
}
const ids = (page: Page) => page.locator('#title-menu li').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.id));
const active = (page: Page) => page.locator('#title-menu li.is-active').getAttribute('data-id');

test('fresh storage: no Continue, New Game focused', async ({ page }) => {
  await page.goto('/');
  await toMenu(page);
  expect(await ids(page)).toEqual(['newgame', 'archives', 'settings', 'credits']);
  expect(await active(page)).toBe('newgame');
  await expect(page.locator('#pause, .k-modal')).toHaveCount(0);   // nothing from play sits behind the title
});

test('with a save: Continue appears and is focused', async ({ page }) => {
  await page.addInitScript(([k]) => localStorage.setItem(k!, JSON.stringify({ version: 1 })), [SAVE_KEY]);
  await page.goto('/');
  await toMenu(page);
  expect((await ids(page))[0]).toBe('continue');
  expect(await active(page)).toBe('continue');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.body.dataset.state === 'game');
});

test('the whole menu works with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  await toMenu(page);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  expect(await active(page)).toBe('settings');
  await page.keyboard.press('Enter');
  await expect(page.locator('#settings-screen')).toBeVisible();
  await page.keyboard.press('KeyE'); // Audio tab
  await expect(page.locator('.k-tab[aria-selected="true"]')).toHaveText('Audio');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings-screen')).toHaveCount(0);
  await expect(page.locator('#title-ui')).toHaveAttribute('data-phase', 'menu');
  await page.keyboard.press('KeyS');
  expect(await active(page)).toBe('credits');
  await page.keyboard.press('Enter');
  await expect(page.locator('#credits-screen')).toBeVisible();
  await expect(page.locator('#credits-screen')).toContainText('Cormorant Garamond');
  await page.keyboard.press('Escape');
  await expect(page.locator('#credits-screen')).toHaveCount(0);
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  expect(await active(page)).toBe('archives');
  await page.keyboard.press('Enter'); // The Veyra Archives open on the contents; Esc leaves them
  await page.waitForFunction(() => document.body.dataset.state === 'archives');
  await expect(page.locator('#archives[data-view="contents"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.state === 'title');
  await expect(page.locator('#title-ui')).toHaveAttribute('data-phase', 'menu');
  expect(await active(page)).toBe('archives');
  await page.keyboard.press('ArrowUp');
  expect(await active(page)).toBe('newgame');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.body.dataset.state === 'game');
});

test('the whole menu works with the mouse alone', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#title-ui');
  await page.mouse.click(960, 540);
  await expect(page.locator('#title-ui')).toHaveAttribute('data-phase', 'menu');
  await page.locator('#title-menu li[data-id="settings"]').click();
  await expect(page.locator('#settings-screen')).toBeVisible();
  await page.locator('.k-tab', { hasText: 'Accessibility' }).click();
  const shake = page.locator('.k-row[data-key="cameraShake"] .k-toggle');
  await shake.click();
  await expect(shake).toHaveAttribute('aria-checked', 'false');
  await page.locator('#settings-screen .k-btn', { hasText: 'Back' }).click();
  await expect(page.locator('#settings-screen')).toHaveCount(0);
  await page.locator('#title-menu li[data-id="credits"]').click();
  await expect(page.locator('#credits-screen')).toBeVisible();
  await page.locator('#credits-screen .k-btn', { hasText: 'Back' }).click();
  await expect(page.locator('#credits-screen')).toHaveCount(0);
  await page.locator('#title-menu li[data-id="newgame"]').click();
  await page.waitForFunction(() => document.body.dataset.state === 'game');
});

test('settings persist across a reload', async ({ page }) => {
  await page.goto('/');
  await toMenu(page);
  await page.locator('#title-menu li[data-id="settings"]').click();
  await page.locator('.k-tab', { hasText: 'Audio' }).click();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft'); // master 0.90 → 0.70
  await expect(page.locator('.k-row[data-key="volumeMaster"] output')).toHaveText('70%');
  await page.keyboard.press('Escape');
  await page.reload();
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), SETTINGS_KEY);
  expect(stored.settings.volumeMaster).toBeCloseTo(0.7, 5);
  await toMenu(page);
  await page.locator('#title-menu li[data-id="settings"]').click();
  await page.locator('.k-tab', { hasText: 'Audio' }).click();
  await expect(page.locator('.k-row[data-key="volumeMaster"] output')).toHaveText('70%');
});

test('fonts and brand load from our own origin only; no layout shift', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', r => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol !== 'data:') foreign.push(r.url()); });
  await page.addInitScript(() => {
    (window as any).__cls = 0;
    new PerformanceObserver(list => { for (const e of list.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__cls += e.value; })
      .observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await toMenu(page);
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(n => /\.woff2$/.test(n)));
  expect(fonts.length).toBeGreaterThanOrEqual(2);
  for (const f of fonts) expect(new URL(f).hostname).toBe('localhost');
  expect(await page.evaluate(() => document.fonts.check('500 14px Inter') && document.fonts.check('italic 500 22px "Cormorant Garamond"'))).toBe(true);
  const fav = await page.request.get('/favicon.svg');
  expect(fav.status()).toBe(200);
  await page.waitForTimeout(600);
  const cls = await page.evaluate(() => (window as any).__cls as number);
  console.log('[title] CLS', cls.toFixed(4));
  expect(cls).toBeLessThan(0.02);
  expect(foreign).toEqual([]);
});

test('rain layer costs ≤ 1.5 ms per frame at 2560×1440 (software GPU, relative)', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.goto('/');
  await toMenu(page);
  await page.waitForFunction(() => Number((document.querySelector('.title-rain') as HTMLElement)?.dataset.costMs) > 0, null, { timeout: 8000 });
  await page.waitForTimeout(2500);
  const ms = await page.evaluate(() => Number((document.querySelector('.title-rain') as HTMLElement).dataset.costMs));
  console.log('[title] rain cost ms/frame @2560x1440:', ms);
  expect(ms).toBeLessThan(1.5);
});
