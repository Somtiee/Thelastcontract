// Pooled combat VFX: sparks, hit flashes, resonance rings. One allocation at warm-up; every hit after that reuses
// slots. Kept here so Prompt 10's audio can read the `fx:*` events for layered SFX.

import * as THREE from 'three';
import { events } from '../core/Events';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

interface SparkSlot { position: THREE.Vector3; velocity: THREE.Vector3; life: number; max: number; color: THREE.Color }
interface RingSlot { position: THREE.Vector3; life: number; max: number; color: THREE.Color }

export class FxPool {
  readonly root = new THREE.Group();
  private sparks: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  private sparkData: SparkSlot[] = [];
  private ringData: RingSlot[] = [];
  private sparkIdx = 0;
  private ringIdx = 0;

  constructor(sparkCount = 256, ringCount = 24) {
    this.root.name = 'fx';
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.18);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparks.count = sparkCount;
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
    for (let i = 0; i < sparkCount; i++) {
      this.sparkData.push({ position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, max: 0.5, color: new THREE.Color(0xcfefff) });
      this.setSparkMatrix(i, 0);
    }
    const ringGeo = new THREE.RingGeometry(0.3, 0.4, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.rings = new THREE.InstancedMesh(ringGeo, ringMat, ringCount);
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.count = ringCount;
    this.rings.frustumCulled = false;
    this.root.add(this.rings);
    for (let i = 0; i < ringCount; i++) {
      this.ringData.push({ position: new THREE.Vector3(), life: 0, max: 0.5, color: new THREE.Color(0x8fd0ff) });
      this.setRingMatrix(i, 0);
    }
  }

  private setSparkMatrix(i: number, scale: number): void {
    const s = this.sparkData[i]!;
    _s.set(scale, scale, scale);
    _m.compose(_v.copy(s.position), _q.identity(), _s);
    this.sparks.setMatrixAt(i, _m);
  }

  private setRingMatrix(i: number, scale: number): void {
    const s = this.ringData[i]!;
    _s.set(scale, scale, scale);
    _q.setFromAxisAngle(UP, 0);
    _m.compose(_v.copy(s.position), _q, _s);
    this.rings.setMatrixAt(i, _m);
  }

  /** Spawn N sparks around `at`, with a random cone. No allocation after warm-up. */
  sparkBurst(at: THREE.Vector3, count = 10, color = 0xcfefff): void {
    const col = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.sparkIdx;
      this.sparkIdx = (this.sparkIdx + 1) % this.sparkData.length;
      const s = this.sparkData[i]!;
      s.position.copy(at);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI - Math.PI / 2;
      const sp = 3 + Math.random() * 4;
      s.velocity.set(Math.cos(th) * Math.cos(ph) * sp, Math.sin(ph) * sp + 1.8, Math.sin(th) * Math.cos(ph) * sp);
      s.life = 0; s.max = 0.35 + Math.random() * 0.25; s.color.copy(col);
    }
    events.emit('fx:spark', { at: [at.x, at.y, at.z], count });
  }

  /** A single radial resonance ring at Wraith's chest. */
  ring(at: THREE.Vector3, color = 0x8fd0ff, max = 0.5): void {
    const i = this.ringIdx; this.ringIdx = (this.ringIdx + 1) % this.ringData.length;
    const r = this.ringData[i]!;
    r.position.copy(at); r.life = 0; r.max = max; r.color.set(color);
    events.emit('fx:ring', { at: [at.x, at.y, at.z] });
  }

  update(dt: number): void {
    const sm = this.sparks.material as THREE.MeshBasicMaterial;
    const rm = this.rings.material as THREE.MeshBasicMaterial;
    let anySpark = false, anyRing = false;
    for (let i = 0; i < this.sparkData.length; i++) {
      const s = this.sparkData[i]!;
      if (s.life >= s.max) { _s.set(0, 0, 0); _m.compose(_v.copy(s.position), _q.identity(), _s); this.sparks.setMatrixAt(i, _m); continue; }
      anySpark = true;
      s.life += dt;
      s.velocity.y -= 12 * dt;
      s.position.addScaledVector(s.velocity, dt);
      const k = 1 - s.life / s.max;
      _s.set(k, k, k);
      _m.compose(_v.copy(s.position), _q.identity(), _s);
      this.sparks.setMatrixAt(i, _m);
    }
    sm.opacity = anySpark ? 1.0 : 0.0;
    this.sparks.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.ringData.length; i++) {
      const r = this.ringData[i]!;
      if (r.life >= r.max) continue;
      anyRing = true;
      r.life += dt;
      const k = r.life / r.max;
      const scale = 0.6 + k * 6;
      this.setRingMatrix(i, scale);
    }
    rm.opacity = anyRing ? 0.8 : 0.0;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    (this.sparks.geometry as THREE.BufferGeometry).dispose();
    (this.sparks.material as THREE.Material).dispose();
    (this.rings.geometry as THREE.BufferGeometry).dispose();
    (this.rings.material as THREE.Material).dispose();
  }
}

