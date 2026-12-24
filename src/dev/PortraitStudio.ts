// The portrait studio (Prompt 07, dev only: ?dev=portraits). fal is not approved for this project, so the dossier
// portraits (3:4) and dialogue busts (square) are rendered in-engine from the shipped figures, in the bible §11.5
// treatment: a dark ground, a strong rim light in the character's district colour, a slight halftone. Wraith's
// dossier raises his signing (right) hand into frame, with the scar across its back (bible §2: "a scar on his signing
// hand is visible in his portrait"). tools/shoot-portraits.mjs drives this page and writes the WebP files.
//
// Imported only under __DEV_HOOKS__, so none of this ships in the production bundle.

import * as THREE from 'three';
import castJson from '../content/cast.json';
import { Npc } from '../world/Npc';
import { Wraith } from '../player/Wraith';
import { registerHook } from '../core/CaptureHooks';

export type PortraitKind = 'bust' | 'dossier';
export const PORTRAIT_IDS = ['wraith', 'nera', 'sera', 'lucien', 'ivo', 'rusk', 'mara', 'tamsin', 'ledger'] as const;
export const PORTRAIT_SIZE: Record<PortraitKind, [number, number]> = { bust: [768, 768], dossier: [768, 1024] };

interface Figure { root: THREE.Object3D; head: THREE.Object3D; hips: THREE.Object3D; hand: THREE.Object3D | null; step(dt: number): void; dispose(): void }

const speakers = (castJson as { speakers: Record<string, { rim: string; name: string; plate: string }> }).speakers;

/**
 * A pale scar across the signing (right) hand, where the glove has been cut. Placed after posing, on the side of the
 * hand that faces the lens: a little past the wrist along the forearm line, out at the glove's surface.
 */
function placeScar(scene: THREE.Scene, hand: THREE.Object3D, cam: THREE.Camera): THREE.Object3D {
  const wrist = hand.getWorldPosition(new THREE.Vector3());
  const elbow = (hand.parent ?? hand).getWorldPosition(new THREE.Vector3());
  const along = wrist.clone().sub(elbow).normalize();
  const toCam = cam.position.clone().sub(wrist).normalize();
  const at = wrist.clone().addScaledVector(along, 0.06).addScaledVector(toCam, 0.036);
  const g = new THREE.Group();
  g.name = 'SignatureScar';
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.008), new THREE.MeshBasicMaterial({ color: 0x0a0605, toneMapped: false }));
  const scar = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.0026), new THREE.MeshBasicMaterial({ color: 0xa88e7c, toneMapped: false }));
  scar.position.z = 0.0008;
  g.add(slit, scar);
  g.position.copy(at);
  g.lookAt(cam.position);
  g.rotateZ(0.5);                           // diagonal across the back of the hand
  scene.add(g);
  return g;
}

async function figure(renderer: THREE.WebGLRenderer, id: string, kind: PortraitKind): Promise<Figure> {
  if (id === 'wraith') {
    const w = await Wraith.load(renderer);
    const hand = w.bones.get('RightHand');
    if (kind === 'dossier') w.graph.play('gesture1');
    const idle = { speed: 0, grounded: true, vy: 0, mode: 'ground' as const, gliding: false, vaultProgress: 0, fallSpeed: 0 };
    return { root: w.root, head: w.bones.get('Head') ?? w.root, hips: w.bones.get('Hips') ?? w.root, hand: hand ?? null, step: (dt) => w.update(dt, idle), dispose: () => w.root.removeFromParent() };
  }
  const n = await Npc.load(renderer, id);
  n.setTalking(kind === 'dossier');
  let head: THREE.Object3D = n.root, hips: THREE.Object3D = n.root;
  n.root.traverse(o => { if (o.name === 'Head') head = o; if (o.name === 'Hips') hips = o; });
  return { root: n.root, head, hips, hand: null, step: (dt) => n.update(dt), dispose: () => n.dispose() };
}

/** Deterministic noise for the grain. */
function hash(x: number, y: number): number { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }

/** The ink-wash finish: dark ground with a faint glow in the rim colour, the render over it, a halftone screen, grain. */
function finish(src: HTMLCanvasElement, rim: THREE.Color, out: HTMLCanvasElement): void {
  const w = src.width, h = src.height;
  out.width = w; out.height = h;
  const g = out.getContext('2d')!;
  g.fillStyle = '#06070b'; g.fillRect(0, 0, w, h);
  const r = `${Math.round(rim.r * 255)},${Math.round(rim.g * 255)},${Math.round(rim.b * 255)}`;
  const glow = g.createRadialGradient(w * 0.68, h * 0.32, 0, w * 0.68, h * 0.32, Math.max(w, h) * 0.75);
  glow.addColorStop(0, `rgba(${r},0.20)`); glow.addColorStop(0.45, `rgba(${r},0.06)`); glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const cell = 6, k = 0.38;               // a slight halftone: the dot screen carries 38 % of the tone
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255;
      // 45° screen: rotate into cell space, distance to the cell centre against a radius that grows with the tone.
      const u = (x + y) * 0.7071 / cell, v = (x - y) * 0.7071 / cell;
      const du = u - Math.floor(u) - 0.5, dv = v - Math.floor(v) - 0.5;
      const dot = Math.sqrt(du * du + dv * dv) < Math.sqrt(lum) * 0.62 ? 1 : 0.35;
      const grain = 1 + (hash(x, y) - 0.5) * 0.08;
      const vx = x / w - 0.5, vy = y / h - 0.5, vig = 1 - Math.min(1, (vx * vx + vy * vy) * 1.5);
      const m = ((1 - k) + k * dot) * grain * (0.55 + 0.45 * vig);
      d[i] = Math.min(255, d[i]! * m); d[i + 1] = Math.min(255, d[i + 1]! * m); d[i + 2] = Math.min(255, d[i + 2]! * m);
    }
  }
  g.putImageData(img, 0, 0);
}

export function installPortraitStudio(): void {
  document.body.innerHTML = '';
  document.body.style.margin = '0';
  document.body.style.background = '#000';
  const canvas = document.createElement('canvas');
  const out = document.createElement('canvas');
  document.body.append(out);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  async function render(id: string, kind: PortraitKind): Promise<string> {
    const [w, h] = PORTRAIT_SIZE[kind];
    renderer.setSize(w, h, false);
    const scene = new THREE.Scene();
    const rim = new THREE.Color(speakers[id]?.rim ?? '#B8C6D6');
    scene.add(new THREE.HemisphereLight(0x2a3346, 0x0a0806, 0.35));
    // A soft warm key on the face (the cast is textured Meshy bodies now), the speaker's colour as rim. The key's
    // position and add had been swallowed by this comment, so earlier portraits were rim-lit only.
    const key = new THREE.DirectionalLight(0xf1e6d6, 1.15);
    key.position.set(-2.2, 3.2, 3.4); scene.add(key, key.target);
    const rimA = new THREE.DirectionalLight(rim, 5.5); rimA.position.set(2.6, 2.4, -2.8); scene.add(rimA, rimA.target);
    const rimB = new THREE.DirectionalLight(rim, 2.2); rimB.position.set(-2.8, 0.8, -2.2); scene.add(rimB, rimB.target);

    const f = await figure(renderer, id, kind);
    scene.add(f.root);
    // Settle the pose: idle breathes; the dossier holds the gesture near its peak.
    for (let i = 0; i < (kind === 'dossier' ? 34 : 60); i++) f.step(1 / 60);
    f.root.updateMatrixWorld(true);
    const head = f.head.getWorldPosition(new THREE.Vector3());
    const hips = f.hips.getWorldPosition(new THREE.Vector3());
    key.target.position.copy(head); rimA.target.position.copy(head); rimB.target.position.copy(head);

    // Frame from the bones: the bust runs from just over the crown to mid-chest; the dossier from over the crown to the
    // hips. `torso` (head bone to hips bone) sets the scale, so every figure sits the same way whatever its height.
    const torso = Math.max(0.3, head.y - hips.y);
    const top = head.y + torso * 0.62, bottom = kind === 'bust' ? head.y - torso * 0.55 : hips.y - torso * 0.12;
    const fov = kind === 'bust' ? 22 : 26;
    const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 50);
    // Three-quarter view. Wraith's dossier is taken from his right, so the raised signing hand comes toward the lens.
    const yaw = f.hand && kind === 'dossier' ? -0.55 : 0.42;
    const look = new THREE.Vector3(head.x, (top + bottom) / 2, head.z);
    const dist = (top - bottom) / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    cam.position.set(look.x + Math.sin(yaw) * dist, look.y + 0.05, look.z + Math.cos(yaw) * dist);
    cam.lookAt(look);
    let handInFrame: boolean | null = null;
    if (f.hand && kind === 'dossier') {
      cam.updateMatrixWorld(true);
      const p = f.hand.getWorldPosition(new THREE.Vector3()).project(cam);
      handInFrame = Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9;
      placeScar(scene, f.hand, cam);
    }
    console.info('[portrait]', id, kind, JSON.stringify({ head: head.toArray().map(n => +n.toFixed(2)), hips: hips.toArray().map(n => +n.toFixed(2)), dist: +dist.toFixed(2), handInFrame }));
    renderer.render(scene, cam);

    finish(canvas, rim, out);
    f.dispose();
    renderer.renderLists.dispose();
    return out.toDataURL('image/png');
  }

  registerHook('portraits', { ids: [...PORTRAIT_IDS], sizes: PORTRAIT_SIZE, render });
}
