# THE LAST CONTRACT: CROWNFALL — EXECUTION PROMPT LIBRARY

Twelve implementation prompts that turn `docs/CROWNFALL_MASTER_BIBLE.md` into a published jam entry. Each prompt is **self-contained**. Copy everything between its `===== BEGIN PROMPT NN =====` and `===== END PROMPT NN =====` lines into a fresh Claude Code session at the repository root.

Companion files: `docs/CROWNFALL_PROMPT_INDEX.md` (run order, status and clock targets), `docs/CROWNFALL_MASTER_BIBLE.md` (canon), `docs/HANDOFF.md` (live status, created by Prompt 01), `docs/ASSET_LEDGER.md` (asset provenance).

## How to run these prompts

1. **Run order (dependency-aware, 12 prompts, 13 runs because 11 runs twice):**
   - **Session A (critical path):** 01 → 02 → 04 → 05 → 06 → 08 → 09 → **11 (FIRST-PUBLISH)** → 10 (integration) → **11 (FINAL)**.
   - **Session B (parallel, from Thu 19:00):** 03 → 07 → 10 (asset generation only) → 12.
   - The sessions own separate folders (each prompt's "Parallel-safe with" row), so they don't collide. Pull before each prompt.
2. **Why 11 comes before 10:** only published entries are judged, review takes time, and the version live at the close is the one judged. A complete game is deployed first (Fri 19:00 WAT) and published once review passes. Audio and cinematic polish then ship as an update.
2b. **Before Prompt 01, do this creator pre-flight** (Prompt 01 asks it in one message):
   - Read https://opengame.io/rules and confirm you are eligible (13 or older, with a parent or guardian's agreement if under 18; one account; not in a sanctioned region).
   - Decide which services you approve and their credit caps (ElevenLabs, Meshy, fal, Mixamo). These go in `docs/SERVICES.md`. Unapproved services use the free fallbacks automatically, so no prompt stalls waiting for you overnight.
   - Decide where generation runs. This cloud environment blocks the sponsor API hosts unless you allow them.
2c. **Overnight chaining (optional):** to avoid waking up between prompts, paste this into session A after Prompt 02 is done: *"Run Prompts 04, 05 and 06 from docs/CROWNFALL_EXECUTION_PROMPTS.md in that order. Complete each one's acceptance criteria and handoff before starting the next. Stop and report if any is BLOCKED."* In session B, chain 03 → 07 the same way.
3. **Model tiers:** these files name no specific model.
   - **BUILD tier** is your bounded-implementation model, run at the effort shown.
   - **ARCHITECT tier** is your strongest model, for architecture, creative writing and adversarial review.
   - Choose the actual model per tier in your Claude Code session.
4. **Before each prompt:** pull the branch, make sure the previous prompt's handoff exists in `docs/HANDOFF.md`, and check the clock against the gates below.
5. **After each prompt:** read the handoff, check its acceptance evidence (screenshots in `docs/screens/NN/`), then move to the "Next prompt" it names.
6. **Approvals that only you give:**
   - the services and credit caps in `docs/SERVICES.md` (given once, in Prompt 01; anything beyond a cap needs a fresh yes);
   - `opengame login` approval in your browser;
   - every `opengame deploy`;
   - every `opengame publish`;
   - "Models used", sponsor emails and your X post.
7. **Time gates (WAT):**
   - First approved deploy: **Fri 18 Dec, 19:00**; publish as soon as review passes (target 21:00, **hard latest Sat 00:00**).
   - Feature freeze: **Sat 06:00**.
   - Last update deploy: start by **Sat 07:00** (hard latest start 08:30; a deploy that starts before the close counts).
   - **Entries close: Sat 19 Dec, 08:59** (= Fri 18 Dec, 11:59 PM PT).
   - If you are behind, apply the cut list in bible §14.4, top first. **Never cut** the five contracts, the sixth reveal, the three endings, the core movement and combat, the book, or compliance.

## Note on references

The URLs under "required in every prompt" are the ones the creator supplied. The OpenGame pages were **checked live on 17 Dec 2026**: the rules (last updated 15 Dec 2026), the jam page, the limits page, the advanced guide, for-agents.md, llms.txt, and the Three.js SDK and troubleshooting docs. The other opengame.io paths come from OpenGame's own `llms.txt` index and npm packages. Third-party documentation links (Three.js, Vite, MDN, Playwright, glTF Transform, sponsor docs and so on) point to each project's official site, but were **not live-checked** from the authoring environment, whose network blocked most hosts. If one has moved, use that site's documentation home rather than guessing a path.

---

## Prompt list

- [PROMPT 01 — Foundation: repository, OpenGame setup, architecture and compliance harness](#prompt-01)
- [PROMPT 02 — Visual identity: concept targets, logo, favicon, design system and premium title screen](#prompt-02)
- [PROMPT 03 — The Veyra Archives: book reader, canon content, dossiers, biographies and spoiler protection](#prompt-03)
- [PROMPT 04 — Wraith: third-person character, movement, camera, animation, input, interaction and game feel](#prompt-04)
- [PROMPT 05 — Veyra environments: Old Veyra, the Underline and Glass District, the Spire; lighting, atmosphere, landmarks and streaming](#prompt-05)
- [PROMPT 06 — Gameplay engine: missions and objectives, Resonance combat, abilities, progression, HUD and Hollow List shell](#prompt-06)
- [PROMPT 07 — Characters and dialogue: dialogue runner, cinematic presentation, NPCs, portraits, relationships and the complete script](#prompt-07)
- [PROMPT 08 — The five contracts: playable campaign assembly (Prologue, then 001–005), ledger, discoveries and branching decisions](#prompt-08)
- [PROMPT 09 — Factions, district state, saves, the sixth-contract revelation, the finale and all three endings](#prompt-09)
- [PROMPT 10 — Cinematic polish: original music, SFX, character voices, mixing, transitions, VFX and animation refinement](#prompt-10)
- [PROMPT 11 — QA, performance, accessibility, browser compatibility, OpenGame review preparation, release metadata and the approved deploy/publish](#prompt-11)
- [PROMPT 12 — Cinematic trailer from real gameplay footage, with approved original audio](#prompt-12)

---

<a id="prompt-01"></a>
## PROMPT 01 — Foundation: repository, OpenGame setup, architecture and compliance harness

===== BEGIN PROMPT 01 =====

# PROMPT 01 — Foundation: repository, OpenGame setup, architecture and compliance harness

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier (bounded implementation model) |
| Effort | High |
| Complexity | Medium (broad, mostly infrastructure) |
| Dependencies | `docs/CROWNFALL_MASTER_BIBLE.md` only (the repo holds docs and no code yet) |
| Time box (WAT) | Thu 17 Dec 16:00 → 19:00 |
| Parallel-safe with | Nothing. Everything else builds on this. |
| Expected deliverables | A Vite + TS + Three.js project that boots offline; `AGENTS.md`; `docs/HANDOFF.md`; `docs/SERVICES.md`; `opengame.json`; OpenGame skills in the repo; the core engine skeleton (state machine, loop, input, event bus, narrative store, save, settings, quality tiers, resize); the content schemas; the verify, smoke and capture tooling; a clean `opengame check`. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** Every later prompt assumes this foundation. It decides whether the game passes OpenGame's automatic checks: an offline first frame, index.html at the root, responding to resize, no disallowed network calls and no keys in the bundle. It also fixes the single systems that later prompts must extend rather than duplicate.

**Bible sections to read first:** §0 (all), §5.2 (hidden state), §6.1 (ending conditions), §8.5 (Insight), §8.7 (save), §10.1 (sitemap), §10.6 (controls), §12 (architecture and budgets).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- Vite guide: https://vite.dev/guide/
- Vite static deploy: https://vite.dev/guide/static-deploy
- Vite env and modes (why no secrets in `VITE_` vars): https://vite.dev/guide/env-and-mode
- Three.js docs: https://threejs.org/docs/
- Three.js manual (responsive canvas): https://threejs.org/manual/
- three-mesh-bvh: https://github.com/gkjohnson/three-mesh-bvh
- Vitest: https://vitest.dev/
- Playwright: https://playwright.dev/
- MDN Pointer Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
- MDN localStorage: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-router`, `opengame-deploy` (and `references/packaging.md`), `opengame-jam`, `opengame-loading`, `opengame-stability`, `opengame-verification`, `opengame-capture` (hooks that are absent from public builds).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
0. **Creator pre-flight (ask once, at the start, in one message; never ask for keys).**
   - Has the creator read https://opengame.io/rules and confirmed they are eligible? (The rules say: 13 or older, with a parent or guardian's agreement if under 18; one account; not in a sanctioned region. Eligibility is theirs to decide; do not ask their age.)
   - Which services do they approve for generation, and with what credit cap each: ElevenLabs, Meshy, fal, and Mixamo (their own Adobe account)?
   - Where does generation run: this session (are the providers' API hosts allowed here?) or their own machine?
   - Do they want overnight chaining (see the prompt index)?
   - Write the answers to `docs/SERVICES.md`: a table of service, approved (yes/no), credit cap, notes, generation location, and the date. Never record keys or emails there. If the creator doesn't answer within this prompt, write every service as "not approved". Later prompts then use the free fallbacks and stay unblocked.
1. **Scaffold.** Vite + TypeScript (strict) + `three` + `three-mesh-bvh`. Set `base: './'`. Add npm scripts: `dev`, `build`, `preview`, `typecheck`, `test` (Vitest), `smoke` (Playwright), `verify` and `build:capture` (`vite build --mode capture`). Extend `.gitignore` to cover `node_modules`, `dist`, `.env*`, `.opengame/`, `test-results`, `marketing/raw/`.
2. **OpenGame.** Install the CLI (`npm i -g @opengamehq/cli`). Run `opengame skills add .` and commit the skills. Run `opengame init . --title "The Last Contract: Crownfall" --json` with `kind` set to game, and do not add a `cover` field. If `opengame login` is needed, give the creator the approval link and code it prints, then wait. Never approve it yourself.
3. **Offline first frame.** `index.html` contains inline CSS, an inline SVG text logo ("THE LAST CONTRACT / CROWNFALL"), a CSS-only rain animation and a loading line. It must draw with JavaScript disabled and with zero network requests. The JS boot then takes over the same DOM without a flash.
4. **Core modules**, using the folders in bible §12.2 (`src/core`, `render`, `world`, `player`, `combat`, `narrative`, `ui`, `audio`, `book`, `content`). Each module is one owner of one job:
   - `core/StateMachine`: Boot → Title → Archives → Game → Ending, with typed transitions.
   - `core/Loop`: a fixed-step simulation at 60 Hz plus variable render, one game clock with a time scale, and pause.
   - `core/Events`: a typed event bus.
   - `core/Input`: an action map from bible §10.6 (WASD, mouse, Shift, Space, Q, LMB, RMB, R, F, E, C, V, Tab, K, Esc, 1–4). Pointer lock is requested only after a click. Losing pointer lock pauses the game. **If the pointer-lock request is refused** (for example inside an embedding iframe), fall back to free-cursor look: use `movementX`/`movementY` while the cursor is over the canvas, and show a one-line notice. While the game has focus, call `preventDefault` on Tab, Space and the arrow keys. Rebinding is data-driven.
   - `core/Save`: keys `crownfall.save.v1`, `crownfall.settings.v1` and `crownfall.book.v1`, with a schema version, a `migrate()` and corruption-safe load (a bad JSON save is backed up and the game starts fresh with a notice).
   - `core/Settings`: one schema drives the defaults, the settings UI and persistence (graphics tier, pixel-ratio cap, master/music/SFX/voice volume, sensitivity, invert Y, camera shake, flash reduction, subtitle size, difficulty).
   - `render/Renderer`: WebGL2; ACES tone mapping at exposure about 0.9; pixel ratio = min(devicePixelRatio, tier cap 1.0/1.25/1.5); quality tiers Low/Medium/High; a ResizeObserver that resizes the canvas, camera aspect and UI scale.
   - `narrative/Store`: the state from bible §5.2 (rep.*, rel.*, testimony, clues, resolutions, insight, unlocked abilities, seenDialogue, endingsSeen, flags), with pure reducer functions and typed events.
   - `narrative/Endings`: a pure `availableEndings(state)` implementing bible §6.1 exactly.
5. **Content schemas.** Add TypeScript types and a JSON validator (zod or a small hand-written one) for `characters.json`, `contracts.json`, `clues.json`, `dialogue/*.json`, `endings.json` and `strings.json`. Ship minimal valid stubs. Later prompts fill them in.
5a. **OpenGame SDK** (`npm i @opengamehq/sdk`; see the Three.js SDK doc):
   - Call `og.init()` without awaiting it before the first frame. A 4 s timeout means it never blocks boot. On a non-hosted origin it resolves to a mock or to no services.
   - Call `og.ready()` exactly once, on the first frame the title menu accepts input.
   - Wire `og.onPause` into the loop's pause (a host pause must not close the game's own pause menu).
   - Wire `og.audio.onHostMute` to the master volume (Prompt 10's audio manager will own the bus; for now, a stub on the master gain).
   - No sign-in, leaderboards or achievements are needed.
   - **Bot-proof title:** "PRESS ANY KEY", then the menu with New Game focused; Enter starts the Prologue, with no difficulty screen.
5b. **Performance overlay (F9, also in production):** FPS median and 1% low over the last 10 s, frame-time graph, draw calls, triangles, JS heap, quality tier and render scale. It sends no data anywhere. Prompt 11 uses it for the creator's real-GPU measurement.
6. **Capture and dev hooks.** `window.__crownfall` (state get/set, teleport, `setTimeScale`, `step(n)`, `skipEncounter`, `screenshotReady`) exists **only** when `import.meta.env.MODE === 'capture'` or in dev. A test asserts that it is absent from `npm run build` output.
7. **Tooling:**
   - `tools/check-budget.mjs`: sums the `dist/` bytes reachable before the title (the entry chunk, CSS, fonts and title assets) and in total. It fails above the budgets in F.
   - `tools/scan-secrets.mjs`: scans `dist/` and staged files for key patterns (`sk-`, `xi-api-key`, `Bearer `, `FAL_KEY`, `MESHY`, `ELEVEN`, 32+ char hex or base64 next to "key").
   - `tools/scan-urls.mjs`: fails on any absolute `http(s)://` URL in `dist/` JS, CSS or HTML other than an allow-list of non-fetched literals (an XML namespace is fine).
   - `npm run verify` runs typecheck, test, build, check-budget, scan-secrets and scan-urls.
8. **Smoke test** (`tests/smoke.spec.ts`, Playwright, Chromium, run against `vite preview`):
   - Block every non-localhost request and fail if any is attempted.
   - Assert the first contentful paint is under 1 s.
   - Assert the title state is reached.
   - Assert zero console errors.
   - At each of the 5 window sizes, assert the canvas matches the viewport (×DPR cap) and no UI element overflows.
   - Sample frame times for 5 s on the title screen and record the median.
9. **Docs:**
   - `AGENTS.md` (at most 120 lines): canon authority, folder ownership, the "one system each" list, the commands, the publish-approval rule, the cost and credential rules from H, and the handoff rule.
   - `docs/HANDOFF.md`: a header plus your entry.
   - Fill `docs/CROWNFALL_PROMPT_INDEX.md` status.
10. Run `opengame check . --build --json` and fix every `fault: game` finding.
11. **Optional private preview:** only if the creator says yes in this session. Explain first that deploying a new game uses one of their 2 jam entries. Then run `opengame deploy . --wait --json` and give them `data.deploymentUrl` / `data.previewUrl`. Never publish.

**Scope guard (other prompts own these; do not build them here):** Visual identity, logo art and title screen (02); book content (03); player movement (04); levels (05); gameplay (06+).

### E. Acceptance criteria (all must be observed and reported)
1. `npm run verify` exits 0. The budget report shows ≤ 3 MiB before the title.
2. `npm run smoke` passes. No non-local requests are attempted, and FCP is under 1 s.
3. With network disabled and JS disabled, `dist/index.html` still shows the logo, the rain and the loading line (screenshot).
4. At all 5 window sizes the canvas fills the viewport with no scrollbars (5 screenshots).
5. Unit tests cover the ending resolver against bible §6.1 with at least these cases: all-SHELTER → C available; 2 Testimonies → C hidden; Public 3 → C hidden; rel.nera 0 → C hidden; A and B are always available. Tests also cover save round-trip, migration from a fake v0 and corrupt-save recovery. All pass.
6. `window.__crownfall` is undefined in the production build and defined in the capture build (test).
7. `opengame check . --build --json` reports no blocking findings (paste the summary).
8. `AGENTS.md`, `docs/HANDOFF.md`, `docs/SERVICES.md` and `opengame.json` exist, and the OpenGame skills are committed.
9. A Playwright test that stubs `requestPointerLock` to reject proves free-cursor look still turns the camera. Pressing Tab in game does not move focus out of the canvas.
10. F9 toggles the performance overlay in the production build.
11. The SDK's `og.ready()` fires once, after the title becomes interactive (spy test). With the network blocked, boot still reaches the title in under 2 s (the SDK never blocks). A simulated host pause freezes the simulation.
12. A bot test that only presses Enter twice from a cold load reaches the game state within 5 s.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- The production entry chunk is ≤ 700 KB gzipped, including three.
- The title screen shows within 1.5 s on a cold cache.
- The title screen at idle runs at ≤ 2 ms of CPU per frame.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 01 — Foundation: repository, OpenGame setup, architecture and compliance harness — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 02 — Visual identity, concept targets, design system and title screen (Prompt 03 can start in parallel in a second session).
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 01 =====

---

<a id="prompt-02"></a>
## PROMPT 02 — Visual identity: concept targets, logo, favicon, design system and premium title screen

===== BEGIN PROMPT 02 =====

# PROMPT 02 — Visual identity: concept targets, logo, favicon, design system and premium title screen

### A. Prompt identification

| Field | Value |
|---|---|
| Model | ARCHITECT tier (strongest model; creative direction) |
| Effort | High |
| Complexity | Medium |
| Dependencies | 01 |
| Time box (WAT) | Thu 19:00 → 22:00 |
| Parallel-safe with | 03 (the book owns `src/book/**` and `src/content/book/**`; this prompt owns `src/ui/**`, `public/fonts`, `docs/visual-targets`) |
| Expected deliverables | Concept targets for every important screen plus `docs/visual-targets/LOOK.md`; logo SVG and favicon set; self-hosted OFL fonts; design tokens and the UI kit; the title screen with menu, settings and credits screens. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** OpenGame's advanced guide recommends making concept art for the real playable experience and every important screen *before* building it. This prompt produces those targets and turns them into measurable statements that Prompts 03–10 must match. It also builds the first thing judges see: the title screen. The look is "wet ink on black glass": neo-noir, editorial and restrained. Avoid generic AI dashboards, glassmorphism cards and placeholder shapes.

**Bible sections to read first:** §1, §3.5 (district colour keys), §10 (UI/UX, fonts, logo, favicon, transitions), §11 (art direction, especially §11.6, the screens that need targets).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- fal docs: https://docs.fal.ai/
- SIL Open Font License: https://openfontlicense.org/
- Cormorant Garamond: https://fonts.google.com/specimen/Cormorant+Garamond
- Inter: https://fonts.google.com/specimen/Inter
- JetBrains Mono: https://fonts.google.com/specimen/JetBrains+Mono
- Framer Marketplace / Templates (inspiration for editorial layout and type only): https://www.framer.com/marketplace/ and https://www.framer.com/templates/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-look`, `opengame-front-end`, `opengame-quality-bar` (the cheap tells), `opengame-assets` (prove one route, spend caps, licences on file).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Concept targets** (bible §11.6; the advanced guide asks for every screen, menus, pause and game over included): title key art; the book spread; gameplay with the HUD; the dialogue screen; the Hollow List dossier; the ability tree; the pause menu; the defeat screen ("SIGNAL LOST — RE-SYNC"); an establishing shot for each district (Old Veyra, the Underline, the Glass District) and the Spire; the resolution stamp; the final frame of each of the 3 endings.
   - **Route A, fal (only if approved in `docs/SERVICES.md`; check credits first):** write `tools/gen-images.mjs` (reads `FAL_KEY` from `.env.local`, caches, writes sidecars). Prove one image first. Cap the batch at **12 images in total**: title key art, gameplay with HUD, dialogue, each of the 3 districts plus the Spire, and the 3 ending frames, plus 1 spare. Render the book spread, Hollow List, ability tree and resolution stamp as HTML mockups (Route B) instead; they're UI, and mockups are cheaper and more accurate. Pick a model whose licence allows commercial use and record it in the ledger.
   - **Route B, no fal access:** build the targets as HTML/CSS/SVG mockups in `docs/visual-targets/mockups/` and screenshot them.
   - Save everything to `docs/visual-targets/`. **Concept art is reference only.** It is never shown as gameplay, and only the title key art and portraits may ship as images.
2. **`docs/visual-targets/LOOK.md`:** pass/fail statements with numbers, which later prompts must meet:
   - the palette hex values per district (from bible §3.5);
   - the vertical FOV (55°, 65° when sprinting);
   - the exposure;
   - the fog colour and density per district;
   - the share of the frame in deep shadow (about 60%);
   - practical lights as the only saturated colour;
   - the UI type scale and line lengths;
   - and a "never" list: rounded dashboard cards, gradient glass panels, emoji, default browser focus rings left unstyled, stock icons with mixed stroke widths.
3. **Logo and favicon:**
   - The logo is `public/brand/logo.svg`: "THE LAST CONTRACT" in widely tracked caps above "CROWNFALL" in a tall serif, with a headless crown glyph cut by a hairline. Also make a horizontal variant and an animated version (an SVG stroke reveal plus a hairline wipe, under 1.2 s).
   - The favicon set is `favicon.svg`, `favicon-32.png` and `apple-touch-icon.png` (180), linked from `index.html`.
   - Replace the text logo inside the inline first frame with the inline SVG logo, keeping zero network requests.
4. **Fonts:** self-host WOFF2 files subset to Latin (Cormorant Garamond 500/600 italic, Inter 400/500/600, JetBrains Mono 400). Use `font-display: swap`. Preload only the two weights the title needs. Commit `public/fonts/OFL.txt` and add ledger rows.
5. **Design tokens:** `src/ui/tokens.css` with colours (including the district keys, paper #EDE7DB and stamp red #B0123A), the type scale, spacing, radii (0–2 px), hairline widths, motion durations and easings, and z-layers. Everything in the UI uses tokens.
6. **UI kit** in `src/ui/kit/`: button, menu item (with an active hairline and a keycap hint), dossier paper panel, stamp, tabs, slider, toggle, select, keycap glyph, tooltip, rep-change toast, loading card and a modal confirm. Keyboard focus styles must be visible and on-brand. Add a dev-only showcase at `?dev=ui-kit` (stripped from production).
7. **Title screen:**
   - Background: a full-bleed key-art still (fal or a composed SVG/canvas skyline with emissive windows) plus a live rain canvas layer at ≤ 1.5 ms per frame, plus a slow parallax on mouse move (off when reduced motion is set).
   - Flow: the logo reveal (≤ 1.2 s, skippable by any key), then "PRESS ANY KEY" (this first gesture is what will unlock audio in Prompt 10), then the menu: Continue (only if a save exists, focused when present), New Game (focused otherwise; starts play at once; difficulty lives in Settings, default Standard), The Veyra Archives, Settings, Credits. Keep the 01 bot-proof behaviour: Enter twice from a cold load starts the game.
   - Input: keyboard (arrows, W/S, Enter, Esc) and mouse. Menu sounds call the existing audio API, or a no-op stub if Prompt 10 hasn't run yet.
   - **Settings screen**, generated from the 01 settings schema: Graphics, Audio, Controls (a binding list from the input map) and Accessibility.
   - **Credits screen**, generated from `src/content/credits.json`, which mirrors the ledger.
8. **Transitions:** a black ink-wipe component and a rain-streak dissolve, which later prompts reuse.

**Scope guard (other prompts own these; do not build them here):** The book reader (03), the in-game HUD's behaviour (06, which uses this kit), portraits (07), music and SFX (10).

### E. Acceptance criteria (all must be observed and reported)
1. `docs/visual-targets/` holds at least 15 targets (images plus mockups) covering every screen in bible §11.6, pause and defeat included, and `LOOK.md` has at least 25 measurable statements.
2. The logo SVG renders crisply from 64 px to 1600 px wide (screenshots). The favicon shows in the browser tab (screenshot).
3. The title screen at 1920×1080 and 1024×640 matches the title target. Place the target and the build side by side in `docs/screens/02/compare-title.png`, and list mismatches honestly.
4. With fresh storage there is no Continue item. With a fake save, Continue appears.
5. The whole menu works with the keyboard alone and with the mouse alone (Playwright test).
6. Settings persist across a reload (test).
7. Title bytes stay ≤ 3 MiB (budget report). No font or image is requested from another origin.
8. Ledger rows exist for every font and every generated image, and the credits screen lists them.
9. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- The title screen runs at ≥ 60 FPS with the rain layer at 2560×1440 on the test machine.
- The key art is ≤ 600 KB as AVIF or WebP, with a JPG fallback only if needed.
- No layout shift when the fonts load (CLS < 0.02).

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 02 — Visual identity: concept targets, logo, favicon, design system and premium title screen — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 04 — Wraith: character, controller, camera, animation and game feel (once Prompt 03 is underway or done in its own session).
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 02 =====

---

<a id="prompt-03"></a>
## PROMPT 03 — The Veyra Archives: book reader, canon content, dossiers, biographies and spoiler protection

===== BEGIN PROMPT 03 =====

# PROMPT 03 — The Veyra Archives: book reader, canon content, dossiers, biographies and spoiler protection

### A. Prompt identification

| Field | Value |
|---|---|
| Model | ARCHITECT tier (literary writing plus canon consistency) |
| Effort | High |
| Complexity | High (about 12,000 words of fiction plus a reader) |
| Dependencies | 01; 02's tokens and fonts (if 02 isn't done yet, use the bible's hex values and font names and switch to the tokens later) |
| Time box (WAT) | Thu 19:00 → Fri 01:30, in parallel session B |
| Parallel-safe with | 02, 04, 05 (owns `src/book/**`, `src/content/book/**`, `src/content/characters.json`, `factions.json`, `timeline.json`) |
| Expected deliverables | The canon data files the book and the game share; every book chapter; a lazy-loaded book reader opened from the title; spoiler seals with unlocks; a canon-check script. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** *The Veyra Archives: A History of a City That Forgot Itself* is a headline feature, not an afterthought. It must read like a real fictional publication. Ivo Sen compiled it, and the margins carry handwritten notes by Nera (revealed only in sealed sections). It must be readable from the title screen before any campaign starts, it must never block play, and it must work offline with no login. It must share canon with the game exactly. That is why the character, faction and timeline data written here is the **single source** that the game's dossiers (06/07) will also read.

**Bible sections to read first:** §2 (timeline and core facts, which are never to be contradicted), §3 (factions and places), §4 (characters), §5.11 (the foreshadowing map), §6.2 (endings, for the sealed Three Futures), §10.4 (reader UI), §13 (chapter plan and spoiler rules).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- MDN localStorage: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
- Vite dynamic import (code splitting): https://vite.dev/guide/features
- WCAG 2.2 quick reference (reading contrast and focus): https://www.w3.org/WAI/WCAG22/quickref/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-front-end` (honest loading, text that never clips), `opengame-accessibility` (keyboard menus, text size).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Canon data** in `src/content/`:
   - `timeline.json`: every dated event in bible §2, including the 37 lives lost, 03:12 vs 03:40, and the VC years.
   - `factions.json`: Directorate, Dominion, Night Division and the people of Veyra.
   - `characters.json`: Wraith, Nera, Sera, Lucien, Ivo, Rusk, Mara, Tamsin and Ledger. Fields: id, name, codename/contract number, age, role, look, voice signature, `publicBio` (spoiler-free), `sealedBio` (spoilers), `dossier` fields (subject, known associates, last seen, risk) and portrait paths (null until Prompt 07).
2. **Write the book** in `src/content/book/` as Markdown with a small custom syntax for sealed blocks, for example `:::sealed{unlock="c005" label="The Crown Key amendment"} ... :::`, and for marginalia, `:::margin ... :::`. Follow the chapter plan in bible §13 exactly.

   | Chapter | Target words |
   |---|---|
   | Foreword | 400 |
   | 1. The City on the Sel | 1,000 |
   | 2. The Drowning Year | 1,000 |
   | 3. Night Work | 1,100 |
   | 4. The Directorate | 900 |
   | 5. The Hand and the Flame | 1,000 |
   | 6. A Crown With No Head | 1,000 + 500 sealed |
   | 7. The Night of Glass | 900 + 700 sealed |
   | 8. The Hollow List | 900, all sealed |
   | 9. Persons of Interest | generated from `characters.json`, with sealed lines per entry |
   | 10. Three Futures | 3 × 400, sealed per ending |
   | 11. Stories from the Rain | at least 3 stories × 700: "The Pump-Crew's Daughter", "The Clerk Who Saw the Clock", "Thirty-Seven" (a prose poem); "Lamp-Lighting" and "Clear and Quiet" (sealed) if time allows |
   | Afterword (Nera's margin note) | 250, sealed |

   **Total: ≥ 12,000 words** (the cut-line floor is 8,000). The voice is literary non-fiction: precise, humane and occasionally lyrical. It must be non-graphic: the Night of Glass losses are described with dignity, never in gore.
3. **Reader** in `src/book/`, loaded with a dynamic `import()` only when the Archives open:
   - A contents page with chapter numbers, titles, reading time and seal icons.
   - A two-page spread at widths ≥ 1280 px, and a single column below that.
   - Typography: Cormorant Garamond body text at 19–20 px, a measure of about 66 characters, drop caps, small-caps running heads and hairline rules. Marginalia set in an italic "hand" style in the margin on spreads, or inline on narrow screens.
   - A progress ribbon. Bookmarks and the last position saved in `crownfall.book.v1`.
   - Keyboard: ←/→ to turn pages, Home for contents, Esc to go back, B to bookmark. Mouse: click the page edges or the arrows.
   - A text-size setting. A visible "Play" button on every page.
4. **Spoiler sealing:**
   - A sealed block shows a frosted "SEALED — SPOILERS" cover with a lock glyph and a "Break the seal" button that asks for confirmation.
   - Sealed blocks unlock automatically from the narrative store's flags: `c005Complete` opens Chapter 8 and the Ch. 6 and 7 sealed parts; each `endingsSeen` entry opens its Three Futures essay; the first completed ending opens the afterword.
   - Manual breaks are remembered. A "Re-seal all" option sits in the reader's menu.
   - Read the store through its public API. Never write a parallel flag system.
5. **Illustrations (optional):** up to 6 chapter illustrations. Reuse Prompt 02's targets if they fit the style. Otherwise generate at most 6 images with fal, only if fal is approved in `docs/SERVICES.md` and within its cap. Keep each ≤ 250 KB WebP. **[CUT-LINE]**
6. **`npm run canon-check`** (`tools/canon-check.mjs`): extract every year (VC ###), time (##:##), number next to "lives"/"people", age and character name from the book and from `src/content/**`, and compare them with `timeline.json` and `characters.json`. It fails on any mismatch or misspelt name. Add it to `npm run verify`.

**Scope guard (other prompts own these; do not build them here):** Dialogue (07), the in-game Hollow List UI (06, which reads `characters.json`), portraits (07), and the save system itself (01; use its API).

### E. Acceptance criteria (all must be observed and reported)
1. From the title screen with **fresh storage and network blocked**, The Veyra Archives opens, and every unsealed chapter can be read to the end (Playwright walks every page).
2. The word count script reports ≥ 12,000 words (≥ 8,000 floor), and every chapter in bible §13 is present.
3. Sealed blocks are hidden until broken or unlocked. Setting `c005Complete` through the store unlocks Chapter 8, and adding `endingsSeen: ['A']` unlocks only "The Guardian" (tests).
4. A reload restores the chapter and page. Bookmarks persist (test).
5. The network log shows the book chunk is not fetched before the Archives open, and the title budget is unchanged.
6. `npm run canon-check` passes. Deliberately changing "37" to "36" in a copy makes it fail (proves the check works).
7. Spread and single-column layouts look right at all 5 window sizes, with no clipped text (screenshots).
8. The creator-facing excerpt (the first 2 paragraphs of Chapter 1, the Chapter 8 opening and one story opening) is pasted in the handoff for a quick quality read.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- The book chunk (code plus text) is ≤ 400 KB gzipped, excluding illustrations.
- Turning a page takes < 16 ms with no layout jank.
- The reader runs at 60 FPS while the title backdrop is paused or dimmed. The reader pauses the title rain when it covers the screen.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 03 — The Veyra Archives: book reader, canon content, dossiers, biographies and spoiler protection — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 04 (if not already running), otherwise Prompt 05.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 03 =====

---

<a id="prompt-04"></a>
## PROMPT 04 — Wraith: third-person character, movement, camera, animation, input, interaction and game feel

===== BEGIN PROMPT 04 =====

# PROMPT 04 — Wraith: third-person character, movement, camera, animation, input, interaction and game feel

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier |
| Effort | High |
| Complexity | High (feel-critical) |
| Dependencies | 01 (02's UI kit is used for the interaction prompt if it's ready; otherwise use a plain styled label and switch later) |
| Time box (WAT) | Thu 22:00 → Fri 02:00 |
| Parallel-safe with | 03 (owns `src/player/**`, `public/assets/models/wraith*`, `src/world/greybox*`) |
| Expected deliverables | An animated Wraith model; a kinematic capsule controller with the exact feel numbers; a spring-arm camera; the animation state graph; the interaction system; a greybox test level; feel tests. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** Movement is the joy of the game (bible pillar 2). Dashing, vaulting and gliding across wet rooftops must feel good within 10 seconds, and judges score "fun". Wraith's silhouette must read from 50 m: a long charcoal coat, a high collar and a glowing white-blue harness line down the spine and forearms, plus a half-mask visor in combat. Every other character reuses this prompt's rig and animation pipeline.

**Bible sections to read first:** §4.1 (Wraith), §8.2 (feel numbers, which are exact targets), §10.6 (controls), §11.4 (characters and animation set), §12.1 (three-mesh-bvh).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- Three.js animation system: https://threejs.org/docs/#manual/en/introduction/Animation-system
- Three.js GLTFLoader: https://threejs.org/docs/#examples/en/loaders/GLTFLoader
- Three.js KTX2Loader: https://threejs.org/docs/#examples/en/loaders/KTX2Loader
- three-mesh-bvh (capsule collision example): https://github.com/gkjohnson/three-mesh-bvh
- glTF Transform (meshopt and KTX2 compression): https://gltf-transform.dev/
- Meshy docs: https://docs.meshy.ai/
- Mixamo (animation clips; needs the creator's Adobe account): https://www.mixamo.com/
- Quaternius (CC0 characters and animations): https://quaternius.com/
- CC0 licence: https://creativecommons.org/publicdomain/zero/1.0/
- MDN Pointer Lock: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-game-feel`, `opengame-characters`, `opengame-world-physics`, `opengame-assets`.

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Choose the character route.** Use the first route that works, and record the choice in the handoff:
   - **(a) Meshy** (only if approved in `docs/SERVICES.md`; check credits first): one test generation of Wraith from a text or image prompt built from bible §4.1 and the 02 target. Then the auto-rig plus the animation set.
   - **(b) A CC0 rigged humanoid** (for example from Quaternius), with a modelled coat and collar mesh skinned to the spine. Clips come from Mixamo, if `docs/SERVICES.md` says the creator will download them from their own account (the agent never logs in), or from the CC0 set.
   - **(c) A designed stylised fallback** (bible §11.4): a dark matte body, emissive harness lines and cloth-plane coat panels driven by the spine bones. This is **never** grey capsules.
   - Export one humanoid rig that later NPCs share.
2. **Asset pipeline.** `tools/optimize-glb.mjs` uses glTF Transform: dedup, prune, meshopt, KTX2 (ETC1S for colour, UASTC for normals) and texture resize to 1024. Wraith must be ≤ 3 MB on disk and 8–15k triangles. Serve the Basis transcoder and the meshopt decoder locally from `public/` and point each loader at that copy (OpenGame's Three.js troubleshooting names missing decoders as a top cause of hosted failures). KTX1 ETC/PVRTC textures fail packaging, so use KTX2 only.
3. **Animation set** (bible §11.4): idle, walk, run, sprint, jump start/loop/land, dash, vault, glide, strike 1–3, parry, shockwave, hit, yield, talk idle ×2, gesture ×2.
   - Build an `AnimationGraph` with crossfades of 0.1–0.2 s.
   - Locomotion blends by speed, and stride speed matches ground speed (no foot sliding: measure foot drift < 5 cm per planted step).
   - Strikes come from three clips used in sequence.
4. **Controller** (`player/Controller`): a kinematic capsule (radius 0.35, height 1.8) against BVH-merged static geometry. Implement the bible §8.2 numbers exactly:
   - Run 6 m/s, sprint 9.5 m/s, acceleration 0 → run in 0.12 s.
   - Jump apex 1.6 m, with 120 ms of coyote time and a 120 ms jump buffer.
   - Phase Dash (Q): 6 m in 0.18 s, 0.15 s of i-frames, 0.8 s cooldown, and a streak trail.
   - Automatic ledge vault for ledges ≤ 1.8 m.
   - Glide (gated on ability `ghost2`): hold Space in the air to cap falling at 2.5 m/s.
   - Slopes up to 45° and steps up to 0.35 m. The character never jitters on edges.
   - Expose ability gates through the narrative store's `unlockedAbilities`. **Do not** create a second ability registry: Prompt 06 adds the combat abilities to the same registry, which lives in `player/Abilities.ts`, created here.
5. **Camera rig** (`player/CameraRig`): over the shoulder at 4.2 m distance, 1.6 m height and 0.6 m right offset. Vertical FOV 55° (65° when sprinting, eased). A spring arm with a sphere cast against the world, so it never sits inside geometry. Mouse sensitivity and invert-Y come from settings. A recentre lag of about 0.15 s. Hooks for combat lock-assist (06) and dialogue two-shots (07).
6. **Interaction** (`world/Interactable`): a component with id, prompt text, range (2 m) and a callback. Show an on-screen prompt (for example "E — Read"), using the 02 kit, for the nearest valid interactable in view.
7. **Greybox level** at `?dev=greybox` (dev and capture only): stairs, ledges at 1.0, 1.8 and 2.4 m, 3 m and 6 m gaps, slopes of 30° and 50°, a shallow water plane (splash hook), narrow corridors and low ceilings (camera test) and 3 interactables.
8. **Dev overlay:** speed, grounded state, animation state and input latency.

**Scope guard (other prompts own these; do not build them here):** Combat abilities and enemies (06), levels (05), NPC models (07), audio (10). Only emit events such as `footstep{surface}`, `dash` and `land`, for Prompt 10 to hook.

### E. Acceptance criteria (all must be observed and reported)
Playwright plus capture hooks in the greybox, with scripted key input on the game clock:
1. Holding W for 2.0 s moves 11.3–12.3 m (accounting for acceleration). Sprinting 2.0 s moves 18–19.5 m.
2. Dash covers 6.0 ± 0.3 m in 0.18 ± 0.02 s, and i-frames are active for 0.15 s.
3. The jump apex is 1.6 ± 0.08 m. Jumping 100 ms after walking off a ledge still works (coyote time). Pressing jump 100 ms before landing jumps on landing (buffer).
4. The character vaults the 1.8 m ledge automatically while running, and does not vault the 2.4 m ledge.
5. Along a recorded 60 s path through the corridors, the camera is never inside geometry (sphere test each frame).
6. Input latency, from a keydown event to a change in simulated position, is ≤ 1 simulation step.
7. No foot sliding beyond 5 cm in walk or run (measured on 20 steps).
8. The pointer locks on click and unlocks on Esc, which also pauses the game. With pointer lock refused, free-cursor look turns the camera (test).
9. Screenshots of Wraith at 3 m, 15 m and 50 m: the silhouette reads at 50 m. Compare against the 02 target.
10. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- The controller and camera together take ≤ 0.6 ms of CPU per frame.
- Wraith is 1 skinned mesh with ≤ 3 draw calls.
- The greybox runs at ≥ 120 FPS uncapped on the test machine.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 04 — Wraith: third-person character, movement, camera, animation, input, interaction and game feel — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 05 — Veyra environments.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 04 =====

---

<a id="prompt-05"></a>
## PROMPT 05 — Veyra environments: Old Veyra, the Underline and Glass District, the Spire; lighting, atmosphere, landmarks and streaming

===== BEGIN PROMPT 05 =====

# PROMPT 05 — Veyra environments: Old Veyra, the Underline and Glass District, the Spire; lighting, atmosphere, landmarks and streaming

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier |
| Effort | High |
| Complexity | High (the largest art and perf load) |
| Dependencies | 01, 02 (`LOOK.md`), 04 (controller for walk tests) |
| Time box (WAT) | Fri 02:00 → 06:30 (good to run overnight; see overnight chaining in the index) |
| Parallel-safe with | 03 and 07's writing work (owns `src/world/**` except Interactable, `src/render/**` post and weather, `public/assets/env/**`, `src/content/clues.json`) |
| Expected deliverables | Two dense district spaces (Old Veyra; the Glass District stacked over the Underline) plus the Spire; the rendering recipe; the district loader and streaming; state anchors; all 12 clue objects; trigger and spawn ids for every contract. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** The game reuses carefully built spaces instead of an open world (bible §14.1). **Old Veyra** holds the Prologue, C001 and C003. A single **stacked district** holds the **Underline** canal level (C002) beneath the **Glass District's** sky-bridges and towers (C004, C005), and is relit per area. The **Crownfall Spire** is the finale. Each playable space is about 120×120 m, surrounded by skyline cards of instanced towers so it reads as a megacity. The look is "wet ink on black glass": deep shadow, saturated colour only from practical lights, and rain catching every highlight.

**Bible sections to read first:** §3.5 (districts, colour keys, signature spaces), §5.3–5.9 (where each contract happens), §5.10 (the 12 clues), §8.6 (state changes, for anchors), §11.2–11.3 (rendering recipe, kit), §12.3–12.4 (loading and budgets), §14.1.

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- Three.js docs (InstancedMesh, fog, tone mapping, PMREMGenerator, compileAsync): https://threejs.org/docs/
- Three.js examples: https://threejs.org/examples/
- pmndrs postprocessing (bloom, LUT, vignette): https://github.com/pmndrs/postprocessing
- glTF Transform: https://gltf-transform.dev/
- KTX-Software: https://github.com/KhronosGroup/KTX-Software
- Poly Haven (CC0 textures and HDRIs): https://polyhaven.com/
- Kenney (CC0 assets): https://kenney.nl/assets
- Quaternius (CC0 models): https://quaternius.com/
- Meshy docs (props, optional): https://docs.meshy.ai/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-look`, `opengame-lighting`, `opengame-maps`, `opengame-performance` (and `references/measuring.md`), `opengame-loading` (and `references/threejs.md`), `opengame-depth`, `opengame-scene-audit`.

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Rendering recipe** (bible §11.2, measured against `LOOK.md`):
   - Tone mapping, exposure and an exponential fog tint per district.
   - One shadowed moonlight directional light: a 2048 shadow map on a tight cascade around the player (1024 on Low).
   - Emissive signs and windows from texture atlases.
   - Vertex-colour ambient occlusion baked at build time (`tools/bake-ao.mjs`), or in-shader cavity. No lightmap baking unless time allows.
   - **Wet ground:** roughness puddle masks, a prefiltered cube environment map per district rendered once at load (PMREM), and animated ripple normals in puddles.
   - **Rain:** about 8k instanced streaks following the camera (2k on Low), splash sprites on surfaces, and drips under edges.
   - **Light cones:** additive soft-gradient meshes with scrolling noise under lamps and signs.
   - **Post:** bloom with a threshold; a LUT grade per district; vignette; subtle grain; chromatic aberration only on events (an API hook for 06 and 07).
   - Quality tiers scale the shadow map, rain, bloom, draw distance and pixel ratio. All of it lives in `render/`, with no duplicates.
2. **Modular kit:** building modules (3 heights × 3 styles per district), stairs, rails, pipes, cables, laundry lines, signs, a tram, lamps, crates, canal walls and boats. Build them procedurally in code where that is fast; otherwise use CC0 assets or Meshy props (Meshy only if approved in `docs/SERVICES.md`, within its cap, capped at 12 props). Merge static meshes per chunk; instance repeats; keep collision on a separate merged BVH.
3. **Old Veyra** (Prologue, C001, C003):
   - The prologue rooftop line (3 rooftops, gaps sized for the 04 jump and dash numbers) and Wraith's signal-box hideout, with the carved empty-circle glyph on the locker (clue 1).
   - The Civic Records Hall: a flooded interior with 3 valve stations for the C001 puzzle and a tenants' watch entrance plus a service route.
   - Ivo's printworks under the laundromat.
   - The C003 chase route over laundry-line rooftops, with a glide shortcut.
   - The Sel footbridge memorial (clue 2, the plaque of 37 names; dignified, no imagery of harm).
   - The three-lamp mural (clue 12).
   - Palette: sodium orange, verdigris and brick.
4. **Stacked Glass/Underline district:**
   - **Lower level (the Underline):** a canal market with stalls and boats; the pump cathedral (C002 ambush arena); the Velvet Lock club interior (Lucien's court).
   - **Upper level (the Glass District):** the Meridian Ministry atrium (C004 combat arena) plus the outer sky-bridge (the C004 Ghost path); Rusk's office; the Night Division hangar tower with a climbable vertical route and the rain-swept landing deck (C005 duel).
   - Lighting presets per area. The palettes are magenta, crimson and amber below, and cyan, white and steel above.
5. **Crownfall Spire:** a spiral stair with 3 landing arenas for escalating waves, and the Crown Chamber (bone white, gold, deep night blue) with a dormant core prop and the Shard socket.
6. **Loader** (`world/DistrictLoader`):
   - Load each district on demand behind a loading card that shows a dossier page and a lore quote, with an honest progress bar.
   - Warm shaders with `renderer.compileAsync` before revealing.
   - Prefetch the next district during conversations (hook: `prefetch(id)`).
   - Dispose of the previous district's GPU resources (verify that heap and GPU memory return to baseline).
7. **State anchors** (logic lives in Prompt 09, so only named groups and setters are built here): `lamps.oldveyra`, `lanterns.dominion`, `posters.slots[]` (ivo / wanted / propaganda variants), `patrols.<district>.<density>`, `screens.broadcast[]` (a texture swap: propaganda, Rusk resigns, Lucien address, Ivo broadcast), `crowd.spawns[]`. Add a dev panel to toggle each one.
8. **Clues:** create `src/content/clues.json` with the 12 clues from bible §5.10 (id, district, title, text of 1–3 sentences, linked Insight option). Place each as an Interactable (reusing the 04 component) at a believable spot.
9. **Ids table:** for every contract step, name the spawn points, trigger volumes, encounter arenas and NPC marks (for example `c001.hall.entry`, `c003.chase.path`, `c005.deck.duel`). Write them to `src/content/world-ids.json` with positions; Prompts 06/08 consume this.
10. **Walk test:** Playwright in the capture build follows each contract route spline with the real controller, and must arrive without falling through geometry or getting stuck.

**Scope guard (other prompts own these; do not build them here):** Enemies and encounters (06), state-change logic (09), NPC models (07), sound (10; emit `surface` tags for footsteps only).

### E. Acceptance criteria (all must be observed and reported)
1. Each signature space from bible §3.5 has a screenshot at 1920×1080 on Medium quality in `docs/screens/05/`, each beside its 02 concept target. List which `LOOK.md` statements pass or fail per shot; at least 80% must pass.
2. The route-walk test passes for the Prologue, C001, C002, C003, C004 (both paths), C005 and the Spire.
3. Every id in `world-ids.json` resolves to a real object or position (test). All 12 clues are interactable and show their text.
4. Per district at Medium, 1080p: ≤ 250 draw calls and ≤ 1.2M triangles (these counts are exact on any GPU). Record FPS too, labelled per protocol step 6.
5. District download is ≤ 12 MiB each. Switching districts 5 times leaves JS heap and GPU memory within 10% of baseline.
6. The state-anchor dev toggles visibly change lamps, lanterns, posters, patrol markers and screens (before/after screenshots).
7. No visible z-fighting, floating props or untextured "default material" surfaces in any screenshot. Run the scene-audit approach from `opengame-scene-audit`.
8. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Rain costs ≤ 1.0 ms of GPU on Medium.
- Shadows cost ≤ 2.0 ms of GPU.
- Post costs ≤ 2.5 ms of GPU at 1080p.
- No shader compiles after the loading card is dismissed (check `renderer.info.programs` before and after a 60 s walk).

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 05 — Veyra environments: Old Veyra, the Underline and Glass District, the Spire; lighting, atmosphere, landmarks and streaming — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 06 — Gameplay engine.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 05 =====

---

<a id="prompt-06"></a>
## PROMPT 06 — Gameplay engine: missions and objectives, Resonance combat, abilities, progression, HUD and Hollow List shell

===== BEGIN PROMPT 06 =====

# PROMPT 06 — Gameplay engine: missions and objectives, Resonance combat, abilities, progression, HUD and Hollow List shell

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier |
| Effort | High |
| Complexity | High |
| Dependencies | 04, 05 (`world-ids.json` and the arenas) |
| Time box (WAT) | Fri 06:30 → 10:30 |
| Parallel-safe with | 07 (owns `src/combat/**`, `src/narrative/Missions*`, `src/ui/hud/**`, `src/ui/hollowlist/**`, `src/ui/abilities/**`) |
| Expected deliverables | A data-driven contract/objective framework; enemies and encounters; the full player ability kit; Insight progression with the 9-node tree UI; the HUD; the Hollow List UI; pause; defeat and restart. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** This is what makes the game an action RPG and not a slideshow. Combat is **Resonance**: a fictional kinetic-sonic harness technology. It is short, sharp and stylish, with 30–90 s encounters, readable tells, a parry and a big pulse. **Every enemy is a machine** that collapses into sparks. There is no blood, no human casualties and no real-world weapons or tactics. Progression is an Insight tree with three specialisations (GHOST, MIND, RESONANCE) in which most players must specialise.

**Bible sections to read first:** §5.1–5.2 (resolution effects, Insight options, state), §5.10 (clues → Insight), §8 (all: loop, feel, combat, safety rules, progression), §10.1–10.2 (sitemap, HUD), §10.5 (difficulty and accessibility).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- Three.js docs: https://threejs.org/docs/
- three-mesh-bvh (raycasts and shapecasts for hits): https://github.com/gkjohnson/three-mesh-bvh
- Game accessibility guidelines (difficulty and feedback): https://gameaccessibilityguidelines.com/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-game-feel`, `opengame-enemies`, `opengame-front-end` (HUD from one unit), `opengame-accessibility`.

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
0. **The first minute is judged by an AI playtest** (rules: a 1-minute agent playtest judges depth and effort). Author the Prologue so that: control comes within 5 s of New Game; the HOLLOW cold-open line plays over gameplay; rooftop traversal with on-screen key prompts (no modal tutorial boxes) comes by 30 s; the first drone fight and the Resonance parry and pulse come by about 60 s; the story beats in the signal box come after. Measure it with a stopwatch run and put it in the handoff.
1. **Mission framework** (`narrative/Missions`): a contract is a list of typed steps in `src/content/contracts.json`: `goto`, `interact`, `investigate` (find N Echo-Sense marks), `encounter`, `chase`, `talk`, `choose`, `cutscene` and `transition`. Each step has an objective text, a marker target (from `world-ids.json`), an optional checkpoint and completion events. Build the HUD objective line (small-caps serif plus mono distance) and an off-screen waypoint chevron. Author the Prologue steps fully here as the test case. Prompt 08 authors C001–C005.
2. **Enemies** (`combat/`), each an FSM with telegraphs:
   - **Warden Drone:** hovers and strafes. Its procedure beam has a 0.6 s glowing tell and can be reflected by Aegis. 3 hits.
   - **Warden Frame:** a melee combo with a glowing windup. 6 hits.
   - **Hound:** the Frame rig recoloured red with crude rewiring. Faster, with erratic lunges. 5 hits.
   - **Warden Sentinel** (mini-boss): shield phases that the Shockwave breaks. **[CUT-LINE: a shielded Frame instead]**
   - An aggression matrix so Wardens and Hounds also fight each other (the C003 three-way skirmish).
   - Models: build them procedurally or from CC0 or Meshy parts (spheres with ring lights for drones, mirrored faceplates for frames), following `LOOK.md`. Meshy only if approved in `docs/SERVICES.md`, within its cap, at most 3 models.
   - Defeat: a spark burst, then the machine collapses and fades over 1 s.
3. **Player kit**, added to the existing `player/Abilities.ts` registry:
   - Pulse Strike (LMB): a 3-hit combo with an input window and light lock-assist.
   - Aegis (RMB): a 0.2 s parry window (0.35 s on Story) that reflects beams and staggers melee.
   - Shockwave (R): uses the Resonance meter; area knockback.
   - Echo Sense (F): reveals clues, enemies and routes within 25 m (40 m with MIND II) as an outline and pulse effect.
   - Shadow Step (C, GHOST III): 4 s unseen by Wardens.
   - Overdrive (V, RESONANCE III): 6 s of doubled strike speed and auto-parry.
   - The Resonance meter builds on hits and parries. **Integrity** is 100 and regenerates after 4 s without damage.
4. **Feedback** on the hit frame: 60 ms hitstop, a 3-frame enemy flash, camera shake 0.15 (respect the setting), a radial resonance ripple, and events for layered SFX (`hit{type}`, `parry`, `shockwave`, `enemyDefeated`) for Prompt 10.
5. **Defeat and restart:** a "SIGNAL LOST — RE-SYNC" card, then a restart at the last checkpoint with no penalty. Story difficulty halves incoming damage.
6. **Encounters:** an `EncounterDirector` runs waves from data (arena id, waves, spawn ids, win condition, optional time limit). It gates the arena with Resonance barriers and releases them on a win.
7. **Insight progression:** 1 point at the end of the Prologue, 1 per completed contract 001–005, and 1 per 3 clues found. Show a toast when one is gained.
   - **Ability tree UI [K]:** 9 nodes as in bible §8.5. Tier I is owned from the start. Tier II costs 1 and tier III costs 2. Show costs, locks and descriptions in the 02 kit style. Unlocks write to the narrative store.
8. **Insight-gated dialogue support:** an option is available if `MIND II` is owned **or** its linked clue has been found. Expose `isInsightAvailable(optionId)`; Prompt 07's dialogue runner calls it.
9. **HUD** (bible §10.2): Integrity hairline; the Resonance arc; the objective; ability icons with cooldown rings; a combat-only dot reticle; a rep-change pulse at the top ("DIRECTORATE ▲"). Everything scales from one unit and stays legible at 1024×640.
10. **Hollow List [Tab]:** tabs for Contracts (dossier cards from `characters.json`, with portrait slots, status and resolution stamp), Clues (found and unfound counts), Testimony and Relationships (shown qualitatively). Sixth-card reveal hook: `revealSubject006()`, which Prompt 09 implements.
11. **Pause [Esc]:** Resume, Hollow List, Abilities, Archives (opens the 03 reader over the paused game), Settings, Save, and Quit to title.

**Scope guard (other prompts own these; do not build them here):** Contract content C001–C005 (08), dialogue (07), endings, the finale and district state (09), audio files (10).

### E. Acceptance criteria (all must be observed and reported)
1. The Prologue is playable end to end with the real controller: rooftops, then the first combat (2 Warden Drones), then the Hollow List opens with C001 marked. This is verified with a capture-hook-free Playwright run that uses scripted inputs, plus screenshots.
2. Unit tests pass for damage, the parry window at both difficulties, Insight math (prologue 1, per contract 1, 12 clues = 4) and tree costs (all 9 cost 9; tier III requires tier II).
3. In the greybox, scripted input parries a drone beam (reflected beam damages the drone), and a Shockwave staggers 3 Frames (test).
4. Wardens and Hounds damage each other when the matrix is set to hostile (test).
5. An 8-enemy fight in the 05 atrium needs ≤ 0.8 ms of CPU for AI (CPU timing is meaningful on any machine). Record FPS, labelled per protocol step 6.
6. Dying restarts at the checkpoint within 2 s with the state intact (test).
7. The HUD, ability tree, Hollow List and pause menu are screenshotted at 1920×1080 and 1024×640, with no clipped text.
8. A scan of the content files for gore terms (blood, gore, corpse, kill shot, firearm and model names) returns nothing.
9. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- AI, combat and abilities take ≤ 1.5 ms of CPU per frame with 8 enemies.
- Hit effects are pooled (zero allocations per hit after warm-up).
- Echo Sense costs ≤ 0.8 ms of GPU.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 06 — Gameplay engine: missions and objectives, Resonance combat, abilities, progression, HUD and Hollow List shell — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 07 (if not already running), then Prompt 08.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 06 =====

---

<a id="prompt-07"></a>
## PROMPT 07 — Characters and dialogue: dialogue runner, cinematic presentation, NPCs, portraits, relationships and the complete script

===== BEGIN PROMPT 07 =====

# PROMPT 07 — Characters and dialogue: dialogue runner, cinematic presentation, NPCs, portraits, relationships and the complete script

### A. Prompt identification

| Field | Value |
|---|---|
| Model | ARCHITECT tier (writing quality plus system design) |
| Effort | High |
| Complexity | High |
| Dependencies | 01, 02, 03 (`characters.json`), 04 (rig). Writing can start as soon as 01 is done. |
| Time box (WAT) | Fri 01:30 → 10:30 in session B (writing first; NPC and runner integration from about 06:30, once 04's rig and 05's marks exist) |
| Parallel-safe with | 05, 06 (owns `src/narrative/Dialogue*`, `src/ui/dialogue/**`, `src/content/dialogue/**`, `src/content/endings.json` text, NPC models, `public/assets/portraits/**`, `docs/VO_SCRIPT.md`) |
| Expected deliverables | The dialogue runner and cinematic dialogue UI; NPC models on the shared rig; portraits; every line of dialogue for the Prologue → finale; the epilogue cards; the VO script for Prompt 10; a dialogue lint. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** The five contract people and Nera must not feel like interchangeable NPCs. Each has a distinct **voice signature** that the writing must keep (bible §4), and every contract needs a memorable conversation, a revelation and a consequential choice. The sixth-contract reveal must feel earned through the foreshadowing map (bible §5.11). Dialogue must read like a cinematic production, not generic AI narration.

**Bible sections to read first:** §4 (all characters and voice signatures), §5 (the full contract narratives, including custom options for C002 and C004), §5.11 (foreshadowing), §6 (endings and epilogue rules), §7 (dialogue system, voice direction and VO scope), §8.4 (content guardrails).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- ElevenLabs docs (voice design reference only; generation happens in Prompt 10): https://elevenlabs.io/docs
- fal docs (portraits): https://docs.fal.ai/
- Meshy docs (NPC models): https://docs.meshy.ai/
- glTF Transform: https://gltf-transform.dev/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-characters` (canon sheets, generated people, clips on each rig), `opengame-assets`, `opengame-front-end`, `opengame-accessibility` (subtitles).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Dialogue runner** (`narrative/Dialogue`): loads `src/content/dialogue/<id>.json`. Each node has a speaker, a line, an optional `vo` id, a `radio` flag, conditions (store queries, `isInsightAvailable`), effects (store reducers only) and choices.
   - Choices carry a tone icon (◇ Measured, ◆ Pressing, ✦ Insight, ◯ Silent) and a short paraphrase. Wraith's full line plays after the pick.
   - Track seen nodes. Holding Esc skips nodes already seen.
   - Exactly **one** runner. Prompts 08 and 09 call it.
2. **Presentation** (`ui/dialogue`):
   - Camera: a two-shot rig using the 04 camera hooks (alternating over-the-shoulder framings, with a slow push).
   - Letterbox bars; a speaker name plate in Cormorant small caps; a portrait panel.
   - Subtitles always on, at the settings size.
   - A per-character typewriter speed (Ivo fast, Lucien slow, and so on) and a short per-character voice-texture sound hook for lines without VO.
   - Choice keys 1–4 and the mouse. Click, Space or E advances.
   - Radio lines (HOLLOW, Mara's transmission) use a glitch frame and the HOLLOW empty-circle glyph.
3. **NPCs on the shared 04 rig:** Sera, Lucien, Ivo, Rusk, Mara, Nera, Tamsin, Ledger and a Dominion Steward. Each gets a strong silhouette prop from bible §4: Sera's tagged coat, Lucien's cane and suit, Ivo's taped umbrella and camera, Rusk's high collar, Mara's greatcoat and amber eye ring, Nera's cut-insignia jacket and lamp pendant.
   - Route: Meshy only if approved in `docs/SERVICES.md`, within its cap: 1 test plus at most 9 characters. Otherwise CC0 bases with modelled props and material variants.
   - Each NPC has idle, talk idle ×2 and gesture ×2. ≤ 2.5 MB and ≤ 12k triangles each.
4. **Portraits** (bible §11.5, the ink-wash noir style from `LOOK.md`): a 3:4 dossier portrait and a square bust for the 7 main characters and 2 support characters.
   - Route: fal only if approved in `docs/SERVICES.md`, within its cap: at most 2 candidates per character, choosing 1 (≤ 18 images). Keep the faces consistent with the 3D models' look, and give Wraith a visible scar on his signing hand in the dossier art.
   - Fallback: stylised silhouettes with a rim light and halftone, rendered from the 3D models in-engine.
   - Write the paths into `characters.json`.
5. **Write all dialogue** into JSON, following bible §5 and §7 beat for beat:
   - The Prologue (the two offers).
   - Six HOLLOW briefings.
   - C001–C005 conversations, each with its revelation, ✦ Insight options (linked to the clue ids in `clues.json`), and DELIVER/SURRENDER/SHELTER, or the custom choices for C002 (Accept His Hand / Deliver Him / Shelter the Ledger) and C004 (Deliver to inquiry / Surrender to Lucien / Shelter the Order, which requires a prior Testimony or the Insight option).
   - The exact numeric effects from bible §5.1 and §5.4–5.8. Every custom option is stored as DELIVER, SURRENDER or SHELTER per bible §5.1. Every SHELTER, custom ones included, gives rel.nera +1. Every non-SHELTER gives Public −1 unless the bible says otherwise.
   - The receiver rule: SURRENDER goes to Lucien if he is free, otherwise to Ledger (write both variants of every surrender line). DELIVER goes to Mara's network.
   - The cast-state rule (bible §6.4): ending and epilogue lines never show a person free if they are in custody. Write variants where needed, for example ending B with Lucien delivered (the empty chair).
   - The C005 three revelations, with `shard_revealed`.
   - The Crown Chamber conversation with Nera. At rel.nera ≥ 1 she speaks his name: the subtitle shows "—" and the dialogue sets a `duckName` cue for Prompt 10.
   - The final Shard choice lines, the 3 ending sequences' lines, 15 epilogue card variants (5 people × 3 resolutions) in `endings.json`, and crowd and NPC barks for district states (bible §8.6).
   - Keep each voice signature: Wraith uses at most 2 sentences per line except in Nera scenes; Rusk never says "I"; Lucien says "friend"; Ivo self-interrupts; Mara uses short clauses and says "Kid" exactly once.
6. **`docs/VO_SCRIPT.md`:** the Tier 1 lines (about 25) and Tier 2 lines (about 15) from bible §7.3. Each row has the line id, character, line, direction (emotion, pace, radio or clean) and the intended filename.
7. **`npm run dialogue-lint`** (`tools/dialogue-lint.mjs`), added to `verify`:
   - Every node is reachable, and every choice leads to a valid node or ending.
   - Every effect and condition references a known store key, clue id or ability.
   - Each contract has its three resolutions.
   - Voice rules: Wraith line length; Rusk never says "I".
   - A banned-content list (graphic violence terms, real weapon names).
   - Canon terms checked against `timeline.json` and `characters.json`.

**Scope guard (other prompts own these; do not build them here):** Mission steps and placing NPCs in levels (08), ending sequences and finale gameplay (09), audio generation (10).

### E. Acceptance criteria (all must be observed and reported)
1. `npm run dialogue-lint` passes. Deliberately breaking one link makes it fail (prove the check works).
2. A test harness (`?dev=dialogue&id=c001`) plays every conversation. Each choice path reaches its end and applies exactly the bible's effects (unit test per contract; compare the store diff against bible §5 numbers).
3. An Insight option shows when MIND II is owned, shows when its clue is found, and is hidden otherwise (test).
4. The C004 Shelter option is unavailable with 0 Testimonies and no Insight, and available with 1 Testimony (test).
5. Screenshots of a dialogue at 1920×1080 and 1024×640: letterbox, name plate, portrait, subtitle and choices are all legible, with nothing clipped.
6. Each of the 9 NPCs stands animated in the 05 district at their mark (screenshot sheet), with no T-poses and no clipping props.
7. Portrait sheet `docs/screens/07/portraits.png`: consistent style; every face matches its bible description.
8. The handoff includes three short excerpts (Lucien's offer, Rusk's reveal, Nera's "going the wrong way" line) for the creator's quality read.
9. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Starting a dialogue takes ≤ 50 ms (preload portraits for the next conversation when its contract starts).
- The dialogue camera never clips geometry.
- NPCs use shared materials where possible. ≤ 4 NPCs are visible with ≤ 12 draw calls in total.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 07 — Characters and dialogue: dialogue runner, cinematic presentation, NPCs, portraits, relationships and the complete script — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 08 — The five contracts: campaign assembly.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 07 =====

---

<a id="prompt-08"></a>
## PROMPT 08 — The five contracts: playable campaign assembly (Prologue, then 001–005), ledger, discoveries and branching decisions

===== BEGIN PROMPT 08 =====

# PROMPT 08 — The five contracts: playable campaign assembly (Prologue, then 001–005), ledger, discoveries and branching decisions

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier |
| Effort | High |
| Complexity | High (integration) |
| Dependencies | 05, 06, 07 |
| Time box (WAT) | Fri 10:30 → 14:30 |
| Parallel-safe with | Prompt 10's audio *generation* only (owns `src/content/contracts.json` C001–C005 and `src/narrative/contracts/**`) |
| Expected deliverables | C001–C005 fully playable in sequence after the Prologue, with objectives, investigation, encounters, routes, conversations, resolution stamps and immediate consequences; an automated campaign bot; contract timing data. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** Five compact, memorable, genuinely interactive contracts of about 2.5–3.5 minutes each. Each has an introduction (a HOLLOW briefing), a distinct place, an objective, an investigation or traversal beat, an action beat, a conversation with a revelation, a consequential resolution and a link to the mystery. The game must play as a coherent campaign, not a menu of scenes.

**Bible sections to read first:** §5.1–5.10 (every contract beat, effects and consequences), §8.5 (build-specific routes), §8.6, §14.1 (scope).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- Playwright: https://playwright.dev/
- Three.js docs: https://threejs.org/docs/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-verification` (the owner's exact path), `opengame-game-feel`, `opengame-stability`.

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Author each contract's steps** in `contracts.json` using the 06 step types, the 05 ids and the 07 dialogue ids. Each step has a checkpoint.

   | Contract | Steps |
   |---|---|
   | C001 The Architect (Old Veyra) | HOLLOW briefing → reach the Records Hall → tenants' watch (talk option, or the Echo Sense service route) → the 3-valve pump puzzle (timed with Phase Dash) → a Warden Drone/Frame encounter in the flooded hall → the Sera conversation (03:12 vs 03:40 revelation) → resolution |
   | C002 The Kingmaker (Underline) | Briefing → canal market traverse → Hound ambush at the pump cathedral, whose defeat drops the Horizon-serial evidence (clue 5) → the Velvet Lock audience → custom choice. "Deliver Him" triggers a short escape fight with bodyguard Hounds. |
   | C003 The Witness (Old Veyra) | Briefing → raided printworks → an Echo Sense trail of 3 marks (film canisters, heat prints) → the rooftop chase (Ivo runs on a spline with rubber-banding, and the glide shortcut if GHOST II) → the three-way skirmish (Wardens vs Hounds vs Wraith) at the footbridge memorial → conversation → resolution |
   | C004 The Minister (Glass) | Briefing → the Ministry, either by the **Ghost path** (sky-bridge, Warden scan cones, Shadow Step if GHOST III; detection triggers a fallback fight) or the **Resonance path** (atrium fight plus the Sentinel) → Rusk's office (the signature reveal) → custom choice |
   | C005 The Handler (Glass, hangar tower) | Briefing (glitched HOLLOW) → vertical climb → the **harness duel** with Mara (an FSM: parries and taunts; phase 2 below 75%; every hit lands on her visible harness-field shell, never her body; at 50% she lowers it and yields) → conversation (3 revelations, `shard_revealed`) → resolution → the sixth dossier arrives (call `revealSubject006()`, which 09 implements; until then, a stub) |
2. **Resolution screen:** a dossier with an animated DELIVERED / SURRENDERED / SHELTERED stamp (or the custom label), an effects summary written in diegetic language ("The Directorate will remember this."), a rep pulse and Insight gained. Then the transition to the next contract (ink-wipe, loading card with a lore quote, briefing).
3. **Immediate consequences**, using the 05 anchors through a thin call. Prompt 09 then generalises it into the state applier, so keep this in one function, `applyContractConsequences(id)`, that 09 will absorb:
   - C001 Shelter: lamps on in Old Veyra.
   - C001 Deliver: more Directorate checkpoints.
   - C001 Surrender: red Dominion lanterns spread into Old Veyra.
   - C003 Shelter: Ivo's posters appear.
   - C004 Shelter: Rusk resigns on the broadcast screens.
4. **Hollow List:** contract statuses, stamps, unlocked dossier details, clues and testimony update live.
5. **Campaign bot** (`tests/campaign.spec.ts`, capture build): for each of 4 policies (all-Deliver, all-Surrender, all-Shelter, mixed), run Prologue → C005 by teleporting along step markers, completing interactions, using `skipEncounter` for fights, and choosing per the policy. After each contract, assert the store matches the expected effects table, nothing soft-locks, and the next contract loads.
6. **Timing:** log the time per contract in a dev run with real play by the agent (scripted inputs, no skips) for C001 and C003 at least. Targets are 2.5–3.5 min. Adjust distances and enemy counts.

**Scope guard (other prompts own these; do not build them here):** The finale, C006, endings, the general district-state applier and save integration (09); audio (10).

### E. Acceptance criteria (all must be observed and reported)
1. The campaign bot passes all 4 policies. The store diff after each contract matches bible §5 exactly (table in the handoff). In the all-Deliver policy, C004 and C005 surrenders are never offered to an absent Lucien (Ledger receives them instead; test).
2. A full **real-input** run by the agent of the Prologue and C001 (no capture hooks) completes, with screenshots of each step.
3. Each build-specific route works: C001 talk vs Echo route; C003 glide shortcut; C004 Ghost path (complete without combat when undetected) and Resonance path (test).
4. Mara's duel: no hit ever shows on her body mesh (hit events only target the field collider; test). She yields at 50%.
5. Each contract's consequences are visible on re-entering its district (before/after screenshots).
6. Contract durations are within 2.5–4 min in the timing log, or the deviations are explained.
7. No console errors over a full bot run. Heap after C005 is within 15% of heap after C001.
8. **Creator checkpoint:** ask the creator to play the Prologue and C001 on `npm run preview`, and record their notes in the handoff. Do not block on it if they are unavailable.
9. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Contract transitions take ≤ 5 s from the stamp to control.
- No frame over 50 ms during a contract after the loading card.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 08 — The five contracts: playable campaign assembly (Prologue, then 001–005), ledger, discoveries and branching decisions — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 09 — Factions, district state, saves, the sixth contract and endings.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 08 =====

---

<a id="prompt-09"></a>
## PROMPT 09 — Factions, district state, saves, the sixth-contract revelation, the finale and all three endings

===== BEGIN PROMPT 09 =====

# PROMPT 09 — Factions, district state, saves, the sixth-contract revelation, the finale and all three endings

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier (have an ARCHITECT-tier reviewer read the ending logic tests once) |
| Effort | High |
| Complexity | High |
| Dependencies | 08 |
| Time box (WAT) | Fri 14:30 → 18:30 (Tier 1 first, by 17:30; Tier 2 only if time remains before the 19:00 deploy) |
| Parallel-safe with | Prompt 10's audio generation only (owns `src/narrative/DistrictState*`, `src/narrative/Finale*`, `src/ui/endings/**`, C006 in `contracts.json`, save integration) |
| Expected deliverables | The general district-state applier; rep-change feedback; save integration (autosave, manual slot, Continue); the C006 reveal; the Spire ascent; the Crown Chamber choice with the secret-ending gate; the 3 ending sequences; epilogue cards; the City Ledger; credits; book unlocks; an ending test matrix. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** Choices must visibly change the city, and the campaign must end. The sixth dossier, SUBJECT 006: WRAITH, is the climax. The final choice is what to do with the **Crown Shard**: **A. The Guardian of Veyra** (give it to the Directorate; always available), **B. The Sovereign of Veyra** (to the Dominion; always available) or **C. The Free City** (split it into three district keys and broadcast every Testimony; hidden unless Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). The secret ending depends on choices across the whole campaign, not on one final line. When C is not earned, a blurred line "[There may have been another way]" hints to replayers.

**Bible sections to read first:** §5.9 (C006 and the Crown Chamber), §6 (all of the ending logic, sequences and epilogue), §8.6 (district state), §8.7 (save and replay), §10.1 (ending flow), §13 (book unlocks).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- OpenGame saves guide (fixed key, write as progress happens, test on the published game): https://docs.opengame.io/guides/saves
- MDN localStorage: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
- Playwright: https://playwright.dev/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-sdk` (`references/saves.md`), `opengame-stability`, `opengame-verification`.

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **District state applier** (`narrative/DistrictState`): a pure function from the store to an anchor state, applied when a district loads and when state changes. Absorb Prompt 08's `applyContractConsequences` and delete that duplicate.
   - Old Veyra lamps (C001 Shelter).
   - Dominion lantern spread (Dominion rep ≥ 3 or C001 Surrender).
   - Posters: Ivo's broadsheet (C003 Shelter) or wanted posters of Wraith (C003 Deliver/Surrender).
   - Patrol density (Directorate rep).
   - Broadcast screens (Rusk's resignation, propaganda, Lucien's address).
   - Crowd reactions and barks from 07, by rep.
   - Unit-test the mapping.
2. **Rep feedback:** a top-of-screen pulse ("DIRECTORATE ▲ / DOMINION ▼ / VEYRA ▲") using the 02 toast. Show rep qualitatively in the Hollow List.
3. **Saves** (extend `core/Save` from 01; no new system):
   - Autosave at contract start, contract end and each checkpoint.
   - One manual slot from the pause menu.
   - Continue on the title loads the latest save.
   - The schema version and migration are tested.
   - Writes happen as progress happens, under the fixed key `crownfall.save.v1`, with no build id in the key, so later versions load the same save.
4. **C006 reveal:** `revealSubject006()` slides a new dossier card into the Hollow List with Wraith's own portrait, the text "Contract 006. Subject: Wraith. Charge: Crownfall. Status: unfinished.", a glitch and audio hooks (`reveal` event), and the Spire coordinate.
5. **Spire ascent:** the faction that sends forces is the one with the lowest rep, or both if both are ≤ 0. Escalating waves across the 3 landings, ending with a Sentinel (Directorate) or a Hound Alpha (Dominion, a larger red Frame variant). It uses the 06 `EncounterDirector`.
6. **Crown Chamber:** run the 07 Nera conversation (the name moment fires the `duckName` event when rel.nera ≥ 1). Then the final choice UI: three options from `availableEndings()` (01). If C is unavailable, show the blurred "[There may have been another way]" line, which is not selectable.
7. **Build tiers (bible §6.4). Finish Tier 1 for all three endings before starting any Tier 2 work.**
   - **Tier 1:** a distinct in-engine final frame per ending (A: the Ministry rooftop in white Spire light; B: the Velvet Lock in crimson; C: dawn on the Sel footbridge, three Spire lights), plus ending text, music cue event, epilogue cards, City Ledger, credits and return to title.
   - **Tier 2:** authored camera paths and staging.
   - Apply the **cast-state rule**: a person in custody never appears free. Ending B with Lucien delivered shows the empty chair that Wraith takes.
   **Ending sequences**, staged in engine with authored camera paths, the Spire light colour (white, crimson, or split into three lights), and music cue events for Prompt 10:
   - **A:** Wraith on the Ministry rooftop in uniform (Mara as his deputy if she was DELIVERED); Nera leaves.
   - **B:** the Velvet Lock, with Wraith in the shadow behind Lucien's chair; Nera publishes the Subject 006 file.
   - **C:** the Spire splits into three lights; Ivo's broadcast; Tamsin's councils; dawn on the Sel footbridge with Nera (the game's first sunrise).
   - Then the epilogue cards (5, from the `endings.json` variants by resolution), then the **City Ledger** (reputations, testimonies, clues x/12, abilities, play time, "Endings discovered x/3"), then credits, then the title.
   - Write `endingsSeen` and unlock the book's Three Futures essay and afterword.
8. **Contract Select** from the title after the first ending, replaying from the saved snapshot at each contract's start. **[CUT-LINE]**
9. **Ending matrix test** (`tests/endings.spec.ts`, unit): enumerate all resolution combinations for C001–C005 (3^5 = 243) × Insight/clue variants that affect C002/C004/C005 Shelter eligibility. Compute the expected availability from bible §6.1 and compare with `availableEndings()`. Assert that C is reachable in some paths and unreachable when fewer than 3 Shelters happen.
10. **Ending bot:** extend Prompt 08's campaign bot to reach and finish each of A, B and C, and assert the ledger screen and the book unlocks.

**Scope guard (other prompts own these; do not build them here):** Audio and music files (10), visual polish passes (10), deployment (11).

### E. Acceptance criteria (all must be observed and reported)
1. The ending matrix test passes.
2. The bot reaches all 3 endings. Screenshots of each ending's final frame are placed beside the 02 targets. Tier 1 is complete for all three before any Tier 2 work (state the tier reached in the handoff). Ending B in a run with Lucien delivered shows the empty-chair variant (screenshot).
3. With an all-Deliver or all-Surrender campaign, C shows as the locked blurred line (screenshot). With all-Shelter, C is selectable.
4. A save made mid-C003, followed by a reload, resumes at the last checkpoint with the identical store (deep-equal test). A corrupted save gives a notice and a fresh start, not a crash.
5. The district state differs visibly between an all-Deliver and an all-Shelter run (paired screenshots of Old Veyra and the Glass broadcast screens).
6. After ending A, the book shows "The Guardian" unsealed and the others still sealed (test).
7. **A complete real-input playthrough from New Game to an ending** by the agent, with capture hooks allowed only to skip combat, in one browser session with no reloads. Report the total time (target 15–20 min without skips).
8. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Ending sequences hold ≥ 55 FPS.
- The City Ledger and credits are DOM over a paused or dimmed canvas.
- A save write takes ≤ 5 ms with no visible hitch.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 09 — Factions, district state, saves, the sixth-contract revelation, the finale and all three endings — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 11 in FIRST-PUBLISH mode (first approved deploy by Fri 19:00 WAT), then Prompt 10 (integration) while review runs.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 09 =====

---

<a id="prompt-10"></a>
## PROMPT 10 — Cinematic polish: original music, SFX, character voices, mixing, transitions, VFX and animation refinement

===== BEGIN PROMPT 10 =====

# PROMPT 10 — Cinematic polish: original music, SFX, character voices, mixing, transitions, VFX and animation refinement

### A. Prompt identification

| Field | Value |
|---|---|
| Model | BUILD tier (have an ARCHITECT-tier reviewer judge the final mix and the opening/ending sequences) |
| Effort | High |
| Complexity | High |
| Dependencies | 09 (wiring); 07's `docs/VO_SCRIPT.md` (generation can start earlier) |
| Time box (WAT) | Generation in session B Fri 10:30 → 16:00; integration in session A Fri 19:30 → Sat 01:30 (after the FIRST-PUBLISH deploy is uploaded) |
| Parallel-safe with | 08 and 09 during generation only (owns `src/audio/**`, `public/assets/audio/**`, `tools/gen-audio*`, the VFX polish in `src/render/fx/**`) |
| Expected deliverables | The audio manager with buses, ducking, the radio filter and lazy loading; a procedural fallback; generated and licensed music, SFX and VO, normalised; full event coverage; transitions; the opening cold-open and ending polish; VFX and animation refinement. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** Sound is a first-class requirement. We need an original title theme built on a 5-note minor "Contract" motif with a falling fourth at the end; a district colour for each area (glassy FM bells and high strings for Glass; upright bass, brushed drums and muted trumpet for the Underline; detuned piano and a tram bell for Old Veyra; choir pads for the Spire); emotional underscore; three different ending themes (A: clean major orchestral; B: slow sultry jazz; C: solo piano swelling to the full ensemble); recognisable voices; radio comms; and distinct UI sounds. Dialogue must sound like a cinematic production. The game must still ship with sound if generation fails, through the procedural fallback.

**Bible sections to read first:** §7.2–7.3 (voice direction and VO scope), §9 (all: identity, asset list, mix rules, fallback, sponsor tools, honesty), §10.3 (transitions), §11.2 (VFX), §6.2 (ending tones).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- ElevenLabs: https://elevenlabs.io/
- ElevenLabs docs (text to speech, voice design, sound effects, music; check plan licence terms): https://elevenlabs.io/docs
- fal docs (audio models, if used; check each model's licence): https://docs.fal.ai/
- MDN Web Audio API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- FFmpeg documentation (loudnorm, encoding): https://ffmpeg.org/documentation.html

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-audio` (and `references/mix-notes.md`, `references/qa-without-ears.md`), `opengame-game-feel`, `opengame-characters` (animation refinement), `opengame-look` (VFX near the lens).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Audio manager** (`audio/`, one system):
   - Buses: master, music, ambience, sfx, voice. The volume sliders from settings feed the buses.
   - Music layers stay stem-synced (exploration/combat crossfade within 1 bar).
   - Ducking: music −6 dB under VO.
   - Radio chain: a 300 Hz–3.4 kHz band-pass, light waveshaper distortion and a 30 ms static pre-roll, so one source file can play clean or as radio.
   - No sound before the title's first key or click (autoplay policy).
   - Lazy loading per district. Before the title, load only the UI sounds and the title theme intro (≤ 600 KB).
   - The `duckName` event cuts all buses for the name moment.
2. **Procedural fallback** (`audio/procedural`), always present and used when a file is missing:
   - Rain from filtered noise with droplet clicks.
   - Synth pads.
   - A sequencer that plays the Contract motif.
   - UI clicks.
3. **Generation** (tools only, `tools/gen-audio.mjs`; key in `.env.local`). Only if ElevenLabs (or another audio service) is approved in `docs/SERVICES.md`. **Before anything else:** check the plan, credits and the licence terms for commercial use of TTS, SFX and music output. Post the job list with the estimated credits. Stay within the approved cap; anything beyond it needs the creator's yes. If no audio service is approved, skip to the procedural route (step 2), offline-rendered to files, plus CC0 SFX.
   - **VO:** design 8 voices from bible §7.2 (Wraith, HOLLOW/Nera, Sera, Lucien, Ivo, Rusk, Mara, Broadcast). Prove the route with one Wraith line. Then generate Tier 1 (about 25 lines), then Tier 2 (about 15), from `docs/VO_SCRIPT.md`. At most 2 takes per line. Pick the takes, and write ids that match the dialogue JSON `vo` fields.
   - **SFX:** footsteps by surface (wet concrete, metal, water); dash; jump and land; vault; glide; strike ×3; parry; shockwave; beam; enemy hit; spark collapse; UI (hover, select, open and close dossier, stamp, typewriter); radio static; plus ambience loops (rain ×3, city hum, canal, market crowd, rooftop wind, indoor hall). Use generated or CC0 sounds.
   - **Music:** title theme (2:00 loop), 3 district beds (1:30), combat layer (1:00, stem-synced to the beds' tempo), conversation underscore, reveal sting, 3 ending themes (1:30), credits. Use a generator **only if** its licence allows commercial use in games. Otherwise compose with the procedural sequencer and render it offline to files, or use CC0 music recorded in the ledger. **Never** use unlicensed tracks.
4. **Mastering** (`tools/master-audio.mjs`, ffmpeg):
   - Music at −18 LUFS integrated and VO at −16 LUFS, true peak ≤ −1 dBTP.
   - Trim silence. Make loops seamless (crossfade at the loop points).
   - Encode MP3 (decided for universal browser support): music 128 kbps stereo, VO 96 kbps mono, SFX 96–128 kbps.
   - Write a report table.
5. **Coverage:** map every gameplay event (from 04, 06, 07, 08 and 09) to a sound. `tools/audio-coverage.mjs` fails `verify` if an emitted event type has no mapping.
6. **Transitions and sequences:**
   - Polish the opening (black screen, rain, the HOLLOW line, then the title card) and each ending's timing to its music cue.
   - Use the ink-wipe, the stamp and the rain dissolve consistently.
   - Camera transitions into and out of dialogue are eased with no pops.
7. **VFX polish:** the dash streak, the parry flash, the shockwave ripple, the spark collapse, the Echo Sense pulse, the HOLLOW glitch, splash and drip timing, and the Mara harness-field crack. Respect the flash-reduction setting (cap full-screen flashes at 3 per second, and soften them).
8. **Animation refinement:** fix blend times, foot sliding, NPC idle variety and turn-in-place. Each fix names its before and after numbers.
9. **Ledger:** a row for every audio file (tool, model or voice, licence, date). Update `credits.json`.

**Scope guard (other prompts own these; do not build them here):** Gameplay rules (06), dialogue text (07; only change the `vo` ids), deployment (11).

### E. Acceptance criteria (all must be observed and reported)
1. The mastering report shows every music file at −18 ± 1 LUFS and every VO file at −16 ± 1 LUFS, with true peak ≤ −1 dBTP. No clipped samples. No silent files (ffmpeg `volumedetect` table in the handoff).
2. The audio coverage check passes (0 unmapped events).
3. No AudioContext is started before the first user gesture (a Playwright test checks the context state on the title before and after the key).
4. Renaming the audio folder still gives a playable game with procedural sound (the fallback test passes).
5. The volume sliders change their buses and persist after a reload (test).
6. Radio lines use the filter chain (spectral check: energy above 4 kHz is ≥ 20 dB lower than on the clean version).
7. Bytes before the title remain ≤ 3 MiB in total. All audio files together are ≤ 40 MiB.
8. A 60 s screen-and-audio recording of the opening and one of an ending are saved in `docs/screens/10/` for the creator's review.
9. Every audio file is in the ledger, and a test checks that every file in `public/assets/audio` has a ledger row.
10. `npm run verify` and `npm run smoke` pass.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Audio decoding happens off the critical path (decode on district load behind the loading card).
- ≤ 32 simultaneous voices.
- The audio thread shows no underruns in Chrome's media log during the 8-enemy fight.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 10 — Cinematic polish: original music, SFX, character voices, mixing, transitions, VFX and animation refinement — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: Prompt 11 in FINAL mode.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 10 =====

---

<a id="prompt-11"></a>
## PROMPT 11 — QA, performance, accessibility, browser compatibility, OpenGame review preparation, release metadata and the approved deploy/publish

===== BEGIN PROMPT 11 =====

# PROMPT 11 — QA, performance, accessibility, browser compatibility, OpenGame review preparation, release metadata and the approved deploy/publish

### A. Prompt identification

| Field | Value |
|---|---|
| Model | ARCHITECT tier (gatekeeper and adversarial reviewer); BUILD tier may do the fixes |
| Effort | High |
| Complexity | Medium–High |
| Dependencies | 09 for FIRST-PUBLISH mode; 10 for FINAL mode |
| Time box (WAT) | FIRST-PUBLISH: Fri 18:30 → 19:30 (approved deploy by 19:00; publish when review passes, target 21:00, hard latest Sat 00:00). FINAL: Sat 01:30 → 05:30; last update deploy by Sat 07:00. |
| Parallel-safe with | 12's planning and capture only (owns fixes anywhere, `docs/RELEASE.md`, `opengame.json` metadata) |
| Expected deliverables | A QA report with evidence, performance and compatibility results, the compliance audit (C1–C21) with proof, release metadata, the creator's approval, a deployed and published entry (FIRST-PUBLISH), then an approved update (FINAL). |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** **Run this prompt twice.** In **MODE = FIRST-PUBLISH** (right after Prompt 09), get a complete, compliant game published as the jam entry early, because only published entries are judged, a private preview is not a submission, review takes time, and the version that is live at the close is the one judged. In **MODE = FINAL** (after Prompt 10), verify the polished build and deploy it as an update; a redeploy of a live entry goes live by itself once review passes, and keeps the jam entry. **State the mode in your first line.** The creator must give an explicit yes before every `opengame deploy` and every `opengame publish`.

**Bible sections to read first:** §0 (all compliance and deadline rules), §10.5 (accessibility), §12.4 (budgets), §12.5 (CLI commands), §14 (scope and freeze).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- OpenGame packaging rules and checks (archive, entry, boot, net, size, tti, mem, fps, desktop): https://docs.opengame.io/guides/packaging
- OpenGame jams (entering, tracks, sponsors): https://docs.opengame.io/guides/jams
- Updating a live game (update title and notes): https://docs.opengame.io/guides/updating#tell-players-what-changed
- OpenGame saves (test saves on the published game): https://docs.opengame.io/guides/saves
- Jam entries page (the creator manages sponsor links): https://opengame.io/jam/entries
- WCAG 2.2 quick reference: https://www.w3.org/WAI/WCAG22/quickref/
- Game accessibility guidelines: https://gameaccessibilityguidelines.com/
- Playwright: https://playwright.dev/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-deploy` (the whole procedure), `opengame-jam` (eligibility, tracks, models used, sponsor tracks, the Meshy X post), `opengame-verification`, `opengame-performance` (and `references/measuring.md`), `opengame-stability`, `opengame-accessibility`, `opengame-quality-bar` (the nineteen cheap tells, scored bluntly).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **State the mode.** Check the clock in WAT against the gates: first deploy 19:00 Fri, publish target 21:00 Fri (hard latest 00:00 Sat), freeze 06:00 Sat, last update deploy start 07:00 Sat (hard latest start 08:30), close 08:59 Sat. The rules (§02) say a deploy that starts before the close counts, and may finish review and go live within 24 h. Quotas: 5 deploys per rolling 24 h, 5 submissions per UTC day, 10 bot playtests per 24 h; budget them. **In FIRST-PUBLISH mode, a complete-but-rough game beats a late polished one:** run steps 2, 7 and 9–11, and do only the parts of steps 3–6 that fit before 19:00. If time is short, apply bible §14.4 cuts in order and record them.
2a. **Automated-review rehearsal:** from a cold load, press Enter twice. Does Wraith take control within 5 s, and do the controls do something visible within 20 s (the bot playtest)? Does the first minute show traversal, an ability, a fight and the story hook (the 1-minute agent playtest that judges depth and effort)? Fix whatever fails first.
2. **Verification** (`opengame-verification`): play the creator's exact path. New Game → an ending with real input. Continue after a reload. The Archives before any save. Settings changes. Pause and Quit to title and back. Then one bot run per ending.
3. **Cheap-tells pass:** score the build against `opengame-quality-bar`'s nineteen cheap tells and the `LOOK.md` statements with blunt pass/fail. Fix the top 5 failures that fit the time box.
4. **Performance** (cold cache and an empty shader cache, per `references/measuring.md`):
   - Bytes before the title and before the first playable frame.
   - Time to title and time to playable (with Chrome throttled to 20 Mbit).
   - Per district at Medium and 1080p: FPS median and 1% low, draw calls, triangles.
   - The JS heap over a 15-minute soak.
   - Any long tasks over 50 ms.
   - Fix regressions against the F budgets.
5. **Compatibility:** latest Chrome, Edge and Firefox on desktop, run here with Playwright engines. Safari or WebKit through Playwright WebKit, plus a creator check on a real Mac if available. All 5 window sizes plus live resizing during gameplay, dialogue and the book. Test 125% and 150% OS/browser zoom. A trackpad-only mouse sanity check (the creator, if possible).
6. **Accessibility (bible §10.5):**
   - Subtitles: always on, with size options.
   - Input: a remap that swaps, keyboard-only menus and a second pause key.
   - Motion and flash: a camera shake toggle and flash reduction.
   - Camera and difficulty: sensitivity and invert-Y, plus Story difficulty.
   - Colour is never the only signal (rep arrows plus words; stamp labels).
   - A visitor who cannot play gets a message saying why (WebGL2 missing → a styled message, not a blank page).
7. **Compliance audit:** re-verify bible §0.3 C1–C21 with evidence for each row (a command output, test name or screenshot) in `docs/RELEASE.md`.
   - Run `opengame check . --build --json` and clear all `fault: game` findings. A `heuristic` finding is checked against its evidence first.
   - Confirm: index.html at the root; no external requests at runtime; no keys in `dist/` (scan); no ads, payments, crypto, tracking or session recording; no login, account or email prompt; no iframes, forms or popups; `kind: game`; every asset in the ledger with a valid licence.
8. **Release metadata:** prepare `docs/RELEASE.md` with:
   - the title (3–40 characters; "The Last Contract: Crownfall" is 28);
   - a tagline of at most 140 characters ("Five contracts. One city. No innocent decisions.");
   - a description of 40–1,000 characters, written as a spoiler-free pitch;
   - the genre and players;
   - the update title and notes (FINAL mode);
   - the jam track (find the RPG track slug with `opengame jams --json` and `opengame jams <slug> --json`);
   - a **draft** "Models used" list built from `ASSET_LEDGER.md`, for the creator to confirm (never guess);
   - the sponsor tracks the ledger makes eligible, and what each needs (the sponsor account email from the creator; for Meshy, a link to the creator's own X post with a short video of the game and the Meshy workflow, tagging @MeshyAI);
   - page media from the capture build: a banner (16:9, 1920×1080 or larger, title and subject inside the safe area, which loses 3.4% top and bottom), a share image (1200×630) and 6–10 gallery images (16:9, 1920×1080, HUD on and off). Upload them with the CLI's media command (check `opengame help --json` for its exact form) or have the creator use the Page tab, **only after the creator's yes**.
9. **Approval gate (STOP):** show the creator the build summary, the QA results, the title, description, track and draft models, and the entry-count warning (a new game uses 1 of 2 entries; 5 deploys per rolling day). Ask: *"Deploy this build as a private preview for review?"* Proceed only on an explicit yes.
10. **Deploy:** `opengame check . --build --json`, then `opengame deploy . --wait --json`. Give the creator `data.deploymentUrl`, `data.previewUrl` and `data.releaseId`. **Test the private preview inside OpenGame's own player, not just locally:** does the pointer lock work (or the free-cursor fallback engage), does audio start after the first key, is keyboard focus captured, and does the window resize? Ask the creator to do this on their machine if you cannot. **Real-GPU measurement:** ask the creator to press F9 in the preview during the Atrium fight and the Old Veyra rain, and to report the median and 1% low. Record them in `RELEASE.md`. Then follow with `opengame status --watch --timeout 60 --json`. On `fault: game` findings: fix, re-check, and ask again before redeploying.
11. **Publish (FIRST-PUBLISH mode):** when `data.review.state` is `awaiting_details`, ask the creator: *"Publish and enter the jam with track X and models Y (and sponsor tracks Z)?"* On a yes, run `opengame publish --track <track> --models <list> [--sponsor <s> --sponsor-email <s>=<email the creator typed>] [--sponsor-post meshy=<their X link>] --json`, or give them `data.review.url` to do it themselves. **Never** run `opengame submit` to enter the jam. Report `data.url` once it is live. Test saves on the published URL: play, reload, Continue.
12. **FINAL mode:** a redeploy of the live entry publishes by itself after review, so the approval question is *"Deploy this update to the live entry?"* Pass `--update-title` and `--notes`. Never deploy after Sat 07:00 WAT without the creator's explicit acknowledgement that it may not pass review before the close. The earlier live build stays the entry either way.

**Scope guard (other prompts own these; do not build them here):** New features. This prompt only fixes, measures, documents and ships.

### E. Acceptance criteria (all must be observed and reported)
1. `docs/RELEASE.md` contains: the compliance table C1–C21 with evidence for each row; performance numbers against every F budget; the browser and size matrix results; the accessibility checklist; the metadata; and the cut-line items applied.
2. `opengame check . --build --json` shows no blocking findings (summary pasted).
3. A real-input New Game → ending run is complete, reported with its time. All 3 endings are reached by the bot.
4. **FIRST-PUBLISH:** the creator's yes is quoted, `opengame deploy` and `status` outputs are recorded, and review reaches `awaiting_details` or later. After the creator's second yes, the game is published, `data.url` is recorded, and the save test on the live URL passes.
5. **FINAL:** the update is deployed after an explicit yes, its review state is recorded, and the live URL shows the new version (the update notes are visible).
6. The creator's real-GPU F9 numbers, and the preview checks for pointer lock, audio, focus and resize, are recorded in `RELEASE.md`.
7. The handoff lists any OpenGame warnings (size, tti, mem, fps, desktop) with the measured values.
8. If the creator is entering Meshy's sponsor track, the handoff reminds them that the X post link must be added on https://opengame.io/jam/entries before the close.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
This prompt enforces every F budget. Any budget it fails to meet goes in RELEASE.md, with the reason and the mitigation.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 11 — QA, performance, accessibility, browser compatibility, OpenGame review preparation, release metadata and the approved deploy/publish — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: FIRST-PUBLISH → Prompt 10. FINAL → Prompt 12 (the trailer).
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 11 =====

---

<a id="prompt-12"></a>
## PROMPT 12 — Cinematic trailer from real gameplay footage, with approved original audio

===== BEGIN PROMPT 12 =====

# PROMPT 12 — Cinematic trailer from real gameplay footage, with approved original audio

### A. Prompt identification

| Field | Value |
|---|---|
| Model | ARCHITECT tier (plan, story and review); BUILD tier may run the capture and render |
| Effort | High |
| Complexity | Medium–High |
| Dependencies | 10 (soundtrack and polish integrated) and 11 FIRST-PUBLISH (a published entry). Capture from the latest branch build. Every shot must show only features that are also in the build that is live, or about to be, at the close. |
| Time box (WAT) | Session B: plan Fri 21:00 → 23:00; capture and edit Sat 01:30 → 06:00 (the social cut first, by 05:00, if it is needed for the Meshy X post); master by 08:00. The trailer is not required for the jam entry, so it never delays the build. |
| Parallel-safe with | 11 FINAL (owns `marketing/**` and `tools/trailer/**`; the capture build only, never production behaviour) |
| Expected deliverables | A shot plan; captured real footage; a 16:9 master trailer at 1080p60 (55–60 s, OpenGame gallery-ready); a 30–45 s social cut; a hover-preview range; stills; a shot-truth log proving every shot comes from the real build. |

You are the implementing engineer for this task. Do the work: change code and assets, test, verify in the browser and hand off. Do not reply with a proposal.

### B. Project context

**THE LAST CONTRACT: CROWNFALL** (tagline: *Five contracts. One city. No innocent decisions.*) is a third-person neo-noir action RPG for desktop browsers. A solo creator is making it, with AI tools, for **OpenGame Game Jam #1**. The stack is Three.js + Vite + TypeScript, built as static files with `index.html` at the root of `dist/`.

**Canon in one paragraph:** Veyra is a rain-soaked megacity of three districts: the Glass District (government and finance), the Underline (the criminal underworld) and Old Veyra (neglected residents). Two powers fight over it: the **Directorate**, a government abusing emergency powers, and the **Dominion**, Lucien Vale's syndicate. **WRAITH** is a Night Division operative who was declared dead three years ago. He receives *the Hollow List*, five people to "bring in": **001** Dr. Sera Venn (the Architect), **002** Lucien Vale (the Kingmaker), **003** Ivo Sen (the Witness), **004** Minister Anika Rusk (the Minister) and **005** Mara Voss (the Handler). Each contract ends with one of three resolutions: **DELIVER** (to the Directorate), **SURRENDER** (to the Dominion) or **SHELTER** (protect the person and gain their Testimony). The sixth dossier is **SUBJECT 006: WRAITH**. The sender, HOLLOW, is **Nera Quill**, his former partner. Wraith signed the Crownfall framework in VC 209, then refused the Ratification in VC 211 and stole the **Crown Shard**. The finale is a choice about the Shard: **A. Guardian** (always available), **B. Sovereign** (always available) or **C. Free City** (secret; needs Public ≥ 4, ≥ 3 Testimonies and rel.nera ≥ 1). Nobody on the list is killed. Every combat enemy is a machine. The one human duel (Mara) only ever hits her harness field. A first playthrough takes 15–20 minutes.

**Canon authority:** `docs/CROWNFALL_MASTER_BIBLE.md`. If this prompt and the bible disagree, the bible wins. To change canon, edit the bible first and record the change in the handoff.

**Deadline:** entries close **Fri 18 Dec 2026, 11:59 PM PT = Sat 19 Dec, 08:59 WAT (Nigeria)**. The first approved deploy is due **Fri 18 Dec, 19:00 WAT**, and the game is published as soon as review passes (target 21:00; **hard latest Sat 00:00 WAT**). Feature freeze is **Sat 06:00 WAT**. The last update deploy should start by **Sat 07:00 WAT** (hard latest start 08:30). Under rules §02, a deploy that *starts* before the close counts, even if review finishes up to 24 h later.

**Automated review plays the game:** a 20 s bot playtest must get past the menu and play with the controls, then a 1-minute AI agent playtest judges depth and effort. New Game must start play at once, and Wraith must be under player control within 5 s.

**This task in context:** The trailer is for sharing the entry and, if the creator enters Meshy's sponsor track, it can serve their X post, which needs a short video of the game and how its assets were made with Meshy, tagging @MeshyAI. **The creator posts it; the agent never posts.** Per the official skill, OpenGame makes the game's cover image itself, so no cover is uploaded. Every gameplay shot must be **real footage from the playable build**. Do not fabricate gameplay, present concept art as gameplay, or show an unimplemented feature as if it works. Required beats: a strong opening hook; Veyra establishing shots; Wraith's introduction; the Directorate vs Dominion conflict; the five-contract mystery; character conversations; genuine gameplay; fictional, stylised action; the Hollow List revelation without spoiling everything; the title reveal; the original soundtrack; a professional mix; readable captions; and a final call to action.

**Bible sections to read first:** §1 (pitch, tagline), §4 (characters), §5.3–5.9 (moments to film; avoid spoiling Nera as HOLLOW or the C005 revelations), §8.4 (content guardrails), §9 (music), §10.3 (typography and logo).

### C. Official references

**Official references: required in every prompt** (open the ones this task needs; the OpenGame rules page is the authority on jam rules):
- OpenGame Jam: https://opengame.io/jam
- OpenGame Rules (authoritative): https://opengame.io/rules
- OpenGame advanced creation guide: https://opengame.io/create?guide=advanced
- OpenGame agent instructions: https://opengame.io/for-agents.md
- OpenGame docs index for agents: https://docs.opengame.io/llms.txt
- OpenGame limits (checked live 17 Dec 2026: deploys and submissions per day, bot and agent playtests, performance warnings, page media): https://docs.opengame.io/reference/limits
- OpenGame docs and CLI: https://docs.opengame.io/
- Framer Marketplace (design inspiration only; never copy, never ship a Framer site): https://www.framer.com/marketplace/
- Framer Templates (inspiration only): https://www.framer.com/templates/
- ElevenLabs (sponsor; audio and voice): https://elevenlabs.io/
- Meshy (sponsor; 3D models): https://www.meshy.ai/
- fal (sponsor; image, video and audio models): https://fal.ai/
- Three.js: https://threejs.org/
- Vite: https://vite.dev/

**Official OpenGame pages linked from the OpenGame CLI and skills packages:**
- Packaging rules and checks: https://docs.opengame.io/guides/packaging
- Jams: https://docs.opengame.io/guides/jams
- Saves: https://docs.opengame.io/guides/saves
- Updating a live game: https://docs.opengame.io/guides/updating#tell-players-what-changed
- Web frameworks (Vite): https://docs.opengame.io/guides/web-frameworks
- Engines overview: https://docs.opengame.io/engines/overview
- SDK reference: https://docs.opengame.io/reference/sdk
- Manifest schema: https://opengame.io/schema/opengame.json
- Three.js on OpenGame (build settings): https://docs.opengame.io/engines/threejs.md
- Three.js SDK (`og.ready`, pause, mute): https://docs.opengame.io/engines/threejs/sdk.md
- Three.js troubleshooting: https://docs.opengame.io/engines/threejs/troubleshooting.md
- Game page media (banner, gallery, videos): https://docs.opengame.io/guides/game-page.md
- CLI package: https://www.npmjs.com/package/@opengamehq/cli
- Skills package: https://www.npmjs.com/package/@opengamehq/skills

**Network note:** if your environment cannot reach opengame.io or docs.opengame.io, read the same official guidance from the OpenGame skills. `opengame skills add .` installs them into the repo (Prompt 01 does this), or run `npm pack @opengamehq/skills`. Say in the handoff which source you used. Never fill gaps from memory.

**References specific to this task:**
- OpenGame jam and rules (check current video, sharing and sponsor-post requirements before choosing the format): https://opengame.io/jam and https://opengame.io/rules
- OpenGame jams guide: https://docs.opengame.io/guides/jams
- Meshy (if documenting the Meshy workflow for the sponsor post): https://www.meshy.ai/ and https://docs.meshy.ai/
- ElevenLabs (if trailer narration uses an already-approved shipped voice line): https://elevenlabs.io/docs
- FFmpeg documentation: https://ffmpeg.org/documentation.html
- Playwright (scripted capture): https://playwright.dev/

**OpenGame skills to read** (installed in the repo by Prompt 01 under the skills folder `opengame skills add .` creates): `opengame-trailer-plan`, `opengame-trailer-make`, `opengame-trailer-review-and-improve`, `opengame-capture` (host-stepped clock, seeded takes, director camera, clean feed, hooks absent from public builds).

### D. Execution instructions

**Standard protocol (do all of these):**
1. **Inspect before you touch anything.** Run `git status` and `git log --oneline -20`. Read `AGENTS.md`, `docs/SERVICES.md` (which services are approved, and their caps), the latest entry in `docs/HANDOFF.md`, the bible sections listed below, and every file you plan to change. If a deliverable this prompt depends on is missing, report it in your first message. Build only the minimum stub you need, and name it in the handoff. Never quietly rebuild another prompt's system.
2. **Extend, never duplicate.** Search before you create (`grep -rn` for the module names below). There is exactly one each of: game loop, input manager, event bus, narrative store, save store, settings schema, audio manager, dialogue runner, UI layer manager and asset loader. Extend those.
3. **Plan briefly, then build.** Write a plan of at most 10 lines in your reply, then implement it. Do not write a proposal document. Do not rewrite working code unless this prompt asks you to.
4. **Commit small.** Make small conventional commits on the working branch. Never force-push.
5. **Test.** Run `npm run verify` (typecheck, unit tests, build, budget check, secret scan, external-URL scan) and `npm run smoke` (Playwright). Add tests for what you built.
6. **Verify in a real browser.** Run `npm run preview` and drive it with Playwright (Chromium). Save screenshots at 1920×1080 to `docs/screens/<prompt-number>/`, look at them, and describe what you actually saw. Never claim something works that you did not observe. **If only a software or headless GPU is available** (SwiftShader, a shared cloud GPU), record FPS and GPU timings, label them "software GPU, relative only", and leave the absolute FPS check to the creator's measurement in Prompt 11. Never report a software-GPU number as the real frame rate.
7. **Report exact results:** the commands, pass or fail, and the measured numbers.
8. **Hand off.** Append the handoff entry (section G) to `docs/HANDOFF.md`, set this prompt's status in `docs/CROWNFALL_PROMPT_INDEX.md`, then commit and push.
9. **Never publish without a yes.** Never run `opengame deploy`, `opengame publish`, `opengame jam ...` or anything else that publishes, uses a jam entry or replaces a live release unless **this prompt** allows it **and** the creator has typed an explicit yes in this session.

**Task-specific work:**
1. **Check the requirements first:** read the jam rules page and the jams guide for any video requirements. Ask the creator whether they are entering Meshy's track. Check the X video length and size limits on X's own help pages (do not assume them). Record the findings and the chosen format in `marketing/trailer/PLAN.md`.
   - **OpenGame gallery video rules (live limits page):** 16:9, 1920×1080 to 3840×2160, ≥ 24 fps, **5–60 s**, title cards and logos ≤ 25% of the running time, MP4/MOV/WebM ≤ 100 MB, H.264/HEVC/AV1/VP9, audio AAC or Opus. Up to 4 gallery videos; a 3–6 s hover preview is cut from one of them.
   - **Master (used in the gallery):** 1920×1080, 60 fps, H.264 High, yuv420p, AAC 48 kHz, **55–60 s**, ≤ 100 MB, title cards ≤ 14 s in total.
   - **Social cut:** 30–45 s from the same footage. Also mark a 3–6 s hover-preview range (the most active stretch).
   - **Meshy variant, if needed:** the social cut plus a 10–15 s segment showing the real Meshy workflow (screen capture of the creator's own Meshy jobs that produced shipped assets, provided by the creator).
2. **Plan** (`opengame-trailer-plan`): choose the archetype (a story trailer). Write the story in 6 beats mapped to the required list. Write a frame-exact shot list at 60 fps. For each shot record: the source scene, camera, action, payoff frame, caption and sound. **Each shot must map to a feature that works in the build** (check against `docs/HANDOFF.md` and `RELEASE.md`). Choose the music from the shipped soundtrack (the title theme into the combat layer into the Contract motif sting) and measure its beats for the cuts.
3. **Capture build** (`npm run build:capture`): use the 01 hooks and extend them **only in capture mode**:
   - a host-stepped clock for frame-exact capture, with slow motion captured from the simulation rather than by interpolating video;
   - a director camera that plays authored spline paths;
   - seeded takes;
   - HUD on and off (a clean feed);
   - letterbox off.
   Assert that these hooks are absent from the production build (the 01 test). Capture with Playwright, by frame stepping or by screen recording at a locked 60 fps on the best available GPU, into `marketing/raw/` (git-ignored).
4. **Shots to get** (all real):
   - The rooftop rain establishing shot.
   - A Glass District skyline and an Underline canal fly-through, as director-camera paths through real scenes.
   - Wraith's silhouette reveal and a dash across the rooftops.
   - The two offers (Mara's transmission, Lucien's card).
   - The HOLLOW briefing glitch.
   - Dialogue moments with Lucien ("friend"), Rusk and Ivo, with real subtitles.
   - Combat: a parry reflecting a beam, the Shockwave, Overdrive and the spark collapse.
   - The C003 rooftop chase and glide.
   - Resolution stamps.
   - The Hollow List with five cards, then the sixth card sliding in. The sixth card's portrait and name are **redacted in the edit** with a visible "REDACTED" bar. This is an overlay that is plainly editorial, not a change to the game.
   - The Spire exterior.
   - The logo reveal (rendered with the real title screen's SVG).
5. **Edit** (`tools/trailer/edit.mjs`, an FFmpeg filtergraph or a scripted NLE-free cut):
   - Cut on the music.
   - Captions in the game's typography: Cormorant for title cards, Inter for captions. White with a subtle shadow; 4.5:1 contrast minimum; on screen for ≥ 1.5 s; inside 90% title-safe.
   - Title cards: "FIVE CONTRACTS." / "ONE CITY." / "NO INNOCENT DECISIONS.", then the logo, then "PLAY FREE IN YOUR BROWSER — OPENGAME" (verify the exact name and wording of the platform and jam on the jam page before using them).
   - No fake UI and no concept art.
6. **Mix:** music plus in-game SFX and VO from the shipped files, at about −14 LUFS integrated, true peak ≤ −1 dBTP. Dialogue stays intelligible over the music (duck 6–8 dB).
7. **Review** (`opengame-trailer-review-and-improve`): watch the cut, score it against the plan's gates, then fix the 3 weakest shots and re-render. Show the creator the cut and wait for their notes or approval.
8. **Deliver to `marketing/trailer/`:**
   - `crownfall_trailer_master_1080p60.mp4`
   - `crownfall_trailer_social.mp4`
   - optional `crownfall_trailer_meshy.mp4`
   - 6 stills
   - `SHOT_TRUTH.md`: per shot, the timecode, the capture file, the build commit hash and the in-game location, which proves the footage is real
   - `CREDITS.md`: the music and voices used, from the ledger.
   Uploading the trailer to the game page's gallery needs the creator's explicit yes (it is public). Use the media command or the Page tab.
   Do not commit video files to git (`.gitignore` already excludes `marketing/**/*.mp4` and `.mov`). Keep the masters outside the game build and out of `public/`. Give the creator the paths.

**Scope guard (other prompts own these; do not build them here):** Game features (if a shot needs a missing feature, drop the shot); posting to social media (the creator does that); deployment (11).

### E. Acceptance criteria (all must be observed and reported)
1. `PLAN.md` records the checked requirements (jam, X limits, Meshy) with their sources, and the chosen format.
2. `SHOT_TRUTH.md` lists every shot, with a capture file and commit hash. A reviewer can open the production game and find each moment. There are 0 shots of concept art or unimplemented features.
3. `ffprobe` of the master shows 1920×1080, 60 fps, H.264, AAC 48 kHz, a duration of 55–60 s and a size ≤ 100 MB; title cards add up to ≤ 25% of the running time. The mix is −14 ± 1 LUFS integrated with true peak ≤ −1 dBTP (loudnorm report pasted).
4. Captions meet the size, duration and contrast rules (a check script on the caption list).
5. The sixth-card reveal is shown, with the subject redacted in the edit. Nera's identity and the C005 revelations are not spoiled.
6. The creator has watched the cut and approved it (quote their approval), or their notes are listed as remaining work.
7. The production build still has no capture hooks (test passes), and `npm run verify` passes.

### F. Performance and quality
**Global budgets (every prompt must keep them):**

| Metric | Official OpenGame threshold | Our target |
|---|---|---|
| First frame | a first frame after 30 s fails the boot check | under 0.5 s, from inline HTML/CSS, with no network |
| Bytes before the title screen | — | ≤ 3 MiB |
| Bytes before the first playable frame | warning above 50 MiB | ≤ 15 MiB |
| Time to playable | warning above 10 s | ≤ 8 s at 20 Mbit |
| Median FPS | warning below 45 on the test machine | ≥ 60 on a mid-range laptop at 1080p, Medium quality; 1% low ≥ 45 (real-GPU measurement only; see protocol step 6) |
| Draw calls | — | ≤ 250 |
| Visible triangles | — | ≤ 1.2 M |
| GPU textures | — | ≤ 350 MB |
| JS heap | peak memory is checked | ≤ 300 MB, flat over 15 minutes |
| Build size | hard limits: 4096 MiB zipped, 5120 MiB unzipped, 25,000 files | ≤ 120 MiB and ≤ 400 files |
| Window sizes | must respond to resize | correct at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640 |
| Runtime network | review runs offline | no requests to any origin other than the game's own |

**Task-specific budgets and quality bar:**
- Capture never ships: `dist/` is byte-identical with and without the capture work, except for intentional fixes.
- The trailer renders reproducibly from `tools/trailer/` with one command.

### G. Handoff (append to `docs/HANDOFF.md`)
```
## Prompt 12 — Cinematic trailer from real gameplay footage, with approved original audio — <date, time WAT>
- Status: DONE | PARTIAL (say what is missing) | BLOCKED (say on what)
- Files changed: <paths>
- Features implemented: <bullets>
- Tests run: <exact commands>
- Test results: <pass/fail counts, measured numbers>
- Browser verification: <what you observed; screenshot paths>
- Performance: <FPS median/1% low, draw calls, MiB before title/playable, heap>
- Assets generated / credits spent: <tool, count, credits; ledger rows added>
- Known defects: <bullets, with severity>
- Cut-line items dropped: <bible §14.4 items, if any>
- Remaining work: <bullets>
- Next prompt: None. After this: the creator posts the trailer (and the Meshy X post, if entering that track), and confirms the jam entry and its sponsor details on https://opengame.io/jam/entries before Sat 08:59 WAT.
```
Then set this prompt's row in `docs/CROWNFALL_PROMPT_INDEX.md` to DONE, PARTIAL or BLOCKED.

### H. Cost and credential protection
- **Where keys live:** API keys live only in a local, git-ignored `.env.local` (the advanced guide's convention), or in your environment's secure credential store. Never put them in `src/`, `public/` or any `VITE_`-prefixed variable (Vite inlines those into the bundle). Never let them appear in logs, commits, screenshots or chat. `npm run verify` includes a secret scan of `dist/` and the git diff, and it must pass.
- **Never request credentials in chat.** If a key is missing, skip that step and tell the creator which variable name to set in `.env.local`.
- **Generate offline only.** Generation runs from Node scripts in `tools/`, which `src/` never imports. Outputs are committed as files. The game never calls a generation API at runtime.
- **Check credits and stay inside the approved cap.** Read `docs/SERVICES.md`. If a service isn't approved there, use the free fallback route at once, without asking. If it is approved, check the remaining credits and the plan (provider dashboard or documented account endpoint), prove the route with **one** job, then run the batch within the cap that file sets. Anything beyond the cap, or any service not listed, needs the creator's explicit yes. Log the credits spent in the handoff.
- **Network:** generation calls the provider's API hosts as named in its docs. If those hosts are blocked where you run, don't work around the block: use the fallback route and tell the creator that generation must run on their machine or that the hosts must be allowed.
- **Cache everything.** Every generation script writes its output plus a `.json` sidecar (prompt, model, seed, date) and skips any job whose output already exists. Regenerate only with a written reason in the handoff.
- **Record and license.** Every shipped generated or third-party asset gets a row in `docs/ASSET_LEDGER.md` (file, tool, model, licence, date, prompt). Ship only assets whose licence allows use in a game: your own outputs from a plan that allows commercial use, CC0, or OFL fonts. Check each model's licence on fal, because some fal models are non-commercial.
- **No new spending without approval.** No paid infrastructure, servers or subscriptions without the creator's approval.
- **Sponsor honesty.** Never list a sponsor or model as "used" unless a shipped asset came from it.

===== END PROMPT 12 =====

---

## Final self-audit (adversarial review, done before delivery)

| Question | Finding | Fix applied |
|---|---|---|
| Is anything from the bible missing? | I checked each bible section for an owning prompt. §0 → 01/11; §1–2 → capsule plus 03; §3 → 03/05; §4 → 03/07; §5 → 06/07/08/09; §6 → 01/07/09; §7 → 07/10; §8 → 04/06/09; §9 → 10; §10 → 02/03/06/07/09/11; §11 → 02/04/05/07/10; §12 → 01/05/11; §13 → 03/09; §14 → index plus 11; §15 → 01/04/10/11; §16 → bible. The clue texts (§5.10) had no owner. | Assigned `clues.json` to 05 (placement and text). 06 owns the Insight gate. 07 links options to clue ids. |
| Are the five contracts properly implemented? | 07 writes them, 08 builds them step by step with their build-specific routes, and the campaign bot checks every resolution's effects against the bible. | The acceptance criteria require a store-diff table per contract. |
| Is the sixth-contract revelation preserved? | 07 writes the foreshadowing lines and the Crown Chamber scene; 08 calls `revealSubject006()` after C005; 09 implements the reveal card, the Spire and the choice. | 12 redacts the subject in the trailer edit to avoid spoiling it. |
| Are all three endings covered? | Yes. 01 has a unit-tested resolver; 09 has the 243-combination matrix, an ending bot for A, B and C, and the locked-line behaviour. | — |
| Is the book accessible before playing? | Yes. 03 requires opening it from the title with fresh storage and the network blocked. It is lazy-loaded, has sealed sections and a canon check. | — |
| Is it actually an RPG? | Progression (06's 9-node tree with forced specialisation), relationships and reputations (01 store, 07 effects), district consequences (08/09), build-specific routes (08) and three endings (09). | — |
| Is the action polished enough? | 04 sets measured feel targets with tests; 06 adds hit-frame feedback, parries and telegraphs; 10 polishes VFX and sound; 11 scores it against the cheap-tells list. | — |
| Are the visual and sound systems addressed? | 02 makes concept targets before the build and turns them into measurable `LOOK.md` statements; 05 builds the rendering recipe; 10 handles music, VO, SFX, mastering, coverage and the fallback. | — |
| Are there duplicate tasks? | Risks: the save system (01 vs 09), consequences (08 vs 09), ability registry (04 vs 06), Hollow List (06 vs 08 vs 09), dialogue data vs mission data (07 vs 08). | 01 owns the save store and 09 only integrates it; 08's consequences function is explicitly absorbed and deleted by 09; 04 creates `Abilities.ts` and 06 extends it; 06 builds the Hollow List shell, 08 feeds it and 09 adds the reveal; 07 owns dialogue text and 08 owns step data. Every prompt has a scope guard and the "one system each" rule. |
| Are dependencies correct? | 05 needs the 04 controller for walk tests; 06 can start in the greybox; 07's NPCs need the 04 rig, but its writing doesn't; 10's integration needs 09's events. | The time boxes reflect that overlap. |
| Can this realistically finish before the deadline? | Only with two sessions, overnight chaining and early publishing. About 41 hours remain at the time of writing. Session A's path to the first deploy (01→02→04→05→06→08→09→11) is about 27 hours, which lands at Fri 19:00 if nothing slips. | Service approvals are given once up front so prompts don't stall; endings are tiered; the slip rule in the index; publish hard latest Sat 00:00; the trailer runs in session B and never blocks the build. |
| Are all relevant official links present? | Yes. Every prompt carries the full required list plus task-specific docs. The OpenGame skill names are given for offline access. | A network-blocked fallback is added to every prompt. |
| Does the final prompt generate the video? | Yes. 12 produces the master and social cuts from real capture with a shot-truth log, and checks the jam, X and Meshy requirements first. | — |
| Compliance: can anything publish without approval? | Every prompt's protocol step 9 forbids it. 01 and 11 contain explicit stop-and-ask gates for deploy and publish. | — |
| Credentials | Every prompt has section H. 01 adds a secret scan and an external-URL scan to `verify`. | — |
| Content safety | Machines only; Mara's duel hits only her harness field; a gore-term scan (06) and the dialogue lint's banned-content list (07). | — |

### Assumptions still open (from bible §15)
- **Age:** resolved. The live rules say 13+ with a guardian's agreement if under 18; the creator confirms their own eligibility.
- **Sponsor accounts:** whether ElevenLabs, Meshy and fal accounts, credits and commercial licences are available is unverified. Every generation step has a free fallback.
- **Network:** this repository's cloud environment ("thelastcontract") now allows opengame.io and docs.opengame.io. The sponsor API hosts are still blocked here, so generation runs on the creator's machine, or the creator allows those hosts. This is recorded in `docs/SERVICES.md`.
- **Track and models:** the exact jam track slug and the "Models used" list come from the creator at publish time.
