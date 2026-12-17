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

## Not in the ledger (made in code, nothing generated)
- The title key art (src/ui/title/Skyline.ts) and rain (src/ui/title/Rain.ts) are drawn at runtime; there is no image file.
- Concept targets in docs/visual-targets/ are reference only and never ship (see docs/visual-targets/README in LOOK.md).

## Generation spend
- Prompt 02: none. docs/SERVICES.md approves no paid service, so Route B (HTML/SVG mockups) was used. 0 credits.
