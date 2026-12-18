// The movement greybox (?dev=greybox — dev and capture builds only; production never loads this module).
// It holds one of everything the feel tests measure: a 60 m run lane, ledges of 1.0 / 1.8 / 2.4 m, stairs, 3 m and
// 6 m gaps, 30° and 50° slopes, a 0.35 m step, a thin beam, shallow water, narrow corridors with low ceilings for the
// camera, and three interactables.

import * as THREE from 'three';
import { BlockSet, gridTexture } from './Blocks';
import { CollisionWorld } from './Collision';
import { events } from '../core/Events';
import type { Level, Spot } from './Level';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const spot = (x: number, y: number, z: number, yaw = 0): Spot => ({ pos: V(x, y, z), yaw });

/** Corridor path for the camera test (also exported so the test walks the same route). */
export const CORRIDOR: [number, number][] = [[-32, -30], [-32, -14], [-40, -14], [-40, 4], [-30, 4], [-30, 16]];
const CELL = 0.6;

export function buildGreybox(): Level {
  const mk = (base: string, line: string, major: string) => new THREE.MeshStandardMaterial({ map: gridTexture(base, line, major), roughness: 0.85, metalness: 0 });
  const set = new BlockSet()
    .material('floor', mk('#3a3f47', '#4a515b', '#5d6672'))
    .material('ledge', mk('#5a5148', '#6b6157', '#80745f'))
    .material('step', mk('#465a4f', '#557062', '#6d8a7a'))
    .material('wall', mk('#41475a', '#4f566b', '#636c86'))
    .material('ramp', mk('#5a4650', '#6d5662', '#866a79'))
    .material('metal', mk('#2f3a44', '#3b4855', '#51606f'), 'metal')
    .material('glow', new THREE.MeshStandardMaterial({ color: 0x0b1a22, emissive: 0x7fd8ff, emissiveIntensity: 1.6 }), 'metal', false);

  // Floor (top at y = 0).
  set.box('floor', [-70, -1, -70], [70, 0, 70]);
  // Run lane markers every 2 m (flush paint strips, decorative only).
  for (let z = -44; z <= 18; z += 2) set.box('glow', [-0.04, 0, z], [0.04, 0.005, z + 0.9]);

  // Ledges 1.0, 1.8 and 2.4 m, 4 × 4 m, approached from −Z.
  set.box('ledge', [-14, 0, -2], [-10, 1.0, 2]);
  set.box('ledge', [-20, 0, -2], [-16, 1.8, 2]);
  set.box('ledge', [-26, 0, -2], [-22, 2.4, 2]);

  // A 0.35 m step, a 0.5 m block, and a thin beam at 1.0 m for edge-jitter checks.
  set.box('step', [4.5, 0, -22], [7.5, 0.35, -18]);
  set.box('step', [4.5, 0, -14], [7.5, 0.5, -10]);
  set.box('metal', [5.85, 0, -4], [6.15, 1.0, 4]);

  // Stairs (8 × 0.2 m rise, 0.35 m tread) up to a 1.6 m platform, then a 3 m gap and a 6 m gap.
  for (let i = 0; i < 8; i++) set.box('step', [10.5, 0, -4 + 0.35 * i], [13.5, 0.2 * (i + 1), -1.2]);
  set.box('ledge', [10.5, 0, -1.2], [13.5, 1.6, 4]);
  set.box('ledge', [10.5, 0, 7], [13.5, 1.6, 11]);
  set.box('ledge', [10.5, 0, 17], [13.5, 1.6, 21]);

  // Slopes: 30° (walkable) and 50° (too steep), 8 m long, rising toward +Z from z = −10.
  set.ramp('ramp', [26, 0, -10], 4, 8, 30);
  set.ramp('ramp', [33, 0, -10], 4, 8, 50);

  // Shallow water (visual surface; the floor below collides). Footsteps and landings report 'water' here.
  const waterBox = new THREE.Box3(V(20, -0.5, -32), V(30, 0.3, -22));
  set.box('metal', [19.7, 0, -32.3], [30.3, 0.06, -32]);

  // Corridors: carve the path through a block of 0.6 m cells, and wall the cells beside it.
  const free = new Set<string>();
  const key = (i: number, j: number) => `${i},${j}`;
  const cellOf = (v: number) => Math.floor(v / CELL);
  for (let s = 0; s < CORRIDOR.length - 1; s++) {
    const [ax, az] = CORRIDOR[s]!, [bx, bz] = CORRIDOR[s + 1]!;
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 2));
    const half = s === 2 ? 0.6 : 0.9;          // the third leg is 1.2 m wide, the rest 1.8 m
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      for (let dx = -half; dx <= half - 1e-6; dx += CELL / 2) for (let dz = -half; dz <= half - 1e-6; dz += CELL / 2) free.add(key(cellOf(x + dx + 0.01), cellOf(z + dz + 0.01)));
    }
  }
  const walls = new Set<string>();
  for (const f of free) {
    const [i, j] = f.split(',').map(Number) as [number, number];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const k = key(i + di, j + dj); if (!free.has(k)) walls.add(k); }
  }
  for (const w of walls) {
    const [i, j] = w.split(',').map(Number) as [number, number];
    set.box('wall', [i * CELL, 0, j * CELL], [(i + 1) * CELL, 2.6, (j + 1) * CELL]);
  }
  // Low ceiling (2.1 m) over the second leg, a 2.6 m roof over the fourth.
  set.box('wall', [-41.2, 2.1, -15.2], [-30.8, 2.3, -12.8]);
  set.box('wall', [-41.2, 2.6, 2.8], [-28.8, 2.8, 5.2]);

  // Interactables: a terminal by the spawn, a door panel at the corridor mouth, a plaque on the stair platform.
  set.box('metal', [3.6, 0, -36.4], [4.4, 1.1, -35.6]);
  set.box('glow', [3.62, 0.8, -36.42], [4.38, 1.05, -36.40]);
  set.box('metal', [-33.4, 0.9, -31.3], [-33.0, 1.5, -31.1]);
  set.box('metal', [11.4, 1.6, 3.2], [12.6, 2.4, 3.4]);

  const root = set.build();
  root.name = 'greybox';
  const water = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x0f2a33, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.7 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(25, 0.12, -27);
  water.userData.noCollide = true;
  root.add(water);

  const collision = new CollisionWorld();
  collision.add(root);
  collision.build();

  const say = (text: string) => () => events.emit('notice', { text, ms: 2600 });
  return {
    name: 'greybox',
    root, collision,
    spawn: spot(0, 0, -40, 0),
    points: {
      lane: spot(0, 0, -40, 0),
      ledge10: spot(-12, 0, -6, 0),
      ledge18: spot(-18, 0, -6, 0),
      ledge24: spot(-24, 0, -6, 0),
      ledge10Top: spot(-12, 1.0, 1.0, 0),
      stairs: spot(12, 0, -8, 0),
      gap3: spot(12, 1.6, 2, 0),
      slope30: spot(28, 0, -14, 0),
      slope50: spot(35, 0, -14, 0),
      step35: spot(6, 0, -26, 0),
      beam: spot(6, 1.0, -3, 0),
      water: spot(25, 0, -36, 0),
      corridor: spot(CORRIDOR[0]![0], 0, CORRIDOR[0]![1], 0)
    },
    interactables: [
      { id: 'gb-terminal', prompt: 'Read', position: V(4, 1.0, -36), onInteract: say('Terminal: movement greybox. Q dash · Space jump · Shift sprint.') },
      { id: 'gb-door', prompt: 'Open', position: V(-33.2, 1.2, -31.2), onInteract: say('The panel clicks. The corridor is the camera test.') },
      { id: 'gb-plaque', prompt: 'Examine', position: V(12, 2.0, 3.2), onInteract: say('3 m gap: run and jump. 6 m gap: sprint, jump, or dash.') }
    ],
    water: [waterBox],
    killY: -30,
    look: { background: 0x1a1f28, fog: 0x1a1f28, fogDensity: 0.006, hemiSky: 0xb8c8e0, hemiGround: 0x20242c, hemi: 1.1, sun: 2.2, sunColor: 0xf0f2ff, exposure: 1.0 },
    dispose() {
      root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose(); } });
      collision.dispose();
    }
  };
}
