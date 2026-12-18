// One play session: a level, Wraith, the controller, the camera rig and interaction, driven by the one game loop.
// Simulation runs in step() at the fixed 60 Hz; view() runs once per rendered frame (mouse look, interpolation,
// camera). Gameplay presses are latched from input:action events so a frame with no simulation step loses nothing.

import * as THREE from 'three';
import './play.css';
import { events } from '../core/Events';
import { settings } from '../core/Settings';
import type { Input } from '../core/Input';
import type { RendererBundle } from '../render/Renderer';
import type { Level } from '../world/Level';
import { Controller, type Intent } from './Controller';
import { CameraRig } from './CameraRig';
import { Wraith } from './Wraith';
import { DashTrail } from './DashTrail';
import { Interactions } from '../world/Interactable';
import { can, GATES } from './Abilities';
import { hints } from '../ui/kit';

export type LevelName = 'greybox' | 'stub' | 'old-veyra' | 'underline' | 'glass' | 'spire';

type Latched = 'jump' | 'dash' | 'strike' | 'parry' | 'shockwave' | 'interact';
const LATCHED: ReadonlySet<string> = new Set<Latched>(['jump', 'dash', 'strike', 'parry', 'shockwave', 'interact']);
const MOVES: ReadonlySet<string> = new Set(['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'jump', 'dash', 'sprint']);

export interface PlayStats { speed: number; grounded: boolean; mode: string; anim: string; latencySteps: number; latencyMs: number; controllerMs: number; cameraMs: number }

export class Play {
  readonly scene = new THREE.Scene();
  readonly controller: Controller;
  readonly rig: CameraRig;
  readonly interactions: Interactions;
  private trail = new DashTrail();
  private sun: THREE.DirectionalLight;
  /** A cool light from beyond Wraith, opposite the camera: it lights only his grazing edges, so the matte black body
   *  keeps a readable outline against dark streets (the silhouette-first look). */
  private rim: THREE.DirectionalLight;
  private latched = new Set<Latched>();
  private offs: (() => void)[] = [];
  private visualPos = new THREE.Vector3();
  private popOffset = new THREE.Vector3();
  private combatUntil = 0;
  private steps = 0;
  private pendingInput: { step: number; at: number } | null = null;
  /** Input latency of the last movement press: simulation steps from the event to the step that used it, and ms. */
  readonly latency = { steps: 0, ms: 0 };
  /** Multiplies the move input (capture hook: walk speed for the foot-slide test). */
  speedScale = 1;
  /** When set, each step pushes [leftAnkle, rightAnkle] world positions (capture hook). */
  footTrace: [number, number, number][][] | null = null;
  private chest = new THREE.Vector3();
  private hintEl: HTMLElement;
  private hintTimer = 0;
  /** Set by the capture hooks: the page's own frames only draw, and the test drives step + view. */
  manual = false;

  private constructor(readonly r: RendererBundle, private input: Input, readonly level: Level, readonly wraith: Wraith) {
    const look = level.look;
    this.scene.background = new THREE.Color(look.background);
    this.scene.fog = new THREE.FogExp2(look.fog, look.fogDensity);
    this.scene.add(level.root);
    this.scene.add(new THREE.HemisphereLight(look.hemiSky, look.hemiGround, look.hemi));
    this.sun = new THREE.DirectionalLight(look.sunColor, look.sun);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -16; sc.right = sc.top = 16; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.rim = new THREE.DirectionalLight(look.rimColor ?? 0x8fd0ff, look.rim ?? 2.4);
    this.scene.add(this.rim, this.rim.target);
    r.renderer.shadowMap.enabled = true;
    r.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    r.renderer.toneMappingExposure = look.exposure;

    this.controller = new Controller(level.collision, { dash: () => can('dash'), glide: () => can('glide'), doubleDash: () => can('doubleDash') });
    this.controller.water = level.water;
    this.rig = new CameraRig(r.camera, level.collision);
    this.scene.add(wraith.root, this.trail.mesh);

    this.interactions = new Interactions(document.body);
    for (const it of level.interactables) this.offs.push(this.interactions.register(it));

    wraith.graph.onFootstep = (foot, speed) => events.emit('player:footstep', { surface: this.surface(), foot, speed });
    this.offs.push(
      events.on('input:action', ({ action, pressed }) => {
        if (!pressed) return;
        if (LATCHED.has(action)) this.latched.add(action as Latched);
        if (MOVES.has(action) && !this.pendingInput) this.pendingInput = { step: this.steps, at: performance.now() };
      }),
      events.on('player:jump', () => wraith.graph.jumped()),
      events.on('player:land', ({ impact }) => wraith.graph.landed(impact)),
      events.on('player:dash', () => { wraith.graph.dashed(); this.trail.burst(0.2); })
    );
    // On-screen key prompts, never a modal box (bible §5.3); they fade once the player is moving.
    this.hintEl = hints([[['W', 'A', 'S', 'D'], 'Move'], [['Shift'], 'Sprint'], [['Space'], 'Jump'], [['Q'], 'Phase Dash'], [['E'], 'Interact'], [['Esc'], 'Pause']]);
    this.hintEl.classList.add('play-hints', 'k-root');
    document.body.append(this.hintEl);
    this.hintTimer = window.setTimeout(() => this.hintEl.classList.add('gone'), 9000);
    this.respawn();
  }

  static async create(r: RendererBundle, input: Input, levelName: LevelName): Promise<Play> {
    // The greybox exists only in dev / capture builds (the constant folds and the chunk is never emitted).
    const levelP: Promise<Level> = (async () => {
      if (__DEV_HOOKS__ && levelName === 'greybox') return (await import('../world/greybox')).buildGreybox();
      if (levelName === 'old-veyra') return (await import('../world/districts/OldVeyra')).buildOldVeyra();
      if (levelName === 'underline') return (await import('../world/districts/Underline')).buildUnderline();
      if (levelName === 'glass') return (await import('../world/districts/GlassDistrict')).buildGlassDistrict();
      if (levelName === 'spire') return (await import('../world/districts/Spire')).buildSpire();
      return (await import('../world/StubRoof')).buildStubRoof();
    })();
    const [level, wraith] = await Promise.all([levelP, Wraith.load(r.renderer)]);
    const play = new Play(r, input, level, wraith);
    await play.setupWeather();
    return play;
  }

  private rain: import('../render/Weather').Rain | null = null;
  private async setupWeather(): Promise<void> {
    const { Rain } = await import('../render/Weather');
    this.rain = new Rain('medium');
    this.scene.add(this.rain.mesh);
  }

  respawn(spot = this.level.spawn): void {
    this.controller.teleport(spot.pos, spot.yaw);
    this.rig.snapTo(this.controller.pos, spot.yaw);
    this.rig.pitch = 0.18;
    this.visualPos.copy(this.controller.pos);
    this.popOffset.set(0, 0, 0);
    this.latched.clear();
  }

  private surface() {
    return this.controller.inWater() ? 'water' as const : this.controller.groundSurface;
  }

  private take(a: Latched): boolean { return this.latched.delete(a); }

  /** One fixed simulation step. */
  step(dt: number): void {
    this.steps++;
    const inp = this.input;
    const x = (inp.isHeld('moveRight') ? 1 : 0) - (inp.isHeld('moveLeft') ? 1 : 0);
    const y = (inp.isHeld('moveForward') ? 1 : 0) - (inp.isHeld('moveBack') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    const k = this.speedScale / len;
    const intent: Intent = {
      move: { x: x * k, y: y * k },
      yaw: this.rig.yaw,
      sprint: inp.isHeld('sprint'),
      jumpPressed: this.take('jump'),
      jumpHeld: inp.isHeld('jump'),
      dashPressed: this.take('dash')
    };
    const c = this.controller;
    const before = c.vel.clone();
    c.step(dt, intent);
    if (this.pendingInput && (intent.jumpPressed || intent.dashPressed || !c.vel.equals(before) || x || y)) {
      this.latency.steps = this.steps - this.pendingInput.step;
      this.latency.ms = performance.now() - this.pendingInput.at;
      this.pendingInput = null;
    }

    // Combat moves are animation only in this prompt (hits and enemies arrive in Prompt 06).
    const g = this.wraith.graph;
    if (this.take('strike') && g.strike()) this.combatUntil = c.time + 3;
    if (this.take('parry') && g.play('parry')) this.combatUntil = c.time + 3;
    if (this.take('shockwave') && g.play('shockwave')) this.combatUntil = c.time + 3;
    this.wraith.setVisor(c.time < this.combatUntil);
    if (this.take('interact')) this.interactions.use();

    this.wraith.update(dt, {
      speed: c.horizontalSpeed(), grounded: c.grounded, vy: c.vel.y, mode: c.mode,
      gliding: c.gliding, vaultProgress: c.vaultProgress(), fallSpeed: Math.max(0, -c.vel.y)
    });

    // Step-ups move the capsule at once; the body eases over the difference (≈60 ms).
    this.popOffset.multiplyScalar(Math.exp(-dt / 0.06)).add(c.stepPop);

    if (this.footTrace) {
      const root = this.wraith.root;
      root.position.copy(c.pos); root.rotation.set(0, c.yaw, 0);
      root.updateMatrixWorld(true);
      const l = this.wraith.bones.get('LeftFoot')!.getWorldPosition(new THREE.Vector3());
      const rr = this.wraith.bones.get('RightFoot')!.getWorldPosition(new THREE.Vector3());
      this.footTrace.push([l.toArray() as [number, number, number], rr.toArray() as [number, number, number]]);
    }

    if (c.pos.y < this.level.killY) this.respawn();
    this.level.update?.(dt, c.time);
  }

  /** Per rendered frame: mouse look, interpolated body, camera, interaction focus. */
  view(alpha: number, dt: number, readMouse = true): void {
    if (readMouse) {
      const m = this.input.readMouseDelta();
      if (m.x || m.y) { const s = settings.get(); this.rig.look(m.x, m.y, s.mouseSensitivity, s.invertY); }
    }
    const c = this.controller;
    this.visualPos.lerpVectors(c.prevPos, c.pos, alpha).sub(this.popOffset);
    let dy = c.yaw - c.prevYaw;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    const root = this.wraith.root;
    root.position.copy(this.visualPos);
    root.rotation.set(0, c.prevYaw + dy * alpha, 0);

    const sprinting = this.input.isHeld('sprint') && c.horizontalSpeed() > 7;
    this.rig.update(dt, this.visualPos, sprinting);

    this.chest.set(this.visualPos.x, this.visualPos.y + 1.3, this.visualPos.z);
    this.trail.update(dt, this.chest, this.r.camera);
    this.interactions.update(this.chest, this.r.camera);

    this.sun.position.set(this.visualPos.x + 12, this.visualPos.y + 26, this.visualPos.z - 8);
    this.sun.target.position.copy(this.visualPos);
    // Rim: from behind Wraith as seen by the camera, a little above.
    const cam = this.r.camera.position;
    this.rim.position.set(2 * this.visualPos.x - cam.x, this.visualPos.y + 3.5, 2 * this.visualPos.z - cam.z);
    this.rim.target.position.set(this.visualPos.x, this.visualPos.y + 1.1, this.visualPos.z);
    this.rain?.update(dt, this.r.camera);
  }

  draw(): void { this.r.renderer.render(this.scene, this.r.camera); }

  stats(): PlayStats {
    const c = this.controller;
    return {
      speed: c.horizontalSpeed(), grounded: c.grounded, mode: c.gliding ? 'glide' : c.mode,
      anim: this.wraith.graph.current(), latencySteps: this.latency.steps, latencyMs: this.latency.ms,
      controllerMs: c.costMs, cameraMs: this.rig.last.costMs
    };
  }

  /** Lines for the F9 overlay. */
  overlay(): string {
    const s = this.stats();
    return `<b>Speed</b> ${s.speed.toFixed(2)} m/s  <b>${s.grounded ? 'Grounded' : 'Airborne'}</b> ${s.mode}<br>` +
      `<b>Anim</b> ${s.anim}<br>` +
      `<b>Input</b> ${s.latencySteps} step · ${s.latencyMs.toFixed(1)} ms  <b>Ctl+Cam</b> ${(s.controllerMs + s.cameraMs).toFixed(2)} ms`;
  }

  /** Ability gates as the session sees them (capture hook). */
  gates(): Record<keyof typeof GATES, boolean> {
    return { dash: can('dash'), glide: can('glide'), doubleDash: can('doubleDash'), shadowStep: can('shadowStep') };
  }

  /** Run fn when the session ends (capture hooks use it for their listeners). */
  onDispose(fn: () => void): void { this.offs.push(fn); }

  dispose(): void {
    this.offs.forEach(f => f());
    window.clearTimeout(this.hintTimer);
    this.hintEl.remove();
    this.interactions.dispose();
    this.trail.dispose();
    this.wraith.dispose();
    this.rain?.dispose();
    this.level.dispose();
    this.scene.clear();
    this.r.renderer.shadowMap.enabled = false;
    this.r.renderer.toneMappingExposure = 0.9;
  }
}
