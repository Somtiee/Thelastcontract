// Interior kit (Dec 2026 environment pass). A player reported that Sera's hall read as indoors with no walls and rain
// falling inside; several interiors were solid blocks or open boxes. These helpers build a real room (floor, four
// walls with door and window openings, a ceiling) plus the dressing that makes it read as a place: pillars, shelving
// with boxed records, pendant lamps, desks and paper. Everything is merged into the district's BlockSet, so a room
// adds a handful of draw calls. Each room returns its inside volume, which stops the rain there (render/Weather.ts)
// and muffles the outside sound (audio/Ambience.ts).

import * as THREE from 'three';
import type { BlockSet } from '../Blocks';

export type Side = '+x' | '-x' | '+z' | '-z';
/** An opening in one wall: from `a` to `b` along the wall (world x for ±z walls, world z for ±x walls), from `y0` to
 *  `y1` above the room's floor level. A door has y0 = 0. */
export interface Opening { side: Side; a: number; b: number; y0: number; y1: number }

export interface RoomSpec {
  min: [number, number, number];
  max: [number, number, number];
  wall: string;
  ceiling: string;          // register it with collide on; call shadeCeiling() after build so it casts no shadow
  floor?: string;
  thick?: number;
  openings?: Opening[];
}

/** Build a hollow room. Walls stand inside [min, max]; the ceiling slab is the top `thick` of the box. */
export function room(set: BlockSet, r: RoomSpec): THREE.Box3 {
  const t = r.thick ?? 0.4;
  const [x0, y0, z0] = r.min, [x1, y1, z1] = r.max;
  const top = y1 - t;
  if (r.floor) set.box(r.floor, [x0, y0 - 0.3, z0], [x1, y0, z1]);
  set.box(r.ceiling, [x0, top, z0], [x1, y1, z1]);
  const wall = (side: Side) => {
    const ops = (r.openings ?? []).filter(o => o.side === side).sort((p, q) => p.a - q.a);
    const along = side === '+z' || side === '-z';
    const lo = along ? x0 : z0 + t, hi = along ? x1 : z1 - t;
    const box = (a: number, b: number, ya: number, yb: number) => {
      if (b - a < 1e-3 || yb - ya < 1e-3) return;
      if (side === '+z') set.box(r.wall, [a, ya, z1 - t], [b, yb, z1]);
      else if (side === '-z') set.box(r.wall, [a, ya, z0], [b, yb, z0 + t]);
      else if (side === '+x') set.box(r.wall, [x1 - t, ya, a], [x1, yb, b]);
      else set.box(r.wall, [x0, ya, a], [x0 + t, yb, b]);
    };
    let cur = lo;
    for (const o of ops) {
      box(cur, o.a, y0, top);                       // solid run up to the opening
      box(o.a, o.b, y0, y0 + o.y0);                 // sill under it
      box(o.a, o.b, y0 + o.y1, top);                // lintel over it
      cur = o.b;
    }
    box(cur, hi, y0, top);
  };
  (['+x', '-x', '+z', '-z'] as const).forEach(wall);
  return new THREE.Box3(new THREE.Vector3(x0, y0 - 0.3, z0), new THREE.Vector3(x1, top, z1));
}

/** After set.build(): the named ceiling mesh casts no shadow, so the scene's key light still reaches faces inside. */
export function shadeCeiling(root: THREE.Object3D, key: string): void {
  const m = root.getObjectByName(key) as THREE.Mesh | undefined;
  if (m) m.castShadow = false;
}

/** A square pillar from floor to ceiling, with a plinth and a capital. */
export function pillar(set: BlockSet, x: number, z: number, y0: number, y1: number, w = 0.7, key = 'concrete', trim = 'metal'): void {
  set.box(key, [x - w / 2, y0, z - w / 2], [x + w / 2, y1, z + w / 2]);
  set.box(trim, [x - w / 2 - 0.08, y0, z - w / 2 - 0.08], [x + w / 2 + 0.08, y0 + 0.35, z + w / 2 + 0.08]);
  set.box(trim, [x - w / 2 - 0.1, y1 - 0.3, z - w / 2 - 0.1], [x + w / 2 + 0.1, y1, z + w / 2 + 0.1]);
}

/** Shelving against a wall along x (faceZ = +1 opens toward +z) or along z (axis 'z'), with boxes of records whose
 *  sizes vary by a seeded hash so the rows never repeat. */
export function shelving(set: BlockSet, o: { axis: 'x' | 'z'; at: number; from: number; to: number; y0: number; h: number; depth?: number; face: 1 | -1; boards?: number; wood?: string; box?: string; paper?: string; seed?: number }): void {
  const d = o.depth ?? 0.55, n = o.boards ?? 5, wood = o.wood ?? 'wood', boxKey = o.box ?? 'concrete';
  let seed = o.seed ?? 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const span = (a: number, b: number, c0: number, c1: number, ya: number, yb: number, key: string) => {
    // a..b along the shelf, c0..c1 across it (depth)
    if (o.axis === 'x') set.box(key, [a, ya, Math.min(c0, c1)], [b, yb, Math.max(c0, c1)]);
    else set.box(key, [Math.min(c0, c1), ya, a], [Math.max(c0, c1), yb, b]);
  };
  const back = o.at, front = o.at + o.face * d;
  // Uprights every ~2 m.
  const bays = Math.max(1, Math.round((o.to - o.from) / 2));
  for (let i = 0; i <= bays; i++) {
    const u = o.from + ((o.to - o.from) * i) / bays;
    span(u - 0.04, u + 0.04, back, front, o.y0, o.y0 + o.h, wood);
  }
  span(o.from, o.to, back, back + o.face * 0.04, o.y0, o.y0 + o.h, wood);   // back panel
  for (let k = 0; k < n; k++) {
    const y = o.y0 + 0.15 + (k * (o.h - 0.2)) / (n - 1);
    span(o.from, o.to, back, front, y - 0.03, y, wood);
    if (k === n - 1) break;
    // Boxes of records on the board, with gaps; now and then a slumped stack of loose paper.
    let u = o.from + 0.08;
    const room = (o.h - 0.2) / (n - 1) - 0.06;
    while (u < o.to - 0.3) {
      const w = 0.28 + rnd() * 0.22, hh = room * (0.55 + rnd() * 0.35), dd = d * (0.7 + rnd() * 0.25);
      if (rnd() < 0.12) { u += w; continue; }
      const key = o.paper && rnd() < 0.18 ? o.paper : boxKey;
      span(u, Math.min(u + w, o.to - 0.06), back + o.face * 0.05, back + o.face * (0.05 + dd), y, y + (key === o.paper ? hh * 0.4 : hh), key);
      u += w + 0.03 + rnd() * 0.04;
    }
  }
}

/** A pendant lamp hanging from a ceiling: a cord, a shade and a glowing bulb. Returns where its cone starts. */
export function pendant(set: BlockSet, x: number, z: number, ceilY: number, drop: number, bulbKey: string, shade = 'metal'): { position: THREE.Vector3 } {
  const y = ceilY - drop;
  set.box(shade, [x - 0.015, y + 0.2, z - 0.015], [x + 0.015, ceilY, z + 0.015]);
  set.box(shade, [x - 0.32, y, z - 0.32], [x + 0.32, y + 0.22, z + 0.32]);
  set.box(bulbKey, [x - 0.18, y - 0.05, z - 0.18], [x + 0.18, y + 0.01, z + 0.18]);
  return { position: new THREE.Vector3(x, y - 0.05, z) };
}

/** A desk with legs and a few objects on it. `facing` turns it on the floor plan. */
export function desk(set: BlockSet, x: number, z: number, y0: number, w = 1.8, d = 0.85, opts: { wood?: string; paper?: string; lampKey?: string; rotY?: number } = {}): void {
  const wood = opts.wood ?? 'wood';
  const top = y0 + 0.78;
  set.box(wood, [x - w / 2, top - 0.05, z - d / 2], [x + w / 2, top, z + d / 2]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) set.box(wood, [x + sx * (w / 2 - 0.08) - 0.04, y0, z + sz * (d / 2 - 0.08) - 0.04], [x + sx * (w / 2 - 0.08) + 0.04, top - 0.05, z + sz * (d / 2 - 0.08) + 0.04]);
  set.box(wood, [x - w / 2 + 0.1, top - 0.35, z + d / 2 - 0.08], [x + w / 2 - 0.1, top - 0.06, z + d / 2 - 0.04]);   // modesty panel
  if (opts.paper) {
    set.box(opts.paper, [x - w * 0.35, top, z - d * 0.3], [x - w * 0.05, top + 0.06, z + d * 0.1]);
    set.box(opts.paper, [x + w * 0.05, top, z - d * 0.25], [x + w * 0.22, top + 0.14, z + d * 0.05]);
  }
  if (opts.lampKey) {
    set.box('metal', [x + w * 0.32, top, z - d * 0.3], [x + w * 0.36, top + 0.36, z - d * 0.26]);
    set.box(opts.lampKey, [x + w * 0.26, top + 0.32, z - d * 0.36], [x + w * 0.42, top + 0.38, z - d * 0.2]);
  }
}

/** Windows set into a wall opening: a dim night pane and mullions. */
export function windowPane(set: BlockSet, o: Opening, room: { min: [number, number, number]; max: [number, number, number] }, pane: string, frame = 'metal', thick = 0.4): void {
  const [x0, y0, z0] = room.min, [x1, , z1] = room.max;
  const mid = (side: Side) => side === '+z' ? z1 - thick / 2 : side === '-z' ? z0 + thick / 2 : side === '+x' ? x1 - thick / 2 : x0 + thick / 2;
  const c = mid(o.side);
  const along = o.side === '+z' || o.side === '-z';
  const put = (key: string, a: number, b: number, ya: number, yb: number, th: number) =>
    along ? set.box(key, [a, y0 + ya, c - th], [b, y0 + yb, c + th]) : set.box(key, [c - th, y0 + ya, a], [c + th, y0 + yb, b]);
  put(pane, o.a, o.b, o.y0, o.y1, 0.02);
  const n = Math.max(1, Math.round((o.b - o.a) / 0.9));
  for (let i = 1; i < n; i++) { const u = o.a + ((o.b - o.a) * i) / n; put(frame, u - 0.035, u + 0.035, o.y0, o.y1, 0.05); }
  put(frame, o.a, o.b, (o.y0 + o.y1) / 2 - 0.03, (o.y0 + o.y1) / 2 + 0.03, 0.05);
}
