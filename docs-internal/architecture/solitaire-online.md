# Solitaire Online Backend

## Overview

Optional online layer of the Solitaire pack (`apps-games/solitaire`: Klondike, Spider, FreeCell). The game is fully playable offline; the backend only adds a cloud copy of the save, a display name, a daily-deal leaderboard and in-app account deletion. It lives in `packages/api/src/games/solitaire` and is mounted by `apps/web` at `/api/games/solitaire` (see `packages/api/src/index.ts`, before the generic `/games` routes). Postgres (Drizzle, `solitaire_*` tables, `packages/db/src/schema-solitaire.ts`) is the store. Every rule decision (replay of a move list, the certified daily deal, save validation and migration) comes from `@web-games/solitaire-core`, the same package the client uses; `@repo/api` depends on it as `workspace:*`, exactly like `@web-games/chess-core`. The route list is in `openapi/api.yaml` (tag `solitaire`). Modelled on [Chess Online](./chess-online.md).

## Authentication and identity

Every route requires `Authorization: Bearer <API JWT>` from `POST /api/auth/exchange` (Firebase anonymous guests and linked Apple or Google users alike). The uid is the JWT `sub`; there is no way to name another uid. A missing, malformed, expired or wrongly signed token answers 401 `solitaire_authentication_required` before any parsing or database work. `account.kind` (`guest`, `apple`, `google`, `other`) is derived from the token's `provider` claim by the chess helper `accountKindFor`. No email or real name is ever stored or returned.

## Data model

Migration `packages/db/migrations/0015_solitaire_online.sql` (generated with `drizzle-kit generate`, never pushed) is additive only: three `CREATE TABLE` and one `CREATE INDEX`, nothing else (`migration.test.ts` fails on any `ALTER`, `DROP`, `UPDATE`, `DELETE`, `INSERT` or `TRUNCATE`, and on a journal or snapshot chain that does not follow 0014). Nothing touches an existing object.

| Table | Key | Columns |
|---|---|---|
| `solitaire_players` | `uid` | `display_name`, `created_at`, `updated_at` |
| `solitaire_saves` | `uid` | `schema_version`, `payload` (jsonb), `revision` (>= 1), `updated_at` |
| `solitaire_daily_results` | `(uid, date, variant)` | `seed` (bigint), `moves`, `time_ms`, `score`, `move_list`, `created_at` |

`solitaire_daily_results_board_idx` on `(date, variant, moves, time_ms, created_at)` serves the leaderboard. None of the tables has foreign keys: `uid` is the Firebase uid string, like `chess_players.uid`. `date` is a UTC calendar day `YYYY-MM-DD` and `variant` one of `klondike`, `spider`, `freecell`.

## Profile

`GET /games/solitaire/profile` creates the player lazily with a generated display name `Player1234`. `PUT` sets `displayName` (2-20 ASCII letters, digits, `_`, `-`, single spaces between words; trimmed). Names are not unique: the leaderboard shows a rank, not an identity. Errors: 400 `solitaire_invalid_display_name`, 400 `solitaire_invalid_request` for a body that is not a JSON object.

## Cloud save and conflicts

`GET /save` answers `{ save: null }` until the first write, then `{ save: { revision, schemaVersion, payload, updatedAt } }`.

`PUT /save` takes `{ baseRevision, schemaVersion, payload }` and is a compare-and-set on the revision: it succeeds only when `baseRevision` equals the stored revision (0 when no row exists) and stores revision `baseRevision + 1`. In Postgres this is one statement: `INSERT ... ON CONFLICT DO NOTHING` for the first write and `UPDATE ... WHERE uid = ? AND revision = ?` afterwards, so of two concurrent writers from the same revision exactly one wins. The loser gets `409 solitaire_save_conflict` with the current row as `server` (null when the account has no save), so the client can merge and retry with the server's revision. This replaces the "last writer wins" wording of the M1 product note: the server never overwrites a newer copy without the client having seen it.

The payload is not stored as sent. It is migrated from `schemaVersion` (1 up to the core's `SAVE_VERSION`, currently 2; a newer version is refused with 400) with `migrateSaveData` and normalised with the core's `parseSave`/`validateSave`: fields are repaired, cosmetics the stars have not unlocked are dropped, unknown keys are discarded and an in-progress game is kept only if its move log replays legally and is not already won. The normalised save is what is stored and returned, always with the current `schemaVersion`. A payload that is not an object or cannot be migrated answers 422 `solitaire_invalid_save`.

Limits: the body may be at most 131072 bytes (`MAX_SAVE_BODY_BYTES`), checked against `Content-Length` and against the real byte length of the text; larger answers 413 `solitaire_payload_too_large`. The cap also bounds the replay work of the validator.

## Daily results

`POST /games/solitaire/daily/result` takes `{ date, variant, moves, timeMs }`. The client sends no seed, score or move count; if it does, they are ignored. The server:

1. validates the shapes (400): `date` is a real `YYYY-MM-DD`, `variant` is known, `moves` is a compact move encoding (3 URL-safe characters per move, 1 to 4000 moves), `timeMs` an integer;
2. checks the date is open (422 `solitaire_daily_unavailable`): the current UTC day or the day before it (`DAILY_GRACE_DAYS`, so a game that crossed midnight UTC still counts); future dates are refused;
3. re-derives the deal with the core's `dailyDeal(variant, date)` (generator `sol-daily-1`, certified seed lists), so the seed and options come from the server only;
4. answers 409 `solitaire_daily_already_submitted` if the caller already has a row for (date, variant), returning the stored result and rank;
5. replays `moves` on that deal with the core's `replay()`; any failure (`illegal-move`, `bad-move`, `bad-encoding`, `after-win`) or a line that does not win (`not-won`) answers 422 `solitaire_result_rejected` with `reason` (and `index` for replay failures) and stores nothing;
6. applies the time sanity bounds: at least 1000 ms and 50 ms per move, at most 24 h (`reason: "time"`);
7. stores moves, score and seed as computed by the replay, with the compact move list, and answers 201 `{ result, rank, total }`. A race on the primary key (two concurrent submissions) is a unique-conflict no-op that also answers 409.

The time bounds are a plausibility check, not an anti-bot control: a script can still replay the certified solution and report a plausible time. The move count and score are exact; time is client-reported. The leaderboard ranks by fewest moves first because that is the verifiable quantity.

## Leaderboard

`GET /games/solitaire/daily/leaderboard?variant=&date=&limit=` returns `{ date, variant, total, entries, you }`. `date` defaults to today (UTC) and may not be in the future; `limit` is 1 to 100 (default 20). Order: fewest moves, then fastest time, then earliest `created_at` (then uid as a stable tiebreak), so every row has a distinct rank. `you` is the caller's own row with its rank even when it is outside the top `limit`, or null. Entries carry the display name only; no uid is returned. The rank of a row outside the page is `1 + count(rows strictly before it)` computed in SQL with a row comparison against the caller's own row (no timestamp round trip through JavaScript).

## Account deletion

`DELETE /games/solitaire/account` answers `200 { "deleted": true }` and is idempotent. `deleteAll(uid)` removes the uid's rows from `solitaire_daily_results`, `solitaire_saves` and `solitaire_players` in one transaction (the leaderboard entries disappear with them), then the route runs the same platform half as chess (`removeChessIdentity` in `games/chess/account.ts`): revoke the user's refresh tokens, delete the uid's `auth` row and the `users` row when unshared, and delete the anonymous Firebase user; an Apple or Google login (which the other W3 Dev games share) is kept. A failure there answers 503 `solitaire_account_deletion_incomplete`; the Solitaire rows are already gone and a retry finishes the rest. Access tokens already issued stay valid until they expire (6 hours); the client must drop them. Deletion is a full delete, not anonymisation: unlike chess there is no opponent whose history references the player.

## Code layout

| File | Role |
|---|---|
| `contracts.ts` | wire and record types, limits |
| `errors.ts` | `SolitaireError` with `solitaire_*` codes |
| `validation.ts` | body and query parsing, save migration and normalisation |
| `service.ts` | profile, save, daily, leaderboard, deletion rules on a `SolitaireStore` |
| `store.ts`, `memory-store.ts`, `drizzle-store.ts` | store interface, in-memory twin for tests, Postgres implementation |
| `account.ts` | account kind and identity removal (reuses chess) |
| `routes.ts` | Hono routes, auth middleware, body reading and size limits |

## Tests

`bun run test` in `packages/api` (vitest) and `bun test src/games/solitaire` (with `API_JWT_SECRET` set; vitest gets it from `test/setup.ts`):

- `routes.test.ts`, `daily.test.ts`, `account.test.ts`, `mount.test.ts`: every route on the in-memory store: 401 without a valid token, validation, save conflicts and normalisation, size limits, the certified winning line of each variant's daily deal accepted, forged and invalid move lists rejected, duplicate and out-of-window submissions, leaderboard ordering and caller rank, deletion completeness and idempotence.
- `migration.test.ts`: the migration is create-only and the journal and snapshot chain is consistent.
- `drizzle-postgres.test.ts`: the same behaviours on a real PostgreSQL (concurrent compare-and-set, concurrent duplicate submission, SQL ranking, deletion across all three tables, constraints). Skipped unless `SOLITAIRE_TEST_DATABASE_URL` points at a throwaway database on `localhost`/`127.0.0.1` (the suite applies the 0015 migration if the tables are missing, empties the three Solitaire tables and refuses any other host). It never runs against a shared or remote database:

```bash
initdb -D "$TMPDIR/solitaire-pg" -A trust -U postgres
pg_ctl -D "$TMPDIR/solitaire-pg" -o "-p 54329 -k /tmp" start
createdb -h 127.0.0.1 -p 54329 -U postgres solitaire_test
SOLITAIRE_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:54329/solitaire_test \
  API_JWT_SECRET=test-secret-that-is-at-least-32-chars-long-for-test \
  bun test src/games/solitaire/drizzle-postgres.test.ts
```

## Operations

The migration must be applied to the production database by the owner's normal process before the first request (the routes answer 503 `solitaire_unavailable` while the tables are missing). It is additive, so it can be applied ahead of the deploy without affecting any running code. No new environment variables, cron jobs or Vercel settings are needed. Rate limiting is the platform's; the per-request cost is bounded by the body limits (save validation replays at most the in-progress games inside a 128 KiB body, a daily replay at most 4000 moves).
