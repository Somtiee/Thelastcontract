// HUD (bible §10.2): Integrity hairline (bottom-left), Resonance arc (next to it), Objective (top-left, small-caps
// serif + mono distance), Ability icons bottom-right with cooldown rings, combat-only dot reticle, and a brief rep
// pulse at the top ("DIRECTORATE ▲"). Everything scales from --ui-scale (set by installUiScale in src/ui/kit).

import { h } from '../kit';
import { events } from '../../core/Events';
import './hud.css';

export class Hud {
  readonly root: HTMLElement;
  private integrityFill: HTMLElement;
  private integrityPct: HTMLElement;
  private resonanceFill: HTMLElement;
  private objectiveText: HTMLElement;
  private objectiveDist: HTMLElement;
  private reticle: HTMLElement;
  private repRow: HTMLElement;
  private insightRow: HTMLElement;
  private abilityEls = new Map<string, { ring: HTMLElement; chip: HTMLElement }>();
  private combatUntil = 0;
  private off: (() => void)[] = [];

  constructor(abilities: Array<{ id: string; label: string; key: string }>) {
    this.integrityFill = h('span', { class: 'hud-int-fill' });
    this.integrityPct = h('span', { class: 'hud-int-num', text: '100' });
    this.resonanceFill = h('span', { class: 'hud-res-fill' });
    this.objectiveText = h('span', { class: 'hud-obj-text', text: '' });
    this.objectiveDist = h('span', { class: 'hud-obj-dist', text: '' });
    this.reticle = h('span', { class: 'hud-reticle' });
    this.repRow = h('div', { class: 'hud-rep-row' });
    this.insightRow = h('div', { class: 'hud-insight-row' });

    const abilityRow = h('div', { class: 'hud-abilities' });
    for (const a of abilities) {
      const ring = h('span', { class: 'hud-ab-ring' });
      const chip = h('div', { class: 'hud-ab-chip', 'data-id': a.id, 'aria-label': a.label },
        h('span', { class: 'hud-ab-key', text: a.key }),
        h('span', { class: 'hud-ab-name', text: a.label }),
        ring);
      abilityRow.append(chip);
      this.abilityEls.set(a.id, { ring, chip });
    }

    this.root = h('div', { class: 'hud k-root', 'aria-hidden': 'true' },
      h('div', { class: 'hud-top' }, this.repRow, this.insightRow),
      h('div', { class: 'hud-top-left' },
        h('div', { class: 'hud-obj' }, this.objectiveText, this.objectiveDist)),
      h('div', { class: 'hud-bottom-left' },
        h('div', { class: 'hud-int' }, h('span', { class: 'hud-int-track' }, this.integrityFill), this.integrityPct),
        h('div', { class: 'hud-res' }, h('span', { class: 'hud-res-track' }, this.resonanceFill))),
      h('div', { class: 'hud-centre' }, this.reticle),
      h('div', { class: 'hud-bottom-right' }, abilityRow));

    this.off.push(
      events.on('player:integrity', ({ value, max }) => this.setIntegrity(value, max)),
      events.on('player:resonance', ({ value, max }) => this.setResonance(value, max)),
      events.on('mission:step', ({ objective }) => this.setObjective(objective)),
      events.on('rep:change', ({ faction, delta, total }) => this.repPulse(faction, delta, total)),
      events.on('insight:gain', ({ total, reason }) => this.insightToast(total, reason)),
      events.on('encounter:start', () => { this.combatUntil = performance.now() + 600000; this.reticle.classList.add('on'); }),
      events.on('encounter:end', () => { this.combatUntil = 0; this.reticle.classList.remove('on'); })
    );
  }

  mount(parent: HTMLElement = document.body): void { parent.append(this.root); }
  unmount(): void { this.root.remove(); }
  dispose(): void { this.off.forEach(f => f()); this.off.length = 0; this.unmount(); }

  setIntegrity(value: number, max: number): void {
    const pct = Math.max(0, Math.min(1, value / max));
    this.integrityFill.style.width = `${(pct * 100).toFixed(1)}%`;
    this.integrityPct.textContent = String(Math.round(value));
    this.integrityFill.classList.toggle('low', pct < 0.35);
  }
  setResonance(value: number, max: number): void {
    const pct = Math.max(0, Math.min(1, value / max));
    this.resonanceFill.style.width = `${(pct * 100).toFixed(1)}%`;
  }
  setObjective(text: string, distance?: number): void {
    this.objectiveText.textContent = text;
    this.objectiveDist.textContent = distance !== undefined ? `${distance.toFixed(0)} m` : '';
  }
  setDistance(distance: number | null): void {
    this.objectiveDist.textContent = distance === null ? '' : `${distance.toFixed(0)} m`;
  }
  /** Set one ability's cooldown (0..1 remaining). 1 = ready. */
  setAbility(id: string, ready: number, locked = false): void {
    const el = this.abilityEls.get(id); if (!el) return;
    el.chip.classList.toggle('locked', locked);
    el.ring.style.setProperty('--ring', String(Math.max(0, Math.min(1, ready))));
  }

  private repPulse(faction: 'directorate' | 'dominion' | 'public', delta: number, _total: number): void {
    const dir = delta > 0 ? '▲' : '▼';
    const tag = h('span', { class: `hud-rep ${delta > 0 ? 'up' : 'down'}`, text: `${faction.toUpperCase()} ${dir}` });
    this.repRow.append(tag);
    setTimeout(() => tag.classList.add('gone'), 1200);
    setTimeout(() => tag.remove(), 1800);
    events.emit('rep:pulse', { faction, dir: delta > 0 ? 'up' : 'down' });
  }

  private insightToast(total: number, reason: string): void {
    const tag = h('span', { class: 'hud-insight-toast', text: `INSIGHT +1 · ${reason} (${total})` });
    this.insightRow.append(tag);
    setTimeout(() => tag.classList.add('gone'), 1600);
    setTimeout(() => tag.remove(), 2200);
  }
}
