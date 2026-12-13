---
epic: 29-merge-games
task: G1-core-and-rules
status: not-started
commit_scope: hex-hive
depends_on: [B1]
estimate: XL
owner: agent
---

# G1 — Game design and headless core (Hex Hive)

## Goal

Design and build the headless core in `apps-games/hex-hive-core`, replacing the B1 stub. Finalise every rule, number and name, write them into
`.agents/games/hex-hive/product.md` and `decisions-log.md`, and propose three original store names (the working name stays in `src/brand.ts`).

Rules of record:

- Board: hexagonal, radius 2, 19 cells in axial coordinates (q, r). Six slide directions.
- Input: swipe angle is bucketed into 60-degree sectors; keyboard Q W E A S D map to the six directions.
- A slide moves every tile as far as possible along the line of cells; equal tiles merge once per move into the next tier.
- One seeded spawn per legal move on a random empty cell. A move that changes nothing is illegal.
- Game over when no legal move exists.

Game-specific work:
- Axial coordinates, lines of cells for each of the six directions, and the 60-degree sector bucketing helper (pure function in core, used by the app).
- Property test: every legal move preserves the multiset sum of tile values plus spawns; all 6 directions are symmetric under board rotation.

## Owned files

`apps-games/hex-hive-core/**`, `.agents/games/hex-hive/**`, `tasks/epics/29-merge-games/hex-hive/**`

## Acceptance criteria

- The core implements the full `GameCore` contract, `checkCoreContract(core)` returns no problem on many seeds, and `GAME_ID` is `hex-hive`.
- Unit and property tests reach >= 90% coverage (`bun run --filter @web-games/hex-hive-core test:coverage`).
- `replay` is deterministic and rejects illegal, over-long and after-end move lists; encoded moves for a long game stay under 20 KB.
- `dailySeed(date)` is stable and a daily board is always playable; `validateSave` migrates and rejects bad data without throwing.
- Three original store names are proposed in `open-questions.md`; no name, text or rule detail is copied from an existing game.
- `bun run --filter '@web-games/hex-hive*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/hex-hive/{milestone}/`; `.agents/games/hex-hive/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/hex-hive/G1/`
