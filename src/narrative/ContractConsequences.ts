// Prompt 08: immediate per-contract consequences, keyed through 05 world anchors. Prompt 09 absorbs this into
// the general district-state applier; keeping everything in one function here means that port is a one-shot
// paste, not a rewrite.
//
// The function only fires diegetic signals on the event bus (`world:apply`, `broadcast:message`) that the
// Hollow List / world dressing already listen for. It never touches geometry directly.

import { events } from '../core/Events';
import { narrative } from './Store';
import type { ContractId, Resolution } from '../core/Save';

export interface AppliedConsequence {
  id: ContractId;
  resolution: Resolution;
  effects: string[]; // diegetic summary lines shown on the resolution card
}

export function applyContractConsequences(id: ContractId): AppliedConsequence {
  const res = narrative.state().resolutions[id] ?? 'DELIVER';
  const effects: string[] = [];

  switch (id) {
    case 'c001': {
      if (res === 'DELIVER') {
        events.emit('world:apply', { contract: 'c001', change: 'records.lamps.off' });
        effects.push('The Civic Records Hall goes dark. The lamps do not come back.');
      } else if (res === 'SHELTER') {
        events.emit('world:apply', { contract: 'c001', change: 'tenants.checkpoints' });
        effects.push('Tenant checkpoints appear at the Records Hall. They nod when you pass.');
      } else {
        events.emit('world:apply', { contract: 'c001', change: 'lanterns.lit' });
        effects.push('A row of oil lanterns is set out along the hall. Someone has decided to stay.');
      }
      break;
    }
    case 'c002': {
      if (res === 'DELIVER') {
        events.emit('world:apply', { contract: 'c002', change: 'ledger.directorate' });
        effects.push('The Horizon ledger is read on Directorate frequencies by evening.');
      } else if (res === 'SHELTER') {
        events.emit('world:apply', { contract: 'c002', change: 'ledger.shelter' });
        effects.push('The Underline moves. Lucien is not where he was.');
      } else {
        // ACCEPT HIS HAND reads as SURRENDER internally.
        events.emit('world:apply', { contract: 'c002', change: 'dominion.rising' });
        effects.push("Red paint goes up over Warden posters. Lucien's people know.");
      }
      break;
    }
    case 'c003': {
      if (res === 'SHELTER') {
        events.emit('world:apply', { contract: 'c003', change: 'ivo.posters' });
        effects.push("Ivo's posters appear along the river by morning. 'IT WAS NEVER YOU.'");
      } else if (res === 'DELIVER') {
        events.emit('world:apply', { contract: 'c003', change: 'ivo.silenced' });
        effects.push('The printworks goes quiet. The night paper does not run.');
      } else {
        events.emit('world:apply', { contract: 'c003', change: 'ivo.underline' });
        effects.push('Ivo is lost to the Underline. A page keeps running, uncredited.');
      }
      break;
    }
    case 'c004': {
      if (res === 'DELIVER') {
        events.emit('world:apply', { contract: 'c004', change: 'rusk.resigns' });
        events.emit('broadcast:message', { source: 'directorate', text: 'Director Rusk resigns. Succession is effective immediately.' });
        effects.push('By the next broadcast, Rusk has resigned. Her desk is already someone else\u2019s.');
      } else if (res === 'SHELTER') {
        events.emit('world:apply', { contract: 'c004', change: 'rusk.whistleblower' });
        effects.push('A sealed packet leaves the Ministry. It will surface somewhere less tidy.');
      } else {
        events.emit('world:apply', { contract: 'c004', change: 'rusk.compromised' });
        effects.push('Rusk keeps her chair. For now.');
      }
      break;
    }
    case 'c005': {
      // Mara arc: regardless of outcome, the shard reveal was already set by the dialogue effect.
      if (res === 'SHELTER') {
        events.emit('world:apply', { contract: 'c005', change: 'mara.harbored' });
        effects.push('Mara goes dark. The harness is yours to keep, not to wear.');
      } else if (res === 'DELIVER') {
        events.emit('world:apply', { contract: 'c005', change: 'mara.directorate' });
        effects.push('The Directorate has its turncoat. They will parade her.');
      } else {
        events.emit('world:apply', { contract: 'c005', change: 'mara.standdown' });
        effects.push('Mara stands down. The harness stays where she set it.');
      }
      break;
    }
  }

  // The Hollow List panel re-reads from the store on this event.
  events.emit('contract:consequences', { id });
  return { id, resolution: res, effects };
}
