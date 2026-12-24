// Wraith's kinematic capsule controller (bible §8.2, exact numbers). Runs only in the fixed 60 Hz simulation step.
// The capsule is radius 0.35, height 1.8; `pos` is the point between the feet. Collision is three-mesh-bvh against the
// merged static world (world/Collision). No physics engine.

import * as THREE from 'three';
import type { CollisionWorld } from '../world/Collision';
import { events, type Surface } from '../core/Events';

export const FEEL = {
  run: 6.0,                 // m/s
  sprint: 9.5,              // m/s
  accel: 50,                // m/s² → 0 to run in 0.12 s
  decel: 60,                // m/s² on the ground with no input
  airAccel: 24,             // m/s² in the air (control, not full)
  jumpApex: 1.6,            // m
  gravityUp: 30,            // m/s² while rising
  gravityDown: 42,          // m/s² while falling (a weightier fall; the apex depends only on gravityUp)
  maxFall: 38,              // m/s
  coyote: 0.12,             // s
  buffer: 0.12,             // s
  dashDist: 6.0,            // m
  dashTime: 0.18,           // s
  dashIFrames: 0.15,        // s
  dashCooldown: 0.8,        // s
  vaultMax: 1.8,            // m — automatic while running at a ledge
  airMantleMax: 1.1,        // m above the feet, reaching up from a jump
  stepMax: 0.35,            // m
  slopeMaxDeg: 45,
  glideFall: 2.5,           // m/s (ability ghost2)
  radius: 0.35,
  height: 1.8,
  turnRate: 16              // rad/s for the body's facing
} as const;

export const JUMP_SPEED = Math.sqrt(2 * FEEL.gravityUp * FEEL.jumpApex);
const DASH_SPEED = FEEL.dashDist / FEEL.dashTime;
const WALKABLE_Y = Math.cos(THREE.MathUtils.degToRad(FEEL.slopeMaxDeg + 0.5));
const UP = new THREE.Vector3(0, 1, 0);

export interface Intent {
  move: { x: number; y: number };   // x: right, y: forward, each −1..1
  yaw: number;                       // camera yaw (forward = (sin yaw, 0, cos yaw))
  sprint: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  speedScale?: number;               // < 1 walks (dev hook; dialogue approach later)
}

export interface Gates { dash(): boolean; glide(): boolean; doubleDash(): boolean }

export type Mode = 'ground' | 'air' | 'dash' | 'vault';

export interface DashRecord { start: number; end: number | null; from: THREE.Vector3; to: THREE.Vector3 | null; distance: number }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

export class Controller {
  readonly pos = new THREE.Vector3();
  readonly prevPos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;            // body facing
  prevYaw = 0;
  mode: Mode = 'ground';
  grounded = true;
  groundNormal = new THREE.Vector3(0, 1, 0);
  groundSurface: Surface = 'concrete';
  gliding = false;
  time = 0;

  private lastGroundedAt = 0;
  private jumpedSinceGround = false;
  private jumpBufferedAt = -1;
  private dashCharges = 1;
  private dashReadyAt: number[] = [];
  private dashLeft = 0;
  private readonly dashDir = new THREE.Vector3();
  private iframesUntil = -1;
  lastDash: DashRecord | null = null;
  private vault: { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; height: number; exitSpeed: number; dir: THREE.Vector3 } | null = null;
  private fallSpeed = 0;
  /** Water volumes (axis-aligned boxes): footsteps report 'water' and landings splash. */
  water: THREE.Box3[] = [];
  /** Extra displacement from step-ups this step beyond the requested move; the render eases it out. */
  readonly stepPop = new THREE.Vector3();
  /** Measured cost of the last step, in ms (controller only). */
  costMs = 0;

  constructor(private world: CollisionWorld, private gates: Gates) {}

  teleport(p: THREE.Vector3, yaw = this.yaw): void {
    this.pos.copy(p); this.prevPos.copy(p);
    this.vel.set(0, 0, 0);
    this.yaw = this.prevYaw = yaw;
    this.mode = 'air'; this.grounded = false;
    this.vault = null; this.dashLeft = 0;
    this.jumpBufferedAt = -1;
    this.snapToGround(0.6);
  }

  /** True for every step that ends inside the i-frame window (9 steps = 0.15 s at 60 Hz). */
  invulnerable(): boolean { return this.time <= this.iframesUntil + 1e-9; }
  dashReady(): boolean { return this.chargesAvailable() > 0; }
  horizontalSpeed(): number { return Math.hypot(this.vel.x, this.vel.z); }

  private chargesAvailable(): number {
    this.dashCharges = this.gates.doubleDash() ? 2 : 1;
    this.dashReadyAt = this.dashReadyAt.filter(t => t > this.time);
    return Math.max(0, this.dashCharges - this.dashReadyAt.length);
  }

  step(dt: number, intent: Intent): void {
    const t0 = performance.now();
    this.time += dt;
    this.prevPos.copy(this.pos);
    this.prevYaw = this.yaw;
    this.stepPop.set(0, 0, 0);
    if (intent.jumpPressed) this.jumpBufferedAt = this.time;

    // Wish direction from the camera.
    const fx = Math.sin(intent.yaw), fz = Math.cos(intent.yaw);
    const rx = -fz, rz = fx;
    let wx = fx * intent.move.y + rx * intent.move.x;
    let wz = fz * intent.move.y + rz * intent.move.x;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const wishLen = Math.min(1, wl);

    // Dash: Q, in any direction (wish, or facing when idle), on the ground or in the air.
    if (intent.dashPressed && this.mode !== 'vault' && this.mode !== 'dash' && this.gates.dash() && this.chargesAvailable() > 0) {
      if (wishLen > 0.1) this.dashDir.set(wx / wl, 0, wz / wl); else this.dashDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.dashReadyAt.push(this.time + FEEL.dashCooldown);
      this.mode = 'dash';
      this.dashLeft = FEEL.dashTime;
      this.iframesUntil = this.time - dt + FEEL.dashIFrames;   // i-frames start with the dash step
      this.gliding = false;
      this.lastDash = { start: this.time - dt, end: null, from: this.pos.clone(), to: null, distance: 0 };
      events.emit('player:dash', { at: this.time, from: this.pos.toArray() as [number, number, number], dir: this.dashDir.toArray() as [number, number, number] });
    }

    if (this.mode === 'vault') { this.stepVault(dt); this.finish(t0); return; }

    if (this.mode === 'dash') {
      const used = Math.min(dt, this.dashLeft);
      this.dashLeft -= used;
      _a.copy(this.dashDir).multiplyScalar(DASH_SPEED * used);
      this.vel.set(this.dashDir.x * DASH_SPEED, 0, this.dashDir.z * DASH_SPEED);
      this.moveAndCollide(_a, false);
      this.faceToward(this.dashDir.x, this.dashDir.z, dt * 3);
      if (this.dashLeft <= 1e-9) {
        const exit = Math.min(FEEL.run, DASH_SPEED);
        this.vel.set(this.dashDir.x * exit, 0, this.dashDir.z * exit);
        if (this.lastDash) { this.lastDash.end = this.lastDash.start + FEEL.dashTime; this.lastDash.to = this.pos.clone(); this.lastDash.distance = Math.hypot(this.pos.x - this.lastDash.from.x, this.pos.z - this.lastDash.from.z); }
        this.mode = this.grounded ? 'ground' : 'air';
        this.lastGroundedAt = this.grounded ? this.time : this.lastGroundedAt;
      }
      this.finish(t0);
      return;
    }

    if (this.grounded) this.stepLunge(dt);

    // Horizontal: accelerate toward the wish velocity.
    const target = (intent.sprint ? FEEL.sprint : FEEL.run) * (intent.speedScale ?? 1) * wishLen;
    const tvx = wishLen > 0 ? (wx / Math.max(wl, 1e-6)) * target : 0;
    const tvz = wishLen > 0 ? (wz / Math.max(wl, 1e-6)) * target : 0;
    const rate = this.grounded ? (wishLen > 0 ? FEEL.accel : FEEL.decel) : FEEL.airAccel;
    const dvx = tvx - this.vel.x, dvz = tvz - this.vel.z;
    const dvl = Math.hypot(dvx, dvz);
    const maxDv = rate * dt;
    if (dvl <= maxDv) { this.vel.x = tvx; this.vel.z = tvz; }
    else { this.vel.x += (dvx / dvl) * maxDv; this.vel.z += (dvz / dvl) * maxDv; }

    // Jump: buffered press + coyote time. Consumed here, in the simulation step.
    const coyoteOk = this.grounded || (!this.jumpedSinceGround && this.time - this.lastGroundedAt <= FEEL.coyote + 1e-6);
    const buffered = this.jumpBufferedAt >= 0 && this.time - this.jumpBufferedAt <= FEEL.buffer + 1e-6;
    let jumped = false;
    if (buffered && coyoteOk) {
      this.vel.y = JUMP_SPEED;
      this.grounded = false;
      this.mode = 'air';
      this.jumpedSinceGround = true;
      this.jumpBufferedAt = -1;
      jumped = true;
      events.emit('player:jump', { at: this.time });
    }

    // Vertical: exact constant-acceleration step, so the apex lands on 1.6 m whatever the step.
    let dy = 0;
    if (this.grounded && !jumped) {
      this.vel.y = 0;
    } else {
      const g = this.vel.y > 0 ? FEEL.gravityUp : FEEL.gravityDown;
      dy = this.vel.y * dt - 0.5 * g * dt * dt;
      this.vel.y = Math.max(-FEEL.maxFall, this.vel.y - g * dt);
      // Glide (Ghost II): hold Space while falling.
      const glide = !this.grounded && intent.jumpHeld && this.vel.y < 0 && this.gates.glide();
      if (glide) {
        if (this.vel.y < -FEEL.glideFall) { this.vel.y = Math.max(this.vel.y, -FEEL.glideFall); dy = Math.max(dy, -FEEL.glideFall * dt); }
      }
      if (glide !== this.gliding) { this.gliding = glide; events.emit('player:glide', { on: glide }); }
    }
    if (this.grounded && this.gliding) { this.gliding = false; events.emit('player:glide', { on: false }); }

    // Automatic vault (running at a ledge ≤ 1.8 m) or a mantle from the air.
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (!jumped && hs > 2.5 && wishLen > 0.5) {
      const dir = _d.set(this.vel.x / hs, 0, this.vel.z / hs);
      if (this.grounded ? this.tryVault(dir, FEEL.vaultMax) : (this.vel.y < 4 && this.tryVault(dir, FEEL.airMantleMax))) { this.finish(t0); return; }
    }

    const wasGrounded = this.grounded;
    _a.set(this.vel.x * dt, dy, this.vel.z * dt);
    if (wasGrounded && !jumped && this.groundNormal.y < 0.999) {
      // On a slope, move along the ground plane at full horizontal speed (no slow-down uphill, no hop downhill).
      const n = this.groundNormal;
      const h = Math.hypot(_a.x, _a.z);
      if (h > 0) _a.y = -(n.x * _a.x + n.z * _a.z) / n.y;
    }
    this.moveAndCollide(_a, wasGrounded && !jumped);

    // Facing follows the motion (a strike's lunge owns the facing while it lasts).
    if (hs > 0.3 && this.lungeLeft <= 0) this.faceToward(this.vel.x, this.vel.z, dt);
    this.finish(t0);
  }

  private finish(t0: number): void { this.costMs = performance.now() - t0; }

  private lungeLeft = 0;
  private lungeVel = new THREE.Vector3();
  private lungeYaw: number | null = null;
  /** A strike's step-in: slide `dist` metres along `dir` over `time` seconds (with collision) and turn to `yaw`. */
  lunge(dir: THREE.Vector3, dist: number, time: number, yaw: number | null): void {
    this.lungeLeft = time;
    this.lungeVel.copy(dir).setY(0).normalize().multiplyScalar(dist / Math.max(time, 1e-3));
    this.lungeYaw = yaw;
  }

  /** Applied inside step() on the ground: the lunge's slide and turn. */
  private stepLunge(dt: number): void {
    if (this.lungeLeft <= 0) return;
    const used = Math.min(dt, this.lungeLeft);
    this.lungeLeft -= used;
    _a.copy(this.lungeVel).multiplyScalar(used);
    this.moveAndCollide(_a, true);
    if (this.lungeYaw !== null) {
      let d = this.lungeYaw - this.yaw;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      this.yaw += d * Math.min(1, used * 30);
    }
  }

  private faceToward(x: number, z: number, dt: number): void {
    const want = Math.atan2(x, z);
    let d = want - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const max = FEEL.turnRate * dt;
    this.yaw += Math.max(-max, Math.min(max, d));
  }

  /** Capsule segment endpoints for a feet position. */
  private seg(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): void {
    a.set(p.x, p.y + FEEL.radius, p.z);
    b.set(p.x, p.y + FEEL.height - FEEL.radius, p.z);
  }

  /** Push the capsule at `p` out of the world; returns contact normals. Mutates p. */
  private resolve(p: THREE.Vector3, normals: THREE.Vector3[], tris?: number[]): void {
    for (let i = 0; i < 3; i++) {
      this.seg(p, _b, _c);
      const before = normals.length;
      const corr = this.world.resolveCapsule(_b, _c, FEEL.radius, normals, 0.12, tris);
      p.add(corr);
      if (normals.length === before || corr.lengthSq() < 1e-10) break;
    }
  }

  private moveAndCollide(delta: THREE.Vector3, allowStep: boolean): void {
    const start = this.pos.clone();
    const normals: THREE.Vector3[] = [];
    const tris: number[] = [];
    // Sub-steps no longer than 0.12 m, so nothing tunnels at dash or fall speed.
    const n = Math.max(1, Math.ceil(delta.length() / 0.12));
    const sub = delta.clone().divideScalar(n);
    for (let i = 0; i < n; i++) { this.pos.add(sub); this.resolve(this.pos, normals, tris); }

    // Step-up: blocked by something steep while grounded → try the same move 0.35 m higher, then settle down.
    const wantH = Math.hypot(delta.x, delta.z);
    if (allowStep && wantH > 1e-4) {
      const gotH = Math.hypot(this.pos.x - start.x, this.pos.z - start.z);
      const steep = normals.some(nm => nm.y < WALKABLE_Y && nm.y > -0.3);
      if (steep && gotH < wantH * 0.7) {
        const p = start.clone();
        const nn: THREE.Vector3[] = [];
        p.y += FEEL.stepMax;
        this.resolve(p, nn);
        if (p.y > start.y + FEEL.stepMax - 0.02) {
          // Probe at least a radius ahead so the capsule lands ON the step instead of hovering at the riser.
          const reach = Math.max(wantH, gotH + FEEL.radius + 0.06);
          const stepD = new THREE.Vector3(delta.x, 0, delta.z).multiplyScalar(reach / wantH);
          const m = Math.max(1, Math.ceil(reach / 0.12));
          stepD.divideScalar(m);
          for (let i = 0; i < m; i++) { p.add(stepD); this.resolve(p, nn); }
          const landed = this.settleDown(p, FEEL.stepMax + 0.04);
          const gotB = Math.hypot(p.x - start.x, p.z - start.z);
          if (landed && p.y <= start.y + FEEL.stepMax + 0.01 && gotB > gotH + 0.005) {
            // The render eases this jump out (see stepPop), so the body never pops.
            this.stepPop.add(new THREE.Vector3().subVectors(p, start)).sub(new THREE.Vector3(delta.x, delta.y, delta.z));
            this.pos.copy(p);
            normals.length = 0;
            normals.push(landed.normal);
            tris.length = 0;
          }
        }
      }
    }

    // Classify contacts after every clamp (support is asked at the final position).
    let ground: THREE.Vector3 | null = null;
    for (let i = 0; i < normals.length; i++) {
      const nm = normals[i]!;
      if (nm.y >= WALKABLE_Y) { if (!ground || nm.y > ground.y) ground = nm; }
      else {
        // Walls and ceilings take away only the velocity into them.
        const vn = this.vel.dot(nm);
        if (vn < 0) this.vel.addScaledVector(nm, -vn);
      }
    }
    if (tris.length) this.groundSurface = this.world.surfaceAt(tris[tris.length - 1]!);

    // Ground snap: stay glued going down stairs and slopes, unless we jumped or are rising.
    if (!ground && allowStep && this.vel.y <= 0.01) {
      const p = this.pos.clone();
      const g = this.settleDown(p, FEEL.stepMax + 0.05);
      if (g) { this.pos.copy(p); ground = g.normal; }
    }

    const wasAir = !this.grounded;
    if (ground && this.vel.y <= 0.01) {
      this.grounded = true;
      this.groundNormal.copy(ground);
      if (this.vel.y < 0) this.fallSpeed = -this.vel.y;
      this.vel.y = 0;
      this.lastGroundedAt = this.time;
      this.jumpedSinceGround = false;
      if (this.mode === 'air') this.mode = 'ground';
      if (wasAir) {
        const surface = this.inWater() ? 'water' : this.groundSurface;
        events.emit('player:land', { surface, impact: this.fallSpeed });
        if (surface === 'water') events.emit('player:splash', { at: this.pos.toArray() as [number, number, number], strength: Math.min(1, this.fallSpeed / 12) });
        this.fallSpeed = 0;
      }
    } else {
      if (this.grounded) this.lastGroundedAt = this.time;   // just left the ground: coyote time starts now
      this.grounded = false;
      if (this.mode === 'ground') this.mode = 'air';
    }
  }

  /**
   * Lower p by up to `dist`; returns the walkable contact if it lands, else null (p unchanged on failure).
   * The correction on landing is vertical only, so standing on a slope never creeps downhill.
   */
  private settleDown(p: THREE.Vector3, dist: number): { normal: THREE.Vector3 } | null {
    const orig = p.clone();
    const steps = Math.max(1, Math.ceil(dist / 0.1));
    const dd = dist / steps;
    for (let i = 0; i < steps; i++) {
      p.y -= dd;
      for (let k = 0; k < 3; k++) {
        const nn: THREE.Vector3[] = [];
        this.seg(p, _b, _c);
        const corr = this.world.resolveCapsule(_b, _c, FEEL.radius, nn, 0.3);
        if (!nn.length) break;
        const g = nn.reduce((best, nm) => (nm.y > best.y ? nm : best), nn[0]!);
        if (g.y >= WALKABLE_Y && corr.y > 1e-6) {
          p.y += corr.lengthSq() / corr.y;            // straight up by the amount that clears the surface
          this.seg(p, _b, _c);
          const rest: THREE.Vector3[] = [];
          const c2 = this.world.resolveCapsule(_b, _c, FEEL.radius, rest, 0.12);
          p.add(c2);                                   // walls beside the landing spot, if any
          return { normal: g };
        }
        p.add(corr);
      }
    }
    p.copy(orig);
    return null;
  }

  private snapToGround(dist: number): void {
    const g = this.settleDown(this.pos, dist);
    if (g) { this.grounded = true; this.mode = 'ground'; this.lastGroundedAt = this.time; this.groundNormal.copy(g.normal); }
  }

  inWater(): boolean { return this.water.some(b => b.containsPoint(_b.set(this.pos.x, this.pos.y + 0.05, this.pos.z))); }

  /** Probe a ledge ahead; start a vault if its top is above a step and at most `max` above the feet. */
  private tryVault(dir: THREE.Vector3, max: number): boolean {
    const w = this.world;
    let wall = null;
    for (const h of [0.45, 0.95, 1.45]) {
      const hit = w.raycast(_b.copy(this.pos).addScaledVector(UP, h), dir, FEEL.radius + 0.5);
      if (hit && Math.abs(hit.normal.y) < 0.4) { wall = hit; break; }
    }
    if (!wall) return false;
    const top = this.pos.y + max + 0.3;
    const probe = wall.point.clone().addScaledVector(dir, 0.3);
    probe.y = top;
    const down = w.raycast(probe, _c.set(0, -1, 0), max + 0.3 + 0.05);
    if (!down || down.normal.y < WALKABLE_Y) return false;
    const h = down.point.y - this.pos.y;
    if (h <= FEEL.stepMax + 0.02 || h > max + 1e-3) return false;
    // Nothing above the ledge top up to the probe (a ray from inside a block would find its own top here).
    if (w.raycast(down.point.clone().addScaledVector(UP, 0.02), UP, top - down.point.y)) return false;
    const to = down.point.clone().addScaledVector(dir, FEEL.radius * 0.9);
    to.y = down.point.y + 0.005;
    this.seg(to, _b, _c);
    if (w.capsuleOverlaps(_b, _c, FEEL.radius)) return false;
    const raised = this.pos.clone(); raised.y = to.y + 0.05;
    this.seg(raised, _b, _c);
    if (w.capsuleOverlaps(_b, _c, FEEL.radius)) return false;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.vault = { from: this.pos.clone(), to, t: 0, dur: 0.26 + 0.09 * h, height: h, exitSpeed: Math.max(hs, FEEL.run * 0.8), dir: dir.clone() };
    this.mode = 'vault';
    this.grounded = false;
    this.vel.y = 0;
    events.emit('player:vault', { height: h });
    return true;
  }

  private stepVault(dt: number): void {
    const v = this.vault!;
    v.t = Math.min(v.dur, v.t + dt);
    const u = v.t / v.dur;
    const sm = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
    const rise = sm(u / 0.6);
    const fwd = sm((u - 0.2) / 0.8);
    this.pos.set(
      v.from.x + (v.to.x - v.from.x) * fwd,
      v.from.y + (v.to.y + 0.06 - v.from.y) * rise - 0.06 * sm((u - 0.7) / 0.3),
      v.from.z + (v.to.z - v.from.z) * fwd
    );
    this.faceToward(v.dir.x, v.dir.z, dt);
    if (v.t >= v.dur) {
      this.pos.copy(v.to);
      this.vel.set(v.dir.x * v.exitSpeed, 0, v.dir.z * v.exitSpeed);
      this.vault = null;
      this.mode = 'ground';
      this.grounded = true;
      this.lastGroundedAt = this.time;
      this.jumpedSinceGround = false;
      this.snapToGround(0.1);
    }
  }

  vaultProgress(): number { return this.vault ? this.vault.t / this.vault.dur : 0; }
}
