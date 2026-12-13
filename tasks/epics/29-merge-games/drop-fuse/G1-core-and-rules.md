---
epic: 29-merge-games
task: G1-core-and-rules
status: not-started
commit_scope: drop-fuse
depends_on: [B1]
estimate: XL
owner: agent
---

# G1 — Game design and headless core (Drop & Fuse)

## Goal

Design and build the headless core in `apps-games/drop-fuse-core`, replacing the B1 stub. Finalise every rule, number and name, write them into
`.agents/games/drop-fuse/product.md` and `decisions-log.md`, and propose three original store names (the working name stays in `src/brand.ts`).

Rules of record:

- Board: 5 columns x 7 rows. A queue shows the next tile plus a 2-tile preview, drawn from the seeded RNG.
- Move: tap a column; the next tile drops to the lowest free cell of that column.
- Fuse: equal tiles touching orthogonally fuse into one tile of the next tier at the landing cell; gravity settles; fusing repeats as a chain reaction.
- Combo multiplier grows with each link of a chain and resets after the chain ends.
- Game over when a drop would overflow a column (the column is full).

Game-specific work:
- Define the exact order of fusing in a chain (landing cell first, then scan order) so it is deterministic and documented.
- Combo multiplier formula in `product.md`; property test: a chain always terminates and gravity leaves no floating tile.

## Owned files

`apps-games/drop-fuse-core/**`, `.agents/games/drop-fuse/**`, `tasks/epics/29-merge-games/drop-fuse/**`

## Acceptance criteria

- The core implements the full `GameCore` contract, `checkCoreContract(core)` returns no problem on many seeds, and `GAME_ID` is `drop-fuse`.
- Unit and property tests reach >= 90% coverage (`bun run --filter @web-games/drop-fuse-core test:coverage`).
- `replay` is deterministic and rejects illegal, over-long and after-end move lists; encoded moves for a long game stay under 20 KB.
- `dailySeed(date)` is stable and a daily board is always playable; `validateSave` migrates and rejects bad data without throwing.
- Three original store names are proposed in `open-questions.md`; no name, text or rule detail is copied from an existing game.
- `bun run --filter '@web-games/drop-fuse*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/drop-fuse/{milestone}/`; `.agents/games/drop-fuse/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/drop-fuse/G1/`
