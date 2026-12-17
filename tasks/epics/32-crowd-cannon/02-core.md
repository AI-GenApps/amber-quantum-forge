---
epic: 32-crowd-cannon
task: 02-core
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [01-design]
estimate: XL
owner: agent
---

# 02 — Headless deterministic core, levels, economy and arcade contract

## Goal

Implement the whole rule set of `game-design.md` as pure, deterministic, integer-only TypeScript in `apps-games/crowd-cannon-core`, with the 60
levels, the economy tables and an arcade-contract `core` whose move list is the encoded input log, so a server can replay a run and verify the score.

## Checklist

1. State, `step(state, input)` at 60 Hz with the tick order of `game-design.md` section 1; Q8 fixed point; spatial grid; no trig, sqrt, floats, `Date` or `Math.random`.
2. Cannon, glims with tint, spread from the seeded generator, gates (`mul`, `add`, `sub`, `half`, `split`, moving, tinted), Overload, barriers, enemies (Murkling, Crawler, Hulk, Warden), contacts, leaks, tower and shield, waves and bosses with phases, burrows.
3. Charge meter and the five champions with their abilities.
4. 60 level definitions (data) and the daily generator; economy module (`economy.ts`) with a test that fails when `economy.md` and the constants disagree.
5. `GameCore` implementation (`core`, `GAME_ID`, `replay`, `dailySeed`): moves as segments of held input packed into one integer, encode and decode, `validateSave`, the 4000-move cap; passes the arcade conformance suite.
6. A scripted bot and `verify:levels`: replays each level's reference input log and fails on any that cannot be won; checks the star targets and the no-upgrade clear of levels 1 to 10.
7. Determinism tests: same inputs give the same state hash; property tests on gate maths; architecture test for purity (no window, document, pixi, random, trig).

## Files owned

`apps-games/crowd-cannon-core`, `.agents/games/crowd-cannon`, `.agents/resources/2026-12-16/crowd-cannon/02`.

## Acceptance Criteria

- [ ] Every rule and number in `game-design.md` and `economy.md` is implemented and tested; the docs are updated for any change.
- [ ] `bun run verify:levels` proves all 60 levels winnable, with 3 stars reachable under the expected upgrades.
- [ ] The arcade conformance suite passes for `GAME_ID` `crowd-cannon`; replay of a recorded run reproduces the score.
- [ ] Core has no DOM or pixi dependency and the purity test passes.

## Verification Commands

```
bun run --filter '@web-games/crowd-cannon-core' typecheck
bun run --filter '@web-games/crowd-cannon-core' test
bun run --filter '@web-games/crowd-cannon-core' verify:levels
bun run --filter '@web-games/crowd-cannon-core' build
```

## Out of Scope

UI, rendering, save storage, backend and art.
