---
epic: 29-merge-games
task: B1-contract-and-scaffolds
status: built
commit_scope: arcade
depends_on: []
estimate: XL
owner: agent
---

# B1 — Contract, online skeleton, game skeletons, registry, CI, plan

## Goal

Create the shared foundation every later milestone builds on: `@web-games/arcade-contract` (the `GameCore` contract, codec, seeded RNG, daily
seed, replay helper, conformance check and the online API types), the `@web-games/arcade-online` package skeleton, five `<slug>-core` stubs and
five `<slug>` app skeletons, the registry and CI wiring, the epic 29 plan and the per-game knowledge bases.

## Owned files

`apps-games/arcade-contract`, `apps-games/arcade-online`, the five `apps-games/<slug>` and `<slug>-core`, `.agents/games/<slug>`, `scripts/games`,
`knip.json`, `.github/workflows/web-games-ci.yml`, `bun.lock`, `package.json`, `packages/api/package.json`, `tasks/epics/29-merge-games`,
`tasks/STATUS.md`, `docs-internal/gaming`.

## Acceptance criteria

- `apps-games/arcade-contract` defines the full game-core contract and the online API types; it has no runtime dependencies and its tests pass.
- `apps-games/arcade-online` exists with all needed dependencies declared; five `<slug>-core` packages implement the contract as type-checked stubs
  with `GAME_ID` set; five app skeletons build with vite on their assigned ports (4031 to 4035).
- `packages/api` depends on `arcade-contract` and all five cores; `bun install --frozen-lockfile` succeeds.
- All five games are registered like chess (registry, types, knip); the registry, CI, affected and codegen script tests pass with updated counts;
  the CI path filters (push and pull_request) include every new folder and an arcade API test step exists.
- `tasks/epics/29-merge-games` has README, STATUS, B1 to B3 files and a per-game folder with G1 to G6 files; `tasks/STATUS.md` lists epic 29;
  each `.agents/games/<slug>/` has the six knowledge-base files.
- No chess or web-kit file is modified.

## Evidence

`.agents/resources/2026-12-13/merge-games/base/B1/`
