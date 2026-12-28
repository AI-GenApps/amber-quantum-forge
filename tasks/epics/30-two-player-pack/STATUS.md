# Epic 30 — Two-player pack (Thumbfoolery)

[Mobile packaging and store distribution](../42-two-player-mobile/STATUS.md) are tracked in Epic 42.

Status: in progress (base milestones M1, M2 and M3 built; batches B01, B02, B03, B04, B05, B06, B07, B08, B09 and B10 done; no batch is open)

## Purpose

Build 103 original two-player games in one portrait, offline web app with same-device split screen and a bot with three levels. See [`README.md`](README.md) and [`.agents/games/two-player-pack/plan.md`](../../../.agents/games/two-player-pack/plan.md).

## Base milestones

| Milestone | Status |
| --- | --- |
| M0 Preflight | done by the workflow (baseline recorded) |
| M1 Scaffold | built (evidence in `.agents/resources/2026-12-14/two-player-pack/base/M1/`) |
| M2 Shell | built (evidence in `.agents/resources/2026-12-14/two-player-pack/base/M2/`) |
| M3 Kits | built (evidence in `.agents/resources/2026-12-14/two-player-pack/base/M3/`) |

## Batches

| Batch | Theme | Games | Status |
| --- | --- | --- | --- |
| B01 | Proof batch, every archetype | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b01/`) |
| B02 | Grid-turn | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b02/`) |
| B03 | Cards, dice, deduction | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b03/`) |
| B04 | Fast reaction | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b04/`) |
| B05 | Tap/timing races | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b05/`) |
| B06 | Rhythm, simple aim, track | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b06/`) |
| B07 | Aim-and-shoot | 10 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b07/`) |
| B08 | Arena physics, simple | 11 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b08/`) |
| B09 | Arena physics, medium | 11 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b09/`) |
| B10 | Hard physics | 11 | done (evidence in `.agents/resources/2026-12-14/two-player-pack/b10/`) |
| B11 | Midnight Hold’em | 1 | built, device QA pending |
| B12 | Immersive play | All | built, device QA pending |

Per-game status lives in [`.agents/games/two-player-pack/status.md`](../../../.agents/games/two-player-pack/status.md).

## Baseline

`dart` is not installed in the build environment, so `scripts/games/codegen.test.ts` "generated Dart registry is formatter-stable" fails there. It fails the same way before this epic and is not blocking.
