#!/usr/bin/env node
// Builds Wraith (bible §4.1, §11.4 fallback route c: a designed stylised figure, never grey capsules) and the shared
// humanoid clip file. Everything here is own work, made in code: no generation service, no third-party mesh.
//
//   node tools/build-wraith.mjs            → public/assets/models/humanoid-clips.glb, and the code-built Wraith as the
//                                            fallback in tools/.cache/wraith-fallback.glb (the shipped wraith.glb is the
//                                            Meshy fit from tools/fit-meshy-wraith.mjs; copy the fallback over it to revert)
//
// The raw files go to tools/.cache/ and are optimised by tools/optimize-glb.mjs (dedup, prune, quantise, meshopt).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { BONES, makeSkeleton, clipSet, bakeClip, fk, GAITS, CLIP_NAMES } from './lib/humanoid.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const OUT_DIR = 'public/assets/models';
const CACHE = 'tools/.cache';
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const BONE_INDEX = new Map(BONES.map(([n], i) => [n, i]));
const skel = makeSkeleton();
const restWorld = new Map(BONES.map(([n]) => [n, skel.bones.get(n).getWorldPosition(new THREE.Vector3())]));
const W = (n) => restWorld.get(n);

// ---------------------------------------------------------------- palette (sRGB hex → linear vertex colour)
const C = {
  coat: 0x2b2f36, coatDark: 0x1f2228, shirt: 0x111216, trousers: 0x1c1f24, boot: 0x121315, glove: 0x16171a,
  skin: 0x8a6650, hair: 0x0d0d0f, visor: 0x0a0c11, harness: 0xbfeaff
};
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

// ---------------------------------------------------------------- geometry helpers
/**
 * Loft through rings. ring: { y, cx?, cz?, rx, rz } (rings stacked along Y) or { c:Vector3, rx, rz } with axis 'y'.
 * θ = 0 faces +Z (front), θ = 90° faces +X (the figure's left). arc = [a0, a1] in degrees for open shapes.
 */
function loft(rings, { segs = 24, arc = [0, 360], capTop = false, capBottom = false } = {}) {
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
function profile(keys, n) {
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

function ellipsoid(c, r, ws = 24, hs = 16, thetaStart = 0, thetaLength = Math.PI) {
  const g = new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, thetaStart, thetaLength);
  g.scale(r[0], r[1], r[2]);
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** A thin glowing strip following a path of points on a surface; normalFn gives the outward normal at a point. */
function strip(points, width, normalFn, lift = 0.006) {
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
const clamp01 = (t) => Math.max(0, Math.min(1, t));
/** Blend between two bones along Y: below yLow → a, above yHigh → b. */
const ramp = (a, b, yLow, yHigh) => (p) => { const t = clamp01((p.y - yLow) / (yHigh - yLow)); return [[a, 1 - t], [b, t]]; };
const rigid = (a) => () => [[a, 1]];

function skin(g, weightsFn, colorFn) {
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

// ---------------------------------------------------------------- body (matte)
const body = [], coat = [], glow = [];

// Torso = the upper coat, closed; the open front shows as a darker shirt strip.
const TORSO = [[1.555, 0.105, 0.09], [1.515, 0.195, 0.118], [1.47, 0.205, 0.125], [1.38, 0.178, 0.128], [1.26, 0.158, 0.12], [1.12, 0.148, 0.112], [1.0, 0.162, 0.12], [0.96, 0.168, 0.124]];
const torsoRings = profile(TORSO, 26);
const torsoW = (p) => {
  let w;
  if (p.y < 1.04) w = ramp('Hips', 'Spine', 0.98, 1.1)(p);
  else if (p.y < 1.17) w = ramp('Spine', 'Spine1', 1.1, 1.24)(p);
  else if (p.y < 1.31) w = ramp('Spine1', 'Spine2', 1.24, 1.38)(p);
  else w = [['Spine2', 1]];
  const sh = clamp01((Math.abs(p.x) - 0.12) / 0.08) * clamp01((p.y - 1.38) / 0.1);
  if (sh > 0) { w = w.map(([b, x]) => [b, x * (1 - sh * 0.6)]); w.push([p.x > 0 ? 'LeftShoulder' : 'RightShoulder', sh * 0.6]); }
  return w;
};
const torsoColor = (p) => {
  const front = p.z > 0 && Math.abs(p.x) < 0.035 + (1.5 - p.y) * 0.03 && p.y < 1.49;
  return lin(front ? C.shirt : C.coat);
};
coat.push(skin(loft(torsoRings, { segs: 44, capTop: true }), torsoW, torsoColor));

// Skirt: four cloth panels (open at the front, a back vent), each hung from Hips and its own coat bone.
const SKIRT = profile([[0.985, 0.166, 0.126], [0.8, 0.2, 0.158], [0.6, 0.235, 0.19], [0.36, 0.262, 0.215]], 18);
const panels = [['CoatFL', [9, 90]], ['CoatBL', [90, 176]], ['CoatBR', [184, 270]], ['CoatFR', [270, 351]]];
for (const [bone, arc] of panels) {
  const g = loft(SKIRT, { segs: 12, arc });
  coat.push(skin(g, (p) => { const t = Math.pow(clamp01((0.985 - p.y) / 0.6), 0.9); return [['Hips', 1 - t], [bone, t]]; },
    (p) => lin(p.y < 0.4 ? C.coatDark : C.coat)));
}

// High collar: flared, open at the front, rigid on the chest so the head turns inside it.
const collar = loft(profile([[1.71, 0.128, 0.118, -0.01], [1.6, 0.112, 0.103, -0.005], [1.5, 0.12, 0.108, 0]], 6), { segs: 36, arc: [32, 328] });
coat.push(skin(collar, rigid('Spine2'), lin(C.coat)));
// A turned-down lapel line at the coat front, for silhouette (small, double-sided cloth).
for (const s of [1, -1]) {
  const lap = loft(profile([[1.5, 0.06, 0.13], [1.3, 0.05, 0.135], [1.1, 0.035, 0.12]], 6), { segs: 3, arc: s > 0 ? [6, 34] : [326, 354] });
  coat.push(skin(lap, torsoW, lin(C.coatDark)));
}

// Neck and head.
body.push(skin(loft(profile([[1.67, 0.046, 0.05], [1.52, 0.052, 0.056]], 4), { segs: 18 }), ramp('Spine2', 'Neck', 1.53, 1.6), lin(C.skin)));
const head = ellipsoid([0, 1.735, 0.012], [0.086, 0.112, 0.098], 30, 20);
body.push(skin(head, rigid('Head'), (p) => lin(p.z > -0.02 && p.y < 1.8 ? C.skin : C.hair)));
const hair = ellipsoid([0, 0, 0], [0.092, 0.115, 0.104], 28, 12, 0, 1.75);
hair.rotateX(-0.35); hair.translate(0, 1.755, -0.004);
body.push(skin(hair, rigid('Head'), lin(C.hair)));
// Visor (dark band across the eyes; at rest it is DOWN — the runtime raises it out of combat).
const visorRings = profile([[1.765, 0.103, 0.11, 0.012], [1.725, 0.101, 0.108, 0.012]], 2);
body.push(skin(loft(visorRings, { segs: 20, arc: [-72, 72] }), rigid('Visor'), lin(C.visor)));

// Arms: coat sleeves, cuffs, gloved mitten hands.
for (const s of [1, -1]) {
  const L = s > 0 ? 'Left' : 'Right';
  const x = W(L + 'Arm').x;
  const up = profile([[1.53, 0.062, 0.064], [1.45, 0.062, 0.062], [1.3, 0.055, 0.056], [1.19, 0.05, 0.052]], 14).map(r => ({ ...r, cx: x }));
  coat.push(skin(loft(up, { segs: 20 }), (p) => {
    if (p.y > 1.43) { const t = clamp01((p.y - 1.43) / 0.1); return [[L + 'Arm', 1 - t * 0.5], [L + 'Shoulder', t * 0.5]]; }
    return ramp(L + 'ForeArm', L + 'Arm', 1.16, 1.22)(p);
  }, lin(C.coat)));
  const fore = profile([[1.19, 0.05, 0.052], [1.05, 0.047, 0.047], [0.965, 0.052, 0.052], [0.95, 0.044, 0.044]], 12).map(r => ({ ...r, cx: x }));
  coat.push(skin(loft(fore, { segs: 20 }), (p) => ramp(L + 'Hand', L + 'ForeArm', 0.94, 0.97)(p), lin(C.coat)));
  const hand = ellipsoid([x, 0.875, 0.006], [0.028, 0.072, 0.042], 14, 10);
  body.push(skin(hand, rigid(L + 'Hand'), lin(C.glove)));
  const thumb = ellipsoid([x - s * 0.012, 0.9, 0.04], [0.014, 0.034, 0.014], 8, 6);
  body.push(skin(thumb, rigid(L + 'Hand'), lin(C.glove)));
  // Harness: the forearm line runs along the outer top of the sleeve, elbow to wrist, then a ring at the cuff.
  const pts = [];
  for (let i = 0; i <= 12; i++) { const y = 1.17 - (1.17 - 0.975) * (i / 12); const rr = 0.05 - (0.05 - 0.047) * (i / 12); pts.push(new THREE.Vector3(x + s * rr * 0.98, y, 0.0)); }
  glow.push(skin(strip(pts, 0.03, (p) => new THREE.Vector3(s, 0, 0)), (p) => ramp(L + 'Hand', L + 'ForeArm', 0.94, 0.97)(p), lin(C.harness)));
  const ring = loft([{ y: 0.972, rx: 0.0535, rz: 0.0535, cx: x }, { y: 0.958, rx: 0.0535, rz: 0.0535, cx: x }], { segs: 20 });
  glow.push(skin(ring, rigid(L + 'ForeArm'), lin(C.harness)));
}

// Legs: trousers, knees, boots.
for (const s of [1, -1]) {
  const L = s > 0 ? 'Left' : 'Right';
  const x = W(L + 'UpLeg').x;
  const thigh = profile([[0.98, 0.082, 0.086], [0.8, 0.07, 0.074], [0.6, 0.058, 0.062], [0.5, 0.054, 0.058]], 16).map(r => ({ ...r, cx: x * 0.95 }));
  body.push(skin(loft(thigh, { segs: 20 }), (p) => p.y > 0.9 ? ramp(L + 'UpLeg', 'Hips', 0.9, 1.0)(p) : ramp(L + 'Leg', L + 'UpLeg', 0.48, 0.54)(p), lin(C.trousers)));
  const shin = profile([[0.5, 0.054, 0.058], [0.36, 0.05, 0.054], [0.2, 0.042, 0.045], [0.15, 0.05, 0.052]], 14).map(r => ({ ...r, cx: x }));
  body.push(skin(loft(shin, { segs: 20 }), (p) => ramp(L + 'Foot', L + 'Leg', 0.12, 0.17)(p), (p) => lin(p.y < 0.2 ? C.boot : C.trousers)));
  // Boot: a rounded block from heel to toe; the front third follows the toe bone.
  const boot = new THREE.BoxGeometry(0.098, 0.09, 0.27, 4, 3, 10);
  const bp = boot.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    let px = bp.getX(i), py = bp.getY(i), pz = bp.getZ(i);
    const front = (pz + 0.135) / 0.27;                // 0 heel .. 1 toe
    const taper = 1 - 0.28 * Math.pow(front, 3);
    py = py * (1 - 0.35 * Math.pow(front, 2)) - 0.012 * Math.pow(front, 2);
    bp.setXYZ(i, px * taper, py, pz);
  }
  boot.translate(x, 0.045, 0.055);
  boot.computeVertexNormals();
  body.push(skin(boot, (p) => { const t = clamp01((p.z - 0.07) / 0.06); return [[L + 'Foot', 1 - t], [L + 'ToeBase', t]]; }, lin(C.boot)));
}

// Harness: the spine line down the back of the coat, with a fork to the shoulder blades and a node at the top.
const torsoAt = (y, deg) => {
  const r = profile(TORSO, 200).reduce((best, ring) => Math.abs(ring.y - y) < Math.abs(best.y - y) ? ring : best);
  const a = THREE.MathUtils.degToRad(deg);
  return new THREE.Vector3(r.rx * Math.sin(a), y, (r.cz ?? 0) + r.rz * Math.cos(a));
};
const torsoNormal = (p) => new THREE.Vector3(p.x / 0.17, 0, p.z / 0.12).normalize();
const spinePts = [];
for (let i = 0; i <= 22; i++) spinePts.push(torsoAt(1.47 - 0.48 * (i / 22), 180));
glow.push(skin(strip(spinePts, 0.042, torsoNormal, 0.007), torsoW, lin(C.harness)));
for (const s of [1, -1]) {
  const fork = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8; fork.push(torsoAt(1.43 + 0.045 * u, 180 - s * (8 + 42 * u))); }
  glow.push(skin(strip(fork, 0.026, torsoNormal, 0.007), torsoW, lin(C.harness)));
}
// Visor edge: a thin lit line under the band.
const vEdge = []; for (let i = 0; i <= 14; i++) { const a = THREE.MathUtils.degToRad(-70 + 140 * (i / 14)); vEdge.push(new THREE.Vector3(0.104 * Math.sin(a), 1.727, 0.012 + 0.111 * Math.cos(a))); }
glow.push(skin(strip(vEdge, 0.006, (p) => new THREE.Vector3(p.x, 0, p.z - 0.012).normalize(), 0.004), rigid('Visor'), lin(C.harness)));

// ---------------------------------------------------------------- merge per material
const groups = { body: mergeGeometries(body), coat: mergeGeometries(coat), harness: mergeGeometries(glow) };
let tris = 0;
for (const g of Object.values(groups)) tris += g.index.count / 3;

// ---------------------------------------------------------------- glTF document
function buildDoc({ withMesh }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  const root = doc.createNode(withMesh ? 'Wraith' : 'HumanoidRig');
  scene.addChild(root);
  const nodes = new Map();
  for (const [name, parent, off] of BONES) {
    const n = doc.createNode(name).setTranslation(off);
    nodes.set(name, n);
    (parent ? nodes.get(parent) : root).addChild(n);
  }
  if (withMesh) {
    const ibm = new Float32Array(BONES.length * 16);
    BONES.forEach(([n], i) => ibm.set(new THREE.Matrix4().makeTranslation(W(n).clone().negate()).toArray(), i * 16));
    const skinDef = doc.createSkin('HumanoidSkin').setSkeleton(nodes.get('Hips'))
      .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buffer));
    for (const [n] of BONES) skinDef.addJoint(nodes.get(n));
    const emissive = doc.createExtension(KHRMaterialsEmissiveStrength);
    const mats = {
      body: doc.createMaterial('WraithBody').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.82).setMetallicFactor(0),
      coat: doc.createMaterial('WraithCoat').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.62).setMetallicFactor(0).setDoubleSided(true),
      harness: doc.createMaterial('WraithHarness').setBaseColorFactor([0.05, 0.08, 0.1, 1]).setRoughnessFactor(0.4).setMetallicFactor(0)
        .setEmissiveFactor([0.62, 0.86, 1.0])
        .setExtension('KHR_materials_emissive_strength', emissive.createEmissiveStrength().setEmissiveStrength(3.0))
    };
    const mesh = doc.createMesh('WraithMesh');
    for (const [key, g] of Object.entries(groups)) {
      const a = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
      const prim = doc.createPrimitive()
        .setAttribute('POSITION', a('VEC3', new Float32Array(g.attributes.position.array)))
        .setAttribute('NORMAL', a('VEC3', new Float32Array(g.attributes.normal.array)))
        .setAttribute('COLOR_0', a('VEC3', new Float32Array(g.attributes.color.array)))
        .setAttribute('JOINTS_0', a('VEC4', new Uint8Array(g.attributes.skinIndex.array)))
        .setAttribute('WEIGHTS_0', a('VEC4', new Float32Array(g.attributes.skinWeight.array)))
        .setIndices(a('SCALAR', new Uint16Array(g.index.array)))
        .setMaterial(mats[key]);
      mesh.addPrimitive(prim);
    }
    root.addChild(doc.createNode('WraithBody').setMesh(mesh).setSkin(skinDef));
  }
  // Clips
  const names = BONES.map(([n]) => n);
  for (const clip of clipSet()) {
    const baked = bakeClip(clip, names);
    const anim = doc.createAnimation(clip.name);
    const input = doc.createAccessor().setType('SCALAR').setArray(baked.times).setBuffer(buffer);
    const chan = (node, path, arr, type) => {
      const s = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer)).setInterpolation('LINEAR');
      anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s));
    };
    for (const [bone, arr] of baked.rot) chan(nodes.get(bone), 'rotation', arr, 'VEC4');
    chan(nodes.get('Hips'), 'translation', baked.hips, 'VEC3');
    anim.setExtras({ loop: clip.loop, ...clip.meta });
  }
  root.setExtras({ rig: 'crownfall-humanoid-v1', clips: CLIP_NAMES });
  return doc;
}

// ---------------------------------------------------------------- self-checks before writing
function checkGaits() {
  const report = {};
  for (const [name, g] of Object.entries(GAITS)) {
    // Simulate the root moving forward at exactly g.v; measure world ankle drift while each foot is planted.
    const steps = Math.round(g.T * 240);
    let worst = 0, planted = { L: null, R: null }, reach = 0;
    const clip = clipSet().find(c => c.name === name);
    for (let i = 0; i <= steps * 2; i++) {
      const t = (i / steps) * g.T;
      const pose = clip.sample(t % g.T);
      const w = fk(skel, pose, ['LeftFoot', 'RightFoot', 'LeftUpLeg']);
      for (const [k, b] of [['L', 'LeftFoot'], ['R', 'RightFoot']]) {
        const p = w[b].clone(); p.z += g.v * t;  // world = character + root travel
        if (p.y < 0.08 + 0.004) {
          if (!planted[k]) planted[k] = p.clone();
          worst = Math.max(worst, Math.hypot(p.x - planted[k].x, p.z - planted[k].z));
        } else planted[k] = null;
      }
      reach = Math.max(reach, w.LeftUpLeg.distanceTo(w.LeftFoot));
    }
    report[name] = { driftCm: +(worst * 100).toFixed(2), maxLegExtension: +reach.toFixed(3) };
  }
  return report;
}

const gaitReport = checkGaits();
console.log('[wraith] gait self-check (planted-ankle drift at nominal speed):', JSON.stringify(gaitReport));
for (const [k, v] of Object.entries(gaitReport)) if (v.driftCm > 2.5) { console.error(`[wraith] ${k} slides ${v.driftCm} cm`); process.exit(1); }
if (tris < 8000 || tris > 15000) { console.error(`[wraith] ${tris} triangles is outside 8–15k`); process.exit(1); }

const io = new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]);
const rawW = `${CACHE}/wraith.raw.glb`, rawC = `${CACHE}/humanoid-clips.raw.glb`;
await io.write(rawW, buildDoc({ withMesh: true }));
await io.write(rawC, buildDoc({ withMesh: false }));
const outW = `${CACHE}/wraith-fallback.glb`, outC = `${OUT_DIR}/humanoid-clips.glb`;
await optimizeGlb(rawW, outW);
await optimizeGlb(rawC, outC);
const sizeW = statSync(outW).size, sizeC = statSync(outC).size;
const summary = {
  file: outW, bytes: sizeW, triangles: tris, primitives: Object.keys(groups).length, bones: BONES.length, clips: CLIP_NAMES.length,
  perMaterialTriangles: Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.index.count / 3])),
  clipsFile: { file: outC, bytes: sizeC }, gaits: gaitReport, date: new Date().toISOString().slice(0, 10),
  route: 'c — designed stylised fallback built in code (no generation service, no third-party mesh)'
};
writeFileSync(`${CACHE}/wraith-fallback.json`, JSON.stringify(summary, null, 2) + '\n');
console.log(`[wraith] ${outW} ${(sizeW / 1024).toFixed(1)} KB · ${tris} tris · ${Object.keys(groups).length} primitives · ${BONES.length} bones · ${CLIP_NAMES.length} clips`);
console.log(`[wraith] ${outC} ${(sizeC / 1024).toFixed(1)} KB`);
if (sizeW > 3 * 1024 * 1024) { console.error('[wraith] over 3 MB'); process.exit(1); }
