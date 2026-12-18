// Feel numbers (bible §8.2) on the real controller and the real BVH collision, in a small synthetic world.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { CollisionWorld } from '../../src/world/Collision';
import { Controller, FEEL, type Intent } from '../../src/player/Controller';

const DT = 1 / 60;

function box(w: number, h: number, d: number, x: number, y: number, z: number, rotX = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, y, z);
  m.rotation.x = rotX;
  return m;
}

function makeWorld(): CollisionWorld {
  const root = new THREE.Group();
  root.add(box(200, 1, 200, 0, -0.5, 0));                    // floor, top at 0
  root.add(box(4, 1.0, 4, -12, 0.5, 0));                     // ledge 1.0
  root.add(box(4, 1.8, 4, -18, 0.9, 0));                     // ledge 1.8
  root.add(box(4, 2.4, 4, -24, 1.2, 0));                     // ledge 2.4
  root.add(box(4, 0.35, 4, -30, 0.175, 0));                  // a 0.35 step
  // 30° and 50° ramps rising toward +Z, starting at z = 0
  for (const [deg, x] of [[30, 20], [50, 30]] as const) {
    const L = 10, a = THREE.MathUtils.degToRad(deg);
    const r = box(4, 0.2, L, x, Math.sin(a) * L / 2 - 0.1 * Math.cos(a), Math.cos(a) * L / 2, -a);
    root.add(r);
  }
  const w = new CollisionWorld();
  w.add(root);
  w.build();
  return w;
}

const gates = { dash: () => true, glide: () => true, doubleDash: () => false };
function intent(p: Partial<Intent> = {}): Intent {
  return { move: { x: 0, y: 0 }, yaw: 0, sprint: false, jumpPressed: false, jumpHeld: false, dashPressed: false, ...p };
}

describe('controller feel (bible §8.2)', () => {
  let world: CollisionWorld;
  let c: Controller;
  beforeEach(() => {
    world ??= makeWorld();
    c = new Controller(world, gates);
    c.teleport(new THREE.Vector3(0, 0, -60), 0);
  });

  it('stands still on flat ground without drifting', () => {
    for (let i = 0; i < 120; i++) c.step(DT, intent());
    expect(c.grounded).toBe(true);
    expect(c.pos.distanceTo(new THREE.Vector3(0, 0, -60))).toBeLessThan(1e-3);
  });

  it('holding W for 2.0 s moves 11.3–12.3 m; sprint 18–19.5 m; 0 → run in 0.12 s', () => {
    for (let i = 0; i < 120; i++) { c.step(DT, intent({ move: { x: 0, y: 1 } })); if (i === 7) expect(c.horizontalSpeed()).toBeCloseTo(6, 3); /* 8 steps = 0.133 s */ }
    const run = c.pos.z + 60;
    expect(run).toBeGreaterThanOrEqual(11.3); expect(run).toBeLessThanOrEqual(12.3);
    c.teleport(new THREE.Vector3(0, 0, -60), 0);
    for (let i = 0; i < 120; i++) c.step(DT, intent({ move: { x: 0, y: 1 }, sprint: true }));
    const sprint = c.pos.z + 60;
    expect(sprint).toBeGreaterThanOrEqual(18); expect(sprint).toBeLessThanOrEqual(19.5);
  });

  it('input moves the body on the first step', () => {
    c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.pos.z + 60).toBeGreaterThan(0.005);
  });

  it('dash: 6.0 ± 0.3 m in 0.18 ± 0.02 s, i-frames for 0.15 s, 0.8 s cooldown', () => {
    c.step(DT, intent({ dashPressed: true }));
    expect(c.invulnerable()).toBe(true);
    let steps = 1;
    while (c.mode === 'dash' && steps < 30) { c.step(DT, intent()); steps++; if (c.time - c.lastDash!.start > 0.151) expect(c.invulnerable()).toBe(false); }
    const d = c.lastDash!;
    expect(d.distance).toBeGreaterThan(5.7); expect(d.distance).toBeLessThan(6.3);
    expect(d.end! - d.start).toBeCloseTo(0.18, 3);
    expect(c.dashReady()).toBe(false);
    for (let i = 0; i < 40; i++) c.step(DT, intent());
    expect(c.dashReady()).toBe(true);
  });

  it('jump apex is 1.6 ± 0.08 m', () => {
    let top = 0;
    c.step(DT, intent({ jumpPressed: true, jumpHeld: true }));
    for (let i = 0; i < 90; i++) { c.step(DT, intent({ jumpHeld: false })); top = Math.max(top, c.pos.y); }
    expect(top).toBeGreaterThan(1.52); expect(top).toBeLessThan(1.68);
    expect(c.grounded).toBe(true);
  });

  it('coyote: a jump 100 ms after walking off a ledge still jumps', () => {
    c.teleport(new THREE.Vector3(-12, 1.0, 1.0), 0);           // on the 1.0 m ledge, 1 m from its +Z edge
    let i = 0;
    while (c.grounded && i++ < 120) c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.grounded).toBe(false);
    for (let k = 0; k < 6; k++) c.step(DT, intent({ move: { x: 0, y: 1 } }));   // 100 ms in the air
    const vyBefore = c.vel.y;
    c.step(DT, intent({ move: { x: 0, y: 1 }, jumpPressed: true }));
    expect(vyBefore).toBeLessThan(0);
    expect(c.vel.y).toBeGreaterThan(8);
  });

  it('buffer: jump pressed 100 ms before landing jumps on landing', () => {
    const start = new THREE.Vector3(0, 3, -60);
    c.teleport(start); c.pos.copy(start); c.grounded = false; c.mode = 'air';
    let n = 0;
    while (!c.grounded && n < 200) { c.step(DT, intent()); n++; }
    const c2 = new Controller(world, gates);
    c2.teleport(start); c2.pos.copy(start); c2.grounded = false; c2.mode = 'air';
    let jumped = false;
    for (let k = 0; k < n + 4; k++) {
      c2.step(DT, intent({ jumpPressed: k === n - 6 }));
      if (c2.vel.y > 8) jumped = true;
    }
    expect(jumped).toBe(true);
  });

  it('vaults the 1.8 m ledge automatically while running, never the 2.4 m one', () => {
    c.teleport(new THREE.Vector3(-18, 0, -6), 0);
    let vaulted = false;
    for (let i = 0; i < 120 && !(vaulted && c.mode === 'ground'); i++) { c.step(DT, intent({ move: { x: 0, y: 1 } })); vaulted ||= c.mode === 'vault'; }
    expect(vaulted).toBe(true);
    expect(c.pos.y).toBeCloseTo(1.8, 2);
    expect(c.grounded).toBe(true);
    c.teleport(new THREE.Vector3(-24, 0, -6), 0);
    for (let i = 0; i < 120; i++) c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.pos.y).toBeLessThan(0.05);
    expect(c.pos.z).toBeLessThan(-2 - FEEL.radius + 0.05);
  });

  it('steps up 0.35 m without a jump', () => {
    c.teleport(new THREE.Vector3(-30, 0, -5), 0);
    for (let i = 0; i < 40; i++) c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.pos.y).toBeCloseTo(0.35, 2);
  });

  it('walks up a 30° slope, cannot walk up a 50° slope', () => {
    c.teleport(new THREE.Vector3(20, 0, -3), 0);
    for (let i = 0; i < 90; i++) c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.pos.y).toBeGreaterThan(2);
    c.teleport(new THREE.Vector3(30, 0, -3), 0);
    for (let i = 0; i < 150; i++) c.step(DT, intent({ move: { x: 0, y: 1 } }));
    expect(c.pos.y).toBeLessThan(1.0);
  });

  it('stands still on a 30° slope', () => {
    c.teleport(new THREE.Vector3(20, 3, 4), 0);
    for (let i = 0; i < 30; i++) c.step(DT, intent());
    const p = c.pos.clone();
    for (let i = 0; i < 120; i++) c.step(DT, intent());
    expect(c.pos.distanceTo(p)).toBeLessThan(0.01);
  });

  it('glide caps the fall at 2.5 m/s while Space is held', () => {
    c.teleport(new THREE.Vector3(0, 20, -60)); c.pos.set(0, 20, -60); c.grounded = false; c.mode = 'air';
    for (let i = 0; i < 60; i++) c.step(DT, intent({ jumpHeld: true }));
    expect(c.vel.y).toBeGreaterThanOrEqual(-2.5 - 1e-6);
    expect(c.gliding).toBe(true);
  });

  it('costs well under 0.6 ms a step', () => {
    for (let i = 0; i < 30; i++) c.step(DT, intent({ move: { x: 0.3, y: 1 }, sprint: true }));
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) c.step(DT, intent({ move: { x: Math.sin(i / 20), y: 1 } }));
    expect((performance.now() - t0) / 300).toBeLessThan(0.6);
  });
});
