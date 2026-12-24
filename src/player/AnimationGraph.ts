// Animation state graph for the shared humanoid rig (bible §11.4). Drives every action's time and weight itself
// (AnimationMixer only blends), so it is deterministic on the simulation clock and testable.
//
// • Locomotion blends idle / walk / run / sprint by speed. All gaits share one stride phase that advances by metres
//   travelled ÷ blended stride length, so at each clip's speed its planted foot does not slide.
// • State changes crossfade in 0.1–0.16 s.
// • Pulse Strike is a three-hit chain (jab → cross or hook → kick, uppercut or elbow), each chained by a press in its
//   window. The clips are Meshy library motion retargeted by tools/build-mocap-clips.mjs, which also writes each
//   one-shot's contact frame to clipTimes.json. The graph calls onStrikeHit on that frame, so damage, hit-stop,
//   sparks and the impact sound all land when the fist or foot arrives, never on the press.
// • freeze(ms) holds every clip still (hit-stop) while the game goes on.

import * as THREE from 'three';
import CLIP_TIMES from './clipTimes.json';

export type GraphState = 'locomotion' | 'air' | 'land' | 'dash' | 'vault' | 'glide' | 'action';

export interface GraphInput {
  speed: number;          // horizontal m/s (after collision)
  grounded: boolean;
  vy: number;
  mode: 'ground' | 'air' | 'dash' | 'vault';
  gliding: boolean;
  vaultProgress: number;  // 0..1
  combat?: boolean;       // in a fight: the idle is a guard stance
}

type ClipTime = { dur: number; hit: number | null; limb: string | null; heavy: boolean };
const TIMES = CLIP_TIMES as Record<string, ClipTime>;

interface Gait { name: 'walk' | 'run' | 'sprint'; speed: number; stride: number; action: THREE.AnimationAction }

const FADE: Record<GraphState, number> = { locomotion: 0.14, air: 0.12, land: 0.1, dash: 0.1, vault: 0.1, glide: 0.16, action: 0.1 };
/** Contact frame (s) of every strike clip, from clipTimes.json. */
export const STRIKE_HIT: Record<string, number> = Object.fromEntries(Object.entries(TIMES).filter(([k, v]) => k.startsWith('strike') && v.hit !== null).map(([k, v]) => [k, v.hit!]));
/** The chain: each step picks one of its variants, never the same finisher twice in a row. */
const CHAIN: string[][] = [['strike1'], ['strike2', 'strike2b'], ['strike3', 'strike3b', 'strike3c']];
const ONE_SHOTS = new Set(['strike1', 'strike2', 'strike2b', 'strike3', 'strike3b', 'strike3c', 'strike_round', 'parry', 'shockwave', 'hit', 'hit_face',
  'knockdown', 'yield', 'gesture1', 'gesture2']);
export interface StrikeHit { name: string; step: number; heavy: boolean; limb: string | null }

export class AnimationGraph {
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private gaits: Gait[] = [];
  private w: Record<GraphState, number> = { locomotion: 1, air: 0, land: 0, dash: 0, vault: 0, glide: 0, action: 0 };
  private state: GraphState = 'locomotion';
  /** Shared stride phase, 0..1. The left foot plants at 0, the right at 0.5. */
  phase = 0;
  private smoothSpeed = 0;
  private idleT = 0;
  private airT = 0;
  private sinceJump = 9;
  private landT = 9;
  private landHeavy = false;
  private dashT = 9;
  private glideT = 0;
  private action: { name: string; t: number; queued: boolean; step: number; hitDone: boolean } | null = null;
  private wasGrounded = true;
  private frozen = 0;
  private lastPick: string[] = ['', '', ''];
  private combatW = 0;
  private extra: string | null = null;
  onFootstep: ((foot: 'L' | 'R', speed: number) => void) | null = null;
  /** Called on the contact frame of a strike or the slam frame of the shockwave. */
  onStrikeHit: ((hit: StrikeHit) => void) | null = null;
  /** Called when a strike or shockwave clip starts (the swing sound). */
  onSwing: ((name: string, heavy: boolean) => void) | null = null;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of clips) {
      const a = this.mixer.clipAction(clip);
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.timeScale = 0;               // this graph sets every action's time itself
      a.setEffectiveWeight(0);
      a.play();
      this.actions.set(clip.name, a);
    }
    const gait = (name: Gait['name'], speed: number) => {
      const action = this.actions.get(name)!;
      this.gaits.push({ name, speed, stride: speed * action.getClip().duration, action });
    };
    gait('walk', 1.6); gait('run', 6.0); gait('sprint', 9.5);
  }

  has(name: string): boolean { return this.actions.has(name); }
  current(): string { return this.action ? this.action.name : this.state; }
  clipNames(): string[] { return [...this.actions.keys()]; }

  /** Jump just started (from the controller event). */
  jumped(): void { this.sinceJump = 0; }
  /** Landed with a downward speed in m/s. */
  landed(impact: number): void { this.landT = 0; this.landHeavy = impact > 7; }
  dashed(): void { this.dashT = 0; }

  /** Play a full-body one-shot (parry, shockwave, hit, yield, gestures). */
  play(name: string, step = -1): boolean {
    if (!this.actions.has(name)) return false;
    this.action = { name, t: 0, queued: false, step, hitDone: false };
    if (name.startsWith('strike') || name === 'shockwave') this.onSwing?.(name, !!TIMES[name]?.heavy);
    return true;
  }

  /** Hold every clip still for `ms` (hit-stop). */
  freeze(ms: number): void { this.frozen = Math.max(this.frozen, ms / 1000); }

  private pick(step: number): string {
    const opts = CHAIN[step]!.filter(n => this.actions.has(n));
    const fresh = opts.filter(n => n !== this.lastPick[step]);
    const name = (fresh.length ? fresh : opts)[Math.floor(Math.random() * (fresh.length || opts.length))] ?? 'strike1';
    this.lastPick[step] = name;
    return name;
  }

  /** Pulse Strike: start the chain, or queue the next strike if pressed in the current strike's window. */
  strike(): string | null {
    const a = this.action;
    if (!a || a.step < 0) { const n = this.pick(0); this.play(n, 0); return n; }
    if (a.step < CHAIN.length - 1 && a.t > (TIMES[a.name]?.hit ?? 0.1) * 0.5) { a.queued = true; return null; }
    return null;
  }

  /** The strike playing now and its chain step (−1 when none). */
  strikeStep(): number { return this.action?.step ?? -1; }

  private weightsFor(speed: number): number[] {
    // idle at 0, walk 1.6, run 6, sprint 9.5: piecewise-linear weights between neighbours.
    const anchors = [0, 1.6, 6.0, 9.5];
    const out = [0, 0, 0, 0];
    if (speed <= 0) { out[0] = 1; return out; }
    if (speed >= 9.5) { out[3] = 1; return out; }
    for (let i = 0; i < 3; i++) {
      if (speed <= anchors[i + 1]!) {
        const t = (speed - anchors[i]!) / (anchors[i + 1]! - anchors[i]!);
        out[i] = 1 - t; out[i + 1] = t; return out;
      }
    }
    return out;
  }

  update(dt: number, inp: GraphInput): void {
    // ---- choose the state
    this.sinceJump += dt; this.landT += dt; this.dashT += dt;
    if (inp.grounded && !this.wasGrounded) this.landT = Math.min(this.landT, 0);
    this.wasGrounded = inp.grounded;

    // Hit-stop: the pose holds, everything else (physics, camera) carries on.
    if (this.frozen > 0) { this.frozen -= dt; this.mixer.update(0); return; }
    if (this.action) {
      const a = this.action;
      const dur = this.actions.get(a.name)!.getClip().duration;
      const hitT = TIMES[a.name]?.hit ?? null;
      a.t += dt;
      if (hitT !== null && !a.hitDone && a.t >= hitT && (a.step >= 0 || a.name === 'shockwave' || a.name === 'strike_round')) {
        a.hitDone = true;
        this.onStrikeHit?.({ name: a.name, step: a.step, heavy: !!TIMES[a.name]?.heavy, limb: TIMES[a.name]?.limb ?? null });
      }
      // The next strike of the chain starts once the current one has landed and begun to recover.
      if (a.step >= 0 && a.queued && a.hitDone && a.t >= Math.max((hitT ?? 0) + 0.08, dur * 0.5)) {
        const step = a.step + 1;
        this.play(this.pick(step), step);
      } else if (a.t >= dur) {
        this.action = null;
      }
    }

    let target: GraphState;
    if (inp.mode === 'vault') target = 'vault';
    else if (inp.mode === 'dash' || this.dashT < 0.08) target = 'dash';
    else if (this.action && inp.grounded) target = 'action';
    else if (!inp.grounded) target = inp.gliding ? 'glide' : 'air';
    else if (this.landT < 0.26 && (this.landHeavy || inp.speed < 2)) target = 'land';
    else target = 'locomotion';
    if (target !== 'action' && this.action && !inp.grounded) this.action = null;
    this.state = target;

    // ---- crossfade weights (linear, normalised)
    let sum = 0;
    for (const k of Object.keys(this.w) as GraphState[]) {
      const goal = k === target ? 1 : 0;
      const step = dt / FADE[target];
      this.w[k] = goal > this.w[k] ? Math.min(goal, this.w[k] + step) : Math.max(goal, this.w[k] - step);
      sum += this.w[k];
    }
    if (sum > 0) for (const k of Object.keys(this.w) as GraphState[]) this.w[k] /= sum;

    // ---- locomotion: shared phase by distance
    this.smoothSpeed += (inp.speed - this.smoothSpeed) * (1 - Math.exp(-dt / 0.08));
    const lw = this.weightsFor(inp.grounded ? this.smoothSpeed : 0);
    let strideW = 0, strideSum = 0;
    for (let i = 0; i < 3; i++) { strideSum += lw[i + 1]! * this.gaits[i]!.stride; strideW += lw[i + 1]!; }
    const before = this.phase;
    if (strideW > 1e-3 && inp.grounded) {
      const stride = strideSum / strideW;
      this.phase = (this.phase + (inp.speed * dt) / stride) % 1;
      if (this.w.locomotion > 0.5 && strideW > 0.3) {
        if (before > this.phase) this.onFootstep?.('L', inp.speed);
        else if (before < 0.5 && this.phase >= 0.5) this.onFootstep?.('R', inp.speed);
      }
    }
    this.idleT += dt;
    // In a fight the idle is the guard stance (crossfaded over a third of a second).
    this.combatW += ((inp.combat ? 1 : 0) - this.combatW) * (1 - Math.exp(-dt / 0.3));
    const guard = this.actions.has('combat_idle') ? this.combatW : 0;
    this.set('idle', this.w.locomotion * lw[0]! * (1 - guard), this.idleT);
    this.set('combat_idle', this.w.locomotion * lw[0]! * guard, this.idleT);
    for (let i = 0; i < 3; i++) {
      const g = this.gaits[i]!;
      this.set(g.name, this.w.locomotion * lw[i + 1]!, this.phase * g.action.getClip().duration);
    }

    // ---- air: jump_start for 0.12 s after a jump, then the loop
    this.airT += dt;
    const js = this.sinceJump < 0.12 ? 1 : Math.max(0, 1 - (this.sinceJump - 0.12) / 0.1);
    this.set('jump_start', this.w.air * js, Math.min(this.sinceJump, 0.12));
    this.set('jump_loop', this.w.air * (1 - js), this.airT);
    this.set('land', this.w.land, Math.min(this.landT, 0.3));
    this.set('dash', this.w.dash, Math.min(this.dashT, 0.3));
    this.set('vault', this.w.vault, inp.vaultProgress * (this.clipDur('vault')));
    this.glideT += dt;
    this.set('glide', this.w.glide, this.glideT);
    const cur = this.action?.name;
    if (this.extra && this.extra !== cur) { this.set(this.extra, 0, 0); this.extra = null; }
    if (cur && !ONE_SHOTS.has(cur)) { this.set(cur, this.w.action, this.action!.t); this.extra = cur; }   // a looped clip played once (talk)
    for (const name of ONE_SHOTS) {
      const on = this.action?.name === name;
      const prevA = this.actions.get(name);
      if (!prevA) continue;
      if (on) this.set(name, this.w.action, this.action!.t);
      else this.set(name, 0, prevA.time);
    }
    this.mixer.update(0);
  }

  private clipDur(name: string): number { return this.actions.get(name)?.getClip().duration ?? 1; }

  private set(name: string, weight: number, time: number): void {
    const a = this.actions.get(name);
    if (!a) return;
    a.enabled = weight > 1e-4;
    a.setEffectiveWeight(weight);
    const d = a.getClip().duration;
    a.time = a.loop === THREE.LoopRepeat && !ONE_SHOTS.has(name) && !(this.action?.name === name) && name !== 'jump_start' && name !== 'land' && name !== 'dash' && name !== 'vault'
      ? ((time % d) + d) % d
      : Math.max(0, Math.min(d - 1e-4, time));
  }

  /** Debug: current weights for the dev overlay. */
  weights(): Record<GraphState, number> { return { ...this.w }; }

  dispose(): void { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()); }
}
