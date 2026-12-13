---
epic: 28-web-solitaire
task: M4-backend
status: built
commit_scope: solitaire
depends_on: [M2-core-rules-and-solver]
estimate: L
owner: agent
---

# M4 — Backend: routes, additive migration, sync, leaderboard and account deletion

## Goal

Server support for the online layer, production-safe on the live backend (Vercel project
`mobile-games-backend`; `apps/web` hosts the Hono API at `/api/*`). Modelled on
`packages/api/src/games/chess`, `packages/db/src/schema-chess.ts` and `apps/web/app/api/chess`. Runs in
parallel with M3 (disjoint files).

## Checklist

- `packages/db/src/schema-solitaire.ts` and its export in `packages/db/src/schema.ts`; one drizzle
  migration that is **additive only**: new `solitaire_*` tables and indexes, never an ALTER or DROP of an
  existing object. Never run `db:push` or `db:migrate` against any remote database; tests use a local
  throwaway database only.
- `packages/api/src/games/solitaire`: profile (create on first authenticated call, nickname), cloud save
  (versioned blob with a server version stamp, last-writer-wins with conflict reply), daily-deal
  leaderboard (submit a move log; the server replays it with `@web-games/solitaire-core` and stores the
  validated moves, time and score; read top N and the player's rank), account deletion (removes the
  player's rows, revokes refresh tokens, deletes the Firebase user; leaderboard rows become "Deleted
  player"), rate limits and input size limits.
- Reuse the existing `POST /api/auth/exchange`; no new auth scheme.
- Mount under `/api/solitaire/*` through the existing catch-all (`apps/web/app/api/solitaire` only if a
  dedicated route is required as for chess).
- OpenAPI additions in `docs-internal/openapi/api.yaml` and an architecture page
  `docs-internal/architecture/solitaire-online.md`; privacy policy draft in
  `docs-public/legal/` is M6's.
- CI: add the backend paths (`packages/api/src/games/solitaire/**`, `packages/db/src/schema-solitaire.ts`,
  `apps/web/app/api/solitaire/**`) to both path filters of `.github/workflows/web-games-ci.yml` together
  with the matching expectation in `scripts/games/web-games-ci-workflow.test.ts`, and a solitaire step in
  the API job if the chess job pattern needs it. Those two files belong to M1 and are the only
  out-of-fence edits M4 may make.

## Files owned

`packages/api/src/games/solitaire/**`, `packages/api/test/**` (solitaire files only),
`packages/db/src/schema-solitaire.ts`, `packages/db/src/schema.ts` (one export line),
`packages/db/migrations/**` (the new migration only), `apps/web/app/api/solitaire/**`,
`docs-internal/architecture/solitaire-online.md`, `docs-internal/openapi/api.yaml` (solitaire paths only),
`.github/workflows/web-games-ci.yml` and `scripts/games/web-games-ci-workflow.test.ts` (path filters only),
`.agents/resources/2026-12-13/solitaire/M4/**`.

## Acceptance Criteria

- [ ] The migration contains only `CREATE TABLE` and `CREATE INDEX` statements for new `solitaire_*` objects (a test greps the migration and fails on `ALTER`, `DROP`, `TRUNCATE` or any existing table name).
- [ ] Every route requires the API JWT; unauthenticated calls return 401; inputs are validated with size limits; rate limits are tested.
- [ ] Cloud save: round trip, stale-version conflict reply, size limit, user isolation (user A cannot read B).
- [ ] Leaderboard: a valid recorded win is accepted and ranked; an illegal, truncated or tampered log is rejected; the daily deal seed is derived server-side from the date, never trusted from the client; ranking order is moves then time.
- [ ] Account deletion removes all the player's rows and is idempotent; leaderboard rows keep a "Deleted player" label.
- [ ] New API tests pass against a local PostgreSQL; the baseline chess realtime failures (`vi.setSystemTime`) are unchanged and not caused by M4.
- [ ] OpenAPI and architecture docs describe every route; `bun run check:doc-paths` and mintlify validation pass.
- [ ] No Vercel env change, no remote DB command and no deploy happened (the milestone log states the commands run).

## Verification Commands

```
cd packages/api && bun test src/games/solitaire
bunx biome check packages/api packages/db apps/web/app/api
bun run typecheck
bun test --max-concurrency=1 scripts/games/web-games-ci-workflow.test.ts
```

## Out of Scope

Client code (M5), any change to chess routes, tables or schemas, realtime or WebSockets.

## Commit message

`feat(solitaire): backend routes, additive migration, sync and leaderboard [28-web-solitaire/M4]`
