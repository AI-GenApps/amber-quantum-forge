---
epic: 26-chess-release
task: M2-clocks
status: todo
commit_scope: chess
depends_on: [M1]
estimate: L
owner: agent
---

# M2 Offline clocks and pass-and-play board turning

## Goal

Add a pure, headless chess clock to `chess-core`, a time-control picker to both offline setup screens,
live clocks in the game screen, and a proper pass-and-play experience (board turns to face the mover,
face-to-face option, pause, no hint button).

## Context / Decisions

- Time controls (owner, final): bullet 1+0 and 2+1; blitz 3+2 and 5+0; rapid 10+0 and 15+10; custom
  (minutes 1 to 180, increment 0 to 60) and untimed. Defaults: no clock vs AI, 10+0 in pass-and-play.
- Pass-and-play: board turns to face the player to move (default ON, toggle "Turn board to face
  player" on the pass setup screen), a face-to-face option keeps the board fixed and rotates the top
  player panel 180 degrees, clocks, pause (stops clocks and hides the board), no hint button.
- The saved `flipBoard` default (`save/defaults.ts`) is migrated; save schema moves from
  `SAVE_VERSION=1` to 2 (`save/types.ts`, `save/migrations.ts`) with a tested v1 to v2 migration.
- Flag against insufficient mating material for the opponent is a draw (FIDE).
- Core purity rule from epic 25 holds: no `Date.now`, `performance.now` or `Math.random` in
  `chess-core/src`; time is injected.
- Castling behaviour is unchanged.

## Implementation Checklist

- [ ] `apps-games/chess-core/src/clock.ts` (exported from `index.ts`): time control `{baseMs, incMs}` or untimed; start, press (apply increment), pause and resume, `remaining(now)`, `flagged(now)`; flag vs insufficient material is a draw. Exhaustive tests in `test/clock.test.ts` with injected time.
- [ ] Time-control picker on the vs-AI and pass-and-play setup screens: 1+0, 2+1, 3+2, 5+0, 10+0, 15+10, Custom, No clock.
- [ ] Game screen: two player panels with clocks (JetBrains Mono), active clock highlighted, low-time warning under 20 s (colour plus optional tick sound); a flag ends the game with the right result and reason in the result sheet, history and PGN (`[TimeControl]` tag).
- [ ] Pass-and-play: turn-board toggle (default ON), face-to-face option, pause, hint button hidden, capitalised localized turn banner ("White to move") through the strings module.
- [ ] Clocks persist across reload: save schema v2 with a v1 to v2 migration and tests.
- [ ] Playwright screenshots of pass-and-play (turned and face-to-face) at 390 and 1280 widths into the M2 evidence folder.
- [ ] Record decisions in `.agents/games/chess/decisions-log.md` and update `product.md` if behaviour differs.

## Files Touched

- `apps-games/chess/src`, `apps-games/chess/test`
- `apps-games/chess-core/src/clock.ts`, `apps-games/chess-core/src/index.ts`, `apps-games/chess-core/test/clock.test.ts`
- `.agents/games/chess/**`
- `.agents/resources/2026-12-11/chess-release/M2/**`

## Acceptance Criteria

- [ ] The chess-core clock model is pure and exported; its tests cover increment, pause, flag time, and flag-vs-insufficient-material = draw.
- [ ] The time-control picker offers exactly 1+0, 2+1, 3+2, 5+0, 10+0, 15+10, custom and no clock in both vs-AI and pass-and-play setup.
- [ ] Pass-and-play turns the board to face the mover by default (toggle on the setup screen); face-to-face mode rotates the top panel; pause works; there is no hint button; the turn banner is capitalised.
- [ ] Clock state survives a reload: save schema v2 with a tested v1 to v2 migration.
- [ ] The flag result and `[TimeControl]` appear in the result sheet, history and PGN export (tests).
- [ ] Screenshots exist; chess and chess-core tests, typecheck, build and `bun run check` pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bun run check
```

## Out of Scope

Online clocks (server-authoritative, M3 and M4), visual redesign (M1), any network code.

## Commit message

`feat(chess): time controls, chess clocks, pass-and-play board turning and face-to-face mode [26-chess-release/M2]`
