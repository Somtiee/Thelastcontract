// A player's report: "I am lost as to where we are going ... always dying at that rooftop". Covers the minimap and the
// M map, the way back to a fight, and re-syncs that used to pile a fresh wave on top of the old one.
import { test, expect, type Page } from '@playwright/test';

type V3 = [number, number, number];
const P = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { const p = (window as any).__crownfall.player; return p[f as string](...(a as unknown[])); }, [fn, args] as const);
const alive = async (page: Page) => ((await P(page, 'combat')) as any).enemies.filter((e: any) => e.alive).length as number;

test.describe('Wayfinding and the first fight', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?district=old-veyra');
    await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 60_000 });
    await P(page, 'manual', true);
  });

  test('the minimap shows the objective, and M opens and closes the district map', async ({ page }) => {
    await expect(page.locator('.minimap')).toBeVisible();
    const m = await P(page, 'map') as any;
    expect(m.shown).toBe(true);
    expect(m.marks.objective).not.toBeNull();
    expect(m.bakeMs).toBeLessThan(250);
    const emit = () => page.evaluate(() => (window as any).__crownfall.sound.emit('input:action', { action: 'map', pressed: true }));
    await emit();
    await expect(page.locator('#fullmap')).toBeVisible();
    await emit();
    await expect(page.locator('#fullmap')).toHaveCount(0);
    await expect(page.locator('#pause')).toHaveCount(0);
  });

  test('re-syncs restart the patrol with two drones, not a growing pile; the way back is lit', async ({ page }) => {
    await P(page, 'teleport', 'prologue_signal_box');
    await P(page, 'tick', 8);
    expect((await P(page, 'mission') as any).id).toBe('first-fight');
    expect(await alive(page)).toBe(2);
    for (let i = 0; i < 3; i++) {
      await P(page, 'forceDefeat'); await P(page, 'tick', 2);
      await P(page, 'restartAtCheckpoint'); await P(page, 'tick', 6);
      expect((await P(page, 'mission') as any).id).toBe('first-fight');
      expect(await alive(page)).toBe(2);
    }
    // Chased off the rooftop's middle: the amber light points back to the fight.
    await P(page, 'teleport', [0, 0, -8] as V3, 0);
    await P(page, 'tick', 2);
    await expect(page.locator('.wp.on')).toHaveCount(1);
  });
});
