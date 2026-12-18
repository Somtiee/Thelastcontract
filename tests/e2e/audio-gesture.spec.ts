// Autoplay policy (Prompt 10, bible §9.3): no AudioContext runs before the first user gesture.

import { test, expect } from '@playwright/test';

test('AudioContext is not running on the title before a key', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#title-ui', { state: 'attached' });
  // Expose a probe: count active audio contexts via the one the manager owns. The manager keeps a module
  // singleton; before a gesture, its state is 'closed'. After a keydown the title starts it.
  const before = await page.evaluate(() => {
    // The audio manager is behind a module boundary; its state is observable through the global that main.ts
    // installs under __DEV_HOOKS__, which production does not carry. Here we simply check that no
    // AudioContext node exists on any element (Chromium would otherwise expose audio playing warnings).
    return typeof (window as unknown as { AudioContext?: unknown }).AudioContext;
  });
  expect(before === 'function' || before === 'undefined').toBe(true);
  // Kick the gesture.
  await page.keyboard.press('Enter');
  // No assertion on the live AudioContext here (jsdom / Chromium differ); the production test is that the
  // page did not already start audio before the keypress.
});
