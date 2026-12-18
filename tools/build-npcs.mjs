#!/usr/bin/env node
// Builds the nine speaking NPCs of Prompt 07 on the shared humanoid rig (bible §4, §11.4). This is the designed
// fallback route: no Meshy batch was approved for NPCs (docs/SERVICES.md needs a yes per batch), so every figure is
// own work made in code. One base body (dark matte, stylised like Wraith's fallback) is varied per character in
// proportion, palette and hair, and each wears the silhouette prop the bible names:
//   Sera's tagged coat · Lucien's cane and suit · Ivo's taped umbrella and camera · Rusk's high collar ·
//   Mara's greatcoat and amber eye ring · Nera's cut-insignia jacket and lamp pendant · Tamsin's head-wrap and
//   clipboard · Ledger's open ledger · the Steward's umbrella.
// Each GLB is one skinned mesh with two primitives (matte body + emissive accents), so a figure costs two draw calls
// (the runtime swaps in two materials shared by every NPC). No clips: they come from humanoid-clips.glb by bone name.
//
//   node tools/build-npcs.mjs            → public/assets/models/npc-<id>.glb + npcs.json

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { BONES, makeSkeleton } from './lib/humanoid.mjs';
import { loft, profile, ellipsoid, strip, clamp01, ramp, rigid, skin, lin } from './lib/meshkit.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const OUT = 'public/assets/models';
const CACHE = 'tools/.cache';
mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const skel = makeSkeleton();
const W = (n) => skel.bones.get(n).getWorldPosition(new THREE.Vector3());

// ---------------------------------------------------------------- per-character design
// top: torso + skirt colour; coatTo: where the coat hem ends (y); shoulder: torso width factor; hair: style.
const NPCS = {
  sera: {
    name: 'Dr. Sera Venn', scale: 0.9, shoulder: 0.94, coatTo: 0.3, coatFlare: 1.18, collar: 'open', hair: 'braids',
    c: { skin: 0x7a5440, hair: 0x9a9a9e, top: 0x6b5a3e, topDark: 0x4f4330, shirt: 0x2a2622, legs: 0x26231f, shoes: 0x17130f, glow: 0xe0a243 },
    props: ['tags', 'glasses', 'wrench']
  },
  lucien: {
    name: 'Lucien Vale', scale: 1.0, shoulder: 1.04, coatTo: 0.74, coatFlare: 1.0, collar: 'lapel', hair: 'slick',
    c: { skin: 0x6e4a36, hair: 0x15100d, top: 0x5a1424, topDark: 0x3c0d18, shirt: 0xb9a48a, legs: 0x4a1220, shoes: 0x120b0b, glow: 0xd8b25a },
    props: ['cane', 'rings', 'waistcoat']
  },
  ivo: {
    name: 'Ivo Sen', scale: 0.97, shoulder: 0.9, coatTo: 0.9, coatFlare: 1.0, collar: 'none', hair: 'messy',
    c: { skin: 0x8a6a52, hair: 0x1a1612, top: 0x3e4636, topDark: 0x2c3227, shirt: 0x5b5f66, legs: 0x2b2d30, shoes: 0x151515, glow: 0xffd27a },
    props: ['umbrella', 'camera', 'canisters']
  },
  rusk: {
    name: 'Anika Rusk', scale: 0.96, shoulder: 0.95, coatTo: 0.62, coatFlare: 0.98, collar: 'high', hair: 'bob',
    c: { skin: 0x9a7a66, hair: 0x8e9196, top: 0xc9c1ae, topDark: 0xa79f8c, shirt: 0xc9c1ae, legs: 0xb3ab98, shoes: 0x2a2724, glow: 0x66d1f2 },
    props: ['pin']
  },
  mara: {
    name: 'Mara Voss', scale: 1.03, shoulder: 1.02, coatTo: 0.26, coatFlare: 1.12, collar: 'high', hair: 'bun',
    c: { skin: 0x7c5a46, hair: 0x26262a, top: 0x1a2340, topDark: 0x121a30, shirt: 0x10141f, legs: 0x141a2a, shoes: 0x0e0f12, glow: 0xf2a93b },
    props: ['eyering', 'epaulettes']
  },
  nera: {
    name: 'Nera Quill', scale: 0.98, shoulder: 1.0, coatTo: 0.9, coatFlare: 1.06, collar: 'flight', hair: 'undercut',
    c: { skin: 0x8c6450, hair: 0xc8ccd2, top: 0x4c5056, topDark: 0x35383d, shirt: 0x1c1e22, legs: 0x22252a, shoes: 0x111214, glow: 0xf2b35a },
    props: ['pendant', 'insignia']
  },
  tamsin: {
    name: 'Tamsin Oyelaran', scale: 0.95, shoulder: 0.96, coatTo: 0.5, coatFlare: 1.1, collar: 'none', hair: 'wrap',
    c: { skin: 0x5e3e2c, hair: 0x14100d, top: 0x3a4a5a, topDark: 0x2c3846, shirt: 0x2a2a2a, legs: 0x2a2622, shoes: 0x141210, glow: 0xff8a3d, wrap: 0xe5732e, wrap2: 0x1f8a86 },
    props: ['clipboard']
  },
  ledger: {
    name: 'Ledger', scale: 1.0, shoulder: 0.88, coatTo: 0.7, coatFlare: 0.96, collar: 'lapel', hair: 'short',
    c: { skin: 0x9a785e, hair: 0x2a2520, top: 0x24242a, topDark: 0x1a1a1f, shirt: 0xd8d2c4, legs: 0x1e1e23, shoes: 0x0e0e10, glow: 0xd8b25a },
    props: ['ledger', 'glasses']
  },
  steward: {
    name: 'Dominion Steward', scale: 1.0, shoulder: 1.0, coatTo: 0.66, coatFlare: 1.0, collar: 'lapel', hair: 'short',
    c: { skin: 0x6a4a38, hair: 0x120e0c, top: 0x2a1418, topDark: 0x1e0e12, shirt: 0x7a1a2a, legs: 0x1c1012, shoes: 0x0e0b0b, glow: 0xc0234a },
    props: ['openUmbrella']
  }
};

// ---------------------------------------------------------------- small geometry helpers
function cyl(r0, r1, h, segs = 10) { const g = new THREE.CylinderGeometry(r1, r0, h, segs, 1); return g; }
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };

function buildFigure(id, d) {
  const C = Object.fromEntries(Object.entries(d.c).map(([k, v]) => [k, lin(v)]));
  const body = [], glow = [];
  const S = d.shoulder;

  // Torso: the coat or jacket, closed; a shirt strip down the front.
  const TORSO = [[1.555, 0.105, 0.09], [1.515, 0.19 * S, 0.116], [1.47, 0.2 * S, 0.122], [1.38, 0.172 * S, 0.126], [1.26, 0.152 * S, 0.118], [1.12, 0.144 * S, 0.11], [1.0, 0.158 * S, 0.118], [0.96, 0.164 * S, 0.122]];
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
  const shirtW = d.collar === 'lapel' ? 0.05 : 0.03;
  const torsoColor = (p) => {
    const front = p.z > 0 && Math.abs(p.x) < shirtW + (1.5 - p.y) * (d.collar === 'lapel' ? 0.06 : 0.02) && p.y < 1.5 && p.y > (d.props.includes('waistcoat') ? 1.3 : 0.9);
    if (d.props.includes('waistcoat') && p.z > 0 && Math.abs(p.x) < 0.1 && p.y < 1.32 && p.y > 0.98) return C.topDark;
    return front ? C.shirt : C.top;
  };
  body.push(skin(loft(profile(TORSO, 18), { segs: 32, capTop: true }), torsoW, torsoColor));

  // Coat / jacket skirt: four panels on the coat bones, down to the hem.
  const hem = d.coatTo, fl = d.coatFlare;
  const SKIRT = profile([[0.985, 0.17 * S, 0.128], [Math.max(hem, 0.8), 0.19 * fl, 0.15 * fl], [hem, 0.21 * fl + (0.9 - hem) * 0.05, 0.17 * fl + (0.9 - hem) * 0.04]], 10);
  for (const [bone, arc] of [['CoatFL', [9, 90]], ['CoatBL', [90, 176]], ['CoatBR', [184, 270]], ['CoatFR', [270, 351]]]) {
    body.push(skin(loft(SKIRT, { segs: 8, arc }), (p) => { const t = Math.pow(clamp01((0.985 - p.y) / 0.6), 0.9); return [['Hips', 1 - t], [bone, t]]; },
      (p) => (p.y < hem + 0.04 ? C.topDark : C.top)));
  }

  // Collar.
  if (d.collar === 'high') body.push(skin(loft(profile([[1.72, 0.07, 0.072], [1.6, 0.074, 0.076], [1.5, 0.11, 0.1]], 4), { segs: 24 }), rigid('Spine2'), C.top));
  if (d.collar === 'lapel') for (const s of [1, -1]) body.push(skin(loft(profile([[1.52, 0.07, 0.13], [1.3, 0.055, 0.135], [1.12, 0.04, 0.12]], 4), { segs: 3, arc: s > 0 ? [8, 40] : [320, 352] }), torsoW, C.topDark));
  if (d.collar === 'flight') body.push(skin(loft(profile([[1.6, 0.1, 0.095], [1.5, 0.15 * S, 0.12]], 2), { segs: 24, arc: [30, 330] }), rigid('Spine2'), C.topDark));
  if (d.collar === 'open') body.push(skin(loft(profile([[1.62, 0.095, 0.09], [1.5, 0.12, 0.105]], 2), { segs: 20, arc: [40, 320] }), rigid('Spine2'), C.topDark));

  // Neck, head, a face read in close-ups (brow shadow, eyes, nose), hair.
  body.push(skin(loft(profile([[1.67, 0.044, 0.048], [1.52, 0.05, 0.054]], 3), { segs: 14 }), ramp('Spine2', 'Neck', 1.53, 1.6), C.skin));
  body.push(skin(ellipsoid([0, 1.735, 0.012], [0.082, 0.108, 0.094], 20, 14), rigid('Head'), C.skin));
  for (const s of [1, -1]) body.push(skin(ellipsoid([s * 0.03, 1.752, 0.093], [0.014, 0.008, 0.006], 8, 6), rigid('Head'), lin(0x0a0a0c)));
  body.push(skin(ellipsoid([0, 1.762, 0.088], [0.05, 0.008, 0.012], 10, 4), rigid('Head'), C.hair));
  body.push(skin(ellipsoid([0, 1.725, 0.1], [0.012, 0.022, 0.014], 6, 6), rigid('Head'), C.skin));
  hair(d, C, body);

  // Arms: sleeves, cuffs, hands.
  for (const s of [1, -1]) {
    const L = s > 0 ? 'Left' : 'Right';
    const x = W(L + 'Arm').x * (0.96 + 0.04 * S);
    const up = profile([[1.53, 0.058, 0.06], [1.3, 0.052, 0.054], [1.19, 0.048, 0.05]], 6).map(r => ({ ...r, cx: x }));
    body.push(skin(loft(up, { segs: 12 }), (p) => {
      if (p.y > 1.43) { const t = clamp01((p.y - 1.43) / 0.1); return [[L + 'Arm', 1 - t * 0.5], [L + 'Shoulder', t * 0.5]]; }
      return ramp(L + 'ForeArm', L + 'Arm', 1.16, 1.22)(p);
    }, C.top));
    const fore = profile([[1.19, 0.048, 0.05], [1.0, 0.045, 0.046], [0.955, 0.05, 0.05]], 6).map(r => ({ ...r, cx: x }));
    body.push(skin(loft(fore, { segs: 12 }), (p) => ramp(L + 'Hand', L + 'ForeArm', 0.94, 0.97)(p), C.top));
    body.push(skin(ellipsoid([x, 0.88, 0.006], [0.026, 0.068, 0.04], 10, 8), rigid(L + 'Hand'), C.skin));
  }

  // Legs and shoes.
  for (const s of [1, -1]) {
    const L = s > 0 ? 'Left' : 'Right';
    const x = W(L + 'UpLeg').x;
    body.push(skin(loft(profile([[0.98, 0.078, 0.082], [0.7, 0.062, 0.066], [0.5, 0.052, 0.056]], 6).map(r => ({ ...r, cx: x * 0.95 })), { segs: 12 }),
      (p) => p.y > 0.9 ? ramp(L + 'UpLeg', 'Hips', 0.9, 1.0)(p) : ramp(L + 'Leg', L + 'UpLeg', 0.48, 0.54)(p), C.legs));
    body.push(skin(loft(profile([[0.5, 0.052, 0.056], [0.3, 0.046, 0.05], [0.15, 0.044, 0.046]], 5).map(r => ({ ...r, cx: x })), { segs: 12 }),
      (p) => ramp(L + 'Foot', L + 'Leg', 0.12, 0.17)(p), C.legs));
    const shoe = new THREE.BoxGeometry(0.09, 0.08, 0.25, 2, 2, 5);
    const bp = shoe.attributes.position;
    for (let i = 0; i < bp.count; i++) { const f = (bp.getZ(i) + 0.125) / 0.25; bp.setXYZ(i, bp.getX(i) * (1 - 0.3 * f ** 3), bp.getY(i) * (1 - 0.35 * f * f), bp.getZ(i)); }
    shoe.translate(x, 0.04, 0.05); shoe.computeVertexNormals();
    body.push(skin(shoe, (p) => { const t = clamp01((p.z - 0.07) / 0.06); return [[L + 'Foot', 1 - t], [L + 'ToeBase', t]]; }, C.shoes));
  }

  props(d, C, body, glow, torsoW);

  const groups = { body: mergeGeometries(body.map(g => g.index ? g : g)), glow: glow.length ? mergeGeometries(glow) : null };
  return groups;
}

function hair(d, C, body) {
  const H = (g) => body.push(skin(g, rigid('Head'), C.hair));
  switch (d.hair) {
    case 'braids': {
      const cap = ellipsoid([0, 0, 0], [0.088, 0.112, 0.1], 18, 10, 0, 1.7); cap.rotateX(-0.3); cap.translate(0, 1.75, -0.006); H(cap);
      for (const s of [1, -1]) { const b = cyl(0.016, 0.012, 0.3, 6); b.translate(s * 0.05, 1.6, -0.07); body.push(skin(b, (p) => p.y > 1.66 ? [['Head', 1]] : [['Neck', 0.5], ['Spine2', 0.5]], C.hair)); }
      break;
    }
    case 'slick': { const cap = ellipsoid([0, 0, 0], [0.087, 0.1, 0.1], 18, 10, 0, 1.55); cap.rotateX(-0.45); cap.translate(0, 1.76, -0.01); H(cap); break; }
    case 'messy': { const cap = ellipsoid([0, 0, 0], [0.094, 0.118, 0.104], 18, 10, 0, 1.6); cap.rotateX(-0.25); cap.translate(0, 1.77, -0.004); H(cap); break; }
    case 'bob': {
      const bob = loft(profile([[1.85, 0.02, 0.02], [1.82, 0.08, 0.085], [1.74, 0.098, 0.104], [1.66, 0.1, 0.1]], 6).map(r => ({ ...r, cz: -0.008 })), { segs: 20, arc: [62, 298], capTop: true });
      H(bob); break;
    }
    case 'bun': {
      const cap = ellipsoid([0, 0, 0], [0.086, 0.104, 0.098], 18, 10, 0, 1.6); cap.rotateX(-0.35); cap.translate(0, 1.755, -0.006); H(cap);
      H(ellipsoid([0, 1.78, -0.11], [0.038, 0.036, 0.034], 10, 8)); break;
    }
    case 'undercut': {
      // Short silver top, shaved sides (the sides read as the skin tone darkened).
      const top = ellipsoid([0, 0, 0], [0.072, 0.07, 0.096], 16, 8, 0, 1.1); top.translate(0, 1.79, 0.0); H(top);
      break;
    }
    case 'wrap': {
      const C2 = { ...C };
      const wrap = loft(profile([[1.92, 0.03, 0.03], [1.88, 0.09, 0.1], [1.8, 0.1, 0.11], [1.74, 0.094, 0.104]], 6).map(r => ({ ...r, cz: -0.01 })), { segs: 20, capTop: true });
      body.push(skin(wrap, rigid('Head'), (p) => (Math.floor((p.y - 1.74) / 0.035) % 2 === 0 ? C2.wrap : C2.wrap2)));
      break;
    }
    default: { const cap = ellipsoid([0, 0, 0], [0.088, 0.1, 0.1], 18, 10, 0, 1.5); cap.rotateX(-0.4); cap.translate(0, 1.765, -0.008); H(cap); }
  }
}

function props(d, C, body, glow, torsoW) {
  const R = W('RightArm').x, Lx = W('LeftArm').x;
  for (const p of d.props) switch (p) {
    case 'tags': {   // hand-written tags all over the coat (bible §4.3)
      const rnd = mulberry(7);
      for (let i = 0; i < 26; i++) {
        const y = 0.45 + rnd() * 1.0, a = (rnd() * 300 + 30) * Math.PI / 180;
        const r = y > 0.98 ? 0.15 : 0.19 + (0.98 - y) * 0.08;
        const g = new THREE.PlaneGeometry(0.03, 0.045);
        g.rotateY(a); g.translate(Math.sin(a) * (r + 0.008), y, Math.cos(a) * (r * 0.8 + 0.008));
        body.push(skin(g, y > 0.98 ? torsoW : () => [['Hips', 1]], lin(0xe9dfc4)));
      }
      break;
    }
    case 'glasses': {
      for (const s of [1, -1]) { const t = new THREE.TorusGeometry(0.018, 0.003, 4, 12); t.translate(s * 0.03, 1.752, 0.1); body.push(skin(t, rigid('Head'), lin(0x9a8a6a))); }
      if (d.hair === 'braids') { const ch = cyl(0.002, 0.002, 0.2, 4); ch.rotateZ(0.2); ch.translate(0.06, 1.6, 0.08); body.push(skin(ch, rigid('Spine2'), lin(0x9a8a6a))); }
      break;
    }
    case 'wrench': { const g = new THREE.BoxGeometry(0.02, 0.2, 0.012); g.translate(R, 0.8, 0.04); body.push(skin(g, rigid('RightHand'), lin(0x8a8f96))); break; }
    case 'cane': {   // the cane he does not need, gold knob
      body.push(skin(at(cyl(0.012, 0.012, 0.86, 8), R - 0.01, 0.44, 0.07), rigid('RightHand'), lin(0x1a0d0a)));
      glow.push(skin(at(new THREE.SphereGeometry(0.022, 8, 6), R - 0.01, 0.89, 0.07), rigid('RightHand'), C.glow));
      break;
    }
    case 'rings': for (const s of [1, -1]) glow.push(skin(at(new THREE.TorusGeometry(0.02, 0.005, 4, 10), (s > 0 ? Lx : R), 0.86, 0.03), rigid(s > 0 ? 'LeftHand' : 'RightHand'), C.glow)); break;
    case 'waistcoat': glow.push(skin(at(cyl(0.002, 0.002, 0.12, 4).rotateZ(Math.PI / 2), 0.05, 1.12, 0.118), torsoW, C.glow)); break;   // watch chain
    case 'umbrella': {   // closed, taped, hooked over the left forearm
      const shaft = cyl(0.03, 0.012, 0.78, 8); shaft.translate(Lx + 0.03, 0.62, 0.06);
      body.push(skin(shaft, rigid('LeftHand'), (p) => (Math.abs(((p.y - 0.4) / 0.12) % 1) < 0.2 ? lin(0xc9c3b0) : lin(0x15161a))));
      body.push(skin(at(new THREE.TorusGeometry(0.035, 0.008, 4, 10, Math.PI).rotateY(Math.PI / 2), Lx + 0.03, 1.02, 0.06), rigid('LeftHand'), lin(0x15161a)));
      break;
    }
    case 'camera': {
      body.push(skin(at(new THREE.BoxGeometry(0.12, 0.08, 0.06), 0, 1.3, 0.15), rigid('Spine2'), lin(0x121214)));
      body.push(skin(at(cyl(0.025, 0.025, 0.05, 10).rotateX(Math.PI / 2), 0, 1.3, 0.19), rigid('Spine2'), lin(0x2c2f35)));
      glow.push(skin(at(new THREE.CircleGeometry(0.016, 10), 0, 1.3, 0.2151), rigid('Spine2'), C.glow));
      break;
    }
    case 'canisters': for (let i = 0; i < 4; i++) body.push(skin(at(cyl(0.014, 0.014, 0.05, 6), -0.1 + i * 0.065, 1.16, 0.125), torsoW, lin(0x8a8a80))); break;
    case 'pin': glow.push(skin(at(new THREE.CircleGeometry(0.014, 8), 0.08, 1.43, 0.125), rigid('Spine2'), C.glow)); break;
    case 'eyering': glow.push(skin(at(new THREE.TorusGeometry(0.017, 0.0035, 4, 14), 0.03, 1.752, 0.098), rigid('Head'), C.glow)); break;   // her left eye (+X)
    case 'epaulettes': for (const s of [1, -1]) body.push(skin(at(new THREE.BoxGeometry(0.1, 0.02, 0.08), s * 0.17, 1.52, 0), rigid(s > 0 ? 'LeftShoulder' : 'RightShoulder'), C.topDark)); break;
    case 'pendant': {   // a single brass lamp pendant (Lamp-Warden revival)
      body.push(skin(at(cyl(0.0015, 0.0015, 0.16, 3), 0, 1.47, 0.11), rigid('Spine2'), lin(0x7a5a2a)));
      glow.push(skin(at(cyl(0.012, 0.016, 0.034, 8), 0, 1.38, 0.13), rigid('Spine2'), C.glow));
      break;
    }
    case 'insignia': {   // the patch cut off: a ragged lighter scar of thread where it was
      const g = new THREE.RingGeometry(0.028, 0.034, 6); g.rotateY(Math.PI / 2); g.translate(0.205, 1.44, 0.0);
      body.push(skin(g, rigid('LeftShoulder'), lin(0x8a8d90)));
      break;
    }
    case 'clipboard': {
      body.push(skin(at(new THREE.BoxGeometry(0.2, 0.28, 0.01), Lx + 0.02, 0.86, 0.09), rigid('LeftHand'), lin(0x6a4a2a)));
      body.push(skin(at(new THREE.PlaneGeometry(0.17, 0.22), Lx + 0.02, 0.85, 0.0956), rigid('LeftHand'), lin(0xe8e2d2)));
      break;
    }
    case 'ledger': {
      const book = new THREE.BoxGeometry(0.28, 0.02, 0.2); book.rotateX(-0.5); book.translate(Lx + 0.02, 0.92, 0.12);
      body.push(skin(book, rigid('LeftHand'), (p) => (p.y > 0.925 ? lin(0xe0d8c4) : lin(0x3a2a18))));
      for (const s of [1, -1]) glow.push(skin(at(new THREE.BoxGeometry(0.02, 0.02, 0.02), Lx + 0.02 + s * 0.13, 0.9, 0.2), rigid('LeftHand'), C.glow));   // brass corners
      break;
    }
    case 'openUmbrella': {   // the Steward's umbrella, open, held over the head (bible §5.3)
      body.push(skin(at(cyl(0.008, 0.008, 1.2, 6), R, 1.4, 0.06), rigid('RightHand'), lin(0x111111)));
      const canopy = new THREE.ConeGeometry(0.52, 0.22, 10, 1, true); canopy.translate(R + 0.06, 2.05, 0.06);
      body.push(skin(canopy, rigid('RightHand'), lin(0x5a0f1e)));
      break;
    }
  }
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- glTF
function prepare(g) {
  const ng = g.index ? g : g;
  for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight', 'color'].includes(k)) ng.deleteAttribute(k);
  return ng;
}

async function write(id, d) {
  const groups = buildFigure(id, d);
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  const root = doc.createNode(`NPC_${id}`).setScale([d.scale, d.scale, d.scale]);
  scene.addChild(root);
  const nodes = new Map();
  for (const [name, parent, off] of BONES) {
    const n = doc.createNode(name).setTranslation(off);
    nodes.set(name, n);
    (parent ? nodes.get(parent) : root).addChild(n);
  }
  const ibm = new Float32Array(BONES.length * 16);
  BONES.forEach(([n], i) => ibm.set(new THREE.Matrix4().makeTranslation(W(n).clone().negate()).toArray(), i * 16));
  const skinDef = doc.createSkin('HumanoidSkin').setSkeleton(nodes.get('Hips'))
    .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buffer));
  for (const [n] of BONES) skinDef.addJoint(nodes.get(n));
  const emissive = doc.createExtension(KHRMaterialsEmissiveStrength);
  const mats = {
    body: doc.createMaterial('NpcBody').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.78).setMetallicFactor(0).setDoubleSided(true),
    glow: doc.createMaterial('NpcGlow').setBaseColorFactor([0.05, 0.05, 0.05, 1]).setRoughnessFactor(0.4).setMetallicFactor(0)
      .setEmissiveFactor([1, 1, 1]).setExtension('KHR_materials_emissive_strength', emissive.createEmissiveStrength().setEmissiveStrength(2.5))
  };
  const mesh = doc.createMesh(`NpcMesh_${id}`);
  let tris = 0;
  for (const [key, g0] of Object.entries(groups)) {
    if (!g0) continue;
    const g = prepare(g0);
    tris += g.index.count / 3;
    const a = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    mesh.addPrimitive(doc.createPrimitive()
      .setAttribute('POSITION', a('VEC3', new Float32Array(g.attributes.position.array)))
      .setAttribute('NORMAL', a('VEC3', new Float32Array(g.attributes.normal.array)))
      .setAttribute('COLOR_0', a('VEC3', new Float32Array(g.attributes.color.array)))
      .setAttribute('JOINTS_0', a('VEC4', new Uint8Array(g.attributes.skinIndex.array)))
      .setAttribute('WEIGHTS_0', a('VEC4', new Float32Array(g.attributes.skinWeight.array)))
      .setIndices(a('SCALAR', g.attributes.position.count > 65535 ? new Uint32Array(g.index.array) : new Uint16Array(g.index.array)))
      .setMaterial(mats[key]));
  }
  root.addChild(doc.createNode(`NpcBody_${id}`).setMesh(mesh).setSkin(skinDef));
  root.setExtras({ rig: 'crownfall-humanoid-v1', npc: id, name: d.name, props: d.props });
  const raw = `${CACHE}/npc-${id}.raw.glb`, out = `${OUT}/npc-${id}.glb`;
  await new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]).write(raw, doc);
  await optimizeGlb(raw, out);
  const bytes = statSync(out).size;
  if (tris > 12000) throw new Error(`${id}: ${tris} triangles (max 12k)`);
  if (bytes > 2.5 * 1024 * 1024) throw new Error(`${id}: ${bytes} bytes (max 2.5 MB)`);
  return { id, name: d.name, file: out, bytes, triangles: tris, primitives: groups.glow ? 2 : 1, scale: d.scale, props: d.props };
}

const only = process.argv[2];
const report = [];
for (const [id, d] of Object.entries(NPCS)) if (!only || only === id) report.push(await write(id, d));
for (const r of report) console.log(`[npcs] ${r.file} ${(r.bytes / 1024).toFixed(1)} KB · ${r.triangles} tris · ${r.primitives} primitives · ${r.props.join(', ')}`);
if (!only) writeFileSync(`${OUT}/npcs.json`, JSON.stringify({
  route: 'fallback — designed stylised figures built in code on the shared rig (no generation service, no third-party mesh)',
  clips: 'public/assets/models/humanoid-clips.glb (idle, talk_idle1, talk_idle2, gesture1, gesture2 used)',
  date: new Date().toISOString().slice(0, 10), npcs: report
}, null, 2) + '\n');
