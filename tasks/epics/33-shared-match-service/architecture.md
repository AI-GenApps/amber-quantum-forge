# Architecture — shared match service

> The maintained version of this design is [`docs-internal/architecture/match-service.md`](../../../docs-internal/architecture/match-service.md) (plus [`match-relay.md`](../../../docs-internal/architecture/match-relay.md) for the relay protocol and clients). This file is the original plan and is no longer updated.

## Data flow

```
client ──HTTP command──▶ Vercel API (Hono, game rules) ──tx──▶ Postgres
   ▲                          │  after commit                     │ NOTIFY match_deadline
   │                          ▼                                   ▼
   └──── WebSocket ◀── relay.zyberstudio.com ◀── LISTEN + SELECT due deadlines
                         │ timer fires
                         └──HMAC POST /api/games/internal/advance──▶ API (idempotent)
```

- Commands always go to the API over HTTP. The relay never runs game rules.
- After commit, the API calls `MatchTransport.publish` → `RelayTransport` POSTs signed frames to the relay, which fans out to sockets in room `<gameId>:<matchId>`. Existing transports (Firestore for Ludo, Vercel WS/Redis for Chess) keep publishing too until removed in a later epic.
- Deadlines: every state change that creates a due moment (turn timeout, bot turn, ticket bot fill, room expiry, first-move window) upserts a row in `match_deadlines` in the same transaction. A trigger issues `pg_notify('match_deadline', game_id||':'||kind||':'||subject_id)` on insert, update and delete (a delete tells the relay to drop its timer).
  - The `subject_id` may itself contain `:` (Ludo's are `<environment>:<id>`, because the table is shared by all environments). The relay must parse the notification payload with `parseDeadlineNotify(payload)` from `@repo/match-core`, which splits only on the first two colons (game id, kind) and keeps the rest as the subject id. A plain `split(":")` truncates such ids. Game ids never contain `:`.
- The relay scheduler (leader via `pg_try_advisory_lock` on a dedicated session; standby instances wait) loads due rows, keeps an in-memory timer heap, reacts to NOTIFY, and on fire POSTs `/api/games/internal/advance {gameId, kind, subjectId, version}`. The API applies the game's lazy updates (already idempotent) and rewrites or deletes the deadline.
- Fallback: Vercel cron (every minute) calls the generic `/api/games/match/cron/sweep-deadlines`, which advances rows overdue by more than 5 s. Lazy updates on read stay. Relay down ⇒ games behave like today.

## Core ports (`@repo/match-core`)

```ts
type GameId = string;                     // "ludo" | "chess" | future
interface DeadlineRef { gameId: GameId; kind: "match" | "ticket" | "room"; id: string; dueAt: string; version: number }
interface MatchScheduler { upsert(tx, ref: DeadlineRef): Promise<void>; clear(tx, ref: Omit<DeadlineRef,"dueAt"|"version">): Promise<void> }
interface MatchTransport { publish(frame: RelayFrame): Promise<void> }          // fire-and-forget after commit, never throws
interface MatchTelemetry { record(tx | null, event: MatchTelemetryEvent): Promise<void> }
interface GameAdvanceHandler { gameId: GameId; advance(ref, nowIso): Promise<{ next?: DeadlineRef | null }> }
```

Pure policies: `matchmaking/` (grouping by queue key, oldest-first, widening rating window, bot-fill eligibility: `allowBots && !staked && !rated && waitedMs >= botFillAfterMs`), `clock/` (turn deadline, grace, miss counting, forfeit vs takeover decision table), `bots/` (persona generation, think-time sampler, mistake policy), `relay/` (frame types, room keys, relay token sign/verify, HMAC request signing with timestamp + 60 s skew window and replay nonce).

## Relay protocol v1

- Connect: `wss://relay.zyberstudio.com/v1/ws`, sub-protocol `match.v1`, auth via `bearer.<relayToken>` sub-protocol. Relay tokens are issued by `POST /api/games/:gameId/matches/:matchId/relay-token` (normal API auth + seat check), HS256 with `MATCH_RELAY_TOKEN_SECRET`, TTL 10 min, claims `{sub, gameId, matchId, seat?}`.
- Client frames: `join {lastSeq}`, `ping`. Server frames: `hello`, `event {seq, payload}`, `presence {seats}` (caller's own seat only, see bot-policy.md), `resync_required`, `pong`, `error`.
- The relay keeps a per-room ring buffer (last 256 frames). If `lastSeq` is older than the buffer or the relay restarted, it sends `resync_required`; the client fetches the HTTP snapshot. No game state lives in the relay.
- API → relay: `POST /v1/publish` with `X-Relay-Signature` (HMAC-SHA256 over timestamp + body, `MATCH_RELAY_HMAC_SECRET`). Relay → API advance uses the same scheme in reverse.
- Relay → Postgres: `match_deadlines` read + LISTEN, `relay_heartbeats` upsert every 15 s (sockets, rooms, timers armed, scheduler lag p50/p95, last fire, leader flag, version).

## Tables (migration 0018)

- `match_deadlines(game_id, kind, subject_id, due_at, version, updated_at)`, PK `(game_id, kind, subject_id)`, index on `due_at`, NOTIFY trigger.
- `match_telemetry(id, game_id, event, match_id, ticket_id, subject_kind ('human'|'bot'), value_ms, reason, meta jsonb, created_at)`, indexes `(game_id, created_at)`, `(event, created_at)`. Retention 90 days (cron prune).
- `relay_heartbeats(instance_id PK, payload jsonb, is_leader, updated_at)`.
- Generic tables for future games: `match_sessions`, `match_seats` (incl. `is_bot`, `persona jsonb`), `match_events`, `match_commands` (idempotency), `match_tickets` (partial unique index on `(game_id, subject)` where `status='searching'`), `match_rooms`.
- Ludo fix: partial unique index on `ludo_matchmaking_tickets(environment, subject)` where `status='searching'` (dedupe existing rows in the migration first).

## Environment variables

API: `MATCH_RELAY_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `MATCH_RELAY_PUBLIC_WS_URL`. Relay: `DATABASE_URL` (role with SELECT on `match_deadlines`, ALL on `relay_heartbeats`), `MATCH_API_BASE_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `PORT`, `RELAY_INSTANCE_ID`. Documented in `docs-internal/setup/02-env-vars.md`.
