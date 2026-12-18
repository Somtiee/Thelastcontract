// EncounterDirector: runs waves from data. For a scripted encounter we gate the arena with a visual "resonance
// barrier" (a translucent cylinder) and release it on a win. The barrier is cosmetic — the ArenaLeash in each enemy
// does the actual clamping.

import * as THREE from 'three';
import { events } from '../core/Events';
import { Enemy, type EnemyKind, type Faction } from './Enemy';
import type { Combat } from './Combat';
import type { Spot } from '../world/Level';

export interface WaveSpawn { kind: EnemyKind; faction?: Faction; at: string | [number, number, number] }
export interface Wave { id?: string; spawns: WaveSpawn[]; delayAfter?: number }
export interface Encounter {
  id: string;
  arena: string;          // point id, centre of the arena
  radius: number;
  waves: Wave[];
  winCondition?: 'clearAll';
  timeLimitSec?: number;
}

export class EncounterDirector {
  readonly root = new THREE.Group();
  private barrier: THREE.Mesh | null = null;
  private active: Encounter | null = null;
  private centre = new THREE.Vector3();
  private waveIdx = 0;
  private waveDelay = 0;
  private running = false;
  private time = 0;
  private resolveCurrent: ((win: boolean) => void) | null = null;

  constructor(private combat: Combat, private points: Record<string, Spot>) {
    this.root.name = 'encounters';
  }

  /** Start an encounter; resolves `true` when cleared, `false` on timeout or defeat. */
  start(enc: Encounter): Promise<boolean> {
    this.stop();
    const centre = this.points[enc.arena]?.pos;
    if (!centre) throw new Error(`EncounterDirector: no point '${enc.arena}'`);
    this.active = enc;
    this.centre.copy(centre);
    this.waveIdx = 0; this.waveDelay = 0; this.running = true; this.time = 0;
    this.makeBarrier(enc.radius);
    this.spawnWave(enc.waves[0]!);
    events.emit('encounter:start', { id: enc.id, arena: enc.arena });
    return new Promise<boolean>(res => { this.resolveCurrent = res; });
  }

  stop(): void {
    if (this.resolveCurrent) { this.resolveCurrent(false); this.resolveCurrent = null; }
    this.active = null; this.running = false;
    if (this.barrier) { this.barrier.removeFromParent(); (this.barrier.geometry as THREE.BufferGeometry).dispose(); (this.barrier.material as THREE.Material).dispose(); this.barrier = null; }
  }

  private makeBarrier(radius: number): void {
    const geo = new THREE.CylinderGeometry(radius, radius, 12, 48, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.barrier = new THREE.Mesh(geo, mat);
    this.barrier.position.set(this.centre.x, this.centre.y + 6, this.centre.z);
    this.root.add(this.barrier);
  }

  private resolveAt(target: WaveSpawn['at']): THREE.Vector3 {
    if (typeof target === 'string') {
      const s = this.points[target];
      if (!s) throw new Error(`EncounterDirector: no point '${target}'`);
      return s.pos.clone();
    }
    return new THREE.Vector3(...target);
  }

  private spawnWave(w: Wave): void {
    for (const sp of w.spawns) {
      const at = this.resolveAt(sp.at);
      const faction: Faction = sp.faction ?? (sp.kind === 'hound' ? 'hound' : 'warden');
      const e = new Enemy({
        id: `${this.active!.id}.w${this.waveIdx}.${sp.kind}.${Math.floor(at.x)}_${Math.floor(at.z)}`,
        kind: sp.kind,
        faction,
        position: at,
        arena: { centre: this.centre.clone(), radius: this.active!.radius + 2 },
        getTarget: () => this.combat.getPlayerTarget(),
        getFoes: self => this.combat.getFoesOf(self),
        onDamage: () => { /* HUD listens to 'hit:land' instead */ },
        onProjectile: (origin, dir, owner) => { this.combat.beams.spawn(origin, dir, owner); },
        onMeleeOnEnemy: (targetId, damage, source) => this.combat.damageEnemyById(targetId, damage, source)
      });
      this.combat.addEnemy(e);
      this.root.add(e.root);
    }
    this.waveDelay = w.delayAfter ?? 0.0;
  }

  update(dt: number): void {
    if (!this.running || !this.active) return;
    this.time += dt;
    // Pulse the barrier
    if (this.barrier) {
      const m = this.barrier.material as THREE.MeshBasicMaterial;
      m.opacity = 0.05 + 0.04 * Math.sin(this.time * 6);
    }
    // Any enemies still alive from the current wave?
    const anyAlive = this.combat.enemies.some(e => e.id.startsWith(`${this.active!.id}.`) && e.alive);
    if (!anyAlive) {
      if (this.waveDelay > 0) { this.waveDelay -= dt; return; }
      this.waveIdx++;
      const next = this.active.waves[this.waveIdx];
      if (next) {
        this.spawnWave(next);
      } else {
        this.running = false;
        this.resolveCurrent?.(true); this.resolveCurrent = null;
        events.emit('encounter:end', { id: this.active.id, win: true });
        if (this.barrier) { this.barrier.removeFromParent(); (this.barrier.geometry as THREE.BufferGeometry).dispose(); (this.barrier.material as THREE.Material).dispose(); this.barrier = null; }
        this.active = null;
      }
    } else if (this.active.timeLimitSec && this.time > this.active.timeLimitSec) {
      this.running = false;
      this.resolveCurrent?.(false); this.resolveCurrent = null;
      events.emit('encounter:end', { id: this.active.id, win: false });
    }
  }

  dispose(): void {
    this.stop();
    this.root.removeFromParent();
  }
}

