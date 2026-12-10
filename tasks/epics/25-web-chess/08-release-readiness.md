---
epic: 25-web-chess
task: 08-release-readiness
status: todo
commit_scope: chess
depends_on: [01, 02, 03, 04, 05, 06, 07]
estimate: L
owner: agent
---

# Release readiness, budgets, knowledge base and owner QA checklist

## Goal

Close the epic: prove the whole game works end to end headlessly (a scripted playthrough of all 60
puzzles, full games against every persona, a 40-day daily simulation, all through the real services),
enforce the budgets, audit that the game collects and sends nothing, make the knowledge base complete
and consistent with the code, and hand the owner a precise browser QA checklist. No agent opens a
browser; the checklist is for the owner.

## Context / Decisions

- Budgets (single source `.agents/games/chess/README.md`): JS bundle <= 300 KB gzip (art, fonts and audio
  excluded), art <= 8 MB, audio <= 1.5 MB, each woff2 <= 120 KB. The bundle test calls Vite's `build()`
  API with `write: false` and a silent logger, gzips every emitted JS chunk with `node:zlib` and sums
  them; it runs inside Vitest (timeout 120 s) so the verification order still enforces it.
- No-data claim (store bank): `src` and `public` contain no network API use. The audit scans for
  `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `navigator.geolocation`,
  `importScripts` and any `http://` or `https://` URL except an allowlist (XML namespaces such as
  `http://www.w3.org/2000/svg`, licence URLs in About); results go to `no-data-audit.txt`. Confirm
  `package.json` dependencies equal the scaffold set.
- Dev-only QA helper: `?qa=stars:105,rating:1400,streak:6,onboarded:1,reset:1` style handling that exists
  only when `import.meta.env.DEV` is true; a test builds production with `write: false` and asserts the
  helper's marker string is absent.
- The owner's checklist lives at `.agents/resources/2026-12-10/web-games/chess/qa-checklist.md` (not in
  the app folder).
- Store listing copy is final here: the test reads the fenced `text` blocks of `store-listing.md` and
  enforces limits (name 30, subtitle 30, short 80, long 4000, keywords 100, promo 170).
- Performance guard: the slowest AI move across all five personas on a middle-game fixture stays under
  1.5 s on the test machine (budgets tuned in task 04 if not).

## Implementation Checklist

- [ ] Campaign playthrough test (`test/release/playthrough.test.ts`): from a fresh profile with an in-memory adapter, solve all 60 puzzles in order with zero hints through the real services; assert chapter unlocks exactly at 24, 60 and 105 stars, final stars 180, cosmetics unlocked at their thresholds, progress survives a save and load round trip, and the statistics numbers match.
- [ ] Game playthrough: for each of the five personas, play a full scripted game to a result with the injected zero delay, check rating changes for a rated game and none after a hint or a takeback, history gets the PGN (cap 30), and PGN export re-imports.
- [ ] Daily and archive playthrough: simulate 40 consecutive days with a fake clock (including a freeze save, a reset and medallions at 3, 7, 14, 30), assert streak, freeze counts, medallions and the share text; 365-day daily validity test still passes.
- [ ] Bundle budget test and a printed size table (JS gzip, art, audio, fonts) written to `.agents/resources/2026-12-10/web-games/chess/08/budgets.json`.
- [ ] No-data audit script `scripts/no-data-audit.ts` (run by a test; output committed as `08/no-data-audit.txt`).
- [ ] Dev-only QA helper (`src/qa/devParams.ts`) and the production-absence test.
- [ ] Knowledge-base consistency tests (`test/release/knowledgeBase.test.ts`): README quick facts match code constants (puzzle count 60, chapter unlocks 24 / 60 / 105, max stars 180, Elo start 800 and K, freeze, medallions, art slot count 13, budgets); all eight KB files exist and contain no `TODO`; `assets-index.md` has no slot left as `planned` (each is `shipped` or `placeholder`) and every font and audio file has provenance; `decisions-log.md` has a 2026-12-10 row for every area in the epic decision table.
- [ ] Store listing test (`test/release/storeListing.test.ts`).
- [ ] Final accessibility sweep tests (contrast for all themes, hit areas, labels, reduced motion) re-run across all screens; fix any gap found.
- [ ] Write `qa-checklist.md` (below), `08/README.md` (what was verified, commands, numbers), update the README status line, `open-questions.md` (carry unresolved items) and the epic `STATUS.md` task table (mark 01 to 08 `[x]` only if their own acceptance criteria are met). Ticking the Epic 25 line in `tasks/STATUS.md` is left to the orchestrator (that file is outside the fence).
- [ ] Run the full verification commands and, for any red result, the same commands in a throwaway `origin/main` worktree under `/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/` (removed afterwards) to prove it pre-existing.

## Files Touched

- `apps-games/chess/test/release/*.test.ts`, `scripts/no-data-audit.ts`, `src/qa/devParams.ts`, `src/main.tsx` (dev helper hook only), small fixes found by the sweep
- `.agents/games/chess/**` (final pass)
- `.agents/resources/2026-12-10/web-games/chess/{qa-checklist.md,08/**}`
- `tasks/epics/25-web-chess/STATUS.md`

## Acceptance Criteria

- [ ] The puzzle playthrough passes: 60 puzzles solved, 180 stars, unlocks at exactly 24, 60 and 105.
- [ ] All five persona games finish with correct results and rating behaviour; PGN round trips.
- [ ] The 40-day daily simulation passes with the expected streak, freeze and medallion events.
- [ ] JS bundle <= 300 KB gzip (printed), art <= 8 MB, audio <= 1.5 MB, fonts <= 120 KB each, all enforced by tests.
- [ ] `no-data-audit.txt` is committed, shows zero network API uses and zero non-allowlisted URLs, and `package.json` dependencies equal the scaffold set.
- [ ] The dev QA helper works in dev and is absent from the production bundle.
- [ ] The knowledge base is complete and consistent (tests above); store listing limits hold.
- [ ] `qa-checklist.md` exists with the 13 sections below, specific to this game.
- [ ] Epic `STATUS.md` rows 01 to 08 are `[x]`; any red verification result is proven pre-existing.
- [ ] All verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

### Owner browser QA checklist (content of `qa-checklist.md`)

Setup: `bun run --filter '@web-games/chess' dev` (port 4017) or `... build` then `... preview`; test at
360x740, 390x844 and a desktop window narrowed to 390 px; try Chrome and Safari; later a real
Android and iOS device with the Capacitor projects.

1. First run: onboarding appears, both guided boards work, Skip works, it never repeats.
2. Board feel: tap-tap and drag both work, legal-move dots, last move, check ring, flip, coordinates,
   promotion picker, castling both sides, en passant, no accidental page scroll during a drag.
3. Rules: play to checkmate, stalemate, threefold repetition, the 50-move rule and insufficient material
   (use pass-and-play or Import FEN positions) and see the right result and reason.
4. vs AI: all five personas play legally; Pip blunders, Cordelia is hard; hints (3) and takebacks make
   the game casual; resign and draw offer; autosave and resume after a reload.
5. Pass-and-play: with and without board flip; turn banner; never rated.
6. Puzzles: all four chapters; wrong move slides back; hints change stars (0 = 3, 1 = 2, 2+ = 1); Show
   solution; chapters unlock at 24 / 60 / 105 stars (use the dev `?qa=` helper).
7. Daily: today's puzzle matches the weekday chapter; change the device date to cover Monday to Sunday;
   streak, freeze, medallion; archive lists 30 days; share text has no solution.
8. Rating and statistics: rated win and loss move the rating by the expected amounts; per-difficulty
   win/draw/loss; History lists games, Replay steps through, PGN export and share work.
9. Cosmetics: board themes and piece sets unlock at their star thresholds and apply everywhere.
10. Settings: sound, music, haptics, reduced motion, high contrast, show legal moves, coordinates, flip,
    reset progress (two-step).
11. Look: fonts are Fraunces and Inter everywhere, contrast readable in every theme, backdrops and
    portraits per screen, placeholders versus final art, nothing cut off at 130% text size.
12. Audio and lifecycle: every sound plays once at the right moment, nothing plays when muted; leave
    mid-game and return, kill and reopen, airplane mode changes nothing, Android back button (device).
13. Capture screenshots for the store bank (owner step).

## Out of Scope

Browser, device or screenshot QA by an agent; store submission; privacy-policy hosting; naming research; any monetization; changes outside the epic scope fence.

## Commit message

`chore(chess): release readiness, budgets and owner QA checklist [25-web-chess/08]`
