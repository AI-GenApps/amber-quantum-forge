# Arcade Online Backend

## Overview

One generic backend for the five merge games (`tide-tiles`, `hex-hive`, `drop-fuse`, `merge-trails`, `element-forge`) and the real-time `crowd-cannon` (see [crowd-cannon-online.md](crowd-cannon-online.md)); bundle ids in `apps-games/arcade-contract/src/games.ts`). It lives in `packages/api/src/games/arcade`, is mounted at `/api/games/arcade` (`packages/api/src/index.ts`) and stores data in three Postgres tables (`packages/db/src/schema-arcade.ts`, migration `packages/db/migrations/0017_arcade_online.sql`). The wire types and limits are in `@web-games/arcade-contract` (`api.ts`), shared with the client package `@web-games/arcade-online`. The route list is in `openapi/api.yaml` (tag `arcade`).

The server never knows the rules of a game. It calls the game's headless core (`@web-games/<slug>-core`, the `GameCore` contract of `arcade-contract`) through a registry, so a game becomes fully supported by filling in its core; nothing in the backend changes.

## Authentication and identity

Every route needs `Authorization: Bearer <API JWT>` from `POST /api/auth/exchange` (Firebase anonymous users are accepted). The uid is the JWT `sub`; the same helper as chess (`verifyApiToken`) checks the token. Authentication runs before the game id is looked up, so an unauthenticated caller cannot probe which games exist. Rows are keyed by `(uid, game_id)`: a player's profile, save and daily results in one game are independent of every other game.

`GET profile` reports `linkedProviders` from the token's `provider` claim (`apple.com`, `google.com`; empty for a guest). The claim names the current sign-in only, so it lists at most one provider; a profile that linked both shows the one used now. The server stores no email or real name.

## Registry

`registry.ts` maps `game_id` to its core: `defaultArcadeRegistry` holds the six cores (read from each `<slug>-core` package's `core` export, filed under `core.gameId`), and `createArcadeRegistry(entries)` builds one for tests. An unknown id is `404 unknown_game`. Each entry has `dailyRequiresFinish` (true for all six games: a daily result only counts when the replayed game is over) and an optional `dailyMinScore` (1 for `crowd-cannon`: a lost battle is a finished run that scores 0 and is refused). While a core is still the stub of milestone B1 the routes work against the stub rules; the real core replaces it without touching the registry.

## Data model

| Table | Purpose |
| --- | --- |
| `arcade_players` | `(uid, game_id)` primary key, optional `display_name` shown on the leaderboard |
| `arcade_saves` | `(uid, game_id)` primary key, `revision` (rises by one per accepted write), `save_version` (the core's `saveVersion`), `payload` jsonb |
| `arcade_daily_results` | unique `(uid, game_id, date)`; `seed`, `moves` (the core's `encodeMoves` string), `score`, `best`, `moves_count`, `created_at`; index `(game_id, date, score desc)` serves the leaderboard |

The migration only creates these tables and indexes. It was generated with `drizzle-kit generate` and has not been applied to any shared or remote database.

## Cloud save

`PUT /:gameId/save` takes `{ baseRevision, version, payload }`. The write is one atomic statement that succeeds only when the stored revision equals `baseRevision` (0 meaning no row yet: an insert that does nothing when the row exists), so two devices racing on one revision cannot both win. The loser gets `409 { status: "conflict", save }` with the current cloud copy; when the cloud copy was deleted but the client claims a revision, `save` is revision 0 with the core's `emptySave()`. The payload is validated, and migrated, by `core.validateSave`; the stored and returned copy is the validated value, so unknown fields are dropped. Limits: the request body may be at most 256 KiB plus 1 KiB of envelope (checked on `Content-Length` and on the bytes read), and the JSON payload at most `MAX_SAVE_PAYLOAD_BYTES` (256 KiB) measured in bytes; larger is `413 payload_too_large`.

## Daily leaderboard

`POST /:gameId/daily` with `{ date, moves }` runs, in this order: `parseDailySubmit` (shape, 400), the date window (today or yesterday in UTC, else `date_out_of_window` 422), the per-player rate limit (12 per minute and game, in process memory, 429), `core.decodeMoves` and the move count limit (`invalid_replay` 422), `core.replay(core.dailySeed(date), moves, core.dailyOptions)` (`invalid_replay` for an illegal move, a move after the end, a bad encoding, or an unfinished game when `dailyRequiresFinish`). The seed is derived on the server and the stored `score`, `best` and `moves_count` are the replay's, so the client has no way to claim a better board or a higher number; any extra fields in the request are ignored.

A player keeps the best result per game and day. First result: created. Higher score: replaces the row (`improved: true`, new `created_at`). Equal or lower: `200 accepted: false` with the stored result, which also makes a retry after a lost response safe. Both paths are single SQL statements (`INSERT ... ON CONFLICT DO NOTHING`, then `UPDATE ... WHERE score < new`), so concurrent submissions cannot create two rows or lower a score.

`GET /:gameId/daily/leaderboard?date=` returns the top 50 and the caller's own entry (`me`) when ranked. Order: score descending, fewer moves, earlier `created_at`, uid; ranks are therefore 1..n without ties, and `rankOf` counts the rows ahead with the same ordering. A player without a display name shows as `Player 0000` to `Player 9999` (a hash of the uid; the uid itself is never sent). Display names: up to 24 letters, digits, spaces or `_ . ' -`, not unique.

## Account deletion

`DELETE /api/games/arcade/:gameId/account` deletes the caller's rows of one game from the three tables in one transaction; `DELETE /api/games/arcade/account` deletes every game. After deleting, if the caller has no arcade data left in any game, the route runs `removeArcadeIdentity`, which is chess's `removeChessIdentity` (`games/chess/account.ts`): a guest loses the platform rows and the Firebase user; a user with a linked Apple or Google login keeps them, because that login is shared with the other W3 Dev games. Both routes are idempotent. A failure of the identity removal is `503`; the data is already gone and a retry finishes the rest. Access tokens already issued stay valid until they expire (6 hours); the client drops them.

## Errors

Every error is `{ "error": { "code", "message" } }` with the codes of `ARCADE_ERROR_CODES`: 401 `unauthorized`, 400 `bad_request`, 404 `unknown_game`, 413 `payload_too_large`, 422 `invalid_replay` / `date_out_of_window`, 429 `rate_limited`, 503 `server_error` (unexpected failure; logged). The save conflict is the exception: its 409 body is the `PutSaveResponse` conflict shape the client merges.

## Tests

`bun test packages/api/src/games/arcade` or `cd packages/api && bunx vitest run src/games/arcade` (the `test` script of `@repo/api`). The suite runs on `InMemoryArcadeStore` with a test-only fake core (`__tests__/fake-core.ts`, whose legal moves depend on the seed, so a move list recorded on one board is invalid on another). `store-postgres.test.ts` runs the same store contract and an HTTP round trip on the real `DrizzleArcadeStore`; it is skipped unless `ARCADE_TEST_DATABASE_URL` points to a throwaway local database with the migrations applied. Each game adds `__tests__/<slug>.test.ts` when its core is real.

## Local server for end-to-end tests

`packages/api/scripts/arcade-dev-server.ts` runs the real routes on an in-memory store with a stand-in for the auth exchange, like `chess-dev-server.ts`:

```bash
API_JWT_SECRET=dev-secret-that-is-at-least-32-characters \
ARCADE_API_PORT=4110 bun packages/api/scripts/arcade-dev-server.ts
```

Environment: `ARCADE_API_PORT` (default 4110), `ARCADE_API_HOST` (127.0.0.1), `ARCADE_API_EXPIRES_IN`, `ARCADE_API_NOW` (an ISO timestamp that freezes the clock so a daily board is stable). `POST /api/auth/exchange` accepts only `{ "idToken": "e2e.<uid>" }` (never a real Firebase token), `POST /api/auth/refresh` rotates refresh tokens, `GET /dev/health` reports counters, `POST /dev/reset` empties the store. Rate limiting is effectively off and account deletion does not call Firebase.

## Legal pages

`apps/web/app/arcade/[game]/privacy` and `/support` serve the privacy policy and support page of each game (`/arcade/<slug>/privacy`); only the six game ids are valid (`dynamicParams = false`, anything else is a 404). The policy text is `docs-public/legal/arcade-privacy-policy.md`; `privacy-content.tsx` carries the same text, so edit both. The store names in `apps/web/app/arcade/games.ts` are working names that must match each game's `brand.ts` once the owner confirms them.
