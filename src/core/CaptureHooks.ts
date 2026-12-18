// Dev / capture-mode hooks. Never present in production bundles.

import { StateMachine, GameState } from './StateMachine';
import { Loop } from './Loop';
import { Input } from './Input';
import { saves } from './Save';
import { narrative } from '../narrative/Store';

/** Later modules add their own hooks here (e.g. 'player' from the play session). Dev / capture only. */
export function registerHook(name: string, hook: unknown): void {
  if (!__DEV_HOOKS__) return;
  const w = window as any;
  w.__crownfall = w.__crownfall ?? {};
  if (hook == null) delete w.__crownfall[name]; else w.__crownfall[name] = hook;
}

export function install(sm: StateMachine, loop: Loop, _input: Input): void {
  if (!__DEV_HOOKS__) return;
  const w = window as any;
  w.__crownfall = Object.assign(w.__crownfall ?? {}, {
    state(): GameState { return sm.state; },
    enter(s: GameState): boolean { return sm.enter(s); },
    getSave() { return saves.get(); },
    patchSave(p: any) { return saves.patch(p); },
    narrative,
    setTimeScale(s: number) { loop.setTimeScale(s); },
    step(n: number = 1) { for (let i = 0; i < n; i++) loop.stepOnce(); },
    skipEncounter(): void { /* real impl in Prompt 06 */ },
    screenshotReady(): boolean { return document.readyState === 'complete'; }
  });
}
