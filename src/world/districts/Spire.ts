// Crownfall Spire: a spiral stair with 3 landing arenas for escalating waves, and the Crown Chamber (bone white, gold,
// deep night blue) with a dormant Crownfall core prop and the Shard socket. Bible §3.5, §5.9.

import * as THREE from 'three';
import { BlockSet, registerMaterials, makeMaterials, lamps, rail, skyline, skylineWindows, lightCones, stair, sign } from '../kit/kit';
import { CollisionWorld } from '../Collision';
import type { Level } from '../Level';
import { events } from '../../core/Events';
import type { Interactable } from '../Interactable';
import { makeStateAnchors, type StateAnchors } from '../StateAnchors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface SpireLevel extends Level { anchors: StateAnchors }

export function buildSpire(): SpireLevel {
  const mats = makeMaterials('spire');
  const set = registerMaterials(new BlockSet(), mats);

  // ------------------------------------------------------------- base and spiral stair
  // A circular base platform, radius 16 m, with a spiral ramp of 3 full turns up to +18 m. Three landing arenas at
  // +4, +10 and +16 m where encounters spawn.
  set.box('concrete', [-16, -0.3, -16], [16, 0, 16]);                  // base floor

  // Spiral: approximated as a chain of thin slabs around a central column.
  const CENT: [number, number] = [0, 0];
  const RAD = 8;
  const turns = 3, segs = 48;
  for (let i = 0; i < turns * segs; i++) {
    const a = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const y0 = (i / segs) * 1.5, y1 = ((i + 1) / segs) * 1.5;
    const cx = CENT[0] + Math.cos((a + a1) / 2) * RAD, cz = CENT[1] + Math.sin((a + a1) / 2) * RAD;
    set.box('concrete', [cx - 1.8, y0, cz - 1.8], [cx + 1.8, (y0 + y1) / 2 + 0.1, cz + 1.8]);
  }
  // Central column (bone-white marble).
  set.box('accent.bone', [-1.0, 0, -1.0], [1.0, 20, 1.0]);

  // Three landing arenas as wider circular slabs.
  for (const [y, r] of [[4, 11], [10, 11], [16, 11]] as const) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
      const cx = Math.cos((a + a1) / 2) * r * 0.75, cz = Math.sin((a + a1) / 2) * r * 0.75;
      set.box('concrete', [cx - 2.0, y - 0.2, cz - 2.0], [cx + 2.0, y, cz + 2.0]);
    }
  }

  // ------------------------------------------------------------- Crown Chamber at the top (+20 m)
  const T = 20;
  // Circular chamber floor, radius 10, with gold radial trim.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
    const cx = Math.cos((a + a1) / 2) * 7.5, cz = Math.sin((a + a1) / 2) * 7.5;
    set.box('accent.bone', [cx - 1.7, T - 0.2, cz - 1.7], [cx + 1.7, T, cz + 1.7]);
  }
  // Crownfall core: a tall dormant cylinder on a gold plinth at the centre.
  set.box('accent.gold', [-1.5, T, -1.5], [1.5, T + 0.6, 1.5]);
  set.box('accent.bone', [-0.9, T + 0.6, -0.9], [0.9, T + 5.2, 0.9]);
  // Shard socket: a slim open slot on top.
  set.box('accent.gold', [-0.3, T + 5.2, -0.1], [0.3, T + 5.4, 0.1]);

  // Chamber walls/panels (night blue fringes).
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = Math.cos(a) * 9.5, cz = Math.sin(a) * 9.5;
    set.box('concrete', [cx - 0.3, T, cz - 0.3], [cx + 0.3, T + 6.0, cz + 0.3]);
  }
  rail(set, -9.8, T, -1.0, 1.0, 'metal');       // minimal rail segments; purely decorative

  // ------------------------------------------------------------- lamps
  const spireLamps = [
    ...lamps(set, [-12, -12], [-12, 12], 0, 6, 'accent.gold'),
    ...lamps(set, [12, -12], [12, 12], 0, 6, 'accent.gold')
  ];

  const root = set.build();
  root.name = 'spire';
  skyline(root, [0, 0], 110, 36, 0x05070e);
  skylineWindows(root, [0, 0], 110, 36, 0xD8B25A, 0.9, 23);
  const cones = new THREE.Group(); cones.name = 'lightCones.root';
  lightCones(cones, spireLamps, 6, 2.4);
  root.add(cones);

  const anchors = makeStateAnchors(root, {
    lamps: { group: cones, kind: 'lamps' },
    lanterns: { kind: 'lanterns', hex: 0xD8B25A },
    posters: { kind: 'posters' },
    patrols: { kind: 'patrols' },
    broadcasts: { kind: 'broadcasts' }
  });

  const collision = new CollisionWorld(); collision.add(root); collision.build();

  // The Spire has no new clues of its own (the 12 are seeded in Old Veyra, Underline and Glass; §5.10).
  const interactables: Interactable[] = [
    { id: 'spire.core', prompt: 'Examine', position: V(0, T + 2.5, 0), onInteract: () => events.emit('notice', { text: 'The Crownfall core is dormant. A slot waits at the top; your coat is heavier than it should be.', ms: 4500 }) }
  ];

  return {
    name: 'spire',
    root, collision,
    spawn: { pos: V(0, 0.2, 7), yaw: Math.PI },   // in front of the central bone column (x, z within ±1 m is solid)
    points: {
      spire_base: { pos: V(0, 0.2, 4), yaw: Math.PI },
      spire_arena1: { pos: V(5, 4.2, -2), yaw: 0 },
      spire_arena2: { pos: V(-5, 10.2, 2), yaw: Math.PI },
      spire_arena3: { pos: V(2, 16.2, -5), yaw: 0 },
      spire_chamber: { pos: V(0, T + 0.2, -4), yaw: 0 },
      spire_shard_socket: { pos: V(0, T + 5.5, 0), yaw: 0 }
    },
    interactables,
    water: [],
    killY: -8,
    look: { background: 0x060814, fog: 0x080c18, fogDensity: 0.016, hemiSky: 0x7a90c0, hemiGround: 0x0b1020, hemi: 1.0, sun: 0.9, sunColor: 0xeae0c8, exposure: 1.0, rim: 2.6, rimColor: 0xD8B25A },
    anchors,
    update(_dt, t) { anchors.tick(t); },
    dispose() {
      root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose(); } });
      collision.dispose();
    }
  };
}
