# Merge Trails G1 evidence

- `core-tests.txt`: vitest run of `@web-games/merge-trails-core` (9 files).
- `core-test-coverage.txt`: same run with v8 coverage (99.7% lines, 98.8% branches).
- `solver-table.txt`: output of `bun scripts/solve-levels.ts` (beam 6000, depth 90): all 40 levels solved, with the shortest win found, star thresholds and move limit.
- `api-arcade-tests.txt`: `bun test src/games/arcade` in `packages/api` (includes `merge-trails.test.ts`).
- `typecheck.txt`, `biome.txt`: tsc and Biome results.
