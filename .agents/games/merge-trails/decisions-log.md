# Merge Trails — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Merge Trails", slug `merge-trails`, registry id `merge_trails`, appId `app.w3dev.mergetrails`, dev port 4034 | Fixed by the epic brief; the name is read only from `apps-games/merge-trails/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `merge-trails` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless rules)

| # | Decision | Rationale |
|---|---|---|
| D4 | Moves are the integers 0 up, 1 right, 2 down, 3 left, one encoded character each. The state holds `mode`, `level`, `size`, flat `cells`, `rng`, `moves`, `score`, `best`, `status`, `stars` | Plain JSON, tiny encoded games (the move cap of 5000 stays far below the 20 000 character limit) |
| D5 | Cells are integers: 1..12 tier tiles, 13 key tile, 20 stone, 21 ice, 22 lock, 0 empty. Tiers 1 to 12, tier 12 does not merge | One flat array, cheap equality and hashing for the solver |
| D6 | Ice is a frozen empty cell, not a frozen tile. It blocks like a stone and melts at the END of a swipe when a merge cell of that swipe is orthogonally next to it | "Breaks when a merge happens next to it", deterministic and independent of line order; solid for the whole swipe so ice behaves exactly like a wall while tiles move |
| D7 | A lock is opened by a key tile pushed into it: the key must end a swipe at the front of its segment with the lock directly ahead; both vanish at the end of the swipe, tiles behind the key stay put that swipe. Key tiles never merge with tiles | Keeps "key merges into the lock" a puzzle of steering one tile rather than another tier ladder; locks need a key in every level that has one (tested) |
| D8 | Points: a merge into tier t pays `3 * 2^(t-1)`, melted ice 10, opened lock 30 | Original scale (not the usual doubling numbers), makes score goals reachable |
| D9 | Goal is checked right after the slide, before the spawn; no spawn on the winning move; a win on the last allowed move counts; the move limit is `outOfMoves`, no legal swipe is `stuck`. `legalMoves` is empty exactly when the game is over | Contract rule, and a puzzle ends at the moment it is solved |
| D10 | Levels spawn from a fixed per-level seed (`levelSeed(id) = fnv1a("merge-trails:level:<id>")`) after every `spawnEvery`-th move (1 or 2), so a level is the same puzzle on every attempt and a solver can prove it | A seeded spawn is still a handcrafted puzzle; a solver replays it exactly |
| D11 | Stars depend only on moves used: 3 stars within `stars[0]`, 2 within `stars[1]`, else 1. Every level stores a reference solution (3 stars) found by `scripts/solve-levels.ts` (beam 6000, depth 90); thresholds are `d+ceil(.15d)`, `d+ceil(.45d)+1`, limit `d+ceil(.9d)+2` where d is the shortest solution found | Solvability and attainable 3 stars are proven by data replayed in tests, and tuning is regenerated with one command |
| D12 | Level maps are written as rows of characters (`.`, `#`, `*`, `L`, `K`, `1`..`9`, `a`..`c`) in `src/levels/data-a.ts` and `data-b.ts`; goals (tier, ice or score) and spawn rules are data. Level ids 1-24 are 4x4 (chapters Trailhead, Frostline, Keyhole Pass), 25-40 are 5x5 (Stone Meadows, Summit Ridge). Levels 20 and 22 cannot be solved when their lock is replaced by a stone (tested) | Readable, reviewable and testable level content |
| D13 | Endless: 4x4 (or 5x5 by option), empty board, two starting tiles, spawn after every move (tier 1, 1, 1 or 2), capped at 5000 moves. Daily: 5x5, 2 or 3 stones, 2 ice, 1 lock, 1 key tile on seeded cells plus 2 starting tiles, redrawn until a first move exists; the server replays with `dailyOptions = {mode:"daily"}` only | Always playable (tested for 800 dates); the cap bounds replay cost and encoded size |
| D14 | `newGame` throws `RangeError` for options it does not know; `core.replay` turns that into `{valid:false, reason:"bad_seed"}` and never throws | Contract: replay never throws; `bad_seed` is the nearest failure code in the contract |
| D15 | Undo is client-side (`History`: 30 steps; allowed in levels and endless, never on the daily board) and is not part of the move list | Task brief; the leaderboard stays honest |
| D16 | Save version 2 (`levels[40]`, `endless`, `daily`); version 1 (B1 stub `{best}`) migrates into `endless.bestScore`; `mergeSaves` takes the best of every field; `progressOf` lets sync prefer the save with more stars | `validateSave` never throws and drops unknown fields |
| D17 | Original names and wording only: chapters "Trailhead", "Frostline", "Keyhole Pass", "Stone Meadows", "Summit Ridge"; tiers are plain integers 1 to 12 that the UI may skin (the numbers shown are G2's choice, not 2, 4, 8) | Owner decision O5 (originality) |
