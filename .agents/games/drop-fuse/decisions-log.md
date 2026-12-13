# Drop & Fuse — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Drop & Fuse", slug `drop-fuse`, registry id `drop_fuse`, appId `app.w3dev.dropfuse`, dev port 4033 | Fixed by the epic brief; the name is read only from `apps-games/drop-fuse/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `drop-fuse` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | State is column stacks (`cols[c]` bottom up). Gravity needs no extra data and floating tiles are impossible | Simplest representation that makes "gravity leaves no floating tile" a structural guarantee, and small JSON |
| D5 | Move = column 0 to 4. All five columns stay legal while the game runs; the drop that overflows is itself legal and ends the game | The pitch says the game ends when a drop would overflow a column. A full column then is a risk, not a forbidden move, and `legalMoves` is empty exactly when `isOver` |
| D6 | Overflow is resolved on a virtual 8th row: the tile lands there, the chain runs, and only if the column still stands above 7 the top tile is discarded and the game ends | Lets a matching tile rescue a full column; deterministic and testable. Only the landing column can overflow because fuses and gravity never add height |
| D7 | Group = connected set of equal tiles (flood fill, orthogonal). Fuse result tier = `min(12, tier + min(size - 1, 3))` | Gives the "3 or more fuse in one step and jump tiers" rule a simple, readable formula; the cap keeps big groups from skipping the whole ladder |
| D8 | Chain order: rounds. Anchor of a group is the landing cell in round 1, otherwise the first cell in scan order (lowest row, leftmost). All groups of a round fuse together, then gravity, then repeat | Fully deterministic and documented; round 1 has one group because the board is stable before the drop |
| D9 | Score: 1 per placed tile (none for the fatal drop) plus `2^newTier x link` per fuse. Combo multiplier = link number, resets next move | Rewards chains superlinearly yet stays integer and bounded. The drop point makes surviving longer worth something even without fuses |
| D10 | 12 tiers, win at tier 10 (flag only, play continues); `best` = highest tier reached | Reachable by skilled play (the greedy test bot reaches tier 8 and above) without ending the endless mode |
| D11 | Queue of 3 (next + 2 preview). Spawn weights 34/28/20/12/6 for tiers 1 to 5, cap 3 below tier 6, 4 from 6, 5 from 9 | Early boards stay readable; later games feed higher tiers so they do not stall. The queue already shown never changes |
| D12 | Move list is one character per drop via `encodeInts`; replay delegates to the contract's `replayWith` | A 1 000 move game is 1 KB, far below the 20 KB cap; illegal moves, moves after the end, bad encodings and bad seeds are rejected by construction |
| D13 | Save version 2 (bestScore, highestTier, longestChain, gamesPlayed, daily, current). Version 1 (B1 scaffold) migrates through `SAVE_MIGRATIONS`; `current` is kept only if it replays legally and is not over | Gives the migration hook a real first step and keeps resumed games tamper-checked |
| D14 | `GameCore.Options` is `{}`; `dailyOptions` is `{}`. Undo is client-side (keep previous states) and never part of the replay | Same board for everyone; keeps the server replay simple |
| D15 | Verification: vitest with 100 % line coverage of `src`, 220 random and 220 greedy seeds of property tests (stable board, no float, monotonic score, tile conservation, bounded chains, queue shift, replay equals live), and `packages/api/src/games/arcade/__tests__/drop-fuse.test.ts` which replays a played game through the default registry and the daily route | Acceptance criteria of G1 |
