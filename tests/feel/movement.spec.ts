// Prompt 04 acceptance: movement feel in the greybox, on the game clock.
// The page clock is frozen (manual mode); real key events go in through Playwright, then each tick runs one 60 Hz
// simulation step and one view update. Every number below is measured on that clock, so it does not depend on how
// fast this machine renders.

import { test, expect, type Page } from '@playwright/test';

type V3 = [number, number, number];
const hd = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[2] - a[2]);

async function greybox(page: Page) {
  await page.goto('/?dev=greybox');
  await page.waitForFunction(() => (window as any).__crownfall?.player?.ready === true, null, { timeout: 30_000 });
  await page.evaluate(() => (window as any).__crownfall.player.manual(true));
}
const P = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { const p = (window as any).__crownfall.player; return p[f as string](...(a as unknown[])); }, [fn, args] as const);
const tick = (page: Page, n: number, opts: object = {}) => P(page, 'tick', n, opts) as Promise<{ pos: V3; vel: V3; grounded: boolean; mode: string; iframes: boolean; clear?: boolean; arm?: number }[]>;
const state = (page: Page) => P(page, 'state') as Promise<any>;
async function at(page: Page, point: string | V3, yaw = 0) { await P(page, 'teleport', point, yaw); await tick(page, 20); }

test.describe('Wraith movement (greybox)', () => {
  test.beforeEach(async ({ page }) => { await greybox(page); });

  test('W for 2 s covers 11.3–12.3 m; sprint for 2 s covers 18–19.5 m', async ({ page }) => {
    await at(page, 'lane');
    let a = (await state(page)).pos as V3;
    await page.keyboard.down('KeyW');
    await tick(page, 120);
    await page.keyboard.up('KeyW');
    const run = hd(a, (await state(page)).pos);
    await tick(page, 30);
    await at(page, 'lane');
    a = (await state(page)).pos;
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
    await tick(page, 120);
    await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
    const sprint = hd(a, (await state(page)).pos);
    console.log(`[feel] run 2 s = ${run.toFixed(3)} m, sprint 2 s = ${sprint.toFixed(3)} m`);
    expect(run).toBeGreaterThanOrEqual(11.3); expect(run).toBeLessThanOrEqual(12.3);
    expect(sprint).toBeGreaterThanOrEqual(18); expect(sprint).toBeLessThanOrEqual(19.5);
  });

  test('input latency is one simulation step', async ({ page }) => {
    await at(page, 'lane');
    await page.keyboard.down('KeyW');
    const s = await tick(page, 1);
    await page.keyboard.up('KeyW');
    const lat = (await state(page)).latency;
    console.log(`[feel] W → first moving step: ${lat.steps} step; speed after it ${Math.hypot(s[0]!.vel[0], s[0]!.vel[2]).toFixed(2)} m/s`);
    expect(Math.hypot(s[0]!.vel[0], s[0]!.vel[2])).toBeGreaterThan(0.5);
    expect(lat.steps).toBeLessThanOrEqual(1);
  });

  test('Phase Dash: 6.0 ± 0.3 m in 0.18 ± 0.02 s with 0.15 s of i-frames, 0.8 s cooldown', async ({ page }) => {
    await at(page, 'lane');
    await page.keyboard.press('KeyQ');
    const s = await tick(page, 30);
    const d = await P(page, 'lastDash') as any;
    const iframes = s.filter(x => x.iframes).length / 60;
    const dur = d.end - d.start;
    console.log(`[feel] dash ${d.distance.toFixed(3)} m in ${dur.toFixed(3)} s, i-frames ${iframes.toFixed(3)} s`);
    expect(Math.abs(d.distance - 6)).toBeLessThanOrEqual(0.3);
    expect(Math.abs(dur - 0.18)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(iframes - 0.15)).toBeLessThanOrEqual(1e-6);
    // Cooldown: a second press inside 0.8 s does nothing; after it, it dashes.
    const first = d.start;
    await page.keyboard.press('KeyQ'); await tick(page, 5);
    expect((await P(page, 'lastDash') as any).start).toBe(first);
    await tick(page, 40);
    await page.keyboard.press('KeyQ'); await tick(page, 2);
    expect((await P(page, 'lastDash') as any).start).toBeGreaterThan(first + 0.79);
    const trail = (await P(page, 'heard') as any[]).filter(e => e.name === 'player:dash').length;
    expect(trail).toBeGreaterThanOrEqual(2);
  });

  test('jump apex is 1.6 ± 0.08 m', async ({ page }) => {
    await at(page, 'lane');
    const y0 = (await state(page)).pos[1];
    await page.keyboard.press('Space');
    const s = await tick(page, 70);
    const apex = Math.max(...s.map(x => x.pos[1])) - y0;
    console.log(`[feel] apex ${apex.toFixed(3)} m`);
    expect(Math.abs(apex - 1.6)).toBeLessThanOrEqual(0.08);
    expect(s[s.length - 1]!.grounded).toBe(true);
  });

  test('coyote time: a jump 100 ms after leaving a ledge still jumps (and 200 ms does not)', async ({ page }) => {
    for (const [ms, should] of [[100, true], [200, false]] as const) {
      await at(page, 'ledge10Top');
      await page.keyboard.down('KeyW');
      let left = false;
      for (let i = 0; i < 60 && !left; i++) left = !(await tick(page, 1))[0]!.grounded;
      expect(left).toBe(true);
      await page.keyboard.up('KeyW');
      await tick(page, Math.round((ms / 1000) * 60) - 2);   // the jump step lands exactly ms after the last grounded step
      await page.keyboard.press('Space');
      const s = await tick(page, 1);
      console.log(`[feel] coyote ${ms} ms → vy ${s[0]!.vel[1].toFixed(2)}`);
      expect(s[0]!.vel[1] > 5).toBe(should);
      await tick(page, 60);
    }
  });

  test('jump buffer: Space 100 ms before landing jumps on landing', async ({ page }) => {
    // Dry run: how many steps a 3 m drop takes.
    await P(page, 'teleport', [0, 3, -40], 0);
    const drop = await tick(page, 90);
    const landStep = drop.findIndex(x => x.grounded);
    expect(landStep).toBeGreaterThan(6);
    await P(page, 'teleport', [0, 3, -40], 0);
    await tick(page, landStep - 6);       // 6 steps = 100 ms before landing
    await page.keyboard.press('Space');
    const s = await tick(page, 12);
    const jumped = s.some(x => x.vel[1] > 5);
    console.log(`[feel] drop lands after ${landStep} steps; buffered jump ${jumped ? 'fired' : 'missed'}`);
    expect(jumped).toBe(true);
  });

  test('vaults the 1.8 m ledge while running, not the 2.4 m one', async ({ page }) => {
    await at(page, 'ledge18');
    await page.keyboard.down('KeyW');
    let s = await tick(page, 90);
    await page.keyboard.up('KeyW');
    const top18 = s[s.length - 1]!.pos[1];
    const vaulted = (await P(page, 'heard') as any[]).some(e => e.name === 'player:vault');
    await tick(page, 30);
    await at(page, 'ledge24');
    await page.keyboard.down('KeyW');
    s = await tick(page, 120);
    await page.keyboard.up('KeyW');
    const top24 = Math.max(...s.map(x => x.pos[1]));
    console.log(`[feel] 1.8 m ledge → y ${top18.toFixed(2)} (vault event ${vaulted}); 2.4 m ledge → max y ${top24.toFixed(2)}`);
    expect(top18).toBeGreaterThan(1.75);
    expect(vaulted).toBe(true);
    expect(top24).toBeLessThan(0.5);
  });

  test('steps up 0.35 m, walks a 30° slope, not a 50° one', async ({ page }) => {
    await at(page, 'step35');
    await page.keyboard.down('KeyW');
    let s = await tick(page, 60);
    await page.keyboard.up('KeyW');
    expect(Math.max(...s.map(x => x.pos[1]))).toBeGreaterThan(0.33);
    for (const [pt, min, max] of [['slope30', 2.5, 99], ['slope50', -1, 1.2]] as const) {
      await at(page, pt);
      await page.keyboard.down('KeyW');
      s = await tick(page, 150);
      await page.keyboard.up('KeyW');
      const top = Math.max(...s.map(x => x.pos[1]));
      console.log(`[feel] ${pt}: highest ${top.toFixed(2)} m`);
      expect(top).toBeGreaterThan(min); expect(top).toBeLessThan(max);
    }
  });

  test('glide is gated on ghost2 and caps the fall at 2.5 m/s', async ({ page }) => {
    await P(page, 'lock', 'ghost2');
    for (const unlocked of [false, true]) {
      if (unlocked) await P(page, 'unlock', 'ghost2');
      await P(page, 'teleport', [0, 8, -40], 0);
      await page.keyboard.down('Space');
      const s = await tick(page, 60);
      await page.keyboard.up('Space');
      const worst = Math.min(...s.slice(20).map(x => x.vel[1]));
      console.log(`[feel] ghost2 ${unlocked ? 'on' : 'off'}: fastest fall ${(-worst).toFixed(2)} m/s`);
      if (unlocked) expect(worst).toBeGreaterThanOrEqual(-2.5 - 1e-6); else expect(worst).toBeLessThan(-5);
      await tick(page, 240);
    }
  });

  test('water reports its surface and splashes on landing', async ({ page }) => {
    await P(page, 'teleport', [25, 2, -27], 0);
    await tick(page, 40);
    await page.keyboard.down('KeyW');
    await tick(page, 60);
    await page.keyboard.up('KeyW');
    const heard = await P(page, 'heard') as any[];
    expect(heard.some(e => e.name === 'player:splash')).toBe(true);
    expect(heard.some(e => e.name === 'player:footstep' && e.data.surface === 'water')).toBe(true);
    expect(heard.some(e => e.name === 'player:land' && e.data.surface === 'water')).toBe(true);
  });

  test('interaction: the nearest interactable in view shows “E — Read”, and E uses it', async ({ page }) => {
    await at(page, [4, 0, -37.2], 0);
    await P(page, 'setLook', 0, 0.1);
    await tick(page, 2);
    expect((await state(page)).focus).toBe('gb-terminal');
    await expect(page.locator('#interact-prompt.on')).toContainText('Read');
    await expect(page.locator('#interact-prompt .k-key')).toHaveText('E');
    await page.keyboard.press('KeyE');
    await tick(page, 1);
    expect((await P(page, 'heard') as any[]).some(e => e.name === 'interact:use' && e.data.id === 'gb-terminal')).toBe(true);
    // Out of range (2 m): no prompt.
    await at(page, [4, 0, -40.5], 0);
    await tick(page, 2);
    expect((await state(page)).focus).toBe(null);
    await expect(page.locator('#interact-prompt.on')).toHaveCount(0);
  });

  test('60 s through the corridors: the camera is never inside geometry', async ({ page }) => {
    await at(page, 'corridor');
    await page.keyboard.down('KeyW');
    const res = await page.evaluate(() => {
      const p = (window as any).__crownfall.player;
      const path: [number, number][] = [[-32, -30], [-32, -14], [-40, -14], [-40, 4], [-30, 4], [-30, 16]];
      let wp = 1, dir = 1, blocked = 0, minArm = 99, sumCost = 0, maxCost = 0, frames = 0;
      for (let i = 0; i < 3600; i++) {
        const s = p.state();
        const [tx, tz] = path[wp]!;
        if (Math.hypot(tx - s.pos[0], tz - s.pos[2]) < 0.6) { if (wp + dir < 0 || wp + dir >= path.length) dir = -dir; wp += dir; }
        const t = i / 60;
        // Steer along the path while the view swings: pitch sweeps from looking up to looking down, yaw wobbles.
        p.setLook(Math.atan2(tx - s.pos[0], tz - s.pos[2]) + 0.45 * Math.sin(t * 1.3), 0.05 + 0.75 * Math.sin(t * 0.9));
        const r = p.tick(1, { camera: true })[0];
        frames++;
        if (!r.clear) blocked++;
        minArm = Math.min(minArm, r.arm);
        const c = p.state().costMs; const cost = c.controller + c.camera;
        sumCost += cost; maxCost = Math.max(maxCost, cost);
      }
      return { frames, blocked, minArm, avgCost: sumCost / frames, maxCost, end: p.state().pos };
    });
    await page.keyboard.up('KeyW');
    console.log(`[feel] corridor: ${res.frames} frames, camera blocked ${res.blocked}, shortest arm ${res.minArm.toFixed(2)} m, controller+camera avg ${res.avgCost.toFixed(3)} ms (max ${res.maxCost.toFixed(2)} ms)`);
    expect(res.frames).toBe(3600);
    expect(res.blocked).toBe(0);
    expect(res.minArm).toBeLessThan(2.5);       // the walls did pull the arm in
    expect(res.avgCost).toBeLessThanOrEqual(0.6);
  });

  for (const [gait, scale, minSteps] of [['walk', 1.6 / 6, 20], ['run', 1, 20]] as const) {
    test(`feet slide less than 5 cm per plant over ${minSteps} steps (${gait})`, async ({ page }) => {
      await at(page, 'lane');
      await P(page, 'speedScale', scale);
      await page.keyboard.down('KeyW');
      await tick(page, 45);                 // up to speed, blend settled
      await P(page, 'footTrace', true);
      await tick(page, gait === 'walk' ? 660 : 500);
      const trace = await P(page, 'footTrace', false) as [V3, V3][];
      await page.keyboard.up('KeyW');
      await P(page, 'speedScale', 1);
      // A plant starts at contact (the first frame where the descending foot stops going down) and lasts while the
      // ankle stays within 12 mm of the floor. Slide = how far the ankle wanders horizontally during it.
      const plants: number[] = [];
      for (const f of [0, 1]) {
        const ys = trace.map(t => t[f]![1]);
        const floor = Math.min(...ys);
        let i = 1;
        while (i < trace.length - 1) {
          if (ys[i]! < floor + 0.012 && ys[i]! <= ys[i + 1]! && ys[i - 1]! > ys[i]!) {
            let k = i;
            while (k + 1 < trace.length && ys[k + 1]! < floor + 0.012) k++;
            if (k + 1 < trace.length && k - i >= 3) {
              let drift = 0;
              for (let j = i; j <= k; j++) drift = Math.max(drift, hd(trace[i]![f]!, trace[j]![f]!));
              plants.push(drift);
            }
            i = k + 1;
          } else i++;
        }
      }
      const worst = Math.max(...plants);
      console.log(`[feel] ${gait}: ${plants.length} plants, worst slide ${(worst * 100).toFixed(2)} cm, mean ${(plants.reduce((a, b) => a + b, 0) / plants.length * 100).toFixed(2)} cm`);
      expect(plants.length).toBeGreaterThanOrEqual(minSteps);
      expect(worst).toBeLessThan(0.05);
    });
  }
});

test.describe('pointer lock and pause', () => {
  test('click locks the pointer; Esc unlocks and pauses; Resume takes it back', async ({ page }) => {
    await greybox(page);
    await page.evaluate(() => (window as any).__crownfall.player.manual(false));
    await page.mouse.click(960, 540);
    await page.waitForFunction(() => (window as any).__crownfall.player.pointer().locked, null, { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !(window as any).__crownfall.player.pointer().locked, null, { timeout: 5000 });
    await expect(page.locator('#pause')).toBeVisible();
    await page.waitForTimeout(1600);        // the browser's re-lock cool-down after Esc
    await page.locator('#pause [data-action="resume"]').click();
    await expect(page.locator('#pause')).toBeHidden();
    await page.waitForFunction(() => (window as any).__crownfall.player.pointer().locked, null, { timeout: 5000 });
  });

  test('when the lock is refused, the free cursor turns the camera', async ({ page }) => {
    await page.addInitScript(() => {
      (HTMLCanvasElement.prototype as any).requestPointerLock = function () {
        queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
        return Promise.reject(new Error('refused by test'));
      };
    });
    await greybox(page);
    await page.evaluate(() => (window as any).__crownfall.player.manual(false));
    await page.mouse.click(960, 540);
    await page.waitForFunction(() => (window as any).__crownfall.player.pointer().refused, null, { timeout: 5000 });
    const before = await page.evaluate(() => (window as any).__crownfall.player.look().yaw);
    await page.mouse.move(1000, 540);
    await page.mouse.move(1200, 540, { steps: 10 });
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => (window as any).__crownfall.player.look().yaw);
    console.log(`[feel] refused lock: yaw ${before.toFixed(3)} → ${after.toFixed(3)}`);
    expect(Math.abs(after - before)).toBeGreaterThan(0.2);
    await expect(page.locator('#pause')).toBeHidden();
  });
});
