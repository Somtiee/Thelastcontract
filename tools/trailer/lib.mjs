// Trailer capture helpers (Prompt 12). Drives the capture build (dist-capture, dev hooks on) with Playwright and
// writes real rendered frames, stepped on the game clock, to marketing/raw/<shot>/f00000.jpg. Never imported by src/.
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

export const BASE = process.env.TRAILER_BASE ?? 'http://localhost:4174';
export const RAW = 'marketing/raw';

export async function launch() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('[page error]', e.message));
  return { browser, page };
}

/** Open a district (or dev mode) and wait until play is ready and the Meshy dressing has loaded. */
export async function open(page, query, { dressed = true } = {}) {
  await page.goto(`${BASE}/?${query}`);
  await page.waitForFunction(() => window.__crownfall?.player, null, { timeout: 90_000 });
  if (dressed) await page.waitForEvent('console', { predicate: m => m.text().startsWith('[city] placed'), timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

export const P = (page, name, ...args) => page.evaluate(([n, a]) => window.__crownfall.player[n](...a), [name, args]);

/** Clean feed: hide the HUD, hints and notices (the game is unchanged; this is a capture-only style tag). */
export async function cleanFeed(page, on = true) {
  await page.evaluate(on => {
    let s = document.getElementById('trailer-clean');
    if (!on) { s?.remove(); return; }
    if (!s) { s = document.createElement('style'); s.id = 'trailer-clean'; document.head.appendChild(s); }
    s.textContent = '.hud, .hud-root, .play-hints, #notice, .wp, .perf-overlay, .ability-bar, .hud-obj { display: none !important; }';
  }, on);
}

/**
 * Record `frames` frames of one shot. `each(i, t)` runs before each step (camera moves, inputs); the game is then
 * stepped one 60 Hz tick and drawn, and the page is screenshotted. Events heard on each frame are logged.
 */
export async function shot(page, name, frames, each, { step = 1 } = {}) {
  const dir = `${RAW}/${name}`;
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  await P(page, 'manual', true);
  await P(page, 'heard');
  const log = [];
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    if (each) await each(i, i / 60);
    await P(page, 'tick', step, { draw: true });
    const heard = await P(page, 'heard');
    if (heard?.length) log.push({ frame: i, heard });
    await page.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  writeFileSync(`${dir}/events.json`, JSON.stringify(log, null, 1));
  console.log(`[shot] ${name}: ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return log;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Catmull-Rom through points (arrays of [x,y,z]), t in 0..1. */
export function spline(pts, t) {
  const n = pts.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return [0, 1, 2].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
