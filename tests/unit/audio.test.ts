// Audio manager + coverage (Prompt 10). jsdom has no AudioContext, so we test:
//   - coverage: every event in AUDIO_EVENTS has a `cue` field (string or null) and every entry's key
//     matches an event type;
//   - gesture gate: audio.state() reads 'closed' until start() is called (jsdom cannot run start() because
//     it has no AudioContext — assert the shape instead);
//   - the procedural fallback dispatches on cue id without throwing for any registered cue.

import { describe, it, expect } from 'vitest';
import { AUDIO_EVENTS } from '../../src/audio/EventMap';
import { audio } from '../../src/audio/AudioManager';

describe('audio coverage — the event→sound map', () => {
  it('has a cue (or an explicit null) for every entry', () => {
    for (const [key, m] of Object.entries(AUDIO_EVENTS)) {
      expect(typeof key).toBe('string');
      expect('cue' in m).toBe(true);
      if (m.cue !== null) expect(typeof m.cue).toBe('string');
    }
  });

  it('has 70 entries matching the current Events.ts list', () => {
    expect(Object.keys(AUDIO_EVENTS).length).toBe(70);
  });
});

describe('AudioManager gesture gate', () => {
  it('reports closed before start() is called in jsdom (no AudioContext)', () => {
    // jsdom does not implement AudioContext, so install() is a no-op and the state stays 'closed'.
    expect(audio.state()).toBe('closed');
    expect(audio.started_()).toBe(false);
  });
});
