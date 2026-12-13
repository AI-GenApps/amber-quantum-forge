---
epic: 28-web-solitaire
task: M2-core-rules-and-solver
status: built
commit_scope: solitaire
depends_on: [M1-scaffold-and-plan]
estimate: XL
owner: agent
---

# M2 — Headless rules, deals, solver, hints, scoring and daily generator (`solitaire-core`)

## Goal

Implement all three variants as pure, deterministic, DOM-free TypeScript in `apps-games/solitaire-core`:
Klondike (draw 1 and draw 3), Spider (1, 2 and 4 suits) and FreeCell. Seeded deals, legal-move
generation, move application with undo and redo, auto-move and auto-complete, hints, scoring, win
detection, a solver that proves winnability, the daily-deal generator (`sol-daily-1`) and the serialisable
move-log format that the save and the server both use.

## Checklist

- Types: `Card`, `Rank`, `Suit`, `Pile`, `Move`, `GameState` per variant; `VariantId` and options
  (`klondike` draw 1 or 3, `spider` suits 1, 2 or 4, `freecell`).
- Own seeded PRNG (`mulberry32`) and shuffle; deals are a function of `(variant, options, seed)`; no
  numbered-deal scheme of any other product.
- Rules per `.agents/games/solitaire/product.md`: Klondike tableau, stock and waste with draw 1 or 3,
  foundations, king-only empty piles; Spider with 54 dealt, five stock rows, completed-run removal,
  the empty-pile deal rule; FreeCell with 4 free cells, 8 cascades, supermove limit
  `(free cells + 1) x 2^(empty cascades)`.
- Move application, undo and redo through a move log; `legalMoves(state)`; `isWon`; `isStuck`.
- Scoring (display only), moves count, standard Klondike and Spider scores; time is injected.
- Auto-move to foundation (safe moves) and auto-complete.
- Solver: bounded-node search that proves a deal winnable (Klondike with the visible draw rule, Spider,
  FreeCell) and returns a solution line; `hint(state)` returns the next move of a solution or a heuristic
  move with a short reason.
- Daily generator `sol-daily-1`: date string to `(variant, options, seed)` per variant, solver-proven
  winnable, weekday rotation (weekends harder), valid for 365 consecutive dates; streak and medallion
  helpers (freeze 1 per ISO week, medallions at 3, 7, 14, 30, 60, 100) as pure functions.
- Replay: `replay(deal, moves)` returns the final state, a validity flag, moves, and score; the same
  function is used by the app save loader and the server leaderboard validator.
- `scripts/prove-deals.ts`: `prove` prints the winnable proof table for the daily window; `verify` exits
  non-zero if any entry is not proven.
- `test/architecture.test.ts`: no forbidden tokens in `src`; `version` bumped to `0.1.0`.

## Files owned

`apps-games/solitaire-core/**`, `.agents/games/solitaire/**` (only when a rule or number changes, same
commit), `.agents/resources/2026-12-13/solitaire/M2/**`.

## Acceptance Criteria

- [ ] Each variant has rules table tests (at least 40 cases per variant) covering legal and illegal moves, empty-pile rules, Spider stock-deal rule, Spider run removal, FreeCell supermove limits and Klondike draw 1 and draw 3 recycling.
- [ ] Deals are deterministic: the same `(variant, options, seed)` always gives the same layout, a full-deck check (every card exactly once) holds for 1,000 seeds per variant.
- [ ] Undo then redo restores the exact state and hash for every move kind over randomised playouts (at least 2,000 random games).
- [ ] The solver returns one of `winnable` (with a replay-verified solution), `unwinnable` (exhausted) or `unknown` (budget); it solves every deal in a 200-deal FreeCell sample, never reports `winnable` without a solution that `replay` accepts, and the winnable-only deal source never returns a deal that is not `winnable`. The measured Klondike draw-1, draw-3 and Spider share of `winnable` per 200 random deals is recorded in the evidence folder.
- [ ] The daily generator returns a valid, solver-proven deal for each variant for 365 consecutive dates, varied (no repeated seed in the window), and the streak and freeze helpers match `economy.md`.
- [ ] `replay` rejects illegal logs with typed errors and round-trips every solver solution; the replay of a recorded win returns the same score and moves as the live game.
- [ ] Core purity: architecture test passes; no file in `src` over 300 lines; no `any`.
- [ ] All verification commands pass.

## Verification Commands

```
bun run --filter '@web-games/solitaire-core' typecheck
bun run --filter '@web-games/solitaire-core' test
bun run --filter '@web-games/solitaire-core' build
bun run --filter '@web-games/solitaire-core' verify
bunx biome check apps-games/solitaire-core
```

## Out of Scope

Any UI, save format of the app, audio, art, backend or network code.

## Commit message

`feat(solitaire): rules, deals, solver and daily generator for all three variants [28-web-solitaire/M2]`
