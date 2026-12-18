// Mission framework: a contract is a list of typed steps in src/content/contracts.json.
// Each step has a kind (goto, interact, investigate, encounter, chase, talk, choose, cutscene, transition),
// an objective text for the HUD, an optional marker (a point id in world-ids.json / Level.points), a checkpoint
// bit and a completion event. The MissionRunner drives one contract at a time.
//
// Prompt 06 authors the Prologue steps fully here as the test case; Prompts 08/09 author C001–finale.

import { events } from '../core/Events';
import type { Spot } from '../world/Level';

export type StepKind = 'goto' | 'interact' | 'investigate' | 'encounter' | 'chase' | 'talk' | 'choose' | 'cutscene' | 'transition';

export interface ContractStep {
  id: string;
  kind: StepKind;
  objective: string;
  marker?: string;
  encounter?: string;
  count?: number;       // for investigate
  checkpoint?: boolean;
  onEnter?: string;     // flag name to set when the step begins
  onComplete?: string;  // flag name to set when the step is done
}

export interface Contract {
  id: string;
  title: string;
  district?: string;
  subject?: string;
  steps: ContractStep[];
}

export interface RunnerHost {
  playerPos(): { x: number; y: number; z: number };
  points: Record<string, Spot>;
  startEncounter(id: string): Promise<boolean>;
  investigationProgress?(id: string): number;
}

/** Simple runtime over one contract, step-by-step. */
export class MissionRunner {
  private contract: Contract | null = null;
  private stepIdx = 0;
  private lastCheckpoint: { stepIdx: number; marker: string | null } = { stepIdx: 0, marker: null };
  private offs: (() => void)[] = [];

  constructor(private host: RunnerHost) {}

  /** Load a contract and move to its first step. */
  begin(contract: Contract): void {
    this.contract = contract;
    this.stepIdx = 0;
    this.lastCheckpoint = { stepIdx: 0, marker: contract.steps[0]?.marker ?? null };
    this.announceStep();
    if (contract.steps[0]?.kind === 'encounter' && contract.steps[0]!.encounter) {
      void this.runEncounter(contract.steps[0]!.encounter);
    }
  }

  current(): ContractStep | null {
    if (!this.contract) return null;
    return this.contract.steps[this.stepIdx] ?? null;
  }

  distanceToMarker(): number | null {
    const s = this.current();
    if (!s?.marker) return null;
    const p = this.host.points[s.marker];
    if (!p) return null;
    const pos = this.host.playerPos();
    const dx = p.pos.x - pos.x, dy = p.pos.y - pos.y, dz = p.pos.z - pos.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /** The next frame's player position update. Called from Play.step. */
  tick(): void {
    const s = this.current();
    if (!s) return;
    if (s.kind === 'goto' && s.marker) {
      const d = this.distanceToMarker();
      if (d !== null && d < 3.0) this.completeStep();
    }
  }

  /** Called when the player uses an Interactable with this id. */
  onInteract(id: string): void {
    const s = this.current();
    if (!s) return;
    if (s.kind === 'interact' && s.marker === id) this.completeStep();
  }

  /** Called when a clue is picked up. */
  onClue(_id: string): void {
    const s = this.current();
    if (!s) return;
    if (s.kind === 'investigate') {
      const got = this.host.investigationProgress?.(s.id) ?? 0;
      if (got >= (s.count ?? 1)) this.completeStep();
    }
  }

  private async runEncounter(id: string): Promise<void> {
    const win = await this.host.startEncounter(id);
    if (win) {
      const s = this.current();
      if (s?.kind === 'encounter' && s.encounter === id) this.completeStep();
    }
  }

  private completeStep(): void {
    const s = this.current();
    if (!s || !this.contract) return;
    if (s.onComplete) {
      // narrative flag, exposed on the store for later prompts' queries
      events.emit('mission:flag', { key: s.onComplete, value: true });
    }
    if (s.checkpoint) this.lastCheckpoint = { stepIdx: this.stepIdx, marker: s.marker ?? null };
    this.stepIdx++;
    this.announceStep();
    const next = this.current();
    if (next?.kind === 'encounter' && next.encounter) {
      void this.runEncounter(next.encounter);
    }
    if (!next) {
      events.emit('mission:complete', { contract: this.contract.id });
    }
  }

  /** Jump to an explicit step id (dev / test). */
  jumpTo(stepId: string): boolean {
    if (!this.contract) return false;
    const i = this.contract.steps.findIndex(s => s.id === stepId);
    if (i < 0) return false;
    this.stepIdx = i;
    this.announceStep();
    return true;
  }

  /** Report the current step on the mission bus. */
  announceStep(): void {
    if (!this.contract) return;
    const s = this.current();
    if (!s) return;
    events.emit('mission:step', {
      contract: this.contract.id,
      step: s.id,
      objective: s.objective,
      marker: s.marker ?? null
    });
  }

  /** On death: restart at the last checkpoint. */
  restartCheckpoint(): string | null {
    if (!this.contract) return null;
    this.stepIdx = this.lastCheckpoint.stepIdx;
    const s = this.current();
    if (!s) return null;
    this.announceStep();
    return this.lastCheckpoint.marker;
  }

  dispose(): void {
    this.offs.forEach(f => f()); this.offs.length = 0;
    this.contract = null;
  }
}

/** Load contracts.json without a network fetch: Vite inlines JSON imports. */
export async function loadContracts(): Promise<Contract[]> {
  const m = await import('../content/contracts.json');
  return (m.default ?? m) as unknown as Contract[];
}

