---
epic: 25-web-chess
task: 01-core-rules-and-ai
status: in-progress
commit_scope: chess
depends_on: []
estimate: XL
owner: agent
---

# Core FIDE chess rules engine and local AI (headless, in chess-core)

## Goal

Implement every rule of chess and the local AI as pure, deterministic, DOM-free TypeScript in
`apps-games/chess-core`: position model, legal move generation, make and unmake, castling, en passant,
promotion, check, checkmate, stalemate, threefold repetition, the 50-move rule, insufficient material,
SAN, FEN, PGN, game history with undo, and the five-tier AI with move hints. Exhaustive tests (perft,
rules tables, notation round trips, search sanity and a self-play ladder) prove it. No UI, no content,
no progression yet (tasks 02 to 04).

## Context / Decisions

Read first: `.agents/games/chess/product.md` (rules, modes), `content-plan.md` section 4 (persona
parameters and opening-book format), `decisions-log.md` (D2 to D8). Key facts:

- The core is imported by the app and by Node scripts: no `window`, `document`, `Date.now`,
  `performance.now`, `Math.random`, `localStorage` anywhere in `src`. `lib` is ES2022 only. The search is
  bounded by a **node budget**, never a clock; randomness is a seeded PRNG passed in.
- No dependency on `@web-games/kit` and no chess library; the package declares no runtime dependency.
- Performance guards are generous so CI is stable: perft depth 4 of the start position under 5 s, and
  a Master search of the start position within its node budget under 10 s.
- Squares are 0 to 63 (a1 = 0, h8 = 63); the position keeps a 64-entry mailbox, castling-rights bits,
  en passant square, halfmove clock, fullmove number and a Zobrist hash maintained incrementally.
- Public API (re-exported from `src/index.ts`, keep `GAME_ID` and `version`, bump `version` to
  `0.1.0` and update `test/smoke.test.ts`): `createPosition`, `parseFen`, `toFen`, `legalMoves`,
  `makeMove`, `unmakeMove`, `isCheck`, `gameStatus`, `toSan`, `parseSan`, `createGame` (history, undo,
  repetition), `exportPgn`, `importPgn`, `PERSONAS`, `chooseMove`, `hintMove`.
- Persona parameters are exactly the table in `content-plan.md` section 4; the evaluation is material
  (P 100, N 320, B 330, R 500, Q 900) plus piece-square tables, plus mobility and king safety for the
  Master only.

## Implementation Checklist

- [x] `src/types.ts`: `Color`, `PieceType`, `Piece`, `Square`, `Move` (from, to, promotion, flags: capture, double push, en passant, castle), `Position`, `GameStatus`; `squareName`, `parseSquare`.
- [x] `src/zobrist.ts` and `src/rng.ts`: seeded `mulberry32`, `fnv1a`, fixed Zobrist keys derived from a constant seed (no `Math.random`).
- [x] `src/fen.ts`: `parseFen` and `toFen` with full validation (six fields, one king each, no pawns on ranks 1 and 8, side not to move not in check, castling rights consistent with king and rook placement, en passant square plausible); typed error result, never throws.
- [x] `src/attacks.ts` and `src/movegen.ts`: attack detection, pseudo-legal and legal generation for all pieces, castling rules (not through or out of check), en passant (including the horizontal pin edge case), promotion to Q, R, B, N, a fast `legalMoves(position)` and a capture-only generator for quiescence.
- [x] `src/position.ts`: `makeMove` returning undo info, `unmakeMove`, castling-rights updates, halfmove clock, hash update.
- [x] `src/status.ts`: `gameStatus` returning `playing`, `check`, `checkmate`, `stalemate` and draw reasons `threefold`, `fifty-move`, `insufficient-material`; `insufficientMaterial` covering K v K, K+B v K, K+N v K, K+B v K+B same-colour bishops.
- [x] `src/san.ts`: `toSan` with disambiguation by file, rank or square, `+`, `#`, `O-O`, `O-O-O`, `=Q`; `parseSan` tolerant of `x`, `+`, `#`, `!`/`?`, `0-0`, and missing disambiguation when unambiguous.
- [x] `src/game.ts`: `createGame(fen?)` with `play`, `undo`, `redo`, `history`, repetition counts by hash plus placement check, automatic draw detection, `result`; `src/pgn.ts`: `exportPgn` (seven tag roster, `FEN`/`SetUp` when needed, wrapped move text) and `importPgn` for one game (comments, NAGs and variations skipped, result token read).
- [x] `src/ai/eval.ts` and `src/ai/pst.ts`: material, piece-square tables (opening and endgame king table), Master extras (mobility, king safety, bishop pair, passed pawns).
- [x] `src/ai/search.ts`: negamax alpha-beta with MVV-LVA ordering, killer moves, history heuristic, check extension, iterative deepening, captures-only quiescence, transposition table (Master), node budget that stops the search and returns the best completed iteration; deterministic ties via the seeded PRNG.
- [x] `src/ai/personas.ts`: the five personas with depth, quiescence, extras, root noise, pick-within-margin, node budget and book plies; `chooseMove(position, persona, seed, book?)` applies noise and pick-within-margin with the PRNG; `hintMove(position)` returns the Candidate-depth best move and a short reason string.
- [x] `src/ai/book.ts`: the book as a move tree built from SAN lines (data arrives in task 02; this task ships the loader, the lookup and a 3-line fixture), respecting `Book plies`.
- [x] Tests in `test/` (Vitest, no DOM, helpers in `test/helpers/`): see Acceptance Criteria.
- [x] `test/architecture.test.ts` scanning `src` for the forbidden tokens; update `test/smoke.test.ts` for the new version.

## Files Touched

- `apps-games/chess-core/src/{types,zobrist,rng,fen,attacks,movegen,position,status,san,game,pgn,index}.ts`
- `apps-games/chess-core/src/ai/{eval,pst,search,personas,book}.ts`
- `apps-games/chess-core/test/{fen,movegen,perft,rules,status,san,pgn,game,eval,search,personas,ladder,architecture,smoke}.test.ts` and `test/helpers/*`
- `.agents/games/chess/*` only if a rule or parameter changed (same commit)
- `.agents/resources/2026-12-10/web-games/chess/01/README.md` (perft table, ladder scores)

## Acceptance Criteria

- [x] Perft matches the standard suite exactly: start position depths 1 to 4 (20, 400, 8902, 197281); Kiwipete depths 1 to 3 (48, 2039, 97862) and depth 4 (4085603) in a test marked slow; positions 3 to 6 of the standard suite to depth 3 (14/191/2812, 6/264/9467, 44/1486/62379, 46/2079/89890) and positions 3, 4, 5 to depth 4 (43238, 422333, 2103487).
- [x] `rules` table tests, at least 60 cases: each piece's moves on an empty board; pawn single and double push, blocked push, capture, promotion to all four pieces, en passant legal and illegal (the pawn pinned on the rank, the capturing pawn pinned on a diagonal, the right only for one move); castling allowed, blocked by a piece, blocked by attacked transit square, blocked while in check, lost after a king or rook move, lost after the rook is captured; pins, double check (only king moves), check evasions by capture, block and king move.
- [x] `status` tests: fool's mate, scholar's mate, back-rank mate, stalemate fixtures (at least 5, including a king and pawn stalemate), K v K, K+B v K, K+N v K, K+B v K+B same colour (draw) and opposite colour (not a draw), K+N+N v K (not an automatic draw), threefold repetition detected only on the third occurrence and only with equal castling rights and en passant file, the 50-move rule at exactly 100 half-moves (mate on that move still wins).
- [x] `fen` tests: round trip of 30 positions; at least 20 malformed strings (field count, bad rank sums, no king, two kings, pawn on rank 1, side not to move in check, bad en passant square, bad counters) produce typed errors.
- [x] `san` tests: round trip over every legal move of 25 positions (`parseSan(toSan(m)) === m`); disambiguation by file, rank and square; check and mate suffixes; castling and promotion with capture; `parseSan` rejects illegal and ambiguous moves with typed errors.
- [x] `pgn` tests: export then import reproduces the move list and result for 10 full games (including a promotion, castling, en passant and a mate); import ignores comments, NAGs and variations; malformed PGN returns a typed error.
- [x] `game` tests: undo and redo order, undo through a castle, en passant and promotion restores the exact FEN and hash, history length, repetition counting across undo, results for every end condition.
- [x] Search tests: finds mate in 1 for 10 fixtures at every tier of depth >= 2, finds mate in 2 at depth >= 4 on 5 fixtures, never plays an illegal move over 2,000 random positions, returns the same move for the same position, persona and seed, honours the node budget (nodes searched never exceed the budget by more than one node per ply), and quiescence avoids a one-move horizon blunder fixture.
- [x] Persona tests: parameters equal the table in `content-plan.md`; root noise and pick-within-margin change the Pip move across seeds but never pick a move more than the margin worse than the best; Cordelia has no noise.
- [x] Ladder test (marked slow, deterministic seeds): each tier beats the tier below in at least 60% of 20 games (10 per colour), played from varied start positions after a short book; the measured scores are printed once and recorded in the evidence README and `decisions-log.md`. If a tier cannot meet 60%, tune that tier's noise or budget (never the rules) and log the change.
- [x] Core purity: `test/architecture.test.ts` passes (no forbidden tokens in `src`); no file in `src` exceeds 300 lines; no `any`.
- [x] All verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Opening-book data and the daily generator (task 02), puzzles (task 02), ratings, stars, saves (task 03), any UI, audio, art or Capacitor work, changes to `apps-games/web-kit`, clocks, and endgame tablebases.

## Commit message

`feat(chess): FIDE rules engine, notation and local AI [25-web-chess/01]`
