// Over-the-shoulder camera (bible §8.2): 4.2 m arm, pivot 1.6 m above the feet, 0.6 m right, 55° vertical FOV easing
// to 65° when sprinting. The mouse turns the view one-to-one in the frame it arrives (no ease on look). The follow
// pivot trails the body by about 0.15 s (capped), and the spring arm is a sphere cast against the world: it pulls in
// at once, holds the closest distance for 0.3 s, then lets out slowly, so the lens is never inside geometry.
//
// Hooks for later prompts: setAssist() (Prompt 06 lock-assist nudges yaw toward a target) and setShot() (Prompt 07
// dialogue two-shots take the camera to a framed position and back).

import * as THREE from 'three';
import type { CollisionWorld } from '../world/Collision';

export const CAMERA = {
  distance: 4.2,
  height: 1.6,
  right: 0.6,
  fov: 55,
  fovSprint: 65,
  followLag: 0.15,       // s
  maxTrail: 0.6,         // m
  armRadius: 0.22,       // m (the sphere the arm casts)
  hold: 0.3,             // s held at the closest distance before letting out
  letOutRate: 3.5,       // 1/s exponential
  pitchMin: -1.1,        // looking up
  pitchMax: 1.2,         // looking down
  radPerCount: 0.0022    // mouse sensitivity 1.0 (≈ 9 cm per 360° at 800 cpi)
} as const;

export interface Shot { position: THREE.Vector3; lookAt: THREE.Vector3; fov?: number }

const UP = new THREE.Vector3(0, 1, 0);

export class CameraRig {
  yaw = 0;
  pitch = 0.18;
  private pivot = new THREE.Vector3();
  private dist: number = CAMERA.distance;
  private holdUntil = 0;
  private fov: number = CAMERA.fov;
  private time = 0;
  private assist: { yaw: () => number | null; strength: number } | null = null;
  private shot: Shot | null = null;
  private shotBlend = 0;
  private lastShot: Shot | null = null;
  /** Last frame's answers, for tests and the dev overlay. */
  readonly last = { armLength: CAMERA.distance as number, clearance: 0, costMs: 0 };

  constructor(readonly camera: THREE.PerspectiveCamera, private world: CollisionWorld) {}

  /** Mouse counts → view angles, now. sensitivity is the settings multiplier. */
  look(dx: number, dy: number, sensitivity: number, invertY: boolean): void {
    const k = CAMERA.radPerCount * sensitivity;
    this.yaw -= dx * k;
    this.pitch += (invertY ? -dy : dy) * k;
    this.pitch = Math.max(CAMERA.pitchMin, Math.min(CAMERA.pitchMax, this.pitch));
  }

  snapTo(feet: THREE.Vector3, yaw?: number): void {
    if (yaw !== undefined) this.yaw = yaw;
    this.pivot.set(feet.x, feet.y + CAMERA.height, feet.z);
    this.dist = CAMERA.distance;
  }

  setAssist(a: { yaw: () => number | null; strength: number } | null): void { this.assist = a; }
  setShot(s: Shot | null): void { this.shot = s; if (s) this.lastShot = s; }
  /** True while a scripted shot (dialogue two-shot or director camera) owns the view. */
  hasShot(): boolean { return this.shot !== null && this.shot !== undefined; }
  /** 0 = gameplay camera, 1 = fully on the framed shot. */
  shotWeight(): number { return this.shotBlend; }

  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  update(dt: number, feet: THREE.Vector3, sprinting: boolean): void {
    const t0 = performance.now();
    this.time += dt;
    if (this.assist) {
      const want = this.assist.yaw();
      if (want !== null) {
        let d = want - this.yaw;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        this.yaw += d * (1 - Math.exp(-this.assist.strength * dt));
      }
    }
    // Follow: exponential lag, capped so the body never drifts far from frame.
    const target = new THREE.Vector3(feet.x, feet.y + CAMERA.height, feet.z);
    const k = 1 - Math.exp(-dt / CAMERA.followLag);
    this.pivot.lerp(target, k);
    const trail = this.pivot.distanceTo(target);
    if (trail > CAMERA.maxTrail) this.pivot.lerp(target, 1 - CAMERA.maxTrail / trail);
    // The lagging pivot must stay in free space: clamp it to what a sphere from the head can reach.
    if (trail > 1e-4) {
      const toPivot = this.pivot.clone().sub(target);
      const len = toPivot.length();
      const room = this.world.sphereCast(target, toPivot.normalize(), CAMERA.armRadius, len);
      if (room < len) this.pivot.copy(target).addScaledVector(toPivot, room);
    }

    const fwd = this.forward(new THREE.Vector3());
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    // The pivot rides inside the capsule's path; first cast sideways to the shoulder, then back along the arm.
    const head = this.pivot.clone();
    const sideRoom = this.world.sphereCast(head, right, CAMERA.armRadius, CAMERA.right + CAMERA.armRadius) - CAMERA.armRadius;
    const shoulder = head.clone().addScaledVector(right, Math.max(0, Math.min(CAMERA.right, sideRoom)));
    const back = fwd.clone().negate();
    // No minimum: with no room at all the lens sits at the shoulder (inside the body, never inside the world).
    const allowed = this.world.sphereCast(shoulder, back, CAMERA.armRadius, CAMERA.distance);
    if (allowed < this.dist) { this.dist = allowed; this.holdUntil = this.time + CAMERA.hold; }
    else if (this.time > this.holdUntil) this.dist = Math.min(allowed, this.dist + (allowed - this.dist) * (1 - Math.exp(-CAMERA.letOutRate * dt)));
    // Safety: never past what the cast allows this frame.
    this.dist = Math.min(this.dist, allowed);
    const pos = shoulder.clone().addScaledVector(back, this.dist);

    // Field of view eases out faster than in (opengame-game-feel).
    const fovGoal = sprinting ? CAMERA.fovSprint : CAMERA.fov;
    const rate = fovGoal > this.fov ? 5.5 : 9;
    this.fov += (fovGoal - this.fov) * (1 - Math.exp(-rate * dt));

    // Dialogue two-shot (Prompt 07): blend to the framed shot over 0.4 s.
    this.shotBlend = Math.max(0, Math.min(1, this.shotBlend + (this.shot ? dt : -dt) / 0.4));
    const cam = this.camera;
    const shot = this.shot ?? this.lastShot;
    if (shot && this.shotBlend > 0) {
      const s = this.shotBlend * this.shotBlend * (3 - 2 * this.shotBlend);
      cam.position.copy(pos).lerp(shot.position, s);
      const look = shoulder.clone().addScaledVector(fwd, 10).lerp(shot.lookAt, s);
      cam.up.copy(UP);
      cam.lookAt(look);
      cam.fov = this.fov + ((shot.fov ?? this.fov) - this.fov) * s;
    } else {
      cam.position.copy(pos);
      cam.up.copy(UP);
      cam.lookAt(pos.clone().add(fwd));
      cam.fov = this.fov;
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.last.armLength = this.dist;
    this.last.costMs = performance.now() - t0;
  }

  /** Is the lens clear of geometry? (sphere test at the camera, plus line of sight from the head pivot) */
  clear(radius = 0.1): boolean {
    const p = this.camera.position;
    if (this.world.sphereHits(p, radius)) return false;
    const from = this.pivot.clone();
    const d = p.clone().sub(from);
    const len = d.length();
    return !(len > 1e-3 && this.world.raycast(from, d.normalize(), len));
  }
}
