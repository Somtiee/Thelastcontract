// A stand-in for the Prologue's Old Veyra rooftops (bible §5.3), so New Game is playable now. Prompt 05 replaces it
// with the real district. Three roofs in a line: a run, a jump, a vault onto a water tank, a dash gap, and the signal
// box at the end. Sodium orange, verdigris and brick (§3.5). Everything here is code-built; nothing is fetched.

import * as THREE from 'three';
import { BlockSet, gridTexture } from './Blocks';
import { CollisionWorld } from './Collision';
import { events } from '../core/Events';
import type { Level } from './Level';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildStubRoof(): Level {
  const tex = (base: string, line: string, major: string) => new THREE.MeshStandardMaterial({ map: gridTexture(base, line, major), roughness: 0.55, metalness: 0.05 });
  const set = new BlockSet()
    .material('roof', tex('#2a2422', '#2f2826', '#352c29'))
    .material('brick', tex('#4A2A22', '#3e231c', '#55312a'))
    .material('verdigris', new THREE.MeshStandardMaterial({ color: 0x2F8F83, roughness: 0.6, metalness: 0.3 }), 'metal')
    .material('metal', new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.45, metalness: 0.6 }), 'metal')
    .material('wood', new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.8 }), 'wood')
    .material('sodium', new THREE.MeshStandardMaterial({ color: 0x1a0d04, emissive: 0xFF9A3C, emissiveIntensity: 2.4 }), 'metal', false)
    .material('teal', new THREE.MeshStandardMaterial({ color: 0x04100e, emissive: 0x2F8F83, emissiveIntensity: 2.0 }), 'metal', false)
    .material('far', new THREE.MeshStandardMaterial({ color: 0x0c0a0c, roughness: 1 }), 'concrete', false)
    .material('window', new THREE.MeshStandardMaterial({ color: 0x110804, emissive: 0xFF9A3C, emissiveIntensity: 0.9 }), 'concrete', false);

  // Roof A (spawn): 14 × 24 m at y = 0, on a brick block that falls 20 m to the street.
  const roof = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    set.box('roof', [x0, y - 0.3, z0], [x1, y, z1]);
    set.box('brick', [x0 + 0.1, y - 22, z0 + 0.1], [x1 - 0.1, y - 0.3, z1 - 0.1]);
    // Parapets 0.6 m (low enough to step-vault, high enough to frame the edge), with gaps where the route crosses.
    set.box('brick', [x0, y, z0], [x0 + 0.3, y + 0.6, z1]);
    set.box('brick', [x1 - 0.3, y, z0], [x1, y + 0.6, z1]);
  };
  roof(-7, 7, -12, 12, 0);
  set.box('brick', [-7, 0, -12], [7, 0.6, -11.7]);           // back wall of roof A
  // Roof B across a 3 m gap, 1 m lower. Roof C across a 6 m gap (sprint-jump or dash), level with B.
  roof(-6, 6, 15, 37, -1);
  roof(-8, 8, 43, 66, -1);
  set.box('brick', [-8, -1, 65.7], [8, 0, 66]);

  // Roof A: HVAC boxes, a 1.0 m vent to hop, a 1.8 m water tank plinth to vault.
  set.box('metal', [-5.5, 0, -6], [-3.5, 1.0, -3]);
  set.box('metal', [3, 0, 2], [6, 1.8, 5]);
  set.box('verdigris', [3.3, 1.8, 2.3], [5.7, 4.2, 4.7]);
  for (const x of [-6, 6]) set.box('wood', [x - 0.06, 0.6, -11], [x + 0.06, 3.2, -10.88]);   // laundry posts
  // Roof B: a stair of crates up to a 1.6 m ledge, and a skylight frame.
  for (let i = 0; i < 4; i++) set.box('wood', [-4, -1, 20 + i * 0.7], [-1, -1 + 0.35 * (i + 1), 20.7 + i * 0.7]);
  set.box('brick', [-4, -1, 22.8], [-1, 0.6, 26]);
  set.box('metal', [1.5, -1, 27], [4.5, -0.6, 31]);
  set.box('teal', [1.6, -0.6, 27.1], [4.4, -0.58, 30.9]);
  // Roof C: the tram signal box (Wraith's hideout), a shed with a lit window.
  set.box('brick', [-3, -1, 56], [3, 2.6, 62]);
  set.box('metal', [-3.3, 2.6, 55.7], [3.3, 2.8, 62.3]);
  set.box('window', [-1.2, 0.4, 55.98], [1.2, 1.6, 56.0]);

  // Sodium lamps along the parapets; teal signage on the far side.
  for (const z of [-8, 0, 8]) set.box('sodium', [6.62, 0.7, z - 0.2], [6.72, 1.0, z + 0.2]);
  for (const z of [20, 32]) set.box('sodium', [-5.72, -0.3, z - 0.2], [-5.62, 0, z + 0.2]);
  set.box('teal', [-7.72, 0.2, 48], [-7.62, 0.5, 52]);

  // Skyline: dark blocks with lit windows, beyond reach (no collision), cheap (two merged meshes).
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (22 + rnd() * 50), z = -30 + rnd() * 120, w = 6 + rnd() * 10, d = 6 + rnd() * 10, h = 4 + rnd() * 30;
    set.box('far', [x - w / 2, -24, z - d / 2], [x + w / 2, h, z + d / 2]);
    const rows = Math.floor(rnd() * 5);
    for (let r = 0; r < rows; r++) {
      const wy = -6 + rnd() * (h + 4), wz = z - d / 2 + 1 + rnd() * (d - 3);
      const fx = side > 0 ? x - w / 2 - 0.02 : x + w / 2;
      set.box('window', [fx, wy, wz], [fx + 0.02, wy + 1.1, wz + 1.6]);
    }
  }

  const root = set.build();
  root.name = 'stub-roof';
  // Wet roofs: a dark puddle layer, drawn only.
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.55 });
  for (const [x, z, w, d] of [[-1, -4, 4, 3], [0, 30, 5, 2.5], [2, 48, 3, 4]] as const) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, (z > 12 ? -1 : 0) + 0.01, z);
    p.userData.noCollide = true;
    p.receiveShadow = true;
    root.add(p);
  }

  const collision = new CollisionWorld();
  collision.add(root);
  collision.build();

  return {
    name: 'stub-roof',
    root, collision,
    spawn: { pos: V(0, 0, -8), yaw: 0 },
    points: { roofA: { pos: V(0, 0, -8), yaw: 0 }, roofB: { pos: V(0, -1, 17), yaw: 0 }, roofC: { pos: V(0, -1, 46), yaw: 0 } },
    interactables: [
      {
        id: 'stub-signal-box', prompt: 'Read', position: V(0, 0.4, 55.6),
        onInteract: () => events.emit('notice', { text: 'The tram signal box. The Prologue proper arrives with the next build.', ms: 3200 })
      }
    ],
    water: [],
    killY: -18,
    look: { background: 0x1a1210, fog: 0x231814, fogDensity: 0.011, hemiSky: 0x8a96b0, hemiGround: 0x2a160e, hemi: 1.0, sun: 1.4, sunColor: 0xffc79a, exposure: 1.1, rim: 2.6, rimColor: 0x9fd4ff },
    dispose() {
      root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose(); } });
      collision.dispose();
    }
  };
}
