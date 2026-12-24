// Retargets Meshy library clips (Mixamo skeleton, from tools/gen-meshy.mjs batch "anim1") onto the shared CROWNFALL
// rig in tools/lib/humanoid.mjs. Node-only: tools/ builds GLBs from it; src/ never imports it.
//
// Both skeletons were fitted to the same mesh in the same A-pose (Meshy rigged assets-src/meshy/wraith-a/model.glb;
// tools/fit-meshy-wraith.mjs fitted our rig to that file). So the A-pose is the shared reference:
//   1. For each of our bones, the A-pose rotation is the shortest arc from our rest bone direction (identity rest,
//      child offset) to the Mixamo bone's rest direction (to its child), in world space.
//   2. At each frame, the Mixamo bone's world rotation relative to its own rest is applied on top of that A-pose:
//        ourWorld(t) = mixWorld(t) · mixWorldRest⁻¹ · ourWorldA
//      and converted back to a local rotation under our parent. Twist travels with it; bone lengths never change.
//   3. Hips follow the Mixamo hips, scaled by the hip-height ratio. The caller removes horizontal root travel (the
//      controller moves the body) and keeps the sway.

import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { BONES, makeSkeleton } from './humanoid.mjs';

/** Our bone → [Mixamo bone, Mixamo bone whose position gives its direction]. */
export const MAP = {
  Hips: ['Hips', 'Spine'], Spine: ['Spine', 'Spine1'], Spine1: ['Spine1', 'Spine2'], Spine2: ['Spine2', 'Neck'],
  Neck: ['Neck', 'Head'], Head: ['Head', 'HeadTop_End'],
  LeftShoulder: ['LeftShoulder', 'LeftArm'], LeftArm: ['LeftArm', 'LeftForeArm'], LeftForeArm: ['LeftForeArm', 'LeftHand'], LeftHand: ['LeftHand', 'LeftHandMiddle4'],
  RightShoulder: ['RightShoulder', 'RightArm'], RightArm: ['RightArm', 'RightForeArm'], RightForeArm: ['RightForeArm', 'RightHand'], RightHand: ['RightHand', 'RightHandMiddle4'],
  LeftUpLeg: ['LeftUpLeg', 'LeftLeg'], LeftLeg: ['LeftLeg', 'LeftFoot'], LeftFoot: ['LeftFoot', 'LeftToeBase'], LeftToeBase: ['LeftToeBase', 'LeftToe_End'],
  RightUpLeg: ['RightUpLeg', 'RightLeg'], RightLeg: ['RightLeg', 'RightFoot'], RightFoot: ['RightFoot', 'RightToeBase'], RightToeBase: ['RightToeBase', 'RightToe_End']
};
/** Our rest direction for bones that have no child bone of their own (or several). */
const OWN_DIR = { Hips: [0, 1, 0], Spine2: [0, 1, 0], Head: [0, 1, 0], LeftHand: [0, -1, 0], RightHand: [0, -1, 0], LeftToeBase: [0, 0, 1], RightToeBase: [0, 0, 1] };
const CHILD = { Spine: 'Spine1', Spine1: 'Spine2', Neck: 'Head', LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };

const strip = (n) => n.replace(/^mixamorig:/, '');

/** A loaded Meshy file: its node tree as THREE objects plus every animation as per-node samplers. */
export async function loadMeshyFile(file) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(file);
  const objs = new Map();
  const build = (n, parent) => {
    const o = new THREE.Object3D();
    o.name = strip(n.getName());
    o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale());
    o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
    parent.add(o); objs.set(o.name, o);
    n.listChildren().forEach(c => build(c, o));
  };
  const root = new THREE.Object3D();
  for (const s of doc.getRoot().listScenes()) s.listChildren().forEach(n => build(n, root));
  const clips = new Map();
  for (const a of doc.getRoot().listAnimations()) {
    const tracks = [];
    let dur = 0;
    for (const ch of a.listChannels()) {
      const s = ch.getSampler();
      const times = s.getInput().getArray(), values = s.getOutput().getArray();
      dur = Math.max(dur, times[times.length - 1]);
      tracks.push({ obj: objs.get(strip(ch.getTargetNode().getName())), path: ch.getTargetPath(), times, values });
    }
    clips.set(a.getName(), { name: a.getName(), duration: dur, tracks });
  }
  return { root, objs, clips };
}

function sampleTrack(tr, t, out) {
  const { times, values, path } = tr;
  const n = times.length, k = path === 'rotation' ? 4 : 3;
  let i = 0;
  if (t <= times[0]) i = 0; else if (t >= times[n - 1]) i = n - 2; else { while (i < n - 2 && times[i + 1] < t) i++; }
  const t0 = times[i], t1 = times[Math.min(i + 1, n - 1)];
  const f = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
  if (k === 4) {
    const a = new THREE.Quaternion().fromArray(values, i * 4), b = new THREE.Quaternion().fromArray(values, Math.min(i + 1, n - 1) * 4);
    out.quaternion.copy(a.slerp(b, f));
  } else {
    const a = new THREE.Vector3().fromArray(values, i * 3), b = new THREE.Vector3().fromArray(values, Math.min(i + 1, n - 1) * 3);
    (path === 'translation' ? out.position : out.scale).copy(a.lerp(b, f));
  }
}

/** Put a loaded file's skeleton at its rest pose, or at time t of a clip. */
export function poseFile(file, clip, t) {
  for (const o of file.objs.values()) { const r = o.userData.rest; o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.copy(r.s); }
  if (clip) for (const tr of clip.tracks) if (tr.obj) sampleTrack(tr, t, tr.obj);
  file.root.updateMatrixWorld(true);
}

const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const wp = (o) => o.getWorldPosition(new THREE.Vector3());

/** Precompute the A-pose correspondence between a Meshy file's rest skeleton and our rig. */
export function makeRetargeter(file) {
  poseFile(file, null, 0);
  const ours = makeSkeleton();
  const restQ = new Map(), aQ = new Map();
  const ourWorldPos = (n) => ours.bones.get(n).getWorldPosition(new THREE.Vector3());
  for (const [b, [src, dirSrc]] of Object.entries(MAP)) {
    const s = file.objs.get(src), d = file.objs.get(dirSrc);
    restQ.set(b, wq(s));
    const srcDir = wp(d).sub(wp(s)).normalize();
    const ourDir = OWN_DIR[b] ? new THREE.Vector3().fromArray(OWN_DIR[b]) : ourWorldPos(CHILD[b]).sub(ourWorldPos(b)).normalize();
    aQ.set(b, new THREE.Quaternion().setFromUnitVectors(ourDir, srcDir));
  }
  const hipsRest = wp(file.objs.get('Hips'));
  const ourHipsY = BONES[0][2][1];
  const ratio = ourHipsY / hipsRest.y;
  const order = BONES.map(([n]) => n).filter(n => MAP[n]);
  const parentOf = Object.fromEntries(BONES.map(([n, p]) => [n, p]));

  /** Our pose at time t of `clip`: { rot: Map(bone → local quat), hips: Vector3 }. */
  function sample(clip, t, { hipsOffset = null } = {}) {
    poseFile(file, clip, t);
    const world = new Map();
    const rot = new Map();
    for (const b of order) {
      const s = file.objs.get(MAP[b][0]);
      const w = wq(s).multiply(restQ.get(b).clone().invert()).multiply(aQ.get(b));
      world.set(b, w);
      const p = parentOf[b];
      const pw = p && world.has(p) ? world.get(p) : new THREE.Quaternion();
      rot.set(b, pw.clone().invert().multiply(w));
    }
    const h = wp(file.objs.get('Hips'));
    const hips = new THREE.Vector3((h.x - hipsRest.x) * ratio, h.y * ratio, (h.z - hipsRest.z) * ratio);
    if (hipsOffset) hips.sub(hipsOffset);
    return { rot, hips };
  }
  /** World position of a Mixamo joint at time t (for contact and hit-frame detection). */
  function jointAt(clip, t, name) { poseFile(file, clip, t); return wp(file.objs.get(name)); }
  return { sample, jointAt, ratio, hipsRest };
}
