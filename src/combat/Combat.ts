// Player combat state: Integrity (100, regenerates after 4 s quiet), Resonance meter (0..100, spent on Shockwave 35
// and Overdrive 50), Aegis parry window (0.2 s / 0.35 s on Story), Pulse Strike 3-hit combo.
// Impact (Dec 2026 feel pass): a press starts the swing and steps Wraith in toward the target; damage lands on the
// clip's contact frame (AnimationGraph.onStrikeHit), with hit-stop on Wraith and the target, knockback and a recoil
// on the enemy, a directional camera kick, an impact flash, sparks and a shock ring at the fist or foot, and a slow
// beat on the last kill of a fight. The Shockwave ring fires on the slam frame. Sounds hook `combat:*` events.

import * as THREE from 'three';
import { events } from '../core/Events';
import { narrative } from '../narrative/Store';
import { hasAbility } from '../player/Abilities';
import { Enemy, AggressionMatrix, type Faction, type EnemyHitTarget } from './Enemy';
import { BeamPool, type Beam } from './Projectile';
import { FxPool } from './Fx';
import type { Controller } from '../player/Controller';
import type { Wraith } from '../player/Wraith';
import type { AnimationGraph } from '../player/AnimationGraph';
import { settings } from '../core/Settings';

export const COMBAT = {
  integrityMax: 100,
  resonanceMax: 100,
  regenAfter: 4.0,
  regenPerSec: 20,
  strikeDamage: [8, 10, 14],
  strikeRange: 2.2,
  strikeArc: Math.PI / 2.4,
  strikeCooldown: 0.22,
  parryWindowStandard: 0.20,
  parryWindowStory: 0.35,
  parryResonanceGain: 20,
  hitResonanceGain: 6,
  shockwaveCost: 35,
  shockwaveRadius: 4.5,
  shockwaveKnock: 8,
  overdriveCost: 50,
  overdriveDur: 6.0,
  overdriveStrikeScale: 2.0,
  hitstopMs: 75,
  hitstopHeavyMs: 135,
  flashFrames: 4,
  cameraShake: 0.15,
  /** Step-in: a target within this range in front pulls Wraith to striking distance. */
  lungeRange: 3.6,
  lungeStop: 1.15,
  knock: 2.4,
  knockHeavy: 5.5
};

/** Where the strike connected (for effects): the target's chest, nudged toward Wraith. */
export interface Impact { at: THREE.Vector3; dir: THREE.Vector3; heavy: boolean; step: number; kill: boolean }

export class Combat {
  readonly fx = new FxPool();
  readonly beams = new BeamPool();
  readonly aggression = new AggressionMatrix();
  readonly enemies: Enemy[] = [];
  integrity = COMBAT.integrityMax;
  resonance = 0;
  hitstopMs = 0;
  shakeMs = 0;
  shakeAmp = 0;
  /** Direction of the last camera kick (world, horizontal): the camera is pushed along it. */
  readonly shakeDir = new THREE.Vector3();
  /** Slow-motion beat after the last enemy of a fight falls: for `slowLeft` game seconds the loop runs at `slowScale`. */
  slowLeft = 0;
  slowScale = 1;
  /** The time scale the loop should run at now (1 outside a slow beat). */
  timeScale(): number { return this.slowLeft > 0 ? this.slowScale : 1; }
  private pendingShockwave = false;
  /** Simulation time since the last damage event. */
  private sinceDamage = 10;
  private strikeCooldown = 0;
  private strikeCount = 0;
  private strikeChainT = 0;
  private parryUntil = 0;
  private overdriveUntil = 0;
  private time = 0;
  /** `t` of the next moment Aegis is pressed, so late strikes can still parry. */
  private pendingParryAt = -1;
  private flashEnemies = new Map<Enemy, number>();
  defeated = false;

  constructor(private controller: Controller, private wraith: Wraith, private graph: AnimationGraph) { }

  reset(): void {
    this.integrity = COMBAT.integrityMax;
    this.resonance = 0;
    this.overdriveUntil = 0;
    this.strikeChainT = 0;
    this.strikeCount = 0;
    this.strikeCooldown = 0;
    this.parryUntil = 0;
    this.defeated = false;
    events.emit('player:integrity', { value: this.integrity, max: COMBAT.integrityMax });
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
  }

  get overdrive(): boolean { return this.time < this.overdriveUntil; }

  parryWindow(): number {
    return settings.get().difficulty === 'story' ? COMBAT.parryWindowStory : COMBAT.parryWindowStandard;
  }

  addEnemy(e: Enemy): void { this.enemies.push(e); }
  /** Remove every enemy and beam: a lost fight is cleared before it restarts (it used to keep its survivors, so
   *  each re-sync added a fresh wave on top of the old one: 2, 4, then 6 drones on the Prologue rooftop). */
  clearEnemies(): void {
    for (const e of this.enemies) { e.root.removeFromParent(); e.dispose(); }
    this.enemies.length = 0;
    this.beams.clear();
  }

  /** Incoming damage scale set by the session (the Prologue's first fight is gentler); Story halves it again. */
  damageScale = 1;

  removeEnemy(e: Enemy): void { const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1); }

  /** Player press: Aegis — opens a parry window; any beam reaching the player in that window is reflected, and
   *  any melee strike resolving in it is staggered. Returns `true` so Play can lock the animation. */
  parry(): boolean {
    this.parryUntil = this.time + this.parryWindow();
    this.pendingParryAt = this.time;
    return true;
  }

  /** Player press: Pulse Strike. Starts the swing (the graph picks the clip) and steps in toward a target in front;
   *  the damage lands on the clip's contact frame through landStrike(). */
  strike(): boolean {
    if (this.strikeCooldown > 0) return false;
    this.strikeChainT = 0.9;
    this.strikeCount = (this.strikeCount + 1);
    this.strikeCooldown = COMBAT.strikeCooldown * (this.overdrive ? 1 / COMBAT.overdriveStrikeScale : 1);
    const t = this.findTarget(COMBAT.lungeRange, Math.PI / 2.2);
    if (t) {
      const to = t.position.clone().sub(this.controller.pos); to.y = 0;
      const d = to.length();
      const yaw = Math.atan2(to.x, to.z);
      this.controller.lunge(to, Math.max(0, Math.min(1.6, d - COMBAT.lungeStop)), 0.1, yaw);
    }
    return true;
  }

  /** The nearest live enemy within `range` whose bearing is within `arc` of Wraith's facing (or of the camera's). */
  private findTarget(range: number, arc: number): Enemy | null {
    const forward = new THREE.Vector3(Math.sin(this.controller.yaw), 0, Math.cos(this.controller.yaw));
    let hit: Enemy | null = null; let best = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const to = e.position.clone().sub(this.controller.pos); to.y = 0;
      const d = to.length();
      if (d > range) continue;
      const dot = d < 0.01 ? 1 : to.normalize().dot(forward);
      if (dot < Math.cos(arc)) continue;
      const score = d * (1.6 - dot);   // prefer what is ahead over what is merely close
      if (score < best) { best = score; hit = e; }
    }
    return hit;
  }

  /** The contact frame of a strike clip (or the slam frame of the shockwave), from AnimationGraph.onStrikeHit. */
  landStrike(name: string, step: number, heavy: boolean): void {
    if (name === 'shockwave') { this.releaseShockwave(); return; }
    const base = COMBAT.strikeDamage[Math.max(0, Math.min(2, step))]!;
    this.resolveStrike(Math.round(base * (heavy ? 1.15 : 1)), step, heavy);
  }

  /** Player press: Shockwave. Spends the Resonance at once; the ring fires on the slam frame of the clip
   *  (releaseShockwave), so a Shockwave pressed with no animation graph attached resolves in the same tick. */
  shockwave(): boolean {
    if (this.resonance < COMBAT.shockwaveCost) return false;
    this.resonance -= COMBAT.shockwaveCost;
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
    this.pendingShockwave = true;
    this.pendingShockwaveAt = this.time;
    return true;
  }
  private pendingShockwaveAt = 0;

  /** The Shockwave lands: a ring from Wraith's feet knocks every enemy in radius back and staggers them. */
  releaseShockwave(): void {
    if (!this.pendingShockwave) return;
    this.pendingShockwave = false;
    const at = this.controller.pos.clone().add(new THREE.Vector3(0, 0.15, 0));
    this.fx.ring(at, 0x8fd0ff, 0.7);
    this.fx.ring(at.clone().setY(at.y + 0.9), 0xcfefff, 0.45);
    this.fx.impact(at.clone().setY(at.y + 0.3), new THREE.Vector3(0, 1, 0), true);
    this.hitstopMs = COMBAT.hitstopHeavyMs;
    this.graph.freeze(COMBAT.hitstopHeavyMs * 0.6);
    this.shakeMs = 320; this.shakeAmp = COMBAT.cameraShake * 3.2; this.shakeDir.set(0, -1, 0);
    let knocked = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dp = e.position.clone().sub(this.controller.pos);
      const d = dp.length();
      if (d > COMBAT.shockwaveRadius || d < 0.01) continue;
      dp.y = 0;
      e.knock(dp.normalize(), COMBAT.knockHeavy * 1.2, true);
      e.hurt(12, 'player');
      e.freeze(COMBAT.hitstopHeavyMs);
      knocked++;
    }
    events.emit('hit:shockwave', { at: [at.x, at.y, at.z], count: knocked });
  }

  /** Player press: Overdrive (Resonance III). Doubled strike speed + auto-parry for 6 s. */
  overdriveActivate(): boolean {
    if (!hasAbility('resonance3') || this.overdrive || this.resonance < COMBAT.overdriveCost) return false;
    this.resonance -= COMBAT.overdriveCost;
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
    this.overdriveUntil = this.time + COMBAT.overdriveDur;
    return true;
  }

  private resolveStrike(dmg: number, step: number, heavy: boolean): void {
    const hit = this.findTarget(COMBAT.strikeRange, COMBAT.strikeArc);
    if (!hit) { events.emit('combat:whiff', { step, heavy }); return; }
    const dir = hit.position.clone().sub(this.controller.pos); dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(Math.sin(this.controller.yaw), 0, Math.cos(this.controller.yaw));
    dir.normalize();
    const wasAlive = hit.alive;
    hit.hurt(dmg, 'player');
    const kill = wasAlive && !hit.alive;
    hit.knock(dir, heavy || kill ? COMBAT.knockHeavy : COMBAT.knock, heavy || kill);
    this.flashEnemies.set(hit, COMBAT.flashFrames);
    this.resonance = Math.min(COMBAT.resonanceMax, this.resonance + COMBAT.hitResonanceGain);
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
    // Hit-stop: longer on the finisher and on a kill. Both bodies hold; the camera kicks along the blow.
    const stop = heavy || kill ? COMBAT.hitstopHeavyMs : COMBAT.hitstopMs + step * 12;
    this.hitstopMs = stop;
    hit.freeze(stop);
    this.graph.freeze(stop);
    this.shakeMs = heavy || kill ? 260 : 150;
    this.shakeAmp = COMBAT.cameraShake * (heavy || kill ? 2.6 : 1.4);
    this.shakeDir.copy(dir);
    const at = hit.position.clone().add(new THREE.Vector3(0, hit.height * 0.62, 0)).addScaledVector(dir, -0.25);
    this.fx.impact(at, dir.clone().negate(), heavy || kill);
    this.fx.sparkBurst(at, heavy ? 22 : 12, hit.kind === 'hound' ? 0xff6a3a : 0xcfefff, dir);
    events.emit('combat:impact', { at: [at.x, at.y, at.z], step, heavy, kill, kind: hit.kind });
    // The last enemy of a fight falls in a short slow beat.
    if (kill && !this.enemies.some(e => e.alive)) { this.slowLeft = 0.18; this.slowScale = 0.3; }
  }

  /** Called by `Play.step` once per fixed tick. Advances cooldowns, drives enemies, resolves projectile and melee
   *  hits on the player, regenerates Integrity when quiet. */
  update(dt: number): void {
    this.time += dt;
    // A Shockwave whose slam frame never came (no clip played, or it was cut off) still lands.
    if (this.pendingShockwave && this.time - this.pendingShockwaveAt > 0.45) this.releaseShockwave();
    if (this.strikeCooldown > 0) this.strikeCooldown -= dt;
    if (this.strikeChainT > 0) { this.strikeChainT -= dt; if (this.strikeChainT <= 0) this.strikeCount = 0; }
    this.sinceDamage += dt;
    if (this.sinceDamage > COMBAT.regenAfter && this.integrity < COMBAT.integrityMax) {
      this.integrity = Math.min(COMBAT.integrityMax, this.integrity + COMBAT.regenPerSec * dt);
      events.emit('player:integrity', { value: this.integrity, max: COMBAT.integrityMax });
    }

    for (const e of this.enemies) e.update(dt);
    this.beams.update(dt);

    // Beams vs player (or, if reflected, vs enemies).
    const playerCapsule = this.playerCapsule();
    for (const b of this.beams.active()) {
      const targetAt = b.reflected ? this.nearestEnemy(b.position) : null;
      if (b.reflected) {
        if (targetAt && b.position.distanceTo(targetAt.position.clone().add(new THREE.Vector3(0, targetAt.height * 0.5, 0))) < 0.9) {
          targetAt.hurt(b.damage, 'player');
          this.fx.sparkBurst(targetAt.position.clone().add(new THREE.Vector3(0, targetAt.height * 0.6, 0)), 6, 0x8fd0ff);
          b.life = b.max;
        }
      } else {
        const dp = b.position.clone().sub(playerCapsule.centre); dp.y = 0;
        if (dp.length() < 0.7) {
          if (this.overdrive || this.time <= this.parryUntil) {
            this.beams.reflect(b);
            events.emit('hit:parry', { who: b.owner.id });
            this.resonance = Math.min(COMBAT.resonanceMax, this.resonance + COMBAT.parryResonanceGain);
            events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
          } else {
            this.takeDamage(this.scaled(b.damage));   // beams scale like blows (they used to skip Story's halving)
            b.life = b.max;
          }
        }
      }
    }

    // Melee enemies striking the player while in range on the exact strike frame are resolved by Enemy itself
    // emitting 'hit:land' with kind='player'; we listen and apply.

    // Flash decay
    if (this.flashEnemies.size) {
      for (const [e, left] of this.flashEnemies) {
        const n = left - 1;
        if (n <= 0) { this.flashEnemies.delete(e); this.enemyFlash(e, false); } else { this.flashEnemies.set(e, n); this.enemyFlash(e, true); }
      }
    }

    if (this.hitstopMs > 0) this.hitstopMs = Math.max(0, this.hitstopMs - dt * 1000);
    if (this.shakeMs > 0) this.shakeMs = Math.max(0, this.shakeMs - dt * 1000);
    if (this.slowLeft > 0) this.slowLeft = Math.max(0, this.slowLeft - dt);

    this.fx.update(dt);

    // Reap removable enemies.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i]!.removable) {
        const e = this.enemies[i]!; e.root.removeFromParent(); e.dispose(); this.enemies.splice(i, 1);
      }
    }
    void this.wraith;
  }

  private enemyFlash(e: Enemy, on: boolean): void {
    e.root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat || !mat.emissive) return;
      if (on) { (mat as THREE.MeshStandardMaterial & { _origEI?: number })._origEI ??= mat.emissiveIntensity; mat.emissiveIntensity = 3.5; }
      else { const o2 = mat as THREE.MeshStandardMaterial & { _origEI?: number }; if (o2._origEI !== undefined) mat.emissiveIntensity = o2._origEI; }
    });
  }

  private nearestEnemy(from: THREE.Vector3): Enemy | null {
    let best: Enemy | null = null, bd = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = e.position.distanceToSquared(from);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private playerCapsule() {
    return { centre: this.controller.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), radius: 0.4, half: 0.9 };
  }

  /** Public hook for the hit event the Enemy emits when its melee strike frame fires at the player's position. */
  playerMelee(damage: number): void {
    if (this.time <= this.parryUntil || this.overdrive) {
      events.emit('hit:parry', { who: 'player' });
      this.resonance = Math.min(COMBAT.resonanceMax, this.resonance + COMBAT.parryResonanceGain);
      events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
      return;
    }
    this.takeDamage(this.scaled(damage));
  }

  /** Incoming damage after difficulty (Story halves it) and the session's scale. */
  private scaled(damage: number): number {
    return (settings.get().difficulty === 'story' ? damage * 0.5 : damage) * this.damageScale;
  }

  /** Public helper for capture hooks and tests. */
  takeDamage(dmg: number): void {
    this.integrity = Math.max(0, this.integrity - dmg);
    this.sinceDamage = 0;
    events.emit('player:integrity', { value: this.integrity, max: COMBAT.integrityMax });
    events.emit('player:hit', { source: 'enemy', damage: dmg });
    this.shakeMs = 180; this.shakeAmp = COMBAT.cameraShake;
    if (this.integrity <= 0 && !this.defeated) { this.defeated = true; events.emit('player:defeat', { at: this.time }); }
  }

  /** Public helper so an Enemy's melee strike can damage another Enemy by id (aggression matrix). */
  damageEnemyById(id: string, dmg: number, source: Faction): void {
    const t = this.enemies.find(e => e.id === id);
    if (!t) return;
    t.hurt(dmg, source);
  }

  /** Test / capture helper: add n to the Resonance meter. */
  giveResonance(n: number): void {
    this.resonance = Math.max(0, Math.min(COMBAT.resonanceMax, this.resonance + n));
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
  }

  /** Target info another enemy (or capture hook) needs to call Enemy.pickFoe. */
  getPlayerTarget(): EnemyHitTarget {
    return { id: 'player', faction: 'player' as Faction, capsule: this.playerCapsule() };
  }

  getFoesOf(self: Enemy): EnemyHitTarget[] {
    const list: EnemyHitTarget[] = [];
    for (const e of this.enemies) {
      if (e === self || !e.alive) continue;
      if (this.aggression.isHostile(self.faction, e.faction)) {
        list.push({ id: e.id, faction: e.faction, capsule: e.capsule });
      }
    }
    return list;
  }

  dispose(): void {
    for (const e of this.enemies) { e.root.removeFromParent(); e.dispose(); }
    this.enemies.length = 0;
    this.fx.dispose();
    this.beams.dispose();
  }
}
