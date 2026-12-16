---
epic: 32-crowd-cannon
task: 01-design
status: built
commit_scope: crowd-cannon
depends_on: []
estimate: M
owner: agent
---

# 01 — Design, brand, knowledge base, epic docs and package scaffolds

## Goal

Design the game with concrete numbers, choose an original brand, write the knowledge base and the epic plan, and scaffold the two workspace
packages so later tasks only add code.

## Checklist

1. Knowledge base `.agents/games/crowd-cannon/`: README, product, game-design, economy, content-plan, assets-index, decisions-log, open-questions, with concrete numbers (tick rate 60 Hz, arena 1000 x 1800, gate maths, costs, 60-level table, daily rules).
2. Brand: three original names with one-line themes, the first stored in `apps-games/crowd-cannon/src/brand.ts` (name, tagline, palette tokens), all three logged in decisions-log and open-questions (Q1).
3. Art slots in `assets-index.md` (size, format, transparency, status pending, fallback).
4. Epic docs: this folder, and epic 32 in `tasks/STATUS.md`.
5. `apps-games/crowd-cannon-core` like `merge-trails-core` (only dependency `@web-games/arcade-contract`, `verify:levels` placeholder, package test, constants).
6. `apps-games/crowd-cannon` like `merge-trails` without Capacitor: Vite + Preact + kit, `pixi.js` 8.23.0 exact, boot screen with the brand name and an empty Pixi arena, smoke test, Playwright config on port 4036.
7. `bun install` updates `bun.lock`; `knip.json` entries for both packages.

## Files owned

`apps-games/crowd-cannon-core`, `apps-games/crowd-cannon`, `.agents/games/crowd-cannon`, `tasks/epics/32-crowd-cannon`, `tasks/STATUS.md`, `bun.lock`, `knip.json`, `.agents/resources/2026-12-16/crowd-cannon/M1`.

## Acceptance Criteria

- [x] The knowledge base has all eight files with concrete numbers and no placeholders.
- [x] Nothing in the names, theme or design copies Mob Control or another existing game.
- [x] Both packages exist with the merge-trails conventions; `pixi.js` is an exact-pinned dependency of the app only; the core has no DOM or pixi dependency; `bun.lock` is updated.
- [x] `cd apps-games/crowd-cannon && bun run build` succeeds and the boot screen shows the brand name over a Pixi canvas (Playwright screenshots in the evidence folder).
- [x] Typecheck, tests and Biome pass for both packages; this epic and `tasks/STATUS.md` list epic 32.

## Verification Commands

```
bun install
bun run --filter '@web-games/crowd-cannon*' typecheck
bun run --filter '@web-games/crowd-cannon*' test
bun run --filter '@web-games/crowd-cannon' build
bun run --filter '@web-games/crowd-cannon-core' build
bunx biome check apps-games/crowd-cannon apps-games/crowd-cannon-core
cd apps-games/crowd-cannon && SCREENSHOT_DIR=<evidence dir> bunx playwright test
```

## Out of Scope

Any rules, UI beyond the boot screen, save, art, audio, backend or registry (tasks 02 onward).
