# RELEASE — The Last Contract: Crownfall

FIRST-PUBLISH, Prompt 11. Fri 18 Dec 2026. All times WAT (UTC+1).

| Item | Value |
|---|---|
| Build | commit `cbc99ca` on `claude/sharp-faraday-zdmre5` |
| Release id | `3e58546f-4482-44ca-9808-9bdb27d14b5c` |
| Private preview | https://opengame.io/g/w49dmq8uia?preview=3e58546f-4482-44ca-9808-9bdb27d14b5c |
| Deployment page | https://opengame.io/settings/deployments/d7ee8aa3-f2de-4014-8414-a60c6ee5465d |
| Live origin once published | https://erxkrc2eiqdi.opengame.gg |
| Deployed | Fri 18 Dec, ~17:40 WAT, with the creator's typed yes ("Yes deploy preview") |
| Published / entered | **Published Fri 18 Dec ~18:05 WAT** with the creator's yes ("Yes publish and enter"). Version 1.0, SUB-21088, jam entry `b30cbe16-ce3e-43da-8764-d79c9e6154ff`, track `rpg`, models `claude, claude-code, meshy`, listed. Public page: https://opengame.io/g/w49dmq8uia |

## Release metadata (`opengame.json`)

- **Title:** The Last Contract: Crownfall
- **Tagline:** Five contracts. One city. No innocent decisions.
- **Description:** A neo-noir action RPG in a rain-soaked megacity. A dead operative receives five names to bring in. Deliver them, surrender them or shelter them: every choice changes the city, and the sixth name on the list is waiting at the top of the Spire.
- **Genre:** auto (detected at review). **Players:** single. **Kind:** game. **Controls:** auto (mouse and keyboard).
- **Jam:** `global-ai-game-jam-2026` (Game Jam #1). Closes 19 Dec 08:00 UTC = **09:00 WAT**.
- **Genre track (proposed):** `rpg`. The creator confirms it at publish.
- **Sponsor track (proposed):** `meshy` only. The shipped `public/assets/models/wraith.glb` came from Meshy (ledger row). It needs **the creator's own X post** tagging @MeshyAI, with its link added on https://opengame.io/jam/entries before close. `elevenlabs` and `fal` do not qualify: no shipped asset came from them.
- **Models used (draft, creator confirms):** Claude, through Claude Code, wrote the code and content. Meshy (meshy-t2.5 mesh, meshy-7 texture) made the Wraith character model. All sound is synthesised in code at runtime. No other generated assets ship.
- **Page media:** the screenshots in `docs/screens/11/` (title, rooftops, first fight, Hollow List). The creator picks them on the entry page.

## Automated-review rehearsal (C22)

Production build, cold load, 1920×1080, SwiftShader software GPU. The timings are only relative.

| Check | Result | Evidence |
|---|---|---|
| Title interactive | 0.4 s | `docs/screens/11/r00-title.png` |
| Enter ×2 → Wraith under control | 4.4 s at 1280×720 (smoke), 5.8 s at 1920×1080 on the software GPU | `tests/e2e/smoke.spec.ts` "New Game: Wraith is on screen and under control within 5 s" |
| Controls do something visible within 20 s | Yes: the objective distance drops 18 m → 5 m | `r01`–`r04` |
| First minute | Traversal (rooftops), an ability (Dash), the first fight (Prologue patrol), story hook (HOLLOW line, Hollow List) | `r05`–`r09` |
| Outside requests before input | 0 | rehearsal log; smoke "no outside requests" |
| Console errors | 0 (only GPU ReadPixels perf warnings from SwiftShader) | rehearsal log |

## Creator's path

| Path | Result | Evidence |
|---|---|---|
| New Game → an ending with real input | **PASS.** The bot plays Prologue → C001 → C002 (Underline) → C003 (Old Veyra) → C004 → C005 (Glass) → finale (Spire) → Crown choice → ending → Title. Conversations are driven with real key presses. | `tests/feel/campaign-chain.spec.ts` "campaign chain" (10.3 min, passed) |
| Continue after a reload | **PASS.** A save past C005 → Continue → Spire finale → ending | same spec, "campaign resume" (2.0 min, passed) |
| Archives | PASS | `tests/e2e/archives.spec.ts` (all sizes) |
| Settings persist | PASS | `tests/e2e/title.spec.ts` "settings persist across a reload" |
| Pause / Quit to Title | PASS | `tests/feel/prologue.spec.ts`, `tests/e2e/smoke.spec.ts` |
| Keyboard-only and mouse-only menus | PASS | `tests/e2e/title.spec.ts` |

Note: the bot reaches each objective by teleport and wins fights with a test hit. Walking every route and the real fight balance are **not** covered by the bot. That is the creator's playthrough on the preview.

## Fixed in this prompt (cheap-tells pass)

- **Campaign soft-lock (critical).** The mission runner only finished goto / interact / investigate / encounter steps, so talk, cutscene, choose, chase and transition steps hung after the Prologue. There was no district switch between contracts, Continue didn't resume a contract, and the finale fights weren't registered. All fixed (commit `cbc99ca`).
- **Crown choice was mouse-only.** It now takes 1 / 2 / 3, and focus starts on option A.
- **No word on saving.** The first run now shows "Progress saves automatically at every checkpoint. Esc → Save at any time."
- New Game now also clears the manual save slot.
- The credits now list the procedural sound. The ledger/credits test had been failing since Prompt 10.

## Performance (F budgets)

| Budget | Result | Note |
|---|---|---|
| Total build | 4.06 MiB, 75 files | `npm run check:budget` |
| Title-reachable bytes | 0.77 MiB (9 refs); entry 50 KB gz | under every C14 warning line (50 MiB) |
| Time to playable | 4.4 s (smoke, headless) | C14 warns over 10 s |
| CLS on title | 0.0000 | `title.spec.ts` |
| Rain layer at 2560×1440 | 0.547 ms/frame (software GPU, relative) | `title.spec.ts`, budget 1.5 ms |
| Real-GPU FPS | **Pending.** The creator presses F9 on the preview and reads the median | the container has no GPU; SwiftShader runs ~4 fps |

## Compatibility

| Browser / size | Result |
|---|---|
| Chromium (Playwright) at 1024×640, 1366×768, 1920×1080, 2560×1440, 3440×1440 | PASS: no clipped text, resize handled (`archives.spec.ts`, `title.spec.ts`, canvas screenshots) |
| Pointer lock refused | PASS: free-cursor look (`smoke.spec.ts`) |
| Firefox, Safari | **Not tested** in this container. Creator spot-check on the preview recommended |
| Inside the OpenGame player (pointer lock, audio after the first key, focus, resize) | **Creator check on the preview** (below) |

## Accessibility checklist

- [x] Keyboard-only menus (title, settings, archives, pause, Crown choice)
- [x] Mouse-only menus
- [x] Subtitles always on, three sizes (Settings → subtitle size); every voice line is text
- [x] Camera shake toggle; flash reduction toggle
- [x] Mouse sensitivity 0.1–3, invert Y
- [x] Story difficulty
- [x] Separate volumes (master / music / SFX / voice)
- [x] Archives body text in three sizes
- [x] Key prompts on screen, never a modal
- [ ] Key remapping: not in this build (cut line)
- [ ] Gamepad: optional per C6, not in this build

## Compliance audit (bible §0.3)

| # | Rule | Status | Evidence |
|---|---|---|---|
| C1 | Individual creator | PASS | Sole entrant; AI tools disclosed in "Models used" |
| C2 | Age / own account / region | Creator confirms | The agent does not ask |
| C3 | Made during the jam | PASS | `git log`: the first commit is 17 Dec 2026 |
| C4 | Engine with a static web export | PASS | Three.js r170 + Vite; `opengame check` engine notice |
| C5 | Desktop browser, nothing to install, resizes | PASS | five window sizes in e2e |
| C6 | Mouse and keyboard | PASS | `title.spec.ts`, `smoke.spec.ts` |
| C7 | No account or email wall | PASS | none; localStorage saves |
| C8 | No payments, ads, analytics or recording | PASS | `npm run check:urls` clean; 0 outside requests |
| C9 | First frame offline | PASS | smoke "no outside requests"; self-hosted fonts |
| C10 | No iframes, forms or popups | PASS | URL scan clean; credits have no links |
| C11 | Own or licence every asset | PASS | `docs/ASSET_LEDGER.md` ↔ credits test green (`ui.test.ts`) |
| C12 | Complete, playable game | PASS | campaign-chain spec reaches an ending; `kind: game` |
| C13 | Hard packaging limits | PASS | 4.06 MiB / 75 files; KTX2 only; `opengame check --build` exit 0 |
| C14 | Soft warnings | PASS so far | 0.77 MiB pre-play; 4.4 s to playable; real-GPU FPS pending creator F9 |
| C15 | `index.html` at the root | PASS | `dist/index.html`; `opengame.json` build.output `dist` |
| C16 | No keys in the bundle | PASS | `npm run check:secrets` clean |
| C17 | Fixed save key | PASS | `crownfall.save.v1` (+ `.manual`) |
| C18 | Sponsor tracks earned | Meshy only, pending the creator's X post | ledger row for `wraith.glb` |
| C19 | Judging criteria | n/a (design) | bible §1.3 |
| C20 | One genre track | `rpg` proposed | `opengame jams --json` |
| C21 | No graphic violence | PASS | enemies are machines; resonance energy; nothing graphic |
| C22 | Bot + agent playtest | PASS locally | rehearsal above; OpenGame playtest SUB-21088 running |

### `opengame check` / deploy findings

- `missing-ref` (heuristic, inconclusive): the font and `.glb` paths are strings in the credits data (`src/content/credits.json`, `file` fields shown as text on the Credits page). The game never fetches them, so this is a **false positive**. The real files load from their own hashed or public paths. No change.
- `engine` notice: Three.js r170. Nothing to do.

## Preview checks for the creator (on the preview URL)

1. Click in, press Enter twice: Wraith moves under WASD, the mouse turns the camera (pointer lock).
2. Sound starts after the first key press (rain, UI ticks).
3. Esc pauses; clicking Resume re-locks the mouse. Alt-tab away and back: paused, not stuck.
4. Resize the browser window: nothing clips.
5. Press **F9**: read the median FPS and the frame-time line, and send them to the agent.

## Cut-line items applied

- Voice acting, licensed music and mastering: deferred (only Meshy is approved in `docs/SERVICES.md`). The procedural synth ships.
- Key remapping and gamepad: not in this build.
- Tier 2 (in-engine) ending cinematics: Tier 1 DOM sequence ships.

## Live checks after publish (Fri 18 Dec, ~18:15 WAT)

Run from the public page https://opengame.io/g/w49dmq8uia: "Play now", then the game frame at `erxkrc2eiqdi.opengame.gg`. Playwright with a software GPU.

| Check | Result |
|---|---|
| Title loads inside the OpenGame player | PASS |
| New Game → objective "Cross the rooftops." | PASS |
| Autosave written in the game's own origin | PASS: `crownfall.save.v1` with lastContract `prologue`, lastStep `rooftops` |
| Reload the page → save kept → title offers CONTINUE first | PASS |
| Continue → back in play at the saved objective | PASS |
| Console errors | none |
| Opening the game origin directly (outside the player) | 403 by design: it serves only inside OpenGame's player |

For FINAL: `playtimeMs` stays 0, so playtime is not counted yet (the ending ledger shows it). The title's build label reads "Build 0.2" while OpenGame calls the release 1.0.
