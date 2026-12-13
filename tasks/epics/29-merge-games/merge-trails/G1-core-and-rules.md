---
epic: 29-merge-games
task: G1-core-and-rules
status: not-started
commit_scope: merge-trails
depends_on: [B1]
estimate: XL
owner: agent
---

# G1 — Game design and headless core (Merge Trails)

## Goal

Design and build the headless core in `apps-games/merge-trails-core`, replacing the B1 stub. Finalise every rule, number and name, write them into
`.agents/games/merge-trails/product.md` and `decisions-log.md`, and propose three original store names (the working name stays in `src/brand.ts`).

Rules of record:

- Level-based sliding-merge puzzles on 4x4 and 5x5 boards with obstacles.
- Ice: breaks when a merge happens next to it. Stones: immovable. Locks: opened when a key tile merges into them.
- Goals per level: reach tier X, clear all ice, or reach a score within N moves; 1 to 3 stars per level.
- 40 handcrafted levels, plus an endless mode and a seeded daily board.
- A level is lost when no legal move exists or the move limit is exceeded.

Game-specific work:
- Level data as typed, validated content (40 levels, solvability proven by a solver in `scripts/` or tests), stars thresholds per level.
- Obstacle semantics exactly as in `product.md`; property test: stones never move, ice only breaks next to a merge, locks open only by a key merge.

## Owned files

`apps-games/merge-trails-core/**`, `.agents/games/merge-trails/**`, `tasks/epics/29-merge-games/merge-trails/**`

## Acceptance criteria

- The core implements the full `GameCore` contract, `checkCoreContract(core)` returns no problem on many seeds, and `GAME_ID` is `merge-trails`.
- Unit and property tests reach >= 90% coverage (`bun run --filter @web-games/merge-trails-core test:coverage`).
- `replay` is deterministic and rejects illegal, over-long and after-end move lists; encoded moves for a long game stay under 20 KB.
- `dailySeed(date)` is stable and a daily board is always playable; `validateSave` migrates and rejects bad data without throwing.
- Three original store names are proposed in `open-questions.md`; no name, text or rule detail is copied from an existing game.
- `bun run --filter '@web-games/merge-trails*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/merge-trails/{milestone}/`; `.agents/games/merge-trails/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/merge-trails/G1/`
