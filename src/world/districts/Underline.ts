// The Underline (lower level of the Glass/Underline stack): canal markets, boats, the pump cathedral (C002 ambush
// arena) and the Velvet Lock club interior. Palette: magenta, crimson, amber on a black-violet base. Bible §3.5, §5.5.

import * as THREE from 'three';
import { BlockSet, registerMaterials, makeMaterials, buildingModule, lamps, canalWall, boat, rail, skyline, skylineWindows, lightCones, sign, stair } from '../kit/kit';
import { CollisionWorld } from '../Collision';
import type { Level } from '../Level';
import { events } from '../../core/Events';
import type { Interactable } from '../Interactable';
import { makeStateAnchors, type StateAnchors } from '../StateAnchors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface UnderlineLevel extends Level { anchors: StateAnchors }

export function buildUnderline(): UnderlineLevel {
  const mats = makeMaterials('underline');
  const set = registerMaterials(new BlockSet(), mats);

  // Canal running along +Z from -45 to 45; promenade either side; a central market platform at z = -10 and the pump
  // cathedral at z = 30. The Velvet Lock is a club interior at the -Z end.
  const Q = 0;                    // quay height (water at -0.6 from this)
  const WATER_TOP = Q - 0.6;
  // Water strip 8 m wide.
  set.box('water', [-4, WATER_TOP - 3, -45], [4, WATER_TOP, 45]);
  // Promenade stone slabs on both sides.
  set.box('concrete', [-14, Q - 0.3, -45], [-4, Q, 45]);
  set.box('concrete', [4, Q - 0.3, -45], [14, Q, 45]);
  canalWall(set, -4.4, -45, 45, Q);
  canalWall(set, 4, -45, 45, Q);

  // ------------------------------------------------------------- canal market stalls (C002 route)
  for (let i = 0; i < 6; i++) {
    const z = -40 + i * 12, side = i % 2 ? 1 : -1;
    const x = side === 1 ? 7 : -7;
    set.box('wood', [x - 1.5, Q, z - 1.5], [x + 1.5, Q + 0.1, z + 1.5]);
    set.box('wood', [x - 1.5, Q + 1.8, z - 1.5], [x + 1.5, Q + 2.0, z + 1.5]);     // awning
    set.box('wood', [x - 1.5, Q, z - 1.5], [x - 1.4, Q + 2.0, z - 1.4]);           // posts
    set.box('wood', [x + 1.4, Q, z - 1.5], [x + 1.5, Q + 2.0, z - 1.4]);
    set.box('wood', [x - 1.5, Q, z + 1.4], [x - 1.4, Q + 2.0, z + 1.5]);
    set.box('wood', [x + 1.4, Q, z + 1.4], [x + 1.5, Q + 2.0, z + 1.5]);
    sign(set, [x, Q + 2.1, z - 1.4 * side], [1.6, 0.4], i % 2 ? 'accent.lampAmber' : 'accent.lampMagenta');
  }
  // Boats along the canal.
  for (const z of [-35, -18, -3, 12, 28, 40]) boat(set, [0, WATER_TOP - 0.3, z], 0, 'wood');

  // ------------------------------------------------------------- pump cathedral (C002 ambush arena, bible §5.5)
  // A tall domed hall at z = 30: cylindrical shell of columns and a mezzanine.
  const PX = 0, PZ = 30, PR = 12, PH = 10;
  // Cathedral floor (an iron grate over the pump pit), tying into the quays either side.
  set.box('metal', [PX - PR, Q - 0.3, PZ - PR], [PX + PR, Q, PZ + PR]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const cx = PX + Math.cos(a) * PR, cz = PZ + Math.sin(a) * PR;
    set.box('brick', [cx - 0.5, Q - 0.3, cz - 0.5], [cx + 0.5, Q + PH, cz + 0.5]);
  }
  // Mezzanine floor at +6 m, open centre.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
    const r0 = PR - 3, r1 = PR - 0.5;
    const cx = PX + Math.cos((a + a1) / 2) * (r0 + r1) / 2, cz = PZ + Math.sin((a + a1) / 2) * (r0 + r1) / 2;
    set.box('concrete', [cx - 1.6, Q + 5.8, cz - 1.6], [cx + 1.6, Q + 6.0, cz + 1.6]);
  }
  // Central pump core: a stack of verdigris pipes.
  for (const yy of [Q + 0.5, Q + 2.0, Q + 3.5]) set.box('verdigris', [PX - 1.5, yy, PZ - 1.5], [PX + 1.5, yy + 1.0, PZ + 1.5]);
  // Access stair from the quay up to the mezzanine.
  stair(set, [PX - PR - 2, Q, PZ - PR - 2], 2.0, 10, 0.6, 0.4, 'concrete');

  // ------------------------------------------------------------- Velvet Lock (Lucien's court) — interior at -Z end
  // A rectangular hall with a raised dais, red and magenta sconces.
  // A hollow hall 32 × 12 × 8 m: floor, roof, three walls and a front wall with a doorway off each promenade.
  set.box('concrete', [-16, Q - 0.3, -56], [16, Q, -44]);             // floor (also caps the canal's end)
  set.box('brick', [-16, Q + 7.6, -56], [16, Q + 8, -44]);            // roof
  set.box('brick', [-16, Q, -56], [16, Q + 7.6, -55.6]);              // back wall
  set.box('brick', [-16, Q, -55.6], [-15.6, Q + 7.6, -44]);           // side walls
  set.box('brick', [15.6, Q, -55.6], [16, Q + 7.6, -44]);
  for (const [x0, x1] of [[-15.6, -11], [-6, 6], [11, 15.6]] as const) set.box('brick', [x0, Q, -44.4], [x1, Q + 7.6, -44]);
  for (const [x0, x1] of [[-11, -6], [6, 11]] as const) set.box('brick', [x0, Q + 3.2, -44.4], [x1, Q + 7.6, -44]);   // lintels
  // Dais (3 × 2 m, +0.6).
  set.box('concrete', [-1.5, Q + 0.4, -55], [1.5, Q + 1.0, -53]);
  // Sconces on all four walls.
  for (const x of [-14, -8, 0, 8, 14]) {
    sign(set, [x, Q + 5.8, -55.95], [0.8, 0.4], 'accent.lampCrimson');
    sign(set, [x, Q + 5.8, -44.05], [0.8, 0.4], 'accent.lampMagenta');
  }

  // ------------------------------------------------------------- street-level lamps along the canal
  const canalLamps = [
    ...lamps(set, [-13, -40], [-13, 40], Q, 8, 'accent.lampMagenta'),
    ...lamps(set, [13, -40], [13, 40], Q, 8, 'accent.lampAmber')
  ];

  // ------------------------------------------------------------- the slab under the Glass District (a ceiling sky)
  // Flat emissive ceiling block 40 m up suggests the Glass slab overhead; windows picked out as cyan.
  set.box('far', [-30, 24, -60], [30, 26, 60]);
  for (let i = 0; i < 20; i++) sign(set, [-28 + i * 3, 23.7, -50 + i * 5], [1.6, 0.4], 'accent.lampAmber');

  const root = set.build();
  root.name = 'underline';
  skyline(root, [0, 0], 110, 28, 0x0a0410);
  skylineWindows(root, [0, 0], 110, 28, 0xFF3D8B, 1.0, 11);
  const cones = new THREE.Group(); cones.name = 'lightCones.root';
  lightCones(cones, [...canalLamps], 6, 2.5);
  root.add(cones);

  const anchors = makeStateAnchors(root, {
    lamps: { group: cones, kind: 'lamps' },
    lanterns: { kind: 'lanterns', hex: 0xFF3D8B },
    posters: { kind: 'posters' },
    patrols: { kind: 'patrols' },
    broadcasts: { kind: 'broadcasts' }
  });

  // Puddles on the promenades.
  const addPuddle = (x: number, z: number, w: number, d: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.puddle); p.rotation.x = -Math.PI / 2; p.position.set(x, Q + 0.02, z); p.userData.noCollide = true; p.receiveShadow = true; root.add(p);
  };
  addPuddle(-9, 0, 6, 70); addPuddle(9, 0, 6, 70);

  const collision = new CollisionWorld(); collision.add(root); collision.build();
  const water = [new THREE.Box3(new THREE.Vector3(-4, WATER_TOP - 3, -45), new THREE.Vector3(4, WATER_TOP, 45))];

  const interactables: Interactable[] = [
    { id: 'clue.05', prompt: 'Read', position: V(-7, Q + 0.5, -4), onInteract: () => events.emit('notice', { text: 'A Horizon serial, showing through the red paint of a dead Hound. The Directorate mark is still legible.', ms: 4200 }) },
    { id: 'clue.06', prompt: 'Read', position: V(7, Q + 0.5, 20), onInteract: () => events.emit('notice', { text: "A Dominion Steward's payslip. The bank stamp underneath is the Directorate's clearing house.", ms: 4200 }) }
  ];

  return {
    name: 'underline',
    root, collision,
    spawn: { pos: V(-10.5, Q + 0.5, -41), yaw: 0 },   // on the west promenade; x = 0 is the canal
    points: {
      c002_market: { pos: V(-7, Q + 1, -30), yaw: 0 },
      c002_pump: { pos: V(PX, Q + 0.6, PZ - PR + 1), yaw: 0 },
      c002_pump_ambush: { pos: V(PX, Q + 0.6, PZ), yaw: 0 },
      c002_velvet: { pos: V(0, Q + 1, -54), yaw: 0 },
      c003_underline_edge: { pos: V(-10.5, Q + 1, -40), yaw: 0 }
    },
    interactables,
    water,
    killY: WATER_TOP - 8,
    look: { background: 0x120A14, fog: 0x1a0c18, fogDensity: 0.020, hemiSky: 0x5f2360, hemiGround: 0x180818, hemi: 0.9, sun: 0.6, sunColor: 0xff8fcc, exposure: 1.05, rim: 2.4, rimColor: 0xffb547 },
    anchors,
    update(_dt, t) { anchors.tick(t); },
    dispose() {
      root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose(); } });
      collision.dispose();
    }
  };
}
