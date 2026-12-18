#!/usr/bin/env node
// Fits the Meshy Wraith (batch 1, variant a: assets-src/meshy/wraith-a/model.glb) to the shared CROWNFALL rig and
// writes the shipped public/assets/models/wraith.glb + wraith.json. Build time only; src/ never imports this.
//
//   node tools/fit-meshy-wraith.mjs
//
// What it does:
//   1. Scales the mesh to 1.8 m, feet on y = 0, facing +Z (it already faces +Z with Y up).
//   2. Uses the shared 27-bone rig (same names, hierarchy and identity rest rotations, so every clip plays). The legs
//      and Hips keep the rig's exact offsets (the gait IK and foot planting depend on them). Upper-body offsets
//      (spine, neck, head, visor, shoulders, arm lengths) are fitted to this mesh: clips only rotate those bones, so
//      their lengths are free per model. The mesh is a stylised ~6-heads figure, so its shoulders sit lower and its
//      upper arms are shorter than the code-built figure's.
//   3. Binds it in its own A-pose: a posed copy of the skeleton (arms and legs rotated onto the mesh's limbs) gives the
//      inverse bind matrices, so at the rig's rest pose the arms hang down exactly as the code-built Wraith's did.
//   4. Weights by region: arms by a cut between arm and torso, then along the chain with blends at the elbow and
//      wrist; torso along the spine; the coat skirt onto the four coat-panel bones (runtime springs); legs below the
//      hem along the leg chain.
//   5. Adds what the mesh lacks, projected onto its surface: the emissive Resonance harness (spine line, shoulder fork,
//      forearm strips, wrist rings) and the half-mask visor on the Visor bone (bible §4.1).
//   6. Optimises with tools/optimize-glb.mjs (textures to 1024 KTX2, meshopt).
//
// Landmarks (metres, after scaling) were measured from the mesh by height slices and checked in renders; they are
// constants here so the fit is reproducible.

import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { BONES, clipSet, bakeClip, CLIP_NAMES } from './lib/humanoid.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const SRC = 'assets-src/meshy/wraith-a/model.glb';
const SIDECAR = 'assets-src/meshy/wraith-a/task.json';
const OUT = 'public/assets/models/wraith.glb';
const CACHE = 'tools/.cache';
mkdirSync(CACHE, { recursive: true });

const HEIGHT = 1.8;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- landmarks (left side; the right mirrors in X)
const L = {
  shoulder: v3(0.20, 1.40, -0.05),    // upper-arm pivot, inside the deltoid
  elbow: v3(0.28, 1.17, -0.05),
  wrist: v3(0.345, 0.975, 0.025),     // top of the glove cuff
  fingers: v3(0.372, 0.79, 0.074),
  armpit: v3(0.212, 1.345, 0),        // where the inner sleeve meets the coat
  ankle: v3(0.155, 0.10, -0.03),
  hem: 0.59,                          // coat hem (lowest coat point between the legs)
  belt: 1.14,
  eye: 1.63
};

// ---------------------------------------------------------------- fitted rig offsets
// Hips and legs: the rig's own values. Upper body: fitted (see header).
const FIT = {
  Spine: [0, 0.09, 0], Spine1: [0, 0.11, 0], Spine2: [0, 0.11, 0], Neck: [0, 0.15, -0.01], Head: [0, 0.095, 0.01],
  Visor: [0, 0.085, -0.02],
  LeftShoulder: [0.05, 0.09, -0.04], LeftArm: [0.15, 0, -0.01],
  RightShoulder: [-0.05, 0.09, -0.04], RightArm: [-0.15, 0, -0.01]
};
const upperArm = L.elbow.distanceTo(L.shoulder), foreArm = L.wrist.distanceTo(L.elbow);
FIT.LeftForeArm = [0, -upperArm, 0]; FIT.RightForeArm = [0, -upperArm, 0];
FIT.LeftHand = [0, -foreArm, 0]; FIT.RightHand = [0, -foreArm, 0];
const RIG = BONES.map(([n, p, off]) => [n, p, FIT[n] ?? off]);
const INDEX = new Map(RIG.map(([n], i) => [n, i]));

function skeleton() {
  const bones = new Map();
  for (const [name, parent, off] of RIG) {
    const b = new THREE.Bone(); b.name = name; b.position.fromArray(off);
    if (parent) bones.get(parent).add(b);
    bones.set(name, b);
  }
  return bones;
}

// The A-posed bind copy: rotate each limb bone so its rest direction (0,-1,0) points along the mesh's limb.
const bind = skeleton();
const DOWN = v3(0, -1, 0);
function aim(name, dirWorld) {
  const b = bind.get(name);
  b.parent.updateMatrixWorld(true);
  const parentQ = b.parent.getWorldQuaternion(new THREE.Quaternion());
  const local = dirWorld.clone().normalize().applyQuaternion(parentQ.clone().invert());
  b.quaternion.setFromUnitVectors(DOWN, local);
  b.updateMatrixWorld(true);
}
const mirror = (v) => v3(-v.x, v.y, v.z);
for (const [side, P] of [[1, 'Left'], [-1, 'Right']]) {
  const m = side > 0 ? (v) => v.clone() : mirror;
  aim(P + 'Arm', m(L.elbow).sub(m(L.shoulder)));
  aim(P + 'ForeArm', m(L.wrist).sub(m(L.elbow)));
  aim(P + 'Hand', m(L.fingers).sub(m(L.wrist)));
  const hip = bind.get(P + 'UpLeg').getWorldPosition(new THREE.Vector3());
  aim(P + 'UpLeg', m(L.ankle).sub(hip));
  // Keep the foot level in the bind pose, so at rest the boot is only moved, never tilted.
  bind.get(P + 'Foot').quaternion.copy(bind.get(P + 'UpLeg').quaternion).invert();
}
bind.get('Hips').updateMatrixWorld(true);
const J = (n) => bind.get(n).getWorldPosition(new THREE.Vector3());

// ---------------------------------------------------------------- source mesh
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(SRC);
const root0 = doc.getRoot();
const prim0 = root0.listMeshes()[0].listPrimitives()[0];
const srcPos = prim0.getAttribute('POSITION').getArray();
const srcNrm = prim0.getAttribute('NORMAL').getArray();
let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
for (let i = 0; i < srcPos.length; i += 3) {
  minY = Math.min(minY, srcPos[i + 1]); maxY = Math.max(maxY, srcPos[i + 1]);
  minX = Math.min(minX, srcPos[i]); maxX = Math.max(maxX, srcPos[i]);
}
const S = HEIGHT / (maxY - minY), CX = (minX + maxX) / 2;
const pos = new Float32Array(srcPos.length);
for (let i = 0; i < srcPos.length; i += 3) {
  pos[i] = (srcPos[i] - CX) * S; pos[i + 1] = (srcPos[i + 1] - minY) * S; pos[i + 2] = srcPos[i + 2] * S;
}
const nrm = new Float32Array(srcNrm);
const index = prim0.getIndices().getArray();

// ---------------------------------------------------------------- weights
const ARM = {};
for (const [side, P] of [[1, 'Left'], [-1, 'Right']]) {
  const S0 = J(P + 'Arm'), E = J(P + 'ForeArm'), W = J(P + 'Hand');
  const F = side > 0 ? L.fingers.clone() : mirror(L.fingers);
  const d1 = E.clone().sub(S0).normalize(), d2 = W.clone().sub(E).normalize(), d3 = F.clone().sub(W).normalize();
  ARM[side] = { P, S: S0, E, W, nE: d1.clone().add(d2).normalize(), nW: d2.clone().add(d3).normalize(), d1 };
}

/** 0 = torso, 1 = arm. A vertical cut below the armpit (there is air between sleeve and coat), a slanted one above it. */
function armMembership(p) {
  const side = p.x >= 0 ? 1 : -1, x = p.x * side;
  if (p.y < 0.76) return 0;                                  // below the fingertips: coat flare only
  const A = L.armpit;
  let sd, w;
  // Below the armpit the cut is vertical; the blend widens toward the armpit so a raised arm spreads its stretch
  // over the side of the coat instead of one row of faces.
  if (p.y < A.y) { sd = x - (p.y < 0.95 ? 0.26 : A.x); w = 0.006 + 0.022 * smooth(A.y - 0.12, A.y, p.y); }
  else {
    const n = v3(0.175, 0.047, 0).normalize();               // normal of the line armpit → (0.165, 1.52)
    sd = (x - A.x) * n.x + (p.y - A.y) * n.y;
    w = 0.006 + 0.024 * smooth(A.y - 0.01, A.y + 0.06, p.y);
  }
  return smooth(-w, w, sd);
}

function armWeights(p) {
  const a = ARM[p.x >= 0 ? 1 : -1];
  const f = smooth(-0.035, 0.035, p.clone().sub(a.E).dot(a.nE));
  const h = smooth(-0.015, 0.02, p.clone().sub(a.W).dot(a.nW));
  const u = p.clone().sub(a.S).dot(a.d1);                   // along the upper arm, from the shoulder pivot
  const sh = 1 - smooth(-0.03, 0.05, u);                     // near the pivot, share with the clavicle
  return [[a.P + 'Shoulder', (1 - f) * sh], [a.P + 'Arm', (1 - f) * (1 - sh)], [a.P + 'ForeArm', f * (1 - h)], [a.P + 'Hand', f * h]];
}

/** Hat functions centred on each spine segment's middle: smooth blends everywhere along the torso. */
const SPINE = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
const SPINE_C = SPINE.map((n, i) => i < SPINE.length - 1 ? (J(n).y + J(SPINE[i + 1]).y) / 2 : J(n).y + 0.05);
function spineWeights(p) {
  if (p.y <= SPINE_C[0]) return [['Hips', 1]];
  for (let i = 0; i < SPINE.length - 1; i++) {
    if (p.y <= SPINE_C[i + 1]) { const t = (p.y - SPINE_C[i]) / (SPINE_C[i + 1] - SPINE_C[i]); return [[SPINE[i], 1 - t], [SPINE[i + 1], t]]; }
  }
  return [['Head', 1]];
}

function torsoWeights(p) {
  let w = spineWeights(p);
  // Stand-up collar: outside the neck radius it moves with the shoulders, not the head.
  const r = Math.hypot(p.x, p.z - 0.005);
  if (p.y > 1.42 && p.y < 1.62 && r > 0.092) {
    const k = smooth(0.092, 0.105, r) * (1 - smooth(1.56, 1.62, p.y));
    w = mix(w, [['Spine2', 0.55], ['Neck', 0.45]], k);
  }
  // Upper chest near the shoulders follows the clavicle a little.
  const side = p.x >= 0 ? 'Left' : 'Right';
  const sh = 0.5 * smooth(0.07, 0.17, Math.abs(p.x)) * smooth(1.27, 1.37, p.y) * (1 - smooth(1.47, 1.52, p.y));
  if (sh > 0) w = mix(w, [[side + 'Shoulder', 1]], sh);
  // Coat skirt: from the waist down it moves onto the four panel bones.
  const tp = smooth(1.03, 0.8, p.y);
  if (tp > 0) {
    const phi = Math.abs(Math.atan2(p.x, p.z)) * 180 / Math.PI;    // 0 = front, 180 = back
    const f = smooth(110, 70, phi), l = smooth(-0.05, 0.05, p.x);
    const panels = [['CoatFL', f * l], ['CoatFR', f * (1 - l)], ['CoatBL', (1 - f) * l], ['CoatBR', (1 - f) * (1 - l)]];
    w = mix(w, panels, tp);
  }
  return w;
}

const LEG = {};
for (const [side, P] of [[1, 'Left'], [-1, 'Right']]) {
  const H = J(P + 'UpLeg'), K = J(P + 'Leg'), A = J(P + 'Foot'), T = J(P + 'ToeBase');
  LEG[side] = { P, H, K, A, T, d: A.clone().sub(H).normalize() };
}
function legDistance(p, g) {
  // horizontal distance from the leg axis at this height
  const t = (p.y - g.H.y) / (g.A.y - g.H.y);
  const c = g.H.clone().lerp(g.A, t);
  return Math.hypot(p.x - c.x, p.z - c.z);
}
function legWeights(p) {
  const g = LEG[p.x >= 0 ? 1 : -1];
  const k = smooth(-0.05, 0.05, -(p.y - g.K.y));              // below the knee → shin
  const a = smooth(-0.03, 0.02, -(p.y - g.A.y) );             // below the ankle → foot
  const t = p.y < 0.11 ? smooth(g.T.z - 0.03, g.T.z + 0.02, p.z) : 0;
  const foot = a * (1 - t), toe = a * t;
  return [[g.P + 'UpLeg', (1 - k) * (1 - a)], [g.P + 'Leg', k * (1 - a)], [g.P + 'Foot', foot], [g.P + 'ToeBase', toe]];
}
/** 1 = trouser leg or boot, 0 = coat. Below the hem everything is leg; above it only surface hugging the leg axis. */
function legness(p) {
  if (p.y < L.hem - 0.015) return 1;
  if (p.y > 0.75) return 0;
  return smooth(0.09, 0.07, legDistance(p, LEG[p.x >= 0 ? 1 : -1]));
}

function mix(a, b, t) {
  const m = new Map();
  for (const [n, w] of a) m.set(n, (m.get(n) ?? 0) + w * (1 - t));
  for (const [n, w] of b) m.set(n, (m.get(n) ?? 0) + w * t);
  return [...m];
}
function weightsAt(p) {
  const ma = armMembership(p);
  const lg = legness(p);
  let body = lg > 0 ? mix(torsoWeights(p), legWeights(p), lg) : torsoWeights(p);
  return ma > 0 ? mix(body, armWeights(p), ma) : body;
}
function top4(w) {
  const s = w.filter(([, x]) => x > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = s.reduce((t, [, x]) => t + x, 0);
  const j = [0, 0, 0, 0], wt = [0, 0, 0, 0];
  s.forEach(([n, x], i) => { j[i] = INDEX.get(n); wt[i] = x / sum; });
  return { j, wt };
}
function skinArrays(P) {
  const n = P.length / 3, J4 = new Uint8Array(n * 4), W4 = new Float32Array(n * 4);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromArray(P, i * 3);
    const { j, wt } = top4(weightsAt(p));
    J4.set(j, i * 4); W4.set(wt, i * 4);
  }
  return { J4, W4 };
}
const rigid = (P, bone) => {
  const n = P.length / 3, J4 = new Uint8Array(n * 4), W4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { J4[i * 4] = INDEX.get(bone); W4[i * 4] = 1; }
  return { J4, W4 };
};

// ---------------------------------------------------------------- harness and visor, projected onto the surface
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setIndex(new THREE.BufferAttribute(index, 1));
const hitMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
hitMesh.updateMatrixWorld(true);
const ray = new THREE.Raycaster();
/** First surface hit on a ray from `from` toward `to`, lifted off the surface along its normal. */
function project(from, to, lift) {
  ray.set(from, to.clone().sub(from).normalize());
  const h = ray.intersectObject(hitMesh, false)[0];
  if (!h) throw new Error(`no surface hit from ${from.toArray()} toward ${to.toArray()}`);
  const n = h.face.normal.clone();
  if (n.dot(ray.ray.direction) > 0) n.negate();
  return { p: h.point.clone().addScaledVector(n, lift), n };
}
/** A ribbon through surface points: width across `side` (perpendicular to the path and the normal). */
function ribbon(points, width) {
  const P = [], N = [], I = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)].p, b = points[Math.min(points.length - 1, i + 1)].p;
    const t = b.clone().sub(a).normalize();
    const n = points[i].n;
    const s = new THREE.Vector3().crossVectors(t, n).normalize().multiplyScalar(width / 2);
    const p = points[i].p;
    P.push(p.x - s.x, p.y - s.y, p.z - s.z, p.x + s.x, p.y + s.y, p.z + s.z);
    N.push(n.x, n.y, n.z, n.x, n.y, n.z);
    if (i > 0) { const k = (i - 1) * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  return { P, N, I };
}
function joinParts(parts) {
  const P = [], N = [], I = [];
  for (const g of parts) { const o = P.length / 3; P.push(...g.P); N.push(...g.N); I.push(...g.I.map((k) => k + o)); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint16Array(I) };
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n));

const glow = [];
// Spine line: the centre of the back, from below the belt to the collar.
glow.push(ribbon(range(1.0, 1.47, 40).map((y) => project(v3(0, y, -1), v3(0, y, 0), 0.006)), 0.04));
// Shoulder fork: from the spine across each shoulder blade.
for (const s of [1, -1]) glow.push(ribbon(range(0, 1, 14).map((t) => {
  const x = s * 0.13 * t, y = 1.43 - 0.07 * t;
  return project(v3(x, y, -1), v3(x * 0.9, y, 0), 0.006);
}), 0.024));
// Forearm strips (outer back of each forearm) and wrist rings.
for (const s of [1, -1]) {
  const a = ARM[s];
  const d2 = a.W.clone().sub(a.E).normalize();
  const out = v3(s * 0.7, 0, -0.7);
  out.addScaledVector(d2, -out.dot(d2)).normalize();
  glow.push(ribbon(range(0.06, 0.92, 18).map((t) => {
    const c = a.E.clone().lerp(a.W, t);
    return project(c.clone().addScaledVector(out, 0.3), c, 0.005);
  }), 0.022));
  const c = a.W.clone().addScaledVector(d2, -0.015);
  const u = out, v = new THREE.Vector3().crossVectors(d2, u).normalize();
  // Cast from inside the sleeve outward: a ray from outside on the body side would hit the coat first.
  const ring = range(0, 1, 16).map((t) => {
    const ang = t * Math.PI * 2;
    const dir = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
    const h = project(c, c.clone().add(dir), 0);
    return { p: h.p.addScaledVector(dir, 0.005), n: dir };
  });
  glow.push(ribbon(ring, 0.014));
}
const harness = joinParts(glow);

// Visor: a smoked half-mask band across the eyes, on the Visor bone (rest = down, as the runtime expects). One smooth
// rigid plate: per angle, the radius that clears the face at both rows (nose included), then smoothed across angles.
const visorRows = [L.eye - 0.013, L.eye + 0.017];
const visorParts = [], visorEdge = [];
{
  const segs = 24, a0 = -80, a1 = 80, zc = 0.0;
  const angles = range(a0, a1, segs);
  const radial = (deg) => { const r = THREE.MathUtils.degToRad(deg); return v3(Math.sin(r), 0, Math.cos(r)); };
  const rad = angles.map((deg) => Math.max(...visorRows.map((y) => {
    const h = project(v3(0, y, zc).addScaledVector(radial(deg), 0.4), v3(0, y, zc), 0);
    return Math.hypot(h.p.x, h.p.z - zc);
  })) + 0.006);
  const sm = rad.map((_, i) => { let t = 0, n = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < rad.length) { t += Math.max(rad[j], rad[i]); n++; } } return t / n; });
  const P = [], N = [], I = [];
  angles.forEach((deg, i) => {
    const d = radial(deg);
    for (const y of visorRows) { P.push(d.x * sm[i], y, zc + d.z * sm[i]); N.push(d.x, 0, d.z); }
  });
  for (let i = 0; i < segs; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  visorParts.push({ P, N, I });
  // A thin lit line along the lower edge (the harness material).
  visorEdge.push(ribbon(angles.map((deg, i) => { const d = radial(deg); return { p: v3(d.x * (sm[i] + 0.001), visorRows[0] + 0.002, zc + d.z * (sm[i] + 0.001)), n: d }; }), 0.003));
}
const visor = joinParts(visorParts);
const vEdge = joinParts(visorEdge);

// ---------------------------------------------------------------- assemble the glTF
const buffer = root0.listBuffers()[0];
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
for (const n of root0.listNodes()) n.dispose();
for (const s of root0.listScenes()) s.dispose();
const scene = doc.createScene('Scene');
const root = doc.createNode('Wraith');
scene.addChild(root);
doc.getRoot().setDefaultScene(scene);
const nodes = new Map();
for (const [name, parent, off] of RIG) {
  const n = doc.createNode(name).setTranslation(off);
  nodes.set(name, n);
  (parent ? nodes.get(parent) : root).addChild(n);
}
const ibm = new Float32Array(RIG.length * 16);
RIG.forEach(([n], i) => ibm.set(bind.get(n).matrixWorld.clone().invert().toArray(), i * 16));
const skin = doc.createSkin('HumanoidSkin').setSkeleton(nodes.get('Hips')).setInverseBindMatrices(acc('MAT4', ibm));
for (const [n] of RIG) skin.addJoint(nodes.get(n));

// Body: the Meshy primitive, refitted and skinned.
const bodyMat = prim0.getMaterial().setName('WraithBody');
const bodySkin = skinArrays(pos);
prim0.setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', nrm))
  .setAttribute('JOINTS_0', acc('VEC4', bodySkin.J4)).setAttribute('WEIGHTS_0', acc('VEC4', bodySkin.W4));

const emissive = doc.createExtension(KHRMaterialsEmissiveStrength);
const harnessMat = doc.createMaterial('WraithHarness').setBaseColorFactor([0.05, 0.08, 0.1, 1]).setRoughnessFactor(0.4).setMetallicFactor(0)
  .setEmissiveFactor([0.62, 0.86, 1.0]).setDoubleSided(true)
  .setExtension('KHR_materials_emissive_strength', emissive.createEmissiveStrength().setEmissiveStrength(3.0));
const visorMat = doc.createMaterial('WraithVisor').setBaseColorFactor([0.025, 0.03, 0.04, 1]).setRoughnessFactor(0.18)
  .setMetallicFactor(0.35).setDoubleSided(true);

// Harness: the lines move with the surface under them; the visor's lit edge rides the Visor bone.
const hSkin = skinArrays(harness.P), eSkin = rigid(vEdge.P, 'Visor');
const harnessAll = {
  P: new Float32Array([...harness.P, ...vEdge.P]), N: new Float32Array([...harness.N, ...vEdge.N]),
  I: new Uint16Array([...harness.I, ...[...vEdge.I].map((k) => k + harness.P.length / 3)]),
  J: new Uint8Array([...hSkin.J4, ...eSkin.J4]), W: new Float32Array([...hSkin.W4, ...eSkin.W4])
};
const vSkin = rigid(visor.P, 'Visor');
const prim = (g, J4, W4, mat) => doc.createPrimitive()
  .setAttribute('POSITION', acc('VEC3', g.P)).setAttribute('NORMAL', acc('VEC3', g.N))
  .setAttribute('JOINTS_0', acc('VEC4', J4)).setAttribute('WEIGHTS_0', acc('VEC4', W4))
  .setIndices(acc('SCALAR', g.I)).setMaterial(mat);
const mesh = root0.listMeshes()[0].setName('WraithMesh');
mesh.addPrimitive(prim(harnessAll, harnessAll.J, harnessAll.W, harnessMat));
mesh.addPrimitive(prim(visor, vSkin.J4, vSkin.W4, visorMat));
root.addChild(doc.createNode('WraithBody').setMesh(mesh).setSkin(skin));

// Visor motion for this head (read by src/player/Wraith.ts): rotation about X and the extra offset when raised.
nodes.get('Visor').setExtras({ visorUp: { rotX: -0.75, offset: [0, 0.005, 0.02] } });

// Clips: the shared set, baked exactly as tools/build-wraith.mjs does.
const names = RIG.map(([n]) => n);
for (const clip of clipSet()) {
  const baked = bakeClip(clip, names);
  const anim = doc.createAnimation(clip.name);
  const input = acc('SCALAR', baked.times);
  const chan = (node, path, arr, type) => {
    const s = doc.createAnimationSampler().setInput(input).setOutput(acc(type, arr)).setInterpolation('LINEAR');
    anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s));
  };
  for (const [bone, arr] of baked.rot) chan(nodes.get(bone), 'rotation', arr, 'VEC4');
  chan(nodes.get('Hips'), 'translation', baked.hips, 'VEC3');
  anim.setExtras({ loop: clip.loop, ...clip.meta });
}
root.setExtras({ rig: 'crownfall-humanoid-v1', clips: CLIP_NAMES, source: 'meshy wraith-a' });

// ---------------------------------------------------------------- checks and write
const tris = { body: index.length / 3, harness: harnessAll.I.length / 3, visor: visor.I.length / 3 };
const total = tris.body + tris.harness + tris.visor;
if (total < 8000 || total > 15000) { console.error(`[fit] ${total} triangles is outside 8–15k`); process.exit(1); }
const raw = `${CACHE}/wraith-meshy.raw.glb`;
await io.write(raw, doc);
const { textures } = await optimizeGlb(raw, OUT);
const bytes = statSync(OUT).size;
const task = JSON.parse(readFileSync(SIDECAR, 'utf8'));
const summary = {
  file: OUT, bytes, triangles: total, primitives: 3, bones: RIG.length, clips: CLIP_NAMES.length, textures,
  perMaterialTriangles: tris,
  source: { tool: task.tool, task_id: task.task_id, ai_model: task.request.ai_model, texture_model: task.request.texture_model, created: task.created.slice(0, 10), file: SRC },
  fit: { heightM: HEIGHT, scale: +S.toFixed(4), upperArm: +upperArm.toFixed(3), foreArm: +foreArm.toFixed(3), bind: 'A-pose (inverse bind matrices from a posed copy of the rig)' },
  clipsFile: 'public/assets/models/humanoid-clips.glb (unchanged; built by tools/build-wraith.mjs)',
  date: new Date().toISOString().slice(0, 10),
  route: 'a — Meshy API v2 (batch 1 "wraith", variant a), fitted to the shared rig in code; harness and visor are own work'
};
writeFileSync('public/assets/models/wraith.json', JSON.stringify(summary, null, 2) + '\n');
console.log(`[fit] ${OUT} ${(bytes / 1024).toFixed(1)} KB · ${total} tris (${JSON.stringify(tris)}) · ${textures} KTX2 textures · ${RIG.length} bones · ${CLIP_NAMES.length} clips`);
if (bytes > 3 * 1024 * 1024) { console.error('[fit] over 3 MB'); process.exit(1); }
