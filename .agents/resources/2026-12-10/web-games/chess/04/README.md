# Task 04 evidence: screens, SVG board and Staunton pieces, tokens, fonts and accessibility

Headless only. No browser, Playwright, device, emulator or app screenshot was used. Every check is Vitest
(happy-dom), `tsc`, `vite build` and Biome. One drawing aid is disclosed under "Piece art".

## What was built

| Area | Files (`apps-games/chess/`) |
|---|---|
| Tokens, CSS, fonts | `src/theme/{palette,contrast,tokens,fonts,styles,styles-base,styles-board,styles-screens}.ts`, `public/fonts/**`, `index.html` |
| Board and pieces | `src/board/{Board,Square,marks,PlayBoard,layout,input,useBoardInput,themes}.ts(x)`, `src/board/pieces/{outline,shapes,PieceGlyph}` |
| Game | `src/game/{controller,ai-runner,useGameController,GameScreen,GameSheets,ResultSheet,PromotionSheet,MoveList,CapturedTray,useShortcuts,view-types}` |
| Puzzles, daily | `src/puzzles/{puzzle-session,PuzzlePlayer,PuzzleScreen,ChaptersScreen,PuzzleListScreen,UnlockSheet}`, `src/daily/{DailyScreen,DailyPlayScreen,ArchiveScreen}` |
| Other screens | `src/screens/{Boot,Onboarding,Home,PlaySetup,Statistics,History,Replay,Settings,HowTo,About}Screen.tsx` |
| Shell | `src/app/{App,AppContext,routes,boot,hooks}`, `src/main.tsx`, `src/ui/AppSheet.tsx`, `src/services/timing.ts` |
| Art and copy | `src/art/{slots,ArtImage,fallbacks}`, `src/copy/*.ts`, `src/strings.ts` |
| Accessibility and feedback | `src/a11y/{labels,announcer,LiveRegion}`, `src/feedback/feedback.ts` |

## Verification results

| Command | Result |
|---|---|
| `bun run --filter '@web-games/chess*' typecheck` | pass (both packages) |
| `bun run --filter '@web-games/chess*' test` | pass: `chess-core` 34 files, 931 tests; `chess` 24 files, 367 tests |
| `bun run --filter '@web-games/chess' build` | pass: 201 modules, main JS 211.14 kB, **72.79 kB gzip** (plus four small kit plugin chunks of 0.24 to 0.54 kB gzip each, 1.97 kB in total); budget 300 KB gzip, enforced in task 08 |
| `bunx biome check apps-games/chess apps-games/chess-core` | pass (198 files, no fixes) |

## Test files and what they prove (`chess` app, 367 tests in total)

| File | Tests | Covers |
|---|---|---|
| `theme.test.tsx` | 41 | contrast for 4 boards x 4 sets + high contrast (pieces 3:1, coordinates and marks, sides differ), UI tokens, reduced-motion duration tokens are `0ms`, `--ch-hit` is 44 px and the hit-area rule, font stacks |
| `board.test.tsx` | 23 | 32 pieces on 64 squares for all 16 theme and set pairs and high contrast, flip reverses squares, coordinates toggle, accessible square names |
| `input.test.tsx` | 18 | tap-tap, drag, illegal drop returns the piece, selection change, dots equal `legalMoves` for every white piece, promotion picker Q R B N, auto-queen, castling by king and by rook, en passant, check ring, keyboard game (fool's mate), U H F Escape |
| `game.test.tsx` | 21 | scripted full game to checkmate against each of the 5 personas with zero delay, AI opens as black, takeback and hint mark the game casual, 3 hint cap, resign confirm, draw rule (too early, accepted when level, declined when behind, pass and play), autosave and resume, pass and play with and without flip, confirm moves |
| `puzzle.test.tsx` | 73 | all 60 puzzles solved through the board with the authored solutions for 3 stars, wrong move slides back with no penalty, hints change stars, best-of, show solution, chapters lock at 23 / 24 / 59 / 60 / 104 / 105 stars, unlock celebrates once |
| `daily.test.tsx` | 8 | today's puzzle equals `dailyPuzzle(today)`, streak and medallion, share text, no double count, archive solves never change the streak, archive tabs |
| `screens.test.tsx`, `screens-more.test.tsx` | 25, 10 | every route mounts with a back path and no platform font (`assertNoPlatformFontFallback`), boot and onboarding, home navigation, continue, setup, statistics, history and replay, settings write-through and locked choices, two-step reset, how-to pages, about |
| `navigation.test.tsx` | 7 | Android back closes the sheet, then pops, then asks before exit from Home, stacked sheets, unlock sheet, deep return, pause flush |
| `a11y.test.tsx`, `a11y-live.test.tsx` | 18, 10 | every interactive element on 15 routes has a name and matches the 44 px rule, grid and cell roles, live region announces moves, check, castling, results, takebacks, hints and puzzle feedback, Tab trap and focus restore, reduced motion makes no `Element.animate` call |
| `strings.test.ts` | 5 | AST scan of every `.tsx` file for hard-coded text and copy attributes, every key non-empty and used |
| `art.test.tsx` | 6 | 13 slots, code-drawn fallback for every slot without a file, delivered file wins, five distinct portrait fallbacks |
| `assets.test.ts` | 5 | both woff2 exist, `wOF2` signature, at most 120 KB, `OFL.txt` present, credits, `index.html` preload links |
| `files.test.ts` | 3 | no source or test file over 300 lines, no `any`, no network calls in app code |
| `feedback.test.ts` | 5 | one sound id per event, haptics mapping, subscribers, AI delay 300 to 900 ms |

Helpers: `test/helpers/{env.tsx,board.ts,games.ts,play.ts,puzzles.ts}` (fake lifecycle with `pressBack`, fake audio
context, recording haptics, instant timing that records waits, a fixed clock of 2026-12-10, counting
`Element.animate`, pointer and keyboard drivers).

Real bug found by the tests: the first version set `tabIndex` on SVG groups, which is not a tab stop on SVG
elements (the attribute must be lower-case `tabindex`). Fixed in `Square.tsx`; the keyboard tests cover it.

## Contrast table (minimum over white and black pieces on light and dark squares)

Best of (blended fill, stroke) against the square, with the glass opacity blended in; target 3:1. Marks and
coordinates are the minimum over the light and dark square of each board.

| Board | ivory-ebony | boxwood-rosewood | brass-ink | glass | high-contrast set | coordinates (4.5) | marks (3) |
|---|---|---|---|---|---|---|---|
| walnut-ivory | 4.02 | 3.93 | 3.20 | 4.70 | 5.79 | 5.69 | 5.39 |
| felt-parchment | 3.40 | 3.32 | 3.72 | 4.05 | 4.89 | 4.89 | 4.55 |
| slate-brass | 4.17 | 4.07 | 3.31 | 4.88 | 6.00 | 6.00 | 5.58 |
| midnight-study | 5.47 | 3.84 | 5.99 | 4.81 | 6.92 | 5.98 | 3.19 |
| high-contrast | 9.89 | 9.66 | 7.86 | 10.66 | 14.24 | 14.24 | 9.02 |

Interface tokens (minimum over background, surface and raised surface): default theme text 10.05, muted 6.96,
danger 4.68, success 5.76, accent 3.78 (needs 3), border 4.43, focus 7.39, button label on accent 5.79; high
contrast text 16.01, muted 12.14, danger 8.02, success 10.98, accent 8.70, border 13.55, focus 16.01.

## Fonts

Fraunces 109,928 bytes and Inter 49,620 bytes (limit 120 KB each), subset to Latin with `pyftsubset` and
converted to woff2; commit, source SHA-256, woff2 SHA-256, `OFL.txt` SHA-256 and the exact command are in
`.agents/games/chess/assets-index.md`. The downloaded sources lived in the scratch directory and were deleted.

## Piece art

The six Staunton silhouettes are code (`src/board/pieces/shapes.ts`). While drawing them I rasterised the six
shapes once with `sharp` into a scratch PNG to judge the silhouettes (a drawing aid, deleted afterwards). No
screenshot of the app was taken and the look of the four piece sets on the board is still for the owner to
judge in the browser (open question Q11).

## Measured numbers

| Item | Value |
|---|---|
| Master (Dame Cordelia Hart) reply time, Node on a desktop CPU | average 241 ms, worst 705 ms (11 moves); Ingrid average 70 ms, worst 197 ms; budget unchanged (D52, Q9) |
| Squares on a 360 x 640 viewport | 44 px (tested); smaller on shorter screens, minimum 38 px (D50) |
| Main JS | 72.79 kB gzip |
| Largest source file | `src/game/controller.ts`, 294 lines |

## What the owner still checks in the browser

Look and feel of the four boards and four piece sets, the drag feel, the slide animation, Android back on a real
device, the layout on small phones and tablets, reduced motion and high contrast by eye, font rendering, and
Master reply time on a phone. Audio, haptics assets, onboarding and how-to copy come in task 05, art files in
task 06.

## Deviations and follow-ups

- Onboarding and how-to pages carry first-pass copy; task 05 owns the final text (D56).
- The puzzle in progress is not saved across a restart (D54, Q10).
- Biome's HTML-only ARIA rules reject the SVG grid, so six files carry file-level `biome-ignore-all` lines with reasons (D57).
