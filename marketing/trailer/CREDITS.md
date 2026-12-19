# Trailer credits — THE LAST CONTRACT: CROWNFALL

Applies to `crownfall_trailer_master_1080p60.mp4`, `crownfall_trailer_social.mp4` and `crownfall_trailer_meshy.mp4`.

## Picture
- **All footage is the game itself**, captured from the capture build of this repository (`vite build --mode capture`,
  hooks dead-code-eliminated from the public build) by `tools/trailer/capture.mjs`. Commit, district, camera line and
  input for every shot are in `SHOT_TRUTH.md`. No concept art, no fake UI, no paint-overs.
- Editorial additions, made in the edit (`tools/trailer/edit.mjs`), not in the game:
  - title cards and the end card (text on a dark field, the game's logo from `public/brand/logo.svg`);
  - lower-third captions;
  - the **REDACTED** bars over the sixth file's subject (spoiler protection);
  - a shadow lift / saturation grade on 3D shots (values in `tools/trailer/cut.mjs`, `GRADE`);
  - the Meshy job grid in the Meshy cut, built from the thumbnails Meshy returned for each job
    (`assets-src/meshy/*/thumb.png`).

## 3D models — Meshy AI (sponsor)
Generated with Meshy (text-to-3D / image-to-3D), then optimised and placed in code. 17 models appear in the game:
- **Wraith**, the playable hero (`wraith-a`).
- **Enemies:** Warden drone (`enemy-warden-drone`), walking frame (`enemy-hound`).
- **Landmark:** the Spire skyline landmark (`landmark-spire`).
- **City props (13):** AC cluster, antenna mast, barricade, cargo crates, dumpster, hover sedan, news kiosk,
  noodle stall, patrol cruiser, phone booth, rooftop billboard, vending machine, water tank.

Everything else in frame (districts, buildings, rain, lights, NPC figures, UI) is built procedurally in the game's code.

## Sound
- **Music:** the game's own score (`src/audio/Score.ts`), a procedural Web Audio score at 84 BPM, rendered offline
  for the edit by `tools/trailer/audio.mjs` with the same code that plays in the browser.
- **SFX:** the game's own procedural sound set (`src/audio/Procedural.ts`), triggered on the frames where the matching
  game events happened during capture (`marketing/raw/<shot>/events.json`).
- **No voice-over.** No licensed or stock music, no third-party SFX, no AI music or voice services.

## Type
- **Cormorant Garamond** (cards) and **Inter** (captions), both SIL Open Font License 1.1 — `public/fonts/OFL.txt`.

## Services
Only Meshy was used (see `docs/SERVICES.md`). No other AI service contributed to the trailer.
