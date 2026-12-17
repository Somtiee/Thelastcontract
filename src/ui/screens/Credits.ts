// Credits, generated from src/content/credits.json (which mirrors docs/ASSET_LEDGER.md; a unit test keeps them in step).
import credits from '../../content/credits.json';
import { h, button, hints, sound } from '../kit';

interface Section { heading: string; lines?: string[]; note?: string; assets?: { file: string; credit: string }[] }

export class CreditsScreen {
  readonly el: HTMLElement;
  private body: HTMLElement;

  constructor(private onBack: () => void) {
    this.body = h('div', { class: 'k-screen-body credits-body', tabindex: '-1' });
    for (const s of (credits.sections as Section[])) {
      const sec = h('section', { class: 'credits-section' }, h('h2', { class: 'k-caps', text: s.heading }));
      for (const l of s.lines ?? []) sec.append(h('p', { class: 'credits-line', text: l }));
      for (const a of s.assets ?? []) sec.append(h('p', { class: 'credits-line', text: a.credit }));
      if (s.note) sec.append(h('p', { class: 'k-mono credits-note', text: s.note }));
      this.body.append(sec);
    }
    this.el = h('section', { class: 'k-screen k-root credits', id: 'credits-screen', role: 'dialog', 'aria-label': 'Credits' },
      h('header', { class: 'k-screen-head' }, h('h1', { class: 'k-screen-title', text: credits.title })),
      this.body,
      h('footer', { class: 'k-screen-foot' }, hints([[['↑', '↓'], 'Scroll'], [['Esc'], 'Back']]), button('Back', { onClick: () => this.back() })));
    window.addEventListener('keydown', this.key, { passive: false });
  }

  dispose(): void { window.removeEventListener('keydown', this.key); this.el.remove(); }

  private back(): void { sound('back'); this.onBack(); }

  private key = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'Enter') { e.preventDefault(); this.back(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); this.body.scrollBy({ top: 120 }); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); this.body.scrollBy({ top: -120 }); }
  };
}
