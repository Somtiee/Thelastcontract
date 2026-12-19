// The Glass District: the Meridian Ministry atrium (C004 combat arena), the outer sky-bridge (Ghost path), Rusk's
// office, and the Night Division hangar tower with a climbable vertical route plus the rain-swept landing deck (C005
// duel). Palette: cyan, white, steel. Bible §3.5, §5.7, §5.8.

import * as THREE from 'three';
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
  // A room 12 × 12 at +10 m sitting above the atrium, reached by a flight of stairs from the -X gallery.
  stair(set, [-A + 2, 6.2, 0], 2, 10, 0.4, 0.4, 'concrete');
  set.box('concrete', [AX - 6, 10.0, AZ - 6], [AX + 6, 10.3, AZ + 6]);
  set.box('glass', [AX - 6, 10.3, AZ - 6], [AX + 6, 13.0, AZ - 5.95]);
  set.box('glass', [AX - 6, 10.3, AZ + 5.95], [AX + 6, 13.0, AZ + 6]);
  set.box('glass', [AX - 6, 10.3, AZ - 6], [AX - 5.95, 13.0, AZ + 6]);
  set.box('glass', [AX + 5.95, 10.3, AZ - 6], [AX + 6, 13.0, AZ + 6]);
  // Rusk's desk.
  set.box('wood', [AX - 1.2, 10.3, AZ - 0.6], [AX + 1.2, 11.1, AZ + 0.6]);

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
