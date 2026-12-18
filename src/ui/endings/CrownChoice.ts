// Crown Chamber final choice (Prompt 09). After the C006 dialogue plays, the player picks one of three
// options. A and B are always selectable; C is shown as a blurred, un-selectable "[There may have been
// another way]" line unless availableEndings() allows it.

import { h, button } from '../kit';
import { availableEndings } from '../../narrative/Endings';
import { narrative } from '../../narrative/Store';
import type { EndingId } from '../../core/Save';
import './crown.css';

export function askCrownChoice(): Promise<EndingId> {
  const av = availableEndings(narrative.state());
  const root = h('div', { class: 'crown-root', role: 'dialog', 'aria-label': 'The Crown Shard' });
  const card = h('div', { class: 'crown-card' },
    h('h2', { class: 'crown-title' }, 'The Crown Shard'),
    h('p', { class: 'crown-sub' }, 'What do you do with it?')
  );
  root.append(card);
  document.body.append(root);
  requestAnimationFrame(() => root.classList.add('in'));

  return new Promise<EndingId>(resolve => {
    const pick = (id: EndingId) => { root.classList.add('out'); setTimeout(() => root.remove(), 220); resolve(id); };

    const a = button('A — Give it to the Directorate', { variant: 'primary', onClick: () => pick('A') });
    a.classList.add('crown-opt', 'crown-opt-a');
    a.append(h('small', { class: 'crown-hint' }, 'The Guardian of Veyra'));

    const b = button('B — Bring it to Lucien', { onClick: () => pick('B') });
    b.classList.add('crown-opt', 'crown-opt-b');
    b.append(h('small', { class: 'crown-hint' }, 'The Sovereign of Veyra'));

    let c: HTMLElement;
    if (av.C) {
      const btn = button('C — Split it. Broadcast every Testimony.', { onClick: () => pick('C') });
      btn.classList.add('crown-opt', 'crown-opt-c');
      btn.append(h('small', { class: 'crown-hint' }, 'The Free City'));
      c = btn;
    } else {
      c = h('div', { class: 'crown-opt crown-opt-locked', role: 'presentation', 'aria-disabled': 'true' }, '[There may have been another way]');
    }

    card.append(a, b, c);
  });
}
