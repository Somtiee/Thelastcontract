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
