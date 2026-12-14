---
epic: 30-two-player-pack
task: M3-kits
status: todo
commit_scope: two-player
depends_on: [M2-shell]
estimate: L
owner: agent
---

# M3 — Kits: grid-turn, card/dice, physics, aim, reaction, test harness

## Goal

The shared engine kits every game archetype builds on, plus the bot-vs-bot harness. Modules 6 to 10 and 13 of [`plan.md`](../../../.agents/games/two-player-pack/plan.md).

## Checklist

1. Grid-turn kit: board model, SVG renderer with highlights and tap targets, turn controller, minimax adapter hook.
2. Card/dice kit: seeded deck, dice roller, code-drawn card faces, scoresheet component.
3. Physics kit: circles, AABB, segments, friction, restitution, substeps and continuous collision detection; deterministic; Canvas helper.
4. Aim kit: trajectory preview, wind, timing bar, power and angle meters.
5. Reaction kit: seeded random-delay cue scheduler with an injectable clock, false-start detection.
6. Harness: rebase `two-player-core/src/harness` on the M2 GameCore contract (N seeded matches, termination, win/draw statistics) and add Playwright helpers in `two-player/e2e/helpers`.

## Acceptance Criteria

- [ ] All five kits and the harness exist with demo tests; the harness runs the sandbox game to completion.
- [ ] Line coverage of at least 90% for each core kit folder and the harness.
- [ ] Physics determinism test (same seed, identical state after N steps) and a CCD test (fast balls do not tunnel).
- [ ] Core kits contain no DOM or network code; kits are consumed through the exports map; typecheck, tests, build and biome pass.
