// The Glass District: the Meridian Ministry atrium (C004 combat arena), the outer sky-bridge (Ghost path), Rusk's
// office, and the Night Division hangar tower with a climbable vertical route plus the rain-swept landing deck (C005
// duel). Palette: cyan, white, steel. Bible §3.5, §5.7, §5.8.

import * as THREE from 'three';
import { room, shadeCeiling } from '../kit/interior';
import { BlockSet, registerMaterials, makeMaterials, buildingModule, lamps, rail, skyline, skylineWindows, lightCones, sign, stair } from '../kit/kit';
import { CollisionWorld } from '../Collision';
import type { Level } from '../Level';
import { events } from '../../core/Events';
import type { Interactable } from '../Interactable';
import { makeStateAnchors, type StateAnchors } from '../StateAnchors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface GlassLevel extends Level { anchors: StateAnchors }

export function buildGlassDistrict(): GlassLevel {
  const mats = makeMaterials('glass');
  const set = registerMaterials(new BlockSet(), mats);

  // ------------------------------------------------------------- Meridian Ministry atrium
  // A square hall 28 × 28 × 10 m at the centre, with marble floor and four column pairs.
  const AX = 0, AZ = 0, A = 14, AH = 10;
  set.box('concrete', [AX - A, 0, AZ - A], [AX + A, 0.3, AZ + A]);     // atrium floor
  for (const [cx, cz] of [[-8, -8], [8, -8], [-8, 8], [8, 8]] as const) {
    set.box('concrete', [cx - 0.5, 0.3, cz - 0.5], [cx + 0.5, AH, cz + 0.5]);
  }
  // Perimeter walls at waist height (atrium is open to sky at its top).
  set.box('glass', [AX - A - 0.05, 0.3, AZ - A], [AX - A, AH, AZ + A]);
  set.box('glass', [AX + A, 0.3, AZ - A], [AX + A + 0.05, AH, AZ + A]);
  set.box('glass', [AX - A, 0.3, AZ + A], [AX + A, AH, AZ + A + 0.05]);
  set.box('glass', [AX - A, 0.3, AZ - A - 0.05], [AX + A, AH, AZ - A]);
  // Overhead gallery at +6 m along the +X and -X sides (the sky-bridge terminals).
  set.box('concrete', [AX - A, 6.0, AZ - A], [AX - A + 2, 6.2, AZ + A]);
  set.box('concrete', [AX + A - 2, 6.0, AZ - A], [AX + A, 6.2, AZ + A]);
  rail(set, AX - A + 1.9, 6.2, AZ - A, AZ + A, 'metal');
  rail(set, AX + A - 1.9, 6.2, AZ - A, AZ + A, 'metal');

  // ------------------------------------------------------------- outer sky-bridge (Ghost path)
  // A straight glass bridge from the atrium's -X gallery out to the Hangar tower at -X.
  const BRY = 6.1;
  set.box('metal', [-50, BRY - 0.2, -2], [-A + 0.1, BRY, 2]);         // deck
  rail(set, -50, BRY, -2, 2, 'metal');
  rail(set, -A + 0.1, BRY, -2, 2, 'metal');
  // Pylons for the bridge under it.
  for (const x of [-16, -24, -32, -40]) { set.box('concrete', [x - 0.3, 0, -0.3], [x + 0.3, BRY - 0.2, 0.3]); }

  // ------------------------------------------------------------- Rusk's office (top of the atrium at +Y)
  // A room 12 × 12 at +10 m above the atrium, reached by a flight of stairs from the -X gallery and a short landing to
  // its door (Dec 2026: the stair used to end 4 m short, and the room had no roof, so it rained on her desk). Glass
  // walls in steel frames, a ceiling with light panels, her desk and chair, two visitors' chairs, a wall of filing
  // cabinets, a continuity map screen, and a credenza.
  set.material('officeCeiling', new THREE.MeshStandardMaterial({ color: 0x4a5866, roughness: 0.7, metalness: 0.1 }), 'concrete');
  set.material('steel', new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.35, metalness: 0.8 }), 'metal');
  set.material('leather', new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.55 }), 'wood');
  stair(set, [-A + 2, 6.2, 0], 2, 10, 0.4, 0.4, 'concrete');
  set.box('concrete', [-A + 2, 10.0, 3.6], [AX - 6, 10.3, 5.8]);                        // landing to the door
  set.box('concrete', [AX - 6, 10.0, AZ - 6], [AX + 6, 10.3, AZ + 6]);                   // floor
  const officeBox = room(set, {
    min: [AX - 6, 10.3, AZ - 6], max: [AX + 6, 13.6, AZ + 6], wall: 'glass', ceiling: 'officeCeiling', thick: 0.12,
    openings: [{ side: '-x', a: 3.8, b: 5.6, y0: 0, y1: 2.4 }]
  });
  // Steel frame: corner posts, mullions every 2 m and a head rail.
  for (const x of [-6, -4, -2, 0, 2, 4, 6]) for (const z of [-6, 6]) set.box('steel', [x - 0.05, 10.3, z - 0.06], [x + 0.05, 13.48, z + 0.06]);
  for (const z of [-4, -2, 0, 2]) for (const x of [-6, 6]) set.box('steel', [x - 0.06, 10.3, z - 0.05], [x + 0.06, 13.48, z + 0.05]);
  for (const z of [-6, 6]) set.box('steel', [-6, 13.3, z - 0.08], [6, 13.48, z + 0.08]);
  for (const x of [-6, 6]) set.box('steel', [x - 0.08, 13.3, -6], [x + 0.08, 13.48, 6]);
  // Ceiling light panels.
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) set.box('accent.white', [x - 1.0, 13.44, z - 0.5], [x + 1.0, 13.47, z + 0.5]);
  // Her desk: a heavy wood slab on steel, a lamp, the papers squared to its edge; her chair behind it.
  set.box('wood', [AX - 1.4, 11.06, AZ - 0.7], [AX + 1.4, 11.14, AZ + 0.7]);
  set.box('steel', [AX - 1.3, 10.3, AZ - 0.6], [AX - 1.15, 11.06, AZ + 0.6]);
  set.box('steel', [AX + 1.15, 10.3, AZ - 0.6], [AX + 1.3, 11.06, AZ + 0.6]);
  set.box('accent.amber', [AX + 0.8, 11.42, AZ - 0.5], [AX + 1.1, 11.46, AZ - 0.3]);
  set.box('steel', [AX + 0.93, 11.14, AZ - 0.43], [AX + 0.97, 11.42, AZ - 0.39]);
  set.box('leather', [AX - 0.35, 10.3, AZ - 1.6], [AX + 0.35, 10.78, AZ - 1.0]);
  set.box('leather', [AX - 0.35, 10.78, AZ - 1.68], [AX + 0.35, 11.7, AZ - 1.55]);
  for (const x of [-0.9, 0.9]) {
    set.box('leather', [x - 0.3, 10.3, AZ + 1.3], [x + 0.3, 10.75, AZ + 1.85]);
    set.box('leather', [x - 0.3, 10.75, AZ + 1.8], [x + 0.3, 11.4, AZ + 1.9]);
  }
  // Filing cabinets along the -Z wall, a map screen above them, a credenza on +X.
  for (let x = -5.6; x < 5.2; x += 0.9) {
    set.box('steel', [x, 10.3, AZ - 5.88], [x + 0.85, 11.6, AZ - 5.25]);
    for (const y of [10.6, 11.0, 11.4]) set.box('metal', [x + 0.3, y, AZ - 5.26], [x + 0.55, y + 0.04, AZ - 5.22]);
  }
  set.box('steel', [-3.2, 11.9, AZ - 5.9], [3.2, 13.1, AZ - 5.82]);
  set.box('accent.cyan', [-3.0, 12.0, AZ - 5.83], [3.0, 13.0, AZ - 5.81]);
  set.box('wood', [AX + 5.2, 10.3, -2.5], [AX + 5.88, 11.1, 2.5]);

  // ------------------------------------------------------------- Night Division hangar tower (-X), climb + landing deck
  const HX = -50, HZ = 0;
  // A plaza around the hangar base so the street-level spawn rests on geometry.
  set.box('concrete', [HX - 14, 0, HZ - 14], [HX + 14, 0.3, HZ + 14]);
  // Tower core: 10 m square, 24 m tall.
  buildingModule(set, [HX - 5, 0, HZ - 5], [10, 24, 10], { style: 'steel', floors: 6, window: 'window', parapet: 1.0 });
  // Vertical route: a zigzag of ledges on its +Z face at 1.6 m rise, 3 m jump reach — doable with vault + glide.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const xy = HX + 2.6 * side;
    set.box('metal', [xy - 1.4, 2 + i * 3.4, HZ + 5.0], [xy + 1.4, 2 + i * 3.4 + 0.2, HZ + 6.2]);
  }
  // Rain-swept landing deck at the top (+25 m), with a railed edge.
  set.box('metal', [HX - 10, 25, HZ - 10], [HX + 10, 25.3, HZ + 10]);
  rail(set, HX - 10, 25.3, HZ - 10, HZ + 10, 'metal');
  rail(set, HX + 10, 25.3, HZ - 10, HZ + 10, 'metal');
  rail(set, HX - 10 + 0.02, 25.3, HZ - 10 - 0.02, HZ - 10 + 0.02, 'metal');
  rail(set, HX - 10 + 0.02, 25.3, HZ + 10 - 0.02, HZ + 10 + 0.02, 'metal');
  // A landing circle in the centre.
  set.box('accent.cyan', [HX - 2, 25.32, HZ - 2], [HX + 2, 25.34, HZ + 2]);

  // ------------------------------------------------------------- street lamps and signs
  const gstLamps = [
    ...lamps(set, [-20, -20], [-20, 20], 0, 8, 'accent.cyan'),
    ...lamps(set, [20, -20], [20, 20], 0, 8, 'accent.white')
  ];

  const root = set.build();
  root.name = 'glass';
  skyline(root, [0, 0], 100, 40, 0x060a12);
  skylineWindows(root, [0, 0], 100, 40, 0x7FD8FF, 1.4, 17);
  const cones = new THREE.Group(); cones.name = 'lightCones.root';
  lightCones(cones, gstLamps, 7, 2.8);
  shadeCeiling(root, 'officeCeiling');
  root.add(cones);

  const anchors = makeStateAnchors(root, {
    lamps: { group: cones, kind: 'lamps' },
    lanterns: { kind: 'lanterns', hex: 0x7FD8FF },
    posters: { kind: 'posters' },
    patrols: { kind: 'patrols' },
    broadcasts: { kind: 'broadcasts' }
  });

  const puddle = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), mats.puddle); puddle.rotation.x = -Math.PI / 2; puddle.position.set(0, 0.32, 0); puddle.userData.noCollide = true; puddle.receiveShadow = true; root.add(puddle);
  // Puddle on the landing deck.
  const puddleTop = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), mats.puddle); puddleTop.rotation.x = -Math.PI / 2; puddleTop.position.set(HX, 25.33, HZ); puddleTop.userData.noCollide = true; puddleTop.receiveShadow = true; root.add(puddleTop);

  const collision = new CollisionWorld(); collision.add(root); collision.build();

  const interactables: Interactable[] = [
    { id: 'clue.09', prompt: 'Read', position: V(AX, 10.6, AZ - 0.2), onInteract: () => events.emit('notice', { text: "Ministry memo: 'Ratification pending field countersignature.' The signature line is blank.", ms: 4200 }) },
    { id: 'clue.10', prompt: 'Read', position: V(HX + 3, 25.6, HZ + 3), onInteract: () => events.emit('notice', { text: "A Night Division roster. Wraith: DECEASED, stamped in Mara's ink. Nera Quill: RESIGNED, same hand.", ms: 4500 }) },
    { id: 'clue.11', prompt: 'Open', position: V(HX - 3, 25.6, HZ - 3), onInteract: () => events.emit('notice', { text: "A locker. Inside, a photograph: three Night Division cadets, laughing. Mara in the middle.", ms: 4500 }) }
  ];

  return {
    name: 'glass',
    root, collision,
    spawn: { pos: V(0, 0.5, -11), yaw: 0 },   // inside the atrium: its floor ends at z = -14
    points: {
      c004_atrium_entry: { pos: V(0, 0.5, -A + 0.5), yaw: 0 },
      c004_atrium_centre: { pos: V(0, 0.5, 0), yaw: 0 },
      c004_atrium_gallery_w: { pos: V(-A + 2, 6.4, 0), yaw: 0 },
      c004_skybridge_entry: { pos: V(-A - 1, 6.3, 0), yaw: Math.PI },
      c004_skybridge_mid: { pos: V(-30, 6.3, 0), yaw: Math.PI },
      c004_rusk_office: { pos: V(0, 10.5, 0), yaw: 0 },
      c005_hangar_base: { pos: V(HX, 0.5, HZ + 6), yaw: 0 },
      c005_hangar_climb_mid: { pos: V(HX + 2.6, 12.0, HZ + 5.5), yaw: 0 },
      c005_hangar_deck: { pos: V(HX, 25.5, HZ + 6), yaw: 0 },
      c005_duel_mark: { pos: V(HX, 25.5, HZ), yaw: 0 }
    },
    interactables,
    water: [],
    interiors: [officeBox],
    killY: -10,
    look: { background: 0x0a0f18, fog: 0x0e1420, fogDensity: 0.012, hemiSky: 0x6390b4, hemiGround: 0x101a24, hemi: 1.0, sun: 1.1, sunColor: 0xcde6ff, exposure: 1.0, rim: 2.8, rimColor: 0x7FD8FF },
    anchors,
    update(_dt, t) { anchors.tick(t); },
    dispose() {
      root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose(); } });
      collision.dispose();
    }
  };
}
