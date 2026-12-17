# AGENTS.md — Working rules for Claude agents on this repo

**Project**: THE LAST CONTRACT: CROWNFALL (OpenGame Game Jam #1)
**Repo**: public. **Nothing secret may ever be committed.**
**Deadline**: Fri 18 Dec 2026 11:59 PM PT (= Sat 19 Dec 08:59 WAT).

## Branch
Develop on `claude/sharp-faraday-zdmre5`. Do not push to any other branch without an explicit yes.

## Attribution
End commits with:
```
Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01LahhxfRVpDQPBndiXqeMFU
```
End PR descriptions with:
```
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01LahhxfRVpDQPBndiXqeMFU
```

## Canon
`docs/CROWNFALL_MASTER_BIBLE.md` is canon. If a prompt disagrees with the bible, flag it in the handoff and keep the bible's intent.

## Secrets & money
- Keys live only in `.env.local` (git-ignored). Never in `src/`, `public/`, or any `VITE_` variable.
- Never request credentials in chat. If a key is missing, skip that step and name the variable.
- Never run paid generation without explicit yes per batch.
- `npm run verify` includes a secret scan.

## Sponsors
- The creator's pre-flight for Prompt 01 said **"None / fallbacks only"**.
- Do not list a sponsor as "used" unless a shipped asset actually came from it.

## Publishing
Never run `opengame deploy`, `opengame publish`, or `opengame jam ...` without the creator typing an explicit yes in this session.

## Runtime rules
- Game is static: `dist/index.html` + hashed assets.
- First frame is offline: no external requests before user input.
- `og.ready()` fires once, on the first interactive title frame.
- Capture / dev hooks are gated by `__CAPTURE__` and `__DEV_HOOKS__` constants (dead-branch eliminated in production).

## Content layout
- Three.js app under `src/`.
- Content JSON under `src/content/`.
- Tools under `tools/` (never imported from `src/`).

## Testing
- `npm run verify` = typecheck + vitest + build + scan-secrets + scan-urls + check-budget.
- `npm run smoke` = Playwright smoke suite.
- Both must pass before every commit that adds code.

## Handoff
Each prompt writes `docs/HANDOFF.md` with: what was built, what passes, what is deferred, and the next prompt's expected inputs.
