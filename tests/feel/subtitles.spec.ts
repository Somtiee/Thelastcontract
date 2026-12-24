// Subtitles are always on (bible §9.3), for every voiced line: HOLLOW's cold open, the narrator, barks, conversations
// and the endings. The size setting (Settings → Accessibility) reaches all of them, not only conversations.
import { test, expect } from '@playwright/test';

test.describe('Subtitles', () => {
  test('cold open and narrator are subtitled on a new game, and follow the size setting', async ({ page }) => {
    await page.goto('/?district=old-veyra');
    await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 60_000 });

    // HOLLOW's spoken cold open: an attributed subtitle, not a notice banner.
    const bark = page.locator('.bark-line.on');
    await expect(bark).toBeVisible({ timeout: 5_000 });
    await expect(bark.locator('.bark-who')).toHaveText('HOLLOW');
    await expect(bark.locator('.bark-text')).toContainText('Six names');

    // The narrator follows once HOLLOW is done, in its own subtitle.
    const narr = page.locator('.narration-line.on');
    await expect(narr).toContainText('Veyra', { timeout: 15_000 });

    // The size setting applies outside conversations too.
    const size = () => narr.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const medium = await size();
    await page.evaluate(() => (window as any).__crownfall.sound.subs('large'));
    await expect(page.locator('body')).toHaveAttribute('data-subs', 'large');
    expect(await size()).toBeGreaterThan(medium);
    await page.evaluate(() => (window as any).__crownfall.sound.subs('small'));
    expect(await size()).toBeLessThan(medium);
    await page.evaluate(() => (window as any).__crownfall.sound.subs('medium'));
  });
});
