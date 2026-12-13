# Hex Hive G4 evidence

Logs of the checks run for the online integration (fake identity and fake fetch only, no real Firebase project):

- `check.log`: `bun run check` (Biome), exit 0
- `typecheck.log`: `bun run --filter '@web-games/hex-hive*' typecheck`, exit 0
- `test.log`: `bun run --filter '@web-games/hex-hive*' test` (core 116 tests, app 123 tests), exit 0
- `build.log`: `vite build` of `apps-games/hex-hive`, exit 0

New tests: `test/merge.test.ts` (merge cases), `test/online.test.tsx` (hidden without config, account sheet sign-in / sign-out / delete,
daily payload equals `core.encodeMoves` and is replayed by a fake server using the real core, leaderboard on the Daily screen, cloud sync both ways,
play with every request failing), `test/no-network.test.ts` (source scan: network code and env reads live only in `src/online/index.ts`).
