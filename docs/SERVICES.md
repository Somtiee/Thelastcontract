# External services ledger

Pre-flight answer (Prompt 01): **"None / fallbacks only"**.

No paid APIs are approved for this project. Every production asset is either hand-made, procedural, or CC0.

| Service | Purpose | Approved? | Notes |
|---|---|---|---|
| OpenAI (sk-...) | Text / embeddings | **No** | Fallback: hand-written dialogue in `src/content/dialogue/*.json`. |
| ElevenLabs | Voice lines | **No** | Fallback: subtitles + procedural radio-filter hum. |
| fal.ai (fal.ai image / video) | Portraits, marketing stills, intro video | **No** | Fallback: inline SVG + Three.js render. |
| Meshy | Character / set 3D | **No** | Fallback: low-poly Three.js primitives + custom shaders. |
| Suno / Udio | Soundtrack | **No** | Fallback: WebAudio procedural score. |
| Anthropic (sk-ant-...) | Any model | **No** | Not used at runtime; Claude Code is the development agent only. |

## Runtime rules
- The shipped game **never calls** a generation API at runtime. All content is pre-baked JSON, textures and audio buffers.
- Node scripts in `tools/` may call APIs for build-time generation, but only when the creator explicitly approves a batch.

## If this changes
If the creator later approves a paid service, append a new row here with:
- Which batch / which Prompt added it
- Credit cost estimate
- The variable name the key lives under in `.env.local`
- The commit that shipped the first asset from it
