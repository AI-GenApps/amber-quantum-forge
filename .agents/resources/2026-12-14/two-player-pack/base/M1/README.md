# base M1 evidence

- `empty-home.png`: the app booting to the empty home at 390x844 (header, archetype tabs, empty catalog message).
- `app-tests-and-e2e.txt`: Vitest and Playwright output for `@web-games/two-player`.
- `core-coverage.txt`: Vitest with v8 coverage for `@web-games/two-player-core`.
- `script-tests.txt`: registry-web, web-games-ci-workflow, affected and codegen tests. The one failure is `codegen.test.ts` needing the `dart` binary, the same as the recorded baseline.
- `web-games-test-summary.txt`, `typecheck.txt`, `frozen-lockfile.txt`: root script results.
