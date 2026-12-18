// SIGNAL LOST — RE-SYNC. Shown when Integrity reaches 0. One button: RE-SYNC, which calls back into Play to
// restart at the last checkpoint. No penalty. Story difficulty halves incoming damage, but defeat still uses this
// card.

import { h, button } from './kit';
import './defeat.css';

export class DefeatCard {
  private el: HTMLElement | null = null;
  constructor(private onResync: () => void) {}
  show(): void {
    if (this.el) return;
    const btn = button('RE-SYNC', { variant: 'primary', onClick: () => this.onResync() });
    btn.dataset.action = 'resync';
    this.el = h('div', { class: 'defeat-root k-modal-scrim k-root', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Defeat', id: 'defeat' },
      h('div', { class: 'defeat-panel' },
        h('h2', { class: 'defeat-title', text: 'SIGNAL LOST' }),
        h('p', { class: 'defeat-sub', text: 'Harness offline. Re-sync at the last checkpoint.' }),
        btn));
    document.body.append(this.el);
    btn.focus({ preventScroll: true });
  }
  hide(): void { this.el?.remove(); this.el = null; }
  get open(): boolean { return !!this.el; }
  dispose(): void { this.hide(); }
}
