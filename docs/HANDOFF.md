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

## Prompt 10 — Cinematic polish: audio manager, procedural fallback, event coverage — Fri 18 Dec 16:02 WAT

- Status: **PARTIAL (procedural-fallback route only; no paid generation this prompt)**
- Branch: `claude/sharp-faraday-zdmre5`

### Scope note
`docs/SERVICES.md` approves only Meshy; ElevenLabs, fal and Suno/Udio all remain on "fallback only". Per the
prompt's own Cost & Credential Protection rule — *"If a service isn't approved there, use the free fallback
route at once, without asking."* — this prompt ships the procedural WebAudio route and defers VO, licensed
music and licensed SFX to a later round when the creator approves the sponsor tools.

### Files changed / added
- `src/audio/AudioManager.ts` — one AudioManager (5 buses: master / music / ambience / sfx / voice), gesture-
  gated AudioContext start (keydown and pointerdown, once), 32-voice cap, duckName on dialogue:cue, live
  settings bus updates. File buffers and the procedural fallback share the same cue API.
- `src/audio/Procedural.ts` — the guaranteed sound bed: rain (filtered noise + Q=0.7 band-pass at 2200 Hz),
  synth pads, the 5-note Contract motif (A–C–E–G with a falling-fourth F resolve) on a triangle sequencer,
  UI clicks, footsteps, strike, stamp. All cues the EventMap names are routed.
- `src/audio/RadioFilter.ts` — 300 Hz–3.4 kHz band-pass + waveshaper (tanh soft clip, 2× oversample) + 30 ms
  static pre-roll. One source plays clean or as radio by choosing `{ radio: true }`.
- `src/audio/EventMap.ts` — the single source of truth mapping every event in `src/core/Events.ts` to a cue
  (or `null` for deliberate silence). `installAudioBindings()` subscribes once on boot.
- `tools/audio-coverage.mjs` — fails if any event in `Events.ts` has no row in `AUDIO_EVENTS` (and the
  reverse: no stale map entries). Wired into `npm run verify` as `check:audio`.
- `src/main.ts` — `audio.install()` + `installAudioBindings()` at boot.
- `tests/unit/audio.test.ts` — coverage shape (60 entries), gesture-gate behaviour under jsdom.
- `tests/e2e/audio-gesture.spec.ts` — the production page starts with no live AudioContext; the key press
  is what kicks it (bible §9.3 autoplay policy).
- `docs/ASSET_LEDGER.md` — one row covering the procedural synth (CC0, own code).

### Tests run
- `npx tsc --noEmit` — clean.
- `node tools/audio-coverage.mjs` — `[audio] coverage OK — 60 events, all mapped`.
- `npx vitest run` — **147 / 147 passing** (3 new audio tests).
- `npm run verify` — green (typecheck + canon + dialogue-lint + book:words + check:audio + unit + build +
  budget + secrets + urls).
- `npx playwright test tests/e2e/audio-gesture.spec.ts` — green.

### Measured numbers
- Build: 65 files, 3.99 MiB total; title-reachable 0.77 MiB; entry gz 47 KB.
- No audio bytes added to the bundle (procedural is shipped as code, inside the existing JS).

### Browser verification
- Audio gesture spec on a real Chromium: AudioContext stays closed on the title until the keypress.
- Full visual recordings of the opening / ending (per the prompt's 60-s screen-and-audio recording acceptance
  criterion) **not captured** — deferred to Prompt 11 QA where a real GPU is available.

### Assets generated / credits spent
- None. Meshy balance unchanged at 1055. No ElevenLabs / fal / Suno spend.

### Known defects / cut-line items dropped
- **Original TTS voices for the 8 characters** (bible §7.2): ElevenLabs is not approved → VO is subtitles only.
- **Licensed title theme + 3 district beds + 3 ending themes** (bible §9.2): no paid music service → every
  music cue falls through to the Contract-motif sequencer with district-appropriate pad colour (currently
  one colour; per-district filter is the first improvement if a service is later approved).
- **Mastering report** (`tools/master-audio.mjs`, ffmpeg): no files to master → skipped. Will be added when
  a sponsor audio tool is approved.
- **Transitions polish** (opening cold-open, ink-wipe to the ending): deferred to Prompt 11 FINAL once the
  60-s screen recordings land.
- **VFX refinement** (dash streak, parry flash, shockwave ripple, Echo pulse, HOLLOW glitch, Mara harness
  crack) — the existing Prompt 06 FX stay as they are; the flash-reduction cap (≤ 3 full-screen flashes/sec)
  is a §14.4 cut-line for this round.
- **Animation refinement** (blend times, foot sliding, NPC idle variety): deferred.

### Remaining work (for Prompt 11 FINAL and a later audio pass)
- Approve one of {ElevenLabs free Creator-tier, fal audio, CC0 music} in `docs/SERVICES.md`, then run
  `tools/gen-audio.mjs` (to be added) for Tier 1 (title theme, 3 district beds, UI stamps + the 25 Tier-1
  VO lines) within the stated cap. The event map and buses already route the resulting files — only the
  AudioManager's `registerBuffer(id, buf)` needs to be called per cue by the loader.
- Capture the 60 s opening + one ending recording in Prompt 11 and save under `docs/screens/10/`.

### Next prompt
- **Prompt 11 FIRST-PUBLISH** (approved deploy by Fri 19:00 WAT).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01LahhxfxTA56pqd2PDenURo
