// Player combat state: Integrity (100, regenerates after 4 s quiet), Resonance meter (0..100, spent on Shockwave 35
// and Overdrive 50), Aegis parry window (0.2 s / 0.35 s on Story), Pulse Strike 3-hit combo with light lock-assist,
// hitstop 60 ms, enemy 3-frame flash and camera shake 0.15 (setting). All CPU-only; the FX pool draws the sparks and
// rings, Prompt 10 plays the sounds hooked via events.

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
  hitstopMs: 60,
  flashFrames: 3,
  cameraShake: 0.15
};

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
  removeEnemy(e: Enemy): void { const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1); }

  /** Player press: Aegis — opens a parry window; any beam reaching the player in that window is reflected, and
   *  any melee strike resolving in it is staggered. Returns `true` so Play can lock the animation. */
  parry(): boolean {
    this.parryUntil = this.time + this.parryWindow();
    this.pendingParryAt = this.time;
    return true;
  }

  /** Player press: Pulse Strike. Chain-locked by `STRIKE_HIT`; here we schedule the resolution at the chain's hit
   *  frame. For the simple CPU test we resolve on press. */
  strike(): boolean {
    if (this.strikeCooldown > 0) return false;
    this.strikeChainT = 0.5;
    this.strikeCount = (this.strikeCount + 1);
    const idx = Math.min(2, (this.strikeCount - 1) % 3);
    const dmg = COMBAT.strikeDamage[idx]!;
    this.strikeCooldown = COMBAT.strikeCooldown * (this.overdrive ? 1 / COMBAT.overdriveStrikeScale : 1);
    this.resolveStrike(dmg);
    return true;
  }

  /** Player press: Shockwave. Uses the Resonance meter; a ring from Wraith's chest knocks every enemy in radius back
   *  and stuns them briefly. */
  shockwave(): boolean {
    if (this.resonance < COMBAT.shockwaveCost) return false;
    this.resonance -= COMBAT.shockwaveCost;
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
    const at = this.controller.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
    this.fx.ring(at, 0x8fd0ff, 0.6);
    let knocked = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dp = e.position.clone().sub(this.controller.pos);
      const d = dp.length();
      if (d > COMBAT.shockwaveRadius || d < 0.01) continue;
      dp.y = 0; dp.multiplyScalar(COMBAT.shockwaveKnock / Math.max(1, d));
      e.position.addScaledVector(dp.normalize(), 1.5);
      e.hurt(2, 'player');
      knocked++;
    }
    events.emit('hit:shockwave', { at: [at.x, at.y, at.z], count: knocked });
    return true;
  }

  /** Player press: Overdrive (Resonance III). Doubled strike speed + auto-parry for 6 s. */
  overdriveActivate(): boolean {
    if (!hasAbility('resonance3') || this.overdrive || this.resonance < COMBAT.overdriveCost) return false;
    this.resonance -= COMBAT.overdriveCost;
    events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
    this.overdriveUntil = this.time + COMBAT.overdriveDur;
    return true;
  }

  private resolveStrike(dmg: number): void {
    const origin = this.controller.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const forward = new THREE.Vector3(Math.sin(this.controller.yaw), 0, Math.cos(this.controller.yaw));
    let hit: Enemy | null = null; let bd = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const to = e.position.clone().sub(this.controller.pos); to.y = 0;
      const d = to.length();
      if (d > COMBAT.strikeRange) continue;
      const dot = to.normalize().dot(forward);
      if (dot < Math.cos(COMBAT.strikeArc)) continue;
      if (d < bd) { bd = d; hit = e; }
    }
    if (hit) {
      hit.hurt(dmg, 'player');
      this.flashEnemies.set(hit, COMBAT.flashFrames);
      this.resonance = Math.min(COMBAT.resonanceMax, this.resonance + COMBAT.hitResonanceGain);
      events.emit('player:resonance', { value: this.resonance, max: COMBAT.resonanceMax });
      this.hitstopMs = COMBAT.hitstopMs;
      this.shakeMs = 120; this.shakeAmp = COMBAT.cameraShake;
      this.fx.sparkBurst(hit.position.clone().add(new THREE.Vector3(0, hit.height * 0.6, 0)), 8, hit.kind === 'hound' ? 0xff6a3a : 0xcfefff);
      void origin;
    }
  }

  /** Called by `Play.step` once per fixed tick. Advances cooldowns, drives enemies, resolves projectile and melee
   *  hits on the player, regenerates Integrity when quiet. */
  update(dt: number): void {
    this.time += dt;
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
            this.takeDamage(b.damage);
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

    this.fx.update(dt);

    // Reap removable enemies.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i]!.removable) {
        const e = this.enemies[i]!; e.root.removeFromParent(); e.dispose(); this.enemies.splice(i, 1);
      }
    }
    void this.graph; void this.wraith;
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
    const dmg = settings.get().difficulty === 'story' ? damage * 0.5 : damage;
    this.takeDamage(dmg);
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
