import { events } from './Events';

// Save state (bible §5.2 and §8.7) — corruption-safe, versioned, migrating.

export type Resolution = 'DELIVER' | 'SURRENDER' | 'SHELTER';
export type ContractId = 'c001' | 'c002' | 'c003' | 'c004' | 'c005';
export type EndingId = 'A' | 'B' | 'C';
export type AbilityId =
  | 'ghost1' | 'ghost2' | 'ghost3'
  | 'mind1' | 'mind2' | 'mind3'
  | 'resonance1' | 'resonance2' | 'resonance3';

export type TestimonyId = 'sera_logs' | 'lucien_ledger' | 'ivo_photos' | 'rusk_order' | 'mara_confession';

export interface SaveState {
  rep: { directorate: number; dominion: number; public: number };
  rel: { sera: number; lucien: number; ivo: number; rusk: number; mara: number; nera: number };
  insight: number;
  resolutions: Partial<Record<ContractId, Resolution>>;
  testimony: TestimonyId[];
  clues: string[];
  unlockedAbilities: AbilityId[];
  seenDialogue: string[];
  endingsSeen: EndingId[];
  shardRevealed: boolean;
  currentContract: ContractId | 'prologue' | 'finale' | 'done' | null;
  flags: Record<string, boolean | number | string>;
  // Metadata
  version: number;
  updatedAt: number;
  playtimeMs: number;
}

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'crownfall.save.v1';
const BACKUP_KEY = 'crownfall.save.v1.bad';

export function freshState(): SaveState {
  return {
    rep: { directorate: 0, dominion: 0, public: 0 },
    rel: { sera: 0, lucien: 0, ivo: 0, rusk: 0, mara: 0, nera: -2 },
    insight: 0,
    resolutions: {},
    testimony: [],
    clues: [],
    unlockedAbilities: ['ghost1', 'mind1', 'resonance1'],
    seenDialogue: [],
    endingsSeen: [],
    shardRevealed: false,
    currentContract: null,
    flags: {},
    version: SAVE_VERSION,
    updatedAt: 0,
    playtimeMs: 0
  };
}

function clamp(n: unknown, lo: number, hi: number, fb: number): number {
  const x = typeof n === 'number' && isFinite(n) ? n : fb;
  return Math.min(hi, Math.max(lo, x));
}

function sanitize(input: Partial<SaveState>): SaveState {
  const fresh = freshState();
  const ok = input && typeof input === 'object' ? input : {};
  const rep = (ok as any).rep ?? {};
  const rel = (ok as any).rel ?? {};
  const out: SaveState = {
    ...fresh,
    rep: {
      directorate: clamp(rep.directorate, -10, 10, 0),
      dominion: clamp(rep.dominion, -10, 10, 0),
      public: clamp(rep.public, -10, 10, 0)
    },
    rel: {
      sera: clamp(rel.sera, -3, 3, 0),
      lucien: clamp(rel.lucien, -3, 3, 0),
      ivo: clamp(rel.ivo, -3, 3, 0),
      rusk: clamp(rel.rusk, -3, 3, 0),
      mara: clamp(rel.mara, -3, 3, 0),
      nera: clamp(rel.nera, -3, 3, -2)
    },
    insight: clamp((ok as any).insight, 0, 20, 0),
    resolutions: sanitizeResolutions((ok as any).resolutions),
    testimony: Array.isArray((ok as any).testimony) ? (ok as any).testimony.filter(isTestimony) : [],
    clues: Array.isArray((ok as any).clues) ? (ok as any).clues.filter((x: unknown) => typeof x === 'string') : [],
    unlockedAbilities: Array.isArray((ok as any).unlockedAbilities)
      ? (ok as any).unlockedAbilities.filter(isAbility)
      : fresh.unlockedAbilities,
    seenDialogue: Array.isArray((ok as any).seenDialogue)
      ? (ok as any).seenDialogue.filter((x: unknown) => typeof x === 'string') : [],
    endingsSeen: Array.isArray((ok as any).endingsSeen)
      ? (ok as any).endingsSeen.filter((x: unknown) => x === 'A' || x === 'B' || x === 'C') : [],
    shardRevealed: !!(ok as any).shardRevealed,
    currentContract: typeof (ok as any).currentContract === 'string'
      ? (ok as any).currentContract : null,
    flags: typeof (ok as any).flags === 'object' && (ok as any).flags !== null
      ? (ok as any).flags : {},
    version: SAVE_VERSION,
    updatedAt: clamp((ok as any).updatedAt, 0, Date.now(), Date.now()),
    playtimeMs: clamp((ok as any).playtimeMs, 0, 1e12, 0)
  };
  return out;
}

function sanitizeResolutions(x: unknown): Partial<Record<ContractId, Resolution>> {
  const out: Partial<Record<ContractId, Resolution>> = {};
  if (typeof x !== 'object' || x === null) return out;
  for (const id of ['c001', 'c002', 'c003', 'c004', 'c005'] as ContractId[]) {
    const v = (x as any)[id];
    if (v === 'DELIVER' || v === 'SURRENDER' || v === 'SHELTER') out[id] = v;
  }
  return out;
}

function isTestimony(x: unknown): x is TestimonyId {
  return x === 'sera_logs' || x === 'lucien_ledger' || x === 'ivo_photos' || x === 'rusk_order' || x === 'mara_confession';
}
function isAbility(x: unknown): x is AbilityId {
  return typeof x === 'string' && /^(ghost|mind|resonance)[123]$/.test(x);
}

// Migrations — add cases as the schema evolves.
export function migrate(raw: any): Partial<SaveState> {
  if (!raw || typeof raw !== 'object') return {};
  let state = raw;
  const v = typeof raw.version === 'number' ? raw.version : 0;
  if (v === 0) {
    // v0 → v1: old demo flags stored on the root; fold them.
    state = { ...raw, version: 1 };
    if (raw.cluesFound && !raw.clues) state.clues = raw.cluesFound;
  }
  // Future: if (state.version === 1) ...
  state.version = SAVE_VERSION;
  return state;
}

export type LoadResult =
  | { ok: true; state: SaveState; migrated: boolean }
  | { ok: false; reason: 'empty' | 'corrupt'; state: SaveState };

export class SaveStore {
  private _state: SaveState = freshState();
  get(): SaveState { return this._state; }
  set(s: SaveState): void { this._state = s; }
  patch(p: Partial<SaveState>): SaveState {
    this._state = sanitize({ ...this._state, ...p });
    return this._state;
  }

  write(storage: Storage = localStorage): boolean {
    try {
      this._state.updatedAt = Date.now();
      const s = JSON.stringify(this._state);
      storage.setItem(SAVE_KEY, s);
      events.emit('save:write', { key: SAVE_KEY });
      return true;
    } catch { return false; }
  }

  read(storage: Storage = localStorage): LoadResult {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) {
      events.emit('save:read', { key: SAVE_KEY, found: false });
      this._state = freshState();
      return { ok: false, reason: 'empty', state: this._state };
    }
    try {
      const parsed = JSON.parse(raw);
      const migrated = parsed?.version !== SAVE_VERSION;
      const stepped = migrate(parsed);
      this._state = sanitize(stepped);
      events.emit('save:read', { key: SAVE_KEY, found: true });
      return { ok: true, state: this._state, migrated };
    } catch {
      // Corruption: back the bad file up and start fresh.
      try { storage.setItem(BACKUP_KEY, raw); } catch { /* ignore */ }
      storage.removeItem(SAVE_KEY);
      this._state = freshState();
      events.emit('save:read', { key: SAVE_KEY, found: false });
      events.emit('notice', { text: 'A damaged save was moved aside. Starting fresh.', ms: 6000 });
      return { ok: false, reason: 'corrupt', state: this._state };
    }
  }

  // Test-only helpers (behind dev hooks)
  reset(storage: Storage = localStorage): void {
    this._state = freshState();
    try { storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }
}

export const saves = new SaveStore();
