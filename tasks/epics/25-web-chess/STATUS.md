# Epic 25 — Chess (full v1 web game)

Status: in progress (tasks 00 to 04 built; task 05 built, awaiting review; task 06 built, awaiting review; task 07 in progress (built, awaiting review); task 08 built, awaiting review; owner browser QA remains)

## Purpose

Build **Chess** as a full v1 web game on the shared kit (epic 18): offline-first mobile chess with a
complete FIDE rules engine written in pure TypeScript, five calibrated local AI opponents, pass-and-play,
60 curated tactical and endgame puzzles in 4 chapters of 15 (Checkmate in One, Forks and Pins,
Checkmate in Two, Endgames), a deterministic daily puzzle with a streak and a 30-day archive, a local
Elo rating, PGN history, cosmetic board and piece themes unlocked with stars, reviewed art, OFL fonts,
CC0 audio, haptics, onboarding, and Capacitor Android and iOS projects. No store submission, no
monetization, no network.

"Chess" is the public name in v1. Slug `chess`, branch `feat/web-chess`, appId `app.w3dev.chess`.

The full game design lives in the knowledge base `.agents/games/chess/`: start with
[`README.md`](../../../.agents/games/chess/README.md) (quick facts), then `product.md` (exact rules),
`economy.md` (every number), `content-plan.md` (every named content item).

## Decisions (owner, 2026-12-10)

These are final. Do not reopen them.

| # | Decision |
|---|---|
| 1 | Full v1: complete FIDE rules, 5-tier local AI, pass-and-play, 60 puzzles, daily puzzle, local save, reviewed art, custom OFL fonts, CC0 audio, haptics, onboarding, Capacitor Android/iOS projects. No store submission |
| 2 | No monetization and no network calls: offline-first, local save only (Capacitor Preferences on device, `localStorage` on web), versioned with migrations. No ads, IAP, accounts or online multiplayer |
| 3 | QA is browser-only and done by the owner at the end. Agents do no visual QA: no browser, Playwright, screenshots of the app, device, emulator, APK build or JDK install |
| 4 | Stack: TypeScript, Vite, Preact, Vitest (happy-dom), Capacitor 8; DOM/SVG/Canvas 2D; no Babylon, no PixiJS, no external chess library |
| 5 | `apps-games/chess` (app) + `apps-games/chess-core` (pure headless rules, AI, content) + shared `apps-games/web-kit` |
| 6 | Every dependency exact-pinned to match `lantern-loops`; no extra runtime dependency |
| 7 | Portrait, offline-first; the daily puzzle is seeded from the local date and selected on device |
| 8 | Board and Staunton pieces are SVG drawn by code in the art-bible palette; the icon, key art, backdrops, portraits, medallion and feature graphic come from the configured image-generation subagent after a strict art review, with code-drawn placeholders for any slot that is rejected or skipped |
| 9 | Fonts OFL (Fraunces + Inter); audio CC0 only |
| 10 | One branch, worktree and PR per game; the orchestrator creates, reviews and merges the PR |

## Game design decisions (2026-12-10, see `decisions-log.md` for rationale)

| Area | Choice |
|---|---|
| Rules | FIDE; no clocks; automatic draws (threefold, 50-move, stalemate, insufficient material); SAN, FEN, PGN; unlimited takeback |
| AI | Negamax alpha-beta, PSTs, MVV-LVA, quiescence, node budget (no clock), seeded PRNG; Pip 600, Odette 1000, Ravi 1350, Ingrid 1700, Cordelia 2000; 20 opening lines |
| Puzzles | 60 in 4 chapters of 15; objective-based checker; each proven by exhaustive search; no castling rights |
| Stars | 0 hints = 3, 1 = 2, 2 or more = 1; chapters unlock at 0 / 24 / 60 / 105 of 180 |
| Cosmetics | 4 board themes (0 / 12 / 36 / 72 stars), 4 piece sets (0 / 24 / 48 / 96 stars) |
| Rating | Local Elo, start 800, K 32 for 20 games then 20, floor 100; rated = vs AI, no hints, no takebacks |
| Daily | Generator `ch-daily-1`: weekday to chapter (Mon 1, Tue 2, Wed 3, Thu 2, Fri 3, Sat 4, Sun 4), 240 variants, 30-day archive |
| Streak | Freeze 1 per ISO week (cap 1); medallions at 3 / 7 / 14 / 30 / 60 / 100 |
| Budgets | JS <= 300 KB gzip (art, fonts, audio excluded), art <= 8 MB, audio <= 1.5 MB, each woff2 <= 120 KB |
| Fonts | Fraunces (display), Inter (body) |

## Scope fence

Allowed edits for tasks 01 to 08:

- `apps-games/chess/**`
- `apps-games/chess-core/**`
- `.agents/games/chess/**`
- `.agents/resources/2026-12-10/web-games/chess/**`
- `tasks/epics/25-web-chess/**`

Task 00 (scaffold) additionally touched the shared wiring and nothing else: `tasks/STATUS.md`,
`bun.lock`, `knip.json`, `scripts/games/registry-types.ts`, `scripts/games/registry-games.ts`,
`scripts/games/*.test.ts` and `.github/workflows/web-games-ci.yml`.

Read-only for tasks 01 to 08: `apps-games/web-kit` and every other game, `bun.lock`, root
`package.json`, `tasks/STATUS.md`, `scripts/`, `.github/`, `docs-internal/`, City Drive, the Flutter
games, Ludo. Add or change no dependency: the scaffold `package.json` already holds the full v1
dependency set. If a kit bug blocks a task, work around it inside this game and record a kit follow-up
in `.agents/games/chess/open-questions.md`. If a task truly needs an out-of-fence change, stop and
return blocked naming the file and the change.

## Rules that apply to every task

- No visual QA by agents (decision 3): verify headlessly with Vitest (happy-dom), `tsc`, `vite build`
  and Biome. No task requires a browser, a device or a screenshot.
- Core purity: `apps-games/chess-core/src` never mentions `window`, `document`, `Date.now`,
  `performance.now`, `Math.random` or `localStorage` (an architecture test scans for them). Time and
  randomness are injected (node budget instead of a clock, a seeded PRNG).
- TypeScript strict, no `any`, named imports, no source comments unless required. Keep every file at 300
  lines or fewer (the repo pre-commit hook fails at 800).
- Fonts: OFL, bundled woff2 with `OFL.txt`; no rendered text may fall back to a platform font.
- Audio: CC0 only; record the source URL and licence per file; never synthesize audio and call it CC0.
- Throwaway downloads go under `/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/chess/`, never `/tmp`;
  delete them when done.
- Evidence goes under `.agents/resources/2026-12-10/web-games/chess/<task-id>/` with a README.
- The knowledge base `.agents/games/chess/` is updated in the same commit as any decision or number
  change; the README quick facts must match the code constants (tests enforce key numbers).
- Conventional commits `type(chess): summary [25-web-chess/NN]`, no Co-Authored-By or "Generated with"
  lines, never `--no-verify`.

## Execution order

Filename order is execution order. Tasks 01 to 08 are all `owner: agent`; none needs a human, but task
06 can only integrate art that the art inbox delivered and the review accepted, and keeps code-drawn
placeholders for every other slot. The owner does browser QA after task 08.

## Tasks

| ID | Task | Owner | Status |
|---|---|---|---|
| 00 | Scaffold packages, registry, CI, knowledge base and epic task files | agent | [x] |
| 01 | Core FIDE chess rules engine and local AI (headless, in `chess-core`) | agent | [x] |
| 02 | 60 puzzles, opening books, daily generator and validators | agent | [x] |
| 03 | Progression, local ELO, daily mode, PGN history and versioned save | agent | [x] |
| 04 | All screens, SVG board and Staunton pieces, design tokens, fonts and accessibility | agent | [x] |
| 05 | CC0 audio, haptics, motion polish, onboarding and how-to-play | agent | [x] |
| 06 | Integrate reviewed art from the art inbox | agent | [x] |
| 07 | Capacitor Android/iOS projects, icons and splash | agent | [x] |
| 08 | Release readiness, budgets, knowledge base and owner QA checklist | agent | [x] |

## Verification gate (every code task)

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

Pre-existing failures are proven by running the same command in a throwaway worktree of `origin/main`
and recorded as pre-existing.

## Evidence

Research notes, reports, licence records and the owner QA checklist go under
`.agents/resources/2026-12-10/web-games/chess/`.
