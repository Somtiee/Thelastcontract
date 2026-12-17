// A minimal, bot-proof title screen.
// Prompt 02 will replace most of the styling with the design system, but
// the behaviour here must carry forward: Enter twice from a cold load must reach GAME.

import { events } from '../core/Events';
import { sm } from '../core/StateMachine';
import { saves, SAVE_KEY } from '../core/Save';
import { openGameReady } from '../core/OpenGame';
import stringsJson from '../content/strings.json';

const strings = stringsJson as Record<string, string>;

type MenuItem = {
  id: 'continue' | 'newgame' | 'archives' | 'settings' | 'credits';
  label: string;
  enabled: boolean;
};

export class TitleUi {
  private root: HTMLElement;
  private pressAnyKey!: HTMLElement;
  private menu!: HTMLElement;
  private items: MenuItem[] = [];
  private focused = 0;
  private armed = false;
  private readyCalled = false;
  private removeHandlers: Array<() => void> = [];

  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'title-ui';
    this.root.setAttribute('data-ui', 'title');
    this.root.style.cssText =
      'position:fixed;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;';
    this.root.innerHTML = `
      <div class="title-inner" style="position:relative;z-index:2;text-align:center;">
        <div class="title-logo" style="margin-bottom:28px;letter-spacing:.24em;color:#8aa0b8;font-size:12px;text-transform:uppercase;font-family:ui-sans-serif,Inter,Arial,sans-serif;">
          <div style="font-family:ui-serif,'Cormorant Garamond',Georgia,serif;font-size:56px;letter-spacing:.14em;color:#eaf4ff;">THE LAST CONTRACT</div>
          <div style="margin-top:4px;letter-spacing:.42em;">CROWNFALL</div>
        </div>
        <div class="press-any-key" id="press-any-key" aria-live="polite"
             style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;letter-spacing:.3em;color:#9fe6ff;text-transform:uppercase;animation:pak 1.6s ease-in-out infinite;">
          PRESS ANY KEY
        </div>
        <ul id="title-menu" role="menu" aria-label="Main menu"
            style="list-style:none;padding:0;margin:40px auto 0;display:none;min-width:280px;"></ul>
      </div>
      <style>
        @keyframes pak { 0%,100% {opacity:.4} 50% {opacity:1} }
        #title-menu li { padding:10px 18px; letter-spacing:.3em; text-transform:uppercase; font-size:13px; color:#8aa0b8; cursor:pointer; outline:none; font-family:ui-sans-serif,Inter,Arial,sans-serif; }
        #title-menu li[aria-disabled="true"] { color:#3a4858; cursor:not-allowed }
        #title-menu li.focused { color:#eaf4ff; background:linear-gradient(90deg, transparent, rgba(127,216,255,.06), transparent); border-left:1px solid #7fd8ff; border-right:1px solid #7fd8ff; }
      </style>`;
    document.body.appendChild(this.root);
    this.pressAnyKey = document.getElementById('press-any-key')!;
    this.menu = document.getElementById('title-menu')!;
  }

  show(): void {
    this.root.style.display = 'flex';
    this.buildMenu();
    this.installHandlers();
    // Hide the offline boot layer. First frame already shown.
    const boot = document.getElementById('boot');
    if (boot) boot.style.transition = 'opacity 400ms ease-out';
    if (boot) boot.style.opacity = '0';
    if (boot) setTimeout(() => boot.style.display = 'none', 420);
    if (!this.readyCalled) {
      this.readyCalled = true;
      // One og.ready() exactly once on first interactive frame.
      openGameReady();
    }
  }

  hide(): void {
    this.root.style.display = 'none';
    this.disposeHandlers();
  }

  destroy(): void {
    this.disposeHandlers();
    this.root.remove();
  }

  private buildMenu(): void {
    const hasSave = this.hasSave();
    this.items = [
      { id: 'continue', label: strings['menu.continue'] ?? 'Continue', enabled: hasSave },
      { id: 'newgame',  label: strings['menu.newGame']  ?? 'New Game', enabled: true },
      { id: 'archives', label: strings['menu.archives'] ?? 'The Veyra Archives', enabled: true },
      { id: 'settings', label: strings['menu.settings'] ?? 'Settings', enabled: true },
      { id: 'credits',  label: strings['menu.credits']  ?? 'Credits',  enabled: true }
    ];
    this.focused = this.items.findIndex(i => i.enabled);
    this.renderMenu();
  }

  private hasSave(): boolean {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  private renderMenu(): void {
    this.menu.innerHTML = this.items.map((it, i) => (
      `<li data-id="${it.id}" role="menuitem" tabindex="-1" aria-disabled="${!it.enabled}" class="${i === this.focused ? 'focused' : ''}">${it.label}</li>`
    )).join('');
    // Click handlers
    Array.from(this.menu.querySelectorAll('li')).forEach((li, i) => {
      li.addEventListener('mouseenter', () => { this.focused = i; this.renderMenu(); });
      li.addEventListener('click', () => this.activate(i));
    });
  }

  private arm(): void {
    if (this.armed) return;
    this.armed = true;
    this.pressAnyKey.style.display = 'none';
    this.menu.style.display = 'block';
  }

  private activate(i: number): void {
    const it = this.items[i];
    if (!it || !it.enabled) return;
    switch (it.id) {
      case 'continue':
      case 'newgame':
        if (it.id === 'newgame' && this.hasSave()) {
          // Preserve settings; replace save with fresh start.
          saves.reset();
        } else if (it.id === 'continue') {
          saves.read();
        }
        sm.enter('game');
        break;
      case 'archives':
        sm.enter('archives');
        break;
      case 'settings':
        events.emit('notice', { text: 'Settings UI is coming (Prompt 02).', ms: 2500 });
        break;
      case 'credits':
        events.emit('notice', { text: 'Credits UI is coming (Prompt 02).', ms: 2500 });
        break;
    }
  }

  private installHandlers(): void {
    const key = (e: KeyboardEvent) => {
      if (!this.armed) {
        // Any key arms the menu.
        if (e.code === 'F9') return;  // leave F9 for perf
        this.arm();
        e.preventDefault();
        return;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.moveFocus(+1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.moveFocus(-1);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
        e.preventDefault();
        this.activate(this.focused);
      } else if (e.code === 'Escape') {
        // No-op on title.
      }
    };
    const mouseFirst = (_e: MouseEvent) => this.arm();
    window.addEventListener('keydown', key, { passive: false });
    this.root.addEventListener('mousedown', mouseFirst);
    this.removeHandlers.push(
      () => window.removeEventListener('keydown', key),
      () => this.root.removeEventListener('mousedown', mouseFirst)
    );
  }

  private disposeHandlers(): void {
    for (const fn of this.removeHandlers) fn();
    this.removeHandlers = [];
  }

  private moveFocus(delta: 1 | -1): void {
    for (let n = 0; n < this.items.length; n++) {
      this.focused = (this.focused + delta + this.items.length) % this.items.length;
      if (this.items[this.focused]?.enabled) break;
    }
    this.renderMenu();
  }
}
