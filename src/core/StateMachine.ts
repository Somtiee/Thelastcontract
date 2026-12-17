import { events } from './Events';

export type GameState = 'boot' | 'title' | 'archives' | 'game' | 'ending';

// Allowed transitions. Any other call is refused and logged.
const ALLOWED: Record<GameState, GameState[]> = {
  boot:     ['title'],
  title:    ['archives', 'game'],
  archives: ['title', 'game'],   // the reader's Play button
  game:     ['title', 'ending'],
  ending:   ['title']
};

export class StateMachine {
  private _state: GameState = 'boot';
  get state(): GameState { return this._state; }

  constructor(initial: GameState = 'boot') {
    this._state = initial;
    // First enter event is emitted by main after listeners are attached.
  }

  enter(next: GameState): boolean {
    if (next === this._state) return true;
    if (!ALLOWED[this._state].includes(next)) {
      console.warn('[state] refused', this._state, '→', next);
      return false;
    }
    const prev = this._state;
    events.emit('state:exit', { state: prev });
    this._state = next;
    events.emit('state:enter', { state: next });
    return true;
  }

  // Test helper, only in dev/capture builds.
  _forceSet(s: GameState): void {
    if (!__DEV_HOOKS__) return;
    this._state = s;
  }
}

export const sm = new StateMachine('boot');
