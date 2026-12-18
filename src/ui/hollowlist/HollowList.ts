// The Hollow List (Tab): tabbed dossier UI. Tabs: Contracts, Clues, Testimony, Relationships. Contract dossier cards
// use the characters.json entries and show status / resolution stamp. The sixth-card reveal is deferred to Prompt 09
// via a hook `revealSubject006()` which toggles a flag that this UI re-reads.

import { h, button } from '../kit';
import { events } from '../../core/Events';
import { narrative } from '../../narrative/Store';
import charactersJson from '../../content/characters.json';
import cluesJson from '../../content/clues.json';
import contractsJson from '../../content/contracts.json';
import './hollowlist.css';

type Tab = 'contracts' | 'clues' | 'testimony' | 'relationships';

type Character = { id: string; name?: string; role?: string; faction?: string; dossierSummary?: string };
type Clue = { id: string; title?: string; district?: string; text?: string };

export class HollowListUi {
  readonly root: HTMLElement;
  private body: HTMLElement;
  private tabButtons = new Map<Tab, HTMLButtonElement>();
  private active: Tab = 'contracts';
  private off: Array<() => void> = [];

  constructor(private onClose: () => void) {
    this.body = h('div', { class: 'hl-body' });
    const tabs = h('div', { class: 'hl-tabs' });
    const mk = (id: Tab, label: string) => {
      const b = button(label, { onClick: () => this.show(id) });
      b.dataset.tab = id;
      this.tabButtons.set(id, b as HTMLButtonElement);
      tabs.append(b);
    };
    mk('contracts', 'Contracts');
    mk('clues', 'Clues');
    mk('testimony', 'Testimony');
    mk('relationships', 'Relationships');

    const close = button('Close (Tab)', { onClick: () => this.onClose() });
    close.dataset.action = 'close';

    this.root = h('div', { class: 'hl-root k-modal-scrim k-root', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hollow List', id: 'hollow-list' },
      h('div', { class: 'hl-panel' },
        h('header', { class: 'hl-head' },
          h('h2', { text: 'The Hollow List' }),
          close),
        tabs,
        this.body));
    this.show('contracts');
    // Live refresh (Prompt 08): if a contract resolves or a consequence fires while the panel is open, the
    // current tab re-renders from the store immediately.
    this.off.push(events.on('contract:resolved', () => this.show(this.active)));
    this.off.push(events.on('contract:consequences', () => this.show(this.active)));
  }

  mount(parent: HTMLElement = document.body): void { parent.append(this.root); (this.tabButtons.get('contracts') as HTMLButtonElement | undefined)?.focus({ preventScroll: true }); }
  unmount(): void { this.root.remove(); }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; this.unmount(); }

  show(t: Tab): void {
    this.active = t;
    for (const [id, btn] of this.tabButtons) btn.classList.toggle('active', id === t);
    this.body.replaceChildren(this.render(t));
  }

  private render(t: Tab): HTMLElement {
    if (t === 'contracts') return this.renderContracts();
    if (t === 'clues') return this.renderClues();
    if (t === 'testimony') return this.renderTestimony();
    return this.renderRelationships();
  }

  private renderContracts(): HTMLElement {
    const list = h('div', { class: 'hl-grid' });
    const chars = charactersJson as unknown as Character[];
    const contracts = contractsJson as unknown as Array<{ id: string; title: string; subject?: string }>;
    const state = narrative.state();
    const subjectIds: Array<['c001' | 'c002' | 'c003' | 'c004' | 'c005', string]> = [
      ['c001', 'sera'], ['c002', 'lucien'], ['c003', 'ivo'], ['c004', 'rusk'], ['c005', 'mara']
    ];
    for (const [cid, subj] of subjectIds) {
      const c = contracts.find(x => x.id === cid);
      const ch = chars.find(x => x.id === subj);
      const res = state.resolutions[cid];
      const title = c?.title ?? cid;
      const name = ch?.name ?? '';
      const role = ch?.role ?? '';
      const stamp = res ? h('span', { class: `hl-stamp hl-${res.toLowerCase()}`, text: res }) : h('span', { class: 'hl-stamp hl-pending', text: 'OPEN' });
      const card = h('article', { class: 'hl-card', 'data-id': cid },
        h('div', { class: 'hl-portrait', 'aria-hidden': 'true', text: ch?.faction?.slice(0, 1).toUpperCase() ?? '?' }),
        h('div', { class: 'hl-meta' },
          h('h3', { text: title }),
          h('p', { class: 'hl-sub', text: name ? `${name} · ${role}` : role }),
          h('p', { class: 'hl-summary', text: ch?.dossierSummary ?? '' }),
          stamp));
      list.append(card);
    }
    // Sixth card: only visible once revealed.
    if (state.shardRevealed || state.flags['subject006Revealed'] === true) {
      const card = h('article', { class: 'hl-card hl-sixth', 'data-id': 'subject006' },
        h('div', { class: 'hl-portrait', text: 'W' }),
        h('div', { class: 'hl-meta' },
          h('h3', { text: 'SUBJECT 006' }),
          h('p', { class: 'hl-sub', text: 'WRAITH · the sender' }),
          h('p', { class: 'hl-summary', text: 'The file the Directorate built on you.' })));
      list.append(card);
    }
    return list;
  }

  private renderClues(): HTMLElement {
    const list = h('div', { class: 'hl-clues' });
    const all = cluesJson as unknown as Clue[];
    const state = narrative.state();
    const header = h('p', { class: 'hl-count', text: `Clues found: ${state.clues.length} / ${all.length}` });
    list.append(header);
    for (const c of all) {
      const found = state.clues.includes(c.id);
      list.append(h('div', { class: `hl-clue ${found ? 'found' : 'hidden-clue'}` },
        h('span', { class: 'hl-clue-id', text: c.id }),
        h('span', { class: 'hl-clue-title', text: found ? (c.title ?? '—') : '— — —' }),
        h('span', { class: 'hl-clue-district', text: found ? (c.district ?? '') : '' })));
    }
    return list;
  }

  private renderTestimony(): HTMLElement {
    const list = h('div', { class: 'hl-testimony' });
    const state = narrative.state();
    if (state.testimony.length === 0) list.append(h('p', { class: 'hl-dim', text: 'No testimonies yet. Shelter someone from the list to earn theirs.' }));
    for (const t of state.testimony) list.append(h('div', { class: 'hl-test-row', text: t.replace('_', ' ') }));
    return list;
  }

  private renderRelationships(): HTMLElement {
    const list = h('div', { class: 'hl-rel' });
    const state = narrative.state();
    const label = (v: number): string => v >= 2 ? 'TRUSTS' : v >= 1 ? 'warming' : v <= -2 ? 'HOSTILE' : v <= -1 ? 'wary' : 'neutral';
    for (const [k, v] of Object.entries(state.rel)) {
      list.append(h('div', { class: 'hl-rel-row' },
        h('span', { class: 'hl-rel-name', text: k }),
        h('span', { class: 'hl-rel-state', text: label(v) })));
    }
    return list;
  }

  get open(): boolean { return document.body.contains(this.root); }
}

/** Prompt 09 implements the reveal; here we expose the hook. */
export function revealSubject006(): void {
  narrative.setFlag('subject006Revealed', true);
  narrative.revealShard();
}
