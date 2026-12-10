# Task 03 evidence: progression, local Elo, daily streak, history and versioned save

Headless only: no browser, device or screenshot was used. All checks are Vitest (core runs in node, the app in
happy-dom), `tsc`, `vite build` and Biome.

## What was built

| Area | Files |
|---|---|
| Economy constants | `apps-games/chess-core/src/economy.ts` |
| Pure progress logic | `apps-games/chess-core/src/progress/{stars,rating,stats,streak,daily,history,share}.ts` |
| Save schema, validation, defaults | `apps-games/chess/src/save/{types,defaults,fields,sections,game-sections,schema}.ts` |
| Migrations (v0 to v1, future versions) | `apps-games/chess/src/save/migrations.ts` |
| Store (load, debounced autosave, reset, quota safety) | `apps-games/chess/src/save/store.ts` |
| Selectors, actions, signal store | `apps-games/chess/src/state/` |
| Clock and kit settings bridge | `apps-games/chess/src/services/` |

## Test files and what they prove

| File | Covers |
|---|---|
| `chess-core/test/stars.test.ts` | 3 / 2 / 1 stars, Show solution, best-of, 180 total, unlocks at 12 / 24 / 36 / 48 / 60 / 72 / 96 / 105 exactly and not one below, `nextUnlock` |
| `chess-core/test/rating.test.ts` | table-driven Elo updates (equal win +16, draw 0, loss -16), K 32 to 20 after exactly 20 rated games, floor 100, half-away-from-zero rounding, peak, `isRated` |
| `chess-core/test/stats.test.ts` | per-difficulty counters, longest game, fastest win, puzzle attempts and best time, 200 random results keep totals consistent |
| `chess-core/test/streak.test.ts` | consecutive days, freeze spend, one and two missed days, ISO week refill with cap 1, archive never changes the streak, medallions once each, backwards clock, 400-day random simulation |
| `chess-core/test/progress-daily.test.ts` | daily versus archive classification, best-of results, stars never added to the campaign total |
| `chess-core/test/history.test.ts` | 31 games keep 30, newest first, PGN re-imports to the same SAN list for eight random games |
| `chess-core/test/share.test.ts` | exact daily text for 1 to 3 stars, no URL and no move text for 60 different dates |
| `chess-core/test/economy-sync.test.ts` | parses `economy.md` tables and compares every unlock, K, floor, start rating, opponent rating, medallion and cosmetic threshold with the code |
| `chess/test/save/schema.test.ts`, `game-sections.test.ts` | defaults, round trip, field-by-field coercion, locked theme fallback, game and history replay validation |
| `chess/test/save/migrations.test.ts` | v0 fixture migrates without data loss, bare preview object, unmigratable v0, unknown future version keeps `chess.save.corrupt`, corrupt JSON |
| `chess/test/save/store.test.ts` | debounce with fake timers, flush, listeners, quota errors never throw and retry, read failure, reset |
| `chess/test/state/*.test.ts` | finishing games (rated, casual, pass, resign, draw), puzzles with unlocks, daily and archive, selectors, signal store |
| `chess/test/services/services.test.ts` | local-date clock, `new Date` only in services, 300-line limit, start, restore and reset, kit settings bridge |

## Verification results

| Command | Result |
|---|---|
| `bun run --filter '@web-games/chess*' typecheck` | pass (both packages) |
| `bun run --filter '@web-games/chess*' test` | pass: chess-core 34 files, 931 tests (includes the slow ladder, about 400 s); chess 9 files, 90 tests |
| `bun run --filter '@web-games/chess' build` | pass (vite build) |
| `bunx biome check apps-games/chess apps-games/chess-core` | pass, 108 files, no fixes |

Pre-existing failures: none found. No source file exceeds 300 lines.
