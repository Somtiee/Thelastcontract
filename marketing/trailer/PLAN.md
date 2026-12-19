# Prompt 12 — Trailer plan

## Requirements checked (19 Dec 2026, about 02:20 WAT)

| Source | What it says | Effect on the cut |
|---|---|---|
| https://opengame.io/jam §09 "Share" (fetched) | "Post your game with a demo video. Tag #opengamejam so people can find it. Posts don't count toward awards." | The social cut is that demo video. The caption suggestion includes #opengamejam. |
| https://opengame.io/jam, sponsor tracks (fetched) | Best use of Meshy AI: "3D models generated for the game that hold up under a camera you do not control." | The Meshy variant shows the generated models in play, on cameras that orbit and dolly around them. |
| https://opengame.io/jam/entries (read on 18 Dec; HANDOFF Prompt 11) | The Meshy track asks for an X post with a video tagging @MeshyAI, the post link, the Meshy account email, and a note on what Meshy did. | `crownfall_trailer_meshy.mp4` is cut for that post. The creator posts it; the agent never posts. |
| https://opengame.io/rules (fetched) | Entrants license OpenGame to "record and promote your entry, including screenshots and clips". No trailer is required to enter. | The trailer is optional and never blocks the build. |
| https://docs.opengame.io/reference/limits.md (fetched) | Gallery video: up to 4, 16:9, 1920×1080 to 3840×2160, ≥ 24 fps (played at up to 60), 5–60 s. The hover preview is 3–6 s of any gallery video. Checks are limited to 20 videos per UTC day. | Master: 1080p60, 58.6 s. Hover preview marked below. |
| Prompt 12, from the live limits page | MP4/MOV/WebM ≤ 100 MB; H.264/HEVC/AV1/VP9; AAC or Opus; title cards ≤ 25% of the running time. | H.264 High yuv420p, AAC 48 kHz, cards ≤ 14 s. |
| X video limits (https://help.x.com/en/using-x/x-videos) | **Not verified.** The host was allowed for this session, but the page answers automated clients with a Cloudflare challenge (HTTP 403, "Just a moment…"), so it cannot be read from here. | The social (about 34 s) and Meshy (about 44 s) cuts are MP4, H.264 High + AAC 48 kHz, 1920×1080, under a minute and well under 100 MB. **The creator confirms X's current limits on that page before posting.** |

Sponsor: the creator is entering the Meshy track (their message, 19 Dec 02:2x WAT: "a short trailer … that I use for the X post").

## Format
- **Archetype:** story trailer. Hook, then the world, the man, the offer, the list, the action, the choice, the secret, the title, the call to action.
- **Music:** the game's own score (src/audio/Score.ts), rendered offline from the shipped code on the trailer's beat grid (tools/trailer/audio-entry.ts). It runs title (pad) → explore (arpeggio and pulse) → combat (bass ostinato and hats) → explore → title, at the score's own tempo of 84 BPM (beat 0.714 s, 42.86 frames at 60 fps). Thunder and the Contract stamp hits come from the same synths (Procedural.ts). Every cut lands on a beat.
- **Voice:** none. The game ships no voice files (ElevenLabs is not approved). Dialogue is carried by the game's own subtitles.
- **Deliverables:** master 58.6 s; social cut about 34 s; Meshy variant about 44 s.

## Story in six beats → required list
1. **Hook (rain, Veyra):** the rooftop crane in the rain; "It never stops raining in Veyra." (opening hook, Veyra establishing)
2. **The city's two powers:** the Glass District and the Underline fly-throughs, captioned Directorate and Dominion. (Directorate vs Dominion)
3. **The man:** Wraith's cold open, "I've been dead three years."; Mara's private channel; Lucien's card. (Wraith's introduction, the two offers, conversations)
4. **The list:** HOLLOW's briefing; FIVE CONTRACTS.; the Hollow List; Lucien, Rusk and Ivo. (five-contract mystery, character conversations)
5. **The action:** ONE CITY.; sprint and dash, glide, parry reflects a beam, Shockwave, spark collapse. (genuine gameplay, stylised action against machines only, §8.4)
6. **The choice and the secret:** NO INNOCENT DECISIONS.; three resolution stamps; the sixth file, redacted; the Spire; logo; PLAY FREE IN YOUR BROWSER. (Hollow List revelation without spoilers, title reveal, call to action)

Spoiler guard (bible §5): Nera is never named as HOLLOW. The C005 revelations (Voss signed for the payments, the Ratification) and the endings are not shown. The sixth card's subject is covered by an editorial REDACTED bar.

## Shot list (60 fps; frame-exact cuts are in tools/trailer/cut.mjs)

| # | Beats | Source (real build) | Camera | Action / payoff | Caption | Sound |
|---|---|---|---|---|---|---|
| S01 | 0–8 | Old Veyra, prologue roof A | director crane, skyline → shoulder | rain; Wraith alone; payoff at the end of the crane | IT NEVER STOPS RAINING IN VEYRA. | thunder, rain bed, title pad |
| S02 | 8–12 | Glass District, Meridian atrium → hangar tower | director fly-over | the glass towers | THE DIRECTORATE OWNS THE GLASS. | pad |
| S03 | 12–16 | Underline canal market | director dolly over the water | boats, magenta lamps | THE DOMINION OWNS THE DARK. | pad |
| D00 | 16–20 | Prologue cold open (dialogue harness) | the game's two-shot | "I've been dead three years. It's mostly paperwork." | (subtitle) | explore |
| D01 | 20–24 | Prologue offers | two-shot | Mara: "This is Voss. Private channel…" | (subtitle) | |
| D02 | 24–28 | Prologue offers | two-shot | Lucien's card: "Friend. A city is a house…" | (subtitle) | |
| D03 | 28–32 | Prologue list | two-shot, radio | HOLLOW: "The Hollow List. Five contracts. Bring them in. Choose who to." | (subtitle) | |
| card | 32–34 | — | — | FIVE CONTRACTS. | — | stamp hit |
| D04 | 34–37 | Hollow List (Tab), save after C002 | UI | five dossiers, two stamped | — | |
| D05 | 37–40 | C002 Velvet Lock | two-shot | Lucien: "Friend! Come in out of the wet." | (subtitle) | |
| D06 | 40–43 | C004 Rusk's office | two-shot | "The office expected you three years ago." | (subtitle) | |
| D07 | 43–46 | C003 Ivo | two-shot | "You. You were there." | (subtitle) | |
| card | 46–48 | — | — | ONE CITY. | — | stamp hit |
| S04 | 48–50 | Old Veyra roof A | gameplay | sprint, Phase Dash | — | combat layer starts; dash |
| S05 | 50–53 | roof A → laundry roofs | gameplay | jump and Glide | — | |
| S06 | 53–56 | roof A | gameplay | drone beam → Aegis parry reflects it | — | parry, hit |
| S07 | 56–59 | roof A | director orbit | three Warden frames (Meshy) → Shockwave | — | shockwave |
| S08 | 59–62 | roof A | director | strikes → spark collapse | — | strikes, defeat |
| card | 62–64 | — | — | NO INNOCENT DECISIONS. | — | stamp hit |
| D08 | 64–68.5 | resolution card (real component) | UI | SHELTER / ACCEPT HIS HAND / DELIVER | — | three stamps |
| D09 | 68.5–72 | Hollow List, save after C005 | UI | sixth dossier; REDACTED bar | THERE IS A SIXTH FILE. | reveal hit |
| S10 | 72–75 | Crownfall Spire | director crane | the bone-white column up to the chamber | — | title pad |
| T01 | 75–79 | Title screen | still, slow push | logo and tagline | — | thunder, hit |
| CTA | 79–82 | — | — | logo; PLAY FREE IN YOUR BROWSER; OPENGAME · GAME JAM #1; game URL | — | fade |

Card total: 2 + 2 + 2 + 4 + 3 = 13 beats = 9.3 s (16% of 58.6 s; the budget is 14 s and 25%).

**Hover preview:** master **38.5–43.5 s** (parry and return, Shockwave on three frames, the drone's collapse), the busiest 5 s. Social cut: 20.0–24.2 s (the same three shots).

**Meshy variant:** the social cut plus a 10 s segment. Every element is real:
- the grid of preview thumbnails Meshy returned for each job (assets-src/meshy/*/thumb.png);
- the Underline dolly past the generated props;
- the Meshy Warden frames in combat;
- Wraith, the Meshy mesh rigged in code.

The creator's own screen capture of their Meshy dashboard can replace the grid if they supply one.

As delivered: 4 + 4 + 3 + 3 beats = 10.0 s (cut.mjs `MESHY`); the variant runs 42.15 s.

## Capture method
- The capture build (`vite build --mode capture` → dist-capture) uses the dev hooks, which are absent from production (tests/e2e smoke "no capture hooks").
- Each 3D shot is stepped one 60 Hz game tick at a time (`player.manual(true)` and `tick(1, {draw:true})`), and the WebGL canvas is read back after each draw. That makes the footage frame-exact and not limited by the machine's speed.
- UI shots (subtitles, Hollow List, stamps) are page screenshots every 3–6 ticks, each held for that many frames.
- Director paths are Catmull-Rom splines set through a capture-only `cam()` hook.
- Inputs are real keyboard events (W, Shift, Q, Space). Combat uses the same hooks as the feel tests (spawnEnemy, parry, shockwave, strike).
- No frame is drawn, painted or interpolated outside the game.
