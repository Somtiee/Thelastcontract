# External services ledger

Pre-flight answer (Prompt 01): **"None / fallbacks only"**. Changed on 18 Dec 2026: Meshy approved (row below).

Only Meshy is approved (below); everything else stays on its fallback. Every production asset is either hand-made, procedural, or CC0.

| Service | Purpose | Approved? | Notes |
|---|---|---|---|
| OpenAI (sk-...) | Text / embeddings | **No** | Fallback: hand-written dialogue in `src/content/dialogue/*.json`. |
| ElevenLabs | Voice lines | **No** | Fallback: subtitles + procedural radio-filter hum. |
| fal.ai (fal.ai image / video) | Portraits, marketing stills, intro video | **No** | Fallback: inline SVG + Three.js render. |
| Meshy | Character / set 3D | **Yes** (creator, 18 Dec 2026: "Take Meshy offer") | Plan: the jam's Meshy Pro month for $1 (1,000 credits). Cap: **1,000 credits** in total, and each batch in `tools/meshy-batches.json` runs only after an explicit yes for that batch. Key: `MESHY_API_KEY` in `.env.local`, or the cloud environment's network secret for api.meshy.ai. Runs from `tools/gen-meshy.mjs` (build time only). Fallback if anything fails: the code-built Wraith (tools/build-wraith.mjs). **Spent:** batch 1 "wraith", 45 credits (18 Dec 2026); batch "city1", 240 credits (18–19 Dec 2026, creator's "Yes to both"). Total 285 of 1,000; balance 815. **First shipped asset:** public/assets/models/wraith.glb (variant a), 18 Dec 2026. **City1:** 16 models in public/assets/models/city/ (enemy bodies, street and rooftop props, the Spire landmark), 19 Dec 2026. |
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
