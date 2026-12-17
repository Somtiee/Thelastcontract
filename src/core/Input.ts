import { events } from './Events';

// Action map from bible §10.6
export type Action =
  | 'moveForward' | 'moveBack' | 'moveLeft' | 'moveRight'
  | 'sprint' | 'jump' | 'dash'
  | 'strike' | 'parry' | 'shockwave'
  | 'echoSense' | 'interact'
  | 'shadowStep' | 'overdrive'
  | 'hollowList' | 'abilities' | 'pause'
  | 'choice1' | 'choice2' | 'choice3' | 'choice4'
  | 'anyKey' | 'confirm' | 'cancel' | 'up' | 'down';

const DEFAULT_BINDINGS: Record<string, Action[]> = {
  // keys named by KeyboardEvent.code
  'KeyW': ['moveForward'], 'ArrowUp': ['moveForward', 'up'],
  'KeyS': ['moveBack'],    'ArrowDown': ['moveBack', 'down'],
  'KeyA': ['moveLeft'],    'ArrowLeft': ['moveLeft'],
  'KeyD': ['moveRight'],   'ArrowRight': ['moveRight'],
  'ShiftLeft': ['sprint'], 'ShiftRight': ['sprint'],
  'Space': ['jump', 'anyKey', 'confirm'],
  'KeyQ': ['dash'],
  'KeyF': ['echoSense'],
  'KeyE': ['interact', 'confirm', 'anyKey'],
  'KeyC': ['shadowStep'],
  'KeyV': ['overdrive'],
  'Tab': ['hollowList'],
  'KeyK': ['abilities'],
  'Escape': ['pause', 'cancel'],
  'Enter': ['confirm', 'anyKey'],
  'NumpadEnter': ['confirm', 'anyKey'],
  'Digit1': ['choice1'], 'Numpad1': ['choice1'],
  'Digit2': ['choice2'], 'Numpad2': ['choice2'],
  'Digit3': ['choice3'], 'Numpad3': ['choice3'],
  'Digit4': ['choice4'], 'Numpad4': ['choice4']
};

// Keys we must swallow while the game has focus
const CAPTURE_KEYS = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export interface MouseDelta { x: number; y: number }

export class Input {
  private held = new Set<Action>();
  private justPressed = new Set<Action>();
  private justReleased = new Set<Action>();
  private sinceAnyKey = 0;
  private lmbHeld = false;
  private rmbHeld = false;
  private readonly bindings = { ...DEFAULT_BINDINGS };

  // Pointer / mouse
  private canvas: HTMLCanvasElement;
  private pointerLocked = false;
  private pointerLockRefused = false;
  private pointerOverCanvas = false;
  private pendingMouse: MouseDelta = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp, { passive: false });
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mouseenter', () => { this.pointerOverCanvas = true; });
    canvas.addEventListener('mouseleave', () => { this.pointerOverCanvas = false; });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('blur', this.onBlur);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (CAPTURE_KEYS.has(e.code)) e.preventDefault();
    const actions = this.bindings[e.code];
    if (!actions) return;
    if (e.repeat) return;
    for (const a of actions) {
      if (!this.held.has(a)) {
        this.held.add(a);
        this.justPressed.add(a);
        events.emit('input:action', { action: a, pressed: true });
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const actions = this.bindings[e.code];
    if (!actions) return;
    for (const a of actions) {
      if (this.held.delete(a)) {
        this.justReleased.add(a);
        events.emit('input:action', { action: a, pressed: false });
      }
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) {
      this.lmbHeld = true;
      if (!this.held.has('strike')) {
        this.held.add('strike');
        this.justPressed.add('strike');
        events.emit('input:action', { action: 'strike', pressed: true });
      }
    }
    if (e.button === 2) {
      this.rmbHeld = true;
      if (!this.held.has('parry')) {
        this.held.add('parry');
        this.justPressed.add('parry');
        events.emit('input:action', { action: 'parry', pressed: true });
      }
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0 && this.lmbHeld) {
      this.lmbHeld = false;
      if (this.held.delete('strike')) events.emit('input:action', { action: 'strike', pressed: false });
      this.justReleased.add('strike');
    }
    if (e.button === 2 && this.rmbHeld) {
      this.rmbHeld = false;
      if (this.held.delete('parry')) events.emit('input:action', { action: 'parry', pressed: false });
      this.justReleased.add('parry');
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    // With pointer lock, movementX/Y is the delta. Without it, movementX/Y still works
    // while the cursor is over the canvas and gives us a free-cursor fallback.
    if (this.pointerLocked || (this.pointerLockRefused && this.pointerOverCanvas)) {
      this.pendingMouse.x += e.movementX;
      this.pendingMouse.y += e.movementY;
    }
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.canvas;
    this.pointerLocked = locked;
    events.emit('input:pointerlock', { locked, refused: this.pointerLockRefused });
  };

  private onPointerLockError = () => {
    this.pointerLockRefused = true;
    events.emit('input:pointerlock', { locked: false, refused: true });
    events.emit('notice', { text: 'Mouse locking is disabled here — move the mouse over the canvas to look.', ms: 6000 });
  };

  private onBlur = () => {
    this.held.clear();
    this.justPressed.clear();
    this.lmbHeld = false;
    this.rmbHeld = false;
  };

  // Try to lock on the next user gesture (canvas click, typically).
  requestPointerLock(): void {
    if (this.pointerLockRefused) return;
    try {
      const p = (this.canvas as any).requestPointerLock?.();
      if (p && typeof p.then === 'function') {
        p.catch(() => this.onPointerLockError());
      }
    } catch { this.onPointerLockError(); }
  }

  isHeld(a: Action): boolean { return this.held.has(a); }
  consumePressed(a: Action): boolean { return this.justPressed.delete(a); }
  consumeReleased(a: Action): boolean { return this.justReleased.delete(a); }
  // Read-only: for tests and the perf overlay
  pressedThisFrame(a: Action): boolean { return this.justPressed.has(a); }

  // Move-delta: consumed each frame by the camera.
  readMouseDelta(): MouseDelta {
    const d = { x: this.pendingMouse.x, y: this.pendingMouse.y };
    this.pendingMouse.x = 0; this.pendingMouse.y = 0;
    return d;
  }

  // Called each frame to clear just-pressed/released
  endFrame(): void {
    this.justPressed.clear();
    this.justReleased.clear();
    this.sinceAnyKey++;
  }

  // State getters used by tests
  get locked(): boolean { return this.pointerLocked; }
  get refused(): boolean { return this.pointerLockRefused; }
}
