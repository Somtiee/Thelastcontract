# Shot truth — THE LAST CONTRACT: CROWNFALL trailers

Every frame of picture is the game, captured from the capture build of commit **cace452**. That commit is the build
live on OpenGame (release 8b66a95e, SUB-21905). The only code differences in the capture build are capture-only
hooks in `src/player/PlayHooks.ts`: `cam`, `resolution`, `story` and `heardSfx`. They sit behind `__DEV_HOOKS__`, so
the public build drops them (tests/e2e/capture-build.spec.ts checks this). `ContractDirector` now also exports four
lookups those hooks read. No shot shows a feature that the live build lacks.

Per-cut logs (segment → capture folder, first frame, commit, in-game location and input), written by
`tools/trailer/check.mjs`:
- [SHOT_TRUTH_master.md](SHOT_TRUTH_master.md): `crownfall_trailer_master_1080p60.mp4`, 58.57 s.
- [SHOT_TRUTH_social.md](SHOT_TRUTH_social.md): `crownfall_trailer_social.mp4`, 32.15 s.
- [SHOT_TRUTH_meshy.md](SHOT_TRUTH_meshy.md): `crownfall_trailer_meshy.mp4`, 42.15 s.

Capture data (`marketing/raw/<shot>/`, git-ignored) holds each frame, `take.json` (commit, time, location, camera,
input) and `events.json`: the game events heard on each frame, which place the SFX in the mix.

## Gates (all three cuts pass)

| Gate | Master | Social | Meshy |
|---|---|---|---|
| 1920×1080, H.264 High, yuv420p, 60 fps | ✔ | ✔ | ✔ |
| AAC 48 kHz stereo | ✔ | ✔ | ✔ |
| Duration | 58.57 s (55–60) | 32.15 s (30–45) | 42.15 s (social + 10.0 s Meshy) |
| Size ≤ 100 MB | 57.9 MB | 35.6 MB | 51.0 MB |
| Title cards ≤ 25 % (master ≤ 14 s) | 9.30 s, 15.9 % | 7.15 s, 22.2 % | 7.15 s, 17.0 % |
| Integrated loudness −14 ± 1 LUFS | −14.24 | −14.21 | −14.30 |
| True peak ≤ −1 dBTP | −1.60 | −1.57 | −1.46 |
| Captions ≥ 1.5 s, inside 90 % title-safe, contrast ≥ 4.5:1 | 4/4 | 2/2 | 5/5 |

Loudness is measured on the delivered MP4 (ffmpeg `loudnorm` analysis, EBU R128). The full JSON reports are at
the end of each per-cut file. The master's report:

```json
{ "input_i": "-14.24", "input_tp": "-1.60", "input_lra": "3.00" }
```

Caption contrast is measured on the delivered frame: white glyphs against the 95th-percentile luminance of the
pixels behind them (worst case, not the average).

## Hover preview
- Master: **38.5–43.5 s** (parry and return, Shockwave on three Warden frames, the drone's collapse).
- Social: 20.0–24.2 s (the same three shots).

## Stills
`still_1.png` … `still_6.png` are frames of the master at 3.4, 9.0, 21.5, 38.9, 42.6 and 51.0 s:
the Old Veyra crane, the Underline, HOLLOW's briefing, the parry, a drone down, and the sixth file (redacted).

## Spoilers
- The sixth card shows its title (SUBJECT 006). The portrait and both identity lines are under black REDACTED bars
  added in the edit (`edit.mjs`, boxes measured from the live DOM at capture time).
- Nera is not shown or named, and nothing from C005's revelations appears.

## Review: weak shots found and fixed

First pass, judged from contact sheets of every capture and of each delivered cut:

| Shot | Problem | Fix |
|---|---|---|
| S05 glide | Wraith fell off the roof: glide is the Ghost II unlock, which a district start has not earned | `unlock('ghost2')` before the take; cut to the glide (f105+), because the camera crowds the parapet on the vault |
| S06 parry | From behind Wraith the drone hid behind his head. Then the parry fired as soon as the beam spawned, 0.47 s before it arrived, so it missed the 0.2 s window and the beam hit him | Fixed high three-quarter director camera; parry when the beam is 2.6 m out; the event log now shows `hit:parry`, then the reflection landing on the drone |
| S10 Spire | The crane rose into the Crown Chamber, where the bone-white emissive reads as flat white blocks | Wide, low dolly from the plaza; the Spire as a beacon, Wraith small at its foot |
| S02/S03/S09 | Night scenes too dark to read on a phone | Shadow-lift grade on 3D shots only (`GRADE` in cut.mjs); UI shots are never graded |
| D08 stamps | The card closes itself after 2.4 s of wall time, while a 1080p screenshot takes ~2 s, so the takes caught it gone | One screenshot after the stamp lands, held; punch-in in the edit |
| D04/D09 Hollow List | The save state was missing (a district start begins a fresh save) and the panel was small | The `story()` hook patches the real save; 1.5× punch-in |
| D00/D06/D07 | Wrong entry, or the line has choices | `entry=locker`; lines with choices are filmed with their choice list |

Still weak (known, not fixed): the Spire column's flat white emissive is how the game renders it. Fixing it means
changing the live game, so it stays as is. The Warden-frame poses in S07 read as crouched.
