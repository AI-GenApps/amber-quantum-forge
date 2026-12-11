# Task 00 evidence: scaffold, registry, CI, knowledge base, epic files

Date: 2026-12-10. Branch `feat/web-chess`. No browser, device, emulator or screenshot was used.

## What was built

- `apps-games/chess` (`@web-games/chess`) and `apps-games/chess-core` (`@web-games/chess-core`),
  dependencies exact-pinned to the `lantern-loops` set (no extra runtime dependency), `bun.lock`
  gained only the two workspaces (`bun install --frozen-lockfile` reports no changes).
- Registry: `chess` in `GAME_IDS` and a full `GAME_REGISTRY` entry (engine `web`, rendering `dom`,
  platforms android and ios, appId `app.w3dev.chess`, namespace `games.chess`).
- CI path filters (push and pull_request), `knip.json` workspaces, registry and workflow tests, plus the
  list assertions in `affected.test.ts` and `codegen.test.ts`. `biome.json` uses `apps-games/**` globs
  and needed no change.
- Knowledge base `.agents/games/chess/` (8 files) and epic `tasks/epics/25-web-chess/` (STATUS plus task
  files 01 to 08); Epic 25 line added to `tasks/STATUS.md`.

## Verified while planning

- The 20 opening lines in `content-plan.md` were replayed with an independent move generator
  (python-chess in a throwaway scratch install, since deleted): all legal, 10 plies each, 12 for the
  Scotch Game.
- The perft reference numbers quoted in task 01 (start position depths 1 to 4, positions 3 to 5 to
  depth 4, Kiwipete and position 6 to depth 3) were reproduced with the same generator.
- Store listing field lengths: short description 69 of 80, subtitle 28 of 30, keywords 87 of 100,
  promo 108 of 170, long description 1525 of 4000.

## Verification results

| Command | Result |
|---|---|
| `bun run --filter '@web-games/chess*' typecheck` | pass (both packages exit 0) |
| `bun run --filter '@web-games/chess*' test` | pass (core 2 files / 3 tests, app 2 files / 4 tests) |
| `bun run --filter '@web-games/chess' build` | pass (vite build, main chunk 11.65 kB gzip) |
| `bunx biome check apps-games/chess apps-games/chess-core` | pass, no fixes needed |
| `bunx biome check apps-games scripts/games` | pass, one pre-existing info in `merge-relay-deploy-workflow.test.ts` (`useIndexOf`, not touched) |
| `bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts` | pass (22 tests) |
| `bun test scripts/games/affected.test.ts` | pass |

Environment-only failures seen when running the wider `scripts/games` suite, unrelated to this change:
`codegen.test.ts` (formatter-stable test), `generate.test.ts` and `parity.test.ts` need `dart` and
`flutter` on PATH, which are not installed in this shell.
