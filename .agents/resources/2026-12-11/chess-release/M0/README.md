# M0 evidence

- Merge: origin/main merged into feat/web-chess (3879beff merge commit, no conflicts). `git merge-base --is-ancestor origin/main HEAD` exits 0.
- bun install: no changes after the merge.
- chess-core tests: chess-core-test.txt (exit 0). chess tests: chess-test.txt (49 files, 652 tests, exit 0). bun run check: bun-run-check.txt (exit 0; one pre-existing Biome info about findIndex in a CI workflow test, unrelated).
