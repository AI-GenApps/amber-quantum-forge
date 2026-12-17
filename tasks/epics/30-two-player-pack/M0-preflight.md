---
epic: 30-two-player-pack
task: M0-preflight
status: built
commit_scope: two-player
depends_on: []
estimate: S
owner: agent
---

# M0 — Preflight

## Goal

Make sure the machine and the repo are ready, and record which checks already fail before any epic change, so that only new failures are blamed on the epic.

## Checklist

1. `git fetch origin`; create the base worktree on `feat/two-player/base` from `origin/main`; `bun install`.
2. Run the baseline checks: `bun run check:ci`, `bun run typecheck`, `bun run web-games:test`, `bun run web-games:build`, the four script tests (`registry-web`, `web-games-ci-workflow`, `affected`, `codegen`) and `bunx biome check apps-games scripts/games`.
3. Record the results. Known baseline failure: `codegen.test.ts` needs the `dart` binary.

## Files owned

None; this step changes no tracked file.

## Acceptance Criteria

- [x] Worktree exists on `feat/two-player/base` and `bun install --frozen-lockfile` succeeds.
- [x] The baseline of check results is recorded and handed to every later step.
