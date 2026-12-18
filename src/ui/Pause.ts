// The in-play pause card (Esc, or losing the mouse lock). Resume is a click, because only a click may take the
// mouse lock back; Esc itself cannot (the browser keeps it for releasing the lock). The card is in the DOM only while
// the game is paused, so it never sits behind other screens or collides with their modals.

import { h, button, hints } from './kit';

export class PauseUi {
  private el: HTMLElement | null = null;
  constructor(private onResume: () => void, private onQuit: () => void) {}

  private build(): HTMLElement {
    const resume = button('Resume', { variant: 'primary', onClick: () => this.onResume() });
    resume.dataset.action = 'resume';
    const quit = button('Quit to title', { onClick: () => this.onQuit() });
    quit.dataset.action = 'quit';
    return h('div', { class: 'k-modal-scrim k-root play-pause', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused', id: 'pause' },
      h('div', { class: 'k-modal' },
        h('h2', { text: 'Paused' }),
        h('p', { text: 'Click Resume to take the mouse again. Progress in this build is not saved mid-run.' }),
        hints([[['W', 'A', 'S', 'D'], 'Move'], [['Shift'], 'Sprint'], [['Space'], 'Jump'], [['Q'], 'Dash'], [['E'], 'Interact']]),
        h('div', { class: 'k-modal-actions' }, resume, quit)));
  }

  show(): void {
    if (this.el) return;
    this.el = this.build();
    document.body.append(this.el);
    (this.el.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }
  hide(): void { this.el?.remove(); this.el = null; }
  get open(): boolean { return !!this.el; }
  dispose(): void { this.hide(); }
}
