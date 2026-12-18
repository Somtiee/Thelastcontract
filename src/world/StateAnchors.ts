// State anchors: named groups of objects that Prompt 09 toggles on district state changes (bible §8.6). This module
// only builds the groups and setters; the logic (which flags apply when) lives in narrative/. Each district registers
// the groups it has, and the loader surfaces a dev panel (?dev=state) that calls the setters by hand.
//
// Available groups:
//   • lamps: lights on/off (Old Veyra after C001).
//   • lanterns: colour swap for the Dominion red spread.
//   • posters: Ivo / wanted / propaganda variants.
//   • patrols: a count of marker meshes (density high / low).
//   • broadcasts: texture swap on the broadcast screens.

import * as THREE from 'three';

export interface StateAnchors {
  setLamps(on: boolean): void;
  setLanternHex(hex: number): void;
  setPostersVariant(variant: 'ivo' | 'wanted' | 'propaganda'): void;
  setPatrolDensity(density: 0 | 1 | 2): void;
  setBroadcast(key: 'propaganda' | 'rusk_resigns' | 'lucien_address' | 'ivo_broadcast'): void;
  readonly state: { lampsOn: boolean; lanternHex: number; posters: string; patrolDensity: number; broadcast: string };
  tick(t: number): void;
}

export interface AnchorConfig {
  /** A group whose cones/lamp heads toggle visibility. */
  lamps?: { group: THREE.Object3D; kind: 'lamps' };
  lanterns?: { group?: THREE.Object3D; kind: 'lanterns'; hex: number };
  posters?: { group?: THREE.Object3D; kind: 'posters' };
  patrols?: { group?: THREE.Object3D; kind: 'patrols' };
  broadcasts?: { group?: THREE.Object3D; kind: 'broadcasts' };
}

export function makeStateAnchors(root: THREE.Group, cfg: AnchorConfig): StateAnchors {
  // Dedicated child groups that the setters flip; the root carries them so dispose() takes them down.
  const mkGroup = (name: string) => { const g = new THREE.Group(); g.name = name; root.add(g); return g; };
  const lampsGroup = cfg.lamps?.group ?? mkGroup('anchor.lamps');
  const lanternsGroup = cfg.lanterns?.group ?? mkGroup('anchor.lanterns');
  const postersGroup = cfg.posters?.group ?? mkGroup('anchor.posters');
  const patrolsGroup = cfg.patrols?.group ?? mkGroup('anchor.patrols');
  const broadcastsGroup = cfg.broadcasts?.group ?? mkGroup('anchor.broadcasts');

  const state = { lampsOn: true, lanternHex: cfg.lanterns?.hex ?? 0xFF3D8B, posters: 'ivo', patrolDensity: 1, broadcast: 'propaganda' };

  const api: StateAnchors = {
    setLamps(on) {
      state.lampsOn = on;
      lampsGroup.visible = on;
    },
    setLanternHex(hex) {
      state.lanternHex = hex;
      lanternsGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissive) mat.emissive.setHex(hex);
        }
      });
    },
    setPostersVariant(variant) {
      state.posters = variant;
      let i = 0;
      postersGroup.children.forEach((c) => { c.visible = c.userData.variant === variant; i++; });
      void i;
    },
    setPatrolDensity(density) {
      state.patrolDensity = density;
      patrolsGroup.children.forEach((c, i) => { c.visible = i < density * 2; });
    },
    setBroadcast(key) {
      state.broadcast = key;
      broadcastsGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissive) mat.emissive.setHex({ propaganda: 0xeaf4ff, rusk_resigns: 0xffd17a, lucien_address: 0xff3d8b, ivo_broadcast: 0xffc79a }[key]);
        }
      });
    },
    state,
    tick(t) {
      // Very cheap flicker on the broadcasts group.
      broadcastsGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.userData.flicker) mat.emissiveIntensity = (mat.userData.baseEmissive ?? 1.5) * (0.85 + 0.15 * Math.sin(t * 4 + o.id));
        }
      });
    }
  };

  // Seed the lantern colour so the setter has somewhere to carry to.
  api.setLanternHex(state.lanternHex);
  return api;
}
