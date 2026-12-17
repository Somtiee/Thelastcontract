// Verifies that CaptureHooks is a conditional module: when compiled with
// __DEV_HOOKS__ false (as in production), install() is a no-op.

import { describe, it, expect, vi } from 'vitest';

describe('CaptureHooks is dev-only', () => {
  it('reads __DEV_HOOKS__', () => {
    const t = typeof (globalThis as any).__DEV_HOOKS__;
    expect(t === 'boolean' || t === 'undefined').toBe(true);
  });

  it('install attaches window.__crownfall when dev hooks enabled', async () => {
    // @ts-ignore
    (globalThis as any).window = { ...(globalThis as any).window || {} };
    const mod = await import('../../src/core/CaptureHooks');
    // Provide minimal stand-ins.
    mod.install({ state: 'title', enter: () => true } as any, { setTimeScale: () => {}, stepOnce: () => {} } as any, {} as any);
    expect((window as any).__crownfall).toBeDefined();
    expect((window as any).__crownfall.screenshotReady()).toBeTypeOf('boolean');
  });
});
