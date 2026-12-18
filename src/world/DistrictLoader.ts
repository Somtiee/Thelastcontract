// District loader (bible §12.3). Loads each district on demand, warms its shaders with renderer.compileAsync(), lets
// the caller prefetch the next one during a conversation, and disposes the old district's GPU resources on switch.
// Prompt 06/08 call switchTo('<district>') with a spawn id; the loader hands back a Level ready for Play.

import * as THREE from 'three';
import type { Level } from './Level';

export type DistrictId = 'old-veyra' | 'underline' | 'glass' | 'spire';

type BuildFn = () => Promise<Level>;
const BUILDERS: Record<DistrictId, () => Promise<BuildFn>> = {
  'old-veyra': async () => (await import('./districts/OldVeyra')).buildOldVeyra as unknown as BuildFn,
  'underline': async () => (await import('./districts/Underline')).buildUnderline as unknown as BuildFn,
  'glass':     async () => (await import('./districts/GlassDistrict')).buildGlassDistrict as unknown as BuildFn,
  'spire':     async () => (await import('./districts/Spire')).buildSpire as unknown as BuildFn
};

/** Progress goes 0 → 1 across these stages: fetch (0.4), build (0.7), compile (1.0). */
export type Progress = (p: number, stage: 'fetch' | 'build' | 'compile') => void;

/** Load one district: fetches its module chunk, builds the scene, and warms shaders behind the caller's loading card. */
export async function loadDistrict(id: DistrictId, renderer: THREE.WebGLRenderer, scene: THREE.Scene, onProgress?: Progress): Promise<Level> {
  onProgress?.(0.05, 'fetch');
  const build = await BUILDERS[id]();
  onProgress?.(0.4, 'fetch');
  const level = (build as unknown as () => Level)();   // the builders are synchronous after their module loads
  onProgress?.(0.7, 'build');
  await renderer.compileAsync(level.root, new THREE.PerspectiveCamera(), scene);
  onProgress?.(1.0, 'compile');
  return level;
}

/** Prefetch a district module during dialogue so its next load is near-instant. Safe to call repeatedly; cached. */
const prefetched = new Set<DistrictId>();
export function prefetchDistrict(id: DistrictId): void {
  if (prefetched.has(id)) return;
  prefetched.add(id);
  BUILDERS[id]().catch(() => prefetched.delete(id));
}

/** Dispose a district's GPU resources and remove it from the scene. */
export function unloadDistrict(scene: THREE.Scene, level: Level): void {
  scene.remove(level.root);
  level.dispose();
}
