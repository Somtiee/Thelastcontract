// Crownfall Spire: a spiral stair with 3 landing arenas for escalating waves, and the Crown Chamber (bone white, gold,
// deep night blue) with a dormant Crownfall core prop and the Shard socket. Bible §3.5, §5.9.

import * as THREE from 'three';
import { BlockSet, registerMaterials, makeMaterials, lamps, rail, skyline, skylineWindows, lightCones, stair, sign } from '../kit/kit';
import { marbleTexture, nightCityTexture } from '../kit/textures';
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

  // ------------------------------------------------------------- base and spiral ramp
  // A base platform 32 m across, and a spiral ramp that climbs the outside of the landings to the Crown Chamber's door.
  // Dec 2026 fix: the ramp used to rise 1.5 m a turn (4.5 m in all) inside the landing ring, and the landing markers
  // stood over the ring's hollow centre, so nothing above the first landing could be reached on foot and the ending
  // could not be played. Now: 2.5 turns at radius 12.5 m (outside the landings, inside the base), 20 m of rise, about
  // an 8 % grade in 0.11 m steps. It passes each landing at that landing's height: +4 m at +Z, +10 m at +X, +16 m at
  // -Z, and the chamber's doorway (+20 m, +Z); a short bridge joins it to each.
  set.box('concrete', [-16, -0.3, -16], [16, 0, 16]);                  // base floor
  const RAMP_R = 12.5, RAMP_W = 3.4, RAMP_TURNS = 2.5, RAMP_SEGS = 72, RAMP_RISE = 20;
  const RAMP_A0 = -Math.PI / 2;                                         // the foot of the ramp is at -Z
  const rampN = Math.round(RAMP_TURNS * RAMP_SEGS);
  for (let i = 0; i < rampN; i++) {
    const a = RAMP_A0 + ((i + 0.5) / RAMP_SEGS) * Math.PI * 2;
    const top = ((i + 1) / rampN) * RAMP_RISE;
    const w = (2 * Math.PI * RAMP_R) / RAMP_SEGS + 0.12;
    const cx = Math.cos(a) * RAMP_R, cz = Math.sin(a) * RAMP_R;
    set.box('concrete', [cx - w / 2, Math.max(0, top - 0.45), cz - RAMP_W / 2], [cx + w / 2, top, cz + RAMP_W / 2], -a - Math.PI / 2);
  }
  // Bridges from the ramp's inner edge onto each landing, and the porch at the chamber door.
  set.box('concrete', [-1.7, 3.8, 9.4], [1.7, 4.0, 11.4]);             // landing 1 (+4 m, +Z)
  set.box('concrete', [9.4, 9.8, -1.7], [11.4, 10.0, 1.7]);            // landing 2 (+10 m, +X)
  set.box('concrete', [-1.7, 15.8, -11.4], [1.7, 16.0, -9.4]);         // landing 3 (+16 m, -Z)
  set.box('concrete', [-1.7, 19.8, 9.0], [1.7, 20.0, 14.2]);           // porch at the Crown Chamber door (+20 m, +Z)
  // Central column (bone-white marble). Registered here so it is lit like stone rather than glowing flat.
  set.material('column', new THREE.MeshStandardMaterial({ color: 0xffffff, map: marbleTexture('#e4ddcf', 2, 3, false), roughness: 0.3, metalness: 0.05 }), 'concrete');
  set.box('column', [-1.0, 0, -1.0], [1.0, 20, 1.0]);

  // Three landing arenas: solid discs about 20 m across round the column (a ring of slabs on a square core), so a
  // fight cannot drop a player through the middle.
  for (const [y, r] of [[4, 11], [10, 11], [16, 11]] as const) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
      const cx = Math.cos((a + a1) / 2) * r * 0.75, cz = Math.sin((a + a1) / 2) * r * 0.75;
      set.box('concrete', [cx - 2.0, y - 0.2, cz - 2.0], [cx + 2.0, y, cz + 2.0]);
    }
    set.box('concrete', [-6.6, y - 0.2, -6.6], [6.6, y, 6.6]);
  }

  // ------------------------------------------------------------- Crown Chamber at the top (+20 m)
  // Dec 2026: a closed chamber (it was an open ring of posts with rain falling in). A drum wall of 48 panels with
  // tall night-blue windows and a doorway facing +Z, bone-marble ribs with gold sconces, a stepped coffered dome
  // with an oculus, and a marble floor with gold radial inlay. The marble is lit, not glowing: only the inlay, the
  // sconces and the core's seams emit.
  const T = 20;
  // Bearings of the three Charter lamps: clear of the doorway (+Z, 90°) and of the conversation camera, which looks
  // from the door side toward Nera at -Z; the 250° lamp stands behind her.
  const CHARTER_LAMPS = [10, 130, 250];
  // Dec 2026 (players called it unfinished): veined marble in 1 m slabs, the city at night in the windows.
  set.material('marble', new THREE.MeshStandardMaterial({ color: 0xffffff, map: marbleTexture('#e4ddcf', 2, 7, true), roughness: 0.26, metalness: 0.05 }), 'concrete');
  set.material('spireDome', new THREE.MeshStandardMaterial({ color: 0x141a2c, roughness: 0.7, metalness: 0.1 }), 'concrete');
  set.material('nightPane', new THREE.MeshStandardMaterial({ color: 0x020308, emissive: 0xffffff, emissiveMap: nightCityTexture(8, 6, T + 1.2), emissiveIntensity: 0.85, roughness: 0.12, metalness: 0.3 }), 'glass', false);
  set.material('brass', new THREE.MeshStandardMaterial({ color: 0x9a7634, roughness: 0.34, metalness: 0.85 }), 'metal');
  set.material('lampGlass', new THREE.MeshStandardMaterial({ color: 0x2a1d08, emissive: 0xffc46e, emissiveIntensity: 2.4, roughness: 0.3 }), 'metal', false);
  const ring = (key: string, R: number, y0: number, y1: number, depth: number, n: number, skip?: (i: number) => boolean) => {
    const w = (2 * Math.PI * R) / n + 0.08;
    for (let i = 0; i < n; i++) {
      if (skip?.(i)) continue;
      const a = ((i + 0.5) / n) * Math.PI * 2, cx = Math.cos(a) * R, cz = Math.sin(a) * R;
      set.box(key, [cx - w / 2, y0, cz - depth / 2], [cx + w / 2, y1, cz + depth / 2], -a - Math.PI / 2);
    }
  };
  // Floor: marble disc (radial tiles) with gold inlay spokes and a gold ring.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
    const cx = Math.cos((a + a1) / 2) * 7.5, cz = Math.sin((a + a1) / 2) * 7.5;
    set.box('marble', [cx - 1.7, T - 0.2, cz - 1.7], [cx + 1.7, T, cz + 1.7]);
  }
  set.box('marble', [-6, T - 0.2, -6], [6, T, 6]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    set.box('accent.gold', [Math.cos(a) * 6 - 2.2, T, Math.sin(a) * 6 - 0.03], [Math.cos(a) * 6 + 2.2, T + 0.012, Math.sin(a) * 6 + 0.03], -a);
  }
  ring('accent.gold', 3.2, T, T + 0.012, 0.08, 32);
  ring('accent.gold', 9.0, T, T + 0.012, 0.08, 48);
  // Crownfall core: a tall dormant cylinder on a gold plinth at the centre, with lit seams.
  set.box('accent.gold', [-1.5, T, -1.5], [1.5, T + 0.6, 1.5]);
  set.box('marble', [-0.9, T + 0.6, -0.9], [0.9, T + 5.2, 0.9]);
  for (const y of [1.6, 2.9, 4.2]) set.box('accent.bone', [-0.93, T + y, -0.93], [0.93, T + y + 0.05, 0.93]);
  // Shard socket: a slim open slot on top.
  set.box('accent.gold', [-0.3, T + 5.2, -0.1], [0.3, T + 5.4, 0.1]);
  // The drum: 48 panels, windows in every fourth, a doorway at +Z (panels 11–12).
  const RW = 10.2, door = (i: number) => i === 11 || i === 12;
  ring('spireDome', RW, T, T + 9, 0.5, 48, i => i % 4 === 2 || door(i));
  ring('spireDome', RW, T, T + 1.2, 0.5, 48, i => i % 4 !== 2);
  ring('nightPane', RW, T + 1.2, T + 7.2, 0.1, 48, i => i % 4 !== 2);
  ring('spireDome', RW, T + 7.2, T + 9, 0.5, 48, i => i % 4 !== 2);
  ring('spireDome', RW, T + 3.6, T + 9, 0.5, 48, i => !door(i));
  // Ribs: bone marble pilasters between the windows, each with a gold sconce.
  for (let i = 0; i < 12; i++) {
    const a = ((i * 4 + 0.5) / 48) * Math.PI * 2;
    if (i === 3) continue;   // the doorway
    const cx = Math.cos(a) * 9.75, cz = Math.sin(a) * 9.75;
    set.box('marble', [cx - 0.3, T, cz - 0.3], [cx + 0.3, T + 9, cz + 0.3], -a);
    set.box('marble', [cx - 0.45, T, cz - 0.45], [cx + 0.45, T + 0.5, cz + 0.45], -a);            // plinth
    set.box('brass', [cx - 0.38, T + 0.5, cz - 0.38], [cx + 0.38, T + 0.58, cz + 0.38], -a);
    set.box('marble', [cx - 0.42, T + 8.4, cz - 0.42], [cx + 0.42, T + 9, cz + 0.42], -a);        // capital
    set.box('brass', [cx - 0.36, T + 8.32, cz - 0.36], [cx + 0.36, T + 8.4, cz + 0.36], -a);
    const sx = Math.cos(a) * 9.35, sz = Math.sin(a) * 9.35;
    set.box('accent.gold', [sx - 0.18, T + 3.0, sz - 0.08], [sx + 0.18, T + 3.5, sz + 0.08], -a - Math.PI / 2);
  }
  // Dome: stepped coffers closing to an oculus ringed in gold.
  set.material('spireCeiling', new THREE.MeshStandardMaterial({ color: 0x10162a, roughness: 0.8 }), 'concrete');
  for (let k = 0; k < 6; k++) ring('spireCeiling', 10.4 - k * 1.45, T + 9 + k * 0.75, T + 9.75 + k * 0.75, 1.9, 48);
  ring('accent.gold', 2.9, T + 13.4, T + 13.6, 0.25, 32);
  // The Charter of Three Lamps (bible §2: VC 0–150, one Lamp-Warden per district): three tall bronze lamps stand
  // round the core, one toward each district, still lit. The Spire was the old Lamp Tower.
  for (const deg of CHARTER_LAMPS) {
    const a = THREE.MathUtils.degToRad(deg), lx = Math.cos(a) * 6.2, lz = Math.sin(a) * 6.2;
    set.box('marble', [lx - 0.4, T, lz - 0.4], [lx + 0.4, T + 0.35, lz + 0.4], -a);
    set.box('brass', [lx - 0.07, T + 0.35, lz - 0.07], [lx + 0.07, T + 2.6, lz + 0.07], -a);
    set.box('brass', [lx - 0.3, T + 2.6, lz - 0.3], [lx + 0.3, T + 2.7, lz + 0.3], -a);
    set.box('lampGlass', [lx - 0.22, T + 2.7, lz - 0.22], [lx + 0.22, T + 3.25, lz + 0.22], -a);
    set.box('brass', [lx - 0.3, T + 3.25, lz - 0.3], [lx + 0.3, T + 3.35, lz + 0.3], -a);
    set.box('brass', [lx - 0.12, T + 3.35, lz - 0.12], [lx + 0.12, T + 3.55, lz + 0.12], -a);
  }
  const chamberBox = new THREE.Box3(new THREE.Vector3(-10.5, T - 0.3, -10.5), new THREE.Vector3(10.5, T + 13.5, 10.5));

  // ------------------------------------------------------------- lamps
  const spireLamps = [
    ...lamps(set, [-15.4, -12], [-15.4, 12], 0, 6, 'accent.gold'),   // at the base's rim, clear of the ramp
    ...lamps(set, [15.4, -12], [15.4, 12], 0, 6, 'accent.gold')
  ];

  const root = set.build();
  root.name = 'spire';
  skyline(root, [0, 0], 110, 36, 0x05070e);
  skylineWindows(root, [0, 0], 110, 36, 0xD8B25A, 0.9, 23);
  const cones = new THREE.Group(); cones.name = 'lightCones.root';
  lightCones(cones, spireLamps, 6, 2.4);
  root.add(cones);
  // Moonlight through the oculus, falling on the core.
  lightCones(root, [{ position: V(0, T + 13.4, 0), color: 0x8fa6e0 }], 13.2, 3.2).name = 'oculusShaft';
  lightCones(root, CHARTER_LAMPS.map(deg => { const a = THREE.MathUtils.degToRad(deg); return { position: V(Math.cos(a) * 6.2, T + 3.0, Math.sin(a) * 6.2), color: 0xffc46e }; }), 3.0, 1.1).name = 'charterLampGlow';
  const shade = root.getObjectByName('spireCeiling') as THREE.Mesh | undefined; if (shade) shade.castShadow = false;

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
      spire_arena1: { pos: V(0, 4.2, 5), yaw: Math.PI },               // on each landing, beside its bridge
      spire_arena2: { pos: V(5, 10.2, 0), yaw: -Math.PI / 2 },
      spire_arena3: { pos: V(0, 16.2, -5), yaw: 0 },
      spire_chamber: { pos: V(0, T + 0.2, -4), yaw: 0 },
      spire_shard_socket: { pos: V(0, T + 5.5, 0), yaw: 0 }
    },
    interactables,
    water: [],
    interiors: [chamberBox],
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
