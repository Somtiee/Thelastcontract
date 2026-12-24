// Warden procedure beam: a slow, readable glowing streak the Aegis parry can reflect. We keep the beams on a small
// pool and let `Combat.update` resolve hits against the player (or, for a reflected beam, against enemies).

import * as THREE from 'three';
import type { Enemy } from './Enemy';

const UP = new THREE.Vector3(0, 1, 0);

export interface Beam {
  position: THREE.Vector3;
  direction: THREE.Vector3;
  speed: number;
  life: number;
  max: number;
  damage: number;
  owner: Enemy;
  reflected: boolean;
  mesh: THREE.Mesh;
}

export class BeamPool {
  readonly root = new THREE.Group();
  private pool: Beam[] = [];
  private shared: THREE.CylinderGeometry;
  private mat: THREE.MeshBasicMaterial;

  constructor(size = 16) {
    this.root.name = 'beams';
    this.shared = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8);
    this.shared.rotateX(Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < size; i++) {
      const m = new THREE.Mesh(this.shared, this.mat);
      m.visible = false;
      m.frustumCulled = false;
      this.root.add(m);
      this.pool.push({ position: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, 1), speed: 18, life: 0, max: 0, damage: 0, owner: null as unknown as Enemy, reflected: false, mesh: m });
    }
  }

  /** Fire a beam; returns the Beam so tests can inspect it. */
  spawn(origin: THREE.Vector3, direction: THREE.Vector3, owner: Enemy, damage = 18, speed = 18): Beam {
    const dir = direction.clone(); dir.y = 0; dir.normalize();
    let b = this.pool.find(x => x.life >= x.max);
    if (!b) b = this.pool[0]!;
    b.position.copy(origin); b.position.y = origin.y;
    b.direction.copy(dir);
    b.speed = speed;
    b.damage = damage;
    b.life = 0;
    b.max = 1.6;
    b.owner = owner;
    b.reflected = false;
    b.mesh.visible = true;
    return b;
  }

  reflect(b: Beam): void {
    b.direction.multiplyScalar(-1);
    b.reflected = true;
    b.speed *= 1.6;
    b.damage = 14;  // a reflected beam breaks a drone in 2 hits
    b.max = Math.max(b.max, b.life + 0.9);
  }

  update(dt: number): void {
    let any = false;
    for (const b of this.pool) {
      if (b.life >= b.max) { b.mesh.visible = false; continue; }
      b.life += dt;
      b.position.addScaledVector(b.direction, b.speed * dt);
      b.mesh.position.copy(b.position);
      b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.direction);
      // length scale along Z
      b.mesh.scale.set(1, 1, 1 + b.life * 2);
      b.mesh.visible = true;
      any = true;
    }
    this.mat.opacity = any ? 0.95 : 0.0;
    void UP;
  }

  active(): Beam[] { return this.pool.filter(b => b.life < b.max); }

  /** Retire every beam in flight (a re-sync). */
  clear(): void { for (const b of this.pool) { b.life = b.max; b.mesh.visible = false; } }

  dispose(): void {
    this.shared.dispose();
    this.mat.dispose();
  }
}
