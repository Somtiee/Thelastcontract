# LOOK.md: The Last Contract: Crownfall, measurable look

**Look statement (bible §11.1):** *Wet ink on black glass.* Most of the frame sits in deep shadow, colour comes only from practical lights, and rain catches every highlight.

Every statement below is pass/fail. Later prompts (05 rendering, 06 HUD, 07 portraits, 11 polish) score their screenshots against these numbers and list the result per shot. Prompt 05 must pass at least 80% per establishing shot.

The concept targets in this folder are **reference only**. They are HTML/canvas mockups (Route B, no image generation) rendered by `tools/shoot-targets.mjs`, and they never ship. Where a target and a statement disagree, **the statement wins**.

**How to measure:** frame statistics come from `node tools/measure-look.mjs <screenshot>`, which reports the deep-shadow share at Rec.709 luma thresholds and the share of saturated pixels. Camera, fog and renderer values come from the code or a dev-hook readout. UI values come from computed styles at 1920×1080 (`--ui-scale` = 1).

---

## 1. Reference frame per screen

| # | Screen (bible §11.6) | Reference frame | What to copy from it |
|---|---|---|---|
| 01 | Title key art | `01-title.jpg` | Logo upper centre on ~15vh; menu lower left at 8vw; skyline below the logo's baseline; one warm light top right |
| 02 | Book reader spread | `02-book-spread.jpg` | Paper #EDE7DB spread on black; drop cap in stamp crimson; progress hairline under the spread (text is sample only, Prompt 03 owns it) |
| 03 | HUD in gameplay | `03-gameplay-hud.jpg` | Objective top left; Public Trust caps label top centre; Integrity/Resonance bars bottom left; four ability rings bottom right; centre third clear |
| 04 | Dialogue | `04-dialogue.jpg` | Bust above the name line; quote in display italic; numbered choices with keycaps; the Insight option marked ✦ in amber |
| 05 | Hollow List dossier | `05-hollow-list.jpg` | List left (hairline rows, status right aligned); paper dossier right with surveillance still and typed clues |
| 06 | Ability tree | `06-ability-tree.jpg` | Three columns Ghost/Mind/Resonance; diamond nodes; detail card right with Spend/Back |
| 07 | Pause | `07-pause.jpg` | Blurred, desaturated game behind; menu left; contract card right |
| 08 | Defeat | `08-defeat.jpg` | Greyscale scene at 35% brightness; SIGNAL LOST with split-channel offset; Re-sync focused |
| 09 | Old Veyra | `09-old-veyra.jpg` | Sodium practicals, laundry lines, verdigris accents, wet street reflections from lamps only |
| 10 | The Underline | `10-underline.jpg` | Magenta/crimson signs over black water, amber lanterns |
| 11 | Glass District | `11-glass-district.jpg` | Cold cyan practicals, steel walls, a sky-bridge closing the vista |
| 12 | Crownfall Spire | `12-spire.jpg` | Bone/gold lamp at the top of a tall wedge; the skyline low and blue |
| 13 | Resolution stamp | `13-resolution-stamp.jpg` | Dossier tilted 1.2°, stamp rotated −8° across the lower half, reputation deltas under it |
| 14–16 | Ending final frames | `14-…`, `15-…`, `16-…` | Letterbox bars of 96 px; card lower left; A white rooftop, B crimson court, C dawn footbridge |
| 17 | District loading | `17-loading.jpg` | Loading card lower left, quote lower right, dimmed district behind |
| 18 | Logo & favicon | `18-logo-favicon.png` | Logo from 64 to 1600 px; favicon 32 px and the 180 px touch icon |

---

## 2. Palette (bible §3.5)

1. **Glass District** practicals use only cold cyan `#7FD8FF` and white `#EAF4FF`; structure is steel `#1B2A3A` or darker. No warm practical in the Glass District except a scripted story beat.
2. **The Underline** practicals use magenta `#FF3D8B`, crimson `#B0123A` and amber `#FFB547`; the base is black-violet `#120A14` or darker.
3. **Old Veyra** practicals use sodium orange `#FF9A3C` (with warm variants no further than `#FFB547`/`#FFD9A0`); accents in verdigris teal `#2F8F83`; masonry brick `#4A2A22` or darker.
4. **Crownfall Spire** uses bone white `#F3EEE4` and gold `#D8B25A` lights on deep night blue `#0B1020`.
5. Wraith's harness line is the one colour that crosses districts: white-blue `#7FD8FF` → `#EAF4FF`, emissive, on the spine and forearms. It must read at 50 m (bible §4.1).
6. Faction colour only marks faction things: Directorate `#7FD8FF`, Dominion `#B0123A`, Public Trust `#FF9A3C`. No faction colour appears on neutral UI.

## 3. Camera and renderer (bible §6, §11.2)

7. Vertical FOV is **55°** while walking/running and **65°** while sprinting; the change eases over 240–400 ms and never snaps.
8. The camera sits 4.2 m behind, 1.6 m up and 0.6 m right of the player (bible camera row).
9. Tone mapping is ACES Filmic (or AgX) at **exposure 0.9 ± 0.05**; output is sRGB.
10. Pixel ratio is capped at **min(devicePixelRatio, 1.5)** and lowered adaptively to hold ≥ 55 fps.
11. Bloom is threshold-based with luminance threshold **≥ 0.8** and strength **≤ 0.6**; only emissive signs, lamps, windows and the harness line bloom. Walls, skin and paper never bloom.
12. Chromatic aberration appears **only** on hits and HOLLOW transmissions, for ≤ 250 ms each. It is never constant.
13. Film grain is on and subtle: per-pixel amplitude ≤ 4/255. Vignette darkens the corners by 25–40%.

## 4. Fog (exponential, per district)

14. Fog is `FogExp2`, tinted per district:

    | District | Fog colour | Density (per m) | Must still read at |
    |---|---|---|---|
    | Old Veyra | `#2A1A12` | 0.026 ± 0.004 | a lit window at 60 m |
    | The Underline | `#1E0C1C` | 0.032 ± 0.004 | a sign at 45 m |
    | Glass District | `#1B2A3A` | 0.018 ± 0.004 | a tower edge at 90 m |
    | Crownfall Spire | `#0B1020` | 0.012 ± 0.003 | the Spire lamp from anywhere in the arena |

15. Skyline cards beyond the playable 120 × 120 m sit inside the fog: their walls are ≤ 10% brighter than the fog colour, and only their windows (and aviation lights) break through.

## 5. Light and frame

16. **Deep shadow:** in any night gameplay or establishing shot at 1920×1080, **55–85%** of pixels have Rec.709 luma ≤ 16/255. Measured on the targets: Title 69.5%, HUD 72.9%, Old Veyra 75.6%, Underline 80.0%, Glass 68.3%, Spire 56.7%. Build title: 71.0%. Endings A and C are lit frames and are exempt.
17. **Practical lights are the only saturated colour:** pixels with HSV saturation ≥ 0.45 and value ≥ 0.35 make up **≤ 4%** of a gameplay frame (targets: 0.7–3.2%), and every one of them belongs to a practical light, its bloom, its reflection or the harness line. Sky, walls and ground stay below that saturation.
18. Wet-ground reflections come **only** from practical lights, stretched vertically and softened (no mirror-sharp reflection of geometry). A dark wall never reflects as a light patch.
19. Every lamp or sign has a visible cone or glow in the rain within 20 m of the camera (the faked volumetric cone of bible §11.2).
20. Rain is always present outdoors: about 8k instanced streaks around the camera at High, never fewer than 2k at Low; streak alpha ≤ 0.35; the streaks light up only where they cross a practical's cone.
21. Character silhouettes always separate from the background: a rim light or lit background behind every speaking character, with at least 3:1 luminance contrast at the silhouette edge.

## 6. UI type and layout (`src/ui/tokens.css`)

22. **Type scale at 1080p** (`--ui-scale` 1): display XL 96, L 64, M 44, S 30, title 22, body 16, UI 14, label 12, micro 10.5 px. No other font sizes ship. Sizes scale only through `--ui-scale` = min(h/1080, w/1600), clamped to 0.74–1.35.
23. **Faces:** display = Cormorant Garamond 500/600 (italic for quotes); UI and body = Inter 400/500/600; data, timestamps and keycaps = JetBrains Mono 400. No fourth face, and every face is self-hosted.
24. **Line lengths:** reading text (book, dossier, credits) ≤ **66ch**; UI help text and tooltips ≤ **44ch**; a dialogue line ≤ 72ch, so it wraps to at most 3 lines.
25. Caps labels use tracking **0.28em** (wide marks 0.42em); body text is never tracked and never set in caps.
26. Micro (10.5 px) is only for mono metadata such as timestamps, file numbers and footers, never for a sentence the player must read. Sentences are ≥ 14 px at 1080p.
27. Text contrast: primary ink `#EAF4FF` and secondary `#B8C6D6` on panels ≤ `#0B1020` (≥ 4.5:1). Tertiary `#8AA0B8` is only for labels. `#4A5868` is decorative and never carries meaning.
28. Corner radius is **0–2 px** everywhere; a separator is a **1 px** hairline `rgba(234,244,255,.16)` (2 px only for active marks).
29. Safe area: no HUD element within 48 px of the frame edge at 1080p, and the centre third of the frame stays clear of persistent HUD.
30. **Focus is always visible and on brand:** `:focus-visible` = 1 px black + 1 px accent `#7FD8FF` ring (`--focus-ring`), plus the active hairline on menu items. The browser's default outline never shows.
31. Motion: UI durations come only from the tokens 80/140/240/480/1100 ms; screens change by cut, push or ink-wipe mask, never by an opacity crossfade of the whole screen; with `prefers-reduced-motion` every duration is 0 and the parallax is off.
32. The first key press always acts: during the logo reveal it skips the reveal, and the press that starts play starts it.

## 7. Brand

33. The logo is the vector in `public/brand/logo.svg`: tracked caps THE LAST CONTRACT above CROWNFALL in Cormorant 600, with a headless crown cut by a hairline. It renders crisp from 64 to 1600 px (`docs/screens/02/logo-scales.png`) and is never rasterised in the game.
34. The animated logo completes in **≤ 1.2 s** and is skippable by any key; the first frame shows it inline with zero network requests.

## 8. Never

35. **Never** rounded "dashboard" cards (radius > 2 px), drop-shadowed tiles or KPI-style stat boxes.
36. **Never** gradient glass panels (frosted blur + gradient + border-glow). A panel is flat near-black or paper; the only blurs are of the game behind a pause or modal.
37. **Never** emoji, anywhere, in UI, content or credits. Glyphs come from the type (✦ ▲ ▼ · —) or the house icon set.
38. **Never** an unstyled default browser focus ring, and never `outline: none` without the brand ring in its place.
39. **Never** stock icons with mixed stroke widths: every icon is drawn on a 24-unit grid with a **1.5 unit** stroke, square caps, no fills (`docs/visual-targets/mockups/_hud.js`).
40. **Never** pure `#000000` → `#FFFFFF` full-screen flashes (flash-reduction setting caps any flash at 40% white), never lens-flare stock sprites, never a "Loading…" spinner with no progress number, never a progress bar that moves backwards.
