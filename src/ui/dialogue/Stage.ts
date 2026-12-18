// Where each conversation is staged (Prompt 07): the district, the mark the partner stands on (Prompt 05 world
// points), and who else is present. Wraith is placed facing the partner on free, level ground. Prompt 08 owns the
// mission flow that leads here; this table only stages the talk itself (and the ?dev=dialogue harness).

import * as THREE from 'three';
import type { Play, LevelName } from '../../player/Play';
import { Npc } from '../../world/Npc';
import { yawToward } from './TwoShot';

/** `offset` moves the partner off the mark (metres, in world axes), e.g. behind a desk the mark sits on. */
export interface StageSpec { district: LevelName; mark: string; partner?: string; extras?: string[]; offset?: [number, number, number] }

export const STAGES: Record<string, StageSpec> = {
  'prologue': { district: 'old-veyra', mark: 'prologue_signal_box', partner: 'steward' },
  'hollow': { district: 'old-veyra', mark: 'prologue' },
  'c001': { district: 'old-veyra', mark: 'c001_hall_floor', partner: 'sera', extras: ['tamsin'] },
  'c001:watch': { district: 'old-veyra', mark: 'c001_entry', partner: 'tamsin', offset: [0, 0, -1.2] },   // in front of the booth
  'c002': { district: 'underline', mark: 'c002_velvet', partner: 'lucien', extras: ['ledger'] },
  'c003': { district: 'old-veyra', mark: 'c003_memorial', partner: 'ivo' },
  'c004': { district: 'glass', mark: 'c004_rusk_office', partner: 'rusk', offset: [0, 0, -1.3] },   // behind her desk
  'c005': { district: 'glass', mark: 'c005_duel_mark', partner: 'mara' },
  'c006': { district: 'spire', mark: 'spire_chamber', partner: 'nera' }
};

export function stageFor(id: string, entry?: string): StageSpec {
  return STAGES[`${id}:${entry}`] ?? STAGES[id] ?? { district: 'old-veyra', mark: 'prologue' };
}

export interface Staged { npcs: Map<string, Npc>; partner: Npc | null; wraithPos: THREE.Vector3; owned: boolean; dispose(): void }

/** Ground under p (within a metre and a half), or null if there is none. */
export function groundAt(play: Play, p: THREE.Vector3): THREE.Vector3 | null {
  const hit = play.level.collision.raycast(p.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3(0, -1, 0), 3);
  return hit ? hit.point.clone() : null;
}

/** Room for a standing body at feet position p? */
function standable(play: Play, p: THREE.Vector3): boolean {
  const c = play.level.collision;
  return !c.capsuleOverlaps(p.clone().add(new THREE.Vector3(0, 0.45, 0)), p.clone().add(new THREE.Vector3(0, 1.45, 0)), 0.3);
}

function lineOfSight(play: Play, a: THREE.Vector3, b: THREE.Vector3): boolean {
  const ha = a.clone().add(new THREE.Vector3(0, 1.6, 0)), hb = b.clone().add(new THREE.Vector3(0, 1.6, 0));
  const d = hb.clone().sub(ha); const len = d.length();
  const hit = play.level.collision.raycast(ha, d.divideScalar(len), len);
  return !hit;
}

/** Find a free spot at distance r around `centre`, trying the preferred yaw first, then the rest of the circle. */
export function freeSpotAround(play: Play, centre: THREE.Vector3, r: number, preferYaw: number, avoid: THREE.Vector3[] = []): THREE.Vector3 | null {
  for (let i = 0; i < 16; i++) {
    const yaw = preferYaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
    const p = centre.clone().add(new THREE.Vector3(Math.sin(yaw) * r, 0, Math.cos(yaw) * r));
    const g = groundAt(play, p);
    if (!g || Math.abs(g.y - centre.y) > 0.6) continue;
    if (!standable(play, g) || !lineOfSight(play, centre, g)) continue;
    if (avoid.some(a => a.distanceTo(g) < 0.9)) continue;
    return g;
  }
  return null;
}

/**
 * Stage a conversation in the current district: load and place the partner and extras on the mark, put Wraith in
 * front of them, both facing. NPCs already in the scene (by id) are reused and left in place afterwards.
 */
export async function stageConversation(play: Play, id: string, entry: string | undefined, existing: Map<string, Npc> = new Map()): Promise<Staged> {
  const spec = stageFor(id, entry);
  const mark = play.level.points[spec.mark] ?? play.level.spawn;
  const at = mark.pos.clone().add(new THREE.Vector3(...(spec.offset ?? [0, 0, 0])));
  const centre = groundAt(play, at) ?? at;
  const ids = [spec.partner, ...(spec.extras ?? [])].filter((x): x is string => !!x);
  const npcs = new Map<string, Npc>();
  const loaded: Npc[] = [];
  await Promise.all(ids.map(async (nid) => {
    const have = existing.get(nid);
    if (have) { npcs.set(nid, have); return; }
    const n = await Npc.load(play.r.renderer, nid);
    npcs.set(nid, n); loaded.push(n);
  }));
  // Wraith faces the partner from 2.3 m along the mark's facing (or the nearest free direction).
  const partner = spec.partner ? npcs.get(spec.partner) ?? null : null;
  const wraithPos = freeSpotAround(play, centre, spec.offset ? 2.6 : 2.3, mark.yaw, []) ?? centre.clone().add(new THREE.Vector3(Math.sin(mark.yaw) * 2.3, 0, Math.cos(mark.yaw) * 2.3));
  if (partner && !existing.has(spec.partner!)) { play.scene.add(partner.root); partner.placeAt(centre, yawToward(centre, wraithPos)); }
  const taken = [centre, wraithPos];
  for (const x of spec.extras ?? []) {
    const n = npcs.get(x)!;
    if (existing.has(x)) continue;
    const side = yawToward(centre, wraithPos) + Math.PI / 2;
    const p = freeSpotAround(play, centre, 1.15, side, taken) ?? centre.clone().add(new THREE.Vector3(Math.sin(side) * 1.15, 0, Math.cos(side) * 1.15));
    taken.push(p);
    play.scene.add(n.root);
    n.placeAt(p, yawToward(p, wraithPos));
  }
  play.controller.teleport(wraithPos.clone().add(new THREE.Vector3(0, 0.02, 0)), yawToward(wraithPos, centre));
  play.rig.snapTo(play.controller.pos, yawToward(wraithPos, centre));
  const offView = play.addViewHook((dt) => { for (const n of loaded) n.update(dt); });
  return {
    npcs, partner, wraithPos, owned: loaded.length > 0,
    dispose() { offView(); for (const n of loaded) n.dispose(); }
  };
}
