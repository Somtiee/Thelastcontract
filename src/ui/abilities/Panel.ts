// The Abilities screen [K]: 9 nodes in 3 columns × 3 tiers. Tier I is owned at the start (cost 0); tier II costs 1
// and tier III costs 2. Costs, lock state and descriptions come from the single ABILITIES table. Unlocking spends
// Insight through the narrative store; the HUD reads back.

import { h, button } from '../kit';
import { ABILITIES, type Tree } from '../../player/Abilities';
import { narrative } from '../../narrative/Store';
import type { AbilityId } from '../../core/Save';
import './abilities.css';

export class AbilitiesUi {
  readonly root: HTMLElement;
  private grid: HTMLElement;
  private insightNum: HTMLElement;

  constructor(private onClose: () => void) {
    this.insightNum = h('span', { class: 'ab-insight-num', text: '0' });
    this.grid = h('div', { class: 'ab-grid' });
    const close = button('Close (K)', { onClick: () => this.onClose() });
    close.dataset.action = 'close';
    this.root = h('div', { class: 'ab-root k-modal-scrim k-root', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Insight Tree', id: 'insight-tree' },
      h('div', { class: 'ab-panel' },
        h('header', { class: 'ab-head' },
          h('h2', { text: 'Insight' }),
          h('div', { class: 'ab-insight' }, h('span', { text: 'Points' }), this.insightNum),
          close),
        this.grid));
    this.refresh();
  }

  mount(parent: HTMLElement = document.body): void { parent.append(this.root); (this.root.querySelector('.ab-node') as HTMLElement | null)?.focus({ preventScroll: true }); }
  unmount(): void { this.root.remove(); }
  dispose(): void { this.unmount(); }

  refresh(): void {
    const state = narrative.state();
    this.insightNum.textContent = String(state.insight);
    const cols: Tree[] = ['ghost', 'mind', 'resonance'];
    const tiers: (1 | 2 | 3)[] = [3, 2, 1];
    const cells: HTMLElement[] = [];
    for (const tier of tiers) {
      for (const tree of cols) {
        const node = Object.values(ABILITIES).find(n => n.tree === tree && n.tier === tier)!;
        const unlocked = state.unlockedAbilities.includes(node.id as AbilityId);
        const dep = tier === 3 ? Object.values(ABILITIES).find(n => n.tree === tree && n.tier === 2)! : null;
        const depReady = !dep || state.unlockedAbilities.includes(dep.id as AbilityId);
        const canAfford = state.insight >= node.cost;
        const cell = h('button', { class: `ab-node t${tier} tree-${tree}${unlocked ? ' owned' : ''}${(!unlocked && (!depReady || !canAfford)) ? ' locked' : ''}`, 'data-id': node.id });
        cell.append(
          h('span', { class: 'ab-tier', text: tier === 1 ? 'I' : tier === 2 ? 'II' : 'III' }),
          h('span', { class: 'ab-name', text: node.name }),
          h('span', { class: 'ab-summary', text: node.summary }),
          h('span', { class: 'ab-cost', text: node.cost === 0 ? 'OWNED' : unlocked ? 'OWNED' : `Cost ${node.cost}` })
        );
        if (!unlocked && depReady && canAfford && node.cost > 0) {
          cell.addEventListener('click', () => this.unlock(node.id as AbilityId, node.cost));
        } else {
          cell.disabled = unlocked || !depReady || !canAfford;
        }
        cells.push(cell);
      }
    }
    this.grid.replaceChildren(...cells);
  }

  private unlock(id: AbilityId, cost: number): void {
    const state = narrative.state();
    if (state.unlockedAbilities.includes(id) || state.insight < cost) return;
    narrative.addInsight(-cost);
    narrative.unlockAbility(id);
    this.refresh();
  }

  get open(): boolean { return document.body.contains(this.root); }
}
