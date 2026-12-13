---
epic: 29-merge-games
task: G2-screens-and-board
status: not-started
commit_scope: element-forge
depends_on: [element-forge/G1]
estimate: XL
owner: agent
---

# G2 — Screens, board and input (Element Forge)

## Goal

Replace the boot screen with the real screens: home, game board, game over, how to play, settings. Board rendering in DOM, SVG or Canvas 2D at 60 fps
on a mid-range phone, input handling (Swipe or arrow keys or WASD.), tile and merge animations that respect reduced motion, original celebration effects,
and an accessible live region that announces moves and merges. Palette: Original molten orange, charcoal and glass-blue; materials drawn as small illustrated objects (no numbers copied from any existing game).

## Owned files

`apps-games/element-forge/src/**`, `apps-games/element-forge/test/**`, `apps-games/element-forge/e2e/**`, `apps-games/element-forge/index.html`, `.agents/games/element-forge/**`

## Acceptance criteria

- All screens render and are playable end to end with keyboard and touch; reduced motion is respected.
- Vitest component tests cover each screen; the board has an accessible live region.
- The look is original (palette, tiles, effects); no copied art, text or animation.
- The app builds with vite and runs on port 4035.
- `bun run --filter '@web-games/element-forge*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/element-forge/{milestone}/`; `.agents/games/element-forge/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G2/`
