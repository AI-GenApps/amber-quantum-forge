# Match service

## Overview

The match service (epic 33) is the one backend that online multiplayer games share: matchmaking, bot fill, turn clocks, forfeits, scheduling, realtime fan-out and telemetry. Ludo and Chess run on it through adapters and keep their own tables (no data migration). A future online game plugs in by writing a game adapter.

Three parts:

| Part | Where | Role |
| --- | --- | --- |
| Core | `packages/match-core` (`@repo/match-core`) | Pure TypeScript: types, ports, matchmaking and bot-fill policy, turn clock and forfeit policy, bot personas and think time, relay token and request signing, telemetry event types. No database, no Hono |
| API side | `packages/api/src/games/match/`, plus each game's adapter | Drizzle adapters for the core ports, the internal advance endpoint, relay-token route, deadline cron, relay publisher, admin insight queries, a reference game used in tests |
| Relay | `apps/relay` (`@repo/relay`) | Thin Bun service for WebSocket rooms and deadline timers. It never runs game rules. See [Match relay](match-relay) |

Postgres is the source of truth. The relay holds timers and sockets, never game state. With `MATCH_RELAY_URL` unset the relay is off and every game behaves as it did before the epic (Vercel cron and lazy updates). If the relay is down, games degrade (up to one minute of timer lag) rather than break.

## Data flow

```
client --HTTP command--> Vercel API (Hono, game rules) --tx--> Postgres
   ^                          | after commit                      | NOTIFY match_deadline
   |                          v                                   v
   +---- WebSocket <--- relay.zyberstudio.com <--- LISTEN + SELECT due deadlines
                              | timer fires
                              +--HMAC POST /api/games/internal/advance--> API (idempotent)
```

- Commands always go to the API over HTTP. The relay socket only listens.
- After the commit the API publishes a frame to the relay (`RelayTransport`, 500 ms budget, circuit breaker, failure never fails a command). The existing transports keep publishing too: Firestore for Ludo, the Vercel WebSocket and Redis for Chess.
- Every state change that creates a due moment (turn timeout, bot turn, ticket bot fill, room expiry, first-move window) writes a `match_deadlines` row in the same transaction. A trigger sends `pg_notify('match_deadline', game_id:kind:subject_id)` on insert, update and delete (a delete tells the relay to drop its timer). The subject id may contain `:` (Ludo's are `<environment>:<id>`), so the payload is parsed with `parseDeadlineNotify`, never a plain split.
- The relay leader (advisory lock) arms timers and, when one fires, calls `POST /api/games/internal/advance {gameId, kind, subjectId, version}`. The game adapter's `advance` applies its lazy updates, which are idempotent, and rewrites or deletes the deadline.
- Fallback: Vercel cron every minute calls `/api/games/match/cron/sweep-deadlines`, which advances rows overdue by more than 5 s. Lazy updates on every read stay too.

## Core ports

`@repo/match-core` defines the seams the API implements:

- `MatchScheduler` (`upsert` and `clear` a `DeadlineRef` inside the caller's transaction), `MatchTransport` (`publish` a `RelayFrame` after commit, never throws), `MatchTelemetry` (`record` an event, in the transaction or standalone) and `GameAdvanceHandler` (`advance(ref, nowIso)` returning the next deadline).
- Pure policies: `matchmaking/` (grouping by queue key, oldest first, widening rating window, bot-fill eligibility), `clock/` (turn deadline, grace, missed turns, takeover or forfeit decision), `bots/` (persona, think time, mistake rate), `relay/` (frame types, room keys, relay token, HMAC request signing).

A game adapter implements `MatchGameAdapter` (`advance`, and `authorizeRelay` when it supports relay sockets) and registers itself in `defaultAdvanceRegistry`.

## Games on the service

| Game | Adapter | Notes |
| --- | --- | --- |
| Ludo | `packages/api/src/games/ludo/match-adapter.ts` | Match, ticket and room deadlines; deadline subject ids are `<environment>:<id>`. Free matchmaking may fill with a bot after 15 to 28 s; coin tables never get bots. Details: `setup/03-database` (migrations 0018 and 0019), [Ludo debug admin API and server bots](../gaming/ludo-debug-admin-api) |
| Chess | `packages/api/src/games/chess/match-adapter.ts` | Match clocks, first-move window, untimed inactivity, tickets, rooms. Unrated quick match may fall back to a bot after 20 to 35 s. Details: [Chess online backend](chess-online) (Match service section) |
| Reference game | `packages/api/src/games/match/reference-game.ts` | Used in tests only. It proves ticket, bot fill, turns, timeout and end through the generic `match_*` tables |

To add a game: write the adapter (advance, relay access), write deadlines in the same transaction as the game's own writes, record telemetry, publish frames after commit, register the adapter, add the game to the admin insights if it needs a live row. Games with no tables of their own can use the generic `match_sessions`, `match_seats`, `match_events`, `match_commands`, `match_tickets` and `match_rooms`.

## Bot policy

The full table is in `tasks/epics/33-shared-match-service/bot-policy.md`. In short:

- Bots play only in free, unrated matches: Ludo free matchmaking (fill after 15 to 28 s, AFK takeover after 3 missed turns) and Chess unrated quick match (fill after 20 to 35 s, no takeover). Never in coin-stake or rated matches, private rooms or rematches of people. Bot results never change Elo, leaderboards, win streaks or coin balances.
- Bots are human-like: a deterministic persona (name, avatar id, Chess display rating within 60 of the human) from `matchId + seat`, log-normal think time, a per-difficulty mistake rate. No country, no fake chat.
- Privacy on the wire: `isBot`, `is_bot` and `bot_filled` never leave the server. Clients get opaque `seat_...` ids, never a co-player's Firebase uid and never a `bot:` prefix. Relay frames carry no uid, and the relay `presence` frame names only the recipient's own seat.
- Ludo exposes `can_reclaim_seat` only to the affected human on an authenticated state read. The `reclaim_seat` command uses the caller's seat and a seat-bound idempotency key. A legal roll or move also returns control. Both paths use the match revision guard and reschedule the deadline transactionally. A return resets misses and gives the owner a full clock on their turn. Polling, connecting and resuming alone leave control unchanged.
- Telemetry about a bot action (`bot_filled`, `afk_takeover`, relay or cron advance of a bot turn) records `subject_kind = 'bot'`; events about the match or its tickets record `human`, with `meta.botSeats` for splitting.
- Disclosure: store listings, in-app help and the privacy text say "Online matches may include AI opponents when no other player is available."
- Known gap: the Ludo client claims XP after every online match and cannot tell bot seats apart, so XP can still be earned against a bot. The follow-up (owner decision pending) is to tie XP claims to a match id and ignore claims for matches with a bot seat.

## Transports and fallbacks

| Client | Primary | Fallbacks | Gate |
| --- | --- | --- | --- |
| Chess web (`apps-games/chess/src/online/net/`) | Relay WebSocket | Vercel WebSocket, then HTTP polling | `match_relay` in app-metadata and `feature_flags.chessRealtimeRelay === true` |
| Ludo Flutter (`apps-native/games/ludo/lib/src/net/`) | Relay WebSocket | Firestore listener over HTTP polling | `match_relay` in app-metadata and `feature_flags.ludoRealtimeRelay !== false` (kill switch only) |

`match_relay` appears in `GET /api/config/app-metadata` only while all four API relay variables are set. The details of each client are in [Match relay](match-relay).

## Tables (migration 0018, plus 0019 and 0020)

- `match_deadlines` (PK `game_id, kind, subject_id`, index on `due_at`, NOTIFY trigger).
- `match_telemetry` (events with `subject_kind`, `value_ms`, `reason`, `meta`; kept 90 days, pruned daily by `/api/games/match/cron/prune`).
- `relay_heartbeats` (one row per relay instance, written every 15 s) and `match_request_nonces` (replay protection for signed requests).
- Generic game tables for future games (`match_sessions`, `match_seats`, `match_events`, `match_commands`, `match_tickets`, `match_rooms`).
- Ludo: partial unique index on `ludo_matchmaking_tickets(environment, subject)` where `status = 'searching'`; `ludo_players.persona`, `ludo_rooms.owner_profile_name` (0019). Chess: `bot_color`, `bot_persona`, idempotency keys (0020).

## Telemetry events

`ticket_created`, `ticket_cancelled`, `ticket_expired`, `matched`, `bot_filled`, `match_started`, `match_ended`, `turn_timeout`, `afk_takeover`, `relay_advance`, `cron_advance`. The admin page `/admin/multiplayer` reads them (see [Match relay](match-relay), admin section).

## Environment

API: `MATCH_RELAY_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `MATCH_RELAY_PUBLIC_WS_URL`, `CRON_SECRET`. Relay: `DATABASE_URL`, `MATCH_API_BASE_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `PORT`, `RELAY_INSTANCE_ID`. Reference: [Environment variables](../setup/02-env-vars).

## Tests

- `bun run --filter @repo/match-core test`: core policies.
- `bun run --filter @repo/api test`: adapters, routes, reference game. Postgres-backed suites run only with `MATCH_TEST_DATABASE_URL` (match service), `LUDO_TEST_DATABASE_URL` and `CHESS_TEST_DATABASE_URL`; CI sets them.
- `bun run --filter @repo/relay test`: relay protocol, scheduler on a fake clock, in-process end to end. The Postgres adapter tests need `MATCH_TEST_DATABASE_URL`.

## Operations

Rollout order, rollback, monitoring and the incident checklist are in the [relay runbook](../setup/relay-runbook).
