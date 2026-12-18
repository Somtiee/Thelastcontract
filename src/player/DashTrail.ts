// The Phase Dash streak (bible §8.2): a white-blue ribbon at chest height that fades in 0.25 s. Additive, never
// fogged or tone-mapped to grey, and capped in width so it cannot fill the lens.

import * as THREE from 'three';

const N = 24;
const LIFE = 0.26;

export class DashTrail {
  readonly mesh: THREE.Mesh;
  private pts: { p: THREE.Vector3; age: number }[] = [];
  private geo = new THREE.BufferGeometry();
  private pos = new Float32Array(N * 2 * 3);
  private col = new Float32Array(N * 2 * 3);
  private emitting = 0;

  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  /** Emit for `seconds` (the dash plus a short tail). */
  burst(seconds: number): void { this.emitting = Math.max(this.emitting, seconds); }

  update(dt: number, chest: THREE.Vector3, camera: THREE.Camera): void {
    for (const p of this.pts) p.age += dt;
    this.pts = this.pts.filter(p => p.age < LIFE);
    if (this.emitting > 0) {
      this.emitting -= dt;
      this.pts.unshift({ p: chest.clone(), age: 0 });
      if (this.pts.length > N) this.pts.length = N;
    }
    this.mesh.visible = this.pts.length > 1;
    if (!this.mesh.visible) return;
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const side = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, this.pts.length - 1);
      const cur = this.pts[k]!;
      const nb = this.pts[Math.min(k + 1, this.pts.length - 1)]!.p;
      const pv = this.pts[Math.max(k - 1, 0)]!.p;
      tan.subVectors(pv, nb);
      if (tan.lengthSq() < 1e-8) tan.set(0, 0, 1);
      view.subVectors(camPos, cur.p).normalize();
      side.crossVectors(tan, view).normalize();
      const life = 1 - cur.age / LIFE;
      const along = 1 - k / Math.max(1, this.pts.length - 1);
      const w = 0.22 * life * (0.35 + 0.65 * along);
      for (const [j, s] of [[0, 1], [1, -1]] as const) {
        const o = (i * 2 + j) * 3;
        this.pos[o] = cur.p.x + side.x * w * s; this.pos[o + 1] = cur.p.y + side.y * w * s + (s > 0 ? 0.18 : -0.18) * life; this.pos[o + 2] = cur.p.z + side.z * w * s;
        const a = life * life * along;
        this.col[o] = 0.5 * a; this.col[o + 1] = 0.85 * a; this.col[o + 2] = 1.0 * a;
      }
    }
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.color!.needsUpdate = true;
  }

  dispose(): void { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
