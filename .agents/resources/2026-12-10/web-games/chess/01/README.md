# Task 01 evidence: FIDE rules engine, notation and local AI

Package `apps-games/chess-core` (version 0.1.0). Headless only: no browser, device or screenshot was used.

## Perft (standard suite, verified by `test/perft.test.ts`)

| Position | Depth 1 | Depth 2 | Depth 3 | Depth 4 |
|---|---|---|---|---|
| Start | 20 | 400 | 8,902 | 197,281 |
| Kiwipete | 48 | 2,039 | 97,862 | 4,085,603 (slow test) |
| Position 3 | 14 | 191 | 2,812 | 43,238 |
| Position 4 | 6 | 264 | 9,467 | 422,333 |
| Position 5 | 44 | 1,486 | 62,379 | 2,103,487 |
| Position 6 | 46 | 2,079 | 89,890 | not required |

All counts match the published reference values exactly. Start position depth 4 runs in well under the 5 s guard.

## Self-play ladder (`test/ladder-1..4.test.ts`, slow)

Each stronger tier plays the tier below in 20 games (10 openings of 4 plies, both colours), deterministic
seeds, 160 ply cap with a 300 cp material adjudication. Score = (wins + draws / 2) / games for the stronger tier.

| Stronger | Weaker | Result (W / D / L) | Score | Required |
|---|---|---|---|---|
| Odette (Club) | Pip (Novice) | +20 =0 -0 | 100.0% | 60% |
| Ravi (Tactician) | Odette (Club) | +19 =1 -0 | 97.5% | 60% |
| Ingrid (Candidate) | Ravi (Tactician) | +17 =3 -0 | 92.5% | 60% |
| Cordelia (Master) | Ingrid (Candidate) | +18 =1 -1 | 92.5% | 60% |

No tier needed re-tuning: the persona parameters are exactly the `content-plan.md` section 4 table.
Wall time per pair on the build machine (Node 22, one worker each): 1 s, 18 s, 96 s, 399 s.

## Test inventory

| File | Covers |
|---|---|
| `fen.test.ts` | 36 round trips, 37 malformed strings with typed error codes |
| `rules.test.ts` | legal-move table and SAN legality table (more than 60 rows in total, asserted), castling and en passant over time |
| `status.test.ts` | mates, 6 stalemates, insufficient material, threefold (castling rights, en passant file), 50-move rule |
| `san.test.ts` | round trip of every legal move in 40 positions, disambiguation, suffixes, tolerant parsing, typed errors |
| `pgn.test.ts` | 10 export/import games, comments, NAGs, variations, malformed input |
| `game.test.ts` | undo/redo, exact FEN and hash restore, repetition across undo, every result |
| `eval.test.ts`, `search.test.ts`, `personas.test.ts` | evaluation, mate in 1 (10) and mate in 2 (5) fixtures, 2,000 random positions, determinism, node budget, quiescence, persona table, noise and margin, opening book, hints |
| `architecture.test.ts` | forbidden tokens, 300-line limit, no `any`, no comments, no runtime dependency in `src` |

Set `CHESS_FAST=1` to skip the slow tests (Kiwipete depth 4, Master time guard, the ladder).
