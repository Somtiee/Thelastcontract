// Re-sync after a defeat resumes at the step after the last checkpoint and starts it again. It used to rewind to the
// completed checkpoint step without starting it, which hung the contract when that step was a briefing or a fight.
import { describe, it, expect, vi } from 'vitest';
import { MissionRunner, type Contract } from '../../src/narrative/Missions';

const V = (x: number, z: number) => ({ pos: { x, y: 0, z }, yaw: 0 }) as any;

function runner() {
  const fights: string[] = [];
  let pos = { x: 0, y: 0, z: 0 };
  const pending: Array<(win: boolean) => void> = [];
  const host = {
    playerPos: () => pos,
    points: { a: V(0, 0), arena1: V(0, 20), arena2: V(0, 40) } as any,
    startEncounter: (id: string) => { fights.push(id); return new Promise<boolean>(r => pending.push(r)); }
  };
  const m = new MissionRunner(host);
  return { m, fights, pending, move: (z: number) => { pos = { x: 0, y: 0, z }; } };
}

const contract: Contract = {
  id: 'cx', title: 'Test', district: 'old-veyra',
  steps: [
    { id: 'briefing', kind: 'cutscene', objective: 'Brief', checkpoint: true },
    { id: 'walk', kind: 'goto', objective: 'Walk', marker: 'arena1' },
    { id: 'fight1', kind: 'encounter', objective: 'Fight 1', encounter: 'e1', marker: 'arena1', checkpoint: true },
    { id: 'fight2', kind: 'encounter', objective: 'Fight 2', encounter: 'e2', marker: 'arena2' },
    { id: 'end', kind: 'goto', objective: 'End', marker: 'a' }
  ]
} as any;

describe('checkpoint re-sync', () => {
  it('a defeat after a briefing resumes at the next step, not the finished briefing', async () => {
    vi.useFakeTimers();
    const { m } = runner();
    m.begin(contract);
    await vi.advanceTimersByTimeAsync(2000);            // the briefing cutscene completes
    expect(m.current()?.id).toBe('walk');
    const marker = m.restartCheckpoint();
    expect(m.current()?.id).toBe('walk');
    expect(marker).toBeNull();                          // the briefing has no marker: respawn at the district spawn
    vi.useRealTimers();
  });

  it('a defeat in the second fight restarts the second fight, at the first fight’s marker', async () => {
    vi.useFakeTimers();
    const { m, fights, pending, move } = runner();
    m.begin(contract);
    await vi.advanceTimersByTimeAsync(2000);
    move(20); m.tick();                                 // reach arena1: fight 1 starts
    expect(fights).toEqual(['e1']);
    pending.shift()!(true); await vi.advanceTimersByTimeAsync(0);
    expect(m.current()?.id).toBe('fight2');
    expect(fights).toEqual(['e1', 'e2']);
    pending.shift()!(false);                            // the player is defeated in fight 2 (the session stops it)
    const marker = m.restartCheckpoint();
    expect(marker).toBe('arena1');
    expect(m.current()?.id).toBe('fight2');
    expect(fights).toEqual(['e1', 'e2', 'e2']);         // fight 2 starts again
    pending.shift()!(true); await vi.advanceTimersByTimeAsync(0);
    expect(m.current()?.id).toBe('end');
    vi.useRealTimers();
  });
});
