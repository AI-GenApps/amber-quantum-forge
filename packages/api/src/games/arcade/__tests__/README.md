# Arcade API tests

Tests of the generic arcade backend (`../routes.ts`). They run on `InMemoryArcadeStore` with a
test-only fake core injected into the registry (`fake-core.ts`), so no database and no real game
rules are involved. `store-postgres.test.ts` runs the real Drizzle store against an isolated local
PostgreSQL and is skipped unless `ARCADE_TEST_DATABASE_URL` is set; never point it at a shared or
remote database.

Each game adds `<slug>.test.ts` here when its core is real: replay a recorded winning and a losing
move list through the default registry (`defaultArcadeRegistry`) and the daily route, and assert the
stored score equals `core.replay(...)`. Use `harness()` from `harness.ts` for the app, tokens and
clock.

```bash
cd packages/api
bun test src/games/arcade
```
