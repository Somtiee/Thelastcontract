# HANDOFF — Prompt 08 → Prompt 09

## Built in Prompt 08

Contracts C001–C005 are authored as playable step graphs in
`src/content/contracts.json`, using the step kinds from Prompt 06, the world-point
ids from Prompt 05, and the dialogue ids from Prompt 07. The `ContractStep` type
in `src/content/types.ts` was extended with the optional fields authors need
(`encounter`, `count`, `onEnter`, `onComplete`).

New encounters are registered in `src/player/Play.ts`:

- `c001.hall.fight` — flooded Records Hall (Warden drones + one frame).
- `c002.pump.ambush` — canal-pump Hound ambush (drops the Horizon serial clue).
- `c002.escape` — escape fight on DELIVER.
- `c003.memorial.3way` — Wardens and Hounds both arrive at the memorial.
- `c004.atrium.fight` — the Resonance route if Ghost goes loud.
- `c004.ghost.fallback` — the Ghost route's quiet fallback.
- `c005.deck.duel` — Mara on the landing deck.

### Mara's duel

`src/combat/Enemy.ts` now knows the `mara-duel` kind (12 HP, faction `duel`).
The mesh carries a visible `harness-field` sphere and a `harness-rim` torus
around her body — every strike routes through the shell:

- `hurt()` for `mara-duel` emits `duel:hit {target: 'field', damage, hp, max}`
  instead of `hit:land`, so VFX and audio key off the shell.
- At HP ≤ 50 % she emits `duel:yield` and `enemy:defeated` instead of dying.
- Bible §5.8 passes the unit test `tests/unit/mara-duel.test.ts`.

### Resolution screen

`src/ui/resolution/ResolutionScreen.ts` + `resolution.css` draw a dossier card
with an animated stamp (`DELIVERED` / `SURRENDERED` / `SHELTERED`, or the C002
custom label `ACCEPT HIS HAND`). Keys: Space / Enter / E / click dismisses.
`inkWipe(label, ms)` runs the paper-wipe transition into the next briefing.
Both honour `prefers-reduced-motion`.

### Contract director + consequences

`src/narrative/ContractDirector.ts` listens for `contract:resolved`, runs
`applyContractConsequences(id)` from `src/narrative/ContractConsequences.ts`,
mounts the resolution card, awaits an ink-wipe, and starts the next contract
through `Play.beginContract`. The director is wired in `src/main.ts` right
after `Play.create`.

`applyContractConsequences(id)` fires diegetic events on the bus
(`world:apply` and `broadcast:message`) and returns the summary lines the card
shows. **Prompt 09 absorbs this one function into the general district-state
applier**: keep the switch intact and generalise it in place.

The Hollow List panel now live-refreshes on `contract:resolved` and
`contract:consequences` so the stamp and diegetic lines update the moment a
contract closes, even if the panel is open.

### New event types (`src/core/Events.ts`)

```
'duel:hit'          { target: 'field'; damage: number; hp: number; max: number }
'duel:yield'        { at: [x, y, z] }
'contract:consequences' { id: string }
'world:apply'       { contract: string; change: string }
'broadcast:message' { source: 'directorate'|'dominion'|'public'|'hollow'; text: string }
```

## What passes

- `npm run verify` — green (typecheck, canon-check, dialogue-lint, book:words,
  all vitest, build, budget, secrets, urls).
- `tests/unit/campaign.test.ts` — four policies (all-DELIVER / all-SURRENDER /
  all-SHELTER / mixed) run through the consequences layer and the end state
  differs per policy; order `resolved → consequences` is asserted.
- `tests/unit/mara-duel.test.ts` — three cases: harness-field mesh is built,
  damage routes through `duel:hit` (never `hit:land`), yields at exactly 50 %.
- Build size: `dist` 3.95 MiB in 65 files, entry 38 KB gz — within budget.

## What is deferred to Prompt 09

- The general **district-state applier**: generalise
  `applyContractConsequences` into a state machine keyed by contract-resolution
  tuples. The current function already emits the exact `world:apply` strings
  Prompt 09 should consume — do not change them, just subscribe.
- **Save integration**: the resolution flow writes through the narrative store
  (which Prompt 06 hooked to `saves.patch`), but a fresh boot that lands in the
  middle of a contract is Prompt 09's problem.
- **Finale / C006**, **endings**, **audio** — out of scope by the prompt rules.
- **Real-input Playwright run** (Prologue + C001) and timing log for C001 /
  C003 — the scripted Playwright spec is pending; the unit-level campaign bot
  covers the store contract.
- **Build-specific route dispatch** (C001 talk vs Echo; C003 glide shortcut;
  C004 Ghost vs Resonance) — encounter slots and world points exist; the branch
  logic in MissionRunner is still a straight line. Prompt 09 picks that up with
  the state applier.

## Expected inputs for Prompt 09

- A fresh branch already on `claude/sharp-faraday-zdmre5`.
- These functions are the integration points: `applyContractConsequences(id)`,
  the `world:apply` event, the `contract:consequences` event, and
  `narrative.state().resolutions`.
- Hollow List subscribes to both `contract:resolved` and `contract:consequences`;
  keep both as refresh triggers.
- `ContractDirector` is self-contained — if Prompt 09 wants to interpose the
  state applier, listen on `contract:consequences` after the director's own
  consequence call (it fires last).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01LahhxfxTA56pqd2PDenURo
