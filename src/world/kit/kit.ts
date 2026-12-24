// Shared kit for every Veyra district (bible §11.3, §3.5). Procedural meshes built in code and merged per material
// so a district ships as a handful of draw calls. Nothing is fetched. Prompts 06–09 only read these ids and groups:
// the kit never knows about them.
//
// What this holds:
//   - BlockSet (buildings and props), carried over from Blocks.ts.
//   - Palette and material presets per district.
//   - A readable set of helpers for building modules, parapets, lamps, light cones, laundry lines, pipes, rails,
//     canal walls, boats, trams and signs.
//
// Materials are shared across districts where the surface is the same (brick, concrete, asphalt, metal, water).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BlockSet, gridTexture } from '../Blocks';
export { BlockSet, gridTexture };

/** Hex colours per district, bible §3.5. */
export const PALETTE = {
  oldVeyra: { sodium: 0xFF9A3C, verdigris: 0x2F8F83, brick: 0x4A2A22, bg: 0x1a1210, fog: 0x231814 },
  underline: { magenta: 0xFF3D8B, crimson: 0xB0123A, amber: 0xFFB547, bg: 0x120A14, fog: 0x1a0c18, water: 0x0a0d1a },
  glass: { cyan: 0x7FD8FF, white: 0xEAF4FF, steel: 0x1B2A3A, bg: 0x0a0f18, fog: 0x0e1420 },
  spire: { bone: 0xF3EEE4, gold: 0xD8B25A, nightBlue: 0x0B1020, bg: 0x060814, fog: 0x080c18 }
};

/** Standard materials, shared across districts so merging stays effective. */
export function makeMaterials(district: 'oldVeyra' | 'underline' | 'glass' | 'spire') {
  const p = PALETTE[district];
  const t = (base: string, line: string, major: string) => new THREE.MeshStandardMaterial({ map: gridTexture(base, line, major), roughness: 0.6, metalness: 0.06 });
  const base = {
    brick: t('#4A2A22', '#3e231c', '#55312a'),
    concrete: t('#2a2822', '#2f2a26', '#36302a'),
    roof: t('#1f1a18', '#251f1c', '#2b2420'),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.3, metalness: 0.2 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.42, metalness: 0.65 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.6 }),
    water: new THREE.MeshStandardMaterial({ color: ('water' in p ? (p as { water: number }).water : 0x101020), roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.85 }),
    puddle: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.55 }),
    far: new THREE.MeshStandardMaterial({ color: 0x0c0a10, roughness: 1 }),
    window: new THREE.MeshStandardMaterial({ color: 0x110804, emissive: 0xFF9A3C, emissiveIntensity: 0.9 }),
    verdigris: new THREE.MeshStandardMaterial({ color: PALETTE.oldVeyra.verdigris, roughness: 0.55, metalness: 0.4 })
  };
  const emit = (hex: number, intensity = 2.4) => new THREE.MeshStandardMaterial({ color: 0x050505, emissive: hex, emissiveIntensity: intensity, toneMapped: false });
  const accents = {
    oldVeyra: { lamp: emit(PALETTE.oldVeyra.sodium, 2.4), signTeal: emit(PALETTE.oldVeyra.verdigris, 2.0), glyph: emit(0xffeab8, 1.3) },
    underline: { lampMagenta: emit(PALETTE.underline.magenta, 2.6), lampCrimson: emit(PALETTE.underline.crimson, 2.2), lampAmber: emit(PALETTE.underline.amber, 2.4), neon: emit(PALETTE.underline.magenta, 3.2) },
    glass: { cyan: emit(PALETTE.glass.cyan, 2.8), white: emit(PALETTE.glass.white, 2.0), amber: emit(0xffd17a, 1.8) },
    spire: { gold: emit(PALETTE.spire.gold, 2.6), bone: emit(PALETTE.spire.bone, 1.6) }
  }[district];
  return { ...base, accents, palette: p };
}

export type KitMaterials = ReturnType<typeof makeMaterials>;

/** Register every shared material on a BlockSet; call once before box() calls. */
export function registerMaterials(set: BlockSet, mats: KitMaterials): BlockSet {
  set.material('brick', mats.brick)
    .material('concrete', mats.concrete)
    .material('roof', mats.roof)
    .material('asphalt', mats.asphalt)
    .material('metal', mats.metal, 'metal')
    .material('wood', mats.wood, 'wood')
    .material('glass', mats.glass, 'glass')
    .material('water', mats.water, 'water', false)
    .material('puddle', mats.puddle, 'concrete', false)
    .material('far', mats.far, 'concrete', false)
    .material('window', mats.window, 'concrete', false)
    .material('verdigris', mats.verdigris, 'metal');
  const a = mats.accents as unknown as Record<string, THREE.MeshStandardMaterial>;
  for (const [k, v] of Object.entries(a)) set.material('accent.' + k, v, 'metal', false);
  return set;
}

// ---------------------------------------------------------------- building modules
/** A tenement/office block: `h` metres tall, with emissive window strips. 2–3 draw calls max (merged into the set). */
export function buildingModule(
  set: BlockSet,
  pos: [number, number, number],
  size: [number, number, number],
  opts: { style: 'brick' | 'concrete' | 'steel'; floors?: number; window?: string; parapet?: number } = { style: 'brick' }
): void {
  const [x, y, z] = pos, [w, h, d] = size;
  const key = opts.style === 'brick' ? 'brick' : opts.style === 'steel' ? 'metal' : 'concrete';
  set.box(key, [x, y, z], [x + w, y + h, z + d]);
  const floors = opts.floors ?? Math.max(1, Math.floor(h / 3));
  const win = opts.window ?? 'window';
  for (let f = 0; f < floors; f++) {
    const fy = y + 0.7 + f * (h / floors);
    for (let side = 0; side < 4; side++) {
      const horiz = side === 0 || side === 2;
      const a = horiz ? w : d, k = horiz ? x : z;
      for (let i = 0; i < Math.floor(a / 1.6); i++) {
        const t = k + 0.6 + i * 1.6;
        if (side === 0) set.box(win, [t, fy, z - 0.02], [t + 1.0, fy + 0.8, z + 0.02]);
        else if (side === 1) set.box(win, [x + w - 0.02, fy, t], [x + w + 0.02, fy + 0.8, t + 1.0]);
        else if (side === 2) set.box(win, [t, fy, z + d - 0.02], [t + 1.0, fy + 0.8, z + d + 0.02]);
        else set.box(win, [x - 0.02, fy, t], [x + 0.02, fy + 0.8, t + 1.0]);
      }
    }
  }
  if (opts.parapet) {
    const p = opts.parapet;
    set.box(key, [x, y + h, z], [x + w, y + h + p, z + 0.3]);
    set.box(key, [x, y + h, z + d - 0.3], [x + w, y + h + p, z + d]);
    set.box(key, [x, y + h, z], [x + 0.3, y + h + p, z + d]);
    set.box(key, [x + w - 0.3, y + h, z], [x + w, y + h + p, z + d]);
  }
}

/** A pair of lamp posts along a straight (x0,z0) → (x1,z1) line, spaced every `spacing` metres. Returns a group of
 *  emissive heads for the Weather light-cone pass to attach to. */
export function lamps(set: BlockSet, from: [number, number], to: [number, number], y: number, spacing: number, accentKey: string): { position: THREE.Vector3; color: number }[] {
  const [x0, z0] = from, [x1, z1] = to;
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / spacing));
  const nx = dz / len, nz = -dx / len;        // perpendicular (lamp arm side)
  const out: { position: THREE.Vector3; color: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = x0 + dx * t, pz = z0 + dz * t;
    set.box('metal', [px - 0.04, y, pz - 0.04], [px + 0.04, y + 2.4, pz + 0.04]);
    set.box('metal', [px - 0.04, y + 2.4, pz - 0.04], [px + 0.44 * nx, y + 2.5, pz + 0.44 * nz]);
    const hx = px + 0.4 * nx, hz = pz + 0.4 * nz;
    set.box(accentKey, [hx - 0.08, y + 2.25, hz - 0.08], [hx + 0.08, y + 2.45, hz + 0.08]);
    out.push({ position: new THREE.Vector3(hx, y + 2.35, hz), color: emissiveColorOf(set, accentKey) });
  }
  return out;
}

/** A stair of steps along +Z, width `w`, rising `rise` per step, `steps` steps. */
export function stair(set: BlockSet, base: [number, number, number], w: number, steps: number, rise: number, run: number, key = 'concrete'): void {
  const [x, y, z] = base;
  for (let i = 0; i < steps; i++) set.box(key, [x, y + i * rise, z + i * run], [x + w, y + (i + 1) * rise, z + (i + 1) * run]);
}

/** Thin pipe along a straight segment (visual, no collision). */
export function pipe(set: BlockSet, a: [number, number, number], b: [number, number, number], radius = 0.06, key = 'metal'): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  if (Math.abs(dy) > 0.01) {
    const minY = Math.min(a[1], b[1]), maxY = Math.max(a[1], b[1]);
    set.box(key, [a[0] - radius, minY, a[2] - radius], [a[0] + radius, maxY, a[2] + radius]);
  } else {
    const min: [number, number, number] = [Math.min(a[0], b[0]) - (dx === 0 ? radius : 0), a[1] - radius, Math.min(a[2], b[2]) - (dz === 0 ? radius : 0)];
    const max: [number, number, number] = [Math.max(a[0], b[0]) + (dx === 0 ? radius : 0), a[1] + radius, Math.max(a[2], b[2]) + (dz === 0 ? radius : 0)];
    set.box(key, min, max);
  }
}

/** Laundry line between two posts, with N draping bits of cloth. */
export function laundryLine(set: BlockSet, a: [number, number, number], b: [number, number, number], pieces = 6, key = 'wood'): void {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  for (let i = 1; i < pieces; i++) {
    const t = i / pieces, cx = a[0] + dx * t, cz = a[2] + dz * t;
    set.box(key, [cx - 0.22, a[1] - 0.6, cz - 0.02], [cx + 0.22, a[1], cz + 0.02]);
  }
}

/** Canal wall along +Z: concrete wall above water, metal rail on top. */
export function canalWall(set: BlockSet, x: number, z0: number, z1: number, topY: number): void {
  set.box('concrete', [x, topY - 2.2, z0], [x + 0.4, topY, z1]);
  set.box('metal', [x - 0.02, topY, z0], [x + 0.42, topY + 0.08, z1]);
}

/** A small flat-bottomed boat: a stretched trough. */
export function boat(set: BlockSet, pos: [number, number, number], yaw = 0, key = 'wood'): void {
  const [x, y, z] = pos;
  set.box(key, [x - 1.1, y, z - 2.6], [x + 1.1, y + 0.3, z + 2.6], yaw);
  set.box(key, [x - 1.1, y + 0.3, z - 2.6], [x - 0.9, y + 0.6, z + 2.6], yaw);
  set.box(key, [x + 0.9, y + 0.3, z - 2.6], [x + 1.1, y + 0.6, z + 2.6], yaw);
}

// ---------------------------------------------------------------- additive light cones under lamps and signs
/** Add additive cone meshes under lamp heads so bright emissives read as volumetric at night.
 *  Returns the cone group so the weather module can tick its noise. */
/** A light shaft in rain: brightest at the lamp, fading toward the floor, soft at its silhouette edges and gone when
 *  the camera is inside or right next to it (it had read as a solid lampshade in close conversation shots). */
function coneMaterial(color: number, length: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uLen: { value: length }, uOpacity: { value: 0.2 } },
    vertexShader: `
      uniform float uLen; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        vY = clamp(-position.y / uLen, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(-vV))), 1.6);
        float fall = pow(1.0 - vY, 1.7);
        float near = smoothstep(0.8, 4.0, length(vV));
        gl_FragColor = vec4(uColor * uOpacity * edge * fall * near, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
}

export function lightCones(parent: THREE.Group, lights: { position: THREE.Vector3; color: number }[], length = 6, baseRadius = 2.4): THREE.Group {
  const group = new THREE.Group();
  group.name = 'lightCones';
  const geo = new THREE.ConeGeometry(baseRadius, length, 20, 1, true);
  geo.translate(0, -length / 2, 0);
  for (const l of lights) {
    const mat = coneMaterial(l.color, length);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(l.position);
    m.userData.noCollide = true;
    m.renderOrder = 3;
    group.add(m);
  }
  parent.add(group);
  return group;
}

// ---------------------------------------------------------------- skyline cards
/** A ring of instanced far towers that suggest a megacity (bible §11.3). No collision. */
export function skyline(parent: THREE.Group, centre: [number, number], radius: number, count: number, farColor: number, seed = 1): void {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: farColor, roughness: 1 });
  const mesh = new THREE.InstancedMesh(g, mat, count);
  mesh.userData.noCollide = true;
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.3;
    const r = radius + rnd() * 30;
    const x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r;
    const w = 8 + rnd() * 12, d = 8 + rnd() * 12, h = 14 + rnd() * 60;
    _p.set(x, h / 2 - 8, z); _s.set(w, h, d); _q.identity();
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  parent.add(mesh);
}

/** Skyline window lights: a flat emissive quad per tower side, giving the skyline a cheap "windows at night" look. */
export function skylineWindows(parent: THREE.Group, centre: [number, number], radius: number, count: number, color: number, intensity: number, seed = 2): void {
  const geo = mergeGeometries(skylineWindowGeos(centre, radius, count, seed), false);
  if (!geo) return;
  const mat = new THREE.MeshStandardMaterial({ color: 0x040405, emissive: color, emissiveIntensity: intensity, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noCollide = true;
  parent.add(mesh);
}
function skylineWindowGeos(centre: [number, number], radius: number, count: number, seed: number): THREE.BufferGeometry[] {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.3, r = radius + rnd() * 30;
    const x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r, h = 14 + rnd() * 50;
    const rows = 3 + Math.floor(rnd() * 5);
    for (let j = 0; j < rows; j++) {
      const wy = -6 + rnd() * h, wz = z - 3 + rnd() * 6;
      const g = new THREE.PlaneGeometry(0.1, 1.0);
      g.lookAt(new THREE.Vector3(centre[0] - x, 0, centre[1] - z));
      g.translate(x, wy, wz);
      out.push(g);
    }
  }
  return out;
}

// ---------------------------------------------------------------- rails
/** A rail along +Z, with uprights every 1.5 m. */
export function rail(set: BlockSet, x: number, y: number, z0: number, z1: number, key = 'metal'): void {
  set.box(key, [x - 0.02, y + 0.9, z0], [x + 0.02, y + 1.0, z1]);
  for (let z = z0; z <= z1 + 1e-3; z += 1.5) set.box(key, [x - 0.02, y, z - 0.02], [x + 0.02, y + 0.9, z + 0.02]);
}

// ---------------------------------------------------------------- emissive sign plate
/** A flat emissive panel facing -Z (its front). Useful for shopfront neon, broadcast screens and posters. */
export function sign(set: BlockSet, pos: [number, number, number], size: [number, number], accentKey: string): void {
  const [x, y, z] = pos, [w, h] = size;
  set.box(accentKey, [x - w / 2, y, z - 0.03], [x + w / 2, y + h, z + 0.03]);
}

// helpers
function emissiveColorOf(set: BlockSet, key: string): number {
  // BlockSet's types are private; we only need a rough colour for the cone. Sniff from the first material we saved.
  const m = (set as unknown as { groups: Map<string, { mat: THREE.MeshStandardMaterial }> }).groups.get(key)?.mat;
  return (m?.emissive?.getHex?.() ?? 0xffffff);
}
