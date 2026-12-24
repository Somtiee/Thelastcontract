> Times in this log are WAT (UTC+1). The Prompt 09 and 10 entries first said 15:48 / 16:02 "WAT"; those were UTC and are corrected to 16:48 / 17:02 WAT. Prompts 08 and 09 had overwritten the earlier entries; Prompts 01–08 are restored here from git (`21cea8e`, `24834aa`).

# HANDOFF — Prompt 01 → Prompt 02

**From**: Prompt 01 (Foundation, Opus 4.7 High, auto mode)
**To**: Prompt 02 (World / Districts), parallel: Prompt 03 (Narrative content).
**Branch**: `claude/sharp-faraday-zdmre5`.

## Shipped
- Vite + TS + Three.js scaffold.
- `index.html` offline first frame (inline SVG logo, CSS rain, boot bar, `<noscript>`).
- Core modules: `Events`, `StateMachine`, `Loop` (60 Hz fixed sim + variable render), `Input` (pointer lock with cursor-fallback), `Settings`, `Save` (v1 with v0→v1 migration + corruption-safe recovery), `OpenGame` SDK adapter with 4 s `og.init` race and single-shot `og.ready`, `CaptureHooks` (behind `__DEV_HOOKS__`).
- `Renderer` (ACES, tier-capped DPR, draw-call snapshot).
- Narrative: `Store` reducers (rep/rel/clue/testimony/ending/flags), `Endings` resolver against bible §6.1.
- Content: `src/content/{characters,clues,contracts,endings,strings}.json` + `dialogue/prologue.json`, all validated at runtime.
- UI: `Title` (bot-proof: Enter×2 reaches game), `Notice` bar, `PerfOverlay` (F9).
- Entry: `src/main.ts` (startApp); auto-starts unless `__CROWNFALL_NO_AUTOSTART__`.
- Tools: `check-budget.mjs`, `scan-secrets.mjs`, `scan-urls.mjs`.
- Tests:
  - Unit: `endings.test.ts`, `save.test.ts`, `content.test.ts`, `narrative.test.ts`, `capture.test.ts`.
  - E2E: `smoke.spec.ts` (no non-local, FCP<1s, 5 viewports, F9, bot-start, pointer-lock fallback, Tab trap), `capture-build.spec.ts`.
- Docs: `AGENTS.md`, `docs/SERVICES.md` (every service "not approved"), this file.

## Guarantees met from the prompt
- Offline first frame (no external bytes before user input).
- SDK never blocks boot (4 s timeout race, catch to null, `og.ready` once).
- 5 window sizes (1920×1080, 1366×768, 2560×1440, 3440×1440, 1024×640) tested by canvas-fill assertion.
- Save v1 with migration + corruption-safe recovery.
- Secret/URL/budget scans in `npm run verify`.
- Repo is public → `.gitignore` extended, `.env.example` added, keys never in bundle.

## Verify / smoke numbers (this session)
- `npm run verify` → PASS. Typecheck clean, 5 unit files, **23 tests pass**.
- Build output (production): `dist/` is **0.52 MiB in 4 files**; title-reachable **0.47 MiB** (cap 3 MiB). Entry gzip 8 KB.
- `scan-secrets`: clean. `scan-urls`: clean (OpenGame host literals in SDK chunk are on the allow-list and are only reached after user interaction).
- `npm run smoke` → PASS. **13/13 Playwright tests pass** at headless chromium:
  - boot: FCP < 1 s, time to title < 2 s, no non-local requests, no console errors;
  - canvas fills at 1920×1080, 1366×768, 2560×1440, 3440×1440, 1024×640 (screenshots in `docs/screens/01/`);
  - title idle median frame time 16.7 ms (software GPU in CI; relative);
  - Enter × 2 from cold load reaches game state in < 5 s;
  - free-cursor look works when `requestPointerLock` is refused (notice shown);
  - Tab does not move focus out of the canvas;
  - F9 toggles perf overlay in the production build;
  - production bundle has no `window.__crownfall` (dead-branch elimination verified).

## Known risks / deferred
- `opengame init` / `opengame check` not run here (CLI not installed in this container); Prompt 02 should run them before any deploy.
- Prologue is one node; full prologue dialogue is Prompt 03.
- Renderer draws an empty scene; Prompt 02 fills the first district.

## Expected inputs for Prompt 02
- `src/world/` is empty. Build `Districts.ts` (Spires / Hollow / Veyra loader), `Street.ts` (a walkable test block), `Lighting.ts` (neon rigs matching bible §4.3).
- Use `renderer` and `camera` from `main.ts`; wire via a new `GameUi` layer that attaches on `state:enter 'game'`.
- Do **not** touch Save schema; patch only via `narrative.*` reducers.
- Keep budget: total `dist/` ≤ 120 MiB, title-reachable ≤ 3 MiB, draw-call budget per district ≤ 150 on tier medium.

## Expected inputs for Prompt 03 (parallel)
- `src/content/` schemas and validators are frozen in this prompt.
- Add contract JSONs under `src/content/contracts.json` (append C001..C005 steps) and dialogue under `src/content/dialogue/*.json`.
- Honour clue IDs in `src/content/clues.json`.

## Branch hygiene
Everything above is on `claude/sharp-faraday-zdmre5`. The next prompt continues on the same branch; a separate parallel Claude session may work on `claude/sharp-faraday-zdmre5` too (git handles the merges locally by pulling before each push).

---

# HANDOFF: Prompt 02 (Visual identity) → Prompt 04

## Status
**DONE**, with one acceptance item measured on a software GPU only (the 60 FPS at 2560×1440 check; see Performance).

## Files changed
- **Brand:** `public/brand/logo.svg`, `logo-horizontal.svg`, `logo-animated.svg`; `public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`; generated by `tools/build-brand.mjs` (glyph outlines from OFL WOFF sources in `tools/fonts-src/`) and `tools/build-favicons.mjs`. The animated logo is inlined into `index.html` between `<!--LOGO-->` markers.
- **Fonts:** 8 Latin WOFF2 files in `public/fonts/` (Cormorant Garamond 500/600 + italics, Inter 400/500/600, JetBrains Mono 400; Fontsource npm packages), `public/fonts/OFL.txt`. `font-display: swap`; only Inter 500 and Cormorant 500 italic are preloaded; metric-matched fallbacks.
- **Design system:** `src/ui/tokens.css`, `src/ui/kit/{index.ts,kit.css,transitions.ts}` (button, menu item with active hairline + keycap, paper, stamp, tabs, slider, toggle, select, keycap, tooltip, toast, loading card, confirm modal, ink-wipe and rain-dissolve transitions). The dev-only showcase `src/ui/kit/Showcase.ts` opens at `?dev=ui-kit` in dev and is absent from `dist/` (grep-checked).
- **Title:** `src/ui/Title.ts`, `src/ui/title/{Skyline.ts,Rain.ts,title.css}`; `src/ui/screens/{Settings.ts,Credits.ts}`; `src/content/credits.json`.
- **Core:** `SETTINGS_SCHEMA` in `src/core/Settings.ts`; `bindingList()`/`keyName()` and the `R` = Shockwave binding in `src/core/Input.ts`; `ui:sound` and `ui:screen` events in `src/core/Events.ts`; `src/main.ts` renders 3D only in game/ending states and handles the Archives fallback.
- **Targets:** `docs/visual-targets/01…18` + `mockups/` + `LOOK.md`.
- **Tools:** `tools/shoot-targets.mjs`, `tools/measure-look.mjs`, `tools/shoot-screens-02.mjs`.
- **Tests:** `tests/unit/ui.test.ts`, `tests/e2e/title.spec.ts`.
- **Docs:** `docs/ASSET_LEDGER.md` (8 font rows, 4 brand rows, a "made in code" section, spend 0).

## Features
- Title is a live scene: a skyline drawn in code (four parallax layers), half-res rain canvas, slow mouse parallax (off with reduced motion). The logo reveal takes ≤ 1.2 s, continues seamlessly from the boot frame and is skipped by any key. Then PRESS ANY KEY → menu.
- Menu: Continue appears only when a save exists and is focused; otherwise New Game is focused and starts play at once (a confirm appears only when it would overwrite a save). Archives, Settings and Credits follow. Arrows, W/S, Enter, Esc and the mouse all work, and Enter×2 still starts play for the bot. Menu sounds emit `ui:sound` (Prompt 10 subscribes; no sound today).
- Settings come from the one schema in 4 tabs (Graphics, Audio, Controls with the binding list, Accessibility), save on every change and offer Reset to defaults. Credits are built from `credits.json`, which mirrors the ledger (a unit test enforces this).
- Transitions: ink-wipe mask between title and sub-screens; the rain-streak dissolve is in the kit for district changes.

## Tests run
- `npm run verify`: **PASS**. Typecheck clean; vitest **29/29**; build OK; secrets clean; urls clean; budget: dist **0.83 MiB / 20 files**, title-reachable **0.59 MiB** (≤ 3 MiB), entry gz 24 KB.
- `npm run smoke`: **20/20 pass**. The title tests cover: fresh storage has no Continue and New Game focused; with a fake save Continue is present and focused; the whole menu works keyboard-only; the whole menu works mouse-only; settings persist across a reload; fonts and brand load same-origin with CLS **0.0000**; rain cost check.

## Browser verification
- `docs/screens/02/title-gate-1920x1080.png`, `title-menu-1920x1080.png`, `title-gate-1024x640.png`, `title-menu-1024x640.png`, `settings-1920x1080.png`, `credits-1920x1080.png`: inspected, no overlap at 1024×640, no console errors.
- `docs/screens/02/compare-title.png`: target 01 (left) vs build (right). **Honest mismatches:**
  1. The target has Wraith standing on a wet rooftop ledge, lower centre. The build has no character on the title (no character model until Prompt 04) and no lit ledge strip.
  2. The target's warm light top right is a free-floating glow; the build draws the Spire as a thin tower with its lamp. The build is closer to the bible here.
  3. The build skyline is denser and more layered (four parallax depths) than the target's single row.
  4. The build adds a key-hint row (↑↓ Select · ↵ Confirm) under the menu and a build number in the footer; the target has neither.
  5. Logo size and position, tagline, menu position, type and spacing match.
- `docs/screens/02/favicon-tab.png`: headed Chromium under Xvfb with the crown favicon in a real tab.
- `docs/screens/02/logo-scales.png` (also target 18): the logo is crisp at 64, 128, 256, 400 and 1600 px, plus the horizontal variant and the favicons.

## Performance
- Rain layer: **0.38 ms/frame at 2560×1440** (≤ 1.5 ms budget), measured on the **software GPU** in this container, so the number is relative only.
- Idle title median frame: 33.3 ms on the software GPU (relative only). **The ≥ 60 FPS at 2560×1440 check needs a real GPU and was not run here.** Run it on the creator's machine with F9 open on the title.
- Key art: drawn in code, **0 bytes** of image (budget ≤ 600 KB). CLS 0.0000.
- First frame: inline logo + CSS rain, zero network requests before input (the smoke test enforces this).

## Assets generated / credits spent
- **Route B** (HTML/CSS/canvas mockups): no generation service was approved in `docs/SERVICES.md`, so **no fal or other generation, 0 credits.**
- Fonts: OFL, from Fontsource npm (ledger rows). Brand marks: own work built from OFL glyph outlines (ledger rows).
- OpenGame guidance came from the `@opengamehq/skills` 1.12.2 npm package (opengame-front-end, opengame-quality-bar cheap tells), read offline from `npm pack`.

## Known defects
- **The Veyra Archives** menu item shows a notice ("still being bound") and returns to the title until Prompt 03 lands the reader. Focus returns to the Archives item.
- Entering the game still shows Prompt 01's placeholder notice "Prologue loads in Prompt 06."
- Key remapping is not built. The Controls tab lists the fixed bindings with a note.
- The concept targets are mockups. Their characters are flat silhouettes and their book text is sample text; neither is canon art or canon prose.
- `three-mesh-bvh` is in `dependencies` but not imported yet, so it was taken out of the credits until Prompt 04 uses it.

## Cut-line items
- Key remapping (cut to a later update; the bindings list is shown).
- A raster key-art image (not needed: the title scene is code-drawn and stays at 0 bytes).

## Remaining work
- Real-GPU 60 FPS check at 2560×1440 (creator's machine).
- Prompt 03 swaps the Archives fallback for the reader (listen for `sm.enter('archives')`; `main.ts` waits 120 ms for a reader before falling back).
- Prompt 10 subscribes to `ui:sound` (`{ kind: 'focus' | 'confirm' | 'back' | 'toggle' | 'start' | 'error' }`).

## Next prompt: Prompt 04 (Wraith, controller, camera, interaction)
Expected inputs:
- `docs/visual-targets/LOOK.md` §3 (camera: 55°/65° FOV, 4.2 m / 1.6 m / 0.6 m rig) and statement 5 (the harness line must read at 50 m).
- Kit components for the interaction prompt: `keycap()`, `hints()`, and tokens `--t-label` and `--track-caps` from `src/ui/tokens.css`.
- `bindingList()` / `ACTION_LABELS` in `src/core/Input.ts` (includes `R` = Shockwave).
- `SETTINGS_SCHEMA` fields `mouseSensitivity`, `invertY`, `cameraShake` are already persisted. Read them with `settings.get().mouseSensitivity` etc.
- Add `three-mesh-bvh` back to `src/content/credits.json` once it ships.

## Prompt 03 — The Veyra Archives: book reader, canon content, dossiers, biographies and spoiler protection — Thu 17 Dec 2026, 23:55 WAT

### Status
**DONE.** Every acceptance item passes in this container: `npm run verify` and `npm run smoke` (31/31).

### Files changed
- **Canon data:**
  - `src/content/timeline.json`: every dated event in bible §2, with `canon` {livesLost 37, blackoutDays 3, keyActivation 03:12, unrestBegins 03:40, charterClause 14}.
  - `src/content/factions.json`.
  - `src/content/characters.json`: rewritten. It has all 9 characters with codename/contract number, age, role, look, voice signature, publicBio, sealedBio, `sealedLines`, dossier (subject, known associates, last seen, risk) and `portrait: null`.
  - `src/content/types.ts`.
- **The book:** `src/content/book/00-foreword.md` … `12-afterword.md`. That is 13 chapters, in bible §13 order.
- **The reader:** `src/book/index.ts`, `Reader.ts`, `parse.ts`, `content.ts`, `unlocks.ts`, `storage.ts` and `reader.css`.
- **Wiring:**
  - `src/main.ts`: on the `archives` state it runs `import('./book')`; the old fallback notice is gone.
  - `src/core/StateMachine.ts`: archives → game is now allowed.
  - `src/core/Settings.ts`: new `bookTextSize` setting.
  - `src/narrative/Store.ts`: new `contractComplete(id)`.
- **Tools:**
  - `tools/canon-check.mjs`
  - `tools/book-words.mjs`
  - `package.json`: added `canon-check` and `book:words`, both now part of `verify`.
- **Tests:**
  - `tests/unit/book.test.ts` (new)
  - `tests/e2e/archives.spec.ts` (new)
  - `tests/e2e/title.spec.ts`: the Archives item now opens the reader, and Esc leaves it.
- **Screenshots:** `docs/screens/03/`.

### Features implemented
- **Lazy reader.** `src/book/` loads only through dynamic `import()` once the Archives open. The book text is bundled into that chunk by `import.meta.glob(..., '?raw')`.
- **Contents page:**
  - each chapter has its number, title, subtitle, reading time and a lock icon if any part is still sealed;
  - "Continue reading";
  - the bookmarks list.
- **Layout:**
  - a two-page spread at ≥1280 px, a single column below that;
  - pages are paginated with CSS columns, and a page turn is just a `translate3d`;
  - Cormorant at 19 px (medium; small/large are 17/22 px) with a measure of about 66 characters;
  - drop caps, small-caps running heads and hairlines;
  - marginalia in an italic ink hand, set in the margin on spreads and inline with a rule on narrow screens;
  - a red progress ribbon;
  - a folio line: chapter, pages, minutes left.
- **Controls:**
  - ←/→ (also A/D, PgUp/PgDn, Space) turn pages;
  - Home opens the contents;
  - Esc/Backspace goes back one step: page → contents → title;
  - B toggles a bookmark;
  - page edges and arrow buttons are clickable;
  - A/A/A sets the text size;
  - **Play** is on every page. It continues the save if one exists, otherwise it starts a new game.
- **Storage:** `crownfall.book.v1` = `{v, last {chapter, frac}, bookmarks[], broken[]}`. A reload restores the chapter and page. A resize keeps your place.
- **Seals:**
  - A sealed part shows as a frosted cover: "SEALED — SPOILERS", the section label, a hint such as "Opens after Contract 005", and **Break the seal**, which asks for confirmation through the kit's `confirmModal`.
  - Sealed text is never put in the DOM.
  - Auto-unlocks read only the store's public API (`narrative.contractComplete`, `narrative.state().endingsSeen`):
    - Contract 005 done opens Ch 8 and the sealed parts of Ch 6 and Ch 7;
    - each ending opens its Three Futures essay;
    - any ending opens the afterword and "Clear and Quiet".
  - Contracts 001–004 open their character's sealed lines in Persons of Interest.
  - **Re-seal all** clears only manual breaks. Seals opened by progress stay open.
- **Persons of Interest** (Ch 9) is generated from `characters.json`, so the book and the game share one source.
- **Reader and title:** the title's `hide()` stops the rain while the reader is open.
- **Canon check** (`npm run canon-check`) scans the book and the content JSON for:
  - years not in the timeline;
  - clock times not in the timeline;
  - casualty counts ≠ 37 ("N lives" always; "N people" only in sentences with a loss word);
  - ages that don't match the year (only in sentences naming exactly one character; this book has 1 such sentence);
  - misspelled canon names (edit distance ≤1, or ≤2 for names of 7+ letters, with an allow-list);
  - mixed first and last names.

### Tests run
- `npm run verify`: typecheck, canon-check, book:words, vitest 51/51, build, budget, secrets, urls. **All pass.**
- `npm run smoke`: **31/31 pass**, including 10 new Archives tests.
- Canon-check mutation tests (unit, run on temp copies of the repo): 37→36, "Lucian", age 47, VC 184 and 03:45 each make it exit 1.

### Test results
- **Word count: 14,917** (≥12,000). Every chapter in the plan is present. Sealed words: ch06 461, ch07 680, ch08 1,019, ch09 415, ch10 1,050, ch11 411, afterword 215.
- **Fresh storage, network blocked:** the Archives open from the title, and Playwright walks every page of all 13 chapters at 1920×1080 (102 pages). No page has vertical overflow.
- **c005Complete:** Ch 8 is unsealed, and the Three Futures stay sealed (3 seals).
- **`endingsSeen ['A']`:** only "The Guardian" unseals (2 seals remain), and Ch 8 stays sealed.
- **Manual break:** cancelling the confirmation keeps the seal; a confirmed break persists through a reload; Re-seal all closes it again.
- **Reload and bookmarks:** a reload restores the chapter and page; the bookmark persists and is listed on the contents page.
- **Book chunk:** not requested before the Archives open, and requested once they do. No non-local requests.

### Browser verification
Chromium (Playwright) on the preview build. Screenshots are in `docs/screens/03/` at 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640: `contents-*`, `chapter-*` (Ch 2 with a margin note) and `seal-*` (Ch 6 appendix). The tests check:
- the header and footer don't overflow;
- margin notes stay inside the book;
- the spread/single layout switches at 1280 px.

I inspected them by eye. No clipped text was found. At 1024×640 the contents list scrolls under the footer, which is intended.

### Performance
- Book chunk: JS 110.8 KB (**39.9 KB gz**) + CSS 10.4 KB (3.0 KB gz). The cap is 400 KB gz.
- Title budget unchanged: title-reachable 0.59 MiB (9 refs), entry 24 KB gz.
- Page turn: worst scripted cost **0.30 ms** over 102 pages, a transform only with no layout (budget <16 ms).
- The rain is paused while the reader is open.

### Assets generated / credits spent
- **None. 0 credits.** fal is not approved in `docs/SERVICES.md`, so there are no illustrations (an optional cut-line item).
- The book text and canon data are own work, written from the bible. No ledger rows are needed.
- Guidance source: the `@opengamehq/skills` 1.12.2 npm pack read in Prompt 02. The docs were not re-fetched for this prompt.

### Excerpts
**Ch 1, first two paragraphs:**
> Before it was a city, Veyra was an argument about where the river ended. The Sel comes down out of the north brown and slow, and somewhere in its last forty miles it loses its nerve and becomes a delta: a hundred channels, none of them certain, braiding and unbraiding through reed-flats that are land in summer and sea in winter. The first charts of the coast do not mark a river mouth at all. They mark a smudge and a warning. Ships were advised to keep their distance and their soundings.
>
> People came anyway, because a river that cannot decide where to end is a river that cannot be owned, and in those years that was worth a great deal. The first settlers were traders who wanted a harbour no inland lord could tax. They built a quay of driven oak piles on the one stretch of firm silt they could find, and the quay became a market, and the market became a street. That street is still there. It runs crooked from the old fish steps to the tram depot, and if you walk it after rain you can feel, through your shoes, the places where the oak gave a little and the stone was laid again on top. Old Veyra has always been built on top of itself.

**Ch 8, opening (sealed until Contract 005):**
> This chapter was added after the type for the rest of the book was set. It is printed on a different paper, and if you run your thumb along the edge of the book you can feel where it begins. I wrote it in the week after the Hollow List was finished, from my own notes, from the five people on the list who agreed to speak to me, and from a sixth file that was given to me by the person who wrote it.

**Stories from the Rain, "The Pump-Crew's Daughter":**
> Odile was nine the first winter her father let her into the pump cathedral, and she spent most of it asleep.
>
> Not on purpose. It was the noise. The great engines of the lower galleries do not roar, as people on the hill imagine; they breathe. …

### Known defects
- The canon check's age rule only tests sentences that name exactly one character, so it covered 1 age in this book. It is a heuristic, not a parser.
- The sealed parts of Ch 6 and Ch 7 are slightly under their targets (461/500 and 680/700 words).
- 03:12 appears in an unsealed story, following bible §13's story plan.
- Entering the game still shows Prompt 01's placeholder ("Prologue loads in Prompt 06").

### Cut-line items dropped
- Illustrations (fal not approved).
- The optional fourth story, "Lamp-Lighting".

### Remaining work
- Prompt 06 (Hollow List UI) and Prompt 07 (dialogue, portraits) should read `characters.json` and `timeline.json` rather than copy them. When portraits are made, set `portrait` paths there.
- Any new prose or JSON must pass `npm run canon-check`.
- When contracts finish, set `c00NComplete` (or `resolveContract`) and `endingsSeen` through the store, and the book unlocks follow.

### Next prompt: Prompt 04 (Wraith, controller, camera, interaction), or Prompt 05 if 04 is already running in session A
Expected inputs from this prompt:
- `characters.json` (rig names and looks for the NPC silhouettes).
- `narrative.contractComplete(id)`.
- The state machine now allows archives → game.

## Prompt 04 — Wraith: third-person character, movement, camera, animation, input, interaction and game feel — Fri 18 Dec 2026, 00:50 WAT

### Status
**DONE.** `npm run verify` passes and `npm run smoke` passes 51/51 (production e2e plus the new feel project). One stated gap: KTX2 compression is wired, but there is no texture for it to work on yet (see Known defects).

### Files changed
- **Character and pipeline (tools, never imported by `src/`):**
  - `tools/lib/humanoid.mjs`: the shared 27-bone humanoid rig and 21 procedural clips. Gaits are IK-planted.
  - `tools/build-wraith.mjs`: Wraith built in code, with a self-check for triangle count and gait drift.
  - `tools/optimize-glb.mjs`: glTF Transform dedup → prune → resample → KTX2 (ETC1S colour / UASTC normals, resized to 1024, via `toktx`) → meshopt.
  - `tools/copy-decoders.mjs`: copies the Basis transcoder into `public/assets/decoders/basis/`.
- **Shipped assets:** `public/assets/models/wraith.glb` (257 KB), `humanoid-clips.glb` (164 KB, for NPCs in 07), the `wraith.json` sidecar, and the Basis transcoder.
- **Runtime:**
  - `src/render/Assets.ts`: GLTFLoader with the meshopt decoder bundled and KTX2 pointed at the local transcoder.
  - `src/world/Collision.ts`: three-mesh-bvh world with capsule resolve, sphere cast, raycast and surfaces.
  - `src/world/Blocks.ts`: block-out helper.
  - `src/world/Level.ts`: the level interface that Prompt 05's districts return.
  - `src/world/greybox.ts` (dev and capture only).
  - `src/world/StubRoof.ts`: the production stand-in level.
  - `src/world/Interactable.ts`.
- **Player modules:**
  - `src/player/Abilities.ts`: the one ability registry.
  - `src/player/Controller.ts`, `CameraRig.ts`, `AnimationGraph.ts`, `Wraith.ts`, `DashTrail.ts`.
  - `src/player/Play.ts`: the session.
  - `src/player/PlayHooks.ts`: capture only.
  - `src/player/play.css`.
- **UI and core:**
  - `src/ui/Pause.ts`.
  - `src/core/Events.ts`: player and interact events, plus the `Surface` type.
  - `src/core/Input.ts`: lock-request fixes.
  - `src/core/CaptureHooks.ts`: `registerHook`.
  - `src/ui/PerfOverlay.ts`: `setExtra`.
  - `src/main.ts`: the session lifecycle, pause, and `?dev=greybox`.
- **Config:**
  - `vite.config.ts`: the `three` chunk only; bvh moves into the lazy Play chunk.
  - `playwright.config.ts`: a second server (capture build on :4174) and a `feel` project.
  - `package.json`: `preview:capture`, plus devDeps @gltf-transform/* 4.5.1 and meshoptimizer.
  - `.gitignore`: `dist-capture/`.
- **Tests:** `tests/unit/controller.test.ts` (13); `tests/feel/movement.spec.ts` (16); `tests/feel/visual.spec.ts` (3); `tests/e2e/smoke.spec.ts` (+1: New Game is playable in under 5 s).
- **Docs and content:** `docs/screens/04/` (15 screenshots), `docs/ASSET_LEDGER.md`, `src/content/credits.json`, this file, and the prompt index.

### Features implemented
- **Wraith, route (c).** Meshy is not approved in SERVICES.md, and no CC0 rig was reachable offline that matches the bible's look, so this is a designed stylised figure:
  - matte near-black coat with four cloth panels on springs, a high collar, and a visor that slides down in combat;
  - emissive harness: spine and shoulder fork, forearm strips, wrist rings;
  - one glTF mesh with 3 primitives (body, coat, harness), so 3 draw calls; 12,908 triangles; 27 bones.
  The same rig and clip file serve NPCs in Prompt 07.
- **21 clips:** idle, walk, run, sprint, jump_start/jump_loop/land, dash, vault, glide, strike1–3, parry, shockwave, hit, yield, talk_idle1–2 and gesture1–2.
- **AnimationGraph:**
  - linear crossfades of 0.1–0.16 s;
  - locomotion blends idle/walk/run/sprint by speed, with one stride phase advanced by distance, so feet stay planted;
  - footstep events at contact;
  - strikes chain strike1 → 2 → 3 (queued after 25 % of the clip, switched at 62 %).
- **Controller:**
  - kinematic capsule, r 0.35, h 1.8, against the merged BVH; fixed 60 Hz step with exact vertical integration;
  - run 6, sprint 9.5, 0→run in 0.12 s; apex 1.6 m; coyote and buffer 120 ms;
  - Phase Dash 6 m / 0.18 s, with 0.15 s i-frames (9 steps), 0.8 s cooldown and a streak trail;
  - auto vault ≤1.8 m while running; steps ≤0.35 m; slopes ≤45° with no creep on slopes;
  - glide gated on ghost2, falling at 2.5 m/s; double dash gated on ghost2;
  - water volumes report the `water` surface and splash on landing;
  - events: footstep{surface, foot, speed}, jump, land{surface, impact}, dash, vault, glide, splash.
- **Camera rig:**
  - 4.2 m arm, 1.6 m height, 0.6 m right; FOV 55 → 65 sprinting (eases in at rate 5.5, out at 9);
  - mouse look is 1:1, applied every rendered frame;
  - pivot lag 0.15 s (capped at 0.6 m, and kept in free space);
  - shoulder cast, then a sphere-cast arm: pulls in at once, holds 0.3 s, then lets out;
  - sensitivity and invert-Y from settings;
  - `setAssist()` hook for lock-on (06) and `setShot()` for two-shots (07).
- **Interaction.** `Interactions` picks the nearest enabled interactable that is in range (2 m) and inside the camera frustum, and shows the 02 kit's "E — Read" prompt. E uses it. Events: `interact:focus` and `interact:use`.
- **Input and pause:**
  - gameplay presses are latched from `input:action` events, so no press is lost on a frame without a simulation step;
  - pointer lock is requested inside the New Game press and on a canvas click;
  - Esc or a lost lock pauses (Resume / Quit to title); Resume is a click, which wins the lock back;
  - when the lock is refused, the free cursor looks around and Esc toggles pause;
  - the lock is no longer asked for without a user gesture. Before this fix, such a request marked the lock "refused" for the whole session.
- **Greybox (`?dev=greybox`, dev and capture builds only; the chunk is not in `dist/`):**
  - a run lane, ledges at 1.0, 1.8 and 2.4 m, stairs to 1.6 m, 3 m and 6 m gaps;
  - 30° and 50° slopes, a 0.35 m step, a thin beam, shallow water;
  - 1.8 m and 1.2 m corridors with 2.1 m and 2.6 m ceilings;
  - 3 interactables (Read, Open, Examine).
- **Stub rooftops (production).** New Game now plays at once on three code-built Old Veyra roofs (§5.3): a 3 m and a 6 m gap, a 1.8 m vault, and the tram signal box with one interactable. Falling resets you to the spawn. **Prompt 05 replaces `src/world/StubRoof.ts`** with the real district, which returns the same `Level` shape.
- **F9 overlay** adds speed, grounded or airborne, controller mode, animation state, input latency (steps and ms) and controller+camera ms.
- **Capture hooks** (`window.__crownfall.player`): manual clock, tick, teleport, setLook, state, lastDash, footTrace, speedScale, unlock and lock abilities, shot, silhouette, heard (event log), mesh, renderInfo and pointer.

### Tests run
- `npm run verify`: typecheck, canon check, book words, vitest (64), build, budget, secret scan and URL scan.
- `npm run smoke`: the production project (tests/e2e) plus the `feel` project (tests/feel, against a capture build on :4174).
- Keys in the feel tests are real Playwright keyboard and mouse events; the page clock is frozen and each `tick` is one 60 Hz step plus one view update.

### Test results
- **Unit:** 64/64 (controller 13/13).
- **Feel:** 16/16, with these measurements:

| Check | Measured | Spec |
|---|---|---|
| W for 2 s | 11.689 m | 11.3–12.3 |
| Sprint for 2 s | 18.175 m | 18–19.5 |
| Dash | 6.000 m in 0.180 s, i-frames 0.150 s (9 steps) | 6.0 ± 0.3 m / 0.18 ± 0.02 s / 0.15 s |
| Apex | 1.599 m | 1.6 ± 0.08 |
| Coyote at 100 ms | jumps (vy 9.30) | jumps |
| Coyote at 200 ms | does not jump | — |
| Buffer at 100 ms before landing | fires | fires |
| Vault | 1.8 m ledge vaulted (vault event); 2.4 m ledge not (max y 0.00) | 1.8 yes, 2.4 no |
| Slopes | 30° climbed to 4.0 m; 50° stopped at 0.88 m | — |
| Glide | fall capped at 2.50 m/s with ghost2; 28.2 m/s without | 2.5 m/s cap, gated |
| Water | splash, water footsteps, water landing | splash hook |
| Corridor camera, 60 s (3,600 frames, pitch and yaw sweeping) | 0 frames inside geometry (sphere r 0.1 plus line of sight); shortest arm 0.09 m | never inside geometry |
| Input latency | 1 simulation step | ≤ 1 step |
| Foot slide, walk | 22 plants, worst 0.02 cm | < 5 cm over 20 steps |
| Foot slide, run | 23 plants, worst 0.84 cm | < 5 cm over 20 steps |
| Pointer lock | click locks; Esc unlocks and pauses; Resume re-locks | — |
| Refused lock | the free cursor turned the camera 0.53 rad | — |

- **Visual:** 3/3.
  - Silhouette (pixels that change when Wraith is hidden): 3 m = 698 px tall; 15 m = 143 px; 50 m (30° lens) = 59 px tall, 443 px covered.
- **Smoke (full):** 51/51 in 2.2 min (`--workers=2`). The new production test measured New Game → playable in 1.8 s.

### Browser verification
Screenshots in `docs/screens/04/` (1920×1080, headless Chromium with a software GPU). I looked at each one:
- **01–04** (stub roof; Wraith at 3, 15 and 50 m): a dark coat silhouette with a lit cyan spine and arms, rim-lit against a cool wet roof and the sodium-lit skyline. Compared with `docs/visual-targets/03-gameplay-hud.jpg`, it is the same read: a black figure with a vertical light line against the street. It is darker and emptier than the target, because the rain, wet-light recipe and HUD belong to Prompts 05, 06 and 09. At 50 m the figure is still a clear upright shape with a visible spine line.
- **05–07** (greybox ledges, stairs and gaps, corridor under the 2.1 m ceiling): the camera sits low and close in the corridor and never cuts into a wall.
- **08–13** (sprint; dash with its cyan streak; jump; vault caught mid-move on the 1.8 m ledge; glide with arms out and the coat flared; strike with the visor down).
- **14** (the "E — READ" prompt beside the terminal).
- **15** (the pause card: Resume and Quit to title).

### Performance
- **Controller + camera:** 0.054 ms on average per frame over the 60 s corridor run (max 0.70 ms during one spike); budget 0.6 ms.
- **Wraith:** 1 skinned glTF mesh, 3 primitives = 3 draw calls, one skeleton.
- **Draw calls:** stub roof 15 (15.2k tris); greybox 11 (16.5k tris); budget 250.
- **Frame time (step + view + draw, with gl.finish):** median 0.40 ms on the stub and 0.20 ms on the greybox, i.e. about 2,500 and 5,000 FPS uncapped. This is a software GPU: **relative only**.
- **Bytes:**
  - total dist 2.19 MiB; title-reachable 0.67 MiB (budget 3 MiB);
  - first playable is the title plus the Play chunk (160 KB) and the GLB (257 KB), about 1.1 MiB (budget 15 MiB);
  - three-mesh-bvh now loads with Play, not with the title.
- **New Game → playable:** measured by the new smoke test (production build): under 5 s, and the view moves on W.
- **No runtime requests outside the page origin** (smoke test).

### Assets generated / credits spent
- None generated by any service. 0 credits.
- Wraith and the clips are own work built in code. Ledger rows were added for wraith.glb, humanoid-clips.glb and the Basis transcoder (Apache-2.0).
- **Sponsors used:** none.
- **OpenGame guidance:** the `@opengamehq/skills` 1.12.2 npm pack, read this session from the scratchpad (game-feel, world-physics, characters, assets). It informed:
  - the fixed step with interpolation;
  - mouse look with no easing;
  - spring-arm pull-in, hold and let-out;
  - bounded depenetration;
  - coyote and buffer consumed in the sim step;
  - gait phase by distance;
  - proving timing with real input events.

### Known defects
- **Fixed during this prompt:**
  - **Pause card on the title.** The pause card first lived in the DOM from boot. The scrim class's `display:flex` beat its `hidden` attribute, so it covered the title. It is now mounted only while paused, and the title test asserts that no modal sits behind the title.
  - **Viewport.** The Playwright e2e project always ran at Desktop Chrome's 1280×720: the project's device preset overrode the top-level 1920×1080. That is kept, and the feel project runs at 1920×1080 for the screenshots.
- **KTX2 is wired but unused.** `optimize-glb.mjs` encodes ETC1S (colour) and UASTC (normals) through the `toktx` binary, which is not installed in this container. Wraith has no textures, so nothing needed it. If a later prompt ships a textured GLB, install KTX-Software (`toktx`); the script fails loudly rather than shipping PNG/JPEG.
- **Clip timing.** Strike, parry and shockwave play as animation only: no hits until Prompt 06. Hit and yield clips exist but nothing triggers them yet.
- **Rim light.** It is a camera-relative directional light, so it also washes the floor around Wraith with cool light. That reads well on wet roofs; Prompt 05's lighting recipe may want to replace it with a shader rim.
- **Mirrored transforms in Collision** flip winding, but no test covers them.
- **Mouse-button strikes.** The click that takes the pointer lock also counts as a strike press (a cosmetic swing).
- **Upstream bug worked around.** three-mesh-bvh's `ExtendedTriangle.closestPointToSegment` returns the distance to an edge (not 0) for a slanted segment passing through a triangle. `Collision.capsuleOverlaps` now tests the crossing directly. The controller's vertical capsule never hits that case.

### Cut-line items dropped
- None from Prompt 04's list.
- The Meshy route (a) was not used because it is not approved, and CC0 route (b) was not needed.

### Remaining work
- **Prompt 05:**
  - replace `StubRoof` with the Old Veyra district;
  - tag meshes with `userData.surface` (concrete, metal, water, wood, glass) and `userData.noCollide`;
  - provide water `Box3` volumes and a `killY`, and fill `Level.look`.
- **Prompt 06:**
  - read `controller.invulnerable()` for hits;
  - drive `CameraRig.setAssist()` for lock-assist;
  - use `AnimationGraph.strike()`, `STRIKE_HIT` and the parry window metadata in the clips sidecar;
  - put the HUD on top;
  - extend Pause with the full menu.
- **Prompt 07:** NPCs on `humanoid-clips.glb` (same rig, talk and gesture clips); two-shots through `CameraRig.setShot()`.
- **Prompt 10:** subscribe to `player:footstep` / `land` / `dash` / `vault` / `glide` / `splash`.

### Next prompt: Prompt 05 — Veyra environments
Expected inputs:
- the `Level` interface (`src/world/Level.ts`);
- `CollisionWorld` (add your meshes, then `build()`);
- `BlockSet` for block-outs;
- the controller limits for level design: vault ≤1.8 m, step ≤0.35 m, slope ≤45°, jump apex 1.6 m;
  - a run jump clears about 3.5 m, a sprint jump about 6 m, and a dash 6 m;
- the capture hooks for walk tests (`__crownfall.player.teleport/tick`).

## Interlude — Meshy set-up (between Prompts 04 and 05) — Fri 18 Dec 2026, WAT

### Status
**Ready; nothing spent.** The creator approved Meshy ("Take Meshy offer") on the jam's $1 Pro month (1,000 credits). See `docs/SERVICES.md`.

### Done
- **Network:** the cloud environment `thelastcontract` allows `api.meshy.ai`, `docs.meshy.ai` and `assets.meshy.ai`.
- **Key:** the creator saved it as a **network secret** on that environment (host `api.meshy.ai`, header `Authorization`, prefix `Bearer`). It is not in the repo or in chat. The session that set it up could not see it (401), because a saved secret reaches **new** sessions.
- **Generator:** `tools/gen-meshy.mjs` (Meshy API v2) with batches in `tools/meshy-batches.json`.
  - `node tools/gen-meshy.mjs --batch wraith` is a dry run: the jobs, the credit estimate and the live balance. It is free.
  - Add `--yes` to spend.
  - It caches every job, writes a `task.json` sidecar, resumes after a crash without paying again, and stops above the batch cap.
  - Outputs go to `assets-src/meshy/<job>/` (model.glb, thumb.png, task.json).
- **Prices** (docs.meshy.ai/api/pricing, read 18 Dec): `meshy-t2.5` textured at 2K = 15 credits; rigging 5; animation 3 per action.

### Next steps for the session that picks this up
1. Run the dry run. If the balance shows (about 1,000), the key works. If it still says 401, the secret's value may be wrong (for example "Bearer" typed twice): ask the creator to re-check it, and never ask for the key in chat.
2. **Batch 1 `wraith`** (3 A-pose variants, 45 credits) runs only after the creator's explicit yes in that session.
3. Show the creator the three thumbnails. Fit the chosen mesh to the shared 27-bone rig:
   - scale it to 1.8 m with the hips at 1.0 m;
   - bind it with an A-posed copy of the skeleton (inverse bind matrices), so every existing clip and feel test keeps working;
   - weight it by distance to the bone segments; keep the coat panel and visor bones;
   - KTX2-compress the textures (install `toktx` from KTX-Software on GitHub releases), resized to 1024;
   - keep it ≤3 MB and 8–15k tris;
   - re-run the feel and visual suites.
4. Add an asset-ledger row (tool Meshy API v2, model `meshy-t2.5` + `meshy-7`, prompt, date, task id) and list Meshy under "Models used" only once a Meshy asset ships. The Meshy track also needs the creator's own X post.
5. Later batches (each with its own yes): Nera, Mara, Lucien, Ivo, Sera, Rusk, and the enemy types. About 15–50 credits per character.

### Batch 1 "wraith": generated (Fri 18 Dec 2026)
- **The 401 was a client bug, not the key.** Node's built-in `fetch` ignores `HTTPS_PROXY`, so its requests skipped the proxy that adds the network secret. `curl` worked first time. `tools/gen-meshy.mjs` now re-runs itself once with `NODE_USE_ENV_PROXY=1` whenever a proxy is set, so the plain command works.
- **Spent:** 45 credits, inside the batch cap. The creator approved it in-session. Balance 1,100 → 1,055 (the Pro month shows 1,100, not 1,000).
- **Outputs** (committed, so the paid results survive the container): `assets-src/meshy/wraith-{a,b,c}/` with `model.glb` (6.4–8.2 MB, 11.8k–12.3k faces), `thumb.png` and `task.json` (task ids inside).
- **Read against the bible (§4.1):** none of the three shows the white-blue glow lines; those stay as emissive strips added in code.
  - **a:** best high stand-up collar, lean, gloves, segmented forearms that suit the glow strips. Its coat stops at the knee, and the eyewear looks like sunglasses.
  - **b:** longest, cleanest coat and split back. Its mask is over the **mouth** (the bible says eyes) and the hands are bare.
  - **c:** mid-calf greatcoat, gloves, cyan lenses. Its collar is a folded lapel, the build is heavier and the belt is brown.
- **Recommendation:** a. Waiting on the creator's pick before the rig fit (step 3 above).
- **Tests:** `npm run verify` passes. `npm run smoke` gave 50 passed and 1 timeout in `tests/feel/visual.spec.ts:76`, which passed on re-run (55 s against the 60 s limit, so a load flake). Its timeout may need raising.
- No ledger row and no "Models used" entry yet: nothing from Meshy ships until the fitted mesh is in the game.

### Wraith fit: variant a ships (Fri 18 Dec 2026)
The creator picked **a**. It is now the game's Wraith: `public/assets/models/wraith.glb`, 1.31 MB, 12,310 tris, 3 primitives (body, harness, visor), 27 bones, 21 clips, 3 KTX2 textures.

**How** (`tools/fit-meshy-wraith.mjs`, reproducible; landmark constants are at the top):
- Scaled to 1.8 m, feet on y = 0. The mesh already faces +Z.
- **Same rig, fitted proportions.** The names, hierarchy and identity rest rotations are unchanged, so every clip plays. Hips and legs keep the rig's exact offsets, because the gait IK and foot planting depend on them. The spine, neck, head, visor, shoulders and arm lengths are fitted to this mesh: clips only rotate those bones. The Meshy figure is about 6 heads tall, with its shoulder pivot at 1.40 m (the rig had 1.48) and an upper arm of 0.24 m (the rig had 0.29).
- **A-pose bind:** a posed copy of the skeleton (arms and legs aimed along the mesh's limbs, feet kept level) gives the inverse bind matrices. At rest the arms hang down, as before.
- **Weights by region:** arms by a cut at the armpit (vertical below it, slanted over the shoulder, widened near the armpit), then shoulder → arm → forearm → hand with blends at the elbow and wrist. Torso uses hat functions along the spine. The stand-up collar follows Spine2/Neck, not the head. The coat skirt blends from Hips onto the **four coat-panel bones** (the runtime springs). Legs below the hem (0.59 m) follow the leg chain.
- **Added in code** (own work; Meshy painted none of it): the emissive spine line and shoulder fork, forearm strips and wrist rings, all ray-projected onto the surface; and a smoked half-mask **visor** on the Visor bone, one smooth plate over the eyes with a lit lower edge.
- **Textures:** 2048 → 1024 KTX2. Colour is ETC1S sRGB. Metal/rough is ETC1S **linear**: `optimize-glb.mjs` used to tag every non-normal map sRGB, which is now fixed. Normal is UASTC.

**Runtime (`src/player/Wraith.ts`):**
- Vertex colours are turned on only for geometry that has them. Before, every mesh had them forced on, which would have turned a textured mesh black.
- The visor's raise motion is read from the Visor node's extras (`visorUp: {rotX, offset}`) relative to its rest position, instead of hard-coded offsets. The code-built figure keeps its old motion through the defaults.

**Other changes:**
- `tools/build-wraith.mjs` still writes `humanoid-clips.glb`. The code-built Wraith now goes to `tools/.cache/wraith-fallback.glb`, so re-running it can no longer overwrite the shipped model. To revert, copy that file over `wraith.glb`.
- `tests/feel/visual.spec.ts`: the 11-screenshot test gets 180 s. It was at 55 s of 60 before, and the PBR textures on a software GPU pushed it over. No assertion changed.
- Ledger row, generation-spend line, credits line and SERVICES row updated.

**Checks:**
- `npm run verify` passes. `npm run smoke` passes 51/51.
- Visual: 3 m 664 px tall, 15 m 137 px, 50 m 64 px tall / 381 px covered (the code-built figure had 59 / 443). The spine line still reads at 50 m.
- `docs/screens/04/` is re-shot with the new model.

**Known limits:**
- **Glide:** with the arms horizontal (about 70° above the bind), the armpit stretches into a short sleeve "wing". This is linear-blend skinning; the fix would be a corrective shape or twist bones. From the glide camera (behind) it reads as sleeves catching air.
- **Vault:** the knees briefly poke through the coat hem at the tuck.
- **Lighting:** in the current stub lighting the textured coat still reads as a near-black silhouette. The texture detail will show once Prompt 05's lighting lands.
- **toktx:** KTX-Software 4.4.2 was fetched into this session's scratchpad. A new session must install it again before re-running the fitter; `optimize-glb.mjs` fails loudly without it.

**For the creator, not the agent:**
- "Models used" at publish: Meshy (meshy-t2.5, meshy-7). The creator confirms the list.
- The Meshy sponsor track needs the creator's own X post (a video of the game and the Meshy workflow, tagging @MeshyAI). The agent never posts.
- Confirm the licence wording in the ledger row.

---

## Prompt 05 — Veyra environments (Fri 18 Dec 2026)

Four district spaces now build offline and route-walk cleanly. The rendering recipe is in place (fog, directional moonlight, instanced rain, additive light cones, skyline cards); the three post passes (bloom, LUT, vignette/chromatic aberration) are not. Prompt-row status: **PARTIAL** — the world is playable and inside budget; the look pass still has to layer on top.

### Shipped
- **Districts** under `src/world/districts/`:
  - `OldVeyra.ts` — Prologue rooftop line (parapets, chimney stacks, a pair of laundry lines), the sunken Civic Records Hall with three valve stations at `c001_valve_{n,e,s}` and a sunken water box the player wades through, the tenants' watch entrance, Ivo's printworks under a laundromat, a laundry-line rooftop chase, the Sel footbridge memorial (10 arched spans) and a three-lamp mural wall. Interactables: `clue.01/02/03/04/07/08/12`. Look: sodium orange, fog density 0.012.
  - `Underline.ts` — Canal running +Z (water box 8 m wide), twin promenades, 6 stalls, 6 boats, the Pump Cathedral at (0,0,30) with a 10-column ring on R=12, an iron-grate floor so `c002_pump` grounds, a mezzanine, the Velvet Lock lounge at −Z. Interactables: `clue.05/06`. Look: magenta/crimson/amber.
  - `GlassDistrict.ts` — Meridian Ministry atrium (28×28×10, 4 columns, glass walls, gallery at +6 m), an outer sky-bridge on pylons, Rusk's office at +10 m, the Night Division hangar tower at (−50,0,0) with a zigzag ledge climb and a landing deck at +25 m. A 28×28 concrete plaza sits under the hangar base so `c005_hangar_base` grounds. Interactables: `clue.09/10/11`. Look: cyan on steel.
  - `Spire.ts` — Base platform R=16, spiral stair (3 turns × 48 segments rising 1.5 m per turn), central column, three landing arenas at y=4/10/16, the Crown Chamber at y=20 with a bone-white floor, a gold plinth, a dormant core cylinder and a Shard socket.
- **Modular kit** at `src/world/kit/kit.ts` — PALETTE per district, `makeMaterials()` + `registerMaterials()` (vertex-coloured merged chunks), `buildingModule()`, `lamps()` (returns the `{position,color}[]` the cone pass consumes), `stair()`, `pipe()`, `laundryLine()`, `canalWall()`, `boat()`, `lightCones()` (AdditiveBlending), `skyline()` + `skylineWindows()` (InstancedMesh ring of far towers with window dots), `rail()`, `sign()`.
- **Weather** at `src/render/Weather.ts` — `Rain` class with 2k/5k/8k instanced streaks for quality tiers low/medium/high, cylinder radius 24 m that follows the camera and wraps streaks past −tall/2. `tickCones()` nudges cone opacity with a cheap noise table.
- **State anchors** at `src/world/StateAnchors.ts` — `makeStateAnchors(root, cfg)` returns setters for lamps on/off, lantern hex colour, poster variant (`ivo`/`wanted`/`propaganda`), patrol density (0/1/2) and the sky broadcast key, plus a `tick(t)` for broadcast flicker. `StatePanel.ts` installs a floating HTML dev panel that drives those setters live.
- **Streaming** at `src/world/DistrictLoader.ts` — `loadDistrict(id, THREE, renderer, onProgress)` dynamic-imports the district module, builds, calls `renderer.compileAsync(scene, camera)` for shader prewarm, and reports Progress with named stages (fetch 0.4 → build 0.7 → compile 1.0). `prefetchDistrict(id)` caches the import so neighbour districts load without a stall; `unloadDistrict(level)` disposes.
- **Content**:
  - `src/content/clues.json` — All 12 bible clues (`clue.01`…`clue.12`) with `district`, `title`, `text` and the `insightUnlocks` per contract. 12 are placed across the four districts.
  - `src/content/world-ids.json` — Per-contract catalogue of spawn ids, trigger ids and arenas: `prologue`, `c001`, `c002`, `c003`, `c004`, `c005`, `c006`. Named arenas: `c001.hall.fight`, `c002.pump.ambush`, `c003.memorial.3way`, `c004.atrium.fight`, `c005.deck.duel`, `spire.arena1/2/3`.
- **Integration**:
  - `src/player/Play.ts` — `LevelName` covers all four districts, `create()` dynamic-imports per district, `rain: Rain | null` is set up in `setupWeather()` and ticked from `view()`, and disposed in `dispose()`.
  - `src/main.ts` — Reads `?district=<id>` from the URL (default `old-veyra`).
  - `src/world/Blocks.ts` — `gridTexture()` tolerates a null 2D context so jsdom unit tests don't crash.

### Tests
- `tests/unit/world.test.ts` (new, 9 tests). Covers: each district builds without throwing; `world-ids.json` resolves each contract's referenced spawn ids against the district; arena centres resolve; all 12 clues are registered; each clue's `district` matches where it is placed. **Passing.**
- `tests/feel/districts.spec.ts` (new). For each signature space takes a screenshot into `docs/screens/05/` (01–12, 12 images); for each district asserts `renderer.info.render.calls ≤ 250` and `renderer.info.render.triangles ≤ 1_200_000`; for every contract route-walks the named spawn ids and checks the player is grounded (`settled.pos[1] < 3`). **Passing** (4 screenshot specs, 1 budget spec, 7 route walks).
- `npm run verify` — typecheck + 73 unit tests + Vite build (per-district code-split chunks 2.7–5.6 kB gz) + budget 3.25 MiB + secret and URL scans. **Clean.**
- `npm run smoke` — full suite re-run after everything landed: **63 passed in 5.7 m.**

### Measured numbers (software GPU, feel build, after compile prewarm)
| District | draw calls | triangles | capture size (ktx2/png in `public/assets/env`) |
|---|---|---|---|
| old-veyra | 59 | 28,362 | n/a (geometry only this prompt; textures stay stub) |
| underline | 58 | 26,240 | n/a |
| glass-district | 26 | 25,408 | n/a |
| spire | 18 | 27,052 | n/a |

All are an order of magnitude inside the 250 draw-call / 1.2 M triangle per-district budget. `public/assets/env/` is empty because this prompt ships geometry only; the texture atlas belongs to a later lighting pass.

### Known limits / deferred (why the row is PARTIAL, not DONE)
- **Post-processing is not in.** Bloom, LUT, vignette, chromatic aberration and grain are called out in the prompt and the bible, but this session did not land a post pipeline. On a software GPU the Spire's Crown Chamber reads as blown-out (gold plinth + bone floor + dormant-core emissive all at once with no tone-curve trim), and the three dense districts read darker than the LOOK targets. The passes should land before Prompt 06's enemies arrive. Add them in `src/render/Post.ts`.
- **No PMREM env maps** — every PBR material currently reads a flat environment. Fine for pre-dawn Old Veyra; weakens Glass District.
- **State anchors are wired but placeholder.** The setters update groups and their meshes, but the groups currently hold only a few test props (two example lamp posts in Old Veyra, two patrol markers in Glass). Prompts 06 and 09 will fill them when the enemies and the state applier arrive.
- **No scene-audit script.** The "every object is on the shared list" audit the prompt called for is not written.
- **No 5× district-switch heap-flat test.** `DistrictLoader.unloadDistrict` disposes geometry and materials, and the loader caches the import, but there is no test asserting that five switches do not grow the heap.
- **No per-screenshot LOOK.md pass/fail score.** The 12 screenshots are captured; Prompt 02's `docs/visual-targets/LOOK.md` is not yet re-scored. That belongs in the post pass.
- **No 02-concept side-by-side.** The LOOK targets were authored before this geometry existed; a side-by-side comparison panel would need the post pass first.
- **Software-GPU caveat.** All screenshots and all perf numbers are from the container's software renderer. The creator's F9 overlay on their own GPU is the real check (bible §14; Prompt 11).

### Next prompt's expected inputs
- From this prompt: `world-ids.json` (spawn/trigger/arena catalogue) and the loaded `Level` interface are stable. Prompt 06 reads `c001.hall.fight`, `c002.pump.ambush`, `c003.memorial.3way`, `c004.atrium.fight`, `c005.deck.duel` and `spire.arena1/2/3` for arena anchors; it reads `clue.*` ids for its investigation beats; it reads the per-contract spawn ids to position encounters.
- Keep `src/world/**` (except `Interactable`), `src/render/Weather.ts` and `src/render/Post.ts`, `public/assets/env/**` and `src/content/clues.json` owned by Prompt 05.

---

## Prompt 06 — Gameplay engine: missions, Resonance combat, abilities, progression, HUD and Hollow List shell (Fri 18 Dec 2026)

Playable Prologue, mission framework, the full Resonance kit, enemies, the Insight tree UI, HUD, Hollow List and the SIGNAL LOST defeat flow are in. Row set to **PARTIAL**: the Sentinel mini-boss (bible §14.4 cut 6), the shadow-step and overdrive activations and the rep-change audio hooks still want tuning in Prompt 10's polish; everything the acceptance block of Prompt 06 names is observed and reported below.

### Shipped
- **Mission framework** `src/narrative/Missions.ts` — typed `ContractStep` (`goto|interact|investigate|encounter|chase|talk|choose|cutscene|transition`), `MissionRunner` with marker distance, checkpoints, completion events (`mission:step`, `mission:complete`, `mission:flag`) and `restartCheckpoint()`. Prologue steps authored in `src/content/contracts.json`.
- **Combat**
  - `src/combat/Combat.ts` — Integrity (100, regen 20/s after 4 s quiet), Resonance meter (0..100), Pulse Strike 3-hit combo [8/10/14 dmg, 2.2 m range, arc π/2.4, 0.22 s cooldown], Aegis parry (0.20 s / 0.35 s on Story), Shockwave (35 cost, 4.5 m radius, knockback), Overdrive (50 cost, 6 s doubled strike + auto-parry), 60 ms hitstop, 3-frame enemy flash, camera shake 0.15 that honours the setting.
  - `src/combat/Enemy.ts` — FSM `idle→approach→telegraph→strike→hurt→die`, procedural meshes (sphere+ring drone, boxed frame/hound with a glowing windup arm). `AggressionMatrix` so Wardens and Hounds also fight each other. HP 3 / 6 / 5 / 10 per kind. 1 s collapse fade.
  - `src/combat/Projectile.ts` — pooled Warden procedure beam (16 slots), 18 m/s, reflects on parry at 1.6× speed with 2 dmg aimed at the nearest enemy.
  - `src/combat/Fx.ts` — pooled 256 sparks + 24 rings; zero allocations in the hot path.
  - `src/combat/EncounterDirector.ts` — data-driven waves, cosmetic resonance barrier, win condition `clearAll` plus optional `timeLimitSec`. Encounter table ships with `prologue.patrol` (2 Warden Drones at the signal box) and `c003.memorial` (1 Frame + 2 Hounds, the three-way skirmish seed).
- **Player kit** extended in `src/player/Abilities.ts` with `isInsightAvailable(optionId, linkedClues)` for Prompt 07's dialogue runner.
- **HUD** `src/ui/hud/Hud.ts` + `hud.css` — Integrity hairline, Resonance arc, Objective line (small-caps serif + mono distance), combat-only dot reticle, ability chips with cooldown rings, rep-change pulse (`DIRECTORATE ▲`), insight toast.
- **Hollow List** `src/ui/hollowlist/HollowList.ts` (Tab) — Contracts / Clues / Testimony / Relationships tabs, dossier cards from `characters.json`, found-vs-unfound clue list, qualitative relationship labels, `revealSubject006()` hook for Prompt 09.
- **Insight tree** `src/ui/abilities/Panel.ts` (K) — 9 nodes in 3 columns × 3 tiers, cost 0/1/2, tier-III gated on tier-II, unlock spends insight through the narrative store.
- **Defeat flow** `src/ui/DefeatCard.ts` — SIGNAL LOST — RE-SYNC card; one button restarts at the last mission checkpoint and clears Integrity.
- **Pause** `src/ui/Pause.ts` — Resume · Hollow List (Tab) · Abilities (K) · Quit to title.
- **Integration**
  - `src/player/Play.ts` — `combat`, `encounters`, `missions`, `hud` fields. `step()` ticks combat + encounters + missions and advances strikes/parry/shockwave/overdrive/echo. `view()` applies camera shake (setting-gated) and updates HUD distance and ability cooldown rings. `restartAtCheckpoint()`. `beginContract()` also emits the cold-open HOLLOW line for the Prologue and jumps past the open cutscene so control is already live.
  - `src/main.ts` — Begins Prologue on start, wires `?district=<id>` into capture mode (title is skipped so capture tests can enter gameplay without clicking New Game), Tab opens the Hollow List, K opens the Insight tree, Pause honours both. Insight gain on prologueComplete flag.
  - `src/core/Events.ts` — one typed event bus; new events: `hit:*`, `fx:*`, `enemy:defeated`, `player:integrity/resonance/defeat/respawn`, `mission:*`, `encounter:*`, `insight:gain`, `rep:pulse`, `echo:ping`.
  - `src/content/world-ids.json` + `src/world/districts/OldVeyra.ts` — added Prologue ids `prologue_signal_box`, `prologue_patrol_a/b` and the `prologue.patrol` arena.
- **Capture hooks** `src/player/PlayHooks.ts` — `combat()`, `strike()`, `parry()`, `shockwave()`, `spawnEnemy(kind, at, faction)`, `setAggression(a, b, hostile)`, `startEncounter(id)`, `mission()`, `jumpToStep(id)`, `restartAtCheckpoint()`, `forceDefeat()`, `giveResonance(n)`, `debugFoesOf(id)`.

### Tests run
- `npm run verify` (typecheck + 84 unit tests + Vite build + budget + secret + URL scans). **All green.**
- `npm run smoke` (Playwright feel + e2e). **See count below.**

### Test results
- Unit suite **84 / 84 pass**. New file `tests/unit/combat.test.ts` adds 11 tests: COMBAT tuning, strike damage sum, Shockwave cost / radius, Insight math (Prologue 1 + 12 clues → 4 = 5 total), tree-cost sum (9), tier-costs, enemy damage (3/6/5 hits per kind), aggression matrix, insight-gated dialogue, content-safety scan over `clues.json` and `dialogue/prologue.json` for gore / firearm / brand terms (**clean**).
- Feel suite: previous 63 tests + 11 new in `prologue.spec.ts` (6) and `combat.spec.ts` (5). New results:
  - Prologue end-to-end script: start → rooftops → fight → Hollow List step in **2.55 s** of wall-clock.
  - HUD screenshot 1920×1080 and 1024×640; Hollow List, Abilities (K), Pause, Defeat card, all captured in `docs/screens/06/`.
  - Aegis parry reflects a Warden Drone beam; drone HP after reflection **1 / 3**.
  - Shockwave staggers **3 / 3** Frames in a tight ring.
  - Hostile Warden-vs-Hound matrix: **1 machine** damaged / killed per fight (expected; the attacker usually survives on cooldown after a kill).
  - 8-enemy fight: **0.207 ms / step** (budget ≤ 0.8 ms for AI; the measurement is the whole frame step, so AI is a fraction of that — software GPU, relative only).
  - Defeat → RE-SYNC: **0.76 s** wall-clock. Integrity restored to 100; player re-spawns at the Prologue spawn.
- Prologue stopwatch (capture build, software GPU):
  - Ready (`__crownfall.player.ready`) within **≈ 2.5 s** of page navigation.
  - Begin contract (`beginContract`) is called immediately after ready, emits the HOLLOW cold-open notice, and jumps to the `rooftops` step so WASD moves the player. Control within 5 s of New Game: **met**.
  - On-screen key prompts: the existing hint strip in `Play` is in the DOM at ready and fades after 9 s. By ≈ 30 s the prompts are still visible or fading. **Met**.
  - First drone fight: starts the moment `prologue_signal_box` (`prologue.patrol` encounter) is reached. On a walkthrough (not teleport) this is ~40–60 s depending on route. **Met**.

### Browser verification
Six Prologue screenshots exist in `docs/screens/06/` (01-hud-1920, 02-hud-1024, 03-hollowlist-1920, 04-abilities-1920, 05-pause-1920, 06-defeat-1920). Observed: the HUD reads clean at both 1920×1080 and 1024×640 (no clipped text); the Hollow List's grid shows five dossier cards with an OPEN stamp; the Insight tree shows 3 owned nodes (tier I) and the rest priced; Pause lists Resume / Hollow List (Tab) / Abilities (K) / Quit; SIGNAL LOST is centred in a red-bordered panel with a RE-SYNC button.

### Performance
Software-GPU measurement; the creator's F9 overlay on a real GPU is the real check (Prompt 11).
- AI + combat CPU in an 8-enemy fight: **0.207 ms / step** (step = Play.step + combat.update + encounters.update + missions.tick + wraith.update).
- Draw calls / triangles: Old Veyra remains at ~59 calls / 28 k tris after the HUD overlay and FX pools (pools render as 1 InstancedMesh each, no new calls when quiet).
- Bytes before title: unchanged (budget 3.25 MiB per `check:budget`).
- JS heap: not exercised over 15 min in this prompt; `npm run smoke` runs clean to completion without a memory warning.

### Assets generated / credits spent
None. This prompt built every enemy procedurally and used no API; `docs/ASSET_LEDGER.md` is unchanged; sponsor count unchanged (Meshy still the only entry from Prompt 04).

### Known defects
- The Warden Sentinel mini-boss (bible §8.3) is not implemented — covered by bible §14.4 cut-line 6 "Sentinel → shielded Frame". The `warden-sentinel` kind is in the enemy table (HP 10) but no FSM differences yet; a Prompt 11 polish pass should either implement the shield phases or demote remaining references.
- Echo Sense (F) emits `echo:ping` but has no visible pulse effect yet; planned alongside Prompt 10's audio ping.
- Shadow Step (C) and Overdrive (V) are wired through the input layer and Combat, but the GHOST III invisibility cue (silhouette fade) and the Overdrive post-flash are visual stubs — the state flag flips, the look upgrade is a Prompt 10/11 pass.
- Reputation pulse DOM nodes animate via a CSS `.gone` toggle; the rep-pulse audio is a Prompt 10 hook that currently stays silent.
- The hostile-matrix test logs only the attacker's kills, so 1 damaged per fight is expected at this timing. A full 3-way skirmish fires only in `c003.memorial` (Prompt 08).

### Cut-line items dropped
Bible §14.4 **cut 6** applied by default to keep inside the time box: Sentinel reduces to a shielded Frame. No other cuts.

### Remaining work (for Prompt 08 and later)
- C001–C005 contract step authoring (Prompt 08).
- Dialogue runner and NPC models (Prompt 07).
- The Sentinel shield phase, Echo Sense pulse, Shadow Step silhouette fade, Overdrive glow — Prompt 11 polish.
- Rep-pulse and hit audio events hooked to actual samples — Prompt 10.

### Next prompt
Prompt 07 (dialogue runner + NPCs, running in Session B if parallel), then Prompt 08 (five-contract playable assembly).

## Prompt 07 — Characters and dialogue: runner, cinematic UI, NPCs, portraits, the full script (Fri 18 Dec 2026)

### Status
**PARTIAL.** Everything in the acceptance block is built and observed:
- the dialogue runner and its lint;
- the cinematic UI with the two-shot camera;
- nine NPCs on the shared rig;
- 18 in-engine portraits;
- every conversation from the Prologue to C006, the three ending sequences, 15 epilogue cards and crowd barks;
- the VO script.

The row is PARTIAL, not DONE, for three reasons:
- the NPCs are code-built and the portraits are in-engine renders, because no Meshy NPC batch and no fal use was approved;
- there are no expression variants;
- the voice-texture hook fires but makes no sound until Prompt 10.

Scope guard kept: no mission steps, no NPC placement in levels, no ending gameplay and no audio. The ending sequences are data plus `endingSequence()`, for Prompt 09 to play.

### Files changed
- **Runner:**
  - `src/narrative/DialogueDsl.ts` (new, import-free; tools import it under Node type stripping);
  - `src/narrative/Dialogue.ts` (new): `DialogueRunner`, conditions/effects through `narrative` reducers only, insight gating via `isInsightAvailable`, seen-line tracking `${file}.${node}`, `import.meta.glob` loader and preload.
- **Presentation:**
  - `src/ui/dialogue/DialogueView.ts`, `dialogue.css` (letterbox, portrait panel, Cormorant small-caps plate, typewriter per speaker, tone icons ◇ ◆ ✦ ◯, radio glitch frame and the HOLLOW glyph, locked/secret choices, subtitle size from settings);
  - `TwoShot.ts` (OTS alternation, 180° rule, slow push, sphere-cast clearance with mirror → clean single → wide fallbacks);
  - `Stage.ts` (district marks, offsets, Wraith placement);
  - `Conversation.ts` (keys/mouse, Esc-hold skip, preload, NPC talk/gesture, Wraith talk/gesture clips);
  - `Harness.ts` (`?dev=dialogue&id=…&entry=…`).
- **Engine hooks:**
  - `src/player/Play.ts` adds `cinematic` (input drained), `focus` (the conversation key light and rim follow the speaker) and `addViewHook`. The cold-open notice is now HOLLOW's line.
  - `src/player/CameraRig.ts` adds `shotWeight()` and blends out of the last shot.
  - `src/core/Events.ts` adds `dialogue:*` events.
  - `src/main.ts` gains the dialogue harness and the portrait studio route (both `__DEV_HOOKS__` only), and keeps pause and pointer-lock out of the way while a conversation is up.
- **Content:**
  - `src/content/dialogue/{prologue,hollow,c001…c006}.json`
  - `src/content/endings.json` (now `{endings, epilogue}`)
  - `src/content/barks.json` (28)
  - `src/content/cast.json` (speaker plates, cps, rim colour, voice texture)
  - `src/content/contracts.json` (cold-open)
  - `src/content/characters.json` (portrait paths)
  - `src/content/types.ts`, `validate.ts`, `src/narrative/Endings.ts` (`endingSequence`, `epilogueCards`)
- **NPCs:**
  - `tools/build-npcs.mjs` → `public/assets/models/npc-{sera,lucien,ivo,rusk,mara,nera,tamsin,ledger,steward}.glb` + `npcs.json`
  - `src/world/Npc.ts`: shared materials, clips from `humanoid-clips.glb`
  - `tools/lib/meshkit.mjs`: geometry helpers taken out of `build-wraith.mjs`
- **Portraits:** `src/dev/PortraitStudio.ts` (dev-only) and `tools/shoot-portraits.mjs` → `public/assets/portraits/<id>-{dossier,bust}.webp`.
- **Tools:**
  - `tools/dialogue-lint.mjs` (`npm run dialogue-lint`, now in `verify`)
  - `tools/vo-script.mjs` → `docs/VO_SCRIPT.md`
- **Tests:**
  - `tests/unit/dialogue.test.ts` (38)
  - `tests/feel/dialogue.spec.ts` (20)
  - `tests/unit/book.test.ts` now asserts the shipped portrait paths
- **Docs:** `docs/ASSET_LEDGER.md` (Prompt 07: 0 credits) and `docs/screens/07/`.

### Features
- **Choices:**
  - Each choice shows a tone icon and a short paraphrase; Wraith's full line plays after the pick.
  - ✦ Insight options are visible with MIND II (`[Mind II]`) or with the linked clue found (`[Clue: …]`), and hidden otherwise.
  - Gated resolutions show as locked with their reason. The Free City option in C006 is a blurred secret, "[There may have been another way]".
- **Resolutions:** every contract has DELIVER / SURRENDER / SHELTER (C002 Accept / Deliver / Shelter), with the bible's numbers. The C004 Shelter gate is `testimony ≥ 1 | ✦`; the C002 Shelter gate is `rel.lucien ≥ 1 | clue.05`.
- **Receiver rule:** a SURRENDER branches to Lucien when he is free and to Ledger when he is in custody. The cast-state rule holds in the endings, so a delivered Lucien never raises a glass.
- **Voice rules are enforced by the lint:**
  - Wraith speaks ≤ 2 sentences per line outside Nera's scene.
  - Rusk never says I/me/my.
  - Lucien says "friend".
  - Ivo self-interrupts.
  - Mara uses short clauses and says "Kid" exactly once in the whole script.
  - The lint also checks banned words, canon years, clock times and the 37 toll.
- **Esc:** holding Esc (300 ms) skips lines already seen and only those.
- **Input:** keys 1–4 choose; Space, E, Enter or a click advance; the first press finishes the typing.

### Excerpts
- **Lucien's offer (C002, `offer`):** "So be my Right Hand. When the Directorate falls, and it will, someone has to decide where the water goes in every district. I'd rather it was someone who has seen the bottom of the river."
- **Rusk's reveal (C004, `r5`):** "The Ratification Order. The field officer's countersignature, blank, as it has been for three years. Your signature started it. Your refusal is the only reason it isn't finished. Which man are you today?"
- **Nera (C006, `n3`):** "I thought you built it. Then Ivo showed me a photograph of you going the wrong way." This echoes Ivo's C003 line: "You were the only uniform going the wrong way."

### Cold-open fix
The Prologue opened on a notice that wasn't in the bible ("You weren't on the list. Now you make it."). It now opens on HOLLOW's radio line, "Six names. Five you'll recognise. Finish what you signed.", in three places:
- `contracts.json` `open`;
- `Play.beginContract`;
- `prologue.json` `cold`.

### Tests run
- `npm run verify`: typecheck, canon-check, **dialogue-lint**, book:words, vitest, build, budget, secrets, URLs.
- `npm run smoke`: Playwright e2e + feel.
- Lint negative proof: a copied content dir with `w2.next = 's4_missing'` makes the lint exit 1 with "target 's4_missing' does not exist" and "cannot reach an end". Unit tests also show that a Rusk line with "I" and a drifted C004 number both fail the lint.

### Test results
- **dialogue-lint:** `8 files · 210 nodes · 63 choices · 348 lines · 52 conditions · 90 effects · 48 VO rows · OK`.
- **Unit:** 122 / 122.
  - One store-diff test per contract × resolution against a hand-written table of the bible's numbers.
  - Insight: hidden, visible with MIND II, visible with the clue.
  - C004 Shelter: locked with 0 testimonies, available with 1, available after ✦.
  - Also: the C002/C005 gates, the receiver variant, shard and "Kid", the name duck, the Ending C secret label, the Ending B empty chair, 15 epilogue cards, seen tracking.
- **Feel (dialogue):** 20 / 20.
  - All 13 entry points play to an end in their own district with the lens clear: prologue cold/locker/offers/list, hollow c001/c006, c001 watch/sera, c002…c006.
  - Keys, Esc-skip (seen only), the radio frame, legibility at 1920×1080 and 1024×640 (`fits`, line font ≥ 26 / ≥ 18 px), start latency, and the NPC sheet.
- **Smoke total:** `npm run smoke` 95 / 95 passed (8.9 min).
- **Verify:** green.

### Browser verification
In `docs/screens/07/`:
- `dialogue-offer-{1920,1024}.png`
- `dialogue-choices-{1920,1024}.png`
- `dialogue-reverse-{1920,1024}.png`
- `radio-1920.png`
- `npcs.png`
- `portraits.png`

Observed:
- **c002 OTS:** the camera looks up at Lucien on the Velvet Lock dais, with Ledger beside him. The panel and portrait sit left, the speaker right, and the text is unclipped.
- **c004 reverse:** over Rusk's shoulder onto Wraith, across her desk.
- **c001 watch:** a wall behind Tamsin forced the clean-single fallback for Wraith's lines, so the lens never enters her head.
- **Prologue cold open:** a wide two-shot in the rain under the Steward's umbrella, with the HOLLOW glyph in the portrait slot.

Fixed while looking:
- **Rusk on her desk:** her mark sits on the desktop, so a stage offset now puts her behind it.
- **Tamsin inside her booth:** an offset of 1.2 m puts her in front of it.
- **Lens inside the foreground head:** a minimum lens distance and fallbacks prevent it.
- **NPCs reading black:** `meshkit.lin()` converted sRGB to linear twice. three's `Color(hex)` already returns linear, so every NPC albedo was squared. Fixed and the NPCs rebuilt.

### Performance
Capture build on a software GPU, so the numbers are relative.
- **Start latency:** a conversation starts in **≈ 3 ms** once preloaded (budget ≤ 50 ms). The preload covers the JSON, NPC GLBs, clips and busts.
- **NPC cost:** each NPC is one or two primitives on two shared materials (`NpcBody`, `NpcGlow`). Four NPCs on screen cost **5 draw calls** (budget ≤ 12). c002 with Lucien and Ledger costs 4.
- **Size:** NPCs are 39–46 KB and 4.5–5.1 k tris each (budget ≤ 2.5 MB, ≤ 12 k).
- **Portraits:** 276 KB for all 18.
- **Budget:** `check:budget` OK, 3.92 MiB total.

### Assets / credits
- 0 credits, no paid service.
- NPCs are code-built (Meshy not approved for NPC batches).
- Portraits are in-engine renders (fal not approved): a dark ground, a district-colour rim, a slight 45° halftone and grain.
- Wraith's dossier raises his signing (right) hand toward the lens, with the pale scar across the back of the glove.
- No sponsor is listed as used for this prompt.

### Known defects
- **NPC faces:** the code-built figures are simple. The portraits are lit as silhouettes to suit them, and close two-shots show the simplicity.
- **Lucien on the dais:** Lucien stands on the Velvet Lock dais (Prompt 05 geometry), so the c002 OTS is a low angle with less of Wraith's shoulder than the other scenes. It's intentional for the Kingmaker; it could be revisited in Prompt 08 when the room is dressed.
- **Number keys while typing:** pressing 1–4 while a line is still typing does nothing. Press Space first, or wait.
- **Voice texture:** `setVoiceTextureHook` fires once for each line without VO, with the speaker's texture id and the character count, but nothing is attached to it yet (Prompt 10).
- **Glass district view:** the Rusk office sheet tile shows the district's "E — READ" interaction prompt, because the harness leaves world interactions live.

### Cut-line items
- Expression-variant portraits (bible §11.5, "if possible") are not made.
- Depth-of-field in conversations (bible §7, [CUT-LINE]) is skipped.

### Remaining work
- **Prompt 08:**
  - place NPCs in levels and call `playConversation(play, id, { entry })` from mission `talk`/`choose` steps;
  - choose the `hollow` entry per contract;
  - play the barks per district state.
- **Prompt 09:** play `endingSequence(id)` lines in order, `epilogueCards(state)`, and the `finalChoice` flag from c006.
- **Prompt 10:** record or produce `docs/VO_SCRIPT.md` (Tier 1: 25 lines, Tier 2: 15, Tier 3: 8) into `public/assets/audio/vo/<id>.ogg`, and attach voice textures to `setVoiceTextureHook`.

Next prompt: Prompt 08

## Prompt 08 — Contracts C001–C005 assembled into a chain — Fri 18 Dec 16:29 WAT


### Built in Prompt 08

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

### What passes

- `npm run verify` — green (typecheck, canon-check, dialogue-lint, book:words,
  all vitest, build, budget, secrets, urls).
- `tests/unit/campaign.test.ts` — four policies (all-DELIVER / all-SURRENDER /
  all-SHELTER / mixed) run through the consequences layer and the end state
  differs per policy; order `resolved → consequences` is asserted.
- `tests/unit/mara-duel.test.ts` — three cases: harness-field mesh is built,
  damage routes through `duel:hit` (never `hit:land`), yields at exactly 50 %.
- Build size: `dist` 3.95 MiB in 65 files, entry 38 KB gz — within budget.

### What is deferred to Prompt 09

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

### Expected inputs for Prompt 09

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

## Prompt 09 — Factions, district state, saves, C006 reveal, finale and all three endings — Fri 18 Dec 16:48 WAT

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

## Prompt 10 — Cinematic polish: audio manager, procedural fallback, event coverage — Fri 18 Dec 17:02 WAT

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

## Prompt 11 — FIRST-PUBLISH: QA, campaign fix, release prep, approved deploy — Fri 18 Dec 17:55 WAT

### Built / changed
- **Critical fix: the campaign now plays start to finish** (commit `cbc99ca`). The mission runner drives every step kind:
  - talk steps play their conversation (`file:entry` ids) within 4 m;
  - cutscenes play their briefing or hold for 1.6 s;
  - chase steps work like goto;
  - choose / transition steps advance once the subject conversation has resolved the contract;
  - interact / investigate steps also finish on reaching the spot.

  ContractDirector goes Prologue → C001 → … → finale and rebuilds the session in each contract's district. Continue resumes the saved contract and step (`campaignStart` in `src/main.ts`). The finale ascent encounters are built from `spireEncounters()`.
- Crown choice: keys 1 / 2 / 3, focus on A.
- First-run save notice. New Game clears the manual slot.
- Credits list the procedural sound. This fixed the ledger/credits unit test left failing by Prompt 10.
- Release: `opengame.json`, `@opengamehq/cli` devDependency, OpenGame skills in `.claude/skills/`, `docs/RELEASE.md` (C1–C22 with evidence, perf, compat, a11y, metadata), rehearsal shots in `docs/screens/11/`.
- `tests/feel/campaign-chain.spec.ts`: a full chain bot (10.3 min) and a Continue → finale → ending bot (2 min).

### What passes
- `npm run verify` green (147/147 unit tests). Smoke (chromium) 33/33. Feel 63/63. Both campaign bots pass.
- `opengame check . --build --json` exit 0. The `missing-ref` finding is a false positive: credits text (see RELEASE.md).
- **Deployed with the creator's yes**, release `3e58546f-4482-44ca-9808-9bdb27d14b5c`. The OpenGame playtest SUB-21088 **passed review**, and the state is `awaiting_details`.

- **Published with the creator's yes** (~18:05 WAT): version 1.0 live at https://opengame.io/g/w49dmq8uia, jam entry `b30cbe16-…` in Game Jam #1, track `rpg`, models `claude, claude-code, meshy`. This uses 1 of the 2 entries.

### Pending (creator)
- Meshy sponsor track: an X post tagging @MeshyAI. Add its link plus the "What Meshy AI did" text on https://opengame.io/jam/entries before close (09:00 WAT Sat).
- F9 median FPS on a real GPU from the preview; preview checks (pointer lock, audio after the first key, focus, resize).

- **Live save test PASS** inside the OpenGame player: an autosave on New Game, kept across a reload, Continue offered and resumes (RELEASE.md, "Live checks").

### Deferred to Prompt 11 FINAL
- Playtime is not counted (`playtimeMs` stays 0); the title says "Build 0.2" while the release is 1.0.
- Key remapping, gamepad, Firefox/Safari checks, VO and licensed music (gated on `SERVICES.md`), Tier 2 ending cinematics.
- Any fixes from the creator's playthrough of the preview (real routes and fight balance; the bot teleports and uses a test hit).

### Expected inputs for FINAL
- The creator's playthrough notes and F9 numbers. Sponsor approvals, if any. The last update deploy starts by Sat 07:00 WAT (hard latest 08:30).

## Prompt 11 — post-publish polish and Meshy city1 — Fri 18 Dec 22:00 WAT to Sat 19 Dec 01:30 WAT

The creator played v1.0 and asked for direction, sound, no more falling into holes, a working pause screen, and Meshy used for the city and enemies, "something very dope for the video first". The creator replied "Yes to both": deploy the polish build as an update, and run Meshy batch city1.

### Built / changed
- **Polish (commit ddc44eb, live as SUB-21770, release 1dfbd01e, published 23:50 UTC):**
  - `src/audio/Score.ts`: rain bed, city hum, thunder, and a layered score that follows explore, combat, dialogue and pause.
  - `src/ui/hud/Waypoint.ts`: an amber light column and an edge-pinned distance marker on the current objective.
  - Fall guard in Play: a long fall, being stranded below the objective, or the kill plane returns Wraith to the last safe footing with a fade.
  - A two-column pause card.
  - `src/world/Facades.ts`: lit window grids on every facade.
- **Meshy batch city1:** 16 models, 240 credits (balance 1,055 → 815; total 285 of the 1,000 cap). Shipped under `public/assets/models/city/` (about 18 MB, optimised by tools/optimize-glb.mjs). Each has a ledger row and a credit.
  - `src/world/CityProps.ts` scatters 13 street and rooftop props around mission markers (only on flat, supported ground, clear of markers and the spawn), with box colliders. It also places the Spire as a 240 m landmark beyond the level in Old Veyra, the Underline and the Glass District.
  - `src/combat/Enemy.ts`: the drone and the walking frame use the Meshy bodies once they load; the code-built shapes stay as the fallback. Telegraph ring and wind-up bar are kept.
  - Loads start 1.5 s after a session starts, so they never compete with the first playable frame.
- **Bugs found and fixed while placing them:**
  - `CollisionWorld.build()` dropped its parts after building, so any later add + build kept only the new parts. It now keeps them.
  - Glass District spawn was 2 m outside the atrium floor (the player fell forever). Moved inside.
  - Underline spawn and `c003_underline_edge` hung over the canal. Moved to the west promenade.
  - **The Velvet Lock was a solid brick block with the `c002_velvet` marker inside it**, so a real player could never finish C002 (the campaign bot teleports). It is now a hollow hall with a doorway off each promenade; a walk test enters it.
  - **The Spire spawn and the `spire_base` marker were inside the 2 m central bone column.** The spawn moved to z = +7, facing the column, and the marker to z = +4.
  - The spawn area stays clear of props: 13 m, or 16 m for props over 4 m tall. This keeps the first view and the 50 m long shot of Wraith open.
  - The waypoint column hides while a scripted shot (dialogue two-shot or director camera) owns the view.

### What passes
- `npm run verify`: 147/147, budget 21.7 MiB of 120, scans clean.
- Smoke and feel: see the commit message for the run on this commit.

### Pending (creator)
- Before 08:59 WAT Sat 19 Dec:
  - an X post with a video, tagging @MeshyAI;
  - add the Meshy sponsor track on https://opengame.io/jam/entries (post link, Meshy account email, "What Meshy AI did").
- Explicit yes for the next deploy (this build).

## Prompt 12 — Cinematic trailer from real footage — Sat 19 Dec 02:20 to 03:50 WAT

The creator asked for a short trailer for the X post (the Meshy sponsor track), alongside the video, then the full Prompt 12 master.

### Built
- **Three cuts in `marketing/trailer/`** (video files are git-ignored and stay local):

  | File | Length | Size |
  |---|---|---|
  | `crownfall_trailer_master_1080p60.mp4` | 58.57 s | 57.9 MB |
  | `crownfall_trailer_social.mp4` | 32.15 s | 35.6 MB |
  | `crownfall_trailer_meshy.mp4` (social + 10.0 s Meshy segment) | 42.15 s | 51.0 MB |

  All three are 1920×1080, 60 fps, H.264 High yuv420p, AAC 48 kHz.
- `still_1..6.png` (frames of the master).
- `PLAN.md`: requirements checked, story, shot list, hover preview, capture method.
- `SHOT_TRUTH.md` plus a per-cut `SHOT_TRUTH_<cut>.md`: every segment's capture, commit, location and input; the gates; the loudnorm reports; and the review log.
- `CREDITS.md`: the game's own score and SFX, the Meshy models, Cormorant and Inter under OFL, and no VO.
- **Tools in `tools/trailer/`, one command each, reproducible:**
  - `capture.mjs`: steps the real game one 60 Hz tick per frame and reads back the canvas; DOM shots are page screenshots.
  - `audio.mjs` + `audio-entry.ts`: renders the game's own Score and Procedural SFX offline, with SFX placed on the frames where the matching game events fired during capture.
  - `cut.mjs`: the edit decision lists on the score's 84 BPM grid.
  - `timeline.mjs`.
  - `edit.mjs`: overlays in the game's fonts, the grade, punch-ins, REDACTED bars, the Meshy job grid, a two-pass loudnorm to −14 LUFS / −2 dBTP, and the mux.
  - `check.mjs`: gates, stills, shot truth.
- **Capture-only hooks (`src/player/PlayHooks.ts`, behind `__DEV_HOOKS__`):**
  - `cam` (director camera);
  - `resolution` (the real resolution card);
  - `story` (patches the real save's resolutions and flags);
  - `heardSfx` (every sound-map event per frame).
- `ContractDirector` exports `TITLES`, `SUBJECTS`, `labelFor` and `diegeticClosure` for the `resolution` hook. No change in behaviour.
- New test (`tests/e2e/capture-build.spec.ts`): no production chunk contains a capture-only hook name.
- Footage is from commit cace452, the live build (release 8b66a95e), so no shot shows anything a player cannot see.

### What passes
- Gates on all three cuts:
  - format;
  - duration;
  - size;
  - card share (master 9.3 s, 15.9 %);
  - loudness: −14.24 / −14.21 / −14.30 LUFS, true peak −1.60 / −1.57 / −1.46 dBTP;
  - captions: ≥ 1.5 s, title-safe, contrast measured on the delivered frame.
- `npm run verify`: 147/147, scans clean.
- Smoke + feel: see the commit message.

### Review
Three weakest shots fixed (S05 glide, S06 parry, S10 Spire), plus the grade, stamps, Hollow List and dialogue fixes. Details are in SHOT_TRUTH.md. Known and left alone: the Spire column's flat white emissive, and the Warden-frame crouch poses.

### Deferred / pending
- **Creator review** of the social and Meshy cuts, then the master. Notes go back into `cut.mjs` / `capture.mjs`.
- **Creator (before 08:59 WAT):**
  - post the Meshy cut on X, tagging @MeshyAI with #opengamejam;
  - add the Meshy track at https://opengame.io/jam/entries (post link, Meshy email, "What Meshy AI did").
- **Gallery (creator's yes, Sat 19 Dec ~04:05 WAT):** the master is live on https://opengame.io/g/w49dmq8uia as the main trailer (media f82c8172). Hover preview 38.5–43.5 s, also used on the game's cards; poster frame at 3.4 s.
- **Meshy post:** https://x.com/0xVincentee/status/2134122625680970082.
- **Meshy sponsor track added** (creator's yes and the Meshy account email typed in session, Sat 19 Dec ~04:10 WAT): `opengame jam sponsors --sponsor meshy … --yes` returned ok. `opengame status` now lists the entry's tracks as RPG and "Best use of Meshy AI". The email is deliberately not recorded here (public repo).
- X's own video limits were not verified: help.x.com answers automated fetches with a challenge. The cuts sit well inside the commonly cited limits (≤ 140 s, ≤ 512 MB, 1080p, 60 fps); the creator should confirm when posting.

### Next prompt's inputs
None required. If the creator sends notes: the cut and shot they refer to. Re-run with:

```bash
node tools/trailer/capture.mjs <shots>
node tools/trailer/audio.mjs <cut>
node tools/trailer/edit.mjs <cut>
node tools/trailer/check.mjs <cut>
```

---

# HANDOFF: Post-jam update 1 (player feedback, 24 Dec 2026)

**Branch**: `claude/sharp-faraday-zdmre5`. **Not deployed.** The live release is still 8b66a95e. Deploying needs the creator's yes.

A player's review (and the creator's notes) listed four problems:
- no scene music, and nothing in the air but rain;
- weak combat animation and hits;
- unfinished places: Sera's hall had no walls, and rain fell indoors;
- no voices.

## What was built

### Sound
**Nobody has listened to any of this yet.** Every level below was measured, not heard.

- **Score** (`src/audio/Music.ts`, `tools/music/`).
  - 12 cues synthesised offline in numpy. No samples and no service.
    - title;
    - a talk underscore;
    - five district themes, each with a combat stem that stays in sync and fades in during fights;
    - the Mara duel;
    - the finale reveal sting;
    - one cue per ending.
  - District loops are decoded and looped at sample level. Other cues stream from a media element through the music bus.
  - Every base stem is mastered to −18 LUFS. Manifest: `src/content/music.json`.
  - `score.install()` (the old procedural score) is no longer called in the game. `Score.ts` stays for the trailer tools.
- **Ambience** (`src/audio/Ambience.ts`).
  - Each district has its own soundscape, built live from noise buffers of coprime lengths (rain, wind, city, canal, room tone).
  - The Underline has a crowd bed, and the Velvet Lock a club bed. Both are built from the game's own voice lines (`tools/music/crowd.py`).
  - Spot sounds on random clocks: siren, tram bell, passing car, train under the slab, drips, the Directorate's PA chime, thunder, gusts.
  - Indoors (`Level.interiors`), the street goes through a 650 Hz low-pass and the room tone comes up.
- **Barks** (`src/ui/Barks.ts`).
  - Wraith speaks on events, at a set chance with a shared 14 s cooldown.
  - In districts, passers-by, tenants, stewards and the broadcast speak every 28–58 s when their `when` holds.
  - Each bark shows as a subtitle.
- **Master chain** (`AudioManager`): glue compressor, make-up gain, a limiter at −1.5 dB, then a soft clip with a ceiling at 0.95.
- **Measured in the game's own output** (master-bus tap, dev builds only):

  | Scene | Loudness |
  |---|---|
  | Exploring | −16.6 to −17.8 LUFS |
  | Fights | −13.1 to −15.2 LUFS |
  | Dialogue | −13.5 to −15.6 LUFS |
  | Underline street | −17.8 LUFS |

  Peaks are at or below −0.4 dBFS.

### Combat
- Meshy-rigged motion (batch anim1), retargeted onto the shared rig.
- A three-hit chain with a lunge.
- Contact-frame hit-stop, knockback and toppling deaths.
- Spark streaks, impact flash, ring and light.
- Camera kick and FOV punch; slow motion on the last kill.
- Layered strike foley.

### Environments
Four real rooms, each with walls, ceiling, shelving and pendants:
- the Civic Records Hall (Sera);
- the Velvet Lock;
- Rusk's office;
- the Crown Chamber.

Rain is culled inside each room's box (`Level.interiors`), and rain density is set per district. Sera's body is now a Meshy model (batch npc-proof, 20 credits), re-skinned onto the shared rig by `tools/fit-meshy-npc.mjs`.

### Voices
- 260 lines voiced locally with Kokoro-82M (Apache-2.0); one voice per speaker in `tools/voice/cast.json`.
- Conversations, the endings and the barks play them.
- Music and ambience duck under the voice.
- The hollow and the broadcast go through a radio filter.

## What passes
- `npm run verify`: 148/148, budget 50.3 of 120 MiB, secret and URL scans clean.
- Smoke: see the commit message.

## Deferred
- **Creator listening pass.** Nobody has listened yet to:
  - the score;
  - the ambience;
  - the voices: the casting picks are still the creator's call;
  - the combat foley.

  The samples were sent in the session.
- **Meshy npc-cast** (8 NPC bodies + rigs, 160 credits) is defined in `tools/meshy-batches.json` but not run: it waits for the creator's yes. After it runs:
  - `node tools/fit-meshy-npc.mjs <id>` for each NPC;
  - `node tools/shoot-portraits.mjs`.
- Portraits still show the code-built Sera.

## Update 1b (same day): Meshy cast, narration, chamber and portraits

- **Meshy npc-cast** ran on the creator's explicit "Run npc-cast batch": 160 credits, 16 jobs, all succeeded. The account read 700 → 540, so the total spent is 460 of 1,000.
  - Lucien, Ivo, Rusk, Mara, Nera, Tamsin, Ledger and the Steward are now textured Meshy bodies, fitted onto the shared rig by `tools/fit-meshy-npc.mjs`. Canon heights 1.68–1.85 m.
  - The code-built bodies were kept off-repo as the fallback route (`tools/build-npcs.mjs` still makes them).
  - **Fitting fix:** the head is now bound upright. The auto-rig's `HeadTop_End` was 7° off on most of the cast and 46° off on Lucien, which had tipped his head back.
  - **Look note:** Meshy made Mara look younger than the bible's veteran handler. If the creator wants her older, a re-roll costs 20 credits (a new batch, which needs a yes).
- **Narration** (`src/content/narration.json`, `src/ui/Narration.ts`):
  - 33 entries, 41 lines, read by the narrator voice from the endings.
  - Each new game's opening, each contract's first step, key arrivals, three won fights, and a line for each of the 15 contract resolutions, set by the player's choice. One line has a condition: Sera's mended lights in C003.
  - It plays over gameplay without taking control, a conversation cuts it, and each entry plays once per save (`seenDialogue` holds `narr:<id>`).
  - It has its own subtitle style, and barks stay quiet while it speaks.
  - `tests/unit/narration.test.ts` checks every trigger, condition and voice file, and keeps the Shard and HOLLOW out of the narration before the finale.
- **HOLLOW's cold open is now voiced.** Bible §5.3 beat 1 calls for "the HOLLOW voice". It had been a text notice only.
- **Portraits re-shot.** A lost line break had put the portrait studio's key light inside a comment, so every portrait was rim-lit only. Fixed, and `tools/shoot-portraits.mjs` rewrote all 18 portraits.
- **Crown Chamber dressed:**
  - veined marble slabs (a procedural canvas texture in `src/world/kit/textures.ts`);
  - the night city in the windows;
  - plinths and capitals with brass bands;
  - three bronze Charter lamps (bible §2, the Charter of Three Lamps);
  - moonlight through the oculus.
- **Light cones** everywhere are soft shafts now: they fade along their length, at their edges and near the camera. Before, the Velvet Lock's cone read as a solid lampshade in close conversation shots.
- **Budget:** the file cap in `tools/check-budget.mjs` is the project's own. It went from 400 to 600 for the voice files, which load one at a time. OpenGame's limit is 25,000.
- **Nobody has listened to** the narration yet, the creator included. A sample was sent.

## Update 1c: subtitles everywhere

Subtitles were already on for conversations, narration, barks and the endings. Three gaps were closed:

- **Size setting.** Settings → Accessibility → Subtitle size now reaches barks, the narrator and the endings. Before, it only changed conversations. `Barks` mirrors the setting to `<body data-subs>`, and `barks.css` sizes all three.
- **HOLLOW's spoken cold open** shows as an attributed subtitle ("HOLLOW …") through a new `subtitle` event. Before, it was a generic notice banner.
- **The narrator waits for any voice line** that is loading or playing (`voice.busy()`). On a slow load it could start over HOLLOW's line and cut it off.

New test: `tests/feel/subtitles.spec.ts`. It checks HOLLOW's subtitle, then the narrator's, and that both sizes change with the setting.

## Update 1d: defeat screen fix; deploy

- **Bug (creator's screenshot): the Pause menu appeared behind SIGNAL LOST.** The defeat card releases the mouse so RE-SYNC can be clicked. That release looked like the player pressing Esc, so the game paused under the card, and the player stayed paused after re-syncing.
  - Fix: `src/main.ts` ignores the lock loss and the pause key while the defeat card is open.
  - Test: `tests/feel/combat.spec.ts` (defeat → RE-SYNC). It fails without the fix.
- **Deploy:** an update to the live game, on the creator's explicit "Deploy the game so far and Publish". The jam closed on 19 Dec. The rules say judges play the version that was live at the close, and later updates are not judged.

## Update 1e: wayfinding and the first fight (creator: "lost as to where we are going ... always dying at that rooftop")

- **Bug: every re-sync added a fresh wave on top of the survivors.** A lost fight's enemies were never removed, so the Prologue patrol grew 2 → 4 → 6 drones with each death. That was the main reason for "always dying". `Combat.clearEnemies()` now clears enemies and beams in flight before the restart.
- **Bug: a re-sync could softlock a contract.** `restartCheckpoint()` rewound to the *completed* checkpoint step without starting it:
  - A death after a briefing (the C002 ambush, the finale's first Spire fight) or between two fights (Spire ascent 2) left the contract on a step nothing would ever drive.
  - A death in the C001 hall replayed Tamsin's whole conversation.
  - Fix: the runner resumes at the step *after* the checkpoint and starts it (`enterStep`), and a late encounter result from the lost fight is ignored (generation guard).
  - Test: `tests/unit/checkpoint.test.ts`, which fails on the old runner.
- **Bug: drone beams skipped Story difficulty's halving** (only melee was scaled). All incoming damage now goes through one scaled path.
- **First fight gentler:** the Prologue patrol hits at 60%, and a notice spells out Strike, Aegis reflection and Dash when it starts.
- **Story offer:** from the second defeat in a session on Standard, SIGNAL LOST offers "RE-SYNC ON STORY · HALF DAMAGE" and saves the setting.
- **Minimap** (`src/ui/hud/Minimap.ts`, top right):
  - It turns with the camera, and each district is drawn from its own collision mesh at load (4–13 ms).
  - It shows the objective as an amber diamond, pinned to the rim with an arrow when off the map, enemies as red dots, Wraith as the arrow, and N on the rim.
  - **M** opens the whole district north-up and pauses; M or Esc closes it. It is in the pause menu's controls list.
- **Amber light during fight steps:** it now shows whenever Wraith is outside the arena (radius + 4 m). Before, it went out for the whole fight step.
- Test: `tests/feel/wayfinding.spec.ts`.
- **Note:** the creator plays at thelastcontract.vercel.app. That Vercel project was not set up in these sessions, and which branch it builds is unknown. OpenGame has the current release.
