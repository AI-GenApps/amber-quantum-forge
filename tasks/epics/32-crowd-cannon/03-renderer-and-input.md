---
epic: 32-crowd-cannon
task: 03-renderer-and-input
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [02-core]
estimate: L
owner: agent
---

# 03 — PixiJS arena renderer and input

## Goal

Draw the sim state in Pixi at 60 fps with about 400 live glims, never the other way round, and turn pointer and keyboard input into the
core's per-tick input and the recorded input log.

## Checklist

1. Fixed-step driver (accumulator, max catch-up) with interpolation alpha; the renderer reads `prev` and `curr` snapshots.
2. Pooled sprites for 400 glims and 200 enemies (typed arrays, batched containers), gates, barriers, tower, cannon, champions, effects; no per-frame allocation (checked by a test that counts allocations of a long run).
3. Code-drawn fallback for every art slot; art loader that swaps in generated art when present.
4. Drag (pointer) and keyboard input, Swap and champion buttons, quantised to the core's x range; the input-log recorder (20 Hz sampling, segment packing).
5. Pause, resume and context-loss handling; reduced-motion effects; an in-page frame-time counter behind a debug flag; Playwright check with 400 units.

## Files owned

`apps-games/crowd-cannon/src/arena`, `apps-games/crowd-cannon/src/input`, `apps-games/crowd-cannon/test`, `apps-games/crowd-cannon/e2e`, `.agents/games/crowd-cannon`, `.agents/resources/2026-12-16/crowd-cannon/03`.

## Acceptance Criteria

- [ ] A level plays in the browser end to end through the real core; the rendering never mutates sim state.
- [ ] A recorded run replays to the same result in the core.
- [ ] Frame-time evidence at 400 glims and 200 enemies is saved under the evidence folder.
- [ ] Unit tests use the injectable `MountArena`; typecheck, tests, Biome and `vite build` pass.

## Verification Commands

```
bun run --filter '@web-games/crowd-cannon' typecheck
bun run --filter '@web-games/crowd-cannon' test
bun run --filter '@web-games/crowd-cannon' build
cd apps-games/crowd-cannon && bunx playwright test
```

## Out of Scope

Menus, save, meta, audio files, online.
