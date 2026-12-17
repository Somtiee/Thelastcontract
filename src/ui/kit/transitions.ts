// Screen transitions reused by later prompts: a black ink-wipe and a rain-streak dissolve.
// Both are masks (never opacity crossfades), run on wall time, and cut instantly under reduced motion.
import { prefersReducedMotion } from './index';

export type Phase = 'cover' | 'reveal';

function layer(): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'k-transition';
  d.setAttribute('aria-hidden', 'true');
  document.body.append(d);
  return d;
}

const easeInk = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Black ink sweeping left→right with a ragged, bleeding edge. 'cover' ends fully black and leaves the layer until reveal. */
export function inkWipe(phase: Phase, ms = 560, existing?: HTMLDivElement): Promise<HTMLDivElement> {
  const el = existing ?? layer();
  el.style.background = '#030305';
  if (phase === 'cover') el.style.clipPath = 'polygon(-1% 0%, -1% 0%, -1% 100%)';
  if (prefersReducedMotion() || ms <= 0) {
    if (phase === 'reveal') el.remove(); else el.style.clipPath = 'none';
    return Promise.resolve(el);
  }
  const N = 28;
  const seed = Array.from({ length: N + 1 }, (_, i) => 0.5 + 0.5 * Math.sin(i * 12.9898 + 4.1) * Math.cos(i * 3.3));
  const edge = 9; // edge width in % of the screen
  return new Promise(resolve => {
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const p = easeInk(t);
      const pts: string[] = [];
      for (let i = 0; i <= N; i++) {
        const jag = seed[i]! * edge + Math.sin(now / 90 + i) * 0.6;
        pts.push(`${(p * (100 + 2 * edge) - 2 * edge + jag).toFixed(2)}% ${((i / N) * 100).toFixed(2)}%`);
      }
      // cover: ink is left of the ragged front; reveal: ink is right of it, and leaves to the right
      el.style.clipPath = phase === 'cover'
        ? `polygon(-1% 0%, ${pts.join(', ')}, -1% 100%)`
        : `polygon(${pts.join(', ')}, 101% 100%, 101% 0%)`;
      if (t < 1) requestAnimationFrame(frame);
      else {
        if (phase === 'reveal') el.remove(); else el.style.clipPath = 'none';
        resolve(el);
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Rain streaks fall and thicken until the frame is black (cover), or drain away (reveal). */
export function rainDissolve(phase: Phase, ms = 720, existing?: HTMLDivElement): Promise<HTMLDivElement> {
  const host = existing ?? layer();
  if (prefersReducedMotion() || ms <= 0) {
    if (phase === 'reveal') host.remove(); else { host.innerHTML = ''; host.style.background = '#030305'; }
    return Promise.resolve(host);
  }
  host.style.background = 'transparent';
  host.innerHTML = '';
  const c = document.createElement('canvas');
  const w = (c.width = Math.ceil(window.innerWidth / 2));
  const hgt = (c.height = Math.ceil(window.innerHeight / 2));
  c.style.cssText = 'width:100%;height:100%;display:block';
  host.append(c);
  const g = c.getContext('2d')!;
  const colW = 3;
  const cols = Math.ceil(w / colW);
  const off = Float32Array.from({ length: cols }, (_, i) => ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1);
  return new Promise(resolve => {
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const p = phase === 'cover' ? t : 1 - t;
      g.clearRect(0, 0, w, hgt);
      for (let i = 0; i < cols; i++) {
        const k = Math.min(1, Math.max(0, p * 1.7 - off[i]! * 0.7));
        if (k <= 0) continue;
        const len = k * hgt * 1.15;
        const y0 = phase === 'cover' ? 0 : hgt - len;
        g.fillStyle = '#030305';
        g.fillRect(i * colW, y0, colW + 0.5, len);
        g.fillStyle = 'rgba(180,210,240,.35)';
        g.fillRect(i * colW + 1, phase === 'cover' ? y0 + len - 6 : y0, 1, 6);
      }
      if (t < 1) requestAnimationFrame(frame);
      else {
        if (phase === 'reveal') host.remove(); else { host.innerHTML = ''; host.style.background = '#030305'; }
        resolve(host);
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Cover with ink, run the swap, reveal. */
export async function inkTransition(swap: () => void | Promise<void>, ms = 520): Promise<void> {
  const el = await inkWipe('cover', ms);
  await swap();
  await inkWipe('reveal', ms, el);
}
