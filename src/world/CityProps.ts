// City dressing (Prompt 11 FINAL): Meshy-generated props (batch "city1") placed through each district so the
// streets and rooftops read as lived in, plus the Spire as a skyline landmark visible from every district.
// Placement is automatic and deterministic: around each route point, candidate spots are tested against the
// level's collision (a downward ray finds flat ground near the point's height; a sphere test keeps the spot
// clear), route markers keep a clear radius, and props keep apart. Each prop gets an invisible box collider,
// and the level's collision is rebuilt once. A model that fails to load is skipped; the level plays without it.

import * as THREE from 'three';
import type { Level } from './Level';
import { loadGltf } from '../render/Assets';

interface PropDef { file: string; size: number; axis: 'height' | 'length'; collide: boolean; foot: number }

export const PROPS: Record<string, PropDef> = {
  sedan:     { file: 'prop-hover-sedan',       size: 4.8, axis: 'length', collide: true,  foot: 2.6 },
  cruiser:   { file: 'prop-patrol-cruiser',    size: 5.0, axis: 'length', collide: true,  foot: 2.7 },
  stall:     { file: 'prop-noodle-stall',      size: 2.9, axis: 'height', collide: true,  foot: 1.8 },
  vending:   { file: 'prop-vending-machine',   size: 2.1, axis: 'height', collide: true,  foot: 0.8 },
  tank:      { file: 'prop-water-tank',        size: 6.5, axis: 'height', collide: true,  foot: 1.8 },
  ac:        { file: 'prop-ac-cluster',        size: 1.5, axis: 'height', collide: true,  foot: 1.6 },
  antenna:   { file: 'prop-antenna-mast',      size: 5.5, axis: 'height', collide: true,  foot: 1.0 },
  dumpster:  { file: 'prop-dumpster',          size: 1.5, axis: 'height', collide: true,  foot: 1.4 },
  crates:    { file: 'prop-cargo-crates',      size: 2.2, axis: 'height', collide: true,  foot: 1.5 },
  kiosk:     { file: 'prop-news-kiosk',        size: 2.8, axis: 'height', collide: true,  foot: 1.4 },
  booth:     { file: 'prop-phone-booth',       size: 2.5, axis: 'height', collide: true,  foot: 0.8 },
  barricade: { file: 'prop-barricade',         size: 1.3, axis: 'height', collide: true,  foot: 1.8 },
  billboard: { file: 'prop-rooftop-billboard', size: 6.5, axis: 'height', collide: true,  foot: 2.2 }
};

/** Which props each district uses, in the order they are dealt out. */
const MIX: Record<string, string[]> = {
  'old-veyra': ['tank', 'ac', 'crates', 'antenna', 'vending', 'dumpster', 'billboard', 'stall', 'sedan', 'kiosk', 'booth', 'ac'],
  underline: ['stall', 'vending', 'crates', 'dumpster', 'kiosk', 'booth', 'stall', 'cruiser', 'barricade'],
  glass: ['sedan', 'cruiser', 'barricade', 'vending', 'ac', 'antenna', 'billboard', 'booth', 'crates'],
  spire: ['barricade', 'crates', 'cruiser', 'barricade', 'ac', 'crates']
};
const MAX_PER_DISTRICT = 26;
const MARKER_CLEAR = 3.2;

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function normalise(src: THREE.Object3D, def: PropDef): THREE.Object3D {
  const obj = src.clone(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const along = def.axis === 'height' ? size.y : Math.max(size.x, size.z);
  const k = along > 1e-3 ? def.size / along : 1;
  obj.scale.multiplyScalar(k);
  box.setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.set(-c.x, -box.min.y, -c.z);         // centred on x/z, base on the ground
  const wrap = new THREE.Group();
  wrap.add(obj);
  obj.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.noCollide = true; }
  });
  return wrap;
}

export async function placeCityProps(level: Level, renderer: THREE.WebGLRenderer, district: string): Promise<number> {
  const mix = MIX[district];
  if (!mix) return 0;
  const need = [...new Set(mix)];
  const loaded = new Map<string, THREE.Object3D>();
  await Promise.all(need.map(async k => {
    try {
      const g = await loadGltf(renderer, `assets/models/city/${PROPS[k]!.file}.glb`);
      loaded.set(k, normalise(g.scene, PROPS[k]!));
    } catch (e) { console.warn('[city] skip', k, e); }
  }));
  if (!loaded.size) return 0;

  const group = new THREE.Group(); group.name = 'city-props';
  const colliders = new THREE.Group(); colliders.name = 'city-colliders';
  const markers = Object.values(level.points).map(p => p.pos).concat([level.spawn.pos]);
  const placed: Array<{ p: THREE.Vector3; r: number }> = [];
  const r = rng(district.length * 977 + 13);
  const down = new THREE.Vector3(0, -1, 0);
  const anchors = Object.entries(level.points).sort(([a], [b]) => a.localeCompare(b)).map(([, s]) => s.pos);
  if (!anchors.length) anchors.push(level.spawn.pos);
  let deal = 0;
  const probe = new THREE.Vector3();
  for (let pass = 0; pass < 3 && placed.length < MAX_PER_DISTRICT; pass++) {
    for (const a of anchors) {
      if (placed.length >= MAX_PER_DISTRICT) break;
      const kind = mix[deal % mix.length]!;
      const def = PROPS[kind]!;
      const proto = loaded.get(kind);
      if (!proto) { deal++; continue; }
      for (let attempt = 0; attempt < 10; attempt++) {
        const ang = r() * Math.PI * 2, dist = 4.5 + r() * 7 + pass * 3;
        probe.set(a.x + Math.cos(ang) * dist, a.y + 4, a.z + Math.sin(ang) * dist);
        const hit = level.collision.raycast(probe, down, 12);
        if (!hit || hit.normal.y < 0.92 || Math.abs(hit.point.y - a.y) > 1.6) continue;
        const at = hit.point;
        if (markers.some(m => Math.hypot(m.x - at.x, m.z - at.z) < MARKER_CLEAR + def.foot && Math.abs(m.y - at.y) < 3)) continue;
        // The spawn area stays open (13 m; 16 m for tall props): the first view, and the long shot back at Wraith.
        if (Math.hypot(level.spawn.pos.x - at.x, level.spawn.pos.z - at.z) < (def.size > 4 ? 16 : 13)) continue;
        if (placed.some(q => q.p.distanceTo(at) < q.r + def.foot + 1.2)) continue;
        // Room for the footprint: a sphere above the ground must touch nothing, and the ground must continue under its edges.
        const half = def.foot * 0.55;
        if (level.collision.sphereHits(new THREE.Vector3(at.x, at.y + half + 0.15, at.z), half)) continue;
        let solid = true;
        for (const [dx, dz] of [[half, 0], [-half, 0], [0, half], [0, -half]] as const) {
          const e = level.collision.raycast(new THREE.Vector3(at.x + dx, at.y + 1, at.z + dz), down, 1.6);
          if (!e || Math.abs(e.point.y - at.y) > 0.25) { solid = false; break; }
        }
        if (!solid) continue;
        const inst = proto.clone(true);
        inst.position.copy(at);
        inst.rotation.y = Math.round(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.3;
        group.add(inst);
        if (def.collide) {
          inst.updateMatrixWorld(true);
          const bb = new THREE.Box3().setFromObject(inst);
          const sz = bb.getSize(new THREE.Vector3()).multiplyScalar(0.86);
          const cbox = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.2, sz.x), Math.max(0.2, sz.y), Math.max(0.2, sz.z)));
          cbox.position.copy(bb.getCenter(new THREE.Vector3()));
          cbox.visible = false;
          cbox.userData.surface = 'metal';
          colliders.add(cbox);
        }
        placed.push({ p: at.clone(), r: def.foot });
        break;
      }
      deal++;
    }
  }
  level.root.add(group);
  if (colliders.children.length) {
    level.root.add(colliders);
    level.collision.add(colliders);
    level.collision.build();
  }
  return placed.length;
}

/** The Spire on the skyline: a far, fog-free silhouette with a glowing crown, so every district has a landmark. */
export async function placeLandmark(level: Level, renderer: THREE.WebGLRenderer, district: string): Promise<boolean> {
  if (district === 'spire') return false;
  try {
    const g = await loadGltf(renderer, 'assets/models/city/landmark-spire.glb');
    const obj = normalise(g.scene, { file: '', size: 240, axis: 'height', collide: false, foot: 0 });
    obj.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = false; m.receiveShadow = false;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map(mm => {
        const c = (mm as THREE.MeshStandardMaterial).clone();
        c.fog = false;
        c.color?.multiplyScalar(0.55);
        if (c.emissiveMap) c.emissiveIntensity = 2.2;
        return c;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0]!;
    });
    const bb = new THREE.Box3().setFromObject(level.root);
    const c = bb.getCenter(new THREE.Vector3());
    const reach = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 0.5 + 170;
    obj.position.set(c.x + reach * 0.35, bb.min.y - 20, c.z - reach);
    obj.userData.noCollide = true;
    level.root.add(obj);
    return true;
  } catch (e) { console.warn('[city] landmark', e); return false; }
}
