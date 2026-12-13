---
epic: 29-merge-games
task: G2-screens-and-board
status: not-started
commit_scope: drop-fuse
depends_on: [drop-fuse/G1]
estimate: XL
owner: agent
---

# G2 — Screens, board and input (Drop & Fuse)

## Goal

Replace the boot screen with the real screens: home, game board, game over, how to play, settings. Board rendering in DOM, SVG or Canvas 2D at 60 fps
on a mid-range phone, input handling (Tap a column or number keys 1 to 5; hold to preview the landing cell.), tile and merge animations that respect reduced motion, original celebration effects,
and an accessible live region that announces moves and merges. Palette: Original deep violet and electric lilac with neon-ember accents; tiers drawn as sparks to stars (no numbers copied from any existing game).

## Owned files

`apps-games/drop-fuse/src/**`, `apps-games/drop-fuse/test/**`, `apps-games/drop-fuse/e2e/**`, `apps-games/drop-fuse/index.html`, `.agents/games/drop-fuse/**`

## Acceptance criteria

- All screens render and are playable end to end with keyboard and touch; reduced motion is respected.
- Vitest component tests cover each screen; the board has an accessible live region.
- The look is original (palette, tiles, effects); no copied art, text or animation.
- The app builds with vite and runs on port 4033.
- `bun run --filter '@web-games/drop-fuse*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/drop-fuse/{milestone}/`; `.agents/games/drop-fuse/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/drop-fuse/G2/`
