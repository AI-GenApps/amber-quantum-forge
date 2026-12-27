---
status: completed
commit_scope: two-player
depends_on: []
---

# 01 — Define the online boundary and test harness

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Start here.

## Files touched or referenced

apps-games/two-player/src/{catalog,shell,loop}, packages/duo-protocol, apps-games/two-player/test

## Implementation checklist

- [x] Inventory the catalog from entries/index.ts. Record kind, input shape, hidden information, Table or FullTable use and seat geometry. Use explicit opt-in with every game disabled initially.
- [x] Define versioned schemas, stable error codes, compatibility ID, session transitions and injectable clock, room client and peer transport. Add shared good and bad wire fixtures.
- [x] Build an in-memory two-peer harness with deterministic delay, loss, reordering and clock skew. Capture baseline local play, bot and scoreboard behavior.
- [x] Prove unsupported games stay local, malformed frames fail closed and the offline build opens no network connections. Run protocol tests and both game package suites.
- [x] Run the shared checks, record evidence and update this task and the status table.

Verified the 104-row catalog snapshot, protocol tests, 5,954 core tests and app suites (eight timing-sensitive suites passed on isolated rerun). Offline origin checks live in e2e/helpers.
