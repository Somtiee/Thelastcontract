// The in-play pause card (Esc, or losing the mouse lock). Resume is a click, because only a click may take the
// mouse lock back; Esc itself cannot (the browser keeps it for releasing the lock). The card is in the DOM only while
// the game is paused, so it never sits behind other screens or collides with their modals.

import { h, button } from './kit';

export interface PauseActions {
  onResume: () => void;
  onQuit: () => void;
  onHollowList?: () => void;
  onAbilities?: () => void;
  onArchives?: () => void;
  onSettings?: () => void;
  onSave?: () => void;
}

export class PauseUi {
  private el: HTMLElement | null = null;
  constructor(private a: PauseActions) {}

  private build(): HTMLElement {
    const resume = button('Resume', { variant: 'primary', onClick: () => this.a.onResume() });
    resume.dataset.action = 'resume';
    const row = h('div', { class: 'k-modal-actions pause-actions' });
    row.append(resume);
    if (this.a.onHollowList) { const b = button('Hollow List (Tab)', { onClick: () => this.a.onHollowList!() }); b.dataset.action = 'hollowlist'; row.append(b); }
    if (this.a.onAbilities) { const b = button('Abilities (K)', { onClick: () => this.a.onAbilities!() }); b.dataset.action = 'abilities'; row.append(b); }
    if (this.a.onArchives) { const b = button('Archives', { onClick: () => this.a.onArchives!() }); b.dataset.action = 'archives'; row.append(b); }
    if (this.a.onSettings) { const b = button('Settings', { onClick: () => this.a.onSettings!() }); b.dataset.action = 'settings'; row.append(b); }
    if (this.a.onSave) { const b = button('Save', { onClick: () => this.a.onSave!() }); b.dataset.action = 'save'; row.append(b); }
    const quit = button('Quit to title', { onClick: () => this.a.onQuit() });
    quit.dataset.action = 'quit';
    row.append(quit);
    const objective = (document.querySelector('.hud-obj-text')?.textContent ?? '').trim();
    const keys: Array<[string[], string]> = [
      [['W', 'A', 'S', 'D'], 'Move'], [['Shift'], 'Sprint'], [['Space'], 'Jump'], [['Q'], 'Phase Dash'],
      [['LMB'], 'Pulse Strike'], [['RMB'], 'Aegis'], [['R'], 'Shockwave'], [['F'], 'Echo Sense'],
      [['E'], 'Interact / Talk'], [['Tab'], 'Hollow List'], [['K'], 'Abilities'], [['M'], 'Map'], [['Esc'], 'Pause']
    ];
    const grid = h('div', { class: 'pause-keys' });
    for (const [ks, label] of keys) {
      const row = h('div', { class: 'pause-key-row' });
      const caps = h('span', { class: 'pause-caps' });
      for (const k of ks) caps.append(h('kbd', { class: 'k-key', text: k }));
      row.append(caps, h('span', { class: 'pause-key-label', text: label }));
      grid.append(row);
    }
    return h('div', { class: 'k-modal-scrim k-root play-pause', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused', id: 'pause' },
      h('div', { class: 'k-modal pause-card' },
        h('div', { class: 'pause-main' },
          h('div', { class: 'pause-kicker', text: 'Veyra \u00b7 Contract paused' }),
          h('h2', { text: 'Paused' }),
          objective ? h('p', { class: 'pause-obj' }, h('span', { class: 'pause-obj-k', text: 'Objective' }), h('span', { text: objective })) : h('span', {}),
          h('p', { class: 'pause-tip', text: 'Follow the amber light, or the diamond on the map (M). Progress saves at every checkpoint.' }),
          row),
        h('div', { class: 'pause-side' },
          h('div', { class: 'pause-side-title', text: 'Controls' }),
          grid)));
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
