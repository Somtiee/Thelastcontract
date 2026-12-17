import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SaveStore, freshState, SAVE_KEY, migrate } from '../../src/core/Save';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear() { m.clear(); },
    getItem(k: string) { return m.get(k) ?? null; },
    key(i: number) { return Array.from(m.keys())[i] ?? null; },
    removeItem(k: string) { m.delete(k); },
    setItem(k: string, v: string) { m.set(k, v); }
  };
}

describe('SaveStore', () => {
  let storage: Storage;
  let store: SaveStore;

  beforeEach(() => {
    storage = memStorage();
    store = new SaveStore();
  });

  it('starts fresh when storage is empty', () => {
    const r = store.read(storage);
    expect(r.ok).toBe(false);
    expect(r.state.rep.public).toBe(0);
    expect(r.state.rel.nera).toBe(-2);
  });

  it('round-trips a save through storage', () => {
    store.patch({ rep: { directorate: 3, dominion: -1, public: 2 } });
    expect(store.write(storage)).toBe(true);
    const s2 = new SaveStore();
    const r = s2.read(storage);
    expect(r.ok).toBe(true);
    expect(r.state.rep).toEqual({ directorate: 3, dominion: -1, public: 2 });
  });

  it('migrates a fake v0 save', () => {
    storage.setItem(SAVE_KEY, JSON.stringify({
      // v0 — no version field, old key cluesFound
      cluesFound: ['clue-01-glyph', 'clue-02-plaque'],
      rep: { directorate: 1, dominion: 0, public: 1 },
      rel: { nera: -1 }
    }));
    const r = store.read(storage);
    expect(r.ok).toBe(true);
    expect(r.state.clues).toContain('clue-01-glyph');
    expect(r.state.version).toBe(1);
  });

  it('recovers from a corrupt save and backs it up', () => {
    storage.setItem(SAVE_KEY, '{not json');
    const r = store.read(storage);
    expect(r.ok).toBe(false);
    expect((r as any).reason).toBe('corrupt');
    expect(storage.getItem('crownfall.save.v1.bad')).not.toBeNull();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    // Fresh state is in memory.
    expect(r.state.rel.nera).toBe(-2);
  });

  it('clamps out-of-range values on load', () => {
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, rep: { public: 9999 }, rel: { nera: 99 } }));
    const r = store.read(storage);
    expect(r.ok).toBe(true);
    expect(r.state.rep.public).toBeLessThanOrEqual(10);
    expect(r.state.rel.nera).toBeLessThanOrEqual(3);
  });
});
