# CROWNFALL — PROMPT INDEX

The full prompts are in `docs/CROWNFALL_EXECUTION_PROMPTS.md`. Canon is in `docs/CROWNFALL_MASTER_BIBLE.md`. Each agent updates the **Status** column (NOT STARTED / IN PROGRESS / DONE / PARTIAL / BLOCKED) at handoff.

**Model tiers:** **BUILD** = your bounded-implementation model. **ARCHITECT** = your strongest model, for architecture, creative writing and review. Pick the actual models in Claude Code; these files name none.

**Gates (WAT):**
- First approved deploy: Fri 18 Dec 19:00. Publish as soon as review passes (target 21:00, **hard latest Sat 00:00**).
- Freeze: Sat 06:00.
- Last update deploy: start by Sat 07:00 (hard latest start 08:30).
- **Entries close: Sat 19 Dec 08:59** (= Fri 18 Dec 11:59 PM PT).

## Prompts

"Run" gives each prompt's session and position: **A** is the critical-path session, **B** the parallel session.

| # | Run | Objective | Dependencies | Suggested model | Effort | Time box (WAT) | Expected output | Status |
|---|---|---|---|---|---|---|---|---|
| 01 | A1 | Project foundation, OpenGame setup, core engine skeleton and compliance harness | `docs/CROWNFALL_MASTER_BIBLE.md` only (the repo holds docs and no code yet) | BUILD tier | High | Thu 17 Dec 16:00 → 19:00 | A Vite + TS + Three.js project that boots offline; `AGENTS.md`; `docs/HANDOFF.md`; `docs/SERVICES.md`; `opengame.json`; OpenGame skills in the repo; the core engine skeleton (state machine, loop, input, event bus, narrative store, save, settings, quality tiers, resize); the content schemas; the verify, smoke and capture tooling; a clean `opengame check`. | DONE Thu 17:11 WAT · verify + 13/13 smoke green · commit 56f2d7c |
| 02 | A2 | Concept targets for every screen, logo, favicon, fonts, design system, title, settings and credits screens | 01 | ARCHITECT tier | High | Thu 19:00 → 22:00 | Concept targets for every important screen plus `docs/visual-targets/LOOK.md`; logo SVG and favicon set; self-hosted OFL fonts; design tokens and the UI kit; the title screen with menu, settings and credits screens. | DONE (real-GPU 60 FPS check pending) |
| 03 | B1 | The Veyra Archives: shared canon data, ≥ 12k-word book, lazy reader, spoiler seals, canon check | 01; 02's tokens and fonts (if 02 isn't done yet, use the bible's hex values and font names and switch to the tokens later) | ARCHITECT tier | High | Thu 19:00 → Fri 01:30, in parallel session B | The canon data files the book and the game share; every book chapter; a lazy-loaded book reader opened from the title; spoiler seals with unlocks; a canon-check script. | DONE |
| 04 | A3 | Wraith model and animation, capsule controller with exact feel numbers, camera, interaction | 01 (02's UI kit is used for the interaction prompt if it's ready; otherwise use a plain styled label and switch later) | BUILD tier | High | Thu 22:00 → Fri 02:00 | An animated Wraith model; a kinematic capsule controller with the exact feel numbers; a spring-arm camera; the animation state graph; the interaction system; a greybox test level; feel tests. | DONE |
| 05 | A4 | Old Veyra, stacked Glass/Underline, Spire; rain/wet/lighting recipe; streaming; state anchors; clues | 01, 02 (`LOOK.md`), 04 (controller for walk tests) | BUILD tier | High | Fri 02:00 → 06:30 (good to run overnight; see overnight chaining in the index) | Two dense district spaces (Old Veyra; the Glass District stacked over the Underline) plus the Spire; the rendering recipe; the district loader and streaming; state anchors; all 12 clue objects; trigger and spawn ids for every contract. | PARTIAL Fri 18 Dec · 4 districts build, all 12 clues placed, `world-ids.json` + loader + rain + state anchors in, 7 route walks + 4 screenshot specs + 73 unit + 63 smoke green, ≤59 calls / ≤29k tris per district · post (bloom/LUT/vignette/CA), PMREM, scene-audit and 5× switch heap test deferred to Prompt 06/11 |
| 06 | A5 | Missions and objectives, Resonance combat, enemies, abilities, Insight tree, HUD, Hollow List, pause | 04, 05 (`world-ids.json` and the arenas) | BUILD tier | High | Fri 06:30 → 10:30 | A data-driven contract/objective framework; enemies and encounters; the full player ability kit; Insight progression with the 9-node tree UI; the HUD; the Hollow List UI; pause; defeat and restart. | PARTIAL Fri 18 Dec · mission runner + Prologue steps + 3 enemies + encounter waves + full HUD + Hollow List + 9-node Insight tree + pause + SIGNAL LOST re-sync + aggression matrix + parry reflect + Shockwave + Overdrive input, 84 unit + 68 feel smoke green, 8-enemy fight 0.207 ms/step, re-sync 0.76 s · Sentinel reduced to shielded Frame (§14.4 cut 6); Echo pulse / Shadow-Step fade / rep-pulse audio deferred to Prompts 10/11 |
| 07 | B2 | Dialogue runner and cinematic UI, NPCs, portraits, the complete script, VO script, dialogue lint | 01, 02, 03 (`characters.json`), 04 (rig). Writing can start as soon as 01 is done. | ARCHITECT tier | High | Fri 01:30 → 10:30 in session B (writing first; NPC and runner integration from about 06:30, once 04's rig and 05's marks exist) | The dialogue runner and cinematic dialogue UI; NPC models on the shared rig; portraits; every line of dialogue for the Prologue → finale; the epilogue cards; the VO script for Prompt 10; a dialogue lint. | PARTIAL Fri 18 Dec · runner + DSL + cinematic UI (two-shot OTS, letterbox, tone icons, radio glyph, Esc-skip seen) + 9 code-built NPCs (≤ 5.1k tris, 4 NPCs = 5 calls) + 18 in-engine portraits + full script (8 files, 348 lines, 3 endings, 15 epilogue cards, 28 barks) + VO script (25/15/8) + dialogue-lint in verify, 122 unit + 20 dialogue feel green, start ≈ 3 ms · NPCs code-built and portraits in-engine (Meshy NPC batch / fal not approved); expression variants and DoF cut |
| 08 | A6 | Prologue → C001–C005 fully playable with routes, encounters, resolutions; campaign bot | 05, 06, 07 | BUILD tier | High | Fri 10:30 → 14:30 | C001–C005 fully playable in sequence after the Prologue, with objectives, investigation, encounters, routes, conversations, resolution stamps and immediate consequences; an automated campaign bot; contract timing data. | DONE Fri 18 Dec 15:00 WAT · verify green · unit 139/139 · contracts C001–C005 playable · Mara duel (harness-field; yields at 50 %) · resolution screen + ink-wipe · Hollow List live refresh · commit 24834aa |
| 09 | A7 | District state, saves, C006 reveal, Spire finale, three endings, epilogue, ledger, ending matrix | 08 | BUILD tier | High | Fri 14:30 → 18:30 (Tier 1 first, by 17:30; Tier 2 only if time remains before the 19:00 deploy) | The general district-state applier; rep-change feedback; save integration (autosave, manual slot, Continue); the C006 reveal; the Spire ascent; the Crown Chamber choice with the secret-ending gate; the 3 ending sequences; epilogue cards; the City Ledger; credits; book unlocks; an ending test matrix. | PARTIAL Fri 18 Dec 15:48 WAT · Tier 1 shipped (DOM sequences A/B/C with Spire-light gradient + cast-filtered lines + epilogue + ledger + credits); DistrictState pure applier + wireAnchors; autosave + manual slot + Continue picks newer; Rep pulse; C006 reveal → Spire ascent (lowest-rep faction) → Crown Chamber → final choice with C gated behind public ≥ 4 + ≥ 3 testimonies + rel.nera ≥ 1; book unlocks live via `endingsSeen` · verify + 144/144 unit + capture-build e2e green · Tier 2 camera paths and districts' `wireAnchors()` call-sites deferred to Prompt 10/11 |
| 10 | B3 (generation), A9 (integration) | Music, SFX, VO, mastering, audio manager, fallback, transitions, VFX and animation polish | 09 (wiring); 07's `docs/VO_SCRIPT.md` (generation can start earlier) | BUILD tier | High | Generation in session B Fri 10:30 → 16:00; integration in session A Fri 19:30 → Sat 01:30 (after the FIRST-PUBLISH deploy is uploaded) | The audio manager with buses, ducking, the radio filter and lazy loading; a procedural fallback; generated and licensed music, SFX and VO, normalised; full event coverage; transitions; the opening cold-open and ending polish; VFX and animation refinement. | PARTIAL Fri 18 Dec 17:02 WAT · procedural-fallback route only (per SERVICES.md only Meshy approved) · AudioManager with 5 buses + gesture gate + duckName + 32-voice cap; WebAudio Procedural synth (rain, pads, 5-note Contract motif, UI, footsteps, strike, stamp); RadioFilter (300–3400 Hz + soft-clip + 30 ms static pre-roll); every event in Events.ts mapped in EventMap.ts; `check:audio` added to `npm run verify`; audio-gesture e2e + 3 unit tests green; 147/147 vitest · deferred: VO (ElevenLabs), licensed music, mastering, transitions and VFX/anim refinement — awaits sponsor approval |
| 11 | A8 (FIRST-PUBLISH), A10 (FINAL) | QA, performance, accessibility, compatibility, compliance proof, metadata, approved deploy/publish (×2) | 09 for FIRST-PUBLISH mode; 10 for FINAL mode | ARCHITECT tier | High | FIRST-PUBLISH: Fri 18:30 → 19:30 (approved deploy by 19:00; publish when review passes, target 21:00, hard latest Sat 00:00). FINAL: Sat 01:30 → 05:30; last update deploy by Sat 07:00. | A QA report with evidence, performance and compatibility results, the compliance audit (C1–C21) with proof, release metadata, the creator's approval, a deployed and published entry (FIRST-PUBLISH), then an approved update (FINAL). | FIRST-PUBLISH DEPLOYED Fri 18 Dec 17:55 WAT · campaign soft-lock fixed (every step kind driven, district switching, Continue resumes, finale fights) · chain bot New Game → ending and resume bot green · verify 147/147, smoke 33/33, feel 63/63 · release `3e58546f` passed OpenGame review · PUBLISHED ~18:05 WAT, v1.0 https://opengame.io/g/w49dmq8uia, jam entry track rpg · FINAL not started |
| 12 | B4 | Trailer from real gameplay footage: plan, capture, edit, mix, shot-truth log | 10 (soundtrack and polish integrated) and 11 FIRST-PUBLISH (a published entry). Capture from the latest branch build. Every shot must show only features that are also in the build that is live, or about to be, at the close. | ARCHITECT tier | High | Session B: plan Fri 21:00 → 23:00; capture and edit Sat 01:30 → 06:00 (the social cut first, by 05:00, if it is needed for the Meshy X post); master by 08:00. The trailer is not required for the jam entry, so it never delays the build. | A shot plan; captured real footage; a 16:9 master trailer at 1080p60 (55–60 s, OpenGame gallery-ready); a 30–45 s social cut; a hover-preview range; stills; a shot-truth log proving every shot comes from the real build. | DONE Sat 19 Dec · master 58.6 s, social 32.2 s, Meshy variant 42.2 s (1080p60, −14.2 LUFS, ≤ −1.46 dBTP, cards 15.9 %), 6 stills, hover preview 38.5–43.5 s, SHOT_TRUTH + CREDITS; all footage from the live build (cace452); awaiting creator review; gallery upload needs a yes |

## Run order and parallel tracks

```
Session A (critical path)                          Session B (parallel)
Thu 16:00  A1  01 Foundation (+ SERVICES.md)
Thu 19:00  A2  02 Visual identity                  B1  03 Veyra Archives        Thu 19:00 → Fri 01:30
Thu 22:00  A3  04 Wraith & feel      ┐ overnight   B2  07 Dialogue writing      Fri 01:30 →
Fri 02:00  A4  05 Environments       │ chain           07 NPCs + runner (needs 04 rig, 05 marks) → Fri 10:30
Fri 06:30  A5  06 Gameplay engine    ┘             B3  10 asset generation      Fri 10:30 → 16:00
Fri 10:30  A6  08 Five contracts                       (only approved services; else the procedural route)
Fri 14:30  A7  09 Finale & endings (Tier 1 by 17:30)
Fri 18:30  A8  11 FIRST-PUBLISH: creator yes → deploy by 19:00 → review → creator yes → publish (target 21:00, hard latest Sat 00:00)
Fri 19:30  A9  10 Polish integration                B4  12 Trailer plan Fri 21:00; capture/edit Sat 01:30 → 06:00
Sat 01:30  A10 11 FINAL: creator yes → update deploy by 07:00
Sat 06:00  FREEZE            Sat 08:59  ENTRIES CLOSE
```

**Slip rule:** if session A is more than 2 hours behind at any step, apply bible §14.4 cuts 6–8 at once (Sentinel → shielded Frame, a single lighting pass for the stacked district, no Glide). The FIRST-PUBLISH deploy moves no later than Fri 22:00.

## Audit record (Master Prompt 3, Thu 17 Dec)

Status of each prompt **before** this audit, and the fix applied. After the fixes, every prompt is **PASS**.

| # | Before | Problem found | Fix |
|---|---|---|---|
| 01 | NEEDS REVISION | No single place for service approvals, so overnight prompts would stall waiting for a yes. No eligibility pre-flight. No pointer-lock fallback, so if the embed refuses pointer lock the camera can't turn. Tab would move browser focus. No way to measure FPS on a real GPU. | Step 0 creator pre-flight and `docs/SERVICES.md`; free-cursor fallback; `preventDefault` on game keys; F9 performance overlay; tests for each. |
| 02 | NEEDS REVISION | 24 fal images was excessive credit spend; UI screens are better as mockups. | 12-image cap for scenes; UI targets as HTML mockups; gated on `SERVICES.md`. |
| 03 | PASS | — | Time box aligned to session B. |
| 04 | NEEDS REVISION | Meshy/Mixamo approvals stalled overnight; pointer-lock fallback untested; vague dependency. | Gated on `SERVICES.md`; the agent never logs into Mixamo; fallback test; dependency clarified. |
| 05 | NEEDS REVISION | Time box overlapped 06 in the same session. FPS acceptance couldn't be verified on a cloud software GPU. | Re-timed; acceptance uses exact counts, FPS labelled relative. |
| 06 | NEEDS REVISION | Same overlap and FPS-verification problem. | Re-timed; CPU-timing acceptance instead. |
| 07 | NEEDS REVISION | Custom options for C002/C004 lacked Public and Nera effects, which broke the Free City arithmetic. No receiver when Lucien is in custody. Cast-state contradictions in the endings (Lucien raising a glass after being delivered). Portrait spend too high. | Customs mapped to DELIVER/SURRENDER/SHELTER with explicit effects; the Ledger receiver rule; the cast-state rule; ≤ 18 portraits. |
| 08 | NEEDS REVISION | Same receiver issue in assembly. | A test for the Ledger receiver; re-timed. |
| 09 | NEEDS REVISION | 2.5 h for the finale plus three staged endings was unrealistic before the first publish. | Tier 1 (distinct in-engine final frames) before Tier 2 (staging); empty-chair variant; re-timed. |
| 10 | NEEDS REVISION | Audio format undecided (Opus vs MP3); generation stalled without approvals. | MP3 decided; gated on `SERVICES.md` with a procedural route. |
| 11 | NEEDS REVISION | An 18:00 publish 30 min after its own start was impossible. Nothing tested inside OpenGame's player (pointer lock, audio, focus). Real FPS was never measured. Meshy post deadline missing. | Gates moved (deploy 19:00, publish target 21:00, hard latest Sat 00:00); preview checks; creator F9 measurement; Meshy reminder. |
| 12 | NEEDS REVISION | Depended on 11 FINAL, which finishes about 05:30, too late for a Meshy X post. | Depends on 10 + FIRST-PUBLISH; social cut by 05:00; shots limited to features in the live build. |

| All | NEEDS REVISION (live-rules check) | The live rules and limits pages (read 17 Dec) showed: age is 13+ with guardian consent (not 18+); a deploy that *starts* before the close counts; automated review includes a 20 s bot playtest and a 1-minute AI playtest judging depth; peak-memory warning at 1.2 GiB; title ≤ 40 characters; gallery videos 5–60 s; the SDK `og.ready()` timing defines time to playable; keys go in `.env.local`. | Every prompt and the bible updated: the eligibility text; deploy-start gate 08:30; a bot-proof title (no difficulty screen; control within 5 s); a first-minute Prologue spec (06); the SDK in 01; local decoders in 04; metadata and media limits in 11; a 55–60 s trailer master in 12; pause and defeat concept targets in 02. |

**Not changed (deliberately):** the five contracts, the sixth reveal, the three endings, the book scope (12k words with an 8k floor) and the prompt count (12).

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
