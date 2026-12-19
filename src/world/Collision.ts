// Static collision for one district chunk (bible §12.1): every solid mesh is merged into one geometry with a
// three-mesh-bvh tree. Bodies and the camera query it; nothing walks a triangle list by hand.
// What is drawn and what collides come from the same meshes (opengame-world-physics: one placement, two layers).

import * as THREE from 'three';
import { MeshBVH, type ExtendedTriangle } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Surface } from '../core/Events';

export interface RayHit { point: THREE.Vector3; normal: THREE.Vector3; distance: number; surface: Surface }

const _box = new THREE.Box3();
const _seg = new THREE.Line3();
const _triPoint = new THREE.Vector3();
const _capPoint = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _ray = new THREE.Ray();
const _sphere = new THREE.Sphere();
const _v = new THREE.Vector3();
const SURFACES: Surface[] = ['concrete', 'metal', 'water', 'wood', 'glass'];

export class CollisionWorld {
  private parts: THREE.BufferGeometry[] = [];
  private surfaceOfTri: Uint8Array | null = null;
  bvh: MeshBVH | null = null;
  geometry: THREE.BufferGeometry | null = null;
  /** Queries made this frame (for the ray budget in the dev overlay). */
  queries = 0;

  /** Add every mesh under obj that is not marked userData.noCollide. userData.surface names its material class. */
  add(obj: THREE.Object3D): void {
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.noCollide || o.userData.noCollide) return;
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', m.geometry.attributes.position!.clone());
      if (m.geometry.index) g.setIndex(m.geometry.index.clone());
      else g.setIndex([...Array(g.attributes.position!.count).keys()]);
      g.applyMatrix4(m.matrixWorld);
      // A mirrored transform flips winding; keep faces outward so FrontSide rays behave.
      if (m.matrixWorld.determinant() < 0) {
        const idx = g.index!.array as Uint16Array | Uint32Array;
        for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = t; }
      }
      const s = SURFACES.indexOf((m.userData.surface ?? o.parent?.userData.surface ?? 'concrete') as Surface);
      g.userData.surface = Math.max(0, s);
      this.parts.push(g);
    });
  }

  build(): void {
    if (!this.parts.length) {
      // An empty world still answers queries.
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1000, 0, 1, -1000, 0, 0, -1000, 1], 3));
      g.setIndex([0, 1, 2]);
      this.parts.push(g);
    }
    this.geometry = mergeGeometries(this.parts.map(g => { const c = g.clone(); c.userData = {}; return c; }), false)!;
    // MeshBVH reorders the index buffer, so the per-triangle surface tag is rebuilt after the build (below).
    this.bvh = new MeshBVH(this.geometry, { maxLeafTris: 8 });
    // After the BVH build, triangle i in the index refers to the original triangle whose vertices it holds. Rebuild the
    // tag by looking the triangle's first vertex up in the original order (vertices are not reordered, only indices).
    const vertSurf = new Uint8Array(this.geometry.attributes.position!.count);
    let vo = 0;
    this.parts.forEach((g) => { vertSurf.fill(g.userData.surface as number, vo, vo + g.attributes.position!.count); vo += g.attributes.position!.count; });
    const idx = this.geometry.index!.array;
    this.surfaceOfTri = new Uint8Array(idx.length / 3);
    for (let t = 0; t < this.surfaceOfTri.length; t++) this.surfaceOfTri[t] = vertSurf[idx[t * 3]!]!;
    // Parts are kept: a later add() + build() (props placed after load) rebuilds the whole world, not just the new parts.
  }

  surfaceAt(triIndex: number): Surface { return SURFACES[this.surfaceOfTri?.[triIndex] ?? 0] ?? 'concrete'; }

  /**
   * Push a capsule (segment start→end, radius) out of the world. Mutates start/end.
   * Each contact's push direction is appended to `normals` (unit vectors from the surface toward the capsule).
   * Returns the total correction. Depenetration is capped per call (opengame-world-physics: bounded).
   */
  resolveCapsule(start: THREE.Vector3, end: THREE.Vector3, radius: number, normals: THREE.Vector3[] | null, maxCorrection = 0.5, tris?: number[]): THREE.Vector3 {
    const bvh = this.bvh!;
    this.queries++;
    _seg.set(start, end);
    const sx = start.x, sy = start.y, sz = start.z;
    _box.makeEmpty().expandByPoint(start).expandByPoint(end);
    _box.min.addScalar(-radius - 0.02);
    _box.max.addScalar(radius + 0.02);
    bvh.shapecast({
      intersectsBounds: (box) => box.intersectsBox(_box),
      intersectsTriangle: (tri: ExtendedTriangle, triIndex: number) => {
        const d = tri.closestPointToSegment(_seg, _triPoint, _capPoint);
        if (d < radius) {
          const depth = radius - d;
          if (d > 1e-6) _dir.subVectors(_capPoint, _triPoint).divideScalar(d);
          else tri.getNormal(_dir);
          _seg.start.addScaledVector(_dir, depth);
          _seg.end.addScaledVector(_dir, depth);
          if (normals) normals.push(_dir.clone());
          if (tris) tris.push(triIndex);
        }
        return false;
      }
    });
    const corr = new THREE.Vector3(_seg.start.x - sx, _seg.start.y - sy, _seg.start.z - sz);
    if (corr.lengthSq() > maxCorrection * maxCorrection) corr.setLength(maxCorrection);
    start.add(corr);
    end.add(corr);
    return corr;
  }

  /** True if a capsule overlaps any triangle by more than `slop`. */
  capsuleOverlaps(start: THREE.Vector3, end: THREE.Vector3, radius: number, slop = 0.02): boolean {
    this.queries++;
    _seg.set(start, end);
    _box.makeEmpty().expandByPoint(start).expandByPoint(end);
    _box.min.addScalar(-radius);
    _box.max.addScalar(radius);
    let hit = false;
    this.bvh!.shapecast({
      intersectsBounds: (box) => box.intersectsBox(_box),
      intersectsTriangle: (tri: ExtendedTriangle) => {
        // closestPointToSegment misses a slanted segment that passes through the triangle (it reports the distance to
        // an edge instead of 0), so test the crossing directly first.
        if (segmentCrosses(tri, _seg) || tri.closestPointToSegment(_seg, _triPoint, _capPoint) < radius - slop) { hit = true; return true; }
        return false;
      }
    });
    return hit;
  }

  /** First front-facing hit along a ray, within `far`. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, far: number): RayHit | null {
    this.queries++;
    _ray.origin.copy(origin);
    _ray.direction.copy(dir).normalize();
    const hit = this.bvh!.raycastFirst(_ray, THREE.FrontSide, 0, far);
    if (!hit || !hit.face) return null;
    return { point: hit.point.clone(), normal: hit.face.normal.clone(), distance: hit.distance, surface: this.surfaceAt(hit.faceIndex ?? 0) };
  }

  sphereHits(center: THREE.Vector3, radius: number): boolean {
    this.queries++;
    _sphere.center.copy(center);
    _sphere.radius = radius;
    return this.bvh!.intersectsSphere(_sphere);
  }

  /**
   * Distance a sphere can travel from origin along dir before touching the world (≤ max).
   * One capsule test answers the common clear case; otherwise march and bisect.
   */
  sphereCast(origin: THREE.Vector3, dir: THREE.Vector3, radius: number, max: number): number {
    const d = _dir.copy(dir).normalize().clone();
    const end = origin.clone().addScaledVector(d, max);
    if (!this.capsuleOverlaps(origin, end, radius, 0)) return max;
    if (this.sphereHits(origin, radius)) return 0;
    const stepLen = Math.max(0.05, radius * 0.75);
    let lo = 0, hi = max;
    for (let t = stepLen; t < max + stepLen; t += stepLen) {
      const tt = Math.min(t, max);
      if (this.sphereHits(_v.copy(origin).addScaledVector(d, tt), radius)) { hi = tt; break; }
      lo = tt;
      if (tt === max) return max;
    }
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      if (this.sphereHits(_v.copy(origin).addScaledVector(d, mid), radius)) hi = mid; else lo = mid;
    }
    return lo;
  }

  dispose(): void { this.geometry?.dispose(); this.bvh = null; }
}

const _xr = new THREE.Ray(), _xp = new THREE.Vector3();
/** Does the segment pass through the triangle (either side)? */
function segmentCrosses(tri: THREE.Triangle, seg: THREE.Line3): boolean {
  const len = seg.distance();
  if (len < 1e-9) return false;
  _xr.origin.copy(seg.start);
  _xr.direction.subVectors(seg.end, seg.start).divideScalar(len);
  const p = _xr.intersectTriangle(tri.a, tri.b, tri.c, false, _xp);
  return !!p && p.distanceTo(seg.start) <= len;
}
