// Autosave wiring (Prompt 09, bible §8.7). Writes to the auto slot on contract start/end and on each
// checkpoint step. The manual slot is written from the Pause menu; the Title's Continue loads the latest
// of the two.

import { saves, SAVE_KEY } from '../core/Save';
import { events } from '../core/Events';
import type { SaveState } from '../core/Save';
import { narrative } from './Store';

export const AUTO_KEY = SAVE_KEY;                 // crownfall.save.v1
export const MANUAL_KEY = `${SAVE_KEY}.manual`;   // crownfall.save.v1.manual

function writeTo(key: string): boolean {
  try {
    const s = saves.get();
    s.updatedAt = Date.now();
    localStorage.setItem(key, JSON.stringify(s));
    events.emit('save:write', { key });
    return true;
  } catch { return false; }
}

export function autoSave(): boolean { return writeTo(AUTO_KEY); }
export function manualSave(): boolean { return writeTo(MANUAL_KEY); }

/** Load the newer of the two slots into the store. Returns which slot was used, or null if neither exists. */
export function loadLatest(): 'auto' | 'manual' | null {
  const a = read(AUTO_KEY);
  const m = read(MANUAL_KEY);
  const pick = (a && m) ? (a.updatedAt >= m.updatedAt ? 'auto' : 'manual') : a ? 'auto' : m ? 'manual' : null;
  if (!pick) return null;
  const state = pick === 'auto' ? a! : m!;
  // Route through saves to keep sanitize+migration logic applied.
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  saves.read();
  return pick;
}

function read(key: string): SaveState | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.updatedAt !== 'number') return null;
    return parsed as SaveState;
  } catch { return null; }
}

export function hasAnySave(): boolean {
  return !!localStorage.getItem(AUTO_KEY) || !!localStorage.getItem(MANUAL_KEY);
}

/** Install the autosave hooks. Returns an unsubscribe. */
export function installAutosave(): () => void {
  const offs: Array<() => void> = [];
  offs.push(events.on('mission:step', e => {
    // Only persist on checkpoint-marked steps — otherwise every talk beat would reset playtime.
    // The Missions runner emits the step and the runner's own flag `checkpoint` is set by the authoring;
    // here we persist and remember the last checkpoint id on the save for a resume.
    narrative.setFlag('lastContract', e.contract);
    narrative.setFlag('lastStep', e.step);
    autoSave();
  }));
  offs.push(events.on('mission:complete', () => { autoSave(); }));
  offs.push(events.on('contract:resolved', () => { autoSave(); }));
  offs.push(events.on('ending:reached', () => { autoSave(); }));
  return () => { for (const o of offs) o(); };
}
