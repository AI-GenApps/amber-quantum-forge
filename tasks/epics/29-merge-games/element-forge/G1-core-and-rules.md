---
epic: 29-merge-games
task: G1-core-and-rules
status: not-started
commit_scope: element-forge
depends_on: [B1]
estimate: XL
owner: agent
---

# G1 — Game design and headless core (Element Forge)

## Goal

Design and build the headless core in `apps-games/element-forge-core`, replacing the B1 stub. Finalise every rule, number and name, write them into
`.agents/games/element-forge/product.md` and `decisions-log.md`, and propose three original store names (the working name stays in `src/brand.ts`).

Rules of record:

- Board 4x4. Tiles are an original chain of 12 materials (e.g. pebble, sand, glass, lens, prism, crystal ...); G1 finalises the chain and names.
- Slide and merge like the classic: equal materials merge into the next material once per swipe; one seeded spawn per move.
- Collection book: every material discovered for the first time is recorded in the save.
- Catalyst: a seeded catalyst tile appears every 25 moves; merging any tile with the catalyst upgrades it one tier.
- Game over when no legal move exists.

Game-specific work:
- Finalise the 12-material chain (names, order, short blurbs) and record it in `product.md` and `decisions-log.md`.
- Catalyst rules: spawns on moves 25, 50, 75 ... on a seeded empty cell; merging a tile with it upgrades that tile one tier (cap at the last material); document the interaction with a full board.

## Owned files

`apps-games/element-forge-core/**`, `.agents/games/element-forge/**`, `tasks/epics/29-merge-games/element-forge/**`

## Acceptance criteria

- The core implements the full `GameCore` contract, `checkCoreContract(core)` returns no problem on many seeds, and `GAME_ID` is `element-forge`.
- Unit and property tests reach >= 90% coverage (`bun run --filter @web-games/element-forge-core test:coverage`).
- `replay` is deterministic and rejects illegal, over-long and after-end move lists; encoded moves for a long game stay under 20 KB.
- `dailySeed(date)` is stable and a daily board is always playable; `validateSave` migrates and rejects bad data without throwing.
- Three original store names are proposed in `open-questions.md`; no name, text or rule detail is copied from an existing game.
- `bun run --filter '@web-games/element-forge*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/element-forge/{milestone}/`; `.agents/games/element-forge/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G1/`
