---
epic: 25-web-chess
task: 02-content-and-validators
status: in-progress
commit_scope: chess
depends_on: [01]
estimate: XL
owner: agent
---

# 60 puzzles, opening books, daily generator and validators

## Goal

Ship the complete v1 content as typed data in `chess-core`: 60 puzzles (4 chapters of 15, exactly the
titles, themes, sides, objectives and bands in `content-plan.md` section 3), the 20 opening-book lines
and the book trie, the deterministic daily generator `ch-daily-1` with its 4 board symmetries and the
30-day archive, plus the validators and tests that prove every puzzle and every daily variant.

## Context / Decisions

Read first: `content-plan.md` sections 1, 3, 5 (proof rules, puzzle list, daily rules), `product.md`
puzzle section, `decisions-log.md` (D12 to D16). Key facts:

- Puzzle data shape: `{ id, chapter, index, title, theme, band, fen, side, objective, solution,
  alternates? }`. Objectives: `mate-in-n`, `win-material-in-n` (with `minGain`), `promote-in-n`,
  `stalemate-in-n`, `draw-in-n`. `n` counts the solver's own moves.
- Every FEN has castling `-`, is legal, not terminal and the side to move equals `side`.
- The titles in `content-plan.md` are the contract. A position that cannot be proven within its
  horizon is replaced by another of the same theme, band and slot, and the swap is logged in
  `decisions-log.md`. No third-party puzzle dataset is used; all positions are authored.
- Puzzle checking in the app is objective-based (task 04 uses `checkPuzzleMove` and `puzzleReply` from
  here): a solver move is accepted when the objective is still forced afterwards, and the opponent
  reply is the defence that delays the objective longest (ties by lowest move order, deterministic).
- Book data: exactly the 20 lines W1 to W8 and B1 to B12 of `content-plan.md` (all verified legal when
  the plan was written), the persona repertoires and `Book plies`.
- Daily: generator version string `ch-daily-1`; day number is days since 2024-01-01 computed from the
  local calendar date (year, month, day) without `Date.now`; the date is always an argument.
- Core purity from task 01 still applies (no clock, no `Math.random`).

## Implementation Checklist

- [x] `src/content/types.ts`: `Puzzle`, `Objective`, `Chapter`, `PuzzleVariant`.
- [x] `src/content/chapters.ts`: the four chapter records (names, blurbs, unlock stars 0 / 24 / 60 / 105) from `economy.md`.
- [x] `src/content/puzzles-1.ts` to `puzzles-4.ts`: the 15 puzzles of each chapter, ids `c1-01` to `c4-15`, titles and themes exactly as in the plan; one file per chapter keeps each file under 300 lines.
- [x] `src/content/books.ts`: the 20 SAN lines, `PERSONA_BOOKS` repertoires, `buildBook(lines)` producing the move tree used by `ai/book.ts`.
- [x] `src/content/prove.ts`: `proveObjective(puzzle)` using the task 01 search with a dedicated exhaustive mode (full-width minimax within the horizon, deterministic, node-capped at 5,000,000 per puzzle); returns `{ proven, forcedFirstMoves, line, nodes }`.
- [x] `src/content/check.ts`: `checkPuzzleMove(puzzle, position, move)` (accepted, wrong, solved) and `puzzleReply(puzzle, position)` as described in Context.
- [x] `src/content/symmetry.ts`: `mirrorFiles`, `swapColours`, `both` applied to a FEN and to a move; round-trip tests.
- [x] `src/daily.ts`: `dailyPuzzle(date)` returning `{ puzzleId, symmetry, chapter, fen, side, objective }`, `archiveDates(today)` (30 previous dates), `dayNumber(date)`, `weekdayChapter`, the shuffle (FNV-1a seeded mulberry32 Fisher-Yates, boundary swap) as in `content-plan.md` section 5.
- [x] `scripts/prove-content.ts` (run with `bun run prove` in `chess-core`): proves all 60 puzzles and prints a table of nodes and forced first moves; `--verify` exits non-zero on any failure; `package.json` scripts `prove` and `verify` (editing the package scripts is allowed here, no dependency changes).
- [x] Tests in `test/` as listed in Acceptance Criteria; update the knowledge base only if a title, objective or number changed (same commit).

## Files Touched

- `apps-games/chess-core/src/content/{types,chapters,puzzles-1,puzzles-2,puzzles-3,puzzles-4,books,prove,check,symmetry}.ts`
- `apps-games/chess-core/src/daily.ts`, `src/index.ts` (exports)
- `apps-games/chess-core/scripts/prove-content.ts`, `apps-games/chess-core/package.json` (scripts only)
- `apps-games/chess-core/test/{puzzles,prove,check,symmetry,books,daily,content-plan-sync,architecture}.test.ts`
- `.agents/games/chess/content-plan.md`, `decisions-log.md` only for logged substitutions
- `.agents/resources/2026-12-10/web-games/chess/02/README.md` (proof table)

## Acceptance Criteria

- [x] Exactly 60 puzzles, 15 per chapter, ids `c1-01` to `c4-15`; titles, sides, bands, objectives and min gains equal the tables in `content-plan.md` (`content-plan-sync.test.ts` parses the markdown tables and compares, including the 20 book lines).
- [x] Every puzzle FEN is legal, has no castling rights, is not terminal and has the stated side to move; ids and FENs are unique.
- [x] Every puzzle is proven: `proveObjective` returns `proven: true` for all 60, mate puzzles have a unique first move, the authored `solution` is legal and is one of the forced lines, and `alternates` lists every other objective-keeping first move found.
- [x] Chapter 1 puzzles are `mate-in-1`, chapter 3 `mate-in-2`; chapter 2 gains are at least the stated `minGain`; chapter 4 objectives equal the plan (horizon at most 6 solver moves); bands are non-decreasing within each chapter with three puzzles per band.
- [x] `checkPuzzleMove`: accepts the authored move, accepts a valid alternate, rejects a move that loses the objective, never accepts an illegal move; `puzzleReply` is deterministic and legal; a full automated playthrough solves all 60 puzzles.
- [x] Symmetries: mirror and colour swap are involutions; every one of the 240 variants is legal and re-proven by `proveObjective` (at least the mirror and colour-swap variants of each puzzle, all 240 in the slow test).
- [x] Opening books: all 20 lines replay legally from the start position; the trie answers every prefix; persona repertoires are as in the plan; `Book plies` is respected; book moves are always legal in the position.
- [x] Daily: `dailyPuzzle` is a pure function of the date; the weekday to chapter mapping holds for 365 consecutive dates from two different starts (including 2028-02-29 and a month end); every day returns a proven variant; no variant repeats within a 30-week cycle for any chapter (chapter 1 within 60 weeks), where a cycle is one shuffled pass over the 60 variants and the boundary swap stops an immediate repeat across cycles (clarified in D33); two calls return identical results; `archiveDates` returns 30 dates, yesterday back to 30 days ago.
- [x] Core purity and size limits hold (no forbidden tokens in `src`, files at most 300 lines, no `any`).
- [x] All verification commands below pass, and `bun run --cwd apps-games/chess-core verify` exits 0.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

```
bun run --cwd apps-games/chess-core verify
```

## Out of Scope

Progression, stars, ratings, saves (task 03), any UI, audio, art or Capacitor work, extra puzzles beyond the 60, user-authored puzzles, changes to `apps-games/web-kit`.

## Commit message

`feat(chess): 60 proven puzzles, opening books and daily generator [25-web-chess/02]`
