// One play session: a level, Wraith, the controller, the camera rig and interaction, driven by the one game loop.
// Simulation runs in step() at the fixed 60 Hz; view() runs once per rendered frame (mouse look, interpolation,
// camera). Gameplay presses are latched from input:action events so a frame with no simulation step loses nothing.

import * as THREE from 'three';
import './play.css';
import { events } from '../core/Events';
import { ambience } from '../audio/Ambience';
import { voice } from '../audio/Voice';
import { settings } from '../core/Settings';
import type { Input } from '../core/Input';
import type { RendererBundle } from '../render/Renderer';
import type { Level } from '../world/Level';
import { Controller, type Intent } from './Controller';
import { CameraRig } from './CameraRig';
import { Wraith } from './Wraith';
import { DashTrail } from './DashTrail';
import { Interactions } from '../world/Interactable';
import { can, GATES, hasAbility } from './Abilities';
import { hints } from '../ui/kit';
import { Combat } from '../combat/Combat';
import { EncounterDirector, type Encounter } from '../combat/EncounterDirector';
import { MissionRunner } from '../narrative/Missions';
import { Hud } from '../ui/hud/Hud';
import { Waypoint } from '../ui/hud/Waypoint';
import { Minimap, type MapMarks } from '../ui/hud/Minimap';
import { dressFacades } from '../world/Facades';
import { narrative } from '../narrative/Store';

export type LevelName = 'greybox' | 'stub' | 'old-veyra' | 'underline' | 'glass' | 'spire';

type Latched = 'jump' | 'dash' | 'strike' | 'parry' | 'shockwave' | 'interact' | 'overdrive' | 'echoSense';
const LATCHED: ReadonlySet<string> = new Set<Latched>(['jump', 'dash', 'strike', 'parry', 'shockwave', 'interact', 'overdrive', 'echoSense']);
const MOVES: ReadonlySet<string> = new Set(['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'jump', 'dash', 'sprint']);

export interface PlayStats { speed: number; grounded: boolean; mode: string; anim: string; latencySteps: number; latencyMs: number; controllerMs: number; cameraMs: number }

export class Play {
  readonly scene = new THREE.Scene();
  readonly controller: Controller;
  readonly rig: CameraRig;
  readonly interactions: Interactions;
  readonly combat: Combat;
  readonly encounters: EncounterDirector;
  readonly missions: MissionRunner;
  readonly hud: Hud;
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
  private readonly kick = new THREE.Vector3();
  private readonly kickVel = new THREE.Vector3();
  private fovPunch = 0;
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
  /** Capture only: while manual, the render loop leaves drawing to the clip tool (one draw per captured frame). */
  holdDraw = false;
  defeated = false;
  /** Set while a conversation holds the scene (Prompt 07): movement and combat input are ignored, mouse look is off. */
  cinematic = false;
  /** While a conversation runs: the speaker's head. The sun becomes a key from the lens side and the rim backlights them. */
  focus: THREE.Vector3 | null = null;
  private viewHooks = new Set<(dt: number) => void>();

  private constructor(readonly r: RendererBundle, private input: Input, readonly level: Level, readonly wraith: Wraith) {
    const look = level.look;
    this.scene.background = new THREE.Color(look.background);
    this.scene.fog = new THREE.FogExp2(look.fog, look.fogDensity);
    this.scene.add(level.root);
    dressFacades(level.root);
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

    this.combat = new Combat(this.controller, wraith, wraith.graph);
    this.scene.add(this.combat.fx.root, this.combat.beams.root);
    this.encounters = new EncounterDirector(this.combat, level.points);
    this.scene.add(this.encounters.root);
    this.missions = new MissionRunner({
      playerPos: () => ({ x: this.controller.pos.x, y: this.controller.pos.y, z: this.controller.pos.z }),
      points: level.points,
      startEncounter: (id) => this.startEncounter(id),
      playDialogue: async (dialogueId) => {
        const [file, entry] = dialogueId.split(':');
        const { playConversation, activeConversation } = await import('../ui/dialogue/Conversation');
        // Wait out any conversation the player started by hand, then play the beat.
        for (let i = 0; i < 600 && activeConversation(); i++) await new Promise(r => setTimeout(r, 100));
        await playConversation(this, file!, entry ? { entry } : {});
      }
    });
    this.hud = new Hud([
      { id: 'strike', label: 'Strike', key: 'LMB' },
      { id: 'parry', label: 'Aegis', key: 'RMB' },
      { id: 'resonance2', label: 'Shockwave', key: 'R' },
      { id: 'mind1', label: 'Echo', key: 'F' },
      { id: 'ghost1', label: 'Dash', key: 'Q' }
    ]);
    this.hud.mount();
    this.waypoint = new Waypoint();
    this.scene.add(this.waypoint.root);
    this.minimap = new Minimap(level.collision.geometry);

    this.interactions = new Interactions(document.body);
    for (const it of level.interactables) this.offs.push(this.interactions.register(it));

    wraith.graph.onFootstep = (foot, speed) => events.emit('player:footstep', { surface: this.surface(), foot, speed });
    // Strikes land on their contact frame; the Shockwave on its slam frame.
    wraith.graph.onStrikeHit = h => this.combat.landStrike(h.name, h.step, h.heavy);
    wraith.graph.onSwing = (name, heavy) => events.emit('combat:swing', { name, heavy });
    this.offs.push(events.on('combat:impact', ({ heavy, kill }) => {
      // Camera kick along the blow (a spring), and a short lens punch.
      const k = (heavy || kill ? 0.16 : 0.075) * (settings.get().cameraShake ? 1 : 0.25);
      this.kickVel.addScaledVector(this.combat.shakeDir, k * 22);
      this.kickVel.y -= k * 10;
      this.fovPunch = heavy || kill ? -4.5 : -2;
    }));
    this.offs.push(events.on('hit:shockwave', () => { this.kickVel.y -= 3.2; this.fovPunch = 6; }));
    this.offs.push(
      events.on('input:action', ({ action, pressed }) => {
        if (!pressed) return;
        if (LATCHED.has(action)) this.latched.add(action as Latched);
        if (MOVES.has(action) && !this.pendingInput) this.pendingInput = { step: this.steps, at: performance.now() };
      }),
      events.on('player:jump', () => wraith.graph.jumped()),
      events.on('player:land', ({ impact }) => wraith.graph.landed(impact)),
      events.on('player:dash', () => { wraith.graph.dashed(); this.trail.burst(0.2); }),
      events.on('interact:use', ({ id }) => {
        this.missions.onInteract(id);
        if (id.startsWith('clue.')) { if (narrative.foundClue(id)) events.emit('insight:gain', { total: narrative.state().insight, reason: 'clues' }); }
      }),
      events.on('mission:step', ({ objective }) => this.hud.setObjective(objective)),
      events.on('hit:land', (p) => { if (p.kind === 'player') this.combat.playerMelee(p.damage); }),
      events.on('player:defeat', () => { this.defeated = true; }),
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
    play.levelName = levelName;
    events.emit('level:enter', { name: levelName });
    // Meshy city dressing, the Spire landmark and the enemy bodies load 1.5 s after the session starts, so they never
    // compete with the first playable frame; a session disposed before then skips them.
    setTimeout(() => {
      if (play.gone) return;
      if (levelName === 'old-veyra' || levelName === 'underline' || levelName === 'glass' || levelName === 'spire') {
        void import('../world/CityProps').then(m => Promise.all([
          m.placeCityProps(level, r.renderer, levelName),
          m.placeLandmark(level, r.renderer, levelName)
        ])).then(([n]) => { events.emit('city:dressed', { district: levelName, props: n }); if (__DEV_HOOKS__) console.info('[city] placed', n); }).catch(e => console.warn('[city]', e));
      }
      void Promise.all([
        import('../render/Assets').then(a => a.loadGltf(r.renderer, 'assets/models/city/enemy-warden-drone.glb')).then(g => g.scene).catch(() => undefined),
        import('../render/Assets').then(a => a.loadGltf(r.renderer, 'assets/models/city/enemy-hound.glb')).then(g => g.scene).catch(() => undefined),
        import('../combat/Enemy')
      ]).then(([drone, walker, m]) => m.setEnemyModels({ drone, walker }));
    }, 1500);
    await play.setupWeather();
    return play;
  }

  private waypoint!: Waypoint;
  minimap!: Minimap;
  private camFwd = new THREE.Vector3();
  private wpTarget = new THREE.Vector3();

  /** Which district this session loaded (the director compares it with the next contract's district). */
  levelName: LevelName | null = null;

  private rain: import('../render/Weather').Rain | null = null;
  private async setupWeather(): Promise<void> {
    const { Rain } = await import('../render/Weather');
    this.rain = new Rain('medium');
    this.rain.interiors = this.level.interiors ?? [];
    this.rain.density = this.level.rainDensity ?? 1;
    this.scene.add(this.rain.mesh);
  }

  // Fall guard: the last safe footing, and how long Wraith has been stranded below the objective.
  private safe = { pos: new THREE.Vector3(), yaw: 0, set: false };
  private airFall = 0;
  private stranded = 0;
  private recovering = false;

  /** Never lose the player to a hole: a long drop, the kill plane, or being stuck well below a raised
   *  objective returns Wraith to the last safe footing with a short fade. */
  private fallGuard(dt: number): void {
    const c = this.controller;
    if (this.cinematic) { this.airFall = 0; this.stranded = 0; return; }   // a conversation stages Wraith itself
    const cur = this.missions.current();
    const mark = cur?.marker ? this.level.points[cur.marker] : undefined;
    const objAbove = !!mark && mark.pos.y - c.pos.y > 4;
    if (c.grounded && !objAbove && !this.encounters.active) {
      if (!this.safe.set || c.pos.distanceToSquared(this.safe.pos) > 1) {
        this.safe.pos.copy(c.pos); this.safe.yaw = this.rig.yaw; this.safe.set = true;
      }
    }
    this.airFall = !c.grounded && c.vel.y < -6 ? this.airFall + dt : 0;
    this.stranded = c.grounded && objAbove && this.safe.set && this.safe.pos.y - c.pos.y > 3 ? this.stranded + dt : 0;
    if (c.pos.y < this.level.killY || this.airFall > 1.6 || this.stranded > 2.5) this.recover(this.stranded > 2.5);
  }

  private recover(stranded: boolean): void {
    if (this.recovering) return;
    this.recovering = true;
    const fade = document.createElement('div');
    fade.className = 'fall-fade';
    document.body.append(fade);
    requestAnimationFrame(() => fade.classList.add('on'));
    window.setTimeout(() => {
      if (this.cinematic) { fade.remove(); this.recovering = false; return; }
      if (this.safe.set) this.respawn({ pos: this.safe.pos.clone(), yaw: this.safe.yaw } as typeof this.level.spawn);
      else this.respawn();
      this.airFall = 0; this.stranded = 0;
      fade.classList.remove('on');
      window.setTimeout(() => { fade.remove(); this.recovering = false; }, 320);
      events.emit('notice', { text: stranded ? 'Back on the route. Follow the amber light.' : 'Caught yourself. Follow the amber light.', ms: 2600 });
    }, 220);
  }

  respawn(spot = this.level.spawn): void {
    this.controller.teleport(spot.pos, spot.yaw);
    this.rig.snapTo(this.controller.pos, spot.yaw);
    this.rig.pitch = 0.18;
    this.visualPos.copy(this.controller.pos);
    this.popOffset.set(0, 0, 0);
    this.latched.clear();
  }

  /** Begin a contract. The runner emits mission:step so the HUD updates. */
  beginContract(contract: import('../narrative/Missions').Contract, resumeStep: string | null = null): void {
    if (resumeStep && contract.id !== 'prologue') { this.missions.resumeAt(contract, resumeStep); return; }
    this.missions.begin(contract);
    if (contract.id === 'prologue') {
      // Bible §5.3 beat 1: rain and the HOLLOW voice over the first gameplay frame (the narrator waits for it), with
      // its subtitle like every other voiced line.
      const cold = "Six names. Five you'll recognise. Finish what you signed.";
      const d = voice.say('hollow', cold, { radio: true });
      events.emit('subtitle', { speaker: 'hollow', line: cold.replace("'", '\u2019'), seconds: d ?? 4 });
      // The runner starts at step 0 "open" which is a cutscene; skip it so control is already in place.
      this.missions.jumpTo('rooftops');
    }
  }

  /** Start a scripted encounter by id. Currently only the Prologue patrol is defined. */
  async startEncounter(id: string): Promise<boolean> {
    let enc = this.scripts[id];
    if (!enc && id.startsWith('finale.ascent.')) {
      const { spireEncounters } = await import('../narrative/Finale');
      const found = spireEncounters(narrative.state()).find(e => e.id === id);
      if (found) enc = { ...found, arena: found.arena.replace('spire.', 'spire_') };
    }
    if (!enc) { events.emit('notice', { text: `No encounter '${id}'`, ms: 2000 }); return true; }
    // The Prologue patrol is the player's first fight: blows land at 60% and the controls are spelled out.
    const first = id === 'prologue.patrol';
    this.combat.damageScale = first ? 0.6 : 1;
    if (first) {
      events.emit('notice', {
        text: 'Fight: LMB Strike \u00b7 RMB Aegis just before a beam lands sends it back \u00b7 Q Dash out of the line of fire',
        ms: 7000
      });
    }
    return this.encounters.start(enc);
  }

  /** The encounter data tables that this prompt ships. */
  readonly scripts: Record<string, Encounter> = {
    'prologue.patrol': {
      id: 'prologue.patrol',
      arena: 'prologue_signal_box',
      radius: 8,
      winCondition: 'clearAll',
      waves: [{ spawns: [{ kind: 'warden-drone', at: 'prologue_patrol_a' }, { kind: 'warden-drone', at: 'prologue_patrol_b' }] }]
    },
    'c003.memorial': {
      id: 'c003.memorial',
      arena: 'c003_memorial',
      radius: 12,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'warden-frame', at: 'c003_memorial', faction: 'warden' }, { kind: 'hound', at: 'c003_memorial', faction: 'hound' }, { kind: 'hound', at: 'c003_memorial', faction: 'hound' }] }
      ]
    },
    // C001: Warden patrol arrives at the flooded hall halfway through.
    'c001.hall.fight': {
      id: 'c001.hall.fight',
      arena: 'c001_hall_floor',
      radius: 10,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'warden-drone', at: 'c001_hall_floor' }, { kind: 'warden-drone', at: 'c001_valve_n' }, { kind: 'warden-frame', at: 'c001_valve_e' }] }
      ]
    },
    // C002: hijacked Hounds ambush at the pump cathedral.
    'c002.pump.ambush': {
      id: 'c002.pump.ambush',
      arena: 'c002_pump_ambush',
      radius: 10,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'hound', at: 'c002_pump_ambush', faction: 'hound' }, { kind: 'hound', at: 'c002_pump', faction: 'hound' }] }
      ]
    },
    // C002: a short escape fight if the player chose DELIVER.
    'c002.escape': {
      id: 'c002.escape',
      arena: 'c002_velvet',
      radius: 10,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'hound', at: 'c002_velvet', faction: 'hound' }, { kind: 'hound', at: 'c002_velvet', faction: 'hound' }] }
      ]
    },
    // C003: three-way skirmish — Wardens vs Hounds vs the player. Aggression is set by Play.set3Way.
    'c003.memorial.3way': {
      id: 'c003.memorial.3way',
      arena: 'c003_memorial',
      radius: 12,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'warden-frame', at: 'c003_memorial', faction: 'warden' }, { kind: 'warden-drone', at: 'c003_memorial', faction: 'warden' }, { kind: 'hound', at: 'c003_memorial', faction: 'hound' }, { kind: 'hound', at: 'c003_memorial', faction: 'hound' }] }
      ]
    },
    // C004 Resonance route: an atrium set-piece. The Sentinel is a bible §14.4 cut: shielded Frame here.
    'c004.atrium.fight': {
      id: 'c004.atrium.fight',
      arena: 'c004_atrium_centre',
      radius: 10,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'warden-drone', at: 'c004_atrium_centre' }, { kind: 'warden-drone', at: 'c004_atrium_centre' }, { kind: 'warden-frame', at: 'c004_atrium_centre' }] }
      ]
    },
    // C004 Ghost route: if detected, a fallback Warden patrol spawns on the sky-bridge.
    'c004.ghost.fallback': {
      id: 'c004.ghost.fallback',
      arena: 'c004_skybridge_mid',
      radius: 6,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'warden-drone', at: 'c004_skybridge_mid' }, { kind: 'warden-drone', at: 'c004_skybridge_mid' }] }
      ]
    },
    // C005: Mara is one enemy — the harness duel. Her FSM lives in src/combat/Duel.ts; the arena is one Enemy slot
    // configured as faction 'duel' with the Resonance-field shell drawn by the Duel controller.
    'c005.deck.duel': {
      id: 'c005.deck.duel',
      arena: 'c005_duel_mark',
      radius: 8,
      winCondition: 'clearAll',
      waves: [
        { spawns: [{ kind: 'mara-duel', at: 'c005_duel_mark', faction: 'duel' }] }
      ]
    }
  };

  /** Respawn at the last mission checkpoint (or the level spawn). Clears defeat and resets Integrity. */
  /** What the maps show: Wraith, the camera's heading, the current objective and the living enemies. */
  mapMarks(): MapMarks {
    const cur = this.missions.current();
    const spot = cur?.marker && cur.kind !== 'cutscene' ? this.level.points[cur.marker] : undefined;
    this.r.camera.getWorldDirection(this.camFwd);
    const p = this.controller.pos;
    return {
      player: { x: p.x, z: p.z, yaw: this.controller.yaw },
      look: { x: this.camFwd.x, z: this.camFwd.z },
      objective: spot ? { x: spot.pos.x, z: spot.pos.z } : null,
      enemies: this.combat.enemies.filter(e => e.alive && e.faction !== 'player').map(e => ({ x: e.position.x, z: e.position.z }))
    };
  }

  restartAtCheckpoint(): void {
    // Clear the lost fight first: the mission runner restarts the step it resumes at, which may be that fight.
    this.encounters.stop();
    this.combat.clearEnemies();
    this.combat.reset();
    this.defeated = false;
    const markerId = this.missions.restartCheckpoint();
    const spot = (markerId && this.level.points[markerId]) ? this.level.points[markerId] : this.level.spawn;
    this.respawn(spot);
    events.emit('player:respawn', { at: this.controller.time });
  }

  private surface() {
    return this.controller.inWater() ? 'water' as const : this.controller.groundSurface;
  }

  private take(a: Latched): boolean { return this.latched.delete(a); }

  /** One fixed simulation step. */
  step(dt: number): void {
    this.steps++;
    const inp = this.input;
    if (this.cinematic) this.latched.clear();
    const live = !this.cinematic;
    const x = live ? (inp.isHeld('moveRight') ? 1 : 0) - (inp.isHeld('moveLeft') ? 1 : 0) : 0;
    const y = live ? (inp.isHeld('moveForward') ? 1 : 0) - (inp.isHeld('moveBack') ? 1 : 0) : 0;
    const len = Math.hypot(x, y) || 1;
    const k = this.speedScale / len;
    const intent: Intent = {
      move: { x: x * k, y: y * k },
      yaw: this.rig.yaw,
      sprint: live && inp.isHeld('sprint'),
      jumpPressed: this.take('jump'),
      jumpHeld: live && inp.isHeld('jump'),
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

    // Combat moves: Pulse Strike / Aegis / Shockwave resolve against enemies via the Combat module.
    const g = this.wraith.graph;
    if (this.take('strike')) { if (this.combat.strike()) { g.strike(); this.combatUntil = c.time + 3; } }
    if (this.take('parry')) { if (this.combat.parry()) { g.play('parry'); this.combatUntil = c.time + 3; } }
    if (this.take('shockwave')) { if (this.combat.shockwave()) { g.play('shockwave'); this.combatUntil = c.time + 3; } }
    if (this.take('overdrive')) { if (hasAbility('resonance3')) this.combat.overdriveActivate(); }
    if (this.take('echoSense')) events.emit('echo:ping', { at: c.time, radius: hasAbility('mind2') ? 40 : 25 });
    this.wraith.setVisor(c.time < this.combatUntil);
    if (this.take('interact')) this.interactions.use();

    // Combat tick runs at the fixed step for determinism.
    this.combat.update(dt);
    this.encounters.update(dt);
    this.missions.tick();

    // Dying: stop updating until re-sync. The defeat card is shown from outside (main.ts).
    if (this.defeated) return;

    this.wraith.update(dt, {
      speed: c.horizontalSpeed(), grounded: c.grounded, vy: c.vel.y, mode: c.mode,
      gliding: c.gliding, vaultProgress: c.vaultProgress(), fallSpeed: Math.max(0, -c.vel.y),
      combat: !!this.encounters.active || c.time < this.combatUntil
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

    this.fallGuard(dt);
    this.level.update?.(dt, c.time);
    // Indoors (a roofed interior): the ambience muffles the street and brings up the room.
    const head = this._head.set(c.pos.x, c.pos.y + 1.2, c.pos.z);
    ambience.setIndoor(!!this.level.interiors?.some(b => b.containsPoint(head)));
  }
  private _head = new THREE.Vector3();

  /** Per rendered frame: mouse look, interpolated body, camera, interaction focus. */
  view(alpha: number, dt: number, readMouse = true): void {
    if (this.cinematic) this.input.readMouseDelta();   // drain: the conversation owns the camera
    else if (readMouse) {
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

    for (const h of this.viewHooks) h(dt);
    const sprinting = this.input.isHeld('sprint') && c.horizontalSpeed() > 7;
    this.rig.update(dt, this.visualPos, sprinting);

    this.chest.set(this.visualPos.x, this.visualPos.y + 1.3, this.visualPos.z);
    this.trail.update(dt, this.chest, this.r.camera);
    this.interactions.update(this.chest, this.r.camera);

    const cam = this.r.camera.position;
    const f = this.focus;
    if (f) {
      // Conversation lighting: a key from the lens side, up and to the left; the rim from behind the speaker.
      const dx = cam.x - f.x, dz = cam.z - f.z, dl = Math.hypot(dx, dz) || 1;
      const ux = dx / dl, uz = dz / dl;
      this.sun.position.set(f.x + ux * 8 - uz * 5, f.y + 5, f.z + uz * 8 + ux * 5);
      this.sun.target.position.copy(f);
      this.sun.intensity = Math.max(this.level.look.sun, 1.8);
      this.rim.position.set(f.x - ux * 6 + uz * 2, f.y + 3, f.z - uz * 6 - ux * 2);
      this.rim.target.position.copy(f);
    } else {
      this.sun.intensity = this.level.look.sun;
      this.sun.position.set(this.visualPos.x + 12, this.visualPos.y + 26, this.visualPos.z - 8);
      this.sun.target.position.copy(this.visualPos);
      // Rim: from behind Wraith as seen by the camera, a little above.
      this.rim.position.set(2 * this.visualPos.x - cam.x, this.visualPos.y + 3.5, 2 * this.visualPos.z - cam.z);
      this.rim.target.position.set(this.visualPos.x, this.visualPos.y + 1.1, this.visualPos.z);
    }
    this.rain?.update(dt, this.r.camera);

    // Camera: a spring kick along the last blow, plus a decaying shake; both honour the setting.
    this.kickVel.addScaledVector(this.kick, -260 * dt).multiplyScalar(Math.exp(-22 * dt));
    this.kick.addScaledVector(this.kickVel, dt);
    this.r.camera.position.add(this.kick);
    if (this.combat.shakeMs > 0 && settings.get().cameraShake) {
      const s = this.combat.shakeAmp * Math.min(1, this.combat.shakeMs / 160);
      this.r.camera.position.x += (Math.random() * 2 - 1) * s * 0.22;
      this.r.camera.position.y += (Math.random() * 2 - 1) * s * 0.22;
      this.r.camera.position.z += (Math.random() * 2 - 1) * s * 0.12;
    }
    if (Math.abs(this.fovPunch) > 0.02) {
      this.r.camera.fov += this.fovPunch;
      this.r.camera.updateProjectionMatrix();
      this.fovPunch *= Math.exp(-14 * dt);
    }
    // HUD objective distance.
    const d = this.missions.distanceToMarker();
    this.hud.setDistance(d);
    // Waypoint: a light column on the marker and a screen arrow, for every step you walk to.
    const cur = this.missions.current();
    // A fight step shows the way too while Wraith is outside its arena (after a re-sync, or chased off): before, the
    // light went out for the whole step and a player who wandered off had no way back.
    const fight = cur?.kind === 'encounter';
    const arenaR = fight ? (this.scripts[cur!.encounter ?? '']?.radius ?? 12) + 4 : 0;
    const spot = cur?.marker && cur.kind !== 'cutscene' ? this.level.points[cur.marker] : undefined;
    const away = !!spot && (!fight || this.controller.pos.distanceTo(spot.pos) > arenaR);
    if (spot && away && (fight || !this.encounters.active) && !this.rig.hasShot()) { this.wpTarget.copy(spot.pos); this.waypoint.update(dt, this.wpTarget, this.r.camera, this.controller.pos); }
    else this.waypoint.hide();
    // Minimap: hidden while a scripted shot owns the camera.
    this.minimap.setVisible(!this.rig.hasShot() && !this.cinematic);
    this.minimap.update(this.mapMarks());
    // Ability cooldown rings (simple: ready or not).
    this.hud.setAbility('strike', 1, false);
    this.hud.setAbility('parry', 1, false);
    this.hud.setAbility('resonance2', this.combat.resonance >= 35 ? 1 : this.combat.resonance / 35, !hasAbility('resonance2'));
    this.hud.setAbility('mind1', 1, !hasAbility('mind1'));
    this.hud.setAbility('ghost1', this.controller.dashReady() ? 1 : 0.2, !hasAbility('ghost1'));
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

  /** Run fn every rendered frame before the camera updates (conversations drive shots and NPC clips here). */
  addViewHook(fn: (dt: number) => void): () => void { this.viewHooks.add(fn); return () => this.viewHooks.delete(fn); }

  /** Run fn when the session ends (capture hooks use it for their listeners). */
  onDispose(fn: () => void): void { this.offs.push(fn); }

  /** Set by dispose(): late loaders check it before touching the level. */
  gone = false;

  dispose(): void {
    this.gone = true;
    this.offs.forEach(f => f());
    window.clearTimeout(this.hintTimer);
    this.hintEl.remove();
    this.interactions.dispose();
    this.trail.dispose();
    this.encounters.dispose();
    this.combat.dispose();
    this.hud.dispose();
    this.waypoint.dispose();
    this.minimap.dispose();
    this.missions.dispose();
    this.wraith.dispose();
    this.rain?.dispose();
    this.level.dispose();
    this.scene.clear();
    this.r.renderer.shadowMap.enabled = false;
    this.r.renderer.toneMappingExposure = 0.9;
  }
}
