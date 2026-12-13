# Epic 29 B1 evidence (2026-12-13)

Commands run in the worktree `merge-games-base`:

| Command | Result |
|---|---|
| `bun install --frozen-lockfile` | passes, no changes |
| `bun run check` (Biome) | passes (one pre-existing info) |
| `bun run typecheck` (turbo, 53 tasks) | passes |
| `bun run web-games:typecheck`, `web-games:test`, `web-games:build` | pass; per-package test counts in `web-games-test-summary.txt` |
| `bun run --filter @web-games/<slug>-core test:coverage` (five cores) | stub coverage about 95% |
| `apps-games/arcade-contract` `test:coverage` | `arcade-contract-coverage.txt` (95.7% statements) |
| `bun test scripts/games/{registry-web,web-games-ci-workflow,affected,codegen}.test.ts` | `script-tests.txt`: all pass except the baseline `dart` not on PATH failure |
| `bun run knip:ci` | no finding in any new package (`knip-new-findings-count.txt` = 0); remaining findings are pre-existing |
| `vite preview` of each app | HTTP 200 on 4031 to 4035 |
| `mintlify validate` (docs-internal) | passes; no warning for `gaming/merge-games` |
