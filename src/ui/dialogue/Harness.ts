// The ?dev=dialogue harness (dev and capture builds only; main.ts imports it behind __DEV_HOOKS__). It plays any
// conversation in its staged district — ?dev=dialogue&id=c001&entry=sera — and exposes window.__crownfall.dialogue
// so the Playwright suite can drive every line, read the layout and the camera, and photograph the NPCs on their marks.

import * as THREE from 'three';
import type { Play } from '../../player/Play';
import { registerHook } from '../../core/CaptureHooks';
import { playConversation, preloadConversation, activeConversation, type ConversationResult } from './Conversation';
import { Npc, NPC_IDS } from '../../world/Npc';
import { freeSpotAround, groundAt } from './Stage';
import { yawToward } from './TwoShot';
import { saves } from '../../core/Save';

/** Marks for the NPC sheet: each NPC on a Prompt 05 world point of its own district. */
export const NPC_MARKS: Record<string, { district: string; mark: string; offset?: [number, number, number] }> = {
  sera: { district: 'old-veyra', mark: 'c001_hall_floor' }, tamsin: { district: 'old-veyra', mark: 'c001_entry', offset: [0, 0, -1.2] },
  ivo: { district: 'old-veyra', mark: 'c003_memorial' }, steward: { district: 'old-veyra', mark: 'prologue_signal_box' },
  lucien: { district: 'underline', mark: 'c002_velvet' }, ledger: { district: 'underline', mark: 'c002_velvet' },
  rusk: { district: 'glass', mark: 'c004_rusk_office', offset: [0, 0, -1.3] }, mara: { district: 'glass', mark: 'c005_duel_mark' },
  nera: { district: 'spire', mark: 'spire_chamber' }
};

export function installDialogueHarness(play: Play, autostart: { id: string | null; entry: string | null }): void {
  let last: ConversationResult | null = null;
  let running: Promise<ConversationResult> | null = null;
  const placed: Npc[] = [];
  let current: ReturnType<typeof activeConversation> = null;
  const api = {
    async start(id: string, entry?: string, preload = true): Promise<number> {
      api.stop();
      if (preload) await preloadConversation(play, id, entry);
      running = playConversation(play, id, { entry });
      running.then(r => { last = r; }).catch(e => console.error('[dialogue]', e));
      await new Promise(r => setTimeout(r, 0));
      current = activeConversation();
      return current?.startMs ?? -1;
    },
    /** End the running conversation and take its staged NPCs away. */
    stop(): void { const c = activeConversation(); c?.abort(); (c ?? current)?.clearStage(); current = null; },
    state() {
      const c = activeConversation();
      const v = c?.runner.view ?? null;
      return {
        active: !!c, id: c?.runner.file.id ?? null, node: v?.nodeId ?? null, speaker: v?.speaker ?? null, text: v?.text ?? null,
        subtitle: v?.subtitle ?? null, radio: v?.radio ?? false, cue: v?.cue ?? null, seen: v?.seen ?? false,
        typing: c?.view.isTyping() ?? false, skipping: c?.skipping ?? false, framing: c?.shot.framing ?? null,
        startMs: c?.startMs ?? null, trace: c ? [...c.runner.trace] : last?.trace ?? [], last,
        choices: v?.choices?.map(x => ({ ...x })) ?? null, shotWeight: play.rig.shotWeight(), lensClear: play.rig.clear(0.12),
        camera: play.r.camera.position.toArray().map(n => +n.toFixed(2)), wraith: play.wraith.root.position.toArray().map(n => +n.toFixed(2)),
        wraithVisible: play.wraith.root.visible, npcAt: [...(c?.staged?.npcs.values() ?? [])].map(n => [n.id, ...n.root.position.toArray().map(x => +x.toFixed(2))])
      };
    },
    finishTyping() { activeConversation()?.view.finishTyping(); },
    advance() { activeConversation()?.advance(); },
    choose(id: string) { activeConversation()?.choose(id); },
    /** Play to the end: finish each line, pick per `picks[node]`, else the first available non-✦ choice. */
    async auto(picks: Record<string, string> = {}, maxSteps = 400): Promise<ConversationResult | null> {
      for (let i = 0; i < maxSteps; i++) {
        const c = activeConversation();
        if (!c) break;
        const v = c.runner.view;
        c.view.finishTyping();
        if (v?.choices) {
          const want = picks[v.nodeId];
          const ch = want ? v.choices.find(x => x.id === want) : v.choices.find(x => x.available && x.tone !== 'insight') ?? v.choices.find(x => x.available);
          if (!ch) throw new Error(`no choice at ${v.nodeId}`);
          c.choose(ch.id);
        } else c.advance();
        await new Promise(r => requestAnimationFrame(() => r(null)));
      }
      return running ? await running : last;
    },
    metrics() {
      const c = activeConversation();
      const info = play.r.renderer.info.render;
      let npcDraws = 0, npcs = 0;
      play.scene.traverse(o => { if (o.name.startsWith('Npc:') && o.visible) { npcs++; o.traverse(m => { if ((m as THREE.Mesh).isMesh) npcDraws++; }); } });
      return { view: c?.view.metrics() ?? null, calls: info.calls, triangles: info.triangles, npcs, npcDraws, programs: play.r.renderer.info.programs?.length ?? 0 };
    },
    npcs() {
      const out: { id: string; clip: string; pos: number[] }[] = [];
      play.scene.traverse(o => { if (o.name.startsWith('Npc:')) out.push({ id: o.name.slice(4), clip: (o.userData.npc as Npc | undefined)?.clip() ?? '', pos: o.position.toArray() }); });
      return out;
    },
    /** Put the NPCs that belong to this district on their marks, idling or talking (the NPC sheet). */
    async placeOnMarks(district: string): Promise<{ id: string; clip: string; bones: number }[]> {
      for (const n of placed.splice(0)) n.dispose();
      const ids = NPC_IDS.filter(id => NPC_MARKS[id]!.district === district);
      const out: { id: string; clip: string; bones: number }[] = [];
      const taken: THREE.Vector3[] = [];
      for (const [i, id] of ids.entries()) {
        const n = await Npc.load(play.r.renderer, id);
        const spec = NPC_MARKS[id]!;
        const mark = play.level.points[spec.mark] ?? play.level.spawn;
        const at = mark.pos.clone().add(new THREE.Vector3(...(spec.offset ?? [0, 0, 0])));
        const base = groundAt(play, at) ?? at;
        const p = taken.some(t => t.distanceTo(base) < 1) ? freeSpotAround(play, base, 1.3, mark.yaw + i, taken) ?? base : base;
        taken.push(p);
        play.scene.add(n.root);
        n.placeAt(p, mark.yaw);
        if (i % 2) n.setTalking(true);
        play.addViewHook(dt => n.update(dt));
        placed.push(n);
        n.update(0.5);
        let posed = 0;   // bones rotated away from the bind pose: a T-pose would leave this at 0
        n.root.traverse(o => { if ((o as THREE.Bone).isBone && Math.abs(o.quaternion.w) < 0.9999) posed++; });
        out.push({ id, clip: n.clip(), bones: posed });
      }
      return out;
    },
    /** Frame one placed NPC, three-quarter on from the front, clear of the world (the NPC sheet tiles). */
    frameNpc(id: string): boolean {
      const n = placed.find(x => x.id === id);
      if (!n) return false;
      const yaw = n.root.rotation.y + 0.5;
      const look = n.root.position.clone().add(new THREE.Vector3(0, 1.05, 0));
      const want = look.clone().add(new THREE.Vector3(Math.sin(yaw) * 3.4, 0.35, Math.cos(yaw) * 3.4));
      const d = want.clone().sub(look); const len = d.length(); d.divideScalar(len);
      const free = play.level.collision.sphereCast(look, d, 0.2, len);
      play.rig.setShot({ position: look.clone().addScaledVector(d, Math.max(1.2, Math.min(len, free - 0.05))), lookAt: look, fov: 40 });
      play.wraith.root.visible = false;
      return true;
    },
    /** Frame a group shot of the placed NPCs for the sheet. */
    frameNpcs(): void {
      if (!placed.length) return;
      const box = new THREE.Box3(); for (const n of placed) box.expandByPoint(n.root.position);
      const c = box.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, 1.1, 0));
      const look = placed[0]!.root.position;
      const toCam = play.controller.pos.clone().sub(look).setY(0).normalize();
      play.rig.setShot({ position: c.clone().addScaledVector(toCam, 4.2).add(new THREE.Vector3(0, 0.5, 0)), lookAt: c, fov: 50 });
    },
    resetSave() { saves.reset(); },
    /** Debugging: the lights and the scene, for a console session. */
    debug() { return { play, three: THREE }; }
  };
  registerHook('dialogue', api);
  play.onDispose(() => { registerHook('dialogue', null); for (const n of placed) n.dispose(); });
  if (autostart.id) void api.start(autostart.id, autostart.entry ?? undefined);
}
