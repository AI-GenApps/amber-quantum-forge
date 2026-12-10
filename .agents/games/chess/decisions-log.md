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

## 2026-12-10 — task 01 build notes (core rules engine and AI)

| # | Decision | Rationale |
|---|---|---|
| D24 | Positions are mutable (`makeMove` returns an `Undo`, `unmakeMove` restores exactly); the 64-entry mailbox, castling bits, en passant square, clocks and a 32-bit Zobrist hash (keys from `mulberry32(0x5eed1234)`) are maintained incrementally | Fast make/unmake for perft and search with no allocation of positions |
| D25 | The game history repetition key is placement, side, castling rights and an en passant square only when an en passant capture is actually legal (FIDE); the search treats a repeat of any earlier position on its path or in the injected game history as a draw (score 0) | Matches the product rule and stops a winning AI from drifting into an automatic threefold draw |
| D26 | `chooseMove(position, persona, seed, book?, history?)`: the optional `history` is the list of earlier position hashes (`game.hashes()`); a forced mate in the root scores bypasses noise and the pick margin | Mate in 2 must not be swapped for a slower mate by noise |
| D27 | The root search keeps every move scoring within the persona margin of the best (window floor `best - margin - 1`); the move is then the highest `score + uniform(-noise, +noise)` among them, ties broken by the seeded PRNG. Personas without iterative deepening search only their max depth and fall back to the root moves completed when the node budget ends | Pick-within-margin is guaranteed by construction; deterministic for a seed |
| D28 | Quiescence depth per persona: off (Pip), 2 plies (Odette), 12 plies (others). Evaluation uses a king endgame table once both sides have 1300 or less in non-pawn material; Master extras are mobility, bishop pair, passed pawns and a pawn shield | Matches the persona table |
| D29 | Insufficient material also treats K+B+B with all bishops on one colour as dead (a superset of K+B v K+B same colour); K+N+N v K is not an automatic draw | The position cannot be mated; the spec cases are unchanged |
| D30 | Slow tests (Kiwipete depth 4, Master time guard, four ladder files) run by default and are skipped with `CHESS_FAST=1`; the ladder is split into `ladder-1..4.test.ts` so Vitest runs the pairs in parallel workers | A full run is about 7 minutes of wall time, bounded by the Cordelia v Ingrid pair |

Ladder (stronger tier score over 20 games, 10 openings x 2 colours, no re-tuning needed):
Odette v Pip 100.0% (+20 =0 -0), Ravi v Odette 97.5% (+19 =1 -0), Ingrid v Ravi 92.5% (+17 =3 -0),
Cordelia v Ingrid 92.5% (+18 =1 -1). Perft matches the standard suite (see
`.agents/resources/2026-12-10/web-games/chess/01/README.md`). No persona parameter changed.

## 2026-12-10 — task 02 build notes (content, validators, daily)

| # | Decision | Rationale |
|---|---|---|
| D31 | Puzzle data is `solution` (coordinate strings such as `e7e8q`, alternating solver move and defender reply, the proof line) plus `alternates` (every other first move that keeps the objective forced). The 60 positions are authored by a seeded generator, minimised by removing pieces, and judged by `proveObjective`; no third-party dataset | The prover is the single source of truth; alternates are computed, never typed |
| D32 | Material objectives (`win-material-in-n`, `minGain`) measure the gain after a quiescence settle of the solver's own captures and checks. A promotion never counts as gain (its bonus is excluded), and a `promote-in-n` objective is met only when the new piece cannot be captured at once. Draw puzzles are met by threefold on the line (the start position counts), the 50-move rule, insufficient material or stalemate | Stops "promote and call it winning material" and "promote into a capture" from passing as puzzles |
| D33 | Daily `ch-daily-1` follows the plan exactly: every cycle of 60 occurrences is a fresh seeded shuffle of the chapter's 60 variants (15 puzzles x 4 symmetries) and the boundary swap keeps a cycle from opening with the variant that ended the previous one. A variant is therefore unique inside every 60-occurrence cycle (30 weeks for chapters 2 to 4, 60 weeks for chapter 1) and can return only across a cycle boundary, never on the next day of that chapter. The plan sentence "never repeats within 30 weeks" is read in that sense; it cannot hold for every sliding window with per-cycle reshuffles | Keeps the specified algorithm and tests what it really guarantees |
| D34 | A draw or stalemate puzzle must start with the solver level or behind in material (checked by `verifyPuzzle`), so the objective is a real save and never a throw-away of a win | Prevents "stalemate the opponent while winning" positions |
| D35 | `checkPuzzleMove` and `puzzleReply` take a `PuzzleProgress` (`movesPlayed`, position hashes on the line, promotion bonus) that the app advances with `advanceProgress`; the defender reply is the move that delays the objective longest, ties by lowest generation order | The checker needs the repetition history and the promotion bonus to judge draw and material puzzles later in a line |
| D36 | Persona repertoires are cumulative (Pip W1 W3 B7 B8; Odette adds W4 W7 B2 B10; Ravi adds W2 W5 B3 B5 B9; Ingrid adds W6 W8 B4 B6 B11; Cordelia adds B1 B12, all 20); `Book plies` stays 4 / 6 / 8 / 10 / full | Matches the plan table and keeps the ladder untouched |

### Position choices that approximate the plan's theme text (D13 substitutions)

Titles, sides, bands, objectives and min gains are exactly the plan's. These positions prove the objective
but illustrate the theme loosely, and are the first candidates for a re-author if the owner dislikes one:

| Puzzle | Plan theme | What the position actually shows |
|---|---|---|
| c2-11 | Remove the defender | The capture also uncovers a check (discovered check), and the rook then takes the loose knight |
| c2-14 | Pin, then fork | A bishop pins the queen to the king, then wins it with check (pin then capture, no fork) |
| c3-11 | Pin the defender | Queen check forces the bishop block, then the queen mates on the block square |
| c4-13 | Wrong-corner bishop | The king wins the bishop and the rook pawn, ending in bare kings (the real wrong-corner fortress cannot be proven inside 4 moves) |
| c4-14 | Dead draw | The king takes the knight and the pawn, ending in bare kings |

## 2026-12-10 — task 03 build notes (progression, Elo, daily streak, history, save)

| # | Decision | Rationale |
|---|---|---|
| D37 | Progression is pure code in `chess-core/src/progress/` (`stars`, `rating`, `stats`, `streak`, `daily`, `history`, `share`) with every number in `chess-core/src/economy.ts`; dates are `LocalDate` arguments and persisted as `YYYY-MM-DD` keys. `test/economy-sync.test.ts` parses `economy.md` and fails when any unlock, K, floor, start rating, opponent rating, medallion or cosmetic threshold disagrees with the constants | One source of truth for the numbers, no clock in core |
| D38 | Rating is stored as an integer: `rating + K x (S - E)` is rounded half away from zero and then floored at 100; the delta shown to the player is the difference of the stored values. K is 32 while `ratedGames < 20` and 20 from the 21st rated game on. Resign is a loss, an agreed draw is 0.5. Peak is the highest stored rating | Matches `economy.md` exactly and keeps the Statistics numbers consistent |
| D39 | Stats count a game for the player: wins, draws and losses per opponent (casual AI games included), pass-and-play games apart, `longestGame` in full moves (`ceil(plies / 2)`), `fastestWin` in the winner's own moves | "Fastest win (moves)" reads as how many moves the player needed |
| D40 | The ISO week is identified by the day number of its Monday. The weekly freeze is granted on the first open or solve of a new week (cap 1) and a new player starts with 0 freezes until the first refresh, so the first week also grants one. The refill runs before a missed day is judged, so a Monday refill covers a missed Sunday | Deterministic, no ISO year edge cases, forgiving at week borders |
| D41 | Streak rules in code: a solve one day after the last extends; exactly one missed day spends the freeze when one is available (the missed day does not count, the streak continues) and otherwise resets to 1 on that solve; two or more missed days reset to 1. The displayed streak reads 0 as soon as it can no longer be saved. Archive solves, a repeat on the same day and an earlier date (clock moved back) never change the streak, `longest` or medallions. Medallions are awarded once each, ever (a reset does not re-award them) | Rules from `economy.md` made precise |
| D42 | Daily and archive solves keep their own stars and seconds in `daily.results` (best of, kind fixed by the first solve) and never touch `puzzles` or the unlock total, so the "puzzle's own stars" line in `product.md` means the daily result, never the campaign total (D16) | Stars cannot be farmed |
| D43 | Daily share text is the `product.md` sample with correct singular for one star (`1 star`, `2 stars`, `3 stars`, two spaces before the time), the goal line is the objective label only (`Mate in two`), and the streak line appears only when the streak is above 0. It holds no URL and no move | No spoilers |
| D44 | The save is one envelope `chess.save` (v1): settings (kit toggles plus board, pieces, legal moves, coordinates, flip, confirm moves, auto-queen), rating, stats, puzzle results, daily streak and results, unlocked chapters and cosmetics, the game in progress, history and the onboarding flag. `validateSave` coerces field by field (wrong type = that field's default, junk list entries are dropped, selected themes fall back to the default while locked). The game in progress and every history PGN must replay legally or they are dropped. Unlocks are always the union of the stored ids and the ids the stars reach | A damaged field never costs the whole save |
| D45 | The kit save helper starts at v1, so the v0 preview shape (`rating`, `gamesPlayed`, `puzzleStars`, `streak`, `lastDaily`, `boardTheme`, `soundOn`, `seenIntro`; with or without a `{v: 0}` envelope) is upgraded by a storage wrapper before the kit reads it (original kept under `chess.save.v0`, medallions backfilled from the streak). Future versions and corrupt data use the kit recovery (defaults, raw text kept under `chess.save.corrupt`) | Reuses the tested kit recovery |
| D46 | Autosave is debounced 400 ms after the last change (`flush()` writes at once, the app calls it when the page hides in task 04); a failed write (quota) never throws, is reported by `lastError()` and is retried by the next change or flush. `reset()` restores every default including settings and the onboarding flag; the two-step confirm is a UI concern. `new Date()` is read in `src/services/clock.ts` only | Predictable and testable persistence |

## 2026-12-11 — task 04 build notes (screens, SVG board, tokens, accessibility)

| # | Decision | Rationale |
|---|---|---|
| D47 | Staunton pieces are six hand-specified half outlines (`board/pieces/outline.ts`, `shapes.ts`) mirrored in code into closed paths; the knight is one hand-written path. Fill, stroke and opacity come from the piece set. A piece counts as visible on a square when the better of (blended fill, stroke) against the square is at least 3:1; marks are two-tone (core plus halo) so one of them always reads. The token test checks all 4 boards x 4 sets x both sides x both square colours plus the high-contrast variant; the check ring core was darkened to `#851C0A` to clear 3:1 on the light midnight-study square | One rule that also covers the glass set (opacity 0.85) and any future set |
| D48 | The board is one SVG (viewBox 800 x 800, 100 per square): squares as `gridcell` groups with `aria-label` (one tab stop, roving `tabindex`), then an `aria-hidden` piece layer, mark layer and drag ghost. Moves slide with one kit `motion.tween` on the destination piece; with reduced motion no `Element.animate` call is made. SVG groups use the lower-case `tabindex` attribute (a camel-case `tabIndex` is not a tab stop on SVG elements) | Accessible grid without a DOM node per piece, and motion that obeys the setting |
| D49 | Input is a pure reducer (`board/input.ts`: press, release, activate, escape) plus one pointer and keyboard hook. A king move of two squares and a tap on an own rook both castle; a pawn reaching the last rank opens the promotion sheet unless auto-queen is on; an illegal drop returns the piece and plays the `illegal` feedback. A drag starts after 6 px. Keyboard: arrows move the focus ring, Enter or Space selects and moves, Escape deselects, then U (undo), H (hint), F (flip) and Escape (pause) on the screen | Testable without a layout engine; when the board has no size (happy-dom) squares come from the event target |
| D50 | Board size: 4 px gutters and 58 percent of the viewport height as the cap give 44 px squares on a 360 x 640 viewport (tested); on shorter or narrower screens squares are smaller (minimum 38 px) because the whole game screen has to fit without scrolling. All controls use `--ch-hit` (44 px) as a minimum through one style rule that the a11y test matches every interactive element against | Honest statement of the one place the 44 px target is a floor, not a guarantee |
| D51 | Timing is injected through `AppEnv.timing`: the AI waits 300 ms (strength 600) to 900 ms (strength 2000) linearly before it plays, the puzzle reply waits 380 ms and the shown solution steps every 750 ms. Tests inject zero delay. The only `Date.now` is in `src/services/timing.ts` (the services-only clock rule still holds) | Cosmetic delay is data, not code, so scripted games run in milliseconds |
| D52 | Master (Dame Cordelia Hart) move time measured with the shipped node budgets in Vitest (Node, desktop CPU): average 241 ms and worst 705 ms over 11 moves of a 22 ply game (Ingrid average 70 ms, worst 197 ms). Under the 1.5 s trigger, so the budget is unchanged and there is no worker. A phone is several times slower; owner QA should check Cordelia's reply time on a device (Q9) | The task's rule: lower the budget only if a measured move exceeds 1.5 s |
| D53 | The Draw button asks the AI only at full move 30 or later and only on the player's turn; before that the note "Too early" shows. The AI accepts when its search score from its side is at most 40 centipawns, otherwise a one line note names the opponent. In pass and play the button opens a confirmation and the draw is agreed. Resign ends the game as a loss for the resigning side after one confirmation sheet | Exactly the `product.md` rule, one confirmation per irreversible action |
| D54 | The puzzle in progress is not saved: the v1 save schema has no field for it (task 03), so closing the app mid-puzzle restarts that puzzle. The game in progress is saved after every move, hint and takeback | A puzzle takes a minute; adding a field would be a schema migration (Q10) |
| D55 | Campaign puzzles use the authored position; the daily and archive use `dailyPuzzle(date).puzzle`, the symmetry-transformed variant. Both go through the same `PuzzlePlayer`, so hints, the wrong-move slide back and the shown solution behave the same | One tested component |
| D56 | Copy for onboarding and the six how-to-play pages is first-pass text in `src/copy/screens.ts`; task 05 owns the final text and any illustrations. All other copy is final for task 04 and lives in `src/copy/*.ts`, merged by `src/strings.ts` | Task 04 must not hard-code strings, task 05 owns the teaching text |
| D57 | Lint: the SVG board needs ARIA roles that Biome's HTML-only a11y rules reject, so `Board.tsx`, `Square.tsx`, `marks.tsx`, `PromotionSheet.tsx`, `PlaySetupScreen.tsx` and `SettingsScreen.tsx` carry file level `biome-ignore-all` lines for those specific rules with the reason | The roles are correct for the widgets (grid, gridcell, radio, group) |

## 2026-12-11 — task 05 build notes (audio, haptics, motion, onboarding, how to play)

| # | Decision | Rationale |
|---|---|---|
| D58 | Sixteen effects, one per feedback event (`select`, `move`, `capture`, `check`, `castle`, `promote`, `illegal`, `button`, `sheet`, `win`, `lose`, `draw`, `puzzle-solved`, `puzzle-wrong`, `star`, `unlock`; the sound id is the event id) and one music loop. Effects come from Kenney Impact Sounds, Interface Sounds, UI Audio, Casino Audio and Music Jingles (CC0, downloaded from kenney.nl through its own free download flow), the loop is "Calm Loop" by wipics from OpenGameArt (CC0, shipped unmodified, same file as Lantern Loops). Effects are mono 44.1 kHz MP3 at 64 kbps. Total 408,314 bytes, largest effect 16,134 bytes | Meets the 60 KB, 1 MB and 1.5 MB budgets with room; reuse of one CC0 loop avoids a second licence record |
| D59 | Files were chosen from names and durations and were not listened to (no listening test is allowed in this epic). The `lose` jingle (Sax 13) and the `draw` jingle (Pizzicato 03) are the most likely to need a swap after owner QA (Q12). A swap is one file plus one record in `src/credits/sources.ts`, `LICENCES.md` and `assets-index.md` | Honest about what was verified |
| D60 | Provenance lives in `src/credits/sources.ts` (pack, source URL, original file, source hash, shipped hash, bytes), copied into `public/audio/LICENCES.md`, `public/audio/LICENSES/*.txt` (the licence text from each pack) and the `assets-index.md` table. `test/licences.test.ts` recomputes every SHA-256 and size from disk and checks the three records agree. About lists the packs from the same data. Credits sit outside `src/audio` so screens can show them without importing the playback module | One source of truth and an architecture rule that stays simple |
| D61 | One feedback bus: `src/feedback/events.ts` (the 16 events), `haptics.ts` (the haptic plan per event), `feedback.ts` (`emit` plays the sound from `audio/sounds.ts` at its own gain, runs the haptic plan, then calls subscribers). Haptics: select, move, castle and promote = light impact; capture = medium; check = two heavy impacts 110 ms apart; win, puzzle solved and unlock = success; lose = error; illegal and puzzle wrong = warning; button, sheet, draw and star have none. Select is a light impact (not the kit selection tick) to match "light on select". Muted sound or off haptics are handled by the kit managers, so the bus never reads settings | One mapping table, tested for exactly one sound and the planned haptics per event |
| D62 | `test/architecture.test.ts` scans `src`: only `main.tsx`, `src/audio` and `src/feedback` may create the audio manager or haptics; no other file imports `audio/` or `feedback/haptics`; no file calls `audio.play`, `haptics.impact` and the like; the shell (`App.tsx`) is the only other user, for settings sync, lifecycle suspend and resume and the unlock gesture | Screens emit events only |
| D63 | Music: the loop starts after boot preload (`preloadAudio` then `playMusic`), on the music bus at 0.35, and plays once the first gesture unlocks the context. The settings toggles call the kit `syncSettings` (music off fades it out, on restarts it). The app pauses audio on `onPause` and resumes it on `onResume`. There are no volume sliders in v1: the kit settings are booleans and the save schema has no volume fields (changing it would be a migration); per sound gains and the music bus level are constants in `audio/sounds.ts` | Toggles persist through the existing save; sliders can be added with a schema bump if the owner wants them |
| D64 | Motion is in `src/motion`: `timings.ts` (slide 120 to 220 ms by distance, capture fade 160, check pulse 560, flourish 900, star step 240, unlock 520 with a 90 ms stagger), `presets.ts` (tweens through the kit `Motion`, which applies the final frame and skips `Element.animate` when reduced), `useBoardMotion.ts` (slide, captured-piece ghost that fades and is then removed, check ring pulse on opacity only because the ring group carries an SVG `transform`) and `hooks.ts` (`useFlourish`, `useCelebrate`, `useCountUp`). With reduced motion every duration is 0, no ghost is created and no flourish runs | The setting is read in one place (the kit motion) |
| D65 | Flourishes: a win (a won game, or any decisive pass-and-play game) scales the result card; a solved puzzle scales the solved panel and counts its stars up one by one (`timing.wait`, instant in tests); a new chapter or theme unlock staggers its lines in. A chapter unlock also emits the `unlock` event once (the daily medallion already did) | Visual response to the same events as sound and haptics |
| D66 | Onboarding is welcome card then two guided boards (a rook to a5, then a back-rank mate with Ra8), driven by a pure machine (`onboarding/machine.ts`). The guided board is the normal play board whose legal list holds only the target move, with the piece highlighted and an arrow to the target; any other tap is an illegal feedback. Skip is on every step, the flag is set by Skip or the last button, and the Settings row replays it and returns to Settings | Same input code as the game, so nothing new to test for drag and tap |
| D67 | How to play: the six pages keep the task 04 copy (each now with a caption), a row of six numbered page tabs reaches any page directly, Previous and Next walk them, and each page has a static diagram drawn by the same SVG `Board` (non-interactive) from a legal FEN (start position, castling, mate, after 1. e4 e5 2. Nf3, a knight fork, a back-rank mate in one). Reachable from Home and from the pause sheet | No new art, no new component for the board |

