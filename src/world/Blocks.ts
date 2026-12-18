// Block-out helpers shared by the greybox and stub levels: boxes and ramps baked into world space with metre-scale UVs,
// merged per material so a level is a handful of draw calls. The same geometry is drawn and collided.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Surface } from '../core/Events';

export class BlockSet {
  private groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; surface: Surface; collide: boolean }>();

  material(key: string, mat: THREE.Material, surface: Surface = 'concrete', collide = true): this {
    this.groups.set(key, { mat, geos: [], surface, collide });
    return this;
  }

  /** Axis-aligned box from its min corner to max corner. */
  box(key: string, min: [number, number, number], max: [number, number, number], rotY = 0): this {
    const sx = max[0] - min[0], sy = max[1] - min[1], sz = max[2] - min[2];
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    return this.add(key, g, m);
  }

  /** A ramp `width` wide and `length` long (along +Z from `start`), rising at `deg`. 0.2 m thick. */
  ramp(key: string, start: [number, number, number], width: number, length: number, deg: number): this {
    const a = THREE.MathUtils.degToRad(deg);
    const g = new THREE.BoxGeometry(width, 0.2, length);
    const m = new THREE.Matrix4()
      .makeTranslation(start[0], start[1] + Math.sin(a) * length / 2 - 0.1 * Math.cos(a), start[2] + Math.cos(a) * length / 2)
      .multiply(new THREE.Matrix4().makeRotationX(-a));
    return this.add(key, g, m);
  }

  add(key: string, g: THREE.BufferGeometry, m: THREE.Matrix4): this {
    const grp = this.groups.get(key);
    if (!grp) throw new Error(`no material ${key}`);
    g.applyMatrix4(m);
    worldUv(g);
    grp.geos.push(g);
    return this;
  }

  build(): THREE.Group {
    const root = new THREE.Group();
    for (const [key, grp] of this.groups) {
      if (!grp.geos.length) continue;
      const merged = mergeGeometries(grp.geos.map(g => g.index ? g : g), false)!;
      const mesh = new THREE.Mesh(merged, grp.mat);
      mesh.name = key;
      mesh.userData.surface = grp.surface;
      mesh.userData.noCollide = !grp.collide;
      mesh.castShadow = grp.collide;
      mesh.receiveShadow = true;
      root.add(mesh);
      grp.geos.forEach(g => g.dispose());
    }
    return root;
  }
}

/** UVs in metres, picked per face from its normal (a cheap triplanar), so grid textures read at true scale. */
export function worldUv(g: THREE.BufferGeometry): void {
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** A 1 m grid texture drawn on a canvas (no image request). */
export function gridTexture(base: string, line: string, major: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  if (x) {   // jsdom in unit tests has no 2d context; the texture still works at runtime
    x.fillStyle = base; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = line; x.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { const t = i * 64; x.beginPath(); x.moveTo(t, 0); x.lineTo(t, 256); x.stroke(); x.beginPath(); x.moveTo(0, t); x.lineTo(256, t); x.stroke(); }
    x.strokeStyle = major; x.lineWidth = 4; x.strokeRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
