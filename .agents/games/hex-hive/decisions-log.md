# Hex Hive — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Hex Hive", slug `hex-hive`, registry id `hex_hive`, appId `app.w3dev.hexhive`, dev port 4032 | Fixed by the epic brief; the name is read only from `apps-games/hex-hive/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `hex-hive` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | Flat-topped hexagons; directions numbered clockwise from the upper right: 0 NE, 1 SE, 2 S, 3 SW, 4 NW, 5 N | Gives straight up (N) and straight down (S), so the Q W E / A S D keyboard block reads like the honeycomb: W up, S down, Q and E the upper diagonals, A and D the lower ones. Matches "clockwise from the upper right" in the epic brief |
| D5 | Swipe sectors are 60 degrees centred on the six directions; borders go to the sector clockwise; a pure horizontal swipe is SE (right) or NW (left) | A flat-topped board has no east or west direction, so horizontal is a border. The tie-break is fixed and tested rather than left to float noise |
| D6 | Keyboard: E NE, D SE, S S, A SW, Q NW, W N | Left-hand 2x3 block mirrors the six neighbours |
| D7 | Cells numbered 0..18 row by row (r then q); tiles are plain tiers in an array of 19 | Plain JSON state, trivially serialisable, no lookups in the hot path |
| D8 | Merge rule: front-first, each tile merges at most once per move (three equal tiles give merged + one left) | Standard slide-merge semantics, deterministic, tested on lines of length 3, 4 and 5 |
| D9 | Spawn: 3 tiles on a fresh board; one per legal move; tier 1 at 90 percent and tier 2 at 10 percent; empty cell chosen uniformly; both draws from the state's seeded generator (`rngInt`) | 19 cells fill fast, so a mostly-1 spawn keeps games around a few hundred moves for random play and about 2000 for a greedy bot |
| D10 | Score is `2 ** newTier` per merge; second figure ("best") is the highest tier | Score only grows; tier is the readable milestone; both are replayable by the server |
| D11 | Win at tier 10 (Queen), play continues; highest tier is 14 (Golden hive) and two of them do not merge | Win is reachable in a long game, endless afterwards; a cap keeps tile values finite in the unreachable extreme |
| D12 | A swipe that changes nothing is illegal and throws `IllegalMoveError`; game over exactly when no direction changes anything | Contract rule; also stops a replay from padding moves |
| D13 | Move encoding is one character per swipe through the contract's `encodeInts`; values above 5 are rejected on decode | 20000 swipes fit in 20000 characters, the contract maximum |
| D14 | Undo is client-side (`History`): 3 per game, restores the random generator, undone moves leave the replayed list | Per the milestone brief; restoring the generator means undo cannot be used to fish for a better spawn |
| D15 | Save moved to version 2 (`bestScore`, `bestTier`, `gamesPlayed`, `daily`, `streak`, `resume`); version 1 stub saves migrate; the resume game is stored as seed + encoded moves and re-validated by replay | A save never stores a board, so a tampered save cannot smuggle an impossible position; `mergeSaves` gives the sync a deterministic merge (every record at its best) |
| D16 | Streak counts consecutive UTC days with a finished daily board; a daily result keeps the day's best score | Engagement hook for G3; pure and tested in the core |
| D17 | Reused `@web-games/arcade-contract` RNG (mulberry32) and codec rather than web-kit's | The server must replay with exactly the same generator; the contract package is the shared dependency of the server and the cores |
| D18 | Three store-name proposals recorded in `open-questions.md` (Q1) | Brief for G1; the working name stays "Hex Hive" until the owner confirms |
