---
epic: 26-chess-release
task: M3-backend
status: todo
commit_scope: api
depends_on: [M0]
estimate: XL
owner: agent
---

# M3 Online chess backend: data model, routes, server clocks, ratings

## Goal

Build the server-authoritative online chess backend in `packages/api` and `packages/db`: matches,
rooms, matchmaking, server clocks, Elo ratings, an append-only event log with a publish hook for M4.
Learn from (do not copy) `packages/api/src/games/ludo`: store interface, memory store, Drizzle store,
routes, timeout sweep, cron route with `CRON_SECRET`, game tokens.

## Context / Decisions

- Auth: Firebase ID token to `POST /api/auth/exchange` to API JWT (Bearer); exchange accepts Firebase
  anonymous users. CORS is already `*` in `packages/api/src/index.ts`.
- Postgres is the source of truth. Never run `db:push` and never touch a remote database; generate
  the migration with `bun run db:generate` only.
- Moves are validated with `@web-games/chess-core` (legality, SAN, game end: checkmate, stalemate,
  repetition, 50-move, insufficient material). Make chess-core consumable from `packages/api`
  (workspace dependency, build exports) without changing its rules.
- Elo: K 32 while provisional (under 30 games), else 20; rated games only; aborted games are unrated.
- Chat is preset phrases only (enum ids), no free text.
- Do not add Vercel env vars and do not deploy.

## Implementation Checklist

- [ ] Register app id `chess` in `packages/api/src/games/contracts.ts`.
- [ ] Drizzle tables (prefix `chess_`): players/profile (uid, nickname, rating, games), matches (id, white/black uid, time control base+inc, status, result, reason, fen, pgn, white_ms, black_ms, turn_started_at, seq, rated, created/updated), match_events (match_id, seq, type, payload, created_at; append-only, used for replay), rooms (code, host, time control, expires), matchmaking tickets (uid, time control, rating, created, status). Generated migration, not pushed.
- [ ] Routes under `/api/games/chess` (Bearer API JWT; nickname set through a profile route, 3 to 20 chars validated server-side): create room (6-char code, invite link payload), join room, quick-match ticket create/poll/cancel (same time control, rating window widening over time), get match state (with seq), submit move `{matchId, clientMoveId, uci, expectedSeq}` idempotent on `clientMoveId`, resign, offer/accept/decline draw, abort (before both have moved), claim timeout, rematch offer/accept, preset chat phrase.
- [ ] Clocks: server computes elapsed from `turn_started_at`, applies increment after the move, flags at or below zero; flag vs insufficient mating material is a draw (FIDE). Lag compensation: credit capped at 300 ms per move from client-reported think time. Timeouts applied lazily on every read and write plus a cron sweep route registered in `apps/web/vercel.json` and protected by `CRON_SECRET`.
- [ ] Every state change appends a `match_event` with incrementing seq in the same transaction; expose an internal publish hook interface (no-op default) that M4 implements.
- [ ] Tests (`bun run test`, memory store, fake clock): illegal move rejected, duplicate `clientMoveId` ignored, stale `expectedSeq` rejected, exact increment math, exact flag timing, flag with insufficient material is a draw, abort rules, room join by code, matchmaking pairs the same control only, rating update math, auth required.
- [ ] Document in `docs-internal/architecture/chess-online.md` and add the routes to `docs-internal/openapi/api.yaml`.
- [ ] Record decisions in `.agents/games/chess/decisions-log.md`.

## Files Touched

- `packages/db/src`, `packages/db/drizzle`, `packages/db/package.json`
- `packages/api/src/games/chess`, `packages/api/src/games/contracts.ts`, `packages/api/src/index.ts`, `packages/api/package.json`
- `apps/web/vercel.json`
- `apps-games/chess-core/package.json`, `apps-games/chess-core/tsconfig.build.json`
- `docs-internal/architecture/chess-online.md`, `docs-internal/openapi/api.yaml`, `bun.lock`

## Acceptance Criteria

- [ ] Drizzle schema and generated migration for `chess_*` tables exist; nothing was pushed to any database.
- [ ] All listed routes exist, require a valid API JWT, and are covered by passing tests.
- [ ] The server rejects illegal moves (validated by chess-core), ignores a duplicate `clientMoveId`, and rejects a stale `expectedSeq`.
- [ ] Clock tests with a fake clock prove exact increment, exact flag time, the lag-compensation cap, and flag-vs-insufficient-material = draw.
- [ ] Every state change appends a `match_event` with strictly increasing seq in the same transaction; a publish hook interface exists with a no-op default.
- [ ] The cron sweep route is protected by `CRON_SECRET` and registered in `apps/web/vercel.json`; Elo math is tested.
- [ ] `bun run check`, `bun run typecheck`, `packages/api` tests and the `apps/web` build pass.

## Verification Commands

```
bun run check
bun run typecheck
cd packages/api && bun run test
bun run --filter '@web-games/chess-core' test
bun run --filter web build
```

## Out of Scope

WebSocket transport and Redis (M4), any client UI (M5), Vercel env changes, deployment, `db:push`.

## Commit message

`feat(api): online chess matches, rooms, matchmaking, server clocks and ratings [26-chess-release/M3]`
