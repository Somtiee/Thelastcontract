// F9 toggles a small overlay. Works in production builds. Sends nothing anywhere.
// It reads from Loop + RendererBundle; main.ts wires them.

import { Loop } from '../core/Loop';
import { RendererBundle } from '../render/Renderer';
import { events } from '../core/Events';
import { settings } from '../core/Settings';

const PREF_KEY = 'crownfall.perf.on';

export function createPerfOverlay(loop: Loop, renderer: RendererBundle | null): {
  toggle(): void; on(): boolean; setExtra(fn: (() => string) | null): void; dispose(): void;
} {
  let extra: (() => string) | null = null;
  const el = document.getElementById('perf')!;
  let on = false;
  try { on = localStorage.getItem(PREF_KEY) === '1'; } catch { on = false; }

  let raf = 0;
  function render() {
    if (!on) return;
    const med = loop.medianFps();
    const low = loop.onePercentLowFps();
    const dc = renderer?.info.lastDrawCalls ?? 0;
    const tri = renderer?.info.lastTriangles ?? 0;
    // JS heap (Chromium only)
    const mem = (performance as any).memory;
    const heapMb = mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null;
    const cur = settings.get();
    const dpr = (globalThis.devicePixelRatio || 1);
    el.innerHTML =
      `<b>FPS</b> ${med.toFixed(0)} <span style="color:#7fd8ff80">/ 1%low</span> ${low.toFixed(0)}<br>` +
      `<b>Draw</b> ${dc.toLocaleString()}  <b>Tri</b> ${tri.toLocaleString()}<br>` +
      `<b>Heap</b> ${heapMb == null ? 'n/a' : heapMb + ' MB'}<br>` +
      `<b>Tier</b> ${cur.graphicsTier}  <b>PR</b> ${dpr.toFixed(2)}×${cur.pixelRatioCap.toFixed(2)}` +
      (extra ? '<br>' + extra() : '');
    raf = requestAnimationFrame(render);
  }

  function apply() {
    el.classList.toggle('on', on);
    try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch { /* ignore */ }
    if (on) { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); }
    else   { cancelAnimationFrame(raf); el.innerHTML = ''; }
    events.emit('perf:toggle', { on });
  }

  function toggle(): void { on = !on; apply(); }

  function onKey(e: KeyboardEvent) {
    if (e.code === 'F9') { e.preventDefault(); toggle(); }
  }
  window.addEventListener('keydown', onKey);

  // Initial apply
  apply();

  return {
    toggle, on(): boolean { return on; },
    setExtra(fn): void { extra = fn; },
    dispose(): void { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); el.classList.remove('on'); el.innerHTML = ''; }
  };
}
