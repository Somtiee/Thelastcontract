// Geometry and skinning helpers shared by the code-built characters (tools/build-wraith.mjs, tools/build-npcs.mjs):
// lofted rings, ellipsoids, thin glowing strips, and per-vertex skin weights + colour for the 27-bone humanoid rig.
import * as THREE from 'three';
import { BONES } from './humanoid.mjs';

const BONE_INDEX = new Map(BONES.map(([n], i) => [n, i]));
// three's ColorManagement already decodes hex as sRGB into linear working space; converting again squares the value.
export const lin = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------- geometry helpers
/**
 * Loft through rings. ring: { y, cx?, cz?, rx, rz } (rings stacked along Y) or { c:Vector3, rx, rz } with axis 'y'.
 * θ = 0 faces +Z (front), θ = 90° faces +X (the figure's left). arc = [a0, a1] in degrees for open shapes.
 */
export function loft(rings, { segs = 24, arc = [0, 360], capTop = false, capBottom = false } = {}) {
  const open = arc[1] - arc[0] < 359.9;
  const cols = open ? segs + 1 : segs;
  const pos = [], idx = [];
  for (const r of rings) {
    for (let i = 0; i < cols; i++) {
      const a = THREE.MathUtils.degToRad(arc[0] + (arc[1] - arc[0]) * (i / segs));
      pos.push((r.cx ?? 0) + r.rx * Math.sin(a), r.y, (r.cz ?? 0) + r.rz * Math.cos(a));
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const i1 = open ? i + 1 : (i + 1) % cols;
      const a = j * cols + i, b = j * cols + i1, c = (j + 1) * cols + i, d = (j + 1) * cols + i1;
      // rings go top → bottom; wind so normals face outward
      idx.push(a, c, b, b, c, d);
    }
  }
  const addCap = (j, up) => {
    const r = rings[j];
    const center = pos.length / 3;
    pos.push(r.cx ?? 0, r.y, r.cz ?? 0);
    for (let i = 0; i < segs; i++) {
      const i1 = open ? i + 1 : (i + 1) % cols;
      const a = j * cols + i, b = j * cols + i1;
      if (up) idx.push(center, a, b); else idx.push(center, b, a);
    }
  };
  if (capTop) addCap(0, true);
  if (capBottom) addCap(rings.length - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Interpolated ring profile: keys [[y, rx, rz, cz?]] → n rings between y0 and y1. */
export function profile(keys, n) {
  const out = [];
  const y0 = keys[0][0], y1 = keys[keys.length - 1][0];
  for (let i = 0; i <= n; i++) {
    const y = y0 + (y1 - y0) * (i / n);
    let k = 0;
    while (k < keys.length - 2 && ((y0 > y1) ? y < keys[k + 1][0] : y > keys[k + 1][0])) k++;
    const [ya, rxa, rza, cza = 0] = keys[k], [yb, rxb, rzb, czb = 0] = keys[k + 1];
    const t = yb === ya ? 0 : (y - ya) / (yb - ya);
    const s = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
    out.push({ y, rx: rxa + (rxb - rxa) * s, rz: rza + (rzb - rza) * s, cz: cza + (czb - cza) * s });
  }
  return out;
}

export function ellipsoid(c, r, ws = 24, hs = 16, thetaStart = 0, thetaLength = Math.PI) {
  const g = new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, thetaStart, thetaLength);
  g.scale(r[0], r[1], r[2]);
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** A thin glowing strip following a path of points on a surface; normalFn gives the outward normal at a point. */
export function strip(points, width, normalFn, lift = 0.006) {
  const pos = [], idx = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const t = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const n = normalFn(p);
    const side = new THREE.Vector3().crossVectors(t, n).normalize().multiplyScalar(width / 2);
    const base = p.clone().addScaledVector(n, lift);
    const a = base.clone().add(side), b = base.clone().sub(side);
    const ah = a.clone().addScaledVector(n, -lift * 0.9), bh = b.clone().addScaledVector(n, -lift * 0.9);
    pos.push(...a.toArray(), ...b.toArray(), ...ah.toArray(), ...bh.toArray());
    if (i > 0) {
      const o = (i - 1) * 4, m = i * 4;
      idx.push(o, m, o + 1, o + 1, m, m + 1);           // face
      idx.push(o, o + 2, m, m, o + 2, m + 2);           // edge a
      idx.push(o + 1, m + 1, o + 3, o + 3, m + 1, m + 3); // edge b
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- skin weights
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
/** Blend between two bones along Y: below yLow → a, above yHigh → b. */
export const ramp = (a, b, yLow, yHigh) => (p) => { const t = clamp01((p.y - yLow) / (yHigh - yLow)); return [[a, 1 - t], [b, t]]; };
export const rigid = (a) => () => [[a, 1]];

export function skin(g, weightsFn, colorFn) {
  const n = g.attributes.position.count;
  const ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4), col = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g.attributes.position, i);
    const ws = weightsFn(p).filter(([, w]) => w > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = ws.reduce((s, [, w]) => s + w, 0) || 1;
    ws.forEach(([b, w], k) => { ji[i * 4 + k] = BONE_INDEX.get(b); jw[i * 4 + k] = w / sum; });
    const c = typeof colorFn === 'function' ? colorFn(p) : colorFn;
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight', 'color'].includes(k)) g.deleteAttribute(k);
  return g.index ? g : g;
}

