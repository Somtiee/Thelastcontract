// The dialogue condition / effect language (Prompt 07). Import-free on purpose: the runtime runner and
// tools/dialogue-lint.mjs (which loads this file with Node's type stripping) share one grammar, so the lint can never
// accept a line the game cannot run.
//
// CONDITIONS (all strings in a list must hold; inside one string, ' | ' means OR; a leading '!' negates a term)
//   rep.<directorate|dominion|public> <op> <n>     op: >= <= > < == !=
//   rel.<sera|lucien|ivo|rusk|mara|nera> <op> <n>
//   testimony <op> <n>        number of Testimonies held        testimony:<id>      holds that Testimony
//   shelters <op> <n>         SHELTER resolutions so far        clue:<clue.NN>      clue found
//   ability:<id>              ability owned                     insight:<clue.NN>   ✦ available (MIND II or the clue)
//   flag:<key>[=<value>]      flag truthy / equal               resolved:<cNNN>[=<RES>]
//   state:<person>=<sheltered|custody|dominion|open>            free:<person>       not in Directorate custody
//   shard                     the Shard is revealed             seen:<file>.<node>  that line was shown before
//
// EFFECTS (store reducers only)
//   rep.<faction>+N | -N     rel.<key>+N | -N     insight+N     testimony:<id>     clue:<clue.NN>
//   resolve:<cNNN>=<DELIVER|SURRENDER|SHELTER>     flag:<key>[=<value>]     shard

export const FACTIONS = ['directorate', 'dominion', 'public'] as const;
export const RELS = ['sera', 'lucien', 'ivo', 'rusk', 'mara', 'nera'] as const;
export const TESTIMONIES = ['sera_logs', 'lucien_ledger', 'ivo_photos', 'rusk_order', 'mara_confession'] as const;
export const ABILITIES = ['ghost1', 'ghost2', 'ghost3', 'mind1', 'mind2', 'mind3', 'resonance1', 'resonance2', 'resonance3'] as const;
export const CONTRACTS = ['c001', 'c002', 'c003', 'c004', 'c005'] as const;
export const RESOLUTIONS = ['DELIVER', 'SURRENDER', 'SHELTER'] as const;
/** Each contract person and the contract that decides where they end up (bible §6.4 cast-state rule). */
export const PEOPLE: Record<string, string> = { sera: 'c001', lucien: 'c002', ivo: 'c003', rusk: 'c004', mara: 'c005' };
export const PERSON_STATES = ['sheltered', 'custody', 'dominion', 'open'] as const;

export interface DslContext {
  rep: Record<string, number>;
  rel: Record<string, number>;
  testimony: readonly string[];
  clues: readonly string[];
  abilities: readonly string[];
  flags: Record<string, boolean | number | string>;
  resolutions: Record<string, string | undefined>;
  shardRevealed: boolean;
  seen: readonly string[];
}

export type Effect =
  | { kind: 'rep'; key: string; delta: number }
  | { kind: 'rel'; key: string; delta: number }
  | { kind: 'insight'; delta: number }
  | { kind: 'testimony'; id: string }
  | { kind: 'clue'; id: string }
  | { kind: 'resolve'; contract: string; resolution: string }
  | { kind: 'flag'; key: string; value: boolean | number | string }
  | { kind: 'shard' };

type Term = (ctx: DslContext, insight: (clues: string[]) => boolean) => boolean;

const OP = '(>=|<=|==|!=|>|<)';
const cmp = (a: number, op: string, b: number): boolean =>
  op === '>=' ? a >= b : op === '<=' ? a <= b : op === '>' ? a > b : op === '<' ? a < b : op === '==' ? a === b : a !== b;
const oneOf = (list: readonly string[], v: string, what: string): string | null => list.includes(v) ? null : `unknown ${what} '${v}'`;

function literal(v: string): boolean | number | string {
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return +v;
  return v;
}

export function personState(ctx: DslContext, person: string): string {
  const r = ctx.resolutions[PEOPLE[person] ?? ''];
  return r === 'SHELTER' ? 'sheltered' : r === 'DELIVER' ? 'custody' : r === 'SURRENDER' ? 'dominion' : 'open';
}

/** Parse one term (no OR, may start with '!'). Returns the evaluator or an error message. */
function term(src: string): Term | string {
  let s = src.trim();
  let neg = false;
  if (s.startsWith('!')) { neg = true; s = s.slice(1).trim(); }
  const wrap = (t: Term): Term => neg ? (c, i) => !t(c, i) : t;
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^rep\\.(\\w+)\\s*${OP}\\s*(-?\\d+)$`).exec(s))) {
    const e = oneOf(FACTIONS, m[1]!, 'faction'); if (e) return e;
    const [k, op, n] = [m[1]!, m[2]!, +m[3]!];
    return wrap(c => cmp(c.rep[k] ?? 0, op, n));
  }
  if ((m = new RegExp(`^rel\\.(\\w+)\\s*${OP}\\s*(-?\\d+)$`).exec(s))) {
    const e = oneOf(RELS, m[1]!, 'relationship'); if (e) return e;
    const [k, op, n] = [m[1]!, m[2]!, +m[3]!];
    return wrap(c => cmp(c.rel[k] ?? 0, op, n));
  }
  if ((m = new RegExp(`^testimony\\s*${OP}\\s*(\\d+)$`).exec(s))) { const [op, n] = [m[1]!, +m[2]!]; return wrap(c => cmp(c.testimony.length, op, n)); }
  if ((m = new RegExp(`^shelters\\s*${OP}\\s*(\\d+)$`).exec(s))) {
    const [op, n] = [m[1]!, +m[2]!];
    return wrap(c => cmp(CONTRACTS.filter(id => c.resolutions[id] === 'SHELTER').length, op, n));
  }
  if ((m = /^testimony:(\w+)$/.exec(s))) { const e = oneOf(TESTIMONIES, m[1]!, 'testimony'); if (e) return e; const id = m[1]!; return wrap(c => c.testimony.includes(id)); }
  if ((m = /^clue:(clue\.\d\d)$/.exec(s))) { const id = m[1]!; return wrap(c => c.clues.includes(id)); }
  if ((m = /^ability:(\w+)$/.exec(s))) { const e = oneOf(ABILITIES, m[1]!, 'ability'); if (e) return e; const id = m[1]!; return wrap(c => c.abilities.includes(id)); }
  if ((m = /^insight:((?:clue\.\d\d)(?:,clue\.\d\d)*)$/.exec(s))) { const ids = m[1]!.split(','); return wrap((_c, i) => i(ids)); }
  if ((m = /^flag:([\w.-]+)(?:=(.+))?$/.exec(s))) {
    const k = m[1]!; const v = m[2] === undefined ? undefined : literal(m[2]);
    return wrap(c => v === undefined ? !!c.flags[k] : c.flags[k] === v);
  }
  if ((m = /^resolved:(\w+)(?:=(\w+))?$/.exec(s))) {
    const e = oneOf(CONTRACTS, m[1]!, 'contract') ?? (m[2] ? oneOf(RESOLUTIONS, m[2], 'resolution') : null); if (e) return e;
    const [id, r] = [m[1]!, m[2]];
    return wrap(c => r ? c.resolutions[id] === r : c.resolutions[id] !== undefined);
  }
  if ((m = /^state:(\w+)=(\w+)$/.exec(s))) {
    const e = oneOf(Object.keys(PEOPLE), m[1]!, 'person') ?? oneOf(PERSON_STATES, m[2]!, 'person state'); if (e) return e;
    const [p, st] = [m[1]!, m[2]!];
    return wrap(c => personState(c, p) === st);
  }
  if ((m = /^free:(\w+)$/.exec(s))) { const e = oneOf(Object.keys(PEOPLE), m[1]!, 'person'); if (e) return e; const p = m[1]!; return wrap(c => personState(c, p) !== 'custody'); }
  if (s === 'shard') return wrap(c => c.shardRevealed);
  if ((m = /^seen:([\w-]+\.[\w-]+)$/.exec(s))) { const id = m[1]!; return wrap(c => c.seen.includes(id)); }
  return `cannot read condition '${src.trim()}'`;
}

export interface ParsedCondition { test: (ctx: DslContext, insight: (clues: string[]) => boolean) => boolean; clues: string[]; insightClues: string[] }

/** Parse one condition string (terms joined by ' | '). */
export function parseCondition(src: string): ParsedCondition | { error: string } {
  const terms: Term[] = [];
  for (const part of src.split('|')) {
    const t = term(part);
    if (typeof t === 'string') return { error: t };
    terms.push(t);
  }
  const clues = [...src.matchAll(/clue\.\d\d/g)].map(m => m[0]);
  const insightClues = [...src.matchAll(/insight:([\w.,]+)/g)].flatMap(m => m[1]!.split(','));
  return { test: (c, i) => terms.some(t => t(c, i)), clues, insightClues };
}

export function parseEffect(src: string): Effect | { error: string } {
  const s = src.trim();
  let m: RegExpExecArray | null;
  if ((m = /^rep\.(\w+)([+-]\d+)$/.exec(s))) { const e = oneOf(FACTIONS, m[1]!, 'faction'); return e ? { error: e } : { kind: 'rep', key: m[1]!, delta: +m[2]! }; }
  if ((m = /^rel\.(\w+)([+-]\d+)$/.exec(s))) { const e = oneOf(RELS, m[1]!, 'relationship'); return e ? { error: e } : { kind: 'rel', key: m[1]!, delta: +m[2]! }; }
  if ((m = /^insight([+-]\d+)$/.exec(s))) return { kind: 'insight', delta: +m[1]! };
  if ((m = /^testimony:(\w+)$/.exec(s))) { const e = oneOf(TESTIMONIES, m[1]!, 'testimony'); return e ? { error: e } : { kind: 'testimony', id: m[1]! }; }
  if ((m = /^clue:(clue\.\d\d)$/.exec(s))) return { kind: 'clue', id: m[1]! };
  if ((m = /^resolve:(\w+)=(\w+)$/.exec(s))) {
    const e = oneOf(CONTRACTS, m[1]!, 'contract') ?? oneOf(RESOLUTIONS, m[2]!, 'resolution');
    return e ? { error: e } : { kind: 'resolve', contract: m[1]!, resolution: m[2]! };
  }
  if ((m = /^flag:([\w.-]+)(?:=(.+))?$/.exec(s))) return { kind: 'flag', key: m[1]!, value: m[2] === undefined ? true : literal(m[2]) };
  if (s === 'shard') return { kind: 'shard' };
  return { error: `cannot read effect '${s}'` };
}
