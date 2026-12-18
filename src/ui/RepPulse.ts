// Rep-change pulse (Prompt 09): a top-of-screen toast that fires on `rep:change`. One line per change, colour
// by faction, upward arrow for positive deltas, downward for negative.

import { events } from '../core/Events';
import { toast } from './kit';

const LABEL: Record<string, string> = { directorate: 'DIRECTORATE', dominion: 'DOMINION', public: 'VEYRA' };
const COLOUR: Record<string, string> = { directorate: '#7FD8FF', dominion: '#FF3D8B', public: '#FFB547' };

export function installRepPulse(): () => void {
  return events.on('rep:change', ({ faction, delta }) => {
    if (delta === 0) return;
    const arrow = delta > 0 ? '▲' : '▼';
    const text = `${LABEL[faction] ?? faction} ${arrow}`;
    toast(text, { color: COLOUR[faction], dir: delta > 0 ? 'up' : 'down', ms: 1600 });
  });
}
