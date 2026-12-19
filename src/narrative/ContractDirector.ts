// Prompt 08: contract director. Listens for `contract:resolved`, runs the consequences, shows the resolution
// card, ink-wipes into the next briefing, and starts the next contract through Play.beginContract. The
// campaign bot drives everything by setting `window.__crownfall.contracts` hooks; the live game just listens.

import { events } from '../core/Events';
import { narrative } from './Store';
import { applyContractConsequences } from './ContractConsequences';
import { showResolution, inkWipe } from '../ui/resolution/ResolutionScreen';
import { revealSubject006, chooseEnding } from './Finale';
import { askCrownChoice } from '../ui/endings/CrownChoice';
import { playEndingSequence } from '../ui/endings/EndingSequence';
import type { ContractId, Resolution } from '../core/Save';
import type { Play } from '../player/Play';
import type { Contract } from './Missions';

export const TITLES: Record<string, string> = {
  c001: 'The Architect', c002: 'The Prince', c003: 'The Scribe', c004: 'The Director', c005: 'The Blade'
};
export const SUBJECTS: Record<string, string> = {
  c001: 'sera', c002: 'lucien', c003: 'ivo', c004: 'rusk', c005: 'mara'
};
const NEXT: Record<string, string | null> = {
  prologue: 'c001', c001: 'c002', c002: 'c003', c003: 'c004', c004: 'c005', c005: 'finale', finale: null
};
const WIPE_QUOTE: Record<string, string> = {
  c002: '"The city changes its hands. The hands remember."',
  c003: '"A night paper, folded twice, outlasts an edict."',
  c004: '"Glass carries whoever walks it."',
  c005: '"The last contract is the one you did not sign."',
  finale: '"Six names. Finish what you signed."'
};

function normalise(r: Resolution): Resolution { return r; }

export function labelFor(id: string, r: Resolution): string {
  if (id === 'c002' && r === 'SURRENDER') return 'ACCEPT HIS HAND';
  return r + 'ED';
}

export class ContractDirector {
  private running = false;
  private off: Array<() => void> = [];

  constructor(
    private play: Play,
    private contracts: Contract[],
    private onReturnToTitle?: () => void,
    /** Load another district and start a contract there (main.ts restarts the play session). */
    private onSwitchDistrict?: (contractId: string) => void
  ) {}

  start(): void {
    // Prologue done → straight into C001. A contract whose last step ran without a resolution (fail-safe only:
    // every subject conversation carries its own resolve effect) is closed as SHELTER so the run never stalls.
    this.off.push(events.on('mission:complete', e => {
      const id = e.contract;
      if (id === 'prologue') { void this.advance('prologue'); return; }
      if (/^c00[1-5]$/.test(id) && !narrative.state().resolutions[id as ContractId]) {
        narrative.resolveContract(id as ContractId, 'SHELTER');
      }
    }));
    this.off.push(events.on('contract:resolved', e => { void this.handle(e.id as ContractId, normalise(e.resolution as Resolution)); }));
    // After the C006 dialogue plays in the Crown Chamber, run the final-choice UI and the ending.
    this.off.push(events.on('dialogue:end', e => {
      if (e.id === 'c006') void this.runCrownChoice();
    }));
  }

  private async runCrownChoice(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const id = await askCrownChoice();
      chooseEnding(id);
      await playEndingSequence(id);
      // Send the player back to the Title. Play.dispose() runs on state exit from main.ts.
      try { this.onReturnToTitle?.(); } catch { /* ignore */ }
    } finally {
      this.running = false;
    }
  }

  stop(): void { for (const f of this.off) f(); this.off.length = 0; }

  private async handle(id: ContractId, res: Resolution): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await dialogueClosed();
      const insightBefore = narrative.state().insight;
      const applied = applyContractConsequences(id);
      const insightDelta = Math.max(0, narrative.state().insight - insightBefore);

      await showResolution({
        contract: id,
        subject: SUBJECTS[id] ?? id,
        title: TITLES[id] ?? '',
        resolution: res,
        label: labelFor(id, res),
        summary: applied.effects.concat([diegeticClosure(res)]),
        insightDelta
      });

      // C005 → the sixth dossier slides into the Hollow List before the Spire briefing.
      if (id === 'c005') revealSubject006();
    } finally {
      this.running = false;
    }
    await this.advance(id);
  }

  /** Ink-wipe into the next contract, loading its district first when it differs from the current one. */
  private async advance(fromId: string): Promise<void> {
    const nextId = NEXT[fromId];
    if (!nextId) return;
    const next = this.contracts.find(c => c.id === nextId);
    if (!next) return;
    await inkWipe(WIPE_QUOTE[nextId] ?? '', 1400);
    const here = this.play.levelName;
    if (next.district && here && next.district !== here && this.onSwitchDistrict) {
      this.onSwitchDistrict(next.id);
      return;
    }
    this.play.beginContract(next);
  }
}

function dialogueClosed(): Promise<void> {
  if (typeof document === 'undefined' || !document.body.classList.contains('dialogue-on')) return Promise.resolve();
  return new Promise(res => {
    const off = events.on('dialogue:end', () => { off(); setTimeout(res, 50); });
  });
}


export function diegeticClosure(r: Resolution): string {
  switch (r) {
    case 'DELIVER': return 'The Directorate will remember this.';
    case 'SURRENDER': return 'The Dominion counts another favour.';
    case 'SHELTER': return 'The public ledger keeps your name quiet.';
  }
}
