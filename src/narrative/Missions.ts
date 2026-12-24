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
  dialogueId?: string;  // "file" or "file:entry" for talk / cutscene steps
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
  /** Play a conversation ("file" or "file:entry"). Resolves when it ends (or fails). */
  playDialogue?(dialogueId: string): Promise<void>;
}

/** Radius inside which a talk / interact / investigate step can be driven by proximity alone. */
const TALK_RADIUS = 4.0;
const NEAR_RADIUS = 2.5;
const CUTSCENE_MS = 1600;

/** Simple runtime over one contract, step-by-step. */
export class MissionRunner {
  private contract: Contract | null = null;
  private stepIdx = 0;
  /** Where a re-sync resumes: the first step after the last checkpoint step completed, and where to stand (that
   *  step's marker). Before any checkpoint, the contract's first step and the district spawn. */
  private lastCheckpoint: { resumeIdx: number; marker: string | null } = { resumeIdx: 0, marker: null };
  private offs: (() => void)[] = [];
  /** Bumped on every step change, so a late async completion for an old step is ignored. */
  private gen = 0;
  private busy = false;

  constructor(private host: RunnerHost) {}

  /** Load a contract and move to its first step. */
  begin(contract: Contract): void {
    this.contract = contract;
    this.stepIdx = 0;
    this.lastCheckpoint = { resumeIdx: 0, marker: null };
    this.gen++;
    this.announceStep();
    this.enterStep();
  }

  /** Resume a contract at a saved step: announce it and start whatever the step drives. */
  resumeAt(contract: Contract, stepId: string | null): void {
    this.begin(contract);
    if (!stepId) return;
    const i = contract.steps.findIndex(s => s.id === stepId);
    if (i <= 0) return;
    // A resume never lands mid-conversation: step back to the closest step that is not a choose/transition.
    let at = i;
    while (at > 0 && (contract.steps[at]!.kind === 'choose' || contract.steps[at]!.kind === 'transition')) at--;
    this.stepIdx = at;
    this.gen++;
    this.announceStep();
    this.enterStep();
  }

  /** Start what the current step drives by itself: encounters, cutscenes, choose and transition beats. */
  private enterStep(): void {
    const s = this.current();
    if (!s) return;
    const g = this.gen;
    if (s.kind === 'encounter' && s.encounter) { void this.runEncounter(s.encounter); return; }
    if (s.kind === 'cutscene') {
      const done = () => { if (this.gen === g) this.completeStep(); };
      if (s.dialogueId && this.host.playDialogue) { void this.talk(s.dialogueId).then(done); }
      else setTimeout(done, CUTSCENE_MS);
      return;
    }
    // The choice itself is made inside the previous conversation (its resolve effect); these beats only advance.
    if (s.kind === 'choose' || s.kind === 'transition') {
      queueMicrotask(() => { if (this.gen === g) this.completeStep(); });
    }
  }

  private async talk(id: string): Promise<void> {
    if (!this.host.playDialogue) return;
    this.busy = true;
    try { await this.host.playDialogue(id); } catch (e) { console.warn('[missions] dialogue', id, e); }
    finally { this.busy = false; }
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
    if ((s.kind === 'goto' || s.kind === 'chase') && s.marker) {
      const d = this.distanceToMarker();
      if (d !== null && d < 3.0) this.completeStep();
      return;
    }
    if (s.kind === 'talk' && !this.busy) {
      const d = s.marker ? this.distanceToMarker() : 0;
      if (d === null || d < TALK_RADIUS) {
        const g = this.gen;
        if (s.dialogueId && this.host.playDialogue) void this.talk(s.dialogueId).then(() => { if (this.gen === g) this.completeStep(); });
        else this.completeStep();
      }
      return;
    }
    // Interact and investigate steps also finish by reaching the spot, so a missing prop can never soft-lock the run.
    if ((s.kind === 'interact' || s.kind === 'investigate') && s.marker) {
      const d = this.distanceToMarker();
      if (d !== null && d < NEAR_RADIUS) this.completeStep();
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
    const g = this.gen;
    const win = await this.host.startEncounter(id);
    if (win && this.gen === g) {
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
    if (s.checkpoint) this.lastCheckpoint = { resumeIdx: this.stepIdx + 1, marker: s.marker ?? null };
    this.stepIdx++;
    this.gen++;
    this.announceStep();
    const next = this.current();
    if (next) this.enterStep();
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
    this.gen++;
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
    // Resume at the step after the checkpoint and start it again (a fight restarts, a briefing replays). It used to
    // rewind to the completed checkpoint step without starting it: a death after a briefing or between two fights
    // left the contract on a step nothing would ever drive, and a death after a conversation replayed it.
    this.stepIdx = Math.min(this.lastCheckpoint.resumeIdx, this.contract.steps.length - 1);
    this.gen++;
    const s = this.current();
    if (!s) return null;
    this.announceStep();
    this.enterStep();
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

