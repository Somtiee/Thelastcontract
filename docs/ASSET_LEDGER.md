# Asset Ledger

Every shipped file that was not written by hand in this repo gets one row here. This is the evidence for jam rule C11 (we own or licence every asset) and for the sponsor-track honesty rule (CROWNFALL_MASTER_BIBLE §9.6).

| File | Type | Source / tool | Model / version | Licence | Date | Prompt or notes |
|---|---|---|---|---|---|---|
| public/fonts/cormorant-garamond-latin-500-normal.woff2 | Font (WOFF2, Latin subset) | Cormorant Garamond 500, via npm package @fontsource/cormorant-garamond 5.3.1 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/cormorant-garamond-latin-600-normal.woff2 | Font (WOFF2, Latin subset) | Cormorant Garamond 600, via npm package @fontsource/cormorant-garamond 5.3.1 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/cormorant-garamond-latin-500-italic.woff2 | Font (WOFF2, Latin subset) | Cormorant Garamond 500 Italic, via npm package @fontsource/cormorant-garamond 5.3.1 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/cormorant-garamond-latin-600-italic.woff2 | Font (WOFF2, Latin subset) | Cormorant Garamond 600 Italic, via npm package @fontsource/cormorant-garamond 5.3.1 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/inter-latin-400-normal.woff2 | Font (WOFF2, Latin subset) | Inter 400, via npm package @fontsource/inter 5.3.2 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/inter-latin-500-normal.woff2 | Font (WOFF2, Latin subset) | Inter 500, via npm package @fontsource/inter 5.3.2 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/inter-latin-600-normal.woff2 | Font (WOFF2, Latin subset) | Inter 600, via npm package @fontsource/inter 5.3.2 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/fonts/jetbrains-mono-latin-400-normal.woff2 | Font (WOFF2, Latin subset) | JetBrains Mono 400, via npm package @fontsource/jetbrains-mono 5.3.1 | — | SIL OFL 1.1 (public/fonts/OFL.txt) | 2026-12-17 | Prompt 02; self-hosted, no CDN |
| public/brand/logo.svg | Logo (SVG outlines) | tools/build-brand.mjs: hand-drawn crown + Cormorant Garamond 600 and Inter 500 glyph outlines | — | Own work; glyph outlines from OFL fonts (OFL permits use in a logo) | 2026-12-17 | Prompt 02 |
| public/brand/logo-horizontal.svg | Logo (SVG outlines) | tools/build-brand.mjs | — | Own work, as above | 2026-12-17 | Prompt 02 |
| public/brand/logo-animated.svg | Logo (SVG + CSS animation) | tools/build-brand.mjs; copy at src/ui/brand/logo-animated.svg is inlined in the title | — | Own work, as above | 2026-12-17 | Prompt 02 |
| public/favicon.svg | Favicon | tools/build-brand.mjs (headless crown) | — | Own work | 2026-12-17 | Prompt 02; PNGs public/favicon-32.png and public/apple-touch-icon.png rasterised by tools/build-favicons.mjs |
| public/assets/models/wraith.glb | Character model (glTF binary, skinned, PBR textures in KTX2) | Meshy API v2 text-to-3d, batch 1 "wraith", variant a (task 01a28788-e707-7456-92bd-b11464831c3a; prompt and options in assets-src/meshy/wraith-a/task.json). Fitted by tools/fit-meshy-wraith.mjs: scaled to 1.8 m, bound in its A-pose to the shared 27-bone rig, weighted in code; harness lines and visor added in code (own work); optimised by tools/optimize-glb.mjs (textures 2048→1024 KTX2 via toktx 4.4.2, meshopt) | meshy-t2.5 (mesh) + meshy-7 (texture) | Meshy paid-plan output, creator's account (Pro month); creator to confirm the licence wording at publish | 2026-12-18 | Meshy batch 1 (creator's yes in session). 12,310 tris, 1 mesh / 3 primitives (body, harness, visor), 1.31 MB. Replaces the Prompt 04 code-built figure, which stays as the fallback in tools/build-wraith.mjs. Sidecar: public/assets/models/wraith.json |
| public/assets/models/humanoid-clips.glb | Animation clips (glTF binary) | tools/lib/humanoid.mjs: 21 procedural clips (IK-planted gaits, keyed poses) for the shared rig, optimised as above | — | Own work | 2026-12-18 | Prompt 04. For NPCs on the shared rig (Prompt 07); Wraith's own copy is inside wraith.glb |
| public/assets/decoders/basis/basis_transcoder.js | KTX2 / Basis texture transcoder | Copied from the three npm package 0.170.0 (examples/jsm/libs/basis) by tools/copy-decoders.mjs | Basis Universal | Apache-2.0 (Binomial LLC) | 2026-12-18 | Prompt 04. Served locally; the KTX2 loader points here. Used by wraith.glb's KTX2 textures |
| public/assets/decoders/basis/basis_transcoder.wasm | KTX2 / Basis texture transcoder | Copied from the three npm package 0.170.0 (examples/jsm/libs/basis) by tools/copy-decoders.mjs | Basis Universal | Apache-2.0 (Binomial LLC) | 2026-12-18 | Prompt 04. Served locally; the KTX2 loader points here. Used by wraith.glb's KTX2 textures |

## Not in the ledger (made in code, nothing generated)
- The title key art (src/ui/title/Skyline.ts) and rain (src/ui/title/Rain.ts) are drawn at runtime; there is no image file.
- The greybox and the stub rooftops (src/world/greybox.ts, src/world/StubRoof.ts) are code-built blocks with canvas-drawn grid textures; the meshopt decoder is bundled from three.js.
- Prompt 07 NPCs (public/assets/models/npc-*.glb, npcs.json): code-built by tools/build-npcs.mjs on the shared 27-bone rig, vertex-coloured, animated by humanoid-clips.glb. No batch was approved for them, so no generation service was used.
- Prompt 07 portraits (public/assets/portraits/*-dossier.webp, *-bust.webp): rendered in-engine from the shipped figures by tools/shoot-portraits.mjs (dev-only studio, ?dev=portraits), with rim light and a halftone screen. fal is not approved in docs/SERVICES.md.
- Concept targets in docs/visual-targets/ are reference only and never ship (see docs/visual-targets/README in LOOK.md).

## Generation spend
- Prompt 07: none. NPCs code-built and portraits rendered in-engine. 0 credits.
- Meshy batch 1 "wraith" (18 Dec 2026): 45 credits, 3 variants (wraith-a, -b, -c in assets-src/meshy/). Variant a ships as wraith.glb; b and c are kept as source only. Balance 1,100 → 1,055.
- Prompt 04: none. Wraith is route (c), built in code; Meshy is not approved in docs/SERVICES.md. 0 credits.
- Prompt 02: none. docs/SERVICES.md approves no paid service, so Route B (HTML/SVG mockups) was used. 0 credits.
| src/audio/Procedural.ts | Audio (procedural, runtime) | Hand-written WebAudio synth in src/audio/Procedural.ts | — | CC0 (own code) | 2026-12-18 | Prompt 10; fallback for every cue (rain, pads, Contract motif, UI clicks, footsteps, strike, stamp) — shipped as code, no audio files |
