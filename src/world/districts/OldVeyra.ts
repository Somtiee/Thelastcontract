// Old Veyra: the Prologue, C001 (Civic Records Hall) and C003 (Ivo's printworks → laundry-line chase → Sel footbridge
// memorial). Palette: sodium orange, verdigris teal, brick. Bible §3.5, §5.3, §5.4, §5.6, §5.10.
//
// Shape of the playable space (~120 × 120 m, centre 0,0):
//   • Prologue rooftop line along +Z at y = 0 (reusing the stub-roof gaps so the controller numbers still work).
//   • Street level at y = -22, with the Civic Records Hall sunk by 0.6 m of water around 0,0.
//   • Ivo's printworks under a laundromat on the −X side of the street.
//   • The Sel footbridge memorial on the +X side, with the 37-name plaque.
//   • The three-lamp mural on the back of the Records Hall.
// The state anchors live under named Object3D groups (level.root.getObjectByName) so Prompt 09 can toggle them.

import * as THREE from 'three';
import { BlockSet, registerMaterials, makeMaterials, buildingModule, lamps, laundryLine, pipe, rail, skyline, skylineWindows, lightCones, sign, stair } from '../kit/kit';
import { CollisionWorld } from '../Collision';
import type { Level } from '../Level';
import { events } from '../../core/Events';
import type { Interactable } from '../Interactable';
import { makeStateAnchors, type StateAnchors } from '../StateAnchors';
import { room, shadeCeiling, pillar, shelving, pendant, desk, windowPane } from '../kit/interior';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface OldVeyraLevel extends Level { anchors: StateAnchors }

export function buildOldVeyra(): OldVeyraLevel {
  const mats = makeMaterials('oldVeyra');
  const set = registerMaterials(new BlockSet(), mats);

  // ------------------------------------------------------------- street level
  const STREET = -22;
  // Street slab 60 × 90 m under the rooftops.
  set.box('asphalt', [-30, STREET - 0.3, -30], [30, STREET, 60]);

  // Civic Records Hall (C001): a flooded records hall (26 × 28 × 6 m) with a real interior. The roof is walkable (the
  // tenants' watch stands on it); the main doors are on the +Z face beside the watch stair, a service door on -X.
  // Inside: four pillars, shelving of boxed records along both long walls, clerestory windows lit by the street's
  // sodium lamps, pendant lamps, Sera's desk on a pallet island above the water, and the clue tables.
  set.material('hallCeiling', mats.concrete);
  set.material('paper', new THREE.MeshStandardMaterial({ color: 0xcfc5ad, roughness: 0.92 }), 'wood', false);
  set.material('recordBox', new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.9 }), 'wood', false);
  set.material('hallPane', new THREE.MeshStandardMaterial({ color: 0x0c0806, emissive: 0xff9a3c, emissiveIntensity: 0.55, roughness: 0.4 }), 'glass', false);
  const H0 = STREET, H1 = STREET + 6.0;
  const hallOpenings = [
    { side: '+z' as const, a: 4.0, b: 7.2, y0: 0, y1: 3.4 },        // main doors, beside the watch stair
    { side: '-x' as const, a: -2.2, b: -0.4, y0: 0, y1: 2.6 },      // service door
    ...[-10, -4.5, 4.5, 10].flatMap(z => [
      { side: '+x' as const, a: z - 1.3, b: z + 1.3, y0: 3.4, y1: 5.0 },
      { side: '-x' as const, a: z - 1.3, b: z + 1.3, y0: 3.4, y1: 5.0 }
    ])
  ];
  const hallBox = room(set, { min: [-13, H0, -14], max: [13, H1, 14], wall: 'brick', ceiling: 'hallCeiling', thick: 0.5, openings: hallOpenings });
  for (const o of hallOpenings) if (o.y0 > 0) windowPane(set, o, { min: [-13, H0, -14], max: [13, H1, 14] }, 'hallPane', 'metal', 0.5);
  set.box('asphalt', [-12.5, STREET + 0.4, -13.5], [12.5, STREET + 0.5, 13.5]); // inner floor
  set.box('concrete', [3.8, STREET, 14], [7.4, STREET + 0.25, 15.2]);           // door step
  set.box('concrete', [-14.2, STREET, -2.4], [-13, STREET + 0.25, -0.2]);       // service step
  for (const [px, pz] of [[-5.5, -6], [5.5, -6], [-5.5, 6], [5.5, 6]] as const) pillar(set, px, pz, STREET + 0.5, H1 - 0.5, 0.8, 'concrete', 'metal');
  shelving(set, { axis: 'z', at: -12.5, from: -12.5, to: -3.4, y0: STREET + 0.5, h: 3.0, face: 1, box: 'recordBox', paper: 'paper', seed: 11 });
  shelving(set, { axis: 'z', at: -12.5, from: 1.2, to: 12.5, y0: STREET + 0.5, h: 3.0, face: 1, box: 'recordBox', paper: 'paper', seed: 23 });
  shelving(set, { axis: 'z', at: 12.5, from: -12.5, to: -7.5, y0: STREET + 0.5, h: 3.0, face: -1, box: 'recordBox', paper: 'paper', seed: 31 });
  shelving(set, { axis: 'z', at: 12.5, from: -2.5, to: 12.5, y0: STREET + 0.5, h: 3.0, face: -1, box: 'recordBox', paper: 'paper', seed: 47 });
  shelving(set, { axis: 'x', at: -13.5, from: -12, to: -2.5, y0: STREET + 0.5, h: 3.4, face: 1, box: 'recordBox', paper: 'paper', seed: 53 });
  shelving(set, { axis: 'x', at: -13.5, from: 2.5, to: 12, y0: STREET + 0.5, h: 3.4, face: 1, box: 'recordBox', paper: 'paper', seed: 59 });
  // Sera's island: pallets above the water, her desk, a lamp and her paper.
  set.box('wood', [1.2, STREET + 0.5, -3.8], [4.8, STREET + 1.2, -0.6]);
  desk(set, 3.0, -2.6, STREET + 1.2, 2.0, 0.9, { paper: 'paper', lampKey: 'accent.lamp' });
  set.box('wood', [2.6, STREET + 1.2, -1.6], [3.2, STREET + 1.65, -1.1]);       // her stool
  // Clue tables: the design sketch (clue 4) and the tenant's diary on a crate (clue 3).
  desk(set, 6, -5, STREET + 0.5, 1.6, 0.8, { paper: 'paper' });
  set.box('recordBox', [-6.5, STREET + 0.5, 7.5], [-5.5, STREET + 1.3, 8.5]);
  set.box('paper', [-6.25, STREET + 1.3, 7.8], [-5.8, STREET + 1.34, 8.15]);
  // Loose paper floating on the water.
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, r = 2 + ((i * 37) % 10);
    const px = Math.cos(a) * r, pz = Math.sin(a) * r * 1.05;
    set.box('paper', [px - 0.15, STREET + 1.1, pz - 0.2], [px + 0.15, STREET + 1.112, pz + 0.2], a);
  }
  const hallLamps = [[-3, -9], [3, -9], [-3, 0], [3, 0.5], [-3, 9], [3, 9]].map(([x, z]) => pendant(set, x!, z!, H1 - 0.5, 1.6, 'accent.lamp'));
  // Water fills the inner space to +0.6 m above floor.
  const waterTopY = STREET + 1.1;
  set.box('water', [-12.5, STREET + 0.5, -13.5], [12.5, waterTopY, 13.5]);
  // Three valve stations around the hall (C001 puzzle); each is a 1 m stand with an emissive wheel.
  const valves: { pos: THREE.Vector3; id: string }[] = [];
  for (const [vx, vz, id] of [[-9, -10, 'north'], [9, -10, 'east'], [0, 10, 'south']] as const) {
    set.box('metal', [vx - 0.4, STREET + 0.5, vz - 0.4], [vx + 0.4, STREET + 1.3, vz + 0.4]);
    set.box('accent.signTeal', [vx - 0.35, STREET + 1.3, vz - 0.05], [vx + 0.35, STREET + 1.4, vz + 0.05]);
    valves.push({ pos: V(vx, STREET + 1.3, vz), id });
  }
  // Tenants' watch entrance (on the hall roof): a small booth at the Records Hall's +Z face.
  set.box('wood', [-2, STREET + 6, 14], [2, STREET + 8.4, 14.4]);
  set.box('accent.lamp', [-0.3, STREET + 6.6, 14.05], [0.3, STREET + 7.4, 14.08]);
  // Service route: a side door below street level on the -X face; stair goes down to it from street +X.
  stair(set, [-14.1, STREET, 0.5], 2.0, 8, 0.3, 0.5, 'concrete');       // stair down to service corridor
  // Stair from street down into the main hall front.
  stair(set, [-2, STREET + 6.2, 14.4], 4, 10, -0.6, 0.6, 'concrete');   // notional access; coarse
  // Three-lamp mural (clue 12) on the Hall's back wall, +Z face.
  set.box('accent.glyph', [-1.5, STREET + 2.4, -14.05], [1.5, STREET + 3.4, -14.02]);

  // Ivo's printworks under a laundromat (C003): a glass shopfront, "LAUNDROMAT" sign, and a basement door.
  set.box('brick', [-30, STREET, -30], [-16, STREET + 7, -8]);           // laundromat block
  set.box('glass', [-16.0, STREET + 0.4, -22], [-15.95, STREET + 3.0, -14]);  // shopfront window
  set.box('accent.lamp', [-16.0, STREET + 3.4, -20], [-15.98, STREET + 3.8, -16]); // LAUNDROMAT sign
  // Basement door (printworks): below the laundromat, accessed by stairs on -X.
  stair(set, [-30, STREET, -8], 2.0, 6, -0.4, 0.6, 'concrete');
  set.box('accent.glyph', [-29.95, STREET - 2.4, -5.1], [-29.9, STREET - 1.9, -3.1]);

  // Sel footbridge memorial (clue 2): an arched walkway over the canal on the +X side, with a plaque of 37 names.
  const BR = 16;
  for (let i = 0; i < 10; i++) {
    const t = i / 9, z = -15 + t * 30;
    set.box('concrete', [BR, STREET - 1.0 + Math.sin(t * Math.PI) * 2.6, z], [BR + 3, STREET - 0.8 + Math.sin(t * Math.PI) * 2.6, z + 3.3]);
  }
  rail(set, BR - 0.02, STREET + 1.6, -15, 15, 'metal');
  rail(set, BR + 3.0, STREET + 1.6, -15, 15, 'metal');
  // The plaque: a verdigris slab on the apex, facing -X (toward the street).
  set.box('accent.signTeal', [BR - 0.1, STREET + 2.0, -1], [BR, STREET + 3.3, 2]);

  // ------------------------------------------------------------- Prologue rooftops
  // Roof A (spawn): 14 × 24 m at y = 0, on the Records Hall roof (block below falls to street). Parapets 0.6 m.
  const roof = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    set.box('roof', [x0, y - 0.3, z0], [x1, y, z1]);
    set.box('brick', [x0, y, z0], [x0 + 0.3, y + 0.6, z1]);
    set.box('brick', [x1 - 0.3, y, z0], [x1, y + 0.6, z1]);
  };
  roof(-7, 7, -12, 12, 0);
  set.box('brick', [-7, 0, -12], [7, 0.6, -11.7]);
  roof(-6, 6, 15, 37, -1);
  roof(-8, 8, 43, 66, -1);
  set.box('brick', [-8, -1, 65.7], [8, 0, 66]);
  // HVAC, water tank and the signal box as in StubRoof (controller tests still check these metrics).
  set.box('metal', [-5.5, 0, -6], [-3.5, 1.0, -3]);
  set.box('metal', [3, 0, 2], [6, 1.8, 5]);
  set.box('verdigris', [3.3, 1.8, 2.3], [5.7, 4.2, 4.7]);
  for (const x of [-6, 6]) set.box('wood', [x - 0.06, 0.6, -11], [x + 0.06, 3.2, -10.88]);
  for (let i = 0; i < 4; i++) set.box('wood', [-4, -1, 20 + i * 0.7], [-1, -1 + 0.35 * (i + 1), 20.7 + i * 0.7]);
  set.box('brick', [-4, -1, 22.8], [-1, 0.6, 26]);
  set.box('metal', [1.5, -1, 27], [4.5, -0.6, 31]);
  set.box('accent.signTeal', [1.6, -0.6, 27.1], [4.4, -0.58, 30.9]);
  // Signal box (Wraith's hideout) on roof C.
  set.box('brick', [-3, -1, 56], [3, 2.6, 62]);
  set.box('metal', [-3.3, 2.6, 55.7], [3.3, 2.8, 62.3]);
  set.box('window', [-1.2, 0.4, 55.98], [1.2, 1.6, 56.0]);
  // Carved empty-circle glyph on the locker (clue 1): a thin accent plate.
  set.box('accent.glyph', [-0.3, 0.5, 55.97], [0.3, 1.1, 55.99]);

  // Prologue rooftop sodium lamps.
  const rooftopLamps = [
    ...lamps(set, [6.6, -8], [6.6, 8], 0, 4, 'accent.lamp'),
    ...lamps(set, [-6.6, -8], [-6.6, 8], 0, 4, 'accent.lamp')
  ];

  // ------------------------------------------------------------- laundry-line rooftops (C003 chase)
  // Three more low rooftops leading to the Sel footbridge, with laundry lines strung between posts.
  for (let i = 0; i < 3; i++) {
    const z = 15 + i * 10, y = -8;
    buildingModule(set, [16 + i * 8, STREET, z - 5], [7, 8, 7], { style: 'brick', parapet: 0.6 });
    for (const x of [16 + i * 8 + 0.4, 16 + i * 8 + 6.6]) set.box('wood', [x - 0.04, y + 0.6, z - 3], [x + 0.04, y + 3.2, z - 2.97]);
    laundryLine(set, [16 + i * 8 + 0.4, y + 2.8, z - 3], [16 + i * 8 + 6.6, y + 2.8, z - 3], 6);
  }

  // ------------------------------------------------------------- street lamps (state anchor)
  const streetLamps = [
    ...lamps(set, [-20, STREET + 0.5], [-20, 40], STREET, 6, 'accent.lamp'),
    ...lamps(set, [20, STREET + 0.5], [20, 40], STREET, 6, 'accent.lamp')
  ];

  // ------------------------------------------------------------- skyline
  const root = set.build();
  root.name = 'oldveyra';
  skyline(root, [0, 0], 85, 48, PALETTE_FAR);
  skylineWindows(root, [0, 0], 85, 48, 0xFF9A3C, 1.3);

  // Light cones under rooftop and street lamps.
  const cones = new THREE.Group(); cones.name = 'lightCones.root';
  lightCones(cones, [...rooftopLamps, ...streetLamps], 6, 2.4);
  root.add(cones);
  // Hall pendants: shorter, warmer cones that stop at the water.
  lightCones(root, hallLamps.map(l => ({ position: l.position, color: 0xffb070 })), 3.0, 1.2).name = 'hallCones';
  shadeCeiling(root, 'hallCeiling');

  // ------------------------------------------------------------- state anchors
  const anchors = makeStateAnchors(root, {
    lamps: { group: cones, kind: 'lamps' },
    lanterns: { kind: 'lanterns', hex: 0xFF3D8B },     // Dominion red; filled by Prompt 09
    posters: { kind: 'posters' },
    patrols: { kind: 'patrols' },
    broadcasts: { kind: 'broadcasts' }
  });

  // Puddle plane on the street.
  const puddle = new THREE.Mesh(new THREE.PlaneGeometry(50, 70), mats.puddle);
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(0, STREET + 0.02, 10); puddle.userData.noCollide = true; puddle.receiveShadow = true;
  root.add(puddle);

  // ------------------------------------------------------------- collision + water
  const collision = new CollisionWorld();
  collision.add(root);
  collision.build();
  const water = [new THREE.Box3(new THREE.Vector3(-12.5, STREET + 0.5, -13.5), new THREE.Vector3(12.5, waterTopY, 13.5))];

  // ------------------------------------------------------------- interactables (clues 1, 2, 12 live here; the rest
  // are registered by DistrictLoader from clues.json by matching district)
  const interactables: Interactable[] = [
    { id: 'clue.01', prompt: 'Read', position: V(0, 0.8, 55.98), onInteract: () => events.emit('notice', { text: 'An empty circle, carved by hand. Nera used to draw it on everything.', ms: 4200 }) },
    { id: 'clue.02', prompt: 'Read', position: V(BR - 0.5, STREET + 2.5, 0), onInteract: () => events.emit('notice', { text: 'Thirty-seven names. The river gives up its own in time, the plaque says. A stranger has polished one name clean.', ms: 4500 }) },
    { id: 'clue.03', prompt: 'Read', position: V(-6, STREET + 0.9, 8), onInteract: () => events.emit('notice', { text: "The tenant's diary: the lights went before the shouting.", ms: 4200 }) },
    { id: 'clue.04', prompt: 'Read', position: V(6, STREET + 1.5, -5), onInteract: () => events.emit('notice', { text: 'A Crownfall design sketch. In the margin: no single head. A signature not Dr. Venn\u2019s.', ms: 4200 }) },
    { id: 'clue.07', prompt: 'Read', position: V(-28, STREET - 1.7, -6), onInteract: () => events.emit('notice', { text: 'A receipt from the printworks: one brass lamp pendant, a revival symbol.', ms: 4200 }) },
    { id: 'clue.08', prompt: 'Read', position: V(-27, STREET - 1.4, -5), onInteract: () => events.emit('notice', { text: 'A photograph, timestamp 03:12. Twenty-eight minutes before the unrest began.', ms: 4200 }) },
    { id: 'clue.12', prompt: 'Read', position: V(0, STREET + 2.9, -14), onInteract: () => events.emit('notice', { text: 'Three lamps in fresh paint, a line beneath: a city with no king, no cage, and no lie.', ms: 4500 }) }
  ];

  return {
    name: 'old-veyra',
    root, collision,
    spawn: { pos: V(0, 0, -8), yaw: 0 },
    points: {
      prologue: { pos: V(0, 0, -8), yaw: 0 },
      prologue_signal_box: { pos: V(0, 0, 10), yaw: Math.PI },
      prologue_patrol_a: { pos: V(-3, 0, 14), yaw: Math.PI },
      prologue_patrol_b: { pos: V(3, 0, 14), yaw: Math.PI },
      c001_entry: { pos: V(0, STREET + 6.4, 14), yaw: Math.PI },
      c001_hall_floor: { pos: V(0, STREET + 0.6, 0), yaw: 0 },
      c001_valve_n: { pos: V(-9, STREET + 1.5, -10), yaw: 0 },
      c001_valve_e: { pos: V(9, STREET + 1.5, -10), yaw: Math.PI },
      c001_valve_s: { pos: V(0, STREET + 1.5, 10), yaw: Math.PI },
      c001_service: { pos: V(-12.5, STREET - 1.8, 0.5), yaw: 0 },
      c003_printworks: { pos: V(-28, STREET - 1.8, -5), yaw: 0 },
      c003_chase_start: { pos: V(16.4, -8 + 0.6, 10), yaw: 0 },
      c003_memorial: { pos: V(BR + 1.5, STREET + 2.2, 0), yaw: 0 }
    },
    interactables,
    water,
    interiors: [hallBox],
    killY: STREET - 8,
    look: { background: PALETTE_BG, fog: PALETTE_FOG, fogDensity: 0.012, hemiSky: 0x8a96b0, hemiGround: 0x2a160e, hemi: 1.0, sun: 1.4, sunColor: 0xffc79a, exposure: 1.05, rim: 2.6, rimColor: 0x9fd4ff },
    anchors,
    update(_dt, t) { anchors.tick(t); },
    dispose() {
      root.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      collision.dispose();
    }
  };
}

const PALETTE_BG = 0x1a1210, PALETTE_FOG = 0x231814, PALETTE_FAR = 0x0c0a0c;
