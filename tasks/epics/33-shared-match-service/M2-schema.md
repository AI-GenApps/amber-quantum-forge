# M2 — Schema, Drizzle adapters, internal endpoints

Branch `feat/match-service/02-schema` from `01-core`.

## Build

- `packages/db/src/schema-match.ts` + export from `schema.ts`/index as the other schema files do. Tables in `architecture.md`. Migration `packages/db/migrations/0018_match_service.sql` generated with drizzle-kit (then hand-add the NOTIFY trigger function and the Ludo dedupe + partial unique index; keep the drizzle journal consistent).
- `packages/api/src/games/match/`:
  - `drizzle-scheduler.ts` (upsert/clear `match_deadlines` in the caller's tx), `memory-scheduler.ts` for tests.
  - `drizzle-telemetry.ts`, `memory-telemetry.ts`; telemetry writes never fail the caller's command (log and continue).
  - `transport.ts`: `NullTransport`, `FanoutTransport` (many transports), `RelayTransport` (HTTP POST with HMAC, 2 s timeout, no throw) — wired only when `MATCH_RELAY_URL` is set.
  - `advance-registry.ts`: `GameAdvanceHandler` registry by gameId.
  - `routes.ts`: `POST /api/games/internal/advance` (HMAC-verified, rate-limited, idempotent, returns next deadline), `POST /api/games/:gameId/matches/:matchId/relay-token` (normal auth; game adapter checks seat membership), `GET /api/games/match/cron/sweep-deadlines` (CRON_SECRET, batch 200, overdue > 5 s, ordered by due_at, each row its own tx, `FOR UPDATE SKIP LOCKED`), telemetry prune (> 90 days).
  - `generic-store.ts`: Drizzle store over the generic tables + `reference-game.ts` (a tiny turn-based test game: two seats, numbers race) used only in tests to prove create ticket → match → bot fill → turns → timeout → end through the generic path.
- Mount the routes in `packages/api/src/index.ts`; add the cron to `apps/web/vercel.json`.
- Postgres tests following the existing `*-postgres.test.ts` pattern (skipped without a DB, as the others are).

## Acceptance

- Migration applies cleanly on a fresh DB and on a DB at 0017 (document how it was checked).
- Advance endpoint rejects bad signature, stale timestamp, replayed nonce; is idempotent for the same version.
- All existing API tests pass.

## Review notes from M1

- `NonceStore.claim` is async-capable (`boolean | Promise<boolean>`). The advance endpoint runs on many serverless instances, so it must use a shared store, not `createNonceCache` (for example a `match_request_nonces` table with `INSERT ... ON CONFLICT DO NOTHING` and a TTL prune, or Redis `SET NX PX`). The in-process cache is for the relay and tests only. Nonces must be 32 lowercase hex characters (`bad_nonce` otherwise).
- The advance body field is `kind` (match, ticket or room), not `subjectKind`.
- Runtime needs the global Web Crypto API: Bun or Node >= 20.
- Persist generated personas with the seat; never recompute them from `personaSeed` on read, because any change to the name or avatar pool changes the result.
