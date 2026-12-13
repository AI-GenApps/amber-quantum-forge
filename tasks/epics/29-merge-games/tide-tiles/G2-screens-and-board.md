---
epic: 29-merge-games
task: G2-screens-and-board
status: built-awaiting-review
commit_scope: tide-tiles
depends_on: [tide-tiles/G1]
estimate: XL
owner: agent
---

# G2 — Screens, board and input (Tide Tiles)

## Goal

Replace the boot screen with the real screens: home, game board, game over, how to play, settings. Board rendering in DOM, SVG or Canvas 2D at 60 fps
on a mid-range phone, input handling (Swipe or arrow keys or WASD; undo is not offered in daily mode.), tile and merge animations that respect reduced motion, original celebration effects,
and an accessible live region that announces moves and merges. Palette: Deep sea teal and coral; foam-white highlights; original tile tiers drawn as pebbles-to-shells of the sea (no numbers copied from any existing game; numerals only as accessibility labels).

## Owned files

`apps-games/tide-tiles/src/**`, `apps-games/tide-tiles/test/**`, `apps-games/tide-tiles/e2e/**`, `apps-games/tide-tiles/index.html`, `.agents/games/tide-tiles/**`

## Acceptance criteria

- All screens render and are playable end to end with keyboard and touch; reduced motion is respected.
- Vitest component tests cover each screen; the board has an accessible live region.
- The look is original (palette, tiles, effects); no copied art, text or animation.
- The app builds with vite and runs on port 4031.
- `bun run --filter '@web-games/tide-tiles*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/tide-tiles/{milestone}/`; `.agents/games/tide-tiles/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G2/`
