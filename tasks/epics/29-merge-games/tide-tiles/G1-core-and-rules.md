---
epic: 29-merge-games
task: G1-core-and-rules
status: not-started
commit_scope: tide-tiles
depends_on: [B1]
estimate: XL
owner: agent
---

# G1 — Game design and headless core (Tide Tiles)

## Goal

Design and build the headless core in `apps-games/tide-tiles-core`, replacing the B1 stub. Finalise every rule, number and name, write them into
`.agents/games/tide-tiles/product.md` and `decisions-log.md`, and propose three original store names (the working name stays in `src/brand.ts`).

Rules of record:

- Board 4x4. A swipe slides every tile as far as it can in that direction. Two equal tiles that collide merge into one tile of the next tier; a tile merges at most once per swipe.
- After every legal swipe one new low-tier tile spawns on a random empty cell, drawn from the seeded RNG (the seed fully determines the game).
- Tide: every 8 swipes the tide rises one row from the bottom (at most 2 rows). Tiles under water are frozen: they cannot move or merge and they block sliding.
- Receding: merging a tile of tier >= 6 makes the tide recede one row and thaws the tiles of that row.
- Game over when no legal move exists. A swipe that changes nothing is illegal (and never spawns a tile).

Game-specific work:
- Tide rules exactly as in `product.md`: rise every 8 swipes (cap 2 rows), frozen tiles neither move nor merge and block sliding, recede one row when a tier >= 6 merge happens.
- Decide and document scoring (sum of merged tile values by tier) and the `best` number (highest tier reached).
- Property test: the tide never exceeds 2 rows; frozen tiles are identical before and after any swipe.

## Owned files

`apps-games/tide-tiles-core/**`, `.agents/games/tide-tiles/**`, `tasks/epics/29-merge-games/tide-tiles/**`

## Acceptance criteria

- The core implements the full `GameCore` contract, `checkCoreContract(core)` returns no problem on many seeds, and `GAME_ID` is `tide-tiles`.
- Unit and property tests reach >= 90% coverage (`bun run --filter @web-games/tide-tiles-core test:coverage`).
- `replay` is deterministic and rejects illegal, over-long and after-end move lists; encoded moves for a long game stay under 20 KB.
- `dailySeed(date)` is stable and a daily board is always playable; `validateSave` migrates and rejects bad data without throwing.
- Three original store names are proposed in `open-questions.md`; no name, text or rule detail is copied from an existing game.
- `bun run --filter '@web-games/tide-tiles*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/tide-tiles/{milestone}/`; `.agents/games/tide-tiles/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G1/`
