# Tide Tiles — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Tide Tiles", slug `tide-tiles`, registry id `tide_tiles`, appId `app.w3dev.tidetiles`, dev port 4031 | Fixed by the epic brief; the name is read only from `apps-games/tide-tiles/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `tide-tiles` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | Tile value is `2 ** tier` and a merge into tier `t` scores `2 ** t`; `best` is the highest tier ever reached | Simple, explainable scoring; the art shows sea objects, numerals are only labels. The scoring is plain arithmetic, nothing of another game's look or text |
| D5 | Spawn: tier 1 nine times in ten, tier 2 one time in ten, on a random open cell above the water; two seeded draws (cell, then tier); two tiles at the start | A low, steady pressure; one RNG state in the game state keeps replay exact |
| D6 | Submerged rows are frozen as whole rows: empty submerged cells are walls too and take no spawn | "Frozen tiles block sliding" holds even for a column whose lower cell is empty; the dry area is a clean 4, 3 or 2 rows, which the UI can draw as a water line |
| D7 | The tide rises on every 8th legal swipe, absolute cadence (8, 16, 24...), never reset by a recede; at 2 rows it stays | Easy to show as a countdown (`swipesUntilRise`) and to replay |
| D8 | A swipe that creates a tier >= 6 tile recedes the tide by one row at most, however many big merges it has; with no water nothing happens | One row per swipe matches the rise rate and keeps recede a reward, not a reset |
| D9 | Order in one swipe: slide and merge, score, recede, rise, spawn. Recede and rise on the same swipe therefore cancel | Deterministic and testable; the spawn can use cells that just thawed and never lands in water that has just risen |
| D10 | Thaw order: the highest submerged row first, the bottom row last; thawed tiles move from the next swipe | Mirror image of the rise (the bottom row freezes first, so it thaws last) |
| D11 | If rising water leaves no open dry cell, no tile spawns that swipe (and no RNG is drawn). Game over is then decided by merges alone | A forced spawn would have no legal place; this is part of the tide pressure |
| D12 | Frozen tiles never count for legality or game over: a board whose dry rows are locked is over even if frozen tiles could slide or merge | Matches "frozen tiles cannot move or merge" |
| D13 | Move = direction number 0 up, 1 right, 2 down, 3 left; encoded one character per swipe through the contract's `encodeInts`; values >= 4 are rejected by `decodeMoves` | Smallest possible daily payload (a 20 000 swipe game is 20 000 characters, the contract maximum) |
| D14 | The game ends at 20 000 swipes (the contract's `MAX_MOVES_PER_GAME`) | A replay can never be refused as too long for a game the core still accepts |
| D15 | `isWon` at tier 10 (value 1024) is a milestone only; the run is endless | Daily leaderboard ranks by score, a win must not stop a run |
| D16 | Save version 2 with `bestScore`, `bestTier`, `gamesPlayed`, `totalSwipes`, `daily` (60 most recent days) and `run` (seed plus encoded swipes, resumed by replay); `MIGRATIONS[1]` upgrades the scaffold save `{ best }`; newer versions are rejected; an unreplayable `run` is dropped instead of failing the whole save | Cloud sync must not lose a good save over one broken run; saving a run as its swipes avoids a second state format |
| D17 | The core uses the contract's pure RNG (`rngFrom`, `rngInt`) with the generator state inside `State`, not the chess-core RNG | The contract's generator is already the shared, tested one |
| D18 | Undo is not part of the core; the app keeps earlier states and omits undone swipes from the move list (daily mode offers no undo) | Replay stays a plain list of legal swipes |
| D19 | Balance is measured, not tuned: a lookahead bot lasts a median of about 70 swipes and usually reaches tier 6. Constants are exported for G2 and G3 playtests to adjust | See product.md. Any change is a new entry here |
| D20 | Three store names proposed in `open-questions.md` (Q1) | Owner confirms at the approval gate; working name stays in `brand.ts` |
