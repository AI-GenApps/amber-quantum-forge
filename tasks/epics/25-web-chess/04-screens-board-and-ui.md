---
epic: 25-web-chess
task: 04-screens-board-and-ui
status: in-progress
commit_scope: chess
depends_on: [01, 02, 03]
estimate: XL
owner: agent
---

# All screens, SVG board & Staunton pieces, design tokens, fonts and accessibility

## Goal

Build the whole playable game UI in `apps-games/chess`: boot, home, play setup, the game screen, the
result sheet, chapters, puzzle list, the puzzle screen, daily, archive, statistics, history with replay,
settings, how-to-play shell, onboarding shell, about; the SVG board and Staunton pieces drawn by code;
design tokens, bundled OFL fonts, and accessibility. All UI is DOM and SVG on Preact and the kit
(router, settings, motion, audio and haptics hooks are wired, assets for them arrive in task 05).

## Context / Decisions

Read first: `product.md` (screens, controls, accessibility, board and pieces), `content-plan.md`
sections 6 and 7 (themes, art slots and fallbacks), `economy.md`, the kit docs `.agents/games/web-games-kit/`,
and the `lantern-loops` app (`src/App.tsx`, `src/app/`, `src/theme/`, `src/art/slots.ts`) as the structural
reference. Key facts:

- Fonts: Fraunces (display) and Inter (body), OFL, Latin subset woff2 from github.com/google/fonts
  bundled under `apps-games/chess/public/fonts/<family>/` with `OFL.txt`, each at most 120 KB; record
  the commit, source SHA-256, size and woff2 SHA-256 in `assets-index.md`. Preload both in `index.html`.
- Tokens (art-bible palette): walnut `#2A1B12`, walnut light `#4A3220`, ivory `#F4EBDD`, parchment
  `#E9DCC3`, brass `#B8893A`, felt green `#2F5D4A`, ember `#C0583A`, ink `#1B1410`. A token contrast
  test asserts 4.5:1 for text and 3:1 for pieces on squares, for all 4 board themes and 4 piece sets and
  the high-contrast variant.
- The board is an SVG grid with per-square accessible labels; pieces are SVG paths (6 Staunton
  silhouettes, theme-coloured fills and strokes); input is tap-tap and drag with pointer events;
  promotion picker sheet; legal-move dots, capture rings, last-move, check ring; flip; coordinates.
- Art slots use `src/art/slots.ts` with code-drawn fallbacks, so the app is complete without any generated
  art (task 06 only drops files in).
- Screens and overlays are exactly the lists in `product.md`; Android back behaviour as specified.
- The AI runs from a small async wrapper (`src/game/ai-runner.ts`) that calls `chooseMove` after the
  cosmetic delay; the node budgets keep a move short, and if a measured Master move takes over 1.5 s
  on the test machine the budget is lowered (logged in `decisions-log.md`) instead of adding a worker.

## Implementation Checklist

- [x] `src/theme/tokens.ts`, `styles.ts`, `fonts.ts`: tokens, CSS injection, font-face declarations, high-contrast and reduced-motion variants.
- [x] Fonts: fetch the OFL sources into `/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/chess/`, subset to Latin and convert to woff2 (record the tooling), copy to `public/fonts/`, delete the scratch files afterwards.
- [x] `src/board/Board.tsx`, `Square.tsx`, `pieces/*.tsx`, `themes.ts`, `layout.ts`, `input.ts`: SVG board, 6 Staunton piece paths, 4 board themes, 4 piece sets, move input state machine (select, move, drag, promote, deselect), highlights, flip, coordinates, keyboard focus ring.
- [x] `src/game/GameScreen.tsx`, `MoveList.tsx`, `CapturedTray.tsx`, `ResultSheet.tsx`, `PromotionSheet.tsx`, `ai-runner.ts`: play vs AI and pass-and-play, hints (3), takebacks, resign with confirm, draw offer, autosave and resume, rated or casual marker.
- [x] `src/puzzles/ChaptersScreen.tsx`, `PuzzleListScreen.tsx`, `PuzzleScreen.tsx`: chapters with lock state, 15-puzzle grid with stars, the puzzle flow using `checkPuzzleMove` and `puzzleReply`, hints, show solution, next puzzle, star award.
- [x] `src/daily/DailyScreen.tsx`, `ArchiveScreen.tsx`: today's puzzle, streak and freeze, medallion, archive tabs, share.
- [x] `src/screens/{Boot,Home,PlaySetup,Statistics,History,Replay,Settings,HowTo,About}Screen.tsx` and `src/app/{App,routes,boot}.tsx`: navigation with the kit router, boot sequence, settings rows listed in `product.md`, history replay with step controls and PGN export.
- [x] `src/art/slots.ts` and code-drawn fallbacks for all 13 slots (portrait placeholders drawn as initial medallions, backdrops as gradients and board grain).
- [x] `src/strings.ts` for all user-visible copy; no hard-coded strings in components.
- [x] Accessibility: labels, live region, focus trap and restore for sheets, 44 px targets, keyboard shortcuts, reduced motion and high contrast respected.
- [x] Update `main.tsx` to the full app (injecting kit styles, game styles, services, router, lifecycle with portrait lock).

## Files Touched

- `apps-games/chess/index.html`, `public/fonts/**`, `src/**` as above, `src/main.tsx`
- `apps-games/chess/test/{theme,board,input,game,puzzle,daily,screens,navigation,a11y,strings,art}.test.tsx` and `test/helpers/*`
- `.agents/games/chess/assets-index.md` (fonts), `product.md` only if behaviour changed
- `.agents/resources/2026-12-10/web-games/chess/04/README.md`

## Acceptance Criteria

- [x] Rendering: the start position renders 32 pieces on 64 squares for every board theme and piece set; flip reverses the squares; coordinates toggle.
- [x] Input: tap-tap and drag both play legal moves; an illegal drop returns the piece; promotion picker offers Q, R, B, N and applies the choice; castling by king-two-squares and by tapping the rook; en passant capture removes the right pawn; check ring shows; legal-move dots match `legalMoves`; keyboard play (arrows, Enter, Escape, U, H, F) completes a game.
- [x] Game flow: a full scripted game vs each persona plays to a result with the injected zero delay; takeback and hint mark the game casual; resign confirm; the draw offer rule from `product.md`; autosave and resume restores the exact position and options; pass-and-play with and without flip.
- [x] Puzzle flow: all 60 puzzles are solved by a scripted player in the test (using the authored solutions); a wrong move slides back with no star penalty; hints update stars; chapters lock and unlock at 24 / 60 / 105 stars; best-of star semantics.
- [x] Daily and archive: today's puzzle matches `dailyPuzzle(today)`; solving updates the streak; archive solves never change it; share text is produced.
- [x] Every screen in `product.md` mounts without errors and offers a way back; Android back closes the top sheet, then pops, then asks before exit from Home; unlocks celebrate once.
- [x] Accessibility: token contrast test passes for all themes and sets and high contrast; every interactive element has an accessible name and a target of at least 44 px (asserted from tokens and style rules); the live region announces moves, check, results and puzzle feedback; focus is trapped in sheets and restored; reduced motion disables tweens (animation duration tokens become 0).
- [x] Fonts: both woff2 files exist, are at most 120 KB, ship with `OFL.txt`, and `index.html` preloads them; no text rule falls back to a platform font (a test inspects the font stacks).
- [x] Every art slot renders its code-drawn fallback when no file is present; all copy comes from `strings.ts`.
- [x] `vite build` succeeds and the JS gzip size is reported (budget enforced in task 08); no file exceeds 300 lines; no `any`; all verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Audio, haptics feedback assets, onboarding content and how-to-play copy (task 05), generated art files (task 06), Capacitor platform projects (task 07), release budgets and QA checklist (task 08), any browser or device run.

## Commit message

`feat(chess): screens, SVG board and Staunton pieces, tokens and accessibility [25-web-chess/04]`
