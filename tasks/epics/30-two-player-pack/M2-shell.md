---
epic: 30-two-player-pack
task: M2-shell
status: built
commit_scope: two-player
depends_on: [M1-scaffold]
estimate: L
owner: agent
---

# M2 — Shell: app shell, match controller, split-screen layout, input, loop, bot interface, feel

## Goal

Everything a game needs around it, exercised with a tiny sandbox game before any real game exists. Modules 1 to 5, 11 and 12 of [`plan.md`](../../../.agents/games/two-player-pack/plan.md).

## Checklist

1. App shell: router, catalog and archetype tabs, pre-game card (vs Friend, vs Bot, difficulty easy/medium/hard), settings (sound, haptics, reduced motion, FPS cap), long-press exit tab, local scoreboard, Capacitor lifecycle (pause on background).
2. Match controller in `two-player-core/src/match`: setup, countdown, playing, round-end, match-end; rounds, points to win, rematch. Document the `GameCore` contract (README and `src/match/types.ts`).
3. Split-screen layout: two seat regions, the top one rotated 180 degrees, a safe-area centre strip, a pass-the-device overlay. Portrait only.
4. Input layer: pointer events per seat, multi-touch by pointerId (2 per seat), joystick, drag-aim, swipe, tap-mash, mirror for the rotated seat. Pure maths in `two-player-core/src/input`.
5. Loop and clock in `two-player-core/src/loop` and the view loop: fixed 60 Hz step, rAF render, injectable clock, seeded rng from the kit.
6. Bot interface and adapters (minimax, heuristic scorer, scripted reactor), 3 levels.
7. Feel: particles, shake, sound, haptics, all honouring reduced motion and settings.
8. A sandbox test game (outside `src/games`), a two-finger Playwright test, a long-press exit test and a settings persistence test; screenshots at 390x844.

## Acceptance Criteria

- [x] Unit tests for the match controller, input mirror and gestures, and the bot interface (`two-player-core/src/**/*.test.ts`).
- [x] Playwright: two simultaneous touches register in both seat zones; long-press exit works; settings persist across reload (`two-player/e2e/shell.spec.ts`).
- [x] Split-screen layout works at 390x844 (screenshot evidence).
- [x] The GameCore contract is documented and typed; rng, clock and loop are deterministic and tested.
- [x] No network code; typecheck, tests, build and biome pass.

## Evidence

`.agents/resources/2026-12-14/two-player-pack/base/M2/`: test and e2e output, core coverage, typecheck, biome, and the screenshots (home, pre-game card, split-screen sandbox, safe-area simulation, pass the device, match end, settings) at 390x844. Decisions 24 to 36 in [`decisions.md`](../../../.agents/games/two-player-pack/decisions.md).
