---
epic: 29-merge-games
task: G2-screens-and-board
status: not-started
commit_scope: merge-trails
depends_on: [merge-trails/G1]
estimate: XL
owner: agent
---

# G2 — Screens, board and input (Merge Trails)

## Goal

Replace the boot screen with the real screens: home, game board, game over, how to play, settings. Board rendering in DOM, SVG or Canvas 2D at 60 fps
on a mid-range phone, input handling (Swipe or arrow keys or WASD; undo and restart on levels (not in daily).), tile and merge animations that respect reduced motion, original celebration effects,
and an accessible live region that announces moves and merges. Palette: Original forest green, frost blue and slate; a trail-map look with moss, ice and stone motifs (no numbers copied from any existing game).

## Owned files

`apps-games/merge-trails/src/**`, `apps-games/merge-trails/test/**`, `apps-games/merge-trails/e2e/**`, `apps-games/merge-trails/index.html`, `.agents/games/merge-trails/**`

## Acceptance criteria

- All screens render and are playable end to end with keyboard and touch; reduced motion is respected.
- Vitest component tests cover each screen; the board has an accessible live region.
- The look is original (palette, tiles, effects); no copied art, text or animation.
- The app builds with vite and runs on port 4034.
- `bun run --filter '@web-games/merge-trails*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/merge-trails/{milestone}/`; `.agents/games/merge-trails/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/merge-trails/G2/`
