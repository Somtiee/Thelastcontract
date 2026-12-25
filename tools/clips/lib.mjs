// Gameplay clips: real play rendered a frame at a time on the game clock, with the game's own sound recorded in step.
// Never imported by src/. Needs the capture build served (npx vite preview --outDir dist-capture --port 4174).
//
// Per output frame: the script's inputs, then N simulation steps (60 Hz), one draw, the page's clock (timers, rAF,
// performance.now) moved on by one frame, and the audio context run for exactly one frame of samples
// (sound.lockstepAdvance). Picture and sound therefore share one clock, whatever the real speed of this machine.
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync, openSync, writeSync, closeSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

export const BASE = process.env.CLIP_BASE ?? 'http://localhost:4174';
export const RAW = 'marketing/raw/clips';
export const OUT = 'marketing/clips';

export async function launch({ width = 1920, height = 1080 } = {}) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('[page error]', e.message));
  page.on('console', m => { if (m.text().startsWith('[lockstep]')) console.log(m.text()); });
  // Cross-origin isolation (capture only): the lockstep audio tap needs SharedArrayBuffer.
  await page.route(`${BASE}/**`, async route => {
    const r = await route.fetch();
    await route.fulfill({ response: r, headers: { ...r.headers(), 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' } });
  });
  await page.clock.install();
  const cdp = await page.context().newCDPSession(page);
  return { browser, page, cdp };
}

export const P = (page, name, ...args) => page.evaluate(([n, a]) => window.__crownfall.player[n](...a), [name, args]);
export const S = (page, name, ...args) => page.evaluate(([n, a]) => window.__crownfall.sound[n](...a), [name, args]);
export const D = (page, name, ...args) => page.evaluate(([n, a]) => window.__crownfall.dialogue[n](...a), [name, args]);
export const key = (page, k, down) => (down ? page.keyboard.down(k) : page.keyboard.up(k));

/** Open the game at a query and wait for play (and the Meshy dressing) to be ready. */
export async function open(page, query, { dressed = true, save = null, settings = null } = {}) {
  if (save || settings) {
    await page.goto(`${BASE}/`);
    await page.evaluate(([s, st]) => {
      localStorage.clear();
      if (s) localStorage.setItem('crownfall.save.v1', s);
      if (st) localStorage.setItem('crownfall.settings.v1', JSON.stringify({ version: 1, settings: st }));
    }, [save, settings]);
  }
  const placed = dressed ? page.waitForEvent('console', { predicate: m => m.text().startsWith('[city] placed'), timeout: 90_000 }).catch(() => {}) : null;
  await page.goto(`${BASE}/?${query}`);
  await page.waitForFunction(() => window.__crownfall?.player?.ready === true, null, { timeout: 90_000 });
  await placed;
  await page.keyboard.press('KeyL');   // an unbound key: the gesture that starts the audio context
  await page.waitForFunction(() => window.__crownfall.sound.ctx() === 'running', null, { timeout: 20_000 });
  await P(page, 'manual', true);
}

export class Clip {
  constructor(page, cdp, name, { fps = 30, dry = false } = {}) {
    this.page = page; this.cdp = cdp; this.name = name; this.fps = fps; this.frame = 0; this.dry = dry;
    this.dir = `${RAW}/${name}`;
    rmSync(this.dir, { recursive: true, force: true }); mkdirSync(this.dir, { recursive: true });
    this.events = [];
  }
  async start() {
    this.sr = await S(this.page, 'lockstepStart');
    await P(this.page, 'holdDraw', true);
    if (!this.sr) throw new Error('lockstep audio did not start');
    await this.page.clock.pauseAt(Date.now() + 1000);
    this.pcm = openSync(`${this.dir}/audio.pcm`, 'w');
    this.t0 = Date.now();
    await P(this.page, 'heard');
  }
  /** Record up to `n` frames; each(i, t) runs before each frame (t is seconds into this call); stop() ends early. */
  async run(n, each, stop) {
    const steps = Math.round(60 / this.fps);
    for (let i = 0; i < n; i++) {
      if (stop && stop()) break;
      if (process.env.DIAG && i % 30 === 0) console.log(`    [${this.name}] frame ${i}`);
      if (each) await each(i, i / this.fps);
      await P(this.page, 'tick', steps, { draw: true });
      // The picture and this frame's sound are captured together; then the page's timers move on one frame.
      const [shot, b64] = await Promise.all([
        this.dry ? null : this.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }),
        Promise.race([S(this.page, 'lockstepAdvance', Math.round((this.frame + 1) * this.sr / this.fps)),
          new Promise((_, no) => setTimeout(() => no(new Error(`audio stalled at frame ${this.frame}`)), 20_000))])
      ]);
      if (b64) writeSync(this.pcm, Buffer.from(b64, 'base64'));
      await this.page.clock.runFor(Math.round(1000 / this.fps));
      if (shot) writeFileSync(`${this.dir}/f${String(this.frame).padStart(5, '0')}.jpg`, Buffer.from(shot.data, 'base64'));
      const heard = await P(this.page, 'heard');
      if (heard?.length) this.events.push({ frame: this.frame, heard });
      this.frame++;
      if (this.frame % 150 === 0) console.log(`  [${this.name}] ${this.frame} frames, ${((Date.now() - this.t0) / this.frame).toFixed(0)} ms/frame`);
    }
  }
  /** Hold the picture still (real frames keep rendering: rain, idle) for `sec` seconds. */
  async hold(sec, each) { await this.run(Math.round(sec * this.fps), each); }
  /** Write the WAV and mux the MP4. */
  async finish(info = {}) {
    closeSync(this.pcm);
    const bytes = statSync(`${this.dir}/audio.pcm`).size;
    const secs = this.frame / this.fps;
    if (this.dry) { console.log(`[dry] ${this.name}: ${secs.toFixed(1)} s, ${((Date.now() - this.t0) / 60000).toFixed(1)} min`); return null; }
    mkdirSync(OUT, { recursive: true });
    const out = `${OUT}/${this.name}.mp4`;
    // Loudness: one static gain to -14 LUFS (social), held under -1 dBTP; the game's own mix is otherwise untouched.
    let gain = 0;
    try {
      const err = execFileSync('bash', ['-c', `ffmpeg -hide_banner -f s16le -ar ${this.sr} -ac 2 -i ${this.dir}/audio.pcm -af loudnorm=print_format=json -f null - 2>&1 | sed -n '/{/,/}/p'`]).toString();
      const j = JSON.parse(err);
      const I = parseFloat(j.input_i), TP = parseFloat(j.input_tp);
      if (Number.isFinite(I) && I > -70) gain = Math.min(-14 - I, -1 - TP);
      this.loudness = { inputLUFS: I, inputTP: TP, gainDb: +gain.toFixed(2) };
    } catch { this.loudness = null; }
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-framerate', String(this.fps), '-i', `${this.dir}/f%05d.jpg`,
      '-f', 's16le', '-ar', String(this.sr), '-ac', '2', '-i', `${this.dir}/audio.pcm`,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      '-af', `volume=${gain.toFixed(2)}dB`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', out]);
    writeFileSync(`${this.dir}/take.json`, JSON.stringify({ clip: this.name, frames: this.frame, fps: this.fps, seconds: secs, audioSeconds: bytes / 4 / this.sr, capturedAt: new Date().toISOString(), msPerFrame: (Date.now() - this.t0) / this.frame, events: this.events, loudness: this.loudness, ...info }, null, 1));
    console.log(`[clip] ${this.name}: ${secs.toFixed(1)} s (${this.frame} frames), audio ${(bytes / 4 / this.sr).toFixed(2)} s, ${((Date.now() - this.t0) / 1000 / 60).toFixed(1)} min → ${out}`);
    return out;
  }
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
