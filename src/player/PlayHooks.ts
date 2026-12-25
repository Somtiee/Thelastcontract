// Capture / dev hooks for the play session: window.__crownfall.player. Imported only under __DEV_HOOKS__, so the
// production bundle never contains this module. Tests drive the game clock with tick(): real key events go in through
// Playwright first, then each tick runs one simulation step and one view update, exactly as a frame would.

import * as THREE from 'three';
import type { Loop } from '../core/Loop';
import type { Input } from '../core/Input';
import { registerHook } from '../core/CaptureHooks';
import { events, type EventMap } from '../core/Events';
import { narrative } from '../narrative/Store';
import { AUDIO_EVENTS } from '../audio/EventMap';
import { showResolution } from '../ui/resolution/ResolutionScreen';
import { TITLES, SUBJECTS, labelFor, diegeticClosure } from '../narrative/ContractDirector';
import { saves, type AbilityId } from '../core/Save';
import type { Play } from './Play';
import { activeConversation } from '../ui/dialogue/Conversation';
import { voice } from '../audio/Voice';
import contractsJson from '../content/contracts.json';

const DT = 1 / 60;
type V3 = [number, number, number];

export function installPlayHooks(play: Play, loop: Loop, input: Input): void {
  if (!__DEV_HOOKS__) return;
  const c = play.controller;
  const v = (x: THREE.Vector3): V3 => [x.x, x.y, x.z];
  // Everything the movement layer announces, for the tests to read back.
  const log: { name: string; at: number; data: unknown }[] = [];
  const names: (keyof EventMap)[] = ['player:footstep', 'player:jump', 'player:land', 'player:dash', 'player:vault', 'player:glide', 'player:splash', 'interact:focus', 'interact:use', 'notice'];
  for (const n of names) play.onDispose(events.on(n, (d: unknown) => { log.push({ name: n, at: c.time, data: d }); if (log.length > 4000) log.shift(); }));
  // Every event the sound map answers (combat included), for the trailer's offline mix to place its SFX on the frame.
  const sfxLog: { name: string; at: number }[] = [];
  for (const n of Object.keys(AUDIO_EVENTS) as (keyof EventMap)[]) play.onDispose(events.on(n, () => { sfxLog.push({ name: n, at: c.time }); if (sfxLog.length > 4000) sfxLog.shift(); }));
  const r = play.r;
  const hook = {
    ready: true,
    level: play.level.name,
    points: Object.fromEntries(Object.entries(play.level.points).map(([k, s]) => [k, { pos: v(s.pos), yaw: s.yaw }])),
    /** Freeze the page clock and hand stepping to the test. */
    manual(on = true) { play.manual = on; loop.setTimeScale(on ? 0 : 1); },
    holdDraw(on = true) { play.holdDraw = on; },
    /** n simulation steps, each followed by a view update; returns per-step samples when asked. */
    tick(n = 1, opts: { camera?: boolean; draw?: boolean } = {}) {
      const out: { pos: V3; vel: V3; grounded: boolean; mode: string; clear?: boolean; arm?: number; iframes: boolean }[] = [];
      for (let i = 0; i < n; i++) {
        loop.stepOnce();
        play.view(1, DT);
        const s = { pos: v(c.pos), vel: v(c.vel), grounded: c.grounded, mode: c.mode, iframes: c.invulnerable() } as (typeof out)[number];
        if (opts.camera) { s.clear = play.rig.clear(0.1); s.arm = play.rig.last.armLength; }
        out.push(s);
      }
      if (opts.draw) play.draw();
      return out;
    },
    teleport(name: string | V3, yaw?: number) {
      if (typeof name === 'string') { const s = play.level.points[name]; if (!s) throw new Error(`no point ${name}`); play.respawn(s); }
      else play.respawn({ pos: new THREE.Vector3(...name), yaw: yaw ?? 0 });
      play.view(1, DT);
    },
    setLook(yaw: number, pitch?: number) { play.rig.yaw = yaw; if (pitch !== undefined) play.rig.pitch = pitch; },
    look() { return { yaw: play.rig.yaw, pitch: play.rig.pitch }; },
    state() {
      return {
        pos: v(c.pos), vel: v(c.vel), yaw: c.yaw, grounded: c.grounded, mode: c.mode, gliding: c.gliding, time: c.time,
        iframes: c.invulnerable(), dashReady: c.dashReady(), inWater: c.inWater(), surface: c.groundSurface,
        anim: play.wraith.graph.current(), weights: play.wraith.graph.weights(), focus: play.interactions.current(),
        latency: { ...play.latency }, camera: { pos: v(play.rig.camera.position), fov: play.rig.camera.fov, arm: play.rig.last.armLength },
        costMs: { controller: c.costMs, camera: play.rig.last.costMs }
      };
    },
    lastDash() {
      const d = c.lastDash;
      return d && { start: d.start, end: d.end, from: v(d.from), to: d.to && v(d.to), distance: d.distance };
    },
    cameraClear(radius = 0.1) { return play.rig.clear(radius); },
    speedScale(s: number) { play.speedScale = s; },
    footTrace(on: boolean) { const t = play.footTrace; play.footTrace = on ? [] : null; return t; },
    unlock(id: AbilityId) {
      narrative.unlockAbility(id);
      return play.gates();
    },
    /** Set campaign progress for a shot (resolutions, flags): the real save, patched in place. */
    /** Write part of the save (rep, rel, testimony, resolutions, flags …) through the game's own save store. */
    savePatch(patch: Record<string, unknown>) { saves.patch(patch as Parameters<typeof saves.patch>[0]); return narrative.state(); },
    story(resolutions: Record<string, string>, flags: Record<string, boolean | string> = {}) {
      const st = narrative.state();
      saves.patch({ resolutions: { ...st.resolutions, ...resolutions } as typeof st.resolutions, flags: { ...st.flags, ...flags } });
      return narrative.state().resolutions;
    },
    lock(id: AbilityId) {
      saves.patch({ unlockedAbilities: narrative.state().unlockedAbilities.filter(a => a !== id) });
      return play.gates();
    },
    gates() { return play.gates(); },
    clips() { return play.wraith.graph.clipNames(); },
    mesh() {
      // One glTF skinned mesh; three.js draws each of its primitives as a SkinnedMesh sharing one skeleton.
      const ms = play.wraith.meshes;
      const tris = ms.reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3, 0);
      return { primitives: ms.length, skeletons: new Set(ms.map(m => m.skeleton)).size, triangles: tris, bones: ms[0]!.skeleton.bones.length, materials: ms.map(m => (m.material as THREE.Material).name) };
    },
    renderInfo() { return { ...r.info }; },
    /** Events heard since the last call. */
    heard() { return log.splice(0); },
    /** Sound-map events since the last call. */
    heardSfx() { return sfxLog.splice(0); },
    /** Frame the camera from a fixed spot (the two-shot hook, reused): `dist` metres from Wraith at `yawDeg` round him. */
    shot(dist: number | null, yawDeg = 200, heightM = 1.4, fov = 55) {
      if (dist === null) { play.rig.setShot(null); return; }
      const a = (yawDeg * Math.PI) / 180 + c.yaw;
      const at = c.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
      play.rig.setShot({ position: at.clone().add(new THREE.Vector3(Math.sin(a) * dist, heightM - 1.0 + dist * 0.06, Math.cos(a) * dist)), lookAt: at, fov });
      for (let i = 0; i < 40; i++) play.view(1, DT);
    },
    /** Trailer capture (Prompt 12): the real resolution card for a contract, with the director's own labels. */
    resolution(id: string, res: 'DELIVER' | 'SURRENDER' | 'SHELTER', effects: string[] = []) {
      void showResolution({ contract: id, subject: SUBJECTS[id] ?? id, title: TITLES[id] ?? '', resolution: res, label: labelFor(id, res), summary: effects.concat([diegeticClosure(res)]), insightDelta: 1 });
    },
    /** Director camera for trailer capture (Prompt 12): place the camera exactly, no blend. null hands it back. */
    cam(position: V3 | null, lookAt?: V3, fov?: number) {
      if (!position) { play.rig.setShot(null); return; }
      play.rig.setShot({ position: new THREE.Vector3(...position), lookAt: new THREE.Vector3(...(lookAt ?? [0, 0, 0])), fov });
      (play.rig as unknown as { shotBlend: number }).shotBlend = 1;
    },
    /** How many pixels Wraith covers on screen right now, against the same frame without him. */
    silhouette() {
      const gl = r.renderer;
      const size = gl.getDrawingBufferSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(size.x, size.y);
      const read = () => { gl.setRenderTarget(rt); gl.render(play.scene, r.camera); gl.setRenderTarget(null); const b = new Uint8Array(size.x * size.y * 4); gl.readRenderTargetPixels(rt, 0, 0, size.x, size.y, b); return b; };
      const withW = read();
      play.wraith.root.visible = false;
      const without = read();
      play.wraith.root.visible = true;
      rt.dispose();
      let n = 0, minY = Infinity, maxY = -Infinity, sum = 0;
      for (let i = 0; i < withW.length; i += 4) {
        const d = Math.abs(withW[i]! - without[i]!) + Math.abs(withW[i + 1]! - without[i + 1]!) + Math.abs(withW[i + 2]! - without[i + 2]!);
        if (d > 24) { n++; sum += d; const y = Math.floor(i / 4 / size.x); if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
      return { pixels: n, heightPx: n ? maxY - minY + 1 : 0, meanDiff: n ? sum / n / 3 : 0, buffer: [size.x, size.y] };
    },
    pointer() { return { locked: input.locked, refused: input.refused }; },
    respawn() { play.respawn(); },
    // Prompt 06 hooks
    combat() {
      const { combat } = play;
      return {
        integrity: combat.integrity, resonance: combat.resonance,
        parryWindow: combat.parryWindow(), overdrive: combat.overdrive,
        defeated: combat.defeated,
        enemies: combat.enemies.map(e => ({ id: e.id, kind: e.kind, faction: e.faction, hp: e.hp, maxHp: e.maxHp, alive: e.alive, telegraph: e.telegraph, pos: v(e.position) })),
        beams: combat.beams.active().map(b => ({ pos: v(b.position), dir: v(b.direction), reflected: b.reflected }))
      };
    },
    /** The same path as a press: the swing starts, the damage lands on the clip's contact frame. */
    strike() { const ok = play.combat.strike(); if (ok) play.wraith.graph.strike(); return ok; },
    parry() { const ok = play.combat.parry(); if (ok) play.wraith.graph.play('parry'); return ok; },
    shockwave() { const ok = play.combat.shockwave(); if (ok) play.wraith.graph.play('shockwave'); return ok; },
    async spawnEnemy(kind: 'warden-drone' | 'warden-frame' | 'hound', at: V3, faction?: 'warden' | 'hound') {
      const { Enemy } = await import('../combat/Enemy');
      const e = new Enemy({
        id: `test.${kind}.${at.join('_')}.${Math.random().toString(36).slice(2, 6)}`,
        kind, faction: faction ?? (kind === 'hound' ? 'hound' : 'warden'),
        position: new THREE.Vector3(...at),
        getTarget: () => play.combat.getPlayerTarget(),
        getFoes: self => play.combat.getFoesOf(self),
        onDamage: () => {},
        onProjectile: (origin, dir, owner) => { play.combat.beams.spawn(origin, dir, owner); },
        onMeleeOnEnemy: (id, dmg, src) => play.combat.damageEnemyById(id, dmg, src)
      });
      play.combat.addEnemy(e);
      play.encounters.root.add(e.root);
      return e.id;
    },
    giveResonance(n: number) { play.combat.giveResonance(n); return play.combat.resonance; },
    debugFoesOf(id: string) {
      const e = play.combat.enemies.find(x => x.id === id); if (!e) return null;
      return { id: e.id, faction: e.faction, pos: v(e.position), foes: play.combat.getFoesOf(e).map(f => ({ id: f.id, faction: f.faction })) };
    },
    setAggression(a: 'warden' | 'hound' | 'player', b: 'warden' | 'hound' | 'player', hostile: boolean) {
      play.combat.aggression.set(a, b, hostile);
    },
    startEncounter(id: string) { return play.startEncounter(id); },
    mission() {
      const m = play.missions.current();
      return m ? { id: m.id, kind: m.kind, objective: m.objective, marker: m.marker, distance: play.missions.distanceToMarker(), level: play.levelName } : null;
    },
    /** Campaign bot: land a heavy hit on every live enemy (a test stand-in for fighting). */
    hitAll(dmg = 999) { for (const e of play.combat.enemies) if (e.alive) play.combat.damageEnemyById(e.id, dmg, 'player'); },
    jumpToStep(id: string) { return play.missions.jumpTo(id); },
    completeStep() { const m = play.missions.current(); return m ? play.missions.jumpTo(m.id) : false; },
    restartAtCheckpoint() { play.restartAtCheckpoint(); },
    forceDefeat() { play.combat.takeDamage(999); },
    /** What the maps show, and how long the district's map took to draw. */
    /** The running conversation as the player sees it (clip capture plays it with real keys). */
    talk() {
      const c = activeConversation(); const v = c?.runner.view ?? null;
      return c ? { id: c.runner.file.id, node: v?.nodeId ?? null, speaker: v?.speaker ?? null, text: v?.text ?? null, typing: c.view.isTyping(),
        choices: v?.choices?.map(x => ({ id: x.id, available: x.available, tone: x.tone, label: x.label })) ?? null } : null;
    },
    voiceBusy() { return voice.busy(); },
    /** Start a contract exactly as New Game / Continue does (the Prologue replays its cold open). */
    beginContract(id: string, step: string | null = null) {
      const c = (contractsJson as unknown as import('../narrative/Missions').Contract[]).find(x => x.id === id);
      if (!c) return false;
      play.beginContract(c, step); return true;
    },
    map() { return { bakeMs: play.minimap.bakeMs, marks: play.mapMarks(), shown: !play.minimap.el.classList.contains('off') }; }
  };
  registerHook('player', hook);
}
