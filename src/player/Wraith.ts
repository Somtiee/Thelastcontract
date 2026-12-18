// Wraith's body: the GLB from tools/fit-meshy-wraith.mjs (one skinned mesh, three primitives = three draw calls: the
// textured body, the emissive harness and the visor), the animation graph, coat panels on springs, and the visor that
// slides down in combat. The code-built fallback from tools/build-wraith.mjs loads the same way.

import * as THREE from 'three';
import { loadGltf } from '../render/Assets';
import { AnimationGraph, type GraphInput } from './AnimationGraph';

export const WRAITH_URL = 'assets/models/wraith.glb';

/** Exact critically damped spring step (cannot ring or explode at any dt). */
function spring(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  const y = x - target;
  const e = Math.exp(-omega * dt);
  const ny = (y + (v + omega * y) * dt) * e;
  const nv = (v - omega * (v + omega * y) * dt) * e;
  return [ny + target, nv];
}

const _e = new THREE.Euler();

interface CoatPanel { bone: THREE.Bone; side: 1 | -1; front: boolean; x: number; vx: number; z: number; vz: number }

export class Wraith {
  readonly root = new THREE.Group();
  readonly graph: AnimationGraph;
  readonly bones = new Map<string, THREE.Bone>();
  /** The primary (body) primitive. */
  readonly mesh: THREE.SkinnedMesh;
  /** All primitives of the one glTF mesh (body, coat, harness): one draw call each, one shared skeleton. */
  readonly meshes: THREE.SkinnedMesh[] = [];
  private coat: CoatPanel[] = [];
  private visor: THREE.Bone | null = null;
  private visorDown = false;
  private visorT = 0;   // 0 up .. 1 down
  /** The visor's rest offset (down) and how it moves when raised; per model, from the Visor node's glTF extras. */
  private visorRest = new THREE.Vector3();
  private visorUp = { rotX: -1.05, offset: [0, 0.012, -0.012] as [number, number, number] };

  private constructor(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.name = 'Wraith';
    this.root.add(scene);
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone);
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) this.meshes.push(o as THREE.SkinnedMesh);
    });
    if (!this.meshes.length) throw new Error('wraith.glb has no skinned mesh');
    this.mesh = this.meshes[0]!;
    for (const m of this.meshes) {
      m.frustumCulled = false;   // one hero character; animated bounds are not worth a recompute each frame
      m.castShadow = true;
      m.receiveShadow = true;
      // Harness glow: keep it HDR so bloom (when the post stack lands) catches only it.
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.vertexColors = !!m.geometry.getAttribute('color');   // the code-built figure is vertex-coloured; Meshy is textured
      if (mat.name === 'WraithHarness') { mat.toneMapped = false; mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 2.2); m.castShadow = false; }
      if (mat.name === 'WraithCoat') { mat.envMapIntensity = 0.6; }
    }
    this.graph = new AnimationGraph(scene, clips);
    for (const [name, side, front] of [['CoatFL', 1, true], ['CoatFR', -1, true], ['CoatBL', 1, false], ['CoatBR', -1, false]] as const) {
      const bone = this.bones.get(name);
      if (bone) this.coat.push({ bone, side, front, x: 0, vx: 0, z: 0, vz: 0 });
    }
    this.visor = this.bones.get('Visor') ?? null;
    if (this.visor) {
      this.visorRest.copy(this.visor.position);
      const up = this.visor.userData.visorUp as { rotX?: number; offset?: [number, number, number] } | undefined;
      if (up?.rotX !== undefined) this.visorUp.rotX = up.rotX;
      if (up?.offset) this.visorUp.offset = up.offset;
    }
    this.applyVisor();
  }

  static async load(renderer: THREE.WebGLRenderer): Promise<Wraith> {
    const gltf = await loadGltf(renderer, WRAITH_URL);
    // A fresh copy per load (the cache shares parsed data); SkeletonUtils is not needed for a single instance.
    return new Wraith(gltf.scene, gltf.animations);
  }

  /** Slide the half-mask visor down (combat) or up. */
  setVisor(down: boolean): void { this.visorDown = down; }

  private applyVisor(): void {
    if (!this.visor) return;
    const t = this.visorT * this.visorT * (3 - 2 * this.visorT);
    // Up: tilted onto the forehead. Down: over the eyes (the rest pose of the model).
    const k = 1 - t, o = this.visorUp.offset;
    this.visor.rotation.set(this.visorUp.rotX * k, 0, 0);
    this.visor.position.set(this.visorRest.x + o[0] * k, this.visorRest.y + o[1] * k, this.visorRest.z + o[2] * k);
  }

  /** Advance animation and secondary motion by one simulation step. */
  update(dt: number, inp: GraphInput & { fallSpeed: number }): void {
    this.graph.update(dt, inp);
    this.visorT = Math.max(0, Math.min(1, this.visorT + (this.visorDown ? dt : -dt) / 0.2));
    this.applyVisor();
    // Coat: front panels follow a thigh swinging forward, back panels one swinging back; speed and falls lift the
    // back; gliding flares everything.
    const thigh = (n: string) => { const b = this.bones.get(n); return b ? _e.setFromQuaternion(b.quaternion, 'XYZ').x : 0; };
    const tl = thigh('LeftUpLeg'), tr = thigh('RightUpLeg');
    const speedK = Math.min(1, inp.speed / 9.5);
    const fall = Math.min(1, Math.max(0, inp.fallSpeed) / 12);
    const glide = inp.gliding ? 1 : 0;
    for (const p of this.coat) {
      const th = p.side > 0 ? tl : tr;
      let tx = p.front ? Math.min(0, th) * 0.9 - 0.04 * speedK : Math.max(0, th) * 0.8 + 0.28 * speedK + 0.45 * fall;
      let tz = p.side * (0.05 * speedK + 0.12 * fall);
      if (glide) { tx = p.front ? -0.45 : 0.95; tz = p.side * 0.38; }
      if (inp.mode === 'dash') { tx = p.front ? -0.1 : 0.7; }
      [p.x, p.vx] = spring(p.x, p.vx, tx, glide ? 9 : 16, dt);
      [p.z, p.vz] = spring(p.z, p.vz, tz, 12, dt);
      p.bone.rotation.set(p.x, 0, p.z);
    }
  }

  dispose(): void {
    this.graph.dispose();
    this.root.removeFromParent();
    for (const m of this.meshes) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
