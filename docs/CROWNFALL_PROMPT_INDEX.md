# CROWNFALL — PROMPT INDEX

The full prompts are in `docs/CROWNFALL_EXECUTION_PROMPTS.md`. Canon is in `docs/CROWNFALL_MASTER_BIBLE.md`. Each agent updates the **Status** column (NOT STARTED / IN PROGRESS / DONE / PARTIAL / BLOCKED) at handoff.

**Model tiers:** **BUILD** = your bounded-implementation model. **ARCHITECT** = your strongest model, for architecture, creative writing and review. Pick the actual models in Claude Code; these files name none.

**Gates (WAT):**
- First approved publish: Fri 18 Dec 18:00 (hard latest 20:00).
- Freeze: Sat 06:00.
- Last update deploy: Sat 07:00.
- **Entries close: Sat 19 Dec 08:59** (= Fri 18 Dec 11:59 PM PT).

## Prompts

"Run" gives the position in the run order. **B1** and **B2** run in the parallel session B.

| # | Run | Objective | Dependencies | Suggested model | Effort | Time box (WAT) | Expected output | Status |
|---|---|---|---|---|---|---|---|---|
| 01 | 1 | Project foundation, OpenGame setup, core engine skeleton and compliance harness | `docs/CROWNFALL_MASTER_BIBLE.md` only (the repo holds docs and no code yet) | BUILD tier | High | Thu 17 Dec 16:00 → 19:00 | A Vite + TS + Three.js project that boots offline; `AGENTS.md`; `docs/HANDOFF.md`; `opengame.json`; OpenGame skills in the repo; the core engine skeleton (state machine, loop, input, event bus, narrative store, save, settings, quality tiers, resize); the content schemas; the verify, smoke and capture tooling; a clean `opengame check`. | NOT STARTED |
| 02 | 2 | Concept targets for every screen, logo, favicon, fonts, design system, title, settings and credits screens | 01 | ARCHITECT tier | High | Thu 19:00 → 22:30 | Concept targets for every important screen plus `docs/visual-targets/LOOK.md`; logo SVG and favicon set; self-hosted OFL fonts; design tokens and the UI kit; the title screen with menu, settings and credits screens. | NOT STARTED |
| 03 | B1 | The Veyra Archives: shared canon data, ≥ 12k-word book, lazy reader, spoiler seals, canon check | 01; 02's tokens and fonts (if 02 isn't done yet, use the bible's hex values and font names and switch to the tokens later) | ARCHITECT tier | High | Thu 19:30 → Fri 02:00, in a parallel session (track B) | The canon data files the book and the game share; every book chapter; a lazy-loaded book reader opened from the title; spoiler seals with unlocks; a canon-check script. | NOT STARTED |
| 04 | 3 | Wraith model and animation, capsule controller with exact feel numbers, camera, interaction | 01 (02 for UI prompts) | BUILD tier | High | Thu 22:30 → Fri 02:30 | An animated Wraith model; a kinematic capsule controller with the exact feel numbers; a spring-arm camera; the animation state graph; the interaction system; a greybox test level; feel tests. | NOT STARTED |
| 05 | 4 | Old Veyra, stacked Glass/Underline, Spire; rain/wet/lighting recipe; streaming; state anchors; clues | 01, 02 (`LOOK.md`), 04 (controller for walk tests) | BUILD tier | High | Fri 02:30 → 07:30 | Two dense district spaces (Old Veyra; the Glass District stacked over the Underline) plus the Spire; the rendering recipe; the district loader and streaming; state anchors; all 12 clue objects; trigger and spawn ids for every contract. | NOT STARTED |
| 06 | 5 | Missions and objectives, Resonance combat, enemies, abilities, Insight tree, HUD, Hollow List, pause | 04, 05 (can start in the 04 greybox while 05 finishes) | BUILD tier | High | Fri 06:00 → 11:00 | A data-driven contract/objective framework; enemies and encounters; the full player ability kit; Insight progression with the 9-node tree UI; the HUD; the Hollow List UI; pause; defeat and restart. | NOT STARTED |
| 07 | B2 | Dialogue runner and cinematic UI, NPCs, portraits, the complete script, VO script, dialogue lint | 01, 02, 03 (`characters.json`), 04 (rig). Writing can start as soon as 01 is done. | ARCHITECT tier | High | Fri 02:00 → 11:00 (writing first, in a parallel session; system integration after 04) | The dialogue runner and cinematic dialogue UI; NPC models on the shared rig; portraits; every line of dialogue for the Prologue → finale; the epilogue cards; the VO script for Prompt 10; a dialogue lint. | NOT STARTED |
| 08 | 6 | Prologue → C001–C005 fully playable with routes, encounters, resolutions; campaign bot | 05, 06, 07 | BUILD tier | High | Fri 11:00 → 15:00 | C001–C005 fully playable in sequence after the Prologue, with objectives, investigation, encounters, routes, conversations, resolution stamps and immediate consequences; an automated campaign bot; contract timing data. | NOT STARTED |
| 09 | 7 | District state, saves, C006 reveal, Spire finale, three endings, epilogue, ledger, ending matrix | 08 | BUILD tier | High | Fri 15:00 → 17:30 | The general district-state applier; rep-change feedback; save integration (autosave, manual slot, Continue); the C006 reveal; the Spire ascent; the Crown Chamber choice with the secret-ending gate; the 3 ending sequences; epilogue cards; the City Ledger; credits; book unlocks; an ending test matrix. | NOT STARTED |
| 10 | 9 | Music, SFX, VO, mastering, audio manager, fallback, transitions, VFX and animation polish | 09 (wiring); 07's `docs/VO_SCRIPT.md` (generation can start earlier) | BUILD tier | High | Generation from Fri 11:00 in parallel; integration Fri 19:00 → Sat 01:00 | The audio manager with buses, ducking, the radio filter and lazy loading; a procedural fallback; generated and licensed music, SFX and VO, normalised; full event coverage; transitions; the opening cold-open and ending polish; VFX and animation refinement. | NOT STARTED |
| 11 | 8 and 10 | QA, performance, accessibility, compatibility, compliance proof, metadata, approved deploy/publish (×2) | 09 for FIRST-PUBLISH mode; 10 for FINAL mode | ARCHITECT tier | High | FIRST-PUBLISH: Fri 17:30 → 19:00 (publish by 18:00 target, 20:00 hard). FINAL: Sat 01:00 → 05:30; last update deploy by Sat 07:00. | A QA report with evidence, performance and compatibility results, the compliance audit (C1–C21) with proof, release metadata, the creator's approval, a deployed and published entry (FIRST-PUBLISH), then an approved update (FINAL). | NOT STARTED |
| 12 | 11 | Trailer from real gameplay footage: plan, capture, edit, mix, shot-truth log | 11 (FINAL build, or the FIRST-PUBLISH build if FINAL is late), 10 (soundtrack) | ARCHITECT tier | High | Planning from Fri 20:00; capture and edit Sat 03:00 → 08:00 (the trailer is not required for the jam entry itself, so it never delays the build) | A shot plan; captured real footage; a 16:9 master trailer at 1080p60 (60–90 s); a short social cut; stills; a shot-truth log proving every shot comes from the real build. | NOT STARTED |

## Run order and parallel tracks

```
Session A (critical path)                       Session B (parallel)
Thu 16:00  01 Foundation ─────────────┐
Thu 19:00  02 Visual identity         ├────────  03 Veyra Archives (Thu 19:30 → Fri 02:00)
Thu 22:30  04 Wraith & feel           │          07 writing half: dialogue + VO script (Fri 02:00 →)
Fri 02:30  05 Environments            │
Fri 06:00  06 Gameplay engine         │          07 integration (NPCs, runner UI) → Fri 11:00
Fri 11:00  08 Five contracts          │          10 asset generation (VO/SFX/music; credit check first)
Fri 15:00  09 Factions, saves, C006, endings
Fri 17:30  11 FIRST-PUBLISH  →  creator approves deploy → review → creator approves publish  (target 18:00)
Fri 19:00  10 Cinematic polish (integration)
Sat 01:00  11 FINAL  →  creator approves update deploy (by 07:00)
Sat 03:00  12 Trailer (planning may start Fri 20:00; never blocks the build)
Sat 08:59  ENTRIES CLOSE
```

## Ownership map (prevents duplicate systems)

| System | Created by | Extended by |
|---|---|---|
| State machine, loop, input, events | 01 | 04, 06 (actions only) |
| Narrative store and ending resolver | 01 | 06, 07, 08, 09 (reducers and queries only) |
| Save, settings and book storage | 01 | 02 (settings UI), 03 (book keys), 09 (autosave integration) |
| UI tokens and kit, transitions | 02 | everyone uses them |
| Canon data (characters, factions, timeline) | 03 | 07 (portrait paths) |
| Ability registry (`player/Abilities.ts`) | 04 | 06 |
| Interactable | 04 | 05, 06, 08 |
| Renderer, post, weather, district loader, state anchors | 01 / 05 | 09 (applier), 10 (VFX) |
| Clues (`clues.json`) | 05 | 06 (Insight), 07 (option links) |
| Missions framework, HUD, Hollow List shell | 06 | 08 (content), 09 (C006 reveal) |
| Dialogue runner and all dialogue text | 07 | 08/09 call it; 10 only adds `vo` ids |
| Contracts C001–C005 content | 08 | — |
| District state applier, C006, endings | 09 | 10 (cues) |
| Audio manager and files | 10 | — |
| Release docs and deploys | 11 | — |
| Trailer | 12 | — |
