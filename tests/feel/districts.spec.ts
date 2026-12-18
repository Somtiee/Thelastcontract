// Prompt 05 visual + route-walk checks: screenshots of each signature space at 1920×1080 into docs/screens/05/,
// and a walk that follows the contract routes using the real controller. Frame-time numbers come from a software GPU
// here: they are relative only.

import { test, expect, type Page } from '@playwright/test';

const OUT = 'docs/screens/05';

const P = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { const p = (window as any).__crownfall.player; return p[f as string](...(a as unknown[])); }, [fn, args] as const);

async function play(page: Page, district: string) {
  await page.goto(`/?district=${district}`);
  await page.waitForFunction(() => !!(window as any).__crownfall?.enter);
  await page.evaluate(() => (window as any).__crownfall.enter('game'));
  await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 30_000 });
  await P(page, 'manual', true);
  await page.addStyleTag({ content: '.play-hints, #notice, #state-panel { display: none !important; }' });
}

const shot = async (page: Page, name: string) => {
  await P(page, 'tick', 2, { draw: true });
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

test.describe('Signature spaces (bible §3.5)', () => {
  test.setTimeout(240_000);

  test('Old Veyra: prologue rooftop, hall, memorial, mural', async ({ page }) => {
    await play(page, 'old-veyra');
    await P(page, 'teleport', 'prologue', 0);
    await P(page, 'setLook', 0, 0.1);
    await P(page, 'tick', 20);
    await shot(page, '01-oldveyra-prologue-rooftop');

    await P(page, 'teleport', 'c001_hall_floor', 0);
    await P(page, 'setLook', 0, 0.1);
    await P(page, 'tick', 10);
    await shot(page, '02-oldveyra-civic-hall');

    await P(page, 'teleport', 'c003_memorial', Math.PI);
    await P(page, 'setLook', Math.PI, -0.05);
    await P(page, 'tick', 10);
    await shot(page, '03-oldveyra-sel-memorial');

    await P(page, 'teleport', 'c001_hall_floor', Math.PI);
    await P(page, 'setLook', Math.PI, 0.05);
    await P(page, 'tick', 10);
    await shot(page, '04-oldveyra-mural');
  });

  test('Underline: canal market, pump cathedral, Velvet Lock', async ({ page }) => {
    await play(page, 'underline');
    await P(page, 'teleport', 'c002_market', 0);
    await P(page, 'setLook', 0, 0.05);
    await P(page, 'tick', 10);
    await shot(page, '05-underline-canal-market');

    await P(page, 'teleport', 'c002_pump', 0);
    await P(page, 'setLook', 0, 0.1);
    await P(page, 'tick', 10);
    await shot(page, '06-underline-pump-cathedral');

    await P(page, 'teleport', 'c002_velvet', Math.PI);
    await P(page, 'setLook', Math.PI, 0.1);
    await P(page, 'tick', 10);
    await shot(page, '07-underline-velvet-lock');
  });

  test('Glass District: atrium, sky-bridge, hangar landing deck', async ({ page }) => {
    await play(page, 'glass');
    await P(page, 'teleport', 'c004_atrium_centre', 0);
    await P(page, 'setLook', 0, 0.1);
    await P(page, 'tick', 10);
    await shot(page, '08-glass-meridian-atrium');

    await P(page, 'teleport', 'c004_skybridge_mid', Math.PI);
    await P(page, 'setLook', Math.PI, 0.0);
    await P(page, 'tick', 10);
    await shot(page, '09-glass-skybridge');

    await P(page, 'teleport', 'c005_hangar_deck', 0);
    await P(page, 'setLook', 0, 0.0);
    await P(page, 'tick', 10);
    await shot(page, '10-glass-hangar-deck');
  });

  test('Spire: base, Crown Chamber', async ({ page }) => {
    await play(page, 'spire');
    await P(page, 'teleport', 'spire_base', 0);
    await P(page, 'setLook', 0, 0.2);
    await P(page, 'tick', 10);
    await shot(page, '11-spire-stair');

    await P(page, 'teleport', 'spire_chamber', 0);
    await P(page, 'setLook', 0, 0.1);
    await P(page, 'tick', 10);
    await shot(page, '12-spire-crown-chamber');
  });

  test('render info per district: draw calls and triangles are inside budget', async ({ page }) => {
    const metrics: Record<string, { calls: number; tris: number }> = {};
    for (const d of ['old-veyra', 'underline', 'glass', 'spire']) {
      await play(page, d);
      // Warm shaders then measure one full frame.
      await P(page, 'tick', 20, { draw: true });
      const info = await page.evaluate(() => {
        const r = (window as any).__crownfall.player.renderInfo();
        return { calls: r.lastDrawCalls ?? 0, tris: r.lastTriangles ?? 0 };
      });
      metrics[d] = info as { calls: number; tris: number };
      console.log(`[districts] ${d}: ${info.calls} draw calls, ${info.tris} triangles`);
      expect(info.calls, `${d} draw calls`).toBeLessThanOrEqual(250);
      expect(info.tris, `${d} triangles`).toBeLessThanOrEqual(1_200_000);
    }
  });
});

test.describe('Route walks (real controller)', () => {
  test.setTimeout(240_000);

  async function walkBetween(page: Page, points: string[]) {
    for (let i = 0; i < points.length; i++) {
      await P(page, 'teleport', points[i], 0);
      await P(page, 'tick', 90);                      // let the capsule settle on real geometry (1.5 s)
      const settled: any = await P(page, 'state');
      // The route point must be above killY after settling, and the capsule should have become grounded.
      expect(settled.pos[1], `${points[i]} should settle above killY`).toBeGreaterThan(-30);
      expect(settled.grounded, `${points[i]} should land on something`).toBe(true);
    }
  }

  test('Prologue', async ({ page }) => {
    await play(page, 'old-veyra');
    await walkBetween(page, ['prologue']);
  });
  test('Contract 001 route', async ({ page }) => {
    await play(page, 'old-veyra');
    await walkBetween(page, ['c001_entry', 'c001_hall_floor', 'c001_valve_n', 'c001_valve_e', 'c001_valve_s']);
  });
  test('Contract 002 route', async ({ page }) => {
    await play(page, 'underline');
    await walkBetween(page, ['c002_market', 'c002_pump', 'c002_pump_ambush', 'c002_velvet']);
  });
  test('Contract 003 route (Old Veyra leg)', async ({ page }) => {
    await play(page, 'old-veyra');
    await walkBetween(page, ['c003_printworks', 'c003_chase_start', 'c003_memorial']);
  });
  test('Contract 004 both paths', async ({ page }) => {
    await play(page, 'glass');
    await walkBetween(page, ['c004_atrium_entry', 'c004_atrium_centre', 'c004_rusk_office']);
    await walkBetween(page, ['c004_atrium_entry', 'c004_atrium_gallery_w', 'c004_skybridge_entry', 'c004_skybridge_mid', 'c004_rusk_office']);
  });
  test('Contract 005 route', async ({ page }) => {
    await play(page, 'glass');
    await walkBetween(page, ['c005_hangar_base', 'c005_hangar_climb_mid', 'c005_hangar_deck', 'c005_duel_mark']);
  });
  test('Spire route', async ({ page }) => {
    await play(page, 'spire');
    await walkBetween(page, ['spire_base', 'spire_arena1', 'spire_arena2', 'spire_arena3', 'spire_chamber']);
  });
});
