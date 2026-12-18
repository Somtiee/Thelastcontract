// What a playable space hands the session: drawn root, merged collision, spawn, interactables and water volumes.
// Prompt 05's districts return the same shape.

import type * as THREE from 'three';
import type { CollisionWorld } from './Collision';
import type { Interactable } from './Interactable';

export interface Spot { pos: THREE.Vector3; yaw: number }

export interface Level {
  name: string;
  root: THREE.Group;
  collision: CollisionWorld;
  spawn: Spot;
  points: Record<string, Spot>;
  interactables: Interactable[];
  water: THREE.Box3[];
  /** Below this height the player is returned to the spawn. */
  killY: number;
  /** Background, fog and light setup for this space. */
  look: { background: number; fog: number; fogDensity: number; hemiSky: number; hemiGround: number; hemi: number; sun: number; sunColor: number; exposure: number; rim?: number; rimColor?: number };
  update?(dt: number, t: number): void;
  dispose(): void;
}
