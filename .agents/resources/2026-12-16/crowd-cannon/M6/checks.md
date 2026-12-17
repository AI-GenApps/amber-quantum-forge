# M6 repo-wide checks (2026-12-16, worktree feat/crowd-cannon)

| Command | Result |
|---|---|
| `bun run check:ci` (biome, no write; `bun run check` would rewrite files other agents were editing) | pass (exit 0, 21 warnings and 2 infos, none in crowd-cannon files) |
| `bun run check:max-lines`, `check:doc-paths`, `check:banned-deps` | pass |
| `cd docs-internal && bun x --bun mintlify validate` | pass (build and validation) |
| `bun run typecheck` | pass (`typecheck.txt`) |
| `bun run web-games:build` | pass (`web-games-build.txt`) |
| `cd packages/api && bun test src/games/arcade` | pass, 105 pass, 8 skip, 0 fail (`api-arcade-tests.txt`) |
| `bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/cloudflare.test.ts` | pass, 26 tests (`registry-ci-cloudflare-tests.txt`) |
| `bun test --max-concurrency=1 scripts/games/` | 175 pass, 3 fail; the same 3 fail without the M6 changes (Dart toolchain not on PATH: formatter stability, native identities, Dart VM parity) (`scripts-games-tests.txt`) |
| `bun run games:cloudflare build crowd-cannon` | pass, 36 static files, `index.html` entry `/assets/index-*.js` verified by `checkSite` (`cloudflare-build.txt`) |
| `bun run web-games:test` (sequential, no exit on error, `CHESS_FAST=1`) | exit 1 only from `tide-tiles` (3 online tests, in the baseline) and `element-forge` (2 online tests). The element-forge failures reproduce on a clean `origin/main` checkout (same 2 tests), so they are pre-existing; the baseline did not list them because turbo stopped at tide-tiles. `crowd-cannon` 95 of 95 and `crowd-cannon-core` 137 of 137 pass (`web-games-test.txt`) |
