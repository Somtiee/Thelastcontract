// A speaking NPC on the shared humanoid rig (Prompt 07). The bodies are code-built by tools/build-npcs.mjs; the clips
// (idle, talk and gesture clips, retargeted Meshy library motion) come from humanoid-clips.glb by bone name, so no NPC
// ever shows its bind pose. Each character has their own manner (MANNER).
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

  /** Body language per character (bible §7.2 voice direction, read as movement): the idle they stand in, the clips
   *  they talk with (cycled line by line), and the gestures they reach for. Clips are Meshy library motion. */
  private static readonly MANNER: Record<string, { idle: string; talk: string[]; gesture: string[] }> = {
    sera:    { idle: 'npc_idle', talk: ['talk_idle2', 'talk_idle1'], gesture: ['gesture2', 'gesture1'] },          // crisp, quick bursts
    lucien:  { idle: 'idle', talk: ['talk_idle1', 'talk_passionate', 'talk_idle1'], gesture: ['gesture1'] },        // warm, slow, open hands
    ivo:     { idle: 'npc_idle', talk: ['talk_passionate', 'talk_idle2', 'talk_passionate'], gesture: ['gesture2', 'gesture1'] },   // very fast
    rusk:    { idle: 'listen', talk: ['talk_idle1', 'listen'], gesture: ['gesture1'] },                              // flat, measured
    mara:    { idle: 'idle', talk: ['talk_angry', 'talk_idle2'], gesture: ['gesture2'] },                             // gravel, short clauses
    nera:    { idle: 'npc_idle', talk: ['talk_idle1', 'talk_passionate', 'talk_idle2'], gesture: ['gesture1', 'gesture2'] },
    tamsin:  { idle: 'listen', talk: ['talk_idle2', 'talk_idle1'], gesture: ['gesture1'] },
    ledger:  { idle: 'idle', talk: ['talk_idle1'], gesture: ['gesture1'] },
    steward: { idle: 'idle', talk: ['talk_idle2'], gesture: ['gesture2'] }
  };
  private manner: { idle: string; talk: string[]; gesture: string[] };

  private constructor(readonly id: string, scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.name = `Npc:${id}`;
    this.root.userData.npc = this;
    this.root.add(scene);
    const mats = npcMaterials();
    scene.traverse(o => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        const old = m.material as THREE.MeshStandardMaterial;
        // A Meshy body keeps its own textured material (tuned for the night key); a code-built figure is vertex colour.
        if (old.map) { old.envMapIntensity = 0.6; old.side = THREE.FrontSide; }
        else m.material = old.name === 'NpcGlow' ? mats.glow : mats.body;
        m.castShadow = old.name !== 'NpcGlow';
        m.receiveShadow = false;   // lit as a figure: the conversation key would otherwise land on whatever roof is above them
        m.frustumCulled = false;
        this.meshes.push(m);
      }
      if ((o as THREE.Bone).isBone && o.name === 'Head') this.head = o as THREE.Bone;
    });
    this.mixer = new THREE.AnimationMixer(scene);
    const m = Npc.MANNER[id] ?? { idle: 'idle', talk: ['talk_idle1', 'talk_idle2'], gesture: ['gesture1', 'gesture2'] };
    const have = new Set(clips.map(c => c.name));
    const ok = (n: string) => have.has(n);
    this.manner = {
      idle: ok(m.idle) ? m.idle : 'idle',
      talk: m.talk.filter(ok).length ? m.talk.filter(ok) : ['talk_idle1', 'talk_idle2'],
      gesture: m.gesture.filter(ok).length ? m.gesture.filter(ok) : ['gesture1', 'gesture2']
    };
    const wanted = new Set(['idle', this.manner.idle, ...this.manner.talk, ...this.manner.gesture]);
    for (const c of clips) {
      if (!wanted.has(c.name)) continue;
      const a = this.mixer.clipAction(c);
      if (c.name.startsWith('gesture')) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
      this.actions.set(c.name, a);
    }
    this.mixer.addEventListener('finished', () => this.fadeTo(this.talking ? this.talkName() : this.manner.idle, 0.3));
    this.fadeTo(this.manner.idle, 0);
    // Start each NPC at a different phase so a crowd never breathes in unison.
    this.mixer.update(Math.random() * 2);
  }

  static async load(renderer: THREE.WebGLRenderer, id: string): Promise<Npc> {
    const [g, clips] = await Promise.all([loadGltf(renderer, npcUrl(id)), loadGltf(renderer, CLIPS_URL)]);
    return new Npc(id, cloneSkinned(g.scene), clips.animations);
  }

  private talkName(): string { return this.manner.talk[this.talkIndex % this.manner.talk.length]!; }

  private fadeTo(name: string, seconds: number): void {
    const next = this.actions.get(name);
    if (!next || next === this.current) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.current && seconds > 0) this.current.crossFadeTo(next, seconds, false);
    else if (this.current) this.current.stop();
    this.current = next;
  }

  /** Talk while speaking (the character's talk clips in turn, line by line), their own idle otherwise. */
  setTalking(on: boolean): void {
    if (on) this.talkIndex++;
    this.talking = on;
    this.fadeTo(on ? this.talkName() : this.manner.idle, 0.35);
  }

  gesture(): void { const g = this.manner.gesture; this.fadeTo(g[Math.floor(Math.random() * g.length)]!, 0.2); }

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
