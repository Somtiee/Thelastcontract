// Prompt 09: the general district-state applier (bible §8.6). A pure function from SaveState to the
// settings the world's StateAnchors expose. The applier absorbs Prompt 08's applyContractConsequences
// (that function stays as a thin forwarder for backwards-compat with the campaign bot test); the dressing
// strings it emitted are kept so existing listeners and tests still work.

import type { SaveState } from '../core/Save';
import type { StateAnchors } from '../world/StateAnchors';
import type { DistrictId } from '../world/DistrictLoader';
import { events } from '../core/Events';

export interface DistrictView {
  // Old Veyra
  lampsOn: boolean;
  lanternHex: number;              // amber by default, red under Dominion, cyan under Public
  posters: 'ivo' | 'wanted' | 'propaganda';
  // Glass District / Spire broadcast screens
  broadcast: 'propaganda' | 'rusk_resigns' | 'lucien_address' | 'ivo_broadcast';
  // Patrol density is set by Directorate rep.
  patrolDensity: 0 | 1 | 2;
}

const LANTERN_AMBER = 0xFFB547;
const LANTERN_RED   = 0xFF3D4A;
const LANTERN_CYAN  = 0x7FD8FF;

/** Pure: given a save, say what the world should look like. Unit-tested in isolation. */
export function viewFor(s: SaveState): DistrictView {
  const res = s.resolutions;
  // Lights (C001): Shelter keeps them on; Deliver turns the hall dark; Surrender leaves lanterns lit.
  const lampsOn = res['c001'] !== 'DELIVER';

  // Lantern colour: Dominion rep ≥ 3 or C001 Surrender spreads the red; Public ≥ 4 goes cyan; else amber.
  let lanternHex = LANTERN_AMBER;
  if (s.rep.dominion >= 3 || res['c001'] === 'SURRENDER') lanternHex = LANTERN_RED;
  else if (s.rep.public >= 4) lanternHex = LANTERN_CYAN;

  // Posters: C003 Shelter prints Ivo's broadsheet; C003 Deliver/Surrender posts Wraith-wanted bills; else
  // the Directorate's own.
  let posters: DistrictView['posters'] = 'propaganda';
  if (res['c003'] === 'SHELTER') posters = 'ivo';
  else if (res['c003'] === 'DELIVER' || res['c003'] === 'SURRENDER') posters = 'wanted';

  // Broadcast priority: Ivo broadcast (C003 SHELTER) beats Rusk resigns (C004 DELIVER) beats Lucien
  // address (C002 SURRENDER / ACCEPT). Default: the Directorate's propaganda loop.
  let broadcast: DistrictView['broadcast'] = 'propaganda';
  if (res['c003'] === 'SHELTER') broadcast = 'ivo_broadcast';
  else if (res['c004'] === 'DELIVER') broadcast = 'rusk_resigns';
  else if (res['c002'] === 'SURRENDER') broadcast = 'lucien_address';

  // Patrol density by Directorate rep. −10..10 → 0 | 1 | 2.
  const patrolDensity: 0 | 1 | 2 = s.rep.directorate >= 3 ? 2 : s.rep.directorate <= -3 ? 0 : 1;

  return { lampsOn, lanternHex, posters, broadcast, patrolDensity };
}

/** Apply a view to a district's anchors. Only toggles what differs from the anchor's current state. */
export function applyView(v: DistrictView, a: StateAnchors): void {
  if (a.state.lampsOn !== v.lampsOn) a.setLamps(v.lampsOn);
  if (a.state.lanternHex !== v.lanternHex) a.setLanternHex(v.lanternHex);
  if (a.state.posters !== v.posters) a.setPostersVariant(v.posters);
  if (a.state.broadcast !== v.broadcast) a.setBroadcast(v.broadcast);
  if (a.state.patrolDensity !== v.patrolDensity) a.setPatrolDensity(v.patrolDensity);
}

/** Install a subscriber: whenever narrative state changes, re-apply the current view to the given anchors.
 * Returns an unsubscribe function. */
export function wireAnchors(a: StateAnchors, getState: () => SaveState, _district: DistrictId): () => void {
  const apply = () => applyView(viewFor(getState()), a);
  apply();
  const offs = [
    events.on('contract:resolved', apply),
    events.on('contract:consequences', apply),
    events.on('rep:change', apply),
    events.on('world:apply', apply)
  ];
  return () => { for (const o of offs) o(); };
}
