// The Underline (lower level of the Glass/Underline stack): canal markets, boats, the pump cathedral (C002 ambush
// arena) and the Velvet Lock club interior. Palette: magenta, crimson, amber on a black-violet base. Bible §3.5, §5.5.

import * as THREE from 'three';
import { room, shadeCeiling, pillar, pendant } from '../kit/interior';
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
  // A hollow hall 32 × 12 × 8 m with a doorway off each promenade (Dec 2026: dressed as a working club). A long bar on
  // the west wall with bottles lit from below, curved booths on the east side, a low stage with a velvet curtain at
  // the back, Lucien's chair on its dais, columns with brass sconces, a pressed-tin ceiling with lamps, and a carpet
  // runner from the doors to the dais. No rain inside.
  set.material('velvetCeiling', mats.brick);
  set.material('velvet', new THREE.MeshStandardMaterial({ color: 0x4a0a1c, roughness: 0.95 }), 'wood');
  set.material('carpet', new THREE.MeshStandardMaterial({ color: 0x2a0610, roughness: 1 }), 'wood', false);
  set.material('brass', new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.35, metalness: 0.85 }), 'metal');
  set.material('bottle', new THREE.MeshStandardMaterial({ color: 0x1a0a06, emissive: 0xffb547, emissiveIntensity: 0.9, roughness: 0.2, toneMapped: false }), 'glass', false);
  set.box('concrete', [-16, Q - 0.3, -56], [16, Q, -44]);             // floor (also caps the canal's end)
  const velvetBox = room(set, {
    min: [-16, Q, -56], max: [16, Q + 8, -44], wall: 'brick', ceiling: 'velvetCeiling', thick: 0.4,
    openings: [{ side: '+z', a: -11, b: -6, y0: 0, y1: 3.2 }, { side: '+z', a: 6, b: 11, y0: 0, y1: 3.2 }]
  });
  // Dais (3 × 2 m, +0.6) with Lucien's high-backed chair.
  set.box('concrete', [-1.5, Q + 0.4, -55], [1.5, Q + 1.0, -53]);
  set.box('velvet', [-0.5, Q + 1.0, -54.6], [0.5, Q + 1.45, -54.0]);
  set.box('velvet', [-0.5, Q + 1.45, -54.75], [0.5, Q + 2.9, -54.55]);
  set.box('brass', [-0.6, Q + 1.0, -54.7], [-0.5, Q + 1.75, -54.0]);
  set.box('brass', [0.5, Q + 1.0, -54.7], [0.6, Q + 1.75, -54.0]);
  // Stage behind the dais: a long low platform and a velvet curtain across the back wall.
  set.box('wood', [-9, Q, -55.6], [9, Q + 0.4, -53.4]);
  for (let i = 0; i < 18; i++) set.box('velvet', [-9 + i, Q + 0.4, -55.6 + (i % 2) * 0.12], [-8 + i, Q + 7.2, -55.42 + (i % 2) * 0.12]);
  set.box('brass', [-9.2, Q + 7.2, -55.6], [9.2, Q + 7.35, -55.3]);
  // Carpet runner from the doors to the dais.
  set.box('carpet', [-2, Q + 0.005, -53.4], [2, Q + 0.02, -44.4]);
  // The bar along the west wall, with a lit bottle shelf behind it.
  set.box('wood', [-15.6, Q, -54], [-13.4, Q + 1.1, -46]);
  set.box('brass', [-13.5, Q + 1.1, -54], [-13.3, Q + 1.18, -46]);
  set.box('wood', [-15.6, Q + 1.2, -54], [-15.2, Q + 3.4, -46]);
  for (const y of [1.6, 2.2, 2.8]) {
    set.box('wood', [-15.6, Q + y - 0.04, -54], [-15.0, Q + y, -46]);
    for (let z = -53.8; z < -46.3; z += 0.22 + ((z * 7) % 0.13 + 0.13) * 0.3) set.box('bottle', [-15.45, Q + y, z], [-15.3, Q + y + 0.26 + ((z * 13) % 0.1 + 0.1) * 0.6, z + 0.12]);
  }
  for (let z = -53; z <= -47; z += 1.5) { set.box('brass', [-12.85, Q, z - 0.05], [-12.75, Q + 0.75, z + 0.05]); set.box('velvet', [-13.1, Q + 0.75, z - 0.25], [-12.5, Q + 0.85, z + 0.25]); }
  // Booths along the east wall: a low bench, a high back and a round table each.
  for (const z of [-53.5, -50, -46.5]) {
    set.box('velvet', [14.2, Q, z - 1.4], [15.6, Q + 0.5, z + 1.4]);
    set.box('velvet', [15.2, Q + 0.5, z - 1.4], [15.6, Q + 1.6, z + 1.4]);
    set.box('wood', [12.6, Q + 0.72, z - 0.6], [13.8, Q + 0.78, z + 0.6]);
    set.box('brass', [13.15, Q, z - 0.05], [13.25, Q + 0.72, z + 0.05]);
  }
  // Columns with brass bands, and tables on the floor.
  for (const x of [-8, 8]) for (const z of [-52, -47.5]) pillar(set, x, z, Q, Q + 7.6, 0.6, 'brick', 'brass');
  for (const [x, z] of [[-5, -50], [5, -49], [-4.5, -46.5], [4.5, -52]] as const) {
    set.box('wood', [x - 0.5, Q + 0.72, z - 0.5], [x + 0.5, Q + 0.78, z + 0.5]);
    set.box('brass', [x - 0.05, Q, z - 0.05], [x + 0.05, Q + 0.72, z + 0.05]);
  }
  // Sconces on all four walls, and lamps from the ceiling.
  for (const x of [-14, -8, 0, 8, 14]) {
    if (Math.abs(x) > 9) sign(set, [x, Q + 5.8, -55.55], [0.8, 0.4], 'accent.lampCrimson');
    sign(set, [x, Q + 5.8, -44.45], [0.8, 0.4], 'accent.lampMagenta');
  }
  for (const z of [-53, -49, -45.8]) { sign(set, [15.55, Q + 3.6, z], [0.06, 0.5], 'accent.lampAmber'); }
  const velvetLamps = [[-4, -51], [4, -51], [-4, -47], [4, -47], [0, -53.5]].map(([x, z]) => pendant(set, x!, z!, Q + 7.6, 2.2, 'accent.lampAmber', 'brass'));
  // A dim magenta strip under the bar's lip and along the stage edge.
  set.box('accent.lampMagenta', [-13.42, Q + 0.12, -54], [-13.38, Q + 0.18, -46]);
  set.box('accent.lampCrimson', [-9, Q + 0.12, -53.42], [9, Q + 0.18, -53.38]);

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
  lightCones(root, velvetLamps.map(l => ({ position: l.position, color: 0xffb547 })), 2.6, 0.9).name = 'velvetCones';
  shadeCeiling(root, 'velvetCeiling');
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
    interiors: [velvetBox],
    rainDensity: 0.12,   // under the Glass slab: drips through the grates, not rain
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
