// Fixed-step simulation + variable render.
// One game clock (ms) with a time scale (capture uses it).

export type Step = (dtSec: number, nowSec: number) => void;
export type Render = (interpolation: number, nowSec: number) => void;

const STEP_MS = 1000 / 60;  // 60 Hz simulation
const MAX_STEPS = 5;        // never spiral of death

export class Loop {
  private acc = 0;
  private lastT = 0;
  private now = 0;
  private running = false;
  private rafId: number | null = null;
  private timeScale = 1;
  private slow = 1;
  private paused = false;

  // Perf samples
  frameTimes: number[] = [];
  private frameTimesIdx = 0;
  private readonly FRAME_SAMPLES = 120;

  constructor(private readonly step: Step, private readonly render: Render) {
    this.frameTimes.length = this.FRAME_SAMPLES;
    this.frameTimes.fill(16.7);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastT = performance.now();
    const tick = (t: number) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(250, t - this.lastT);
      this.lastT = t;
      // Record frame time (ms wall)
      this.frameTimes[this.frameTimesIdx] = dt;
      this.frameTimesIdx = (this.frameTimesIdx + 1) % this.FRAME_SAMPLES;

      if (this.paused) {
        this.render(0, this.now / 1000);
        return;
      }
      this.acc += dt * this.timeScale * this.slow;
      let steps = 0;
      while (this.acc >= STEP_MS && steps < MAX_STEPS) {
        this.now += STEP_MS;
        this.step(STEP_MS / 1000, this.now / 1000);
        this.acc -= STEP_MS;
        steps++;
      }
      if (steps === MAX_STEPS) this.acc = 0;
      this.render(this.acc / STEP_MS, this.now / 1000);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  setPaused(p: boolean): void { this.paused = p; }
  isPaused(): boolean { return this.paused; }
  setTimeScale(s: number): void { this.timeScale = Math.max(0, s); }
  /** The game's own slow-motion beats (a kill), on top of the capture time scale. */
  setSlow(s: number): void { this.slow = Math.max(0.05, Math.min(1, s)); }
  // Manual stepping for capture builds.
  stepOnce(ms: number = STEP_MS): void {
    if (!__DEV_HOOKS__) return;
    this.now += ms;
    this.step(ms / 1000, this.now / 1000);
  }

  // Stats
  medianFps(): number {
    const arr = this.frameTimes.slice().sort((a, b) => a - b);
    const m = arr[Math.floor(arr.length / 2)] ?? 16.7;
    return 1000 / m;
  }
  onePercentLowFps(): number {
    // Worst (highest frame time) 1% → lowest FPS
    const arr = this.frameTimes.slice().sort((a, b) => a - b);
    const idx = Math.max(0, arr.length - Math.max(1, Math.floor(arr.length / 100)));
    const slow = arr[idx] ?? 16.7;
    return 1000 / slow;
  }
}
