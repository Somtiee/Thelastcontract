// Live rain over the title: a 2D canvas of wind-slanted streaks at half resolution.
// Budget: ≤ 1.5 ms per frame at 2560×1440 (measured by the smoke test through lastCostMs).

export class TitleRain {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private drops: Float32Array = new Float32Array(0); // x, y, len, speed, alpha
  private count = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  lastCostMs = 0;
  private frames = 0;
  private costs: number[] = [];

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'title-rain';
    this.g = this.canvas.getContext('2d')!;
  }

  resize(w: number, h: number): void {
    const scale = 0.5;
    this.canvas.width = Math.ceil(w * scale);
    this.canvas.height = Math.ceil(h * scale);
    this.count = Math.round(Math.min(900, (this.canvas.width * this.canvas.height) / 1100));
    this.drops = new Float32Array(this.count * 5);
    for (let i = 0; i < this.count; i++) this.seed(i, true);
  }

  private seed(i: number, anywhere: boolean): void {
    const d = this.drops, o = i * 5, H = this.canvas.height, W = this.canvas.width;
    const depth = Math.random();
    d[o] = Math.random() * (W + 60) - 30;
    d[o + 1] = anywhere ? Math.random() * H : -Math.random() * 60;
    d[o + 2] = 8 + depth * 22;          // length
    d[o + 3] = 420 + depth * 700;       // px per second (at half resolution)
    d[o + 4] = 0.08 + depth * 0.22;     // alpha
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const t0 = performance.now();
      this.step(Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
      const cost = performance.now() - t0;
      this.costs.push(cost); if (this.costs.length > 120) this.costs.shift();
      this.lastCostMs = this.costs.reduce((a, b) => a + b, 0) / this.costs.length;
      if (++this.frames % 30 === 0) this.canvas.dataset.costMs = this.lastCostMs.toFixed(3);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void { this.running = false; cancelAnimationFrame(this.raf); }

  private step(dt: number): void {
    const g = this.g, d = this.drops, H = this.canvas.height;
    const slant = 0.18; // wind
    g.clearRect(0, 0, this.canvas.width, H);
    g.lineWidth = 1;
    // Batch by three alpha bands to keep state changes low.
    for (let band = 0; band < 3; band++) {
      g.strokeStyle = `rgba(190,215,240,${0.1 + band * 0.09})`;
      g.beginPath();
      for (let i = band; i < this.count; i += 3) {
        const o = i * 5;
        d[o + 1]! += d[o + 3]! * dt;
        d[o]! += d[o + 3]! * dt * slant;
        if (d[o + 1]! > H + 30) this.seed(i, false);
        const x = d[o]!, y = d[o + 1]!, len = d[o + 2]!;
        g.moveTo(x, y); g.lineTo(x - len * slant, y - len);
      }
      g.stroke();
    }
  }
}
