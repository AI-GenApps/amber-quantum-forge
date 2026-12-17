---
epic: 30-two-player-pack
task: M1-scaffold
status: built
commit_scope: two-player
depends_on: [M0-preflight]
estimate: M
owner: agent
---

# M1 — Scaffold both packages, registry, CI, root scripts, epic folder, knowledge base

## Goal

Create `@web-games/two-player-core` and `@web-games/two-player`, register the app like chess, declare every dependency later steps need so parallel agents never touch `bun.lock` or `package.json`, and write the epic folder and the knowledge base.

## Checklist

1. `apps-games/two-player-core`: pure TypeScript, vitest and `@vitest/coverage-v8`, scripts test, test:coverage, typecheck, build. Exports `.`, `./match`, `./bot`, `./input`, `./loop`, `./harness`, `./kits/*`, `./games/*` as source subpaths. Depends on `@web-games/kit` and `@web-games/chess-core` (a test proves the chess import resolves). README documents the layout.
2. `apps-games/two-player`: Vite 8, Preact 11, Capacitor 8 shell, portrait only, scripts dev (port 4041), build, test, typecheck, e2e. `src/brand.ts` is the single source of the name. Boots to an empty home: header, archetype filter tabs and the empty catalog message. No native projects.
3. `bun install` so `bun.lock` covers everything.
4. Register: `scripts/games/registry-games.ts` (id `two_player`, engine web, lifecycle concept, appId `app.w3dev.twoplayer`), `registry-types.ts`, `registry-web.test.ts`, `web-games-ci-workflow.test.ts`, `affected.test.ts`, `codegen.test.ts`, `knip.json`, and both folders in the push and pull_request path filters of `.github/workflows/web-games-ci.yml`. The root `web-games:*` scripts pick both packages up through the `@web-games/*` filter.
5. This epic folder and epic 30 in `tasks/STATUS.md`.
6. `.agents/games/two-player-pack/`: `plan.md`, `README.md`, `decisions.md`, `status.md` (103 games) and `brand.md` (three names).

## Files owned

`apps-games/two-player`, `apps-games/two-player-core`, `scripts/games`, `knip.json`, `.github/workflows/web-games-ci.yml`, `bun.lock`, `package.json`, `tasks/epics/30-two-player-pack`, `tasks/STATUS.md`, `.agents/games/two-player-pack`, `.agents/resources/2026-12-14/two-player-pack/base/M1`.

## Acceptance Criteria

- [x] `bun run check`, `bun run typecheck`, `bun run web-games:test` and `bun run web-games:build` pass (or fail only with baseline failures).
- [x] Both packages exist with the documented layout, exports map, coverage tooling and dependencies; `bun install --frozen-lockfile` succeeds.
- [x] The registry entry and CI path lists are in place; registry, CI, affected and codegen tests pass with updated counts (codegen only fails on the missing `dart` binary).
- [x] The app boots to an empty home (unit test, Playwright test and a screenshot in the evidence folder).
- [x] This folder has README, STATUS, M0 to M3 and B01 to B10; `tasks/STATUS.md` lists epic 30.
- [x] `.agents/games/two-player-pack/` has plan, decisions, status and brand; no chess or web-kit file is modified.
