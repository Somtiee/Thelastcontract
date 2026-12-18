// The shared CROWNFALL humanoid rig (bible §11.4). Node-only: tools/ builds GLBs from it; src/ never imports it.
// Units are metres, Y is up and the figure faces +Z, so its left side is +X.
// Every bone's rest rotation is identity, so a clip rotation is simply the bone's rotation in its parent's space.
// Sign conventions (rotation about X): a leg or arm swings FORWARD with a negative angle, a knee bends with a positive
// angle, an elbow brings the hand forward with a negative angle, the spine leans forward with a positive angle.

import * as THREE from 'three';

/** [name, parent, local offset]. NPCs built later use the same names and offsets, so every clip plays on them. */
export const BONES = [
  ['Hips', null, [0, 1.0, 0]],
  ['Spine', 'Hips', [0, 0.1, 0]],
  ['Spine1', 'Spine', [0, 0.14, 0]],
  ['Spine2', 'Spine1', [0, 0.14, 0]],
  ['Neck', 'Spine2', [0, 0.14, 0]],
  ['Head', 'Neck', [0, 0.1, 0]],
  ['Visor', 'Head', [0, 0.1, 0.02]],
  ['LeftShoulder', 'Spine2', [0.06, 0.1, 0]],
  ['LeftArm', 'LeftShoulder', [0.16, 0, 0]],
  ['LeftForeArm', 'LeftArm', [0, -0.29, 0]],
  ['LeftHand', 'LeftForeArm', [0, -0.26, 0]],
  ['RightShoulder', 'Spine2', [-0.06, 0.1, 0]],
  ['RightArm', 'RightShoulder', [-0.16, 0, 0]],
  ['RightForeArm', 'RightArm', [0, -0.29, 0]],
  ['RightHand', 'RightForeArm', [0, -0.26, 0]],
  ['LeftUpLeg', 'Hips', [0.1, -0.05, 0]],
  ['LeftLeg', 'LeftUpLeg', [0, -0.44, 0]],
  ['LeftFoot', 'LeftLeg', [0, -0.43, 0]],
  ['LeftToeBase', 'LeftFoot', [0, -0.06, 0.12]],
  ['RightUpLeg', 'Hips', [-0.1, -0.05, 0]],
  ['RightLeg', 'RightUpLeg', [0, -0.44, 0]],
  ['RightFoot', 'RightLeg', [0, -0.43, 0]],
  ['RightToeBase', 'RightFoot', [0, -0.06, 0.12]],
  // Coat bones: driven at runtime by a spring (flare when gliding, follow the thighs when striding). Not in clips.
  ['CoatFL', 'Hips', [0.09, -0.04, 0.1]],
  ['CoatFR', 'Hips', [-0.09, -0.04, 0.1]],
  ['CoatBL', 'Hips', [0.09, -0.04, -0.11]],
  ['CoatBR', 'Hips', [-0.09, -0.04, -0.11]]
];

export const THIGH = 0.44, SHIN = 0.43, ANKLE_H = 0.08, HIP_X = 0.1, HIP_DROP = 0.05, REST_HIPS = 1.0;

export function makeSkeleton() {
  const bones = new Map();
  for (const [name, parent, off] of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.fromArray(off);
    if (parent) bones.get(parent).add(b);
    bones.set(name, b);
  }
  const root = bones.get('Hips');
  root.updateMatrixWorld(true);
  return { bones, root, list: BONES.map(([n]) => bones.get(n)) };
}

// ---------------------------------------------------------------- pose helpers
const D = Math.PI / 180;
const q = (x = 0, y = 0, z = 0, order = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D, y * D, z * D, order));
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Two-bone leg IK in the sagittal plane, with a small roll for lateral offset.
 * hip: hip joint in character space; ankle: target ankle in character space; footPitch: world foot pitch (deg, + = toes down).
 * hipsQ: the Hips bone rotation. Returns local quaternions for UpLeg, Leg, Foot.
 */
export function legIK(hip, ankle, footPitch, hipsQ) {
  const dx = ankle.x - hip.x, dy = ankle.y - hip.y, dz = ankle.z - hip.z;
  const dSag = Math.hypot(dy, dz);
  const d = Math.min(Math.hypot(dSag, dx), THIGH + SHIN - 1e-4);
  const ds = Math.min(dSag, d);
  const theta = Math.atan2(-dz, -dy);
  const cosA = (THIGH * THIGH + ds * ds - SHIN * SHIN) / (2 * THIGH * ds);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const cosG = (THIGH * THIGH + SHIN * SHIN - ds * ds) / (2 * THIGH * SHIN);
  const beta = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosG)));
  const roll = Math.atan2(dx, Math.max(0.2, -dy));
  const thighWorld = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), theta - alpha));
  const upLeg = hipsQ.clone().invert().multiply(thighWorld);
  const leg = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), beta);
  const shinPitch = theta - alpha + beta;
  const foot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), footPitch * D - shinPitch);
  return { upLeg, leg, foot };
}

function hipJoint(side, hipsPos, hipsQ) {
  return new THREE.Vector3(side * HIP_X, -HIP_DROP, 0).applyQuaternion(hipsQ).add(hipsPos);
}

/** A pose: Map bone → quaternion, plus the Hips position. Missing bones stay at rest. */
function emptyPose() { return { rot: new Map(), hips: new THREE.Vector3(0, REST_HIPS, 0) }; }

function setLegsIK(pose, feet) {
  const hq = pose.rot.get('Hips') ?? new THREE.Quaternion();
  for (const [side, prefix] of [[1, 'Left'], [-1, 'Right']]) {
    const f = side === 1 ? feet.L : feet.R;
    const r = legIK(hipJoint(side, pose.hips, hq), f.p, f.pitch ?? 0, hq);
    pose.rot.set(prefix + 'UpLeg', r.upLeg);
    pose.rot.set(prefix + 'Leg', r.leg);
    pose.rot.set(prefix + 'Foot', r.foot);
    if (f.toe != null) pose.rot.set(prefix + 'ToeBase', q(f.toe));
  }
}

// ---------------------------------------------------------------- locomotion (IK feet planted by distance)
/**
 * A gait: speed v (m/s), cycle T (s), flat-foot contact span (m), swing lift (m), hip height, bob, lean, arm swing.
 * The planted ankle moves backward at exactly v in character space, so at speed v a planted foot does not slide.
 */
export const GAITS = {
  walk:   { v: 1.6, T: 1.0,  span: 0.48, lift: 0.1,  liftPow: 1.0,  toeOff: 0.1,  heel: 0.07, hipY: 0.955, bob: 0.022, walkBob: true,  lean: 4,  arm: 22, elbow: 18, twist: 5, width: 0.1 },
  run:    { v: 6.0, T: 0.72, span: 0.6,  lift: 0.34, liftPow: 0.65, toeOff: 0.04, heel: 0.06, hipY: 0.93,  bob: 0.04,  walkBob: false, lean: 11, arm: 42, elbow: 85, twist: 8, width: 0.075 },
  sprint: { v: 9.5, T: 0.62, span: 0.7,  lift: 0.42, liftPow: 0.6,  toeOff: 0.03, heel: 0.06, hipY: 0.915, bob: 0.045, walkBob: false, lean: 17, arm: 58, elbow: 95, twist: 9, width: 0.07 }
};

const hermite = (p0, p1, m0, m1, t) => {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
};

/**
 * Ankle target for one leg at cycle phase u ∈ [0,1). The foot is flat and planted from u = 0 to u = c, moving
 * backward at exactly v in character space. Toe-off keeps that ground speed while the heel lifts; the swing is a
 * Hermite curve that leaves and lands at ground speed, so the foot never skids on contact or release.
 */
function gaitFoot(g, u, side) {
  const c = g.span / (g.v * g.T);
  const half = g.span / 2;
  const x = side * g.width;
  if (u < c) {
    return { p: new THREE.Vector3(x, ANKLE_H, half - g.v * u * g.T), pitch: 0, toe: 0, planted: true };
  }
  const tau = (u - c) * g.T;                    // seconds since the flat phase ended
  const swingT = (1 - c) * g.T;
  if (tau < g.toeOff) {
    const s1 = smooth(tau / g.toeOff);
    return { p: new THREE.Vector3(x, ANKLE_H + g.heel * s1, -half - g.v * tau), pitch: 30 * s1, toe: -30 * s1, planted: false };
  }
  const D = swingT - g.toeOff;
  const t = (tau - g.toeOff) / D;
  const z = hermite(-half - g.v * g.toeOff, half, -g.v * D, -g.v * D, t);
  const arc = Math.pow(Math.sin(Math.PI * Math.pow(t, g.liftPow)), 2);
  const y = ANKLE_H + g.heel * (1 - smooth(clamp01(t / 0.35))) + g.lift * arc;
  const pitch = t < 0.55 ? lerp(30, -10, smooth(t / 0.55)) : t < 0.85 ? -10 : lerp(-10, 0, smooth((t - 0.85) / 0.15));
  const toe = -30 * (1 - smooth(clamp01(t / 0.3)));
  return { p: new THREE.Vector3(x, y, z), pitch, toe, planted: false };
}

function gaitPose(g, phase) {
  const pose = emptyPose();
  const w = 2 * Math.PI;
  // Hips: two bobs per cycle; lowest at mid-stance for running, highest for walking (bobPhase shifts it).
  const c = g.span / (g.v * g.T);
  const mid = c / 2;
  // Walking vaults over the stance leg (highest at mid-stance); running sinks into it (lowest at mid-stance).
  const bob = g.bob * Math.cos(2 * w * (phase - mid) + (g.walkBob ? 0 : Math.PI));
  pose.hips.set(0.012 * Math.sin(w * phase), g.hipY + bob, 0);
  pose.rot.set('Hips', q(0, g.twist * Math.sin(w * (phase - mid - 0.25)), 2 * Math.sin(w * phase)));
  pose.rot.set('Spine', q(g.lean * 0.4, -g.twist * 0.6 * Math.sin(w * (phase - mid - 0.25)), 0));
  pose.rot.set('Spine1', q(g.lean * 0.35, -g.twist * 0.5 * Math.sin(w * (phase - mid - 0.25)), 0));
  pose.rot.set('Spine2', q(g.lean * 0.25, 0, 0));
  pose.rot.set('Neck', q(-g.lean * 0.5, 0, 0));
  pose.rot.set('Head', q(-g.lean * 0.3, 0, 0));
  const L = gaitFoot(g, phase % 1, 1);
  const R = gaitFoot(g, (phase + 0.5) % 1, -1);
  setLegsIK(pose, { L, R });
  // Arms swing opposite to their legs. Left arm forward when the right leg is forward.
  const swingL = Math.sin(w * (phase - mid) + Math.PI / 2);      // +1 when the left foot is at the back
  pose.rot.set('LeftArm', q(-g.arm * swingL, 0, 8));
  pose.rot.set('RightArm', q(g.arm * swingL, 0, -8));
  pose.rot.set('LeftForeArm', q(-g.elbow - 10 * Math.max(0, swingL), 0, 0));
  pose.rot.set('RightForeArm', q(-g.elbow - 10 * Math.max(0, -swingL), 0, 0));
  pose.rot.set('LeftHand', q(-8, 0, 0)); pose.rot.set('RightHand', q(-8, 0, 0));
  return pose;
}

// ---------------------------------------------------------------- keyed poses (actions)
/** Pose spec: { hips:[x,y,z], b:{ Bone:[x,y,z] }, feet:{ L:{p:[x,y,z],pitch}, R:{...} } }. Feet use IK when given. */
function specPose(spec) {
  const pose = emptyPose();
  if (spec.hips) pose.hips.fromArray(spec.hips);
  for (const [name, e] of Object.entries(spec.b ?? {})) pose.rot.set(name, q(...e));
  if (spec.feet) {
    setLegsIK(pose, {
      L: { p: new THREE.Vector3(...spec.feet.L.p), pitch: spec.feet.L.pitch ?? 0, toe: spec.feet.L.toe },
      R: { p: new THREE.Vector3(...spec.feet.R.p), pitch: spec.feet.R.pitch ?? 0, toe: spec.feet.R.toe }
    });
  }
  return pose;
}

function blendSpec(a, b, t) {
  const out = { hips: null, b: {}, feet: null };
  const ah = a.hips ?? [0, REST_HIPS, 0], bh = b.hips ?? [0, REST_HIPS, 0];
  out.hips = ah.map((v, i) => lerp(v, bh[i], t));
  const names = new Set([...Object.keys(a.b ?? {}), ...Object.keys(b.b ?? {})]);
  for (const n of names) {
    const ea = a.b?.[n] ?? [0, 0, 0], eb = b.b?.[n] ?? [0, 0, 0];
    out.b[n] = ea.map((v, i) => lerp(v, eb[i], t));
  }
  if (a.feet || b.feet) {
    const fa = a.feet ?? STAND.feet, fb = b.feet ?? STAND.feet;
    out.feet = {};
    for (const s of ['L', 'R']) out.feet[s] = {
      p: fa[s].p.map((v, i) => lerp(v, fb[s].p[i], t)),
      pitch: lerp(fa[s].pitch ?? 0, fb[s].pitch ?? 0, t),
      toe: lerp(fa[s].toe ?? 0, fb[s].toe ?? 0, t)
    };
  }
  return out;
}

const STAND = {
  hips: [0, 0.985, 0],
  b: { LeftArm: [0, 0, 7], RightArm: [0, 0, -7], LeftForeArm: [-10, 0, 0], RightForeArm: [-10, 0, 0], Spine: [1, 0, 0], Head: [-2, 0, 0] },
  feet: { L: { p: [0.12, ANKLE_H, 0.02] }, R: { p: [-0.12, ANKLE_H, -0.03] } }
};
const S = (over) => {
  // Merge over the stand pose.
  const b = { ...STAND.b, ...(over.b ?? {}) };
  return { hips: over.hips ?? STAND.hips, b, feet: over.feet === null ? undefined : (over.feet ?? STAND.feet) };
};
const FIGHT = S({
  hips: [0, 0.94, 0],
  b: { Spine: [6, 18, 0], Spine1: [3, 8, 0], Head: [-6, -22, 0], LeftArm: [-35, 0, 18], LeftForeArm: [-95, 0, 0], RightArm: [-20, 0, -15], RightForeArm: [-105, 0, 0] },
  feet: { L: { p: [0.14, ANKLE_H, 0.18] }, R: { p: [-0.13, ANKLE_H, -0.2], pitch: 0 } }
});

/** Keyed clip: keys [t, spec], with smooth (eased) interpolation between keys. */
function keyed(keys, loop = false) {
  const dur = keys[keys.length - 1][0];
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    const u = t1 > t0 ? clamp01((t - t0) / (t1 - t0)) : 0;
    return specPose(blendSpec(a, b, smooth(u)));
  };
}

// ---------------------------------------------------------------- the clip set (bible §11.4)
/** Returns [{ name, duration, loop, fps, sample(t) → pose, meta }] */
export function clipSet() {
  const clips = [];
  const add = (name, duration, loop, sample, meta = {}, fps = 30) => clips.push({ name, duration, loop, sample, meta, fps });

  // Idle: breathing, a slow weight shift. Feet stay planted (IK).
  add('idle', 3.0, true, (t) => {
    const w = 2 * Math.PI * t / 3.0;
    return specPose(S({
      hips: [0.012 * Math.sin(w), 0.985 + 0.006 * Math.sin(2 * w), 0],
      b: {
        Hips: [0, 2 * Math.sin(w), 1.2 * Math.sin(w)], Spine: [1 + 1.2 * Math.sin(2 * w), 0, 0], Spine1: [0.8 * Math.sin(2 * w), 0, 0],
        LeftArm: [2 * Math.sin(2 * w + 1), 0, 7 + 1.5 * Math.sin(2 * w)], RightArm: [2 * Math.sin(2 * w), 0, -7 - 1.5 * Math.sin(2 * w)],
        LeftForeArm: [-12, 0, 0], RightForeArm: [-12, 0, 0], Head: [-2 + Math.sin(w), 3 * Math.sin(w * 0.5), 0]
      }
    }));
  });

  for (const [name, g] of Object.entries(GAITS)) {
    add(name, g.T, true, (t) => gaitPose(g, t / g.T), { speed: g.v, stride: g.v * g.T, contact: g.span / (g.v * g.T) }, 60);
  }

  add('jump_start', 0.12, false, keyed([
    [0, S({ hips: [0, 0.93, 0], b: { Spine: [12, 0, 0], LeftArm: [20, 0, 10], RightArm: [20, 0, -10] } })],
    [0.06, S({ hips: [0, 0.88, 0], b: { Spine: [16, 0, 0], LeftArm: [30, 0, 12], RightArm: [30, 0, -12], LeftForeArm: [-20, 0, 0], RightForeArm: [-20, 0, 0] } })],
    [0.12, S({ hips: [0, 1.04, 0], b: { Spine: [-2, 0, 0], LeftArm: [-60, 0, 14], RightArm: [-60, 0, -14] }, feet: { L: { p: [0.11, 0.2, 0.0], pitch: 40 }, R: { p: [-0.11, 0.16, -0.05], pitch: 45 } } })]
  ]));
  add('jump_loop', 0.8, true, (t) => {
    const w = 2 * Math.PI * t / 0.8;
    return specPose({
      hips: [0, 1.0, 0],
      b: {
        Spine: [6, 0, 0], LeftArm: [-35 + 6 * Math.sin(w), 0, 30], RightArm: [-30 - 6 * Math.sin(w), 0, -30],
        LeftForeArm: [-40, 0, 0], RightForeArm: [-45, 0, 0], Head: [-4, 0, 0],
        LeftUpLeg: [-55 + 4 * Math.sin(w), 0, 3], LeftLeg: [80, 0, 0], LeftFoot: [10, 0, 0],
        RightUpLeg: [-15 - 4 * Math.sin(w), 0, -3], RightLeg: [55, 0, 0], RightFoot: [15, 0, 0]
      }
    });
  });
  add('land', 0.3, false, keyed([
    [0, S({ hips: [0, 0.97, 0], b: { Spine: [8, 0, 0], LeftArm: [-30, 0, 25], RightArm: [-30, 0, -25] } })],
    [0.08, S({ hips: [0, 0.8, 0], b: { Spine: [22, 0, 0], Head: [-14, 0, 0], LeftArm: [-10, 0, 30], RightArm: [-10, 0, -30], LeftForeArm: [-40, 0, 0], RightForeArm: [-40, 0, 0] } })],
    [0.3, S({})]
  ]));
  add('dash', 0.3, false, keyed([
    [0, { hips: [0, 0.96, 0], b: { Spine: [28, 0, 0], Spine1: [10, 0, 0], Head: [-26, 0, 0], LeftArm: [40, 0, 22], RightArm: [45, 0, -22], LeftForeArm: [-15, 0, 0], RightForeArm: [-15, 0, 0], LeftUpLeg: [-45, 0, 0], LeftLeg: [60, 0, 0], RightUpLeg: [25, 0, 0], RightLeg: [70, 0, 0], RightFoot: [20, 0, 0] } }],
    [0.18, { hips: [0, 0.95, 0], b: { Spine: [32, 0, 0], Spine1: [12, 0, 0], Head: [-30, 0, 0], LeftArm: [55, 0, 25], RightArm: [58, 0, -25], LeftForeArm: [-10, 0, 0], RightForeArm: [-10, 0, 0], LeftUpLeg: [-40, 0, 0], LeftLeg: [55, 0, 0], RightUpLeg: [30, 0, 0], RightLeg: [75, 0, 0], RightFoot: [20, 0, 0] } }],
    [0.3, { hips: [0, 0.95, 0], b: { Spine: [14, 0, 0], Head: [-10, 0, 0], LeftArm: [10, 0, 10], RightArm: [10, 0, -10], LeftForeArm: [-30, 0, 0], RightForeArm: [-30, 0, 0], LeftUpLeg: [-30, 0, 0], LeftLeg: [40, 0, 0], RightUpLeg: [15, 0, 0], RightLeg: [45, 0, 0] } }]
  ]));
  add('vault', 0.42, false, keyed([
    [0, { hips: [0, 0.95, 0], b: { Spine: [20, 0, 0], LeftArm: [-70, 0, 10], RightArm: [-75, 0, -10], LeftForeArm: [-10, 0, 0], RightForeArm: [-10, 0, 0], LeftUpLeg: [-30, 0, 0], LeftLeg: [50, 0, 0], RightUpLeg: [10, 0, 0], RightLeg: [40, 0, 0] } }],
    [0.16, { hips: [0, 0.98, 0], b: { Spine: [35, 0, -8], Head: [-25, 0, 0], LeftArm: [-40, 0, 5], RightArm: [-45, 0, -5], LeftForeArm: [0, 0, 0], RightForeArm: [0, 0, 0], LeftUpLeg: [-85, 0, 25], LeftLeg: [110, 0, 0], RightUpLeg: [-75, 0, 20], RightLeg: [105, 0, 0], Hips: [0, 0, -12] } }],
    [0.3, { hips: [0, 0.98, 0], b: { Spine: [18, 0, -4], Head: [-12, 0, 0], LeftArm: [10, 0, 25], RightArm: [5, 0, -25], LeftForeArm: [-20, 0, 0], RightForeArm: [-20, 0, 0], LeftUpLeg: [-50, 0, 10], LeftLeg: [70, 0, 0], RightUpLeg: [-20, 0, 8], RightLeg: [60, 0, 0], Hips: [0, 0, -4] } }],
    [0.42, { hips: [0, 0.96, 0], b: { Spine: [8, 0, 0], LeftArm: [0, 0, 8], RightArm: [0, 0, -8], LeftForeArm: [-25, 0, 0], RightForeArm: [-25, 0, 0], LeftUpLeg: [-20, 0, 0], LeftLeg: [30, 0, 0], RightUpLeg: [5, 0, 0], RightLeg: [25, 0, 0] } }]
  ]));
  add('glide', 1.2, true, (t) => {
    const w = 2 * Math.PI * t / 1.2;
    return specPose({
      hips: [0, 1.0, 0],
      b: {
        Spine: [16, 0, 1.5 * Math.sin(w)], Spine1: [6, 0, 0], Head: [-20, 0, 0],
        LeftArm: [-8, 0, 72 + 3 * Math.sin(w)], RightArm: [-8, 0, -72 - 3 * Math.sin(w + 0.4)],
        LeftForeArm: [-6, 0, 8], RightForeArm: [-6, 0, -8], LeftHand: [0, 0, 10], RightHand: [0, 0, -10],
        LeftUpLeg: [12 + 3 * Math.sin(w), 0, 6], LeftLeg: [22, 0, 0], LeftFoot: [30, 0, 0],
        RightUpLeg: [20 - 3 * Math.sin(w), 0, -6], RightLeg: [30, 0, 0], RightFoot: [30, 0, 0]
      }
    });
  });
  // Pulse Strike 1–3 (Prompt 06 adds hitboxes on the hit frame given in meta.hit).
  add('strike1', 0.36, false, keyed([
    [0, FIGHT],
    [0.08, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [6, 26, 0], RightArm: [-15, 0, -25], RightForeArm: [-120, 0, 0] } })],
    [0.14, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [8, -18, 0], Spine1: [4, -10, 0], Head: [-6, 10, 0], RightArm: [-85, 0, -6], RightForeArm: [-8, 0, 0], RightHand: [-10, 0, 0] } })],
    [0.36, FIGHT]
  ]), { hit: 0.14 });
  add('strike2', 0.38, false, keyed([
    [0, FIGHT],
    [0.09, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [6, -14, 0], LeftArm: [-30, 0, 55], LeftForeArm: [-80, 0, 0] } })],
    [0.16, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [8, 34, 0], Spine1: [4, 14, 0], Head: [-6, -26, 0], LeftArm: [-82, -30, 25], LeftForeArm: [-40, 0, 0] } })],
    [0.38, FIGHT]
  ]), { hit: 0.16 });
  add('strike3', 0.5, false, keyed([
    [0, FIGHT],
    [0.14, S({ ...FIGHT, hips: [0, 0.9, 0], b: { ...FIGHT.b, Spine: [-4, 6, 0], LeftArm: [-20, 0, 20], RightArm: [-20, 0, -20], LeftForeArm: [-120, 0, 0], RightForeArm: [-120, 0, 0] } })],
    [0.22, S({ ...FIGHT, hips: [0, 0.9, 0.04], b: { ...FIGHT.b, Spine: [18, 0, 0], Spine1: [6, 0, 0], Head: [-14, 0, 0], LeftArm: [-88, 0, -4], RightArm: [-88, 0, 4], LeftForeArm: [-6, 0, 0], RightForeArm: [-6, 0, 0], LeftHand: [-40, 0, 0], RightHand: [-40, 0, 0] }, feet: { L: { p: [0.14, ANKLE_H, 0.3] }, R: { p: [-0.13, ANKLE_H, -0.2], pitch: 0 } } })],
    [0.5, FIGHT]
  ]), { hit: 0.22 });
  add('parry', 0.36, false, keyed([
    [0, FIGHT],
    [0.07, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [4, 0, 0], LeftArm: [-80, -25, 8], RightArm: [-80, 25, -8], LeftForeArm: [-75, 0, 0], RightForeArm: [-75, 0, 0], LeftHand: [0, 0, 20], RightHand: [0, 0, -20] } })],
    [0.24, S({ ...FIGHT, b: { ...FIGHT.b, Spine: [4, 0, 0], LeftArm: [-82, -25, 8], RightArm: [-82, 25, -8], LeftForeArm: [-78, 0, 0], RightForeArm: [-78, 0, 0], LeftHand: [0, 0, 20], RightHand: [0, 0, -20] } })],
    [0.36, FIGHT]
  ]), { window: [0.04, 0.24] });
  add('shockwave', 0.62, false, keyed([
    [0, FIGHT],
    [0.18, S({ hips: [0, 1.0, 0], b: { Spine: [-8, 0, 0], Head: [-10, 0, 0], LeftArm: [-150, 0, 20], RightArm: [-150, 0, -20], LeftForeArm: [-30, 0, 0], RightForeArm: [-30, 0, 0] }, feet: { L: { p: [0.18, ANKLE_H, 0.05] }, R: { p: [-0.18, ANKLE_H, -0.05] } } })],
    [0.3, S({ hips: [0, 0.62, 0.05], b: { Spine: [40, 0, 0], Spine1: [10, 0, 0], Head: [-25, 0, 0], LeftArm: [-55, 0, 10], RightArm: [-55, 0, -10], LeftForeArm: [-10, 0, 0], RightForeArm: [-10, 0, 0], LeftHand: [-50, 0, 0], RightHand: [-50, 0, 0] }, feet: { L: { p: [0.22, ANKLE_H, 0.2] }, R: { p: [-0.2, ANKLE_H, -0.25], pitch: 10 } } })],
    [0.62, FIGHT]
  ]), { hit: 0.3 });
  add('hit', 0.36, false, keyed([
    [0, FIGHT],
    [0.06, S({ ...FIGHT, hips: [0, 0.93, -0.05], b: { ...FIGHT.b, Spine: [-14, 10, 4], Spine1: [-6, 0, 0], Head: [-18, 12, 0], LeftArm: [-10, 0, 30], RightArm: [5, 0, -30] } })],
    [0.36, FIGHT]
  ]));
  add('yield', 1.2, false, keyed([
    [0, S({})],
    [0.5, S({ hips: [0, 0.75, -0.05], b: { Spine: [18, 0, 0], Head: [12, 0, 0], LeftArm: [-10, 0, 10], RightArm: [-10, 0, -10], LeftForeArm: [-20, 0, 0], RightForeArm: [-20, 0, 0] }, feet: { L: { p: [0.14, ANKLE_H, 0.3] }, R: { p: [-0.13, 0.12, -0.38], pitch: 55 } } })],
    [1.2, S({ hips: [0, 0.55, -0.08], b: { Spine: [20, 0, 0], Spine1: [6, 0, 0], Neck: [10, 0, 0], Head: [22, 0, 0], LeftArm: [-25, 0, 6], RightArm: [-8, 0, -8], LeftForeArm: [-55, 0, 0], RightForeArm: [-10, 0, 0] }, feet: { L: { p: [0.15, ANKLE_H, 0.34] }, R: { p: [-0.13, 0.13, -0.5], pitch: 70 } } })]
  ]));
  for (const [i, sway] of [[1, 1], [2, -1]]) {
    add(`talk_idle${i}`, 4.0, true, (t) => {
      const w = 2 * Math.PI * t / 4.0;
      return specPose(S({
        hips: [0.015 * sway * Math.sin(w), 0.985, 0],
        b: {
          Hips: [0, 3 * sway * Math.sin(w), 1.5 * Math.sin(w)], Spine: [2, -2 * sway * Math.sin(w), 0], Head: [-3 + 2 * Math.sin(2 * w), 6 * Math.sin(w + sway), 0],
          ...(i === 1
            ? { RightArm: [-14 - 6 * Math.sin(2 * w), 0, -10], RightForeArm: [-55 - 10 * Math.sin(2 * w + 0.5), 0, 0], LeftArm: [0, 0, 7], LeftForeArm: [-14, 0, 0] }
            : { LeftArm: [-10, 0, 14], LeftForeArm: [-75 - 8 * Math.sin(2 * w), 0, 0], RightArm: [-10, 0, -14], RightForeArm: [-70 - 8 * Math.sin(2 * w + 1), 0, 0] })
        }
      }));
    });
  }
  add('gesture1', 1.4, false, keyed([
    [0, S({})],
    [0.35, S({ b: { RightArm: [-55, 0, -18], RightForeArm: [-50, 0, 0], RightHand: [20, 0, -10], Spine: [3, -6, 0], Head: [-2, -4, 0] } })],
    [0.95, S({ b: { RightArm: [-58, 0, -24], RightForeArm: [-45, 0, 0], RightHand: [22, 0, -12], Spine: [3, -8, 0], Head: [-2, -6, 0] } })],
    [1.4, S({})]
  ]));
  add('gesture2', 1.4, false, keyed([
    [0, S({})],
    [0.3, S({ b: { LeftArm: [-80, 0, 10], LeftForeArm: [-5, 0, 0], LeftHand: [-5, 0, 0], Spine: [2, 10, 0], Head: [-4, 12, 0] } })],
    [1.0, S({ b: { LeftArm: [-82, 0, 12], LeftForeArm: [-5, 0, 0], LeftHand: [-5, 0, 0], Spine: [2, 12, 0], Head: [-4, 14, 0] } })],
    [1.4, S({})]
  ]));
  return clips;
}

export const CLIP_NAMES = ['idle', 'walk', 'run', 'sprint', 'jump_start', 'jump_loop', 'land', 'dash', 'vault', 'glide',
  'strike1', 'strike2', 'strike3', 'parry', 'shockwave', 'hit', 'yield', 'talk_idle1', 'talk_idle2', 'gesture1', 'gesture2'];

/** Sample a clip to keyframe tracks: { times, rot: Map(bone → Float32Array quats), hips: Float32Array positions }. */
export function bakeClip(clip, boneNames) {
  const n = Math.max(2, Math.round(clip.duration * clip.fps) + 1);
  const times = new Float32Array(n);
  const animated = new Set();
  const samples = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * clip.duration;
    times[i] = t;
    // Loop clips sample their end at t = duration, which the gait/periodic functions make equal to t = 0.
    const pose = clip.sample(clip.loop && i === n - 1 ? 0 : t);
    samples.push(pose);
    for (const k of pose.rot.keys()) animated.add(k);
  }
  const rot = new Map();
  for (const name of boneNames) {
    // Every body bone gets a track (rest where the clip leaves it), so crossfades never strand a bone.
    // Coat bones and the visor are runtime-driven, so no clip touches them.
    if (/^Coat|^Visor/.test(name)) continue;
    const arr = new Float32Array(n * 4);
    let prev = null;
    for (let i = 0; i < n; i++) {
      const qq = (samples[i].rot.get(name) ?? new THREE.Quaternion()).clone();
      if (prev && prev.dot(qq) < 0) { qq.x *= -1; qq.y *= -1; qq.z *= -1; qq.w *= -1; } // keep the hemisphere for slerp
      arr.set([qq.x, qq.y, qq.z, qq.w], i * 4);
      prev = qq;
    }
    rot.set(name, arr);
  }
  const hips = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) hips.set(samples[i].hips.toArray(), i * 3);
  return { times, rot, hips };
}

/** Forward kinematics for checks: apply a pose, return world positions of the named bones. */
export function fk(skel, pose, names) {
  for (const b of skel.list) b.quaternion.identity();
  for (const [n, qq] of pose.rot) skel.bones.get(n)?.quaternion.copy(qq);
  skel.root.position.copy(pose.hips);
  skel.root.updateMatrixWorld(true);
  const out = {};
  for (const n of names) out[n] = skel.bones.get(n).getWorldPosition(new THREE.Vector3());
  return out;
}

export { gaitFoot, gaitPose };
