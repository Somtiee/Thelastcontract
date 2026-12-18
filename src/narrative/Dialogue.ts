// The one dialogue runner (bible §7.1, Prompt 07). It walks a conversation graph from src/content/dialogue/<id>.json,
// evaluates conditions and applies effects through the narrative store only, and tracks seen lines. It has no DOM:
// the presentation (src/ui/dialogue) drives it, and Prompts 08/09 start conversations through that one entry point.
//
// • A node's `next` may list candidates; the first whose conditions hold is taken (cast-state and receiver variants).
// • Choices: a failing choice is hidden, unless it carries `locked`, which shows it disabled with its requirement.
//   ✦ Insight choices are available with MIND II or their linked clue (isInsightAvailable), and say which unlocked them.
// • Wraith's full line is a node of its own that follows the pick: the choice label is only a paraphrase.

import type { DialogueChoice, DialogueFile, DialogueNode } from '../content/types';
import { events } from '../core/Events';
import { saves } from '../core/Save';
import type { ContractId, Resolution, TestimonyId, AbilityId } from '../core/Save';
import { narrative, type FactionKey, type RelKey } from './Store';
import { isInsightAvailable } from '../player/Abilities';
import { parseCondition, parseEffect, type DslContext, type ParsedCondition } from './DialogueDsl';
import cluesJson from '../content/clues.json';

export const TONE_ICON = { measured: '◇', pressing: '◆', insight: '✦', silent: '◯' } as const;
export const TONE_NAME = { measured: 'Measured', pressing: 'Pressing', insight: 'Insight', silent: 'Silent' } as const;

const CLUE_TITLE = new Map<string, string>((cluesJson as unknown as { id: string; title: string; short?: string }[]).map(c => [c.id, c.short ?? c.title]));

export interface ChoiceView {
  id: string;
  label: string;
  tone: DialogueChoice['tone'];
  icon: string;
  available: boolean;
  /** Requirement text for a locked choice. */
  locked?: string;
  /** For ✦ choices: what unlocked it ('Mind II' or 'Clue: …'). */
  unlockedBy?: string;
  resolution?: Resolution;
  /** A locked secret: the label is the locked text and the UI blurs it. */
  secret?: boolean;
}

export interface LineView {
  file: string;
  nodeId: string;
  speaker: string;
  text: string;
  /** What the subtitle shows (usually the line). */
  subtitle: string;
  radio: boolean;
  vo: string | null;
  cue: string | null;
  /** The line had been shown before this visit (Esc-hold may skip it). */
  seen: boolean;
  choices: ChoiceView[] | null;
  last: boolean;
}

const parsed = new Map<string, ParsedCondition>();
function cond(src: string): ParsedCondition {
  let p = parsed.get(src);
  if (!p) {
    const r = parseCondition(src);
    if ('error' in r) throw new Error(`[dialogue] ${r.error}`);
    parsed.set(src, p = r);
  }
  return p;
}

export function dslContext(): DslContext {
  const s = saves.get();
  return {
    rep: s.rep, rel: s.rel, testimony: s.testimony, clues: s.clues, abilities: s.unlockedAbilities, flags: s.flags,
    resolutions: s.resolutions as Record<string, string | undefined>, shardRevealed: s.shardRevealed, seen: s.seenDialogue
  };
}

const insightFn = (clues: string[]) => isInsightAvailable('dialogue', clues);

/** Do all of these conditions hold now? */
export function holds(conditions: readonly string[] | undefined, ctx: DslContext = dslContext()): boolean {
  return !conditions || conditions.every(c => cond(c).test(ctx, insightFn));
}

/** Apply effects through the narrative store (the only writer). */
export function applyEffects(effects: readonly string[] | undefined): void {
  for (const src of effects ?? []) {
    const e = parseEffect(src);
    if ('error' in e) throw new Error(`[dialogue] ${e.error}`);
    switch (e.kind) {
      case 'rep': narrative.addRep(e.key as FactionKey, e.delta); break;
      case 'rel': narrative.addRel(e.key as RelKey, e.delta); break;
      case 'insight': narrative.addInsight(e.delta); break;
      case 'testimony': narrative.grantTestimony(e.id as TestimonyId); break;
      case 'clue': if (narrative.foundClue(e.id)) events.emit('insight:gain', { total: narrative.state().insight, reason: 'clues' }); break;
      case 'resolve': narrative.resolveContract(e.contract as ContractId, e.resolution as Resolution); break;
      case 'flag': narrative.setFlag(e.key, e.value); break;
      case 'shard': narrative.revealShard(); break;
    }
  }
}

/** The ✦ requirement of a choice: its linked clue (if any), or MIND II alone. */
function insightUnlock(c: DialogueChoice): { ok: boolean; by?: string } {
  if (c.tone !== 'insight') return { ok: true };
  const has2 = saves.get().unlockedAbilities.includes('mind2' as AbilityId);
  if (has2) return { ok: true, by: 'Mind II' };
  if (c.insightClue && isInsightAvailable(c.id, [c.insightClue])) return { ok: true, by: `Clue: ${CLUE_TITLE.get(c.insightClue) ?? c.insightClue}` };
  return { ok: false };
}

export class DialogueRunner {
  private nodes = new Map<string, DialogueNode>();
  private cur: DialogueNode | null = null;
  private curView: LineView | null = null;
  /** Node ids in the order they were shown (tests and the harness read it). */
  readonly trace: string[] = [];
  ended = false;
  skipped = false;

  constructor(readonly file: DialogueFile) {
    for (const n of file.nodes) this.nodes.set(n.id, n);
  }

  /** Begin at an entry (the first entry, or the first node, by default). */
  start(entry?: string): LineView | null {
    const id = entry ?? this.file.entries?.[0] ?? this.file.nodes[0]?.id;
    if (!id) throw new Error(`[dialogue] ${this.file.id} has no nodes`);
    events.emit('dialogue:start', { id: this.file.id, node: id });
    return this.enter(this.pick(id));
  }

  get view(): LineView | null { return this.curView; }

  /** Continue past a line with no choices. Returns the next line, or null when the conversation is over. */
  advance(): LineView | null {
    const n = this.cur;
    if (!n || this.ended) return null;
    if (n.choices?.length) return this.curView;   // a choice is required
    if (n.end || n.next === undefined) return this.finish();
    return this.enter(this.pick(n.next));
  }

  /** Pick a choice by id. Returns the next line (Wraith's full line, usually), or the same view if it is unavailable. */
  choose(choiceId: string): LineView | null {
    const n = this.cur;
    if (!n || this.ended) return null;
    const c = n.choices?.find(x => x.id === choiceId);
    const v = this.curView?.choices?.find(x => x.id === choiceId);
    if (!c || !v || !v.available) return this.curView;
    events.emit('dialogue:choice', { id: this.file.id, node: n.id, choice: c.id, tone: c.tone });
    applyEffects(c.effects);
    return this.enter(this.pick(c.next));
  }

  /** End now (the player skipped a whole seen conversation, or the scene was torn down). */
  stop(skipped = true): void {
    if (this.ended) return;
    this.skipped = skipped;
    this.finish();
  }

  private finish(): null {
    if (!this.ended) {
      this.ended = true;
      events.emit('dialogue:end', { id: this.file.id, node: this.cur?.id ?? '', skipped: this.skipped });
    }
    this.cur = null;
    this.curView = null;
    return null;
  }

  /** Resolve a next reference: candidates are tried in order; a node whose conditions fail is passed through. */
  private pick(next: string | string[], depth = 0): DialogueNode | null {
    if (depth > 32) throw new Error(`[dialogue] ${this.file.id}: conditional chain too deep`);
    const list = Array.isArray(next) ? next : [next];
    const ctx = dslContext();
    for (const id of list) {
      const n = this.nodes.get(id);
      if (!n) throw new Error(`[dialogue] ${this.file.id}: no node '${id}'`);
      if (holds(n.conditions, ctx)) return n;
      if (!Array.isArray(next)) return n.next !== undefined && !n.end ? this.pick(n.next, depth + 1) : null;
    }
    return null;
  }

  private enter(n: DialogueNode | null): LineView | null {
    if (!n) return this.finish();
    const key = `${this.file.id}.${n.id}`;
    const seen = saves.get().seenDialogue.includes(key);
    narrative.markDialogueSeen(key);
    applyEffects(n.effects);
    this.cur = n;
    this.trace.push(n.id);
    const ctx = dslContext();
    const choices = n.choices?.length ? n.choices.flatMap((c): ChoiceView[] => {
      const ins = insightUnlock(c);
      const ok = ins.ok && holds(c.conditions, ctx);
      if (!ok && !c.locked) return [];
      const v: ChoiceView = { id: c.id, label: c.label, tone: c.tone, icon: TONE_ICON[c.tone], available: ok };
      if (!ok && c.locked) { if (c.secret) { v.label = c.locked; v.secret = true; } else v.locked = c.locked; }
      if (ins.by) v.unlockedBy = ins.by;
      if (c.resolution) v.resolution = c.resolution;
      return [v];
    }) : null;
    this.curView = {
      file: this.file.id, nodeId: n.id, speaker: n.speaker, text: n.line, subtitle: n.subtitle ?? n.line,
      radio: !!n.radio, vo: n.vo ?? null, cue: n.cue ?? null, seen,
      choices, last: !choices && (n.end === true || n.next === undefined)
    };
    events.emit('dialogue:line', { id: this.file.id, node: n.id, speaker: n.speaker, radio: !!n.radio, vo: n.vo ?? null });
    if (n.cue) events.emit('dialogue:cue', { id: this.file.id, node: n.id, cue: n.cue });
    return this.curView;
  }
}

// ── Loading ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Each conversation is its own small chunk; preload() fetches it ahead (the UI preloads before an NPC is reached),
// so start() finds it parsed and the first line shows within the 50 ms budget.
const files = import.meta.glob<DialogueFile>('../content/dialogue/*.json', { import: 'default' });
const cache = new Map<string, DialogueFile>();

export function dialogueIds(): string[] {
  return Object.keys(files).map(p => p.replace(/^.*\/(.+)\.json$/, '$1')).sort();
}

export async function loadDialogue(id: string): Promise<DialogueFile> {
  const hit = cache.get(id);
  if (hit) return hit;
  const loader = files[`../content/dialogue/${id}.json`];
  if (!loader) throw new Error(`[dialogue] no conversation '${id}'`);
  const f = await loader();
  cache.set(id, f);
  return f;
}

export function preloadDialogue(id: string): Promise<DialogueFile> { return loadDialogue(id); }
export function cachedDialogue(id: string): DialogueFile | undefined { return cache.get(id); }
