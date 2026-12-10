# Task 02 evidence: 60 puzzles, opening books, daily generator and validators

Package `apps-games/chess-core`. Headless only: no browser, device or screenshot was used. Every row below is the
output of `bun run --cwd apps-games/chess-core prove` (the exhaustive AND-OR prover, node cap 5,000,000 per puzzle).
Times vary by machine; the node counts are deterministic.

| Puzzle | Objective | Nodes | Proven | Forced first move |
|---|---|---|---|---|
| c1-01 | mate-in-1 | 20 | yes | Rxd8# |
| c1-02 | mate-in-1 | 43 | yes | Qxf7# |
| c1-03 | mate-in-1 | 30 | yes | Qh4# |
| c1-04 | mate-in-1 | 36 | yes | Rb1# |
| c1-05 | mate-in-1 | 28 | yes | Qg7# |
| c1-06 | mate-in-1 | 29 | yes | Rd1# |
| c1-07 | mate-in-1 | 17 | yes | Rh7# |
| c1-08 | mate-in-1 | 24 | yes | Rh2# |
| c1-09 | mate-in-1 | 24 | yes | Qe6# |
| c1-10 | mate-in-1 | 11 | yes | Nf2# |
| c1-11 | mate-in-1 | 21 | yes | Ng6# |
| c1-12 | mate-in-1 | 27 | yes | Rf1# |
| c1-13 | mate-in-1 | 24 | yes | axb8=Q# |
| c1-14 | mate-in-1 | 5 | yes | axb3# |
| c1-15 | mate-in-1 | 17 | yes | g8=N# |
| c2-01 | win-material-in-2 (300) | 107 | yes | b6 |
| c2-02 | win-material-in-2 (500) | 307 | yes | Nf2+ |
| c2-03 | win-material-in-2 (300) | 203 | yes | Bc3 |
| c2-04 | win-material-in-2 (300) | 662 | yes | b5 |
| c2-05 | win-material-in-2 (800) | 279 | yes | Bh6+ |
| c2-06 | win-material-in-2 (800) | 162 | yes | Nf6+ |
| c2-07 | win-material-in-2 (500) | 1,851 | yes | Qc6+ |
| c2-08 | win-material-in-2 (600) | 1,938 | yes | exf5+ |
| c2-09 | win-material-in-2 (300) | 2,795 | yes | c4 |
| c2-10 | win-material-in-2 (800) | 642 | yes | Ne3+ |
| c2-11 | win-material-in-2 (300) | 866 | yes | Bxh2+ |
| c2-12 | win-material-in-2 (500) | 2,367 | yes | Nc4+ |
| c2-13 | win-material-in-2 (500) | 3,274 | yes | Bd5+ |
| c2-14 | win-material-in-2 (300) | 1,653 | yes | Bg6 |
| c2-15 | win-material-in-2 (300) | 4,317 | yes | Qh5+ |
| c3-01 | mate-in-2 | 1,434 | yes | Qxb5+ |
| c3-02 | mate-in-2 | 2,422 | yes | Bc1 |
| c3-03 | mate-in-2 | 1,445 | yes | Rb6 |
| c3-04 | mate-in-2 | 1,277 | yes | Rg2+ |
| c3-05 | mate-in-2 | 353 | yes | Bxb3 |
| c3-06 | mate-in-2 | 204 | yes | Bf7 |
| c3-07 | mate-in-2 | 1,854 | yes | Ra8+ |
| c3-08 | mate-in-2 | 1,020 | yes | Qh1+ |
| c3-09 | mate-in-2 | 435 | yes | gxh6 |
| c3-10 | mate-in-2 | 933 | yes | Rhf5 |
| c3-11 | mate-in-2 | 326 | yes | Qa6+ |
| c3-12 | mate-in-2 | 372 | yes | f2 |
| c3-13 | mate-in-2 | 1,988 | yes | Qf3+ |
| c3-14 | mate-in-2 | 1,783 | yes | Rg5+ |
| c3-15 | mate-in-2 | 998 | yes | Kc3 |
| c4-01 | promote-in-4 | 265 | yes | h5 |
| c4-02 | promote-in-5 | 942 | yes | h4 |
| c4-03 | promote-in-4 | 219 | yes | f5 |
| c4-04 | promote-in-5 | 23,940 | yes | Rb5 |
| c4-05 | promote-in-4 | 460 | yes | b6 |
| c4-06 | win-material-in-4 (400) | 39,906 | yes | b1=Q+ |
| c4-07 | promote-in-4 | 3,629 | yes | Ra4+ |
| c4-08 | promote-in-5 | 2,960 | yes | Ke4 |
| c4-09 | draw-in-3 | 1,545 | yes | Qc6+ |
| c4-10 | draw-in-3 | 2,571 | yes | Rc2+ |
| c4-11 | draw-in-4 | 266,624 | yes | Qc8+ |
| c4-12 | mate-in-2 | 139 | yes | dxc1=R |
| c4-13 | draw-in-4 | 9,343 | yes | Kxd4 |
| c4-14 | draw-in-3 | 612 | yes | Kxd6 |
| c4-15 | win-material-in-4 (100) | 23,628 | yes | Nf5+ |

Totals: `puzzles 60, nodes 415406, problems 0`.

## What the validators enforce

- `bun run --cwd apps-games/chess-core verify` exits 0 only when all 60 puzzles prove, every FEN is legal with castling `-`, not terminal and with the stated side to move, the authored solution is legal and keeps the objective forced, `alternates` equals the other forced first moves, mate puzzles have one first move, and a draw puzzle never starts with the solver ahead in material.
- Mate puzzles are not solvable one move faster; promote puzzles likewise (`test/prove.test.ts`).
- All 240 board variants (60 puzzles x identity, mirror, colour swap, both) re-prove (`test/variants.test.ts`, slow, skipped with `CHESS_FAST=1`; mirror and swap run in fast mode too).
- `test/content-plan-sync.test.ts` parses the tables in `content-plan.md` and compares titles, themes, sides, bands, objectives, min gains, the 20 book lines and the chapter records.
- The daily generator is checked over 365 consecutive dates from 2026-12-10 and from 2028-02-20 (leap day, month ends): weekday chapter map, a proven variant every day, purity, cycle permutations and the boundary rule.

## Daily generator `ch-daily-1`

Day number = days since 2024-01-01 (Monday), computed by civil-calendar arithmetic with no clock. Weekday to chapter: Mon 1, Tue 2, Wed 3, Thu 2, Fri 3, Sat 4, Sun 4. Each chapter has 60 variants (15 puzzles x 4 symmetries); every 60-occurrence cycle is a Fisher-Yates shuffle seeded by `mulberry32(fnv1a("ch-daily-1|<chapter>|<cycle>"))`, with the boundary swap. Clarification D33 in `decisions-log.md`: a variant is unique within each cycle, and the plan sentence "no repeat within 30 weeks" is read that way.

## Position choices that approximate the plan theme

See the end of `decisions-log.md` (task 02 notes): c2-11, c2-14, c3-11, c4-13 and c4-14 prove their objective but illustrate the theme loosely.
