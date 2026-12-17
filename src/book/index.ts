// Entry point of the lazy book chunk. main.ts reaches this only through import('./book'), when the Archives open.

import { Reader } from './Reader';
import { narrative } from '../narrative/Store';
import { saves, SAVE_KEY } from '../core/Save';
import { events } from '../core/Events';

let current: Reader | null = null;

export async function openArchives(opts: { onClose(): void; onPlay(): void }): Promise<Reader> {
  current?.destroy();
  // Seals follow the saved campaign. If nothing has been loaded or played this session, read the save (as Continue
  // would) so a finished game's unlocks still apply after a reload. A fresh store with no save stays fresh.
  if (saves.get().updatedAt === 0 && localStorage.getItem(SAVE_KEY)) saves.read();
  const reader = new Reader({
    progress: { contractComplete: id => narrative.contractComplete(id), state: () => narrative.state() },
    onClose: () => { closeArchives(); opts.onClose(); },
    onPlay: () => { closeArchives(); opts.onPlay(); }
  });
  current = reader;
  await reader.mount();
  events.emit('ui:screen', { screen: 'archives', open: true });
  return reader;
}

export function closeArchives(): void {
  if (!current) return;
  current.destroy();
  current = null;
  events.emit('ui:screen', { screen: 'archives', open: false });
}
