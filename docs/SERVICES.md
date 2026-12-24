# External services ledger

Pre-flight answer (Prompt 01): **"None / fallbacks only"**. Changed on 18 Dec 2026: Meshy approved (row below).

Only Meshy is approved (below); everything else stays on its fallback. Every production asset is either hand-made, procedural, or CC0.

| Service | Purpose | Approved? | Notes |
|---|---|---|---|
| OpenAI (sk-...) | Text / embeddings | **No** | Fallback: hand-written dialogue in `src/content/dialogue/*.json`. |
| ElevenLabs | Voice lines | **No** | Fallback: subtitles + local Kokoro voices (row below). |
| fal.ai (fal.ai image / video) | Portraits, marketing stills, intro video | **No** | Fallback: inline SVG + Three.js render. |
| Meshy | Character / set 3D | **Yes** (creator, 18 Dec 2026: "Take Meshy offer") | Plan: the jam's Meshy Pro month for $1 (1,000 credits). Cap: **1,000 credits** in total, and each batch in `tools/meshy-batches.json` runs only after an explicit yes for that batch. Key: `MESHY_API_KEY` in `.env.local`, or the cloud environment's network secret for api.meshy.ai. Runs from `tools/gen-meshy.mjs` (build time only). Fallback if anything fails: the code-built Wraith (tools/build-wraith.mjs). **Spent:** batch 1 "wraith", 45 credits (18 Dec 2026); batch "city1", 240 credits (18–19 Dec 2026, creator's "Yes to both"). Batch "anim1", 95 credits (24 Dec 2026, creator: "use our Meshy for necessary fixes"): rigging of the Wraith model (5) and 30 library animations (3 each), retargeted onto the shared rig by tools/build-mocap-clips.mjs. Batch "npc-proof", 20 credits (24 Dec 2026, same approval): Sera's body (text-to-3d 15 + rig 5), re-skinned onto the shared rig by tools/fit-meshy-npc.mjs. Total 300 credits actually charged (the account read 1,000 → 700; the 380 above counted reservations); balance 700. Batch "npc-cast", 160 credits (24 Dec 2026, creator's explicit "Run npc-cast batch"): 8 NPC bodies (Lucien, Ivo, Rusk, Mara, Nera, Tamsin, Ledger, Steward; text-to-3d 15 + rig 5 each), fitted the same way; the account read 700 → 540. **Total 460 of 1,000; balance 540.** Every NPC in public/assets/models/npc-*.glb now comes from Meshy. **First shipped asset:** public/assets/models/wraith.glb (variant a), 18 Dec 2026. **City1:** 16 models in public/assets/models/city/ (enemy bodies, street and rooftop props, the Spire landmark), 19 Dec 2026. **Anim1:** 26 of the 32 clips in public/assets/models/humanoid-clips.glb (locomotion, the strike chain, parry, slam, hit reactions, NPC talk and gestures), 24 Dec 2026. |
| Suno / Udio | Soundtrack | **No** | Fallback, shipped 24 Dec 2026: an offline score synthesised in Python/numpy (tools/music/synth.py + compose.py, no samples, no service) → 12 cues in public/assets/music/; crowd and club beds built from the game's own voice lines (tools/music/crowd.py). |
| Kokoro-82M (local, Apache-2.0) | Voice lines | n/a (local model, no service, no key) | Runs offline in tools/voice/render-vo.py (kokoro-onnx); one built-in Kokoro voice per speaker in tools/voice/cast.json. 260 lines in public/assets/vo/. Not a sponsor; nothing cloned. |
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
