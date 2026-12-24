// Subtitles are always on (bible §9.3), for every voiced line: HOLLOW's cold open, the narrator, barks, conversations
// and the endings. The size setting (Settings → Accessibility) reaches all of them, not only conversations.
import { test, expect } from '@playwright/test';

test.describe('Subtitles', () => {
  test('cold open and narrator are subtitled on a new game, and follow the size setting', async ({ page }) => {
    // Record every attributed subtitle as it appears, so a slow first frame cannot make the check miss HOLLOW's line.
    await page.addInitScript(() => {
      const seen: string[] = ((window as any).__subs = []);
      setInterval(() => {
        const el = document.querySelector('.bark-line.on');
        const t = el ? `${el.querySelector('.bark-who')?.textContent}|${el.querySelector('.bark-text')?.textContent}` : '';
        if (t && seen[seen.length - 1] !== t) seen.push(t);
      }, 50);
    });
    await page.goto('/?district=old-veyra');
    await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 60_000 });

    // HOLLOW's spoken cold open: an attributed subtitle, not a notice banner.
    await expect.poll(() => page.evaluate(() => ((window as any).__subs as string[]).some(t => t.startsWith('HOLLOW|Six names'))),
      { timeout: 10_000 }).toBe(true);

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
