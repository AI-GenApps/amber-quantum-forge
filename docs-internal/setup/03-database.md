# 03 — Database

This project uses [Drizzle ORM](https://orm.drizzle.team/) with PostgreSQL.

## Recommended hosting

[Neon](https://neon.tech) — serverless Postgres with a free tier. Create a project and copy the connection string.

## Connection string format

Keep `DATABASE_URL` as the provider-supplied Postgres URI (for example from Neon, Supabase, or RDS).
Store the exact value only in deployment environment variables.

Set this as `DATABASE_URL` in `.env`.

## Reproduce the game API test database

Point `DATABASE_URL` at a fresh local test database and run `bun run --cwd packages/db db:migrate` from the repository root. This applies the committed migrations used by web game CI. Use a separate database for schema experiments.

## Direct schema setup for a disposable database

```bash
cd packages/db
bun run db:push
```

This applies the schema directly without generating migration files (suitable for a fresh database).

## After schema changes

```bash
cd packages/db
bun run db:generate   # generate SQL migration files
bun run db:push       # apply to database
```

## Viewing data

```bash
cd packages/db
bun run db:studio     # opens Drizzle Studio in browser
```

## Schema location

Start at `packages/db/src/schema.ts`. Game-specific definitions include `schema-arcade.ts`, `schema-chess.ts`, `schema-match.ts` (shared match service) and `schema-solitaire.ts` in the same directory.

Tables:
- `users` — application users
- `auth` — Firebase auth links
- `device_registrations` — push notification tokens
- `app_config` — freeform JSONB key-value config store

## Shared match service (migration 0018)

`0018_match_service.sql` adds `match_deadlines`, `match_telemetry`, `relay_heartbeats`, `match_request_nonces` and the generic `match_*` game tables. It is hand-extended after generation, so keep these parts when regenerating:

- Before the partial unique index `ludo_matchmaking_tickets_searching_subject_unique` exists, the migration cancels all but each player's newest `searching` Ludo ticket, whatever its mode or coin tier (otherwise the index cannot be created). Ludo's `createTicket` applies the same rule to new searches.
- A trigger on `match_deadlines` calls `pg_notify('match_deadline', game_id || ':' || kind || ':' || subject_id)` on every insert, update and delete (the old row is used on delete, so the relay drops a cleared timer); the relay scheduler listens on that channel.

### How migration 0018 is verified

- Fresh database: every `db:migrate` run in CI applies 0000 to 0018 to an empty `postgres:16.15` database (the chess, arcade and solitaire API jobs in `.github/workflows/web-games-ci.yml`), and `match-postgres.test.ts` then runs against it.
- Database at 0017: the chess API job also runs `bun run --cwd packages/db db:verify-match-upgrade` (`packages/db/scripts/verify-match-upgrade.ts`). It creates a scratch database, migrates it to 0017 using a journal cut at that entry, inserts duplicate searching Ludo tickets, applies 0018 with the real migrations folder, and asserts that only each player's newest searching ticket stays `searching`, other statuses are untouched, a further duplicate is rejected by the partial unique index, and the NOTIFY trigger is defined for insert, update and delete (`match-postgres.test.ts` checks the same definition; the PGlite run below observed the payloads). Run it locally against any throwaway PostgreSQL server with `DATABASE_URL` set (it never touches the database named in the URL).
- Local, without PostgreSQL: the same sequence (fresh apply to 0017, seed duplicates, apply 0018, check the dedupe result, index, and the three NOTIFY payloads) was run once against PGlite 0.2.17 (PostgreSQL 16 compiled to WASM) while preparing this change. That is a convenience check, not a CI gate.

Ludo after 0018: a player can hold one `searching` ticket. Creating a ticket for a different mode, seat count or coin tier cancels the older searching ticket in the same transaction (a searching ticket holds no stake, so nothing is refunded), and a race between two creates answers 409 `ludo_ticket_conflict` instead of an outage.

Apply it like any other migration (`bun run --cwd packages/db db:migrate`) before deploying API code that registers match adapters. Ludo registers its adapter from milestone 3 on, so the deadline sweep and every Ludo write need migrations 0018 and 0019 applied first (see below).

## Ludo on the match service (migration 0019)

`0019_ludo_persona.sql` adds two nullable columns: `ludo_players.persona` (jsonb `{name, avatarId}`) and `ludo_rooms.owner_profile_name` (text). `persona` is set for every seat created after the deploy, human or bot, so a client cannot tell the two apart by whether a seat has a name and avatar. Existing rows stay `NULL` and the migration needs no backfill: a seat without a stored persona gets the same deterministic persona derived from its match id and seat on read. `owner_profile_name` holds a private-room owner's own profile name (sanitized, at most 20 characters) from room creation until the room's first join forms the match; it is `NULL` for every other room.

> **Strict ordering: apply 0018 and 0019 BEFORE deploying the API of milestone 3.** There is no tolerance for a missing column. Every Ludo request fails on a database without 0019, not only bot-fill or rooms, because the Ludo stores select and write `ludo_players.persona` and `ludo_rooms.owner_profile_name` on every read and write of those tables (Drizzle selects every schema column). Run `bun run --cwd packages/db db:migrate` against production first, confirm both columns exist, then deploy. Rolling the API back needs no schema change (the columns are additive and nullable).

The Ludo stores write `match_deadlines` and `match_telemetry` in the same transaction as the Ludo rows (a failure there is logged as `ludo_match_service_write_failed` and never fails the player's request).

How Ludo uses the shared tables:

- `match_deadlines` rows have `game_id = 'ludo'` and a subject id of `<environment>:<match id | ticket id | room code>` because the table is shared by the debug, staging and production environments. An active match's version is its `revision`; ticket and room deadlines have version 0.
- Matches that were already active before the deploy have no deadline row until their next write. The existing Ludo timeout cron (`sweepTimeouts`) stays and covers them.
- Bot-fill: the wait is jittered per ticket between 15 and 28 seconds (`LUDO_BOT_FILL_POLICY` in `@repo/match-core`). `LUDO_MATCHMAKING_BOT_FILL_SECONDS`, when set to a positive number, still overrides it with a fixed wait. Unset, the default is no longer a fixed 20 seconds. Coin tables are never bot-filled.
- Seat privacy: clients no longer learn which seat is a bot. A seat's `subject` is the caller's own uid on their own seat (for ONE more release; clients find their seat by the state's `your_seat` field) and an opaque `seat_...` id elsewhere; `seat_id`, `display_name` and `avatar_id` are additive fields. The Firestore match document holds only the opaque wire view: access is a per-uid document at `.../matches/{matchId}/access/{uid}` that the server writes for each human seat and the Firestore rules check with `exists()`, so no co-player uid appears in anything a client can read. `playerSubjects` and its HMAC padding are gone. Deploy `apps-native/games/ludo/firebase/firestore.rules` together with this API (a human step); until both are live the client reads through polling. Private rooms show each player's own profile name (sent as `display_name` on room create and join); public matchmaking, including coin tables, shows generated personas. See the Decided section of `tasks/epics/33-shared-match-service/bot-policy.md`.
- Ticket scope: create, poll and cancel load only the ticket asked for plus the caller's own `searching` ticket (served by the partial unique index on `(environment, subject)` where `status = 'searching'`), never a subject's finished ticket history. There is no per-instance poll throttle: a ticket past its bot-fill moment is filled by its deadline, by a poll-triggered sweep or by the cron sweep, and the sweep takes the shared matchmaking advisory lock and returns at once when another sweep holds it.
- Tests: `match-service-postgres.test.ts` runs only when `MATCH_TEST_DATABASE_URL` is set, and the Ludo Drizzle suites (`drizzle-postgres`, `admin-m2b-postgres`, `account-data-postgres`, `economy-drizzle-capped-postgres`) run only when `LUDO_TEST_DATABASE_URL` is set. The chess API job in `web-games-ci.yml` sets both against its throwaway database after `db:migrate`, and the API vitest config then runs test files one at a time. None of them ran locally (no PostgreSQL here); CI is the first run.

## Chess on the match service (migration 0020)

`0020_chess_match_service.sql` adds `chess_matches.bot_color` and `chess_matches.bot_persona` (a server bot seat and its persona), `idempotency_key` on `chess_matchmaking_tickets` and `chess_rooms` with partial unique indexes on `(uid, idempotency_key)` and `(host_uid, idempotency_key)`, and two checks on `chess_matches`: `bot_color` is `white`, `black` or null, and `bot_color` and `bot_persona` are set together. All columns are additive and nullable.

> **Strict ordering: apply 0020 BEFORE deploying the API of milestone 4.** Every chess read and write selects the new columns (Drizzle selects every schema column), so the API fails on a database without them. Run `bun run --cwd packages/db db:migrate` first, confirm the columns exist, then deploy. Rolling the API back needs no schema change. `chess_matches` rows from before the migration have no bot seat and stay valid under both checks.
