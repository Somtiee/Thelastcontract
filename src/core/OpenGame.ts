// OpenGame SDK adapter. Never blocks boot. See:
// https://docs.opengame.io/engines/threejs/sdk.md

import { events } from './Events';

type Unsubscribe = () => void;

interface OgApi {
  init?: (opts?: unknown) => Promise<unknown>;
  ready?: () => void;
  env?: { host?: boolean };
  onPause?: (fn: (paused: boolean) => void) => Unsubscribe;
  audio?: { onHostMute?: (fn: (muted: boolean) => void) => Unsubscribe };
  dispose?: () => void;
}

let og: OgApi | null = null;
let readyFired = false;
let initDone = false;
let hostPauseUnsub: Unsubscribe | null = null;
let hostMuteUnsub: Unsubscribe | null = null;

async function loadSdk(): Promise<OgApi | null> {
  try {
    const mod: any = await import('@opengamehq/sdk').catch(() => null);
    if (mod && mod.og) return mod.og as OgApi;
  } catch { /* ignore */ }
  return null;
}

// Fire-and-forget init with a 4 s cap (SDK handshake limit).
export function openGameInit(): void {
  if (initDone) return;
  initDone = true;
  const start = performance.now();
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4000));
  (async () => {
    const api = await loadSdk();
    if (!api) return;
    og = api;
    try {
      // init returns a promise; we race against our 4 s timeout.
      await Promise.race([api.init?.(), timeout]);
      // Wire host pause / mute. Internal pause from the game is unchanged.
      hostPauseUnsub = api.onPause?.((paused: boolean) => {
        events.emit('pause:change', { paused, reason: 'host' });
      }) ?? null;
      hostMuteUnsub = api.audio?.onHostMute?.((muted: boolean) => {
        events.emit('settings:change', { key: '__hostMute', value: muted });
      }) ?? null;
    } catch (e) {
      // Local or non-hosted origin: mock resolves to nothing; ignore.
      console.info('[opengame] init declined', (performance.now() - start) | 0, 'ms');
    }
  })();
}

export function openGameReady(): void {
  if (readyFired) return;
  readyFired = true;
  events.emit('ready', { at: performance.now() });
  try { og?.ready?.(); } catch { /* ignore */ }
}

export function openGameDispose(): void {
  try { hostPauseUnsub?.(); hostMuteUnsub?.(); og?.dispose?.(); } catch { /* ignore */ }
  hostPauseUnsub = hostMuteUnsub = null;
  og = null;
  readyFired = false;
  initDone = false;
}

export const _openGameDebug = {
  wasReadyFired: () => readyFired,
  // Allow tests to reset.
  _reset(): void { readyFired = false; initDone = false; }
};
