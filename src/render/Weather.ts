// Camera-following rain. One InstancedMesh of 2k–8k vertical streaks within a cylinder around the camera; indices
// wrap when a streak passes the ground plane. Costs ≤1 ms on medium (measured on SwiftShader as relative; real GPU
// in Prompt 11). API: new Rain(quality); each frame rain.update(dt, camera); rain.dispose() frees the geometry.
//
// Also exports a tick() for the kit's light-cone group so the cones get a very cheap scrolling-noise opacity jitter.

import * as THREE from 'three';

export type RainQuality = 'low' | 'medium' | 'high';

export class Rain {
  readonly mesh: THREE.InstancedMesh;
  private radius = 24;
  private tall = 18;
  private count: number;
  private speeds: Float32Array;
  private offsets: Float32Array;
  private _m = new THREE.Matrix4();
  private _p = new THREE.Vector3();
  private _q = new THREE.Quaternion();
  private _s = new THREE.Vector3();
  /** Rooms with a ceiling: streaks inside them are hidden (set by Play from Level.interiors). */
  interiors: THREE.Box3[] = [];
  /** 0..1: the share of streaks that fall (the Underline sits under the Glass slab: drips, not rain). */
  density = 1;

  constructor(quality: RainQuality = 'medium') {
    this.count = { low: 2000, medium: 5000, high: 8000 }[quality];
    const streak = new THREE.PlaneGeometry(0.02, 0.4);
    streak.rotateY(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xb6c7d6, transparent: true, opacity: 0.35, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(streak, mat, this.count);
    this.mesh.userData.noCollide = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.speeds = new Float32Array(this.count);
    this.offsets = new Float32Array(this.count * 3);
    let seed = 1;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < this.count; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * this.radius;
      this.offsets[i * 3] = Math.cos(a) * r;
      this.offsets[i * 3 + 1] = rnd() * this.tall - this.tall / 2;
      this.offsets[i * 3 + 2] = Math.sin(a) * r;
      this.speeds[i] = 14 + rnd() * 10;
    }
  }

  update(dt: number, camera: THREE.Camera): void {
    const cp = camera.getWorldPosition(this._p.clone());
    const off = this.offsets, spd = this.speeds;
    for (let i = 0; i < this.count; i++) {
      const ox = off[i * 3]!, oz = off[i * 3 + 2]!;
      let oy = off[i * 3 + 1]! - spd[i]! * dt;
      if (oy < -this.tall / 2) oy += this.tall;
      off[i * 3 + 1] = oy;
      this._p.set(cp.x + ox, cp.y + oy, cp.z + oz);
      this._q.identity();
      let k = i < this.count * this.density ? 1 : 0;
      if (k) for (let b = 0; b < this.interiors.length; b++) if (this.interiors[b]!.containsPoint(this._p)) { k = 0; break; }
      this._s.set(k, k, k);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}

/** Jitter the opacity of a lightCones group so it reads as haze. */
export function tickCones(group: THREE.Group | null | undefined, t: number): void {
  if (!group) return;
  for (let i = 0; i < group.children.length; i++) {
    const m = (group.children[i] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const base = 0.16;
    m.opacity = base * (0.9 + 0.1 * Math.sin(t * 2.3 + i * 0.7));
  }
}
