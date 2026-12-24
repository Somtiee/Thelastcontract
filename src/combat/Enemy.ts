// Enemy: a machine with a readable state machine. Every enemy exposes `capsule` (centre, radius, half-height) for
// hit tests, a `telegraph` on 0..1 that the HUD and SFX read, and a `die()` callback.
// A hit freezes the body for the hit-stop (it shudders in place), then knocks it back along the blow with a recoil
// tilt that springs back. A kill throws the body: frames and hounds topple over backwards and slide, drones drop
// and spin into the ground; then they sink away.
//
// Kinds (bible §8.3):
//   • warden-drone: hovers and strafes; procedure beam, 0.6 s tell, 3 hits.
//   • warden-frame: a melee combo with a glowing windup, 6 hits.
//   • hound:        the Frame rig recoloured red with crude rewiring; faster lunges, 5 hits.
//   • warden-sentinel: shield phases broken by Shockwave (cut-line: shielded Frame).

import * as THREE from 'three';
import { events } from '../core/Events';

const _tq = new THREE.Quaternion();

export type EnemyKind = 'warden-drone' | 'warden-frame' | 'hound' | 'warden-sentinel' | 'mara-duel';
export type Faction = 'warden' | 'hound' | 'player' | 'duel';

/** Aggression matrix: who will enemy A attack? Set `hostile(a,b)=true` for C003's three-way skirmish. */
export class AggressionMatrix {
  private hostile = new Map<string, boolean>();
  private key(a: Faction, b: Faction): string { return a < b ? `${a}|${b}` : `${b}|${a}`; }
  set(a: Faction, b: Faction, hostile: boolean): void { this.hostile.set(this.key(a, b), hostile); }
  isHostile(a: Faction, b: Faction): boolean {
    if (a === b) return false;
    if (a === 'player' || b === 'player') return true;
    return this.hostile.get(this.key(a, b)) ?? false;
  }
}

export interface Capsule { centre: THREE.Vector3; radius: number; half: number }

export interface EnemyHitTarget { id: string; faction: Faction; capsule: Capsule }

export interface EnemyParams {
  id: string;
  kind: EnemyKind;
  faction: Faction;
  position: THREE.Vector3;
  home?: THREE.Vector3;
  arena?: { centre: THREE.Vector3; radius: number };
  getTarget: () => EnemyHitTarget | null;
  getFoes: (self: Enemy) => EnemyHitTarget[];
  onDamage: (e: Enemy, dmg: number) => void;
  onProjectile?: (origin: THREE.Vector3, dir: THREE.Vector3, owner: Enemy) => void;
  /** Called when a melee strike frame fires at a non-player target; the Combat module looks up the Enemy by id
   *  and calls `hurt` on it, which keeps Enemy agnostic of Combat. */
  onMeleeOnEnemy?: (targetId: string, damage: number, source: Faction) => void;
}

/** Meshy models (batch city1) for the drone and the walking frame, set once they load (Play does this after
 *  control is handed over). Until then, and if a load fails, the procedural shapes below are used. */
const MODELS: { drone?: THREE.Object3D; walker?: THREE.Object3D } = {};
export function setEnemyModels(m: { drone?: THREE.Object3D; walker?: THREE.Object3D }): void { Object.assign(MODELS, m); }

function fitModel(src: THREE.Object3D, size: number, mode: 'centre' | 'base'): THREE.Object3D {
  const obj = src.clone(true);
  const box = new THREE.Box3().setFromObject(obj);
  const sz = box.getSize(new THREE.Vector3());
  const k = (mode === 'centre' ? Math.max(sz.x, sz.z) : sz.y) || 1;
  obj.scale.multiplyScalar(size / k);
  box.setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.set(-c.x, mode === 'centre' ? -c.y : -box.min.y, -c.z);
  obj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.userData.noCollide = true; } });
  const wrap = new THREE.Group(); wrap.name = 'meshy-body'; wrap.add(obj);
  return wrap;
}

/** Procedural enemy model: a sphere for drones, a stack of boxes for frames/hounds. Zero textures; we lean on
 *  vertex colours and emissive rings so the look stays inside LOOK.md. */
export function buildEnemyMesh(kind: EnemyKind): { root: THREE.Group; height: number; ring: THREE.Mesh | null } {
  const root = new THREE.Group();
  root.name = kind;
  if (kind === 'mara-duel') {
    // Mara looks like a humanoid with a visible Resonance harness-field shell around her. Hits must land on the
    // shell, never on her body — Duel.ts tags projectiles and the strike probe to hit the shell collider only.
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.6, metalness: 0.1 }));
    body.position.y = 1.0; body.castShadow = true; body.name = 'body';
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9a785e, roughness: 0.6 }));
    head.position.y = 1.9; head.name = 'body-head';
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffb547, emissive: 0xffb547, emissiveIntensity: 1.4, transparent: true, opacity: 0.32, depthWrite: false }));
    shell.position.y = 1.1; shell.name = 'harness-field';
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.02, 6, 32), new THREE.MeshStandardMaterial({ color: 0xffb547, emissive: 0xffb547, emissiveIntensity: 2.6 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 1.1; rim.name = 'harness-rim';
    root.add(body, head, shell, rim);
    return { root, height: 2.0, ring: shell };
  }
  if (kind === 'warden-drone') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.6, metalness: 0.4 }));
    body.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 24), new THREE.MeshStandardMaterial({ color: 0x4fa8ff, emissive: 0x4fa8ff, emissiveIntensity: 2.2 }));
    ring.rotation.x = Math.PI / 2;
    root.add(body, ring);
    if (MODELS.drone) { body.visible = false; ring.scale.setScalar(1.15); root.add(fitModel(MODELS.drone, 1.15, 'centre')); }
    return { root, height: 0.9, ring };
  }
  const matBody = new THREE.MeshStandardMaterial({ color: kind === 'hound' ? 0x3a0f0f : 0x242a36, roughness: 0.75, metalness: 0.3 });
  const matFace = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.2, metalness: 0.95 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.5), matBody);
  torso.position.y = 1.1; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.42), matBody);
  head.position.y = 1.85;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), matFace);
  face.position.set(0, 1.86, 0.212);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), matBody);
  armL.position.set(-0.48, 1.05, 0);
  const armR = armL.clone();
  armR.position.x = 0.48;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.0, 0.28), matBody);
  legL.position.set(-0.19, 0.5, 0);
  const legR = legL.clone(); legR.position.x = 0.19;
  const windup = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.02, 0.24), new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff5a2a, emissiveIntensity: 0.0 }));
  windup.position.copy(armR.position);
  windup.name = 'windup';
  root.add(torso, head, face, armL, armR, legL, legR, windup);
  if (MODELS.walker) {
    for (const part of [torso, head, face, armL, armR, legL, legR]) part.visible = false;
    root.add(fitModel(MODELS.walker, kind === 'warden-sentinel' ? 3.0 : 2.4, 'base'));
    windup.scale.set(0.5, 0.6, 0.5);
  }
  return { root, height: 2.2, ring: windup };
}

type Phase = 'idle' | 'approach' | 'telegraph' | 'strike' | 'hurt' | 'die';

export class Enemy {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly faction: Faction;
  readonly root: THREE.Group;
  readonly height: number;
  private telegraphMesh: THREE.Mesh | null;
  position: THREE.Vector3;
  private home: THREE.Vector3;
  private arena: { centre: THREE.Vector3; radius: number } | null;
  hp: number;
  readonly maxHp: number;
  private phase: Phase = 'idle';
  private phaseT = 0;
  private cool = 0;
  /** 0..1, 1 = fire frame. The HUD and SFX read this. */
  telegraph = 0;
  private getTarget: EnemyParams['getTarget'];
  private getFoes: EnemyParams['getFoes'];
  private onDamageCb: EnemyParams['onDamage'];
  private onProjectile: EnemyParams['onProjectile'];
  private onMeleeOnEnemy: EnemyParams['onMeleeOnEnemy'];
  private pickedFoeId: string | null = null;
  private dieT = 0;
  private strikeFired = false;
  private frozen = 0;
  private readonly knockVel = new THREE.Vector3();
  private recoil = 0;
  private recoilV = 0;
  private spin = 0;
  private fallAxis = new THREE.Vector3(1, 0, 0);
  private groundY = 0;
  private toppled = 0;

  constructor(p: EnemyParams) {
    this.id = p.id;
    this.kind = p.kind;
    this.faction = p.faction;
    const { root, height, ring } = buildEnemyMesh(p.kind);
    this.root = root;
    this.height = height;
    this.telegraphMesh = ring;
    this.position = p.position.clone();
    this.home = (p.home ?? p.position).clone();
    this.arena = p.arena ?? null;
    this.root.position.copy(this.position);
    // Health on the same scale as every damage number (Pulse Strike 8 / 10 / 14, a beam 18): a drone takes about three
    // strikes, a Frame about six, a Hound five, a Sentinel ten, Mara's shell twelve (bible §8.3). (Before Dec 2026 these
    // were hit counts against damage in tens, so every strike killed outright.)
    const hpByKind: Record<EnemyKind, number> = { 'warden-drone': 26, 'warden-frame': 60, 'hound': 50, 'warden-sentinel': 100, 'mara-duel': 120 };
    this.hp = this.maxHp = hpByKind[p.kind];
    this.getTarget = p.getTarget;
    this.getFoes = p.getFoes;
    this.onDamageCb = p.onDamage;
    this.onProjectile = p.onProjectile;
    this.onMeleeOnEnemy = p.onMeleeOnEnemy;
  }

  get capsule(): Capsule {
    return { centre: this.position.clone().add(new THREE.Vector3(0, this.height * 0.5, 0)), radius: this.kind === 'warden-drone' ? 0.5 : 0.5, half: this.height * 0.5 };
  }

  get alive(): boolean { return this.phase !== 'die' && this.hp > 0; }
  get dying(): boolean { return this.phase === 'die'; }

  /** Pick a foe: the player if hostile, else the closest hostile machine. */
  private pickFoe(): EnemyHitTarget | null {
    const foes = this.getFoes(this);
    let best: EnemyHitTarget | null = null, bd = Infinity;
    for (const f of foes) {
      const d = f.capsule.centre.distanceToSquared(this.position);
      if (d < bd) { bd = d; best = f; }
    }
    const p = this.getTarget();
    if (p) {
      const dp = p.capsule.centre.distanceToSquared(this.position);
      if (dp < bd || !best) return p;
    }
    return best;
  }

  /** Hold still for the hit-stop (`ms`). */
  freeze(ms: number): void { this.frozen = Math.max(this.frozen, ms / 1000); }

  /** Knock back along `dir` (horizontal) at `power` m/s, with a recoil tilt; heavy blows lift drones. */
  knock(dir: THREE.Vector3, power: number, heavy: boolean): void {
    if (this.kind === 'mara-duel') power *= 0.3;
    this.knockVel.set(dir.x, 0, dir.z).normalize().multiplyScalar(power);
    this.recoilV += heavy ? 9 : 5.5;
    if (this.kind === 'warden-drone') this.spin += heavy ? 14 : 7;
    this.fallAxis.set(dir.z, 0, -dir.x).normalize();   // topple away from the blow
  }

  /** Apply damage. `source` is the faction of the attacker; it attributes the kill. */
  hurt(dmg: number, source: Faction = 'player'): void {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.onDamageCb(this, dmg);
    // Mara's duel: every hit lands on her visible Resonance harness-field shell, never on her body (bible §5.8).
    // She yields at 50 % integrity rather than dying.
    if (this.kind === 'mara-duel') {
      events.emit('duel:hit', { target: 'field', damage: dmg, hp: this.hp, max: this.maxHp });
      if (this.hp <= this.maxHp * 0.5) {
        this.hp = 0;
        this.phase = 'die'; this.dieT = 0;
        events.emit('duel:yield', { at: [this.position.x, this.position.y + this.height * 0.5, this.position.z] });
        events.emit('enemy:defeated', { kind: this.kind, at: [this.position.x, this.position.y + this.height * 0.5, this.position.z] });
        return;
      }
      this.phase = 'hurt'; this.phaseT = 0; this.cool = 0.15;
      void source;
      return;
    }
    events.emit('hit:land', { who: this.id, kind: 'enemy', damage: dmg, at: [this.position.x, this.position.y + this.height * 0.5, this.position.z], by: source });
    if (this.hp <= 0) {
      this.phase = 'die'; this.dieT = 0;
      events.emit('enemy:defeated', { kind: this.kind, at: [this.position.x, this.position.y + this.height * 0.5, this.position.z] });
      void source;
    } else {
      this.phase = 'hurt'; this.phaseT = 0; this.cool = 0.15;
    }
  }

  update(dt: number): void {
    if (this.phase === 'die') { this.updateDeath(dt); return; }
    // Hit-stop: shudder in place.
    if (this.frozen > 0) {
      this.frozen -= dt;
      this.root.position.set(this.position.x + (Math.random() - 0.5) * 0.06, this.position.y + (Math.random() - 0.5) * 0.03, this.position.z + (Math.random() - 0.5) * 0.06);
      return;
    }
    // Knockback slides and decays; the recoil tilt springs back.
    if (this.knockVel.lengthSq() > 1e-4) {
      this.position.addScaledVector(this.knockVel, dt);
      this.knockVel.multiplyScalar(Math.exp(-dt * 7));
    }
    this.recoilV += (-this.recoil * 90 - this.recoilV * 11) * dt;
    this.recoil += this.recoilV * dt;
    this.spin *= Math.exp(-dt * 4);
    this.phaseT += dt;
    if (this.cool > 0) this.cool -= dt;
    if (this.phase === 'hurt' && this.phaseT > 0.12) this.phase = 'approach';

    const foe = this.pickFoe();
    if (!foe) { this.telegraph = 0; this.setTelegraphVisual(); this.pickedFoeId = null; return; }
    this.pickedFoeId = foe.id;
    const fp = foe.capsule.centre.clone(); fp.y = this.position.y;
    const toFoe = fp.clone().sub(this.position);
    const dist = toFoe.length();
    toFoe.normalize();
    this.root.lookAt(this.position.x + toFoe.x, this.position.y + this.height * 0.5, this.position.z + toFoe.z);

    const speed = this.kind === 'warden-drone' ? 2.6 : this.kind === 'hound' ? 4.6 : 3.0;
    const attackRange = this.kind === 'warden-drone' ? 10 : this.kind === 'hound' ? 1.6 : 1.5;
    const tell = this.kind === 'warden-drone' ? 0.6 : this.kind === 'hound' ? 0.35 : 0.5;
    const strikeDur = this.kind === 'warden-drone' ? 0.15 : 0.35;

    if (this.phase === 'approach' || this.phase === 'idle') {
      this.telegraph = 0;
      const stopDist = this.kind === 'warden-drone' ? 7 : 1.2;
      if (this.arena) {
        const away = this.position.clone().sub(this.arena.centre);
        const r = away.length();
        if (r > this.arena.radius) this.position.addScaledVector(away.normalize(), -dt * 2);
      }
      if (dist > stopDist) this.position.addScaledVector(toFoe, speed * dt);
      if (dist < attackRange && this.cool <= 0) {
        this.phase = 'telegraph'; this.phaseT = 0; this.strikeFired = false;
      }
    } else if (this.phase === 'telegraph') {
      this.telegraph = Math.min(1, this.phaseT / tell);
      if (this.phaseT >= tell) {
        this.phase = 'strike'; this.phaseT = 0; this.strikeFired = false;
      }
    } else if (this.phase === 'strike') {
      this.telegraph = 1 - this.phaseT / strikeDur;
      if (!this.strikeFired) {
        this.strikeFired = true;
        if (this.kind === 'warden-drone' && this.onProjectile) {
          const origin = this.position.clone().add(new THREE.Vector3(0, this.height * 0.5, 0));
          this.onProjectile(origin, toFoe.clone(), this);
        } else {
          const dmg = this.kind === 'hound' ? 14 : 18;
          if (this.pickedFoeId && this.pickedFoeId !== 'player') {
            // enemy-vs-enemy strike: Combat applies the damage via the callback.
            this.onMeleeOnEnemy?.(this.pickedFoeId, dmg, this.faction);
          } else {
            // melee vs player: Combat.playerMelee resolves it on hit:land{kind:'player'}.
            events.emit('hit:land', { who: this.id, kind: 'player', damage: dmg, at: [fp.x, fp.y, fp.z] });
          }
        }
      }
      if (this.phaseT >= strikeDur) {
        this.phase = 'approach';
        this.cool = this.kind === 'warden-drone' ? 1.6 : this.kind === 'hound' ? 0.8 : 1.3;
      }
    }

    this.root.position.copy(this.position);
    if (Math.abs(this.recoil) > 1e-3) this.root.rotateX(-this.recoil * 0.5);
    if (Math.abs(this.spin) > 0.05) this.root.rotateY(this.spin * 0.05);
    this.setTelegraphVisual();
  }

  /** A thrown body: topple (or drop) along the last blow, slide, then sink into the ground and go. */
  private updateDeath(dt: number): void {
    if (this.dieT === 0) this.groundY = this.position.y;
    this.dieT += dt;
    if (this.frozen > 0) { this.frozen -= dt; return; }
    this.position.addScaledVector(this.knockVel, dt);
    this.knockVel.multiplyScalar(Math.exp(-dt * 3.5));
    const k = Math.min(1, this.dieT / 0.55);
    const ease = 1 - (1 - k) * (1 - k);
    this.root.position.copy(this.position);
    if (this.kind === 'warden-drone') {
      // Drop to the deck and keep spinning, then roll still.
      const fall = Math.min(1, this.dieT / 0.45);
      this.root.position.y = this.groundY - Math.min(this.groundY - 0.35, 0.9) * fall * fall;
      this.root.rotation.y += dt * (14 * (1 - k) + 1);
      this.root.rotation.z = ease * 1.2;
    } else {
      // Topple about the feet, away from the blow, to flat on the ground.
      const target = ease * (Math.PI / 2) * 0.96;
      this.root.quaternion.premultiply(_tq.setFromAxisAngle(this.fallAxis, target - this.toppled));
      this.toppled = target;
    }
    // Sink and shrink over the last half-second.
    const sink = Math.max(0, (this.dieT - 1.2) / 0.5);
    if (sink > 0) { this.root.position.y -= sink * 0.6; this.root.scale.setScalar(Math.max(0.001, 1 - sink)); }
  }

  private setTelegraphVisual(): void {
    const m = this.telegraphMesh?.material as THREE.MeshStandardMaterial | undefined;
    if (!m) return;
    m.emissiveIntensity = 0.3 + this.telegraph * 3.0;
  }

  get removable(): boolean { return this.phase === 'die' && this.dieT >= 1.7; }

  dispose(): void {
    this.root.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mat = m.material as THREE.Material;
        mat.dispose();
      }
    });
  }
}
