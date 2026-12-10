# Chess — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-10 — owner decisions (final, do not reopen)

| # | Decision | Rationale |
|---|---|---|
| O1 | Chess is a **full v1** web game on `@web-games/kit`: complete FIDE rules, 5-tier local AI, pass-and-play, 60 puzzles, daily puzzle, local save, reviewed art, OFL fonts, CC0 audio, haptics, onboarding, Capacitor Android and iOS projects. No store submission | Same bar as the first six web games |
| O2 | No monetization and no network calls: offline-first, local save only, versioned with migrations. No ads, IAP, accounts or online multiplayer | Privacy and scope; nothing to host |
| O3 | QA is browser-only and done by the owner at the end. Agents do no visual QA: no browser, Playwright, screenshots of the app, device, emulator, APK build or JDK install | Owner decision, headless checks only |
| O4 | Stack: TypeScript, Vite, Preact, Vitest (happy-dom), Capacitor 8; DOM/SVG/Canvas 2D; no Babylon, no PixiJS, no external chess library (pure TypeScript engine in `chess-core`) | Control, licence simplicity, small bundle |
| O5 | Packages `apps-games/chess` (`@web-games/chess`) and `apps-games/chess-core` (`@web-games/chess-core`) on the shared `apps-games/web-kit` | Same layout as every web game |
| O6 | Every dependency exact-pinned to match `lantern-loops` and `lantern-loops-core`; no extra runtime dependency | One lockfile story |
| O7 | Portrait, offline-first. The daily puzzle is seeded from the local date and selected on device with no server | No backend |
| O8 | Board and Staunton pieces are crisp SVG drawn by code in the art-bible palette. Icon, key art, backdrops, portraits, medallion and feature graphic come from a configurable image-generation subagent under a strict art review, or tasteful code-drawn placeholders | Legibility at every size; generated art only where it adds warmth |
| O9 | Fonts OFL (Fraunces display + Inter body); audio CC0 only | Licence safety |
| O10 | Own branch `feat/web-chess`, own worktree, a pull request against `main`, never auto-merged | Review gate |

## 2026-12-10 — game design decisions (task 00)

| # | Decision | Rationale |
|---|---|---|
| D1 | Public name is "Chess" (slug `chess`, id `chess`, appId `app.w3dev.chess`); a store-distinctive name or subtitle is an open question for submission time | The brief names it Chess; a generic name needs a differentiator at launch |
| D2 | No clocks in v1 | Calm tone, no pressure, simpler rules (draws are automatic) |
| D3 | Threefold repetition, the 50-move rule, stalemate and insufficient material are declared automatically | No claim step is needed without clocks |
| D4 | The AI is deterministic: negamax alpha-beta with a **node budget**, never a clock, plus a seeded PRNG for noise and ties | Reproducible tests, stable behaviour across devices |
| D5 | Five personas Pip, Odette, Ravi, Ingrid, Cordelia with targets 600 / 1000 / 1350 / 1700 / 2000, described as local display strengths, not official ratings | Honest labelling; the calibration is a self-play ladder |
| D6 | Opening books are 20 short named lines (10 plies each, 12 for the Scotch), shared across personas by depth of use | Variety with a tiny data footprint |
| D7 | Rated game = against the AI, no hint, no takeback. Hints (3 per game) and unlimited takebacks make a game casual | Keeps the rating honest without removing helpful tools |
| D8 | Local Elo starts at 800, K 32 for the first 20 rated games then 20, floor 100 | Fast early movement, stable later |
| D9 | There is no currency or hint token: puzzle hints are free and cost stars (0 hints = 3, 1 = 2, 2 or more = 1) | Simplest honest economy, matches the brief |
| D10 | Chapters unlock at 0 / 24 / 60 / 105 total stars of a possible 180; all puzzles of an open chapter are open | About half of what the previous chapters can give, so chapters never feel gated |
| D11 | Cosmetic board themes (0 / 12 / 36 / 72 stars) and piece sets (0 / 24 / 48 / 96 stars) unlock with total stars | A reason to keep solving; never sold |
| D12 | Puzzle checking is objective-based: any move that keeps the forced objective is accepted | Players find valid alternatives; no frustrating "wrong but also mates" |
| D13 | Puzzle objectives are proven by exhaustive search within a stated horizon; a position that cannot be proven is replaced with another of the same theme and slot, and the swap is recorded here | The list of titles is the contract, positions are implementation |
| D14 | No castling rights in puzzle positions | Makes the daily mirror symmetry always legal |
| D15 | Daily selection: weekday to chapter (Mon 1, Tue 2, Wed 3, Thu 2, Fri 3, Sat 4, Sun 4), 60 variants per chapter (15 puzzles x 4 symmetries) shuffled per cycle with FNV-1a seeded mulberry32, generator `ch-daily-1` | Deterministic, no repeat of a variant within 30 weeks, validated over 365 days |
| D16 | Daily and archive solves never add to the total stars used for unlocks | They replay the 60 puzzles; otherwise stars could be farmed |
| D17 | Streak freeze: 1 per ISO week, cap 1, auto-spent on exactly one missed day; medallions at 3 / 7 / 14 / 30 / 60 / 100 | Same forgiving model as the other web games |
| D18 | History keeps the last 30 finished games as PGN with a replay screen and PGN export | "PGN history" is in the brief; 30 bounds the save size |
| D19 | Save key `chess.save`, schema version 1, namespace `games.chess` (registry); migrations tested from version 1 | Matches the registry namespaces |
| D20 | Registry id is `chess` (a single word, no underscore), appId `app.w3dev.chess`, dev port 4017 | Next free port after 4016 |
| D21 | Budgets: JS <= 300 KB gzip (art, fonts, audio excluded), art <= 8 MB, audio <= 1.5 MB, each woff2 <= 120 KB | Same as the other web games |
| D22 | Portraits are fictional characters, not real players | No likeness or licensing questions |
| D23 | The code-file limit is 300 lines per file in this epic (the repo hook allows 800, the epic keeps files small) | Readable modules |

## Task 00 build notes

- Scaffold built from the `lantern-loops` structure; `package.json` files carry exactly its dependency
  set (verified by `apps-games/chess/test/config.test.ts`), `bun.lock` gained only the two workspaces.
- The registry gained `chess` (engine `web`, rendering `dom`, platforms android and ios); the web
  games CI path filters include both packages; `knip.json` lists both workspaces; `biome.json` uses
  `apps-games/**` globs and needed no change.
- The 20 opening lines in `content-plan.md` were replayed with an independent move generator while
  writing this plan (all legal, 10 plies each, the Scotch 12), so the book data in task 02 starts from
  verified lines.
