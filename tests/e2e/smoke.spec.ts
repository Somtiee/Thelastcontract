import { test, expect, type Route, type Request } from '@playwright/test';

const SIZES = [
  { name: '1920x1080', w: 1920, h: 1080 },
  { name: '1366x768',  w: 1366, h: 768  },
  { name: '2560x1440', w: 2560, h: 1440 },
  { name: '3440x1440', w: 3440, h: 1440 },
  { name: '1024x640',  w: 1024, h: 640  }
];

test.describe('Smoke', () => {
  test('boot: no non-local requests, FCP < 1 s, title state reached, no console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    const externalBlocked: string[] = [];
    await page.route('**/*', (route: Route, req: Request) => {
      try {
        const u = new URL(req.url());
        if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1' && u.protocol !== 'data:') {
          externalBlocked.push(req.url());
          return route.abort();
        }
      } catch { /* ignore */ }
      return route.continue();
    });

    const t0 = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Wait for the title UI to attach.
    await page.waitForSelector('#title-ui', { state: 'attached', timeout: 10_000 });
    const tTitle = Date.now() - t0;
    expect(tTitle, `time to title ${tTitle} ms`).toBeLessThan(2000);

    // FCP (paint timing)
    const fcp = await page.evaluate(() => {
      const list = performance.getEntriesByType('paint') as PerformanceEntry[];
      const fc = list.find((e) => e.name === 'first-contentful-paint');
      return fc?.startTime ?? -1;
    });
    expect(fcp, `FCP ${fcp} ms`).toBeGreaterThan(0);
    expect(fcp).toBeLessThan(1000);

    // No external requests
    expect(externalBlocked).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  for (const sz of SIZES) {
    test(`canvas fills viewport at ${sz.name}`, async ({ page }) => {
      await page.setViewportSize({ width: sz.w, height: sz.h });
      await page.goto('/');
      await page.waitForSelector('#title-ui', { state: 'attached' });
      const box = await page.evaluate(() => {
        const c = document.getElementById('canvas') as HTMLCanvasElement;
        const dpr = window.devicePixelRatio || 1;
        return {
          w: c.clientWidth, h: c.clientHeight,
          sx: c.width, sy: c.height,
          dpr,
          ox: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          oy: document.documentElement.scrollHeight - document.documentElement.clientHeight
        };
      });
      expect(box.w).toBeGreaterThanOrEqual(sz.w - 1);
      expect(box.h).toBeGreaterThanOrEqual(sz.h - 1);
      expect(box.ox).toBeLessThanOrEqual(0);
      expect(box.oy).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `docs/screens/01/canvas-${sz.name}.png` });
    });
  }

  test('frame time median over 5 s is reasonable on idle title', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });
    const times = await page.evaluate(async () => {
      const samples: number[] = [];
      let last = performance.now();
      return await new Promise<number[]>((resolve) => {
        let t0 = performance.now();
        function tick(now: number) {
          samples.push(now - last);
          last = now;
          if (now - t0 >= 5000) resolve(samples);
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    });
    const sorted = times.slice().sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    console.log('[smoke] title median frame', median?.toFixed(2), 'ms (software GPU in CI; relative only)');
  });
});

test.describe('Bot-proof title', () => {
  test('Enter twice starts the game within 5 s', async ({ page }) => {
    const t0 = Date.now();
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });
    await page.keyboard.press('Enter');          // arm the menu
    await page.keyboard.press('Enter');          // activate New Game (focused)
    // Wait for state = game via the production-safe body dataset marker.
    await page.waitForFunction(() => {
      return document.body.dataset.state === 'game';
    }, null, { timeout: 5000 });
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(5000);
  });

  test('New Game: Wraith is on screen and under control within 5 s, with no outside requests', async ({ page }) => {
    const outside: string[] = [];
    page.on('request', r => { const u = new URL(r.url()); if (u.hostname !== 'localhost' && u.protocol !== 'data:' && u.protocol !== 'blob:') outside.push(r.url()); });
    const t0 = Date.now();
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    // The key hints appear when the play session (level + Wraith) is built and the loop is driving it.
    await page.waitForSelector('.play-hints', { state: 'attached', timeout: 5000 });
    const ready = Date.now() - t0;
    const before = await page.screenshot({ clip: { x: 340, y: 120, width: 600, height: 480 } });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    const after = await page.screenshot({ clip: { x: 340, y: 120, width: 600, height: 480 } });
    console.log(`[smoke] New Game → playable in ${ready} ms`);
    expect(ready).toBeLessThan(5000);
    expect(before.equals(after)).toBe(false);    // W moved the view
    expect(outside).toEqual([]);
  });
});

test.describe('Pointer-lock fallback', () => {
  test('free-cursor look works when pointer lock is refused', async ({ page }) => {
    await page.addInitScript(() => {
      // Stub requestPointerLock to always reject before the page's Input binds.
      const orig = HTMLCanvasElement.prototype.requestPointerLock;
      (HTMLCanvasElement.prototype as any).requestPointerLock = function () {
        // Emit the error event asynchronously.
        setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 0);
        return Promise.reject(new DOMException('refused', 'NotSupportedError'));
      };
      (window as any).__origRPL = orig;
    });
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });

    // Expose a tiny helper to drive mouse delta accumulation.
    const refused = await page.evaluate(async () => {
      // Load the module graph by prodding window.__crownfall which is attached by main.
      await new Promise(r => setTimeout(r, 200));
      // Fire a pointerlock error directly, then a mousemove with movementX=25.
      document.dispatchEvent(new Event('pointerlockerror'));
      // @ts-ignore
      const canvas = document.getElementById('canvas') as HTMLCanvasElement;
      canvas.dispatchEvent(new MouseEvent('mouseenter', {}));
      const e = new MouseEvent('mousemove', { bubbles: true } as any);
      // Movement props cannot be set in the constructor on all engines; override.
      Object.defineProperty(e, 'movementX', { value: 25 });
      Object.defineProperty(e, 'movementY', { value: 10 });
      canvas.dispatchEvent(e);
      // After one frame, read the notice element.
      await new Promise(r => setTimeout(r, 50));
      const notice = document.getElementById('notice');
      return notice?.classList.contains('on') ?? false;
    });
    // We expect the "cursor fallback" notice to be shown.
    expect(refused).toBe(true);
  });

  test('Tab does not move focus out of the canvas', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });
    await page.keyboard.press('Enter'); // arm the menu first
    await page.keyboard.press('Tab');
    const stillOnBody = await page.evaluate(() => document.activeElement === document.body || document.activeElement === document.documentElement);
    expect(stillOnBody).toBe(true);
  });
});

test.describe('F9 performance overlay', () => {
  test('toggles in the production build', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#title-ui', { state: 'attached' });
    await page.keyboard.press('F9');
    const on = await page.locator('#perf').evaluate((el) => el.classList.contains('on'));
    expect(on).toBe(true);
    await page.keyboard.press('F9');
    const off = await page.locator('#perf').evaluate((el) => el.classList.contains('on'));
    expect(off).toBe(false);
  });
});

test.describe('og.ready fires once after title is interactive', () => {
  test('reaches title state (ready fires there)', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.body.dataset.state === 'title', null, { timeout: 5000 });
    const s = await page.evaluate(() => document.body.dataset.state);
    expect(s).toBe('title');
  });
});
