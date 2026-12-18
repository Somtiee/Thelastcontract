// Prompt 04 visual checks and numbers: Wraith at 3, 15 and 50 m on the stub rooftops (the production level), the
// greybox, the move set mid-motion, and draw calls / frame time. Screenshots go to docs/screens/04/ at 1920×1080.
// Frame times come from a software GPU here: they are relative only.

import { test, expect, type Page } from '@playwright/test';

const OUT = 'docs/screens/04';
const P = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { const p = (window as any).__crownfall.player; return p[f as string](...(a as unknown[])); }, [fn, args] as const);

async function play(page: Page, url: string) {
  await page.goto(url);
  if (!url.includes('greybox')) {
    await page.waitForFunction(() => !!(window as any).__crownfall?.enter);
    await page.evaluate(() => (window as any).__crownfall.enter('game'));
  }
  await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 30_000 });
  await P(page, 'manual', true);
  // Hide the transient key hints and notices so the frames show the world.
  await page.addStyleTag({ content: '.play-hints, #notice { display: none !important; }' });
}
const shot = async (page: Page, name: string) => { await P(page, 'tick', 1, { draw: true }); await page.screenshot({ path: `${OUT}/${name}.png` }); };

test.describe('Wraith on screen', () => {
  test('3, 15 and 50 m on the rooftops; the silhouette reads at 50 m', async ({ page }) => {
    await play(page, '/');
    await P(page, 'teleport', [0, 0, -2], Math.PI);   // facing the back of roof A, open roof behind for long shots
    await P(page, 'tick', 30);
    await shot(page, '01-stub-roof-play');
    const out: Record<number, any> = {};
    for (const d of [3, 15, 50]) {
      await P(page, 'shot', d, 180, 1.5, d > 20 ? 30 : 50);
      out[d] = await P(page, 'silhouette');
      await shot(page, `0${[3, 15, 50].indexOf(d) + 2}-wraith-${d}m`);
    }
    await P(page, 'shot', null);
    for (const d of [3, 15, 50]) console.log(`[visual] ${d} m (buffer ${out[d].buffer.join("×")}): ${out[d].pixels} px covered, ${out[d].heightPx} px tall, mean contrast ${out[d].meanDiff.toFixed(1)}`);
    // At 50 m (30° lens, the long shot a player sees across roofs) Wraith is still a figure, not a speck.
    expect(out[50].heightPx).toBeGreaterThanOrEqual(30);
    expect(out[50].pixels).toBeGreaterThanOrEqual(250);
    expect(out[50].meanDiff).toBeGreaterThan(12);
    expect(out[3].heightPx).toBeGreaterThan(500);
  });

  test('one skinned mesh, three primitives, one skeleton; 21 clips; draw calls and frame time', async ({ page }) => {
    await play(page, '/');
    const mesh = await P(page, 'mesh') as any;
    const clips = await P(page, 'clips') as string[];
    console.log(`[visual] Wraith: ${mesh.primitives} primitives (${mesh.materials.join(', ')}), ${mesh.skeletons} skeleton, ${mesh.bones} bones, ${mesh.triangles} tris; ${clips.length} clips`);
    expect(mesh.primitives).toBeLessThanOrEqual(3);
    expect(mesh.skeletons).toBe(1);
    expect(mesh.triangles).toBeGreaterThanOrEqual(8000);
    expect(mesh.triangles).toBeLessThanOrEqual(15000);
    for (const c of ['idle', 'walk', 'run', 'sprint', 'jump_start', 'jump_loop', 'land', 'dash', 'vault', 'glide', 'strike1', 'strike2', 'strike3', 'parry', 'shockwave', 'hit', 'yield', 'talk_idle1', 'talk_idle2', 'gesture1', 'gesture2']) expect(clips).toContain(c);

    for (const [name, url] of [['stub', '/'], ['greybox', '/?dev=greybox']] as const) {
      if (name === 'greybox') await play(page, url);
      const r = await page.evaluate(() => {
        const p = (window as any).__crownfall.player;
        p.tick(10, { draw: true });
        const gl = document.querySelector('canvas')!.getContext('webgl2')!;
        const t: number[] = [];
        for (let i = 0; i < 90; i++) { const a = performance.now(); p.tick(1, { draw: true }); gl.finish(); t.push(performance.now() - a); }
        t.sort((x, y) => x - y);
        return { median: t[45]!, info: p.renderInfo() };
      });
      console.log(`[visual] ${name}: ${r.info.lastDrawCalls} draw calls, ${r.info.lastTriangles} tris, step+view+draw median ${r.median.toFixed(2)} ms (≈${(1000 / r.median).toFixed(0)} FPS uncapped; software GPU, relative only)`);
      expect(r.info.lastDrawCalls).toBeLessThanOrEqual(250);
    }
  });
});

test.describe('greybox and the move set', () => {
  test.beforeEach(async ({ page }) => { await play(page, '/?dev=greybox'); });

  test('screens: greybox, corridor, run, dash, jump, vault, glide, strike, interact, pause', async ({ page }) => {
    // Eleven 1920×1080 screenshots of a textured PBR character on a software GPU: well over the default 60 s.
    test.setTimeout(180_000);
    await P(page, 'teleport', [-6, 0, -16], -2.2);
    await P(page, 'setLook', -2.4, 0.32);
    await P(page, 'tick', 20);
    await shot(page, '05-greybox-ledges');
    await P(page, 'teleport', [14, 0, -10], -0.5);
    await P(page, 'setLook', -0.35, 0.28);
    await P(page, 'tick', 20);
    await shot(page, '06-greybox-stairs-gaps');
    await P(page, 'teleport', 'corridor');
    await P(page, 'setLook', 0, 0.45);
    await page.keyboard.down('KeyW');
    await P(page, 'tick', 140);
    await shot(page, '07-corridor-low-ceiling');
    await page.keyboard.up('KeyW');

    await P(page, 'teleport', 'lane');
    await P(page, 'setLook', 0.9, 0.12);
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
    await P(page, 'tick', 50);
    await shot(page, '08-sprint');
    await page.keyboard.press('KeyQ');
    await P(page, 'tick', 7);
    await shot(page, '09-phase-dash');
    await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
    await P(page, 'tick', 40);
    await page.keyboard.press('Space');
    await P(page, 'tick', 16);
    await shot(page, '10-jump');
    await P(page, 'tick', 60);

    await P(page, 'teleport', 'ledge18');
    await P(page, 'setLook', 0.8, 0.15);
    await page.keyboard.down('KeyW');
    let s: any[] = [];
    for (let i = 0; i < 80; i++) { s = await P(page, 'tick', 1) as any[]; if (s[0].mode === 'vault' && (await P(page, 'state') as any).anim === 'vault' && i > 0) { await P(page, 'tick', 6); break; } }
    await shot(page, '11-vault-1_8m');
    await page.keyboard.up('KeyW');

    await P(page, 'unlock', 'ghost2');
    await P(page, 'teleport', [0, 10, -30], 0.6);
    await P(page, 'setLook', 0.6, 0.05);
    await page.keyboard.down('Space');
    await P(page, 'tick', 50);
    await shot(page, '12-glide');
    await page.keyboard.up('Space');
    await P(page, 'tick', 200);

    await P(page, 'teleport', 'lane');
    await P(page, 'setLook', 2.6, 0.1);
    await P(page, 'tick', 10);
    await page.mouse.move(960, 540);
    await page.evaluate(() => { const c = document.querySelector('canvas')!; c.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })); });
    await P(page, 'tick', 9);
    await shot(page, '13-strike-visor-down');
    await P(page, 'tick', 200);

    await P(page, 'teleport', [4, 0, -37.4], 0.3);
    await P(page, 'setLook', 0.5, 0.2);
    await P(page, 'tick', 4);
    await expect(page.locator('#interact-prompt.on')).toBeVisible();
    await page.waitForTimeout(200);
    await shot(page, '14-interact-prompt');

    await page.keyboard.press('Escape');
    await expect(page.locator('#pause')).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/15-pause.png` });
  });
});
