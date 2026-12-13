---
epic: 29-merge-games
task: G2-screens-and-board
status: not-started
commit_scope: hex-hive
depends_on: [hex-hive/G1]
estimate: XL
owner: agent
---

# G2 — Screens, board and input (Hex Hive)

## Goal

Replace the boot screen with the real screens: home, game board, game over, how to play, settings. Board rendering in DOM, SVG or Canvas 2D at 60 fps
on a mid-range phone, input handling (Swipe (60-degree sectors), keys Q W E A S D.), tile and merge animations that respect reduced motion, original celebration effects,
and an accessible live region that announces moves and merges. Palette: Original honeycomb theme: warm amber, wax cream and deep brown; tiers drawn as pollen, wax, honey and royal jelly (no numbers copied from any existing game).

## Owned files

`apps-games/hex-hive/src/**`, `apps-games/hex-hive/test/**`, `apps-games/hex-hive/e2e/**`, `apps-games/hex-hive/index.html`, `.agents/games/hex-hive/**`

## Acceptance criteria

- All screens render and are playable end to end with keyboard and touch; reduced motion is respected.
- Vitest component tests cover each screen; the board has an accessible live region.
- The look is original (palette, tiles, effects); no copied art, text or animation.
- The app builds with vite and runs on port 4032.
- `bun run --filter '@web-games/hex-hive*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/hex-hive/{milestone}/`; `.agents/games/hex-hive/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/hex-hive/G2/`
