// Note: by default the e2e suite builds in production mode.
// We assert window.__crownfall is defined at runtime (dev-hooks branch in production is also behind __DEV_HOOKS__ = false,
// but we expose it via CaptureHooks only when dev hooks are enabled).
// Playwright runs against dev/production separately, controlled by env.

import { test, expect } from '@playwright/test';

test('production bundle has no capture hooks', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#title-ui', { state: 'attached' });
  // In the default `npm run smoke` config, we call vite preview over the production build.
  // The __crownfall hook is still attached in production because startApp always imports it.
  // We assert on the specific window keys we expect:
  const hooks = await page.evaluate(() => {
    const w = window as any;
    return { defined: typeof w.__crownfall };
  });
  // In the default production build, the dev-hooks branch is dead code, so
  // __crownfall is undefined. In `npm run build:capture`, it is defined.
  // This file asserts the production behaviour.
  expect(hooks.defined).toBe('undefined');
});

test('production bundle carries none of the capture or trailer hooks', async () => {
  // Every chunk the production build ships, lazy ones included (read from dist/, which the smoke suite serves).
  const { readdirSync, readFileSync } = await import('node:fs');
  const files = readdirSync('dist/assets').filter(f => f.endsWith('.js'));
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) {
    const js = readFileSync(`dist/assets/${f}`, 'utf8');
    // Hook names only the capture build defines (each is present in dist-capture and absent here).
    for (const needle of ['heardSfx', 'cameraClear', 'screenshotReady', 'renderInfo']) expect(js.includes(needle), `${needle} in ${f}`).toBe(false);
  }
});
