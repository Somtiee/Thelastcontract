#!/usr/bin/env node
// Builds public/assets/models/humanoid-clips.glb from Meshy library motion (batch "anim1", Mixamo skeleton) retargeted
// onto the shared CROWNFALL rig by tools/lib/mocap.mjs, plus the code-built clips the library has no match for (jump,
// land, dash, vault, glide: those follow the controller's physics). Writes src/player/clipTimes.json, the hit frame
// and length of every one-shot, which the animation graph and combat read so damage lands on the contact frame.
//
//   node tools/build-mocap-clips.mjs
//
// Every clip the game already names keeps its name, so the Wraith and every NPC play the new motion with no change
// to how they load. New clips (combat idle, strike variants, knock-down, extra talk loops) are added beside them.
// Build time only; src/ never imports this file.

import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { BONES, clipSet, bakeClip, makeSkeleton, fk } from './lib/humanoid.mjs';
import { loadMeshyFile, makeRetargeter } from './lib/mocap.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const CACHE = 'tools/.cache';
const OUT = 'public/assets/models/humanoid-clips.glb';
mkdirSync(CACHE, { recursive: true });

const SRC = {
  combat: 'assets-src/meshy/anim-combat/model.glb', move: 'assets-src/meshy/anim-move/model.glb', talk: 'assets-src/meshy/anim-talk/model.glb',
  walk: 'assets-src/meshy/wraith-rig/walking.glb', run: 'assets-src/meshy/wraith-rig/running.glb'
};
const files = {}, rts = {};
for (const [k, f] of Object.entries(SRC)) { files[k] = await loadMeshyFile(f); rts[k] = makeRetargeter(files[k]); }
const clipOf = (ref) => { const [k, n] = ref.split('/'); const c = files[k].clips.get(n); if (!c) throw new Error(`no clip ${ref}`); return { rt: rts[k], clip: c, k }; };

// ---------------------------------------------------------------- contact detection on the source motion
/** Time (in [t0, t1]) where `joint` reaches furthest forward (+Z) from the hips: the strike's contact frame. */
function reachPeak(ref, joint, t0, t1) {
  const { rt, clip } = clipOf(ref);
  let best = t0, bz = -Infinity;
  for (let t = t0; t <= t1; t += 1 / 120) {
    const j = rt.jointAt(clip, t, joint), h = rt.jointAt(clip, t, 'Hips');
    const z = j.z - h.z + j.y * 0.15;   // forward, with a little credit for height (hooks and uppercuts rise)
    if (z > bz) { bz = z; best = t; }
  }
  return best;
}
/** Time where a joint is highest (a raised guard, an arm over the head). */
function heightPeak(ref, joint, t0, t1) {
  const { rt, clip } = clipOf(ref);
  let best = t0, by = -Infinity;
  for (let t = t0; t <= t1; t += 1 / 120) { const y = rt.jointAt(clip, t, joint).y; if (y > by) { by = y; best = t; } }
  return best;
}
/** Time where a joint is lowest (a slam, a kneel). */
function heightLow(ref, joint, t0, t1) {
  const { rt, clip } = clipOf(ref);
  let best = t0, by = Infinity;
  for (let t = t0; t <= t1; t += 1 / 120) { const y = rt.jointAt(clip, t, joint).y; if (y < by) { by = y; best = t; } }
  return best;
}
/** Left heel strike of a gait: the left foot furthest forward of the hips. */
function heelStrike(ref, joint = 'LeftFoot') {
  const { clip } = clipOf(ref);
  return reachPeak(ref, joint, 0, clip.duration - 1 / 120);
}

// ---------------------------------------------------------------- clip definitions
// A warped one-shot maps source [t0, hit] onto [0, hitAt] and [hit, t1] onto [hitAt, hitAt + recover]: the wind-up is
// compressed so the press lands fast, the follow-through keeps its weight.
const defs = [];
const loop = (name, ref, { t0 = 0, t1 = null, phase = 0, blend = 0.25, speed = 1 } = {}) => defs.push({ name, ref, loop: true, t0, t1, phase, blend, speed });
const shot = (name, ref, t0, hit, t1, hitAt, recover, meta = {}) => defs.push({ name, ref, loop: false, t0, hit, t1, hitAt, recover, meta });

// Locomotion. Gait clips start on the left heel strike so the graph's footstep phase (L at 0, R at 0.5) holds.
loop('idle', 'move/Idle');
loop('combat_idle', 'combat/Combat_Stance');
loop('walk', 'walk/Walking', { phase: heelStrike('walk/Walking'), blend: 0.08 });
loop('run', 'run/Running', { phase: heelStrike('run/Running'), blend: 0.06 });
loop('sprint', 'move/Lean_Forward_Sprint', { phase: heelStrike('move/Lean_Forward_Sprint'), blend: 0.05 });

// Pulse Strike chain: jab → cross → finisher, with variants the graph picks between so a fight never loops one combo.
const jab = reachPeak('combat/Left_Jab_from_Guard', 'LeftHand', 0.2, 1.2);
const cross = reachPeak('combat/Right_Jab_from_Guard', 'RightHand', 0.2, 1.4);
const hook = reachPeak('combat/Left_Hook_from_Guard', 'LeftHand', 0.15, 0.8);
const upper = heightPeak('combat/Right_Uppercut_from_Guard', 'RightHand', 0.2, 0.85);
const kick = reachPeak('combat/Spartan_Kick', 'RightFoot', 0.2, 1.1);
const kickL = reachPeak('combat/Spartan_Kick', 'LeftFoot', 0.2, 1.1);
const spartan = Math.max(kick, kickL) === kick ? ['RightFoot', kick] : ['LeftFoot', kickL];
const elbow = reachPeak('combat/Elbow_Strike', 'RightForeArm', 0.3, 1.6);
const round = reachPeak('combat/Roundhouse_Kick', 'RightFoot', 0.6, 2.0);
const slam = heightLow('combat/Charged_Ground_Slam', 'RightHand', 1.0, 2.4);
shot('strike1', 'combat/Left_Jab_from_Guard', Math.max(0, jab - 0.32), jab, Math.min(jab + 0.55, 1.73), 0.11, 0.30, { limb: 'LeftHand' });
shot('strike2', 'combat/Right_Jab_from_Guard', Math.max(0, cross - 0.36), cross, Math.min(cross + 0.6, 2.0), 0.12, 0.32, { limb: 'RightHand' });
shot('strike2b', 'combat/Left_Hook_from_Guard', Math.max(0, hook - 0.3), hook, Math.min(hook + 0.4, 1.0), 0.13, 0.30, { limb: 'LeftHand' });
shot('strike3', 'combat/Spartan_Kick', Math.max(0, spartan[1] - 0.5), spartan[1], Math.min(spartan[1] + 0.5, 1.4), 0.2, 0.42, { limb: spartan[0], heavy: true });
shot('strike3b', 'combat/Right_Uppercut_from_Guard', Math.max(0, upper - 0.38), upper, Math.min(upper + 0.35, 1.0), 0.17, 0.38, { limb: 'RightHand', heavy: true });
shot('strike3c', 'combat/Elbow_Strike', Math.max(0, elbow - 0.45), elbow, Math.min(elbow + 0.6, 2.47), 0.16, 0.40, { limb: 'RightForeArm', heavy: true });
shot('strike_round', 'combat/Roundhouse_Kick', Math.max(0, round - 0.7), round, Math.min(round + 0.6, 2.67), 0.3, 0.5, { limb: 'RightFoot', heavy: true });
// Aegis: the guard snaps up and holds through the parry window.
const guard = heightPeak('move/Block1', 'LeftHand', 0.3, 2.0);
shot('parry', 'move/Block1', Math.max(0, guard - 0.35), guard, Math.min(guard + 0.6, 3.4), 0.08, 0.42);
// Shockwave: a charged ground slam; the ring fires on the slam frame.
shot('shockwave', 'combat/Charged_Ground_Slam', Math.max(0, slam - 1.0), slam, Math.min(slam + 0.7, 3.0), 0.32, 0.5, { heavy: true });
// Reactions.
shot('hit', 'move/Hit_Reaction', 0, 0.12, 0.9, 0.06, 0.5);
shot('hit_face', 'talk/Face_Punch_Reaction', 0, 0.2, 1.3, 0.1, 0.8);
shot('knockdown', 'talk/Knock_Down', 0, 0.5, clipOf('talk/Knock_Down').clip.duration, 0.4, clipOf('talk/Knock_Down').clip.duration - 0.5);
const kneel = heightLow('talk/Kneel_on_One_Knee_and_Stand', 'Hips', 0.2, 2.0);
shot('yield', 'talk/Kneel_on_One_Knee_and_Stand', 0, kneel, kneel + 0.05, 0.6, 0.05);
// Conversation.
loop('npc_idle', 'talk/Idle_3');
loop('talk_idle1', 'talk/Talk_with_Hands_Open');
loop('talk_idle2', 'talk/Talk_with_Right_Hand_Open');
loop('talk_passionate', 'talk/Talk_Passionately');
loop('talk_angry', 'talk/Stand_Talking_Angry', { t1: 10.4 });
loop('listen', 'talk/Listening_Gesture');
shot('gesture1', 'talk/Shrug', 0, 0.9, 2.0, 0.6, 1.1);
shot('gesture2', 'talk/Talk_Passionately', 1.0, 2.0, 3.6, 1.0, 1.6);

// ---------------------------------------------------------------- sampling
const names = BONES.map(([n]) => n);
const slerpPose = (a, b, w) => ({ rot: new Map([...a.rot].map(([k, q]) => [k, q.clone().slerp(b.rot.get(k) ?? q, w)])), hips: a.hips.clone().lerp(b.hips, w) });

function makeClip(d) {
  const { rt, clip } = clipOf(d.ref);
  if (d.loop) {
    const t1 = d.t1 ?? clip.duration;
    const dur = (t1 - d.t0) / d.speed;
    const srcT = (t) => d.t0 + (((t * d.speed + d.phase - d.t0) % (t1 - d.t0)) + (t1 - d.t0)) % (t1 - d.t0);
    const h0 = rt.sample(clip, d.t0).hips, h1 = rt.sample(clip, t1).hips;
    const drift = h1.clone().sub(h0); drift.y = 0;
    const detrended = (s) => {
      const p = rt.sample(clip, s);
      p.hips.sub(drift.clone().multiplyScalar((s - d.t0) / (t1 - d.t0)));
      p.hips.x -= h0.x; p.hips.z -= h0.z;
      return p;
    };
    const start = detrended(srcT(0));
    return {
      name: d.name, duration: dur, loop: true, fps: 30, meta: { source: `Meshy library: ${clip.name}` },
      sample(t) {
        // Root travel (the drift across the window) is removed and the sway kept; the last `blend` seconds ease into
        // the first frame so the loop closes without a pop.
        const p = detrended(srcT(t));
        const w = Math.max(0, (t - (dur - d.blend)) / d.blend);
        if (w > 0) return slerpPose(p, start, w * w * (3 - 2 * w));
        return p;
      }
    };
  }
  const dur = d.hitAt + d.recover;
  const h0 = rt.sample(clip, d.t0).hips, h1 = rt.sample(clip, d.t1).hips;
  const srcT = (t) => t <= d.hitAt ? d.t0 + (d.hit - d.t0) * (t / d.hitAt) : d.hit + (d.t1 - d.hit) * Math.min(1, (t - d.hitAt) / d.recover);
  return {
    name: d.name, duration: dur, loop: false, fps: 30, meta: { source: `Meshy library: ${clip.name}`, hit: d.hitAt, ...d.meta },
    sample(t) {
      const s = srcT(t);
      const p = rt.sample(clip, s);
      const f = (s - d.t0) / Math.max(1e-6, d.t1 - d.t0);
      p.hips.x -= h0.x + (h1.x - h0.x) * f; p.hips.z -= h0.z + (h1.z - h0.z) * f;
      return p;
    }
  };
}

// Procedural clips kept: they follow physics, not a performance.
const KEEP = ['jump_start', 'jump_loop', 'land', 'dash', 'vault', 'glide'];
const proc = clipSet().filter(c => KEEP.includes(c.name));
const clips = [...defs.map(makeClip), ...proc];

// ---------------------------------------------------------------- checks
const skel = makeSkeleton();
const report = {};
for (const c of clips) {
  const n = Math.round(c.duration * 30);
  let minFoot = Infinity, maxHips = -Infinity, nan = 0;
  for (let i = 0; i <= n; i++) {
    const p = c.sample((i / n) * c.duration);
    for (const q of p.rot.values()) if (!Number.isFinite(q.x + q.y + q.z + q.w)) nan++;
    const w = fk(skel, p, ['LeftToeBase', 'RightToeBase', 'Hips']);
    minFoot = Math.min(minFoot, w.LeftToeBase.y, w.RightToeBase.y);
    maxHips = Math.max(maxHips, Math.hypot(p.hips.x, p.hips.z));
  }
  report[c.name] = { dur: +c.duration.toFixed(3), hit: c.meta?.hit ?? null, minToe: +minFoot.toFixed(3), hipsXZ: +maxHips.toFixed(3) };
  if (nan) throw new Error(`${c.name}: ${nan} non-finite rotations`);
}
console.table(report);
if (process.env.DUMP) {
  // Stick-figure poses for a contact-sheet check (tools/.cache only).
  const body = names.filter(n => !/^Coat|^Visor/.test(n));
  const dump = {};
  for (const c of clips) dump[c.name] = { duration: c.duration, frames: Array.from({ length: 10 }, (_, i) => { const t = c.duration * i / 9; const w = fk(skel, c.sample(t), body); return { t, j: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v.toArray().map(x => +x.toFixed(3))])) }; }) };
  writeFileSync(`${CACHE}/clips-sheet.json`, JSON.stringify(dump));
}

// ---------------------------------------------------------------- write
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('Scene');
const root = doc.createNode('HumanoidRig');
scene.addChild(root);
const nodes = new Map();
for (const [name, parent, off] of BONES) { const n = doc.createNode(name).setTranslation(off); nodes.set(name, n); (parent ? nodes.get(parent) : root).addChild(n); }
for (const clip of clips) {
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
root.setExtras({ rig: 'crownfall-humanoid-v1', clips: clips.map(c => c.name), motion: 'Meshy animation library (retargeted) + code-built physics clips' });
const raw = `${CACHE}/humanoid-clips.raw.glb`;
await new NodeIO().write(raw, doc);
await optimizeGlb(raw, OUT);

const times = Object.fromEntries(clips.filter(c => !c.loop || c.name.startsWith('strike')).map(c => [c.name, { dur: +c.duration.toFixed(4), hit: c.meta?.hit ?? null, limb: c.meta?.limb ?? null, heavy: !!c.meta?.heavy }]));
writeFileSync('src/player/clipTimes.json', JSON.stringify(times, null, 1) + '\n');
console.log(`[clips] ${OUT} ${(statSync(OUT).size / 1024).toFixed(1)} KB · ${clips.length} clips (${defs.length} from Meshy motion, ${proc.length} code-built)`);
