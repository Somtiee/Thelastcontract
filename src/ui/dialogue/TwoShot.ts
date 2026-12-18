// The two-shot camera for conversations (bible §7.1, Prompt 07). It uses CameraRig.setShot (the Prompt 04 hook):
// the shot alternates over-the-shoulder by speaker — over Wraith's shoulder onto whoever speaks to him, over theirs
// onto Wraith when he answers — always from the same side of the line between them (the 180° rule), with a slow push
// in over each line. Radio voices and narration get a wide two-shot. Every candidate position is swept against the
// world (a sphere cast from the subject outward), so the lens never sits inside geometry.

import * as THREE from 'three';
import type { CollisionWorld } from '../../world/Collision';
import type { Shot } from '../../player/CameraRig';

export const TWO_SHOT = { shoulderBack: 1.45, shoulderSide: 0.42, lift: 0.12, ots: 36, wide: 44, wideOut: 3.1, push: 0.12, pushSeconds: 7, radius: 0.22, bias: 0.18, behind: 0.6, single: 0.8 } as const;

const UP = new THREE.Vector3(0, 1, 0);

export class TwoShot {
  private shot: Shot = { position: new THREE.Vector3(), lookAt: new THREE.Vector3(), fov: TWO_SHOT.ots };
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private t = 0;
  /** Which framing is live (tests read it). */
  framing: 'over-wraith' | 'over-partner' | 'wide' = 'wide';
  /** Did the last framing have to pull in to stay clear of the world? */
  pulledIn = false;

  constructor(private world: CollisionWorld) {}

  /** Frame a new line. `wraithHead` and `otherHead` are head positions; `speaker` picks the side. */
  frame(wraithHead: THREE.Vector3, otherHead: THREE.Vector3, speaker: 'wraith' | 'other' | 'wide'): Shot {
    this.t = 0;
    const ab = otherHead.clone().sub(wraithHead); ab.y = 0;
    const len = Math.max(0.5, ab.length());
    const dir = ab.divideScalar(len);                        // Wraith → other
    const side = new THREE.Vector3().crossVectors(UP, dir);  // one fixed side of the line (180° rule)
    let pos: THREE.Vector3, look: THREE.Vector3, fov: number;
    let fg: THREE.Vector3 | null = null;                       // the shoulder in the foreground, if any
    if (speaker === 'other') {
      pos = wraithHead.clone().addScaledVector(dir, -TWO_SHOT.shoulderBack).addScaledVector(side, TWO_SHOT.shoulderSide).addScaledVector(UP, TWO_SHOT.lift);
      look = otherHead.clone().lerp(wraithHead, TWO_SHOT.bias).addScaledVector(UP, -0.12);
      fov = TWO_SHOT.ots; this.framing = 'over-wraith'; fg = wraithHead;
    } else if (speaker === 'wraith') {
      pos = otherHead.clone().addScaledVector(dir, TWO_SHOT.shoulderBack).addScaledVector(side, TWO_SHOT.shoulderSide).addScaledVector(UP, TWO_SHOT.lift);
      look = wraithHead.clone().lerp(otherHead, TWO_SHOT.bias).addScaledVector(UP, -0.12);
      fov = TWO_SHOT.ots; this.framing = 'over-partner'; fg = otherHead;
    } else {
      const mid = wraithHead.clone().lerp(otherHead, 0.5);
      pos = mid.clone().addScaledVector(side, TWO_SHOT.wideOut).addScaledVector(UP, 0.35);
      look = mid.clone().addScaledVector(UP, -0.2);
      fov = TWO_SHOT.wide; this.framing = 'wide';
    }
    // The lens must end up clear of the world and, over a shoulder, well behind that shoulder (never inside the head).
    const minDist = fg ? Math.hypot(fg.x - look.x, fg.z - look.z) + TWO_SHOT.behind : 0.9;
    const safe = this.clear(look, pos, minDist);
    if (!safe && fg) {
      // Blocked over the shoulder: the mirrored side, then a clean single off the line beside the foreground head.
      const mirror = pos.clone().addScaledVector(side, -2 * TWO_SHOT.shoulderSide);
      const single = fg.clone().addScaledVector(side, TWO_SHOT.single).addScaledVector(dir, speaker === 'other' ? -0.25 : 0.25).addScaledVector(UP, TWO_SHOT.lift);
      const m = this.clear(look, mirror, minDist) ?? this.clear(look, single, 0.9);
      if (m) pos = m; else return this.frame(wraithHead, otherHead, 'wide');
    } else if (safe) pos = safe;
    else {
      // Wide and blocked: the other side of the pair, else as far out as the world allows.
      const other = pos.clone().addScaledVector(side, -2 * TWO_SHOT.wideOut);
      pos = this.clear(look, other) ?? this.clear(look, pos, 0.3) ?? this.clear(look, other, 0.3) ?? look.clone().addScaledVector(side, 0.3);
    }
    this.from.copy(pos);
    this.to.copy(pos).lerp(look, TWO_SHOT.push);
    if (!this.world.sphereHits(this.to, TWO_SHOT.radius * 0.8)) { /* the push stays in free space */ } else this.to.copy(pos);
    this.shot = { position: pos.clone(), lookAt: look, fov };
    return this.shot;
  }

  /** Sweep from the subject to the wanted lens position; pull in if the world is in the way. Null if too tight. */
  private clear(look: THREE.Vector3, want: THREE.Vector3, minDist = 0.9): THREE.Vector3 | null {
    const d = want.clone().sub(look);
    const len = d.length();
    d.divideScalar(len);
    const free = this.world.sphereCast(look, d, TWO_SHOT.radius, len);
    this.pulledIn = free < len - 1e-3;
    if (Math.min(len, free - 0.05) < minDist) return null;
    return look.clone().addScaledVector(d, Math.min(len, free - 0.05));
  }

  /** Per frame: the slow push in over the line. */
  update(dt: number): Shot {
    this.t = Math.min(1, this.t + dt / TWO_SHOT.pushSeconds);
    const k = this.t * this.t * (3 - 2 * this.t);
    this.shot.position.lerpVectors(this.from, this.to, k);
    return this.shot;
  }

  current(): Shot { return this.shot; }
}

/** Yaw that faces from `a` to `b` (the rig faces +Z at yaw 0). */
export function yawToward(a: THREE.Vector3, b: THREE.Vector3): number { return Math.atan2(b.x - a.x, b.z - a.z); }
