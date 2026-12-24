// Where am I, and where is it (a player's review: "I am lost as to where we are going"). A round minimap in the top
// right turns with the camera, like a street map held the way you face: up is where the camera looks. It shows the
// district drawn from its own collision mesh (floors shaded by height, walls as outlines), the objective as an amber
// diamond that pins to the rim with an arrow when it is off the map, enemies as red dots, and Wraith as the arrow in
// the middle. M opens the whole district north-up (main.ts pauses for it).
//
// The district is drawn once per level into an offscreen canvas (2-4 px per metre); each frame only crops and turns
// that image, so the map costs one drawImage and a few shapes.

import type * as THREE from 'three';
import './minimap.css';

export interface MapMarks {
  /** Wraith's position and body yaw (forward = (sin yaw, cos yaw)). */
  player: { x: number; z: number; yaw: number };
  /** Camera forward on the ground plane (not normalised). */
  look: { x: number; z: number };
  objective: { x: number; z: number } | null;
  enemies: Array<{ x: number; z: number }>;
}

const AMBER = '#ffb547';
const RED = '#ff4a3a';
/** Metres from the map's centre to its rim. */
const VIEW_M = 40;

export class Minimap {
  readonly el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private base: HTMLCanvasElement | null = null;
  private minX = 0; private minZ = 0; private ppm = 2; private w = 0; private h = 0;
  private visible = true;
  /** Milliseconds the district's map took to draw at load (the dev hooks report it). */
  bakeMs = 0;

  constructor(geometry: THREE.BufferGeometry | null) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.canvas = document.createElement('canvas');
    this.el.append(this.canvas);
    const n = document.createElement('div'); n.className = 'minimap-key'; n.textContent = 'M · MAP';
    this.el.append(n);
    document.body.append(this.el);
    this.ctx = this.canvas.getContext('2d');
    const t0 = performance.now();
    if (geometry) this.base = this.bake(geometry);
    this.bakeMs = performance.now() - t0;
  }

  /** Draw the district from above once: floors by height (higher is lighter), then walls as outlines. */
  private bake(g: THREE.BufferGeometry): HTMLCanvasElement | null {
    const pos = g.attributes.position;
    const idx = g.index;
    if (!pos || !idx) return null;
    const P = pos.array as ArrayLike<number>;
    const I = idx.array as ArrayLike<number>;
    const triCount = I.length / 3;
    // Bounds of what can be stood on (floors), so far-off skyline boxes do not shrink the playable map to a dot.
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    const floors: Array<[number, number]> = [];   // [triangle index, mean height]
    const walls: number[] = [];
    for (let t = 0; t < triCount; t++) {
      const a = I[t * 3]! * 3, b = I[t * 3 + 1]! * 3, c = I[t * 3 + 2]! * 3;
      const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!;
      const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-9) continue;
      const up = ny / len;
      const my = (P[a + 1]! + P[b + 1]! + P[c + 1]!) / 3;
      if (up > 0.7 && my > -20 && my < 120) {
        floors.push([t, my]);
        for (const k of [a, b, c]) {
          minX = Math.min(minX, P[k]!); maxX = Math.max(maxX, P[k]!);
          minZ = Math.min(minZ, P[k + 2]!); maxZ = Math.max(maxZ, P[k + 2]!);
        }
        minY = Math.min(minY, my); maxY = Math.max(maxY, my);
      } else if (Math.abs(up) < 0.35) walls.push(t);
    }
    if (!floors.length) return null;
    const pad = 12;
    minX -= pad; minZ -= pad; maxX += pad; maxZ += pad;
    const extent = Math.max(maxX - minX, maxZ - minZ);
    this.ppm = Math.max(1, Math.min(4, 2048 / extent));
    this.minX = minX; this.minZ = minZ;
    this.w = Math.ceil((maxX - minX) * this.ppm); this.h = Math.ceil((maxZ - minZ) * this.ppm);
    const cv = document.createElement('canvas');
    cv.width = this.w; cv.height = this.h;
    const c = cv.getContext('2d');
    if (!c) return null;
    const X = (k: number) => (P[k]! - minX) * this.ppm;
    const Z = (k: number) => (P[k + 2]! - minZ) * this.ppm;
    floors.sort((p, q) => p[1] - q[1]);
    const span = Math.max(1, maxY - minY);
    // Height in a few steps so a rooftop reads as one block, not a gradient.
    for (const [t, my] of floors) {
      const k = Math.round(((my - minY) / span) * 5) / 5;
      const l = 18 + k * 28;
      c.fillStyle = `hsl(214, 18%, ${l}%)`;
      const a = I[t * 3]! * 3, b = I[t * 3 + 1]! * 3, d = I[t * 3 + 2]! * 3;
      c.beginPath(); c.moveTo(X(a), Z(a)); c.lineTo(X(b), Z(b)); c.lineTo(X(d), Z(d)); c.closePath();
      c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 0.6; c.stroke();   // close the hairline seams between triangles
    }
    c.strokeStyle = 'rgba(190, 206, 226, 0.55)';
    c.lineWidth = Math.max(1, this.ppm * 0.4);
    c.beginPath();
    for (const t of walls) {
      const a = I[t * 3]! * 3, b = I[t * 3 + 1]! * 3, d = I[t * 3 + 2]! * 3;
      c.moveTo(X(a), Z(a)); c.lineTo(X(b), Z(b)); c.lineTo(X(d), Z(d));
    }
    c.stroke();
    return cv;
  }

  setVisible(on: boolean): void {
    if (on === this.visible) return;
    this.visible = on;
    this.el.classList.toggle('off', !on);
  }

  /** Per frame: the minimap, turned so the camera's forward is up. */
  update(m: MapMarks): void {
    const ctx = this.ctx;
    if (!ctx || !this.visible) return;
    const size = this.el.clientWidth || 200;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.round(size * dpr);
    if (this.canvas.width !== px) { this.canvas.width = px; this.canvas.height = px; }
    const r = px / 2;
    const s = (r - 6 * dpr) / VIEW_M;                              // canvas px per metre
    const theta = -Math.PI / 2 - Math.atan2(m.look.z, m.look.x);   // turns the camera's forward to screen up
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    ctx.save();
    ctx.beginPath(); ctx.arc(r, r, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(7, 10, 15, 0.9)'; ctx.fillRect(0, 0, px, px);
    if (this.base) {
      ctx.translate(r, r); ctx.rotate(theta); ctx.scale(s / this.ppm, s / this.ppm);
      ctx.drawImage(this.base, -(m.player.x - this.minX) * this.ppm, -(m.player.z - this.minZ) * this.ppm);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const at = (x: number, z: number): [number, number] => {
      const dx = (x - m.player.x) * s, dz = (z - m.player.z) * s;
      return [r + dx * cos - dz * sin, r + dx * sin + dz * cos];
    };
    const rim = r - 9 * dpr;
    const pin = (p: [number, number]): { p: [number, number]; out: boolean; a: number } => {
      const dx = p[0] - r, dy = p[1] - r, d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      return d > rim ? { p: [r + Math.cos(a) * rim, r + Math.sin(a) * rim], out: true, a } : { p, out: false, a };
    };
    // Enemies: red dots, pinned small to the rim when out of range.
    for (const e of m.enemies) {
      const q = pin(at(e.x, e.z));
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.arc(q.p[0], q.p[1], (q.out ? 2.6 : 3.6) * dpr, 0, Math.PI * 2); ctx.fill();
    }
    // Objective: an amber diamond; off the map, an arrow on the rim pointing the way.
    if (m.objective) {
      const q = pin(at(m.objective.x, m.objective.z));
      ctx.fillStyle = AMBER; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.5 * dpr;
      ctx.save(); ctx.translate(q.p[0], q.p[1]);
      if (q.out) {
        ctx.rotate(q.a);
        ctx.beginPath(); ctx.moveTo(8 * dpr, 0); ctx.lineTo(-5 * dpr, -6.5 * dpr); ctx.lineTo(-2 * dpr, 0); ctx.lineTo(-5 * dpr, 6.5 * dpr); ctx.closePath();
      } else {
        const k = 6.5 * dpr;
        ctx.beginPath(); ctx.moveTo(0, -k); ctx.lineTo(k, 0); ctx.lineTo(0, k); ctx.lineTo(-k, 0); ctx.closePath();
      }
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // Wraith: the arrow in the middle, pointing the way the body faces.
    const fx = Math.sin(m.player.yaw), fz = Math.cos(m.player.yaw);
    const pa = Math.atan2(fx * sin + fz * cos, fx * cos - fz * sin);
    ctx.save(); ctx.translate(r, r); ctx.rotate(pa);
    ctx.fillStyle = '#f4f1ea'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath(); ctx.moveTo(9 * dpr, 0); ctx.lineTo(-6 * dpr, -6 * dpr); ctx.lineTo(-3 * dpr, 0); ctx.lineTo(-6 * dpr, 6 * dpr); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
    // North on the rim (world -Z).
    const nAng = Math.atan2(-1 * cos, -1 * -sin);   // direction of (0, -1) after the turn: (sin, -cos) → angle
    const nx = r + Math.cos(nAng) * (r - 12 * dpr), ny = r + Math.sin(nAng) * (r - 12 * dpr);
    ctx.font = `600 ${11 * dpr}px ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.beginPath(); ctx.arc(nx, ny, 8 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9e2d2'; ctx.fillText('N', nx, ny + 0.5 * dpr);
    ctx.restore();
  }

  /** The whole district, north up, fitted into a canvas (the M map). */
  drawFull(cv: HTMLCanvasElement, m: MapMarks, label: string | null): void {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = cv.width, H = cv.height;
    ctx.fillStyle = '#06090e'; ctx.fillRect(0, 0, W, H);
    if (!this.base) return;
    const k = Math.min(W / this.w, H / this.h) * 0.94;
    const ox = (W - this.w * k) / 2, oy = (H - this.h * k) / 2;
    ctx.drawImage(this.base, ox, oy, this.w * k, this.h * k);
    const at = (x: number, z: number): [number, number] => [ox + (x - this.minX) * this.ppm * k, oy + (z - this.minZ) * this.ppm * k];
    const u = Math.max(1, W / 900);
    for (const e of m.enemies) { const p = at(e.x, e.z); ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(p[0], p[1], 4 * u, 0, Math.PI * 2); ctx.fill(); }
    if (m.objective) {
      const p = at(m.objective.x, m.objective.z);
      ctx.strokeStyle = 'rgba(255, 181, 71, 0.45)'; ctx.lineWidth = 2 * u; ctx.setLineDash([6 * u, 6 * u]);
      const w = at(m.player.x, m.player.z);
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = AMBER; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2 * u;
      const d = 10 * u;
      ctx.beginPath(); ctx.moveTo(p[0], p[1] - d); ctx.lineTo(p[0] + d, p[1]); ctx.lineTo(p[0], p[1] + d); ctx.lineTo(p[0] - d, p[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (label) {
        ctx.font = `600 ${14 * u}px ui-monospace, monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(label, p[0] + d + 6 * u, p[1]);
        ctx.fillStyle = AMBER; ctx.fillText(label, p[0] + d + 6 * u, p[1]);
      }
    }
    const w = at(m.player.x, m.player.z);
    ctx.save(); ctx.translate(w[0], w[1]); ctx.rotate(Math.atan2(Math.cos(m.player.yaw), Math.sin(m.player.yaw)));
    ctx.fillStyle = '#f4f1ea'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(13 * u, 0); ctx.lineTo(-9 * u, -9 * u); ctx.lineTo(-4 * u, 0); ctx.lineTo(-9 * u, 9 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  dispose(): void { this.el.remove(); this.base = null; }
}
