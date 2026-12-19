# Shot truth: crownfall_trailer_meshy.mp4

Every picture is captured from the game (capture build of the commit shown, `vite build --mode capture`). Captures are stepped on the game's 60 Hz clock. Cards are text only.

| # | Time (s) | Shot | Capture | Commit | In-game location / action |
|---|---|---|---|---|---|
| 1 | 0.00–4.28 | S01 | marketing/raw/S01/f00086.jpg + 257 f (canvas) | cace452 | Old Veyra, prologue roof A (spawn) |
| 2 | 4.28–6.43 | S02 | marketing/raw/S02/f00020.jpg + 129 f (canvas) | cace452 | Glass District, Meridian atrium and hangar tower |
| 3 | 6.43–8.57 | S03 | marketing/raw/S03/f00020.jpg + 128 f (canvas) | cace452 | The Underline, canal market |
| 4 | 8.57–11.43 | D03 | marketing/raw/D03/f00000.jpg + 172 f (page, every 3th tick) | cace452 | Prologue, HOLLOW’s briefing; “The Hollow List. Five contracts. Bring them in. Choose who to.” |
| 5 | 11.43–12.85 | FIVE CONTRACTS. | — | — | title card (text) |
| 6 | 12.85–15.00 | D04 | marketing/raw/D04/f00000.jpg + 129 f (page, every 4th tick) | cace452 | Hollow List (Tab), save after C002; real save state: C001 sheltered, C002 surrendered |
| 7 | 15.00–17.15 | D05 | marketing/raw/D05/f00000.jpg + 129 f (page, every 3th tick) | cace452 | C002, the Velvet Lock (Lucien); “Friend! Come in out of the wet. Nobody is searched at my door, it's bad manners, and my Hounds have already looked.” |
| 8 | 17.15–18.57 | S04 | marketing/raw/S04/f00020.jpg + 85 f (canvas) | cace452 | Old Veyra, prologue roof A; W+Shift held, Q dash at f34 |
| 9 | 18.57–20.00 | S05 | marketing/raw/S05/f00105.jpg + 86 f (canvas) | cace452 | Old Veyra, roof A east edge to the laundry roofs; sprint, jump f66, hold jump f84 (glide) |
| 10 | 20.00–21.43 | S06 | marketing/raw/S06/f00003.jpg + 86 f (canvas) | cace452 | Old Veyra, prologue roof A; parry as the beam arrives (inside the 0.2 s window) |
| 11 | 21.43–22.85 | S07 | marketing/raw/S07/f00026.jpg + 85 f (canvas) | cace452 | Old Veyra, prologue roof A; shockwave at f40 |
| 12 | 22.85–24.28 | S08 | marketing/raw/S08/f00044.jpg + 86 f (canvas) | cace452 | Old Veyra, prologue roof A; strikes f8/f26/f44, finishing hit f62 |
| 13 | 24.28–25.72 | NO INNOCENT DECISIONS. | — | — | title card (text) |
| 14 | 25.72–27.85 | D09 | marketing/raw/D09/f00000.jpg + 128 f (page, every 4th tick) | cace452 | Hollow List (Tab), save after C005: the sixth dossier |
| 15 | 27.85–30.72 | MESHY-GRID | — | — | Meshy job thumbnails (assets-src/meshy/*/thumb.png) |
| 16 | 30.72–33.57 | S09 | marketing/raw/S09/f00000.jpg + 171 f (canvas) | cace452 | The Underline, west promenade (Meshy city1 props) |
| 17 | 33.57–35.72 | S07 | marketing/raw/S07/f00040.jpg + 129 f (canvas) | cace452 | Old Veyra, prologue roof A; shockwave at f40 |
| 18 | 35.72–37.85 | S04 | marketing/raw/S04/f00040.jpg + 128 f (canvas) | cace452 | Old Veyra, prologue roof A; W+Shift held, Q dash at f34 |
| 19 | 37.85–40.00 | T01 | — | — | title screen screenshot (marketing/raw/T01) |
| 20 | 40.00–42.15 | CTA | — | — | title card (text) |

Gates:

- PASS: video 1920×1080 H.264 High yuv420p: 1920×1080 h264 High yuv420p
- PASS: 60 fps: 60/1
- PASS: AAC 48 kHz: aac 48000 Hz 2 ch
- PASS: duration 5–60 s (social 30–45 s): 42.15 s
- PASS: size ≤ 100 MB: 51.0 MB
- PASS: title cards ≤ 25 % (master ≤ 14 s): 7.15 s, 17.0 %
- PASS: loudness −14 ± 1 LUFS: -14.30 LUFS integrated
- PASS: true peak ≤ −1 dBTP: -1.46 dBTP
- PASS: caption 1 "IT NEVER STOPS RAINING IN VEYRA.": 4.02 s on screen; box 541,909–1373,936 (title-safe true); contrast 7.1:1 (95th-percentile background of 15850 px)
- PASS: caption 2 "THERE IS A SIXTH FILE.": 1.87 s on screen; box 689,909–1223,936 (title-safe true); contrast 19.9:1 (95th-percentile background of 10586 px)
- PASS: caption 3 "17 MESHY MODELS: HERO, ENEMIES, STREETS, SKYLINE.": 2.60 s on screen; box 306,909–1607,943 (title-safe true); contrast 20.1:1 (95th-percentile background of 33878 px)
- PASS: caption 4 "MESHY PROPS, PLACED AND COLLIDABLE IN THE LIVE GAME.": 2.58 s on screen; box 254,909–1660,943 (title-safe true); contrast 20.3:1 (95th-percentile background of 36692 px)
- PASS: caption 5 "MESHY ENEMY BODIES, IN REAL COMBAT.": 1.88 s on screen; box 478,909–1435,943 (title-safe true); contrast 15.1:1 (95th-percentile background of 24508 px)
- PASS: caption 6 "WRAITH: MESHY MESH AND TEXTURE, RIGGED IN CODE.": 1.87 s on screen; box 311,909–1601,943 (title-safe true); contrast 10.7:1 (95th-percentile background of 33453 px)

Loudnorm measurement of the delivered file:

```json
{
	"input_i" : "-14.30",
	"input_tp" : "-1.46",
	"input_lra" : "3.20",
	"input_thresh" : "-24.38",
	"output_i" : "-14.00",
	"output_tp" : "-1.27",
	"output_lra" : "2.70",
	"output_thresh" : "-24.04",
	"normalization_type" : "dynamic",
	"target_offset" : "0.00"
}
```
