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

- Before the partial unique index `ludo_matchmaking_tickets_searching_subject_unique` exists, the migration cancels all but each player's newest `searching` Ludo ticket (otherwise the index cannot be created).
- A trigger on `match_deadlines` calls `pg_notify('match_deadline', game_id || ':' || subject_id)` on every insert and update; the relay scheduler listens on that channel.

Apply it like any other migration (`bun run --cwd packages/db db:migrate`) before deploying API code that registers match adapters. No game registers a match adapter yet, so the sweep does nothing until one does; only the daily prune cron touches the new tables and answers 500 (harmless) until the migration is applied.
