#!/usr/bin/env node
// Re-skins a Meshy-rigged character (assets-src/meshy/npc-<id>-rig/model.glb, Mixamo-template skeleton) onto the
// shared 27-bone CROWNFALL rig and writes public/assets/models/npc-<id>.glb, so every clip in humanoid-clips.glb
// plays on it. Build time only; src/ never imports this.
//
//   node tools/fit-meshy-npc.mjs sera [--out dir]
//
// How:
//   1. Joint positions come from the rig's bind pose. The mesh is scaled so the Hips sit at the rig's 1.0 and
//      centred on them; the root node scales it back down, so the figure keeps the height Meshy was asked for.
//   2. A posed copy of our skeleton is laid onto the Meshy joints: each bone's world rotation is the one that takes
//      its rest direction (toward its child in our rig) onto the Meshy limb (the same correspondence that
//      tools/lib/mocap.mjs used to retarget the clips, so a clip at its source's rest pose reproduces this pose).
//      Child offsets are that pose read back in the parent's frame: limb lengths are the mesh's, directions ours.
//   3. Inverse bind matrices come from that posed copy, so at our rest pose the figure stands as the clips expect.
//   4. Skin weights move from each Mixamo joint to the bone it maps to (fingers to the hand, toe ends to the toe,
//      head top to the head); duplicates are summed and the four largest kept.
//   5. Meshy's textured PBR material is kept; tools/optimize-glb.mjs resizes textures (KTX2) and compresses.

import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mkdirSync } from 'node:fs';
import { BONES } from './lib/humanoid.mjs';
import { MAP } from './lib/mocap.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const id = process.argv[2];
if (!id) { console.error('usage: node tools/fit-meshy-npc.mjs <id> [--out dir]'); process.exit(1); }
const outDir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'public/assets/models';
const SRC = `assets-src/meshy/npc-${id}-rig/model.glb`;
const RAW = `tools/.cache/npc-${id}.raw.glb`;
const OUT = `${outDir}/npc-${id}.glb`;
mkdirSync('tools/.cache', { recursive: true });

const OWN_DIR = { Hips: [0, 1, 0], Spine2: [0, 1, 0], Head: [0, 1, 0], LeftHand: [0, -1, 0], RightHand: [0, -1, 0], LeftToeBase: [0, 0, 1], RightToeBase: [0, 0, 1] };
const CHILD = { Spine: 'Spine1', Spine1: 'Spine2', Neck: 'Head', LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(SRC);
const root = doc.getRoot();
const strip = n => n.replace(/^mixamorig:/, '');

// ── 1. bind-pose joint positions (from the inverse bind matrices: the space the vertices are in) ─────────────────
const skin = root.listSkins()[0];
const joints = skin.listJoints();
const ibm = skin.getInverseBindMatrices().getArray();
const P = new Map();
joints.forEach((j, i) => {
  const m = new THREE.Matrix4().fromArray(ibm.slice(i * 16, i * 16 + 16)).invert();
  P.set(strip(j.getName()), new THREE.Vector3().setFromMatrixPosition(m));
});
const hips = P.get('Hips');
const k = BONES[0][2][1] / hips.y;
const shift = new THREE.Vector3(-hips.x, 0, -hips.z);
const toRig = v => v.clone().add(shift).multiplyScalar(k);
const W = new Map([...P].map(([n, v]) => [n, toRig(v)]));

// ── 2. posed copy of our skeleton ─────────────────────────────────────────────────────────────────────────────────
const rigBones = BONES.map(([name, parent, off]) => ({ name, parent, off: new THREE.Vector3(...off) }));
const byName = new Map(rigBones.map(b => [b.name, b]));
const rigWorld = new Map();
for (const b of rigBones) rigWorld.set(b.name, b.parent ? rigWorld.get(b.parent).clone().add(b.off) : b.off.clone());
const posedQ = new Map(), posedP = new Map(), offsets = new Map();
for (const b of rigBones) {
  const parentQ = b.parent ? posedQ.get(b.parent) : new THREE.Quaternion();
  const parentP = b.parent ? posedP.get(b.parent) : new THREE.Vector3();
  let pos;
  if (MAP[b.name]) pos = W.get(MAP[b.name][0]).clone();
  else pos = parentP.clone().add(b.off.clone().applyQuaternion(parentQ));   // Visor and coat bones ride along
  let q = parentQ.clone();
  if (MAP[b.name]) {
    const ourDir = OWN_DIR[b.name] ? new THREE.Vector3(...OWN_DIR[b.name]) : rigWorld.get(CHILD[b.name]).clone().sub(rigWorld.get(b.name)).normalize();
    const srcDir = W.get(MAP[b.name][1]).clone().sub(pos).normalize();
    q = new THREE.Quaternion().setFromUnitVectors(ourDir, srcDir);
    // The head of an A-pose model stands upright. The auto-rigger's HeadTop_End is not reliable (7° off on most of the
    // cast and 46° on Lucien, which tipped his head back), so the head keeps the world's up and only moves.
    if (b.name === 'Head') q = new THREE.Quaternion();
  }
  posedQ.set(b.name, q); posedP.set(b.name, pos);
  offsets.set(b.name, b.parent ? pos.clone().sub(parentP).applyQuaternion(parentQ.clone().invert()) : pos.clone());
}

// ── 3. new nodes, skin and inverse bind matrices ──────────────────────────────────────────────────────────────────
const scene = root.listScenes()[0];
const meshNode = root.listNodes().find(n => n.getMesh() && n.getSkin());
const oldJoints = new Set(joints);
for (const n of root.listNodes()) if (n !== meshNode && n.getMesh() === null && !oldJoints.has(n)) n.dispose();
const rootNode = doc.createNode(`NPC_${id}`).setScale([1 / k, 1 / k, 1 / k]);
scene.addChild(rootNode);
const nodes = new Map();
for (const b of rigBones) {
  const o = offsets.get(b.name);
  const n = doc.createNode(b.name).setTranslation([o.x, o.y, o.z]);
  nodes.set(b.name, n);
  (b.parent ? nodes.get(b.parent) : rootNode).addChild(n);
}
meshNode.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
rootNode.addChild(meshNode);
const ibmArr = new Float32Array(rigBones.length * 16);
rigBones.forEach((b, i) => {
  const m = new THREE.Matrix4().compose(posedP.get(b.name), posedQ.get(b.name), new THREE.Vector3(1, 1, 1)).invert();
  ibmArr.set(m.elements, i * 16);
});
const newSkin = doc.createSkin('HumanoidSkin').setSkeleton(nodes.get('Hips'))
  .setInverseBindMatrices(doc.createAccessor('ibm').setType('MAT4').setArray(ibmArr).setBuffer(root.listBuffers()[0]));
for (const b of rigBones) newSkin.addJoint(nodes.get(b.name));
meshNode.setSkin(newSkin);

// ── 4. vertices into rig units, weights onto our bones ────────────────────────────────────────────────────────────
const ourIndex = new Map(rigBones.map((b, i) => [b.name, i]));
const mixToOur = new Map();
for (const [our, [src]] of Object.entries(MAP)) mixToOur.set(src, our);
const parentOfMix = new Map();
for (const j of joints) for (const c of j.listChildren()) parentOfMix.set(strip(c.getName()), strip(j.getName()));
const mapJoint = name => { let n = name; while (n && !mixToOur.has(n)) n = parentOfMix.get(n); return ourIndex.get(mixToOur.get(n ?? 'Hips')); };
const jointMap = joints.map(j => mapJoint(strip(j.getName())));
let minY = Infinity, maxY = -Infinity;
for (const prim of meshNode.getMesh().listPrimitives()) {
  const pos = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0');
  const pa = pos.getArray();
  for (let i = 0; i < pa.length; i += 3) {
    pa[i] = (pa[i] + shift.x) * k; pa[i + 1] = pa[i + 1] * k; pa[i + 2] = (pa[i + 2] + shift.z) * k;
    minY = Math.min(minY, pa[i + 1]); maxY = Math.max(maxY, pa[i + 1]);
  }
  pos.setArray(pa);
  const ja = J.getArray(), wa = Wt.getArray();
  const outJ = new Uint8Array(ja.length), outW = new Float32Array(wa.length);
  for (let v = 0; v < ja.length; v += 4) {
    const acc = new Map();
    for (let c = 0; c < 4; c++) { const w = wa[v + c]; if (w <= 0) continue; const o = jointMap[ja[v + c]]; acc.set(o, (acc.get(o) ?? 0) + w); }
    const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
    top.forEach(([o, w], c) => { outJ[v + c] = o; outW[v + c] = w / sum; });
    if (!top.length) { outJ[v] = 0; outW[v] = 1; }
  }
  prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(outJ).setBuffer(root.listBuffers()[0]));
  prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(outW).setBuffer(root.listBuffers()[0]));
  J.dispose(); Wt.dispose();
}
skin.dispose();
for (const j of joints) j.dispose();
for (const a of root.listAnimations()) a.dispose();
for (const n of root.listNodes()) if (n.getName() === 'Armature' || (n.listChildren().length === 0 && !n.getMesh() && !nodes.has(n.getName()))) { if (n !== rootNode) n.dispose(); }
for (const a of root.listAccessors()) if (a.listParents().length <= 1) a.dispose();

await io.write(RAW, doc);
const res = await optimizeGlb(RAW, OUT);
console.log(`[npc] ${OUT}: height ${((maxY - minY) / k).toFixed(2)} m (rig ${(maxY - minY).toFixed(2)}), root scale ${(1 / k).toFixed(3)}, feet at ${(minY / k).toFixed(3)}`, res?.bytes ? `${(res.bytes / 1024).toFixed(0)} KB` : '');
