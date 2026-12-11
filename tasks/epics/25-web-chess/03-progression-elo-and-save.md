---
epic: 25-web-chess
task: 03-progression-elo-and-save
status: in-progress
commit_scope: chess
depends_on: [01, 02]
estimate: L
owner: agent
---

# Progression, local ELO, daily mode, PGN history and versioned save

## Goal

Implement all progression logic as pure, headless TypeScript in `chess-core` and the app-side save
layer: puzzle stars and chapter unlocks, cosmetic unlocks, the local Elo rating, per-difficulty
statistics, the daily and archive flow with streak, freeze and medallions, the last-30 PGN history, and
one versioned save (schema 1) with migrations and corrupt-data recovery, persisted through the kit save
helper. No UI yet (task 04).

## Context / Decisions

Read first: `.agents/games/chess/economy.md` (every number), `product.md` (modes, progress and save),
`decisions-log.md` (D7 to D11, D16 to D19). Key facts:

- There is no currency. Stars: 0 hints = 3, 1 = 2, 2 or more (or Show solution) = 1, best per puzzle.
  Unlocks at 0 / 24 / 60 / 105 total stars of 180. Themes at 0 / 12 / 36 / 72 (board) and
  0 / 24 / 48 / 96 (pieces). Daily and archive solves never add to the total stars.
- Elo: start 800, K 32 for the first 20 rated games then 20, floor 100, integer rounding half away from
  zero, opponents 600 / 1000 / 1350 / 1700 / 2000. Rated = vs AI, no hint, no takeback.
- Streak: freeze 1 per ISO week (Monday start, cap 1), auto-spent on exactly one missed day; two or more
  missed days reset to 0; archive solves never change the streak; medallions at 3 / 7 / 14 / 30 / 60 / 100.
- Core logic lives in `chess-core/src/progress/` and takes dates and results as arguments (no clock).
  Persistence is in the app (`apps-games/chess/src/save/`) on top of the kit save helper (read the
  kit's `save` module and `.agents/games/web-games-kit/` first); the app injects `today` from the kit
  clock or `new Date()` in one place only (`src/services`).
- Save key `chess.save`, schema version 1, registry namespace `games.chess`. The save holds settings,
  rating, stats, puzzle results, daily and archive results, streak state, unlocks and selected
  themes, the game in progress (initial FEN, SAN list, options, hints, takebacks, AI seed), the last 30
  finished games as PGN, and the onboarding flag.

## Implementation Checklist

- [x] `chess-core/src/progress/stars.ts`: `starsFor(hints)`, `totalStars(results)`, `chapterUnlocked`, `unlockedThemes`, `nextUnlock`.
- [x] `chess-core/src/progress/rating.ts`: `expectedScore`, `applyResult(rating, games, opponent, score)`, `isRated(options)`, K schedule, floor, peak tracking.
- [x] `chess-core/src/progress/stats.ts`: record a finished game (per difficulty win/draw/loss, longest game, fastest win) and a puzzle result (best time, stars, attempts).
- [x] `chess-core/src/progress/streak.ts` and `daily.ts` additions: `recordDaily(state, date)`, `recordArchive`, freeze accrual by ISO week, medallion award once per tier, backwards clock safety (never lowers a streak, never re-awards).
- [x] `chess-core/src/progress/history.ts`: `addFinishedGame(history, game)` capped at 30 (oldest dropped), PGN stored with result, date, opponent, move count.
- [x] `chess-core/src/progress/share.ts`: daily share text exactly as in `product.md` (no spoiler, no URL), PGN share text.
- [x] `apps-games/chess/src/save/schema.ts`: the typed save v1, defaults, `validateSave` that coerces or drops invalid fields; `migrations.ts` with a v0 to v1 migration fixture (an old shape without history or medallions) and a loop that rejects unknown future versions safely (keeps a backup key).
- [x] `apps-games/chess/src/save/store.ts`: load, debounced autosave, `reset` (two-step confirm is a UI concern), quota and parse error handling that falls back to defaults without throwing.
- [x] `apps-games/chess/src/state/` selectors that combine core progress and the save (`useProgress` equivalents as plain functions plus a small signal store), no screens.
- [x] Tests as in Acceptance Criteria; economy constants in code (`economy.ts`) are asserted against `economy.md` by `test/economy-sync.test.ts` (parses the tables).

## Files Touched

- `apps-games/chess-core/src/progress/{stars,rating,stats,streak,history,share}.ts`, `src/economy.ts`, `src/index.ts`
- `apps-games/chess-core/test/{stars,rating,stats,streak,history,share,economy-sync}.test.ts`
- `apps-games/chess/src/save/{schema,migrations,store}.ts`, `apps-games/chess/src/state/*`, `apps-games/chess/src/services/*`
- `apps-games/chess/test/{save,migrations,store,state}.test.ts`
- `.agents/games/chess/economy.md`, `decisions-log.md` only if a number changed (same commit)
- `.agents/resources/2026-12-10/web-games/chess/03/README.md`

## Acceptance Criteria

- [x] Stars: all three star outcomes, best-of semantics, `Show solution` counts as 2 or more hints, total of 180 when every puzzle is 3 stars, thresholds 24 / 60 / 105 unlock exactly at the value and not one below, chapters stay unlocked once reached, cosmetics unlock at the table values.
- [x] Rating: table-driven tests for expected score and updates (equal ratings win +16 at K 32, draw 0, loss -16; a rated loss at the floor stays 100); K switches after exactly 20 rated games; casual games (hint, takeback, pass-and-play) never change the rating; resign is a loss; rounding half away from zero; peak tracked.
- [x] Stats: per-difficulty counters, longest game, fastest win, puzzle best time and attempts; 200 random game results never produce negative or inconsistent totals.
- [x] Streak: consecutive days, one missed day with a freeze keeps the streak and spends the freeze, one missed day without a freeze resets, two missed days reset, a new ISO week grants one freeze (cap 1), archive solves never change the streak, medallions awarded once at 3 / 7 / 14 / 30 / 60 / 100, a backwards clock never lowers or re-awards, a 400-day simulation with random misses keeps every invariant.
- [x] History: 31 finished games keep 30 and drop the oldest; stored PGN re-imports to the same move list.
- [x] Share: daily text matches the format in `product.md` for stars 1 to 3, contains no solution and no URL.
- [x] Save: defaults on first run, round trip, autosave debounce (fake timers), v0 fixture migrates to v1 without data loss, an unknown future version falls back safely and keeps a backup, corrupt JSON and wrong types fall back to defaults field by field, quota errors do not throw, reset restores defaults.
- [x] `economy-sync.test.ts` fails if `economy.md` and the constants disagree on any unlock, K, floor, start rating, medallion or cosmetic threshold.
- [x] Core purity and size limits hold; all verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Screens, navigation, tokens, fonts (task 04), audio, haptics, onboarding (task 05), art (task 06), Capacitor (task 07), accounts, cloud save, any network call, store submission.

## Commit message

`feat(chess): progression, local Elo, daily streak, history and versioned save [25-web-chess/03]`
