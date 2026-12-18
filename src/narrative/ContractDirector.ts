// Prompt 08: contract director. Listens for `contract:resolved`, runs the consequences, shows the resolution
// card, ink-wipes into the next briefing, and starts the next contract through Play.beginContract. The
// campaign bot drives everything by setting `window.__crownfall.contracts` hooks; the live game just listens.

import { events } from '../core/Events';
import { narrative } from './Store';
import { applyContractConsequences } from './ContractConsequences';
import { showResolution, inkWipe } from '../ui/resolution/ResolutionScreen';
import type { ContractId, Resolution } from '../core/Save';
import type { Play } from '../player/Play';
import type { Contract } from './Missions';

const TITLES: Record<string, string> = {
  c001: 'The Architect', c002: 'The Prince', c003: 'The Scribe', c004: 'The Director', c005: 'The Blade'
};
const SUBJECTS: Record<string, string> = {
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

function labelFor(id: string, r: Resolution): string {
  if (id === 'c002' && r === 'SURRENDER') return 'ACCEPT HIS HAND';
  return r + 'ED';
}

export class ContractDirector {
  private running = false;
  private off: Array<() => void> = [];

  constructor(private play: Play, private contracts: Contract[]) {}

  start(): void {
    const sub = events.on('contract:resolved', e => { void this.handle(e.id as ContractId, normalise(e.resolution as Resolution)); });
    this.off.push(sub);
  }

  stop(): void { for (const f of this.off) f(); this.off.length = 0; }

  private async handle(id: ContractId, res: Resolution): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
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

      const nextId = NEXT[id];
      if (!nextId) return;
      const next = this.contracts.find(c => c.id === nextId);
      if (!next) return;
      await inkWipe(WIPE_QUOTE[nextId] ?? '', 1400);
      this.play.beginContract(next);
    } finally {
      this.running = false;
    }
  }
}

function diegeticClosure(r: Resolution): string {
  switch (r) {
    case 'DELIVER': return 'The Directorate will remember this.';
    case 'SURRENDER': return 'The Dominion counts another favour.';
    case 'SHELTER': return 'The public ledger keeps your name quiet.';
  }
}
