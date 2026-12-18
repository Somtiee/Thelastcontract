// A speaking NPC on the shared humanoid rig (Prompt 07). The bodies are code-built by tools/build-npcs.mjs; the clips
// (idle, talk_idle1/2, gesture1/2) come from humanoid-clips.glb by bone name, so no NPC ever shows its bind pose.
// Every NPC uses the same two materials (a matte vertex-coloured body and an unlit vertex-coloured accent), so four
// NPCs on screen cost eight draw calls plus their shadows, and the shader programs are shared.

import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGltf } from '../render/Assets';

export const NPC_IDS = ['sera', 'lucien', 'ivo', 'rusk', 'mara', 'nera', 'tamsin', 'ledger', 'steward'] as const;
export type NpcId = typeof NPC_IDS[number];
export const npcUrl = (id: string) => `assets/models/npc-${id}.glb`;
const CLIPS_URL = 'assets/models/humanoid-clips.glb';

let shared: { body: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial } | null = null;
/** The two materials every NPC shares. */
export function npcMaterials(): { body: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial } {
  if (!shared) {
    shared = {
      body: new THREE.MeshStandardMaterial({ name: 'NpcBody', vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ name: 'NpcGlow', vertexColors: true, toneMapped: false })
    };
    shared.glow.color.setScalar(2.2);   // HDR accents (lamp pendant, eye ring, cane knob) for the bloom pass
  }
  return shared;
}

export class Npc {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  readonly meshes: THREE.SkinnedMesh[] = [];
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private talkIndex = 0;
  private head: THREE.Bone | null = null;
  talking = false;

  private constructor(readonly id: string, scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.name = `Npc:${id}`;
    this.root.userData.npc = this;
    this.root.add(scene);
    const mats = npcMaterials();
    scene.traverse(o => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        const old = m.material as THREE.Material;
        m.material = old.name === 'NpcGlow' ? mats.glow : mats.body;
        m.castShadow = old.name !== 'NpcGlow';
        m.receiveShadow = false;   // lit as a figure: the conversation key would otherwise land on whatever roof is above them
        m.frustumCulled = false;
        this.meshes.push(m);
      }
      if ((o as THREE.Bone).isBone && o.name === 'Head') this.head = o as THREE.Bone;
    });
    this.mixer = new THREE.AnimationMixer(scene);
    for (const c of clips) {
      if (!['idle', 'talk_idle1', 'talk_idle2', 'gesture1', 'gesture2'].includes(c.name)) continue;
      const a = this.mixer.clipAction(c);
      if (c.name.startsWith('gesture')) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
      this.actions.set(c.name, a);
    }
    this.mixer.addEventListener('finished', () => this.fadeTo(this.talking ? this.talkName() : 'idle', 0.3));
    this.fadeTo('idle', 0);
    // Start each NPC at a different phase so a crowd never breathes in unison.
    this.mixer.update(Math.random() * 2);
  }

  static async load(renderer: THREE.WebGLRenderer, id: string): Promise<Npc> {
    const [g, clips] = await Promise.all([loadGltf(renderer, npcUrl(id)), loadGltf(renderer, CLIPS_URL)]);
    return new Npc(id, cloneSkinned(g.scene), clips.animations);
  }

  private talkName(): string { return this.talkIndex % 2 ? 'talk_idle2' : 'talk_idle1'; }

  private fadeTo(name: string, seconds: number): void {
    const next = this.actions.get(name);
    if (!next || next === this.current) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.current && seconds > 0) this.current.crossFadeTo(next, seconds, false);
    else if (this.current) this.current.stop();
    this.current = next;
  }

  /** Talk idle while speaking (alternating the two clips line by line), plain idle otherwise. */
  setTalking(on: boolean): void {
    if (on) this.talkIndex++;
    this.talking = on;
    this.fadeTo(on ? this.talkName() : 'idle', 0.35);
  }

  gesture(): void { this.fadeTo(Math.random() < 0.5 ? 'gesture1' : 'gesture2', 0.2); }

  /** The clip currently playing (tests check it is never the bind pose). */
  clip(): string { return this.current?.getClip().name ?? 'none'; }

  placeAt(pos: THREE.Vector3, yaw: number): void { this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0); this.root.updateMatrixWorld(true); }

  /** World position of the head (the two-shot frames it). */
  headPosition(out = new THREE.Vector3()): THREE.Vector3 {
    if (this.head) return this.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.06, 0));
    return out.copy(this.root.position).add(new THREE.Vector3(0, 1.65, 0));
  }

  update(dt: number): void { this.mixer.update(dt); }

  dispose(): void {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
    // Geometry is shared with the loader cache (cloned skeletons share buffers); materials are shared by all NPCs.
  }
}
