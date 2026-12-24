// playConversation(): the one way to hold a conversation (Prompt 07; Prompts 08 and 09 call it). It stages the
// partner, runs the DialogueRunner, shows lines in the DialogueView, frames the two-shot, animates the speakers, and
// hands the scene back when the graph ends. Input: click / Space / E advance (the first press finishes the typing),
// 1–4 or a click pick a choice, holding Esc skips lines already seen (never a choice, never a new line).

import * as THREE from 'three';
import type { Play } from '../../player/Play';
import type { Npc } from '../../world/Npc';
import { DialogueRunner, cachedDialogue, loadDialogue, type LineView } from '../../narrative/Dialogue';
import { DialogueView, bustUrl } from './DialogueView';
import { TwoShot, yawToward } from './TwoShot';
import { stageConversation, stageFor, type Staged } from './Stage';
import { loadGltf } from '../../render/Assets';
import { npcUrl } from '../../world/Npc';
import { voice } from '../../audio/Voice';

export interface ConversationOptions {
  entry?: string;
  /** NPCs already placed by the mission (Prompt 08); otherwise the stage table places them. */
  npcs?: Map<string, Npc>;
  /** Stage the scene (place NPCs and Wraith). Default true. */
  stage?: boolean;
}

export interface ConversationResult { id: string; trace: string[]; skipped: boolean; startMs: number }

const ESC_HOLD_MS = 300;
let active: Conversation | null = null;
export function isDialogueActive(): boolean { return !!active; }
export function activeConversation(): Conversation | null { return active; }

/** Fetch a conversation, its NPC bodies and the speakers' busts ahead of time, so start() is instant (≤ 50 ms). */
export async function preloadConversation(play: Play, id: string, entry?: string): Promise<void> {
  const file = await loadDialogue(id);
  const spec = stageFor(id, entry);
  const speakers = new Set(file.nodes.map(n => n.speaker));
  const models = [spec.partner, ...(spec.extras ?? [])].filter((x): x is string => !!x);
  await Promise.all([
    ...models.map(m => loadGltf(play.r.renderer, npcUrl(m))),
    loadGltf(play.r.renderer, 'assets/models/humanoid-clips.glb'),
    ...[...speakers].map(bustUrl).filter((u): u is string => !!u).map(u => { const img = new Image(); img.src = u; return img.decode().catch(() => undefined); })
  ]);
}

export class Conversation {
  readonly runner: DialogueRunner;
  readonly view: DialogueView;
  readonly shot: TwoShot;
  staged: Staged | null = null;
  /** The entry the conversation starts from (the file's first entry when none is given). */
  get entry(): string | undefined { return this.opts.entry ?? this.runner.file.entries?.[0]; }
  private done!: (r: ConversationResult) => void;
  readonly finished: Promise<ConversationResult>;
  private escDownAt = 0;
  skipping = false;
  startMs = 0;
  private offView: () => void = () => {};
  private line: LineView | null = null;
  private wraithHead = new THREE.Vector3();
  private otherHead = new THREE.Vector3();

  constructor(private play: Play, file: import('../../content/types').DialogueFile, private opts: ConversationOptions) {
    this.runner = new DialogueRunner(file);
    voice.prefetch(file.nodes.filter(n => n.speaker && n.line).map(n => ({ speaker: n.speaker, line: n.line })));
    this.view = new DialogueView({ advance: () => this.advance(), choose: (id) => this.choose(id) });
    this.shot = new TwoShot(play.level.collision);
    this.finished = new Promise(r => { this.done = r; });
  }

  async begin(t0: number): Promise<void> {
    const p = this.play;
    if (this.opts.stage !== false) this.staged = await stageConversation(p, this.runner.file.id, this.entry, this.opts.npcs);
    p.cinematic = true;
    p.onDispose(() => { if (active === this) this.abort(); });
    if (document.pointerLockElement) document.exitPointerLock();
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    this.offView = p.addViewHook((dt) => this.frame(dt));
    this.view.mount();
    this.present(this.runner.start(this.opts.entry));
    this.startMs = performance.now() - t0;
  }

  private npc(id: string): Npc | null { return this.staged?.npcs.get(id) ?? this.opts.npcs?.get(id) ?? null; }

  private present(v: LineView | null): void {
    this.line = v;
    if (!v) { this.end(); return; }
    this.view.show(v);
    // Who moves: the speaking NPC talks, the rest idle; Wraith talks when he speaks.
    for (const [id, n] of this.staged?.npcs ?? []) n.setTalking(id === v.speaker);
    if (v.speaker === 'wraith' && v.text !== '…') this.play.wraith.graph.play(Math.random() < 0.5 ? 'talk_idle1' : 'talk_idle2');
    this.reframe(v);
  }

  private reframe(v: LineView): void {
    const partnerId = stageFor(this.runner.file.id, this.entry).partner;
    const speakerNpc = this.npc(v.speaker);
    const other = speakerNpc ?? (partnerId ? this.npc(partnerId) : null);
    this.wraithHead.copy(this.play.controller.pos).add(new THREE.Vector3(0, 1.66, 0));
    if (other) other.headPosition(this.otherHead);
    else this.otherHead.copy(this.wraithHead).add(new THREE.Vector3(Math.sin(this.play.controller.yaw) * 2.2, 0, Math.cos(this.play.controller.yaw) * 2.2));
    // Keep the two facing each other (the speaker may be an extra standing beside the partner).
    if (other) {
      const feet = other.root.position;
      this.play.controller.yaw = this.play.controller.prevYaw = yawToward(this.play.controller.pos, feet);
      other.root.rotation.y = yawToward(feet, this.play.controller.pos);
    }
    const framing = v.radio || !other || v.speaker === 'narrator' || v.speaker === 'broadcast' ? 'wide' : v.speaker === 'wraith' ? 'wraith' : speakerNpc ? 'other' : 'wide';
    this.play.rig.setShot(this.shot.frame(this.wraithHead, this.otherHead, framing));
    this.play.focus = (framing === 'wraith' ? this.wraithHead : framing === 'wide' ? this.wraithHead.clone().lerp(this.otherHead, 0.5) : this.otherHead).clone().add(new THREE.Vector3(0, -0.35, 0));
  }

  private frame(dt: number): void {
    this.view.tick(dt);
    this.play.rig.setShot(this.shot.update(dt));
    if (this.escDownAt && performance.now() - this.escDownAt >= ESC_HOLD_MS) this.setSkip(true);
    if (this.skipping && this.line && this.line.seen && !this.line.choices) { this.view.finishTyping(); this.present(this.runner.advance()); }
  }

  private setSkip(on: boolean): void { this.skipping = on; this.view.setSkipping(on); }

  /** Click / Space / E: finish the typing, or go on (not past a choice). */
  advance(): void {
    if (!this.line) return;
    if (this.view.isTyping()) { this.view.finishTyping(); return; }
    if (this.line.choices) return;
    this.present(this.runner.advance());
  }

  choose(id: string): void {
    if (!this.line?.choices || this.view.isTyping()) return;
    const c = this.line.choices.find(x => x.id === id);
    if (!c?.available) return;
    this.play.wraith.graph.play(Math.random() < 0.5 ? 'gesture1' : 'gesture2');
    this.present(this.runner.choose(id));
  }

  private onKey = (e: KeyboardEvent): void => {
    const k = e.code;
    const mine = k === 'Space' || k === 'KeyE' || k === 'Enter' || k === 'Escape' || /^(Digit|Numpad)[1-4]$/.test(k);
    if (!mine) return;
    e.preventDefault(); e.stopPropagation();
    if (k === 'Escape') { if (!e.repeat && !this.escDownAt) this.escDownAt = performance.now(); return; }
    if (e.repeat) return;
    const m = /^(?:Digit|Numpad)([1-4])$/.exec(k);
    if (m) { const id = this.view.choiceForKey(+m[1]!); if (id) this.choose(id); return; }
    this.advance();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    this.escDownAt = 0; this.setSkip(false);
  };

  /** End now (teardown from outside, e.g. leaving the game). */
  abort(): void { this.runner.stop(true); this.end(); }

  private end(): void {
    if (active !== this) return;
    active = null;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    this.offView();
    this.view.unmount();
    this.play.rig.setShot(null);
    this.play.cinematic = false;
    this.play.focus = null;
    for (const n of this.staged?.npcs.values() ?? []) n.setTalking(false);
    // Staged NPCs stay where they stood until the scene is torn down (a conversation does not make people vanish).
    this.done({ id: this.runner.file.id, trace: [...this.runner.trace], skipped: this.runner.skipped, startMs: this.startMs });
  }

  /** Remove the NPCs this conversation placed (the harness calls it between conversations). */
  clearStage(): void { this.staged?.dispose(); this.staged = null; }
}

/** Hold a conversation. Resolves when the graph ends. Only one runs at a time. */
export async function playConversation(play: Play, id: string, opts: ConversationOptions = {}): Promise<ConversationResult> {
  if (active) throw new Error(`[dialogue] '${active.runner.file.id}' is already running`);
  const t0 = performance.now();
  const file = cachedDialogue(id) ?? await loadDialogue(id);
  const c = new Conversation(play, file, opts);
  active = c;
  await c.begin(t0);
  return c.finished;
}
