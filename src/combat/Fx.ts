// Pooled combat VFX: sparks, hit flashes, resonance rings. One allocation at warm-up; every hit after that reuses
// slots. Kept here so Prompt 10's audio can read the `fx:*` events for layered SFX.
// Impact pass (Dec 2026): sparks are hot streaks aligned to their flight and thrown away from the blow; each impact
// adds a white-hot flash and an expanding shock disc (camera-facing sprites), and one pooled point light that is
// always in the scene (so the light count, and the shaders, never change) flashes on the surroundings.

import * as THREE from 'three';
import { events } from '../core/Events';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

/** A soft radial texture made from data (no canvas): `ring` draws a thin bright annulus instead of a disc. */
function radialTexture(ring: boolean): THREE.DataTexture {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
    const a = ring ? Math.max(0, 1 - Math.abs(r - 0.82) / 0.14) ** 2 : Math.max(0, 1 - r) ** 2.2;
    const i = (y * n + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(d, n, n); t.needsUpdate = true;
  return t;
}

interface FlashSlot { sprite: THREE.Sprite; life: number; max: number; size: number; grow: number }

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
  private flashes: FlashSlot[] = [];
  private flashIdx = 0;
  /** The one impact light (always present; intensity 0 at rest). */
  readonly light = new THREE.PointLight(0xdff4ff, 0, 9, 2);
  private lightLife = 1;

  constructor(sparkCount = 256, ringCount = 24) {
    this.root.name = 'fx';
    this.root.add(this.light);
    const disc = radialTexture(false), ringTex = radialTexture(true);
    for (let i = 0; i < 12; i++) {
      const ring = i % 2 === 1;
      const m = new THREE.SpriteMaterial({ map: ring ? ringTex : disc, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !ring, toneMapped: false });
      const sp = new THREE.Sprite(m); sp.visible = false; sp.renderOrder = 10;
      this.root.add(sp);
      this.flashes.push({ sprite: sp, life: 1, max: 1, size: 1, grow: 0 });
    }
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.34);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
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
    // A streak: thin, stretched along its flight by its speed.
    const sp = s.velocity.length();
    _s.set(scale, scale, scale * Math.min(2.2, 0.4 + sp * 0.12));
    if (sp > 1e-3) _q.setFromUnitVectors(FWD, _v.copy(s.velocity).divideScalar(sp)); else _q.identity();
    _m.compose(_v.copy(s.position), _q, _s);
    this.sparks.setMatrixAt(i, _m);
    this.sparks.setColorAt(i, s.color);
  }

  private setRingMatrix(i: number, scale: number): void {
    const s = this.ringData[i]!;
    _s.set(scale, scale, scale);
    _q.setFromAxisAngle(UP, 0);
    _m.compose(_v.copy(s.position), _q, _s);
    this.rings.setMatrixAt(i, _m);
  }

  /** Spawn N sparks around `at`, with a random cone; with `dir`, thrown mostly along it (away from the blow).
   *  No allocation after warm-up. */
  sparkBurst(at: THREE.Vector3, count = 10, color = 0xcfefff, dir?: THREE.Vector3): void {
    const col = new THREE.Color(color).multiplyScalar(2.2);   // HDR: the bloom pass catches them
    const hot = new THREE.Color(0xfff2d0).multiplyScalar(3);
    for (let k = 0; k < count; k++) {
      const i = this.sparkIdx;
      this.sparkIdx = (this.sparkIdx + 1) % this.sparkData.length;
      const s = this.sparkData[i]!;
      s.position.copy(at);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI - Math.PI / 2;
      const sp = 4 + Math.random() * 6;
      s.velocity.set(Math.cos(th) * Math.cos(ph) * sp, Math.sin(ph) * sp + 2.2, Math.sin(th) * Math.cos(ph) * sp);
      if (dir) s.velocity.multiplyScalar(0.55).addScaledVector(dir, sp * (0.7 + Math.random() * 0.6));
      s.life = 0; s.max = 0.25 + Math.random() * 0.35; s.color.copy(k % 3 === 0 ? hot : col);
    }
    events.emit('fx:spark', { at: [at.x, at.y, at.z], count });
  }

  /** An impact: a white-hot flash, an expanding shock disc and a light flash at `at`. */
  impact(at: THREE.Vector3, normal: THREE.Vector3, heavy: boolean): void {
    const flash = (ring: boolean, size: number, grow: number, max: number, color: number) => {
      // Rings sit on odd slots, discs on even ones.
      let i = this.flashIdx;
      for (let n = 0; n < this.flashes.length; n++) { const j = (this.flashIdx + n) % this.flashes.length; if ((j % 2 === 1) === ring) { i = j; break; } }
      this.flashIdx = (i + 1) % this.flashes.length;
      const f = this.flashes[i]!;
      f.sprite.position.copy(at).addScaledVector(normal, 0.08);
      (f.sprite.material as THREE.SpriteMaterial).color.set(color).multiplyScalar(ring ? 1.6 : 3);
      f.sprite.visible = true; f.life = 0; f.max = max; f.size = size; f.grow = grow;
    };
    flash(false, heavy ? 1.5 : 0.95, heavy ? 2.5 : 1.6, heavy ? 0.16 : 0.1, 0xffffff);
    flash(true, heavy ? 0.6 : 0.4, heavy ? 9 : 5.5, heavy ? 0.32 : 0.22, 0xbfe6ff);
    if (heavy) flash(false, 2.4, 1.2, 0.22, 0x9fd4ff);
    this.light.position.copy(at).addScaledVector(normal, 0.4);
    this.light.intensity = heavy ? 26 : 14;
    this.lightLife = 0;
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
      this.setSparkMatrix(i, k);
    }
    sm.opacity = anySpark ? 1.0 : 0.0;
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;

    for (const f of this.flashes) {
      if (!f.sprite.visible) continue;
      f.life += dt;
      const k = f.life / f.max;
      if (k >= 1) { f.sprite.visible = false; continue; }
      f.sprite.scale.setScalar(f.size * (1 + f.grow * k));
      (f.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k);
    }
    if (this.lightLife < 1) {
      this.lightLife = Math.min(1, this.lightLife + dt / 0.14);
      this.light.intensity *= this.lightLife >= 1 ? 0 : Math.exp(-dt * 22);
    }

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
    for (const f of this.flashes) { const m = f.sprite.material as THREE.SpriteMaterial; m.map?.dispose(); m.dispose(); }
  }
}

