---
epic: 32-crowd-cannon
task: 05-art-and-audio
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [01-design]
estimate: L
owner: agent
---

# 05 — Art and audio

## Goal

Fill the art slots of `assets-index.md` using Codex first, then agy, then MCP image tools, with strict review and a code-drawn fallback for every slot;
add original synthesised audio.

## Checklist

1. Dry run per generator; generate slots in rounds with a review rubric (reads at 24 px, no text or logos, original look, correct size and alpha).
2. Convert and ship under `apps-games/crowd-cannon/src/art` and `resources`; update `assets-index.md` status per slot; keep work files outside the repo and commit prompts and the manifest as evidence.
3. Synthesised sound effects and a pad loop per world (no downloaded assets), volume and mute wiring through the kit audio manager.
4. Art tests: sizes, alpha, budgets, every slot has a fallback.

## Files owned

`apps-games/crowd-cannon/src/art`, `apps-games/crowd-cannon/src/audio`, `apps-games/crowd-cannon/resources`, `apps-games/crowd-cannon/scripts`, `.agents/games/crowd-cannon/assets-index.md`, `.agents/resources/2026-12-16/crowd-cannon/05`.

## Acceptance Criteria

- [ ] Every slot is accepted or recorded as code-drawn with the reason.
- [ ] No stock or downloaded images; no text, logos or watermarks in generated art.
- [ ] The game still runs and tests pass with all art removed (fallbacks).

## Verification Commands

```
bun run --filter '@web-games/crowd-cannon' typecheck
bun run --filter '@web-games/crowd-cannon' test
bun run --filter '@web-games/crowd-cannon' build
```

## Out of Scope

Gameplay or rules changes.
