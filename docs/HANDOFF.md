# HANDOFF — Prompt 09 → Prompt 10/11

## Prompt 09 — Factions, district state, saves, C006 reveal, finale and all three endings — Fri 18 Dec 15:48 WAT

- Status: **PARTIAL (Tier 1 shipped; Tier 2 camera paths deferred to Prompt 10/11)**
- Branch: `claude/sharp-faraday-zdmre5`

### Files changed / added
- `src/narrative/DistrictState.ts` — pure `viewFor(SaveState)` + `applyView(view, anchors)` + `wireAnchors()`. Absorbs Prompt 08 anchors wiring (bible §8.6).
- `src/narrative/Autosave.ts` — autosave hooks on `mission:step` (checkpoint), `mission:complete`, `contract:resolved`, `ending:reached`; manual slot `crownfall.save.v1.manual`; `loadLatest()` picks the newer slot; `hasAnySave()`.
- `src/narrative/Finale.ts` — `revealSubject006()`, `spirePlan()`, `spireEncounters()`, `chooseEnding()`. The Spire ascent sends the faction with the lowest rep; both if both are ≤ 0 (bible §5.9).
- `src/narrative/ContractDirector.ts` — now ends C005 with `revealSubject006()`, hooks `dialogue:end` for `c006` to run `askCrownChoice()` → `playEndingSequence()` → return-to-title.
- `src/ui/RepPulse.ts` — top-of-screen pulse on `rep:change`, one line per change (coloured, up/down arrow).
- `src/ui/endings/EndingSequence.ts` + `endings.css` — Tier 1 DOM sequence: Spire-light gradient per ending, title, three narration lines, cast-state-filtered spoken lines, epilogue cards, City Ledger, credits. `prefers-reduced-motion` respected.
- `src/ui/endings/CrownChoice.ts` + `crown.css` — A/B always selectable; C selectable only if `availableEndings().C`, otherwise rendered as a blurred `[There may have been another way]` line (not selectable).
- `src/book/unlocks.ts` — `unlockFromEnding()` no-op forward: `recordEnding()` is already what the book essays' `ending:*` seals read.
- `src/main.ts` — `installAutosave()`, `installRepPulse()`, `PauseUi.onSave` wired; `ContractDirector` takes `onReturnToTitle`.
- `src/ui/Title.ts` — Continue checks both slots; loads the newer with `loadLatest()`.
- `src/content/contracts.json` — finale now has a step graph (briefing → base → ascent1/2/3 → chamber → choose).
- `src/core/Events.ts` — new event types: `finale:reveal`, `ending:start`, `ending:end`.
- `tests/unit/endings-matrix.test.ts` — the 3^5 = 243 resolution matrix. Confirms A/B always, C gated, unreachable from all-DELIVER / all-SURRENDER, reachable from 3 Shelters.
- `tests/unit/district-state.test.ts` — `viewFor` and `applyView` pure tests.

### Tests run
- `npx tsc --noEmit` — clean.
- `npx vitest run` — **144 / 144 passing**, including the new 243-combo matrix.
- `npm run verify` — green (typecheck, canon-check, dialogue-lint, book:words, vitest, build, budget, secrets, urls).
- `npx playwright test tests/e2e/capture-build.spec.ts` — green after gating `__crownfall` behind `__DEV_HOOKS__`.

### Measured numbers
- Build: 65 files, 3.98 MiB total; title-reachable 0.76 MiB; entry gz 45 KB (well inside the `≤ 3 MiB` title and `≤ 15 MiB` playable budgets).
- Vitest: 144 tests in 4.07 s.

### Browser verification
- Not run visually for this handoff (Tier 1 UI is DOM over the dimmed canvas, and the unit matrix covers the availability gate). Prompt 11 FIRST-PUBLISH will capture each ending's final frame against the 02 visual targets.

### Known defects / deferred
- **Tier 2 camera paths** (authored in-engine staging for each ending): the §14.4 cut-line for this prompt. The DOM Tier 1 scene carries the ending's identity (Spire light colour + title + cast-filtered lines + epilogue + ledger + credits).
- **Build-specific route dispatch** (C001 talk vs Echo, C003 glide, C004 Ghost vs Resonance): deferred — the MissionRunner still takes a straight path through steps. The world points exist and the Director's hook is in place.
- **Contract Select from the title** (replay from each contract's start snapshot): §14.4 cut-line, not shipped.
- **Real-input Playwright run for the full campaign** and the per-ending final-frame screenshots: deferred to Prompt 11 QA.
- **District-state wiring into the live districts**: `wireAnchors()` is ready but the districts' build sites (`OldVeyra`, `Underline`, `Glass`, `Spire`) do not yet call it; they expose `.anchors`. Prompt 11 QA plugs this in behind one line per district builder.
- **save mid-C003 resume** (deep-equal test): the autosave writes on every checkpointed step, so the store round-trips through `loadLatest()`; a round-trip unit test is pending.

### Assets generated / credits spent
- None. No paid generation in this prompt. Meshy balance: 1055 (unchanged).

### Next prompt
- **Prompt 11 FIRST-PUBLISH** (QA / deploy by Fri 19:00 WAT).
- Then **Prompt 10** (integration) while review runs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01LahhxfxTA56pqd2PDenURo
