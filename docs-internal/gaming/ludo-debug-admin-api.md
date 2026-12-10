---
title: Ludo debug admin API and server bots
description: DEBUG/STAGING-ONLY admin endpoints for end-to-end testing Ludo (scripted dice, wallet grants, forced turn expiry, forced surrender) and how the server plays bot seats.
---

Two backend additions for end-to-end (E2E) testing the Ludo online flow. Code:
`packages/api/src/games/ludo/` (`admin-routes.ts`, `admin-auth.ts`,
`debug-dice.ts`, `bot-mover.ts`).

## Debug admin endpoints

Served at `/api/games/ludo/:environment/admin/*`. They exist only for
`debug` and `staging`.

| Method and path | Purpose |
| --- | --- |
| `POST /admin/matches/:matchId/dice` | Queue scripted dice for a match |
| `POST /admin/wallet/grant` | Credit coins and/or diamonds through the wallet ledger |
| `POST /admin/matches/:matchId/expire-turn` | Force the current turn to time out |
| `POST /admin/matches/:matchId/surrender` | Forfeit a seat without its player token (ends the match when one seat remains) |
| `GET /admin/matches/:matchId` | Read a match's public state without holding a seat (read-only) |

### Security model

Every request passes the same guard, in this order:

1. **Availability.** `environment === "production"`, an unknown environment, or
   `LUDO_DEBUG_ADMIN_ENABLED=false` returns the app's normal `404 Not Found`
   before authentication is looked at, so the routes are indistinguishable from
   not existing. The flag defaults to enabled when unset.
2. **Authentication.** `Authorization: Bearer <API access token>` (the token from
   `POST /api/auth/exchange`), verified with `verifyApiToken`. Missing or invalid
   returns `401 ludo_authentication_required`.
3. **Authorization.** The token's uid must be a Ludo debug admin, otherwise
   `403 ludo_forbidden_role`. A uid qualifies when its Firebase user has the
   narrowly scoped custom claim `ludo_debug_admin === true` (what
   `bun run ludo:admin -- admin bootstrap` sets). Platform admins also qualify:
   a uid in the `ADMIN_UIDS` env allowlist (comma-separated) or a Firebase user
   with the platform claim `admin === true`. Claims are read live with
   firebase-admin `getUser` (not from the API access token, which can be hours
   stale) and cached for at most 60 seconds per uid. Any lookup failure means
   "not an admin" (fail closed).

   `ludo_debug_admin` grants nothing else. `POST /api/auth/exchange` only copies
   the platform `admin` claim into the API access token, so a
   `ludo_debug_admin` user gets `admin: false` and is rejected by
   `requireAdmin`, `PUT /api/config/:key` and web `/admin`. Debug tooling must
   never set the platform `admin` claim.
4. **Validation.** Bodies are validated strictly (unknown fields are rejected).
   Failures return `400 ludo_invalid_command`.

Each successful action writes one structured `console.info` line:

```json
{"event":"ludo_debug_admin_action","action":"wallet_grant","uid":"<admin uid>","environment":"debug","subject":"<uid>","coins":500,"diamonds":0}
```

Tokens are never logged.

### `POST /admin/matches/:matchId/dice`

```json
{ "values": [6, 3, 1] }
```

`values`: 1 to 20 integers, each 1 to 6. Values are appended to the match's
queue and consumed FIFO by the next `roll_dice` commands of that match, from any
seat. When the queue is empty, rolls use the normal CSPRNG source. A match may
hold at most 100 queued values. The match must be `waiting` or `active`.

Response `200`:

```json
{ "match_id": "<id>", "queued": 3, "queue": [6, 3, 1] }
```

Notes:

- The queue is stored in Postgres (`ludo_debug_dice`, one row per match) and is
  read and popped inside the same transaction as the roll, so it works across
  serverless invocations. A rejected roll (wrong turn) or an idempotent replay
  does not consume a value.
- Bot rolls (see below) never consume the queue; only players' `roll_dice`
  commands do.
- Scripted dice are never consumable in production: the routes 404, the
  service ignores the queue for `production`, the Drizzle store never reads or
  writes the table for `production`, and the table has a check constraint
  (`environment IN ('debug', 'staging')`).

### `POST /admin/wallet/grant`

```json
{ "subject": "<player uid>", "coins": 500, "diamonds": 5 }
```

`subject`: the player's id (letters, digits, `: _ . @ -`, max 128 chars).
`coins`: integer 0 to 1,000,000. `diamonds`: integer 0 to 100,000. At least one of
`coins` or `diamonds` must be present. Each non-zero amount is its own entry in
the append-only wallet ledger with reason `admin_adjustment` and source ref
`debug_admin_grant` (the existing `admin_adjustment` reason is reused because a
new reason would need a check-constraint migration on a live table).

Response `200` (the `coins`/`diamonds` are the balances after the grant, the same
shape as `GET /wallet`):

```json
{ "coins": 500, "diamonds": 5, "granted": { "coins": 500, "diamonds": 5 } }
```

### `POST /admin/matches/:matchId/expire-turn`

No body. Sets the current turn's deadline to now and applies the standard
timeout transition (the same one used by the lazy check, `claim_timeout` and the
Cron sweep): the seat's miss count goes up, a `turn_timed_out` event is
recorded, and the turn passes on. After three consecutive misses a
direct/room-origin seat is forfeited; matchmaking-origin seats are bot-filled.
The match must be `active` (otherwise `409`).

Response `200`: `{ "match_state": { ... } }`, the same wire shape as
`GET /matches/:matchId`.

`expire-turn` cannot finish a matchmaking-origin match. Those matches bot-fill a
stalled seat instead of forfeiting it (the seat is flagged `is_bot` and the
server plays it), so repeated `expire-turn` calls never reach a forfeit and the
match stays `active` (this is what happened with 21 calls against a 4-seat
matchmaking match). Use `surrender` below to end such a match.

### `POST /admin/matches/:matchId/surrender`

```json
{ "seat": 1 }
```

`seat`: integer, the seat number to forfeit (0 to 3). Unknown fields are
rejected. Applies the same transition as the player command
`POST /matches/:id/commands` with `{ "type": "surrender", "idempotency_key": "...",
"match_id": "..." }`, but addressed by seat so no player token is needed. It never
bot-fills, so it works for matchmaking-origin matches too.

- A `seat_forfeited` event is recorded for the seat. In a 2-seat match the opponent
  wins (`match_finished`, `winner_order` = `[winner, forfeited seat]`). In a 3 or
  4 seat match the match continues without that seat until a single seat remains;
  if the forfeited seat held the turn it passes to the next remaining seat.
- Coin-stake escrow is settled and the match view published like any other
  match end.
- Errors: `404` unknown match, `409 ludo_wrong_phase` if the match is not `active`
  or the seat already left the match, `400` for a seat that is not in the match or
  a malformed body.

Response `200`: `{ "match_state": { ... } }` (wire shape). Logs one `surrender`
action line.

Player command contract: `POST /matches/:id/commands` with
`{ "type": "surrender", "idempotency_key", "match_id" }` returns `200
{ "match_state", "idempotent" }`; the caller must hold a seat (`403` otherwise),
the match must be `active` (`409 ludo_wrong_phase`), and a repeated idempotency
key returns the original result with `idempotent: true`. Any seat may surrender,
not only the seat whose turn it is.

Known limitation: the engine's turn rotation skips only seats that already
finished all tokens, so in a 3 or 4 seat match a forfeited seat can be handed the
turn again after another seat moves; it is skipped when its 30 second deadline
passes (its miss count is pinned at the forfeit threshold, so one miss is
enough). In a matchmaking-origin match that miss bot-fills the seat instead of
skipping it.

### `GET /admin/matches/:matchId`

Read-only. Returns the same wire shape as `GET /matches/:matchId`, but needs no
seat in the match (the player route answers `403 ludo_forbidden_role` to a
non-participant, which is why `match show --as cli-admin` fails). Unlike the
player route it never mutates: no lazy timeout, no bot turns, no events. A stale
match therefore shows exactly what is stored. Response `200`:
`{ "match_state": { ... } }`. `404` for an unknown match or in production, `400`
for a malformed id. Logs one `match_read` action line.

### Admin CLI commands

`bun run ludo:admin -- ...` (see `scripts/games/ludo-admin/cli.ts`):

| Command | Notes |
| --- | --- |
| `match show <matchId> --admin` | Reads via `GET /admin/matches/:matchId` as `cli-admin` (needs `admin bootstrap`). `--as <n>` still reads as a seated player. |
| `match claim-timeout <matchId> --as <n>` | Sends a `claim_timeout` command as that player. |
| `admin expire-turn <matchId>` | Forces one timeout (bot-fills matchmaking-origin seats; cannot finish them). On `409 ludo_wrong_phase` prints that the match is not active (finished or not started). |
| `phone deeplink <code> [--session <s>]` | Opens `w3dev-ludo://room/<code>` with the app bundle id (a bare URL fails on a cold iOS start). |
| `phone turn` / `phone play ... [--session <s>]` | `--session` is passed through to `agent-device`; omit it to use agent-device's default or the `AGENT_DEVICE_SESSION` env var. |

### Example

```bash
BASE=https://<host>/api/games/ludo/debug
curl -sS -X POST "$BASE/admin/wallet/grant" \
  -H "Authorization: Bearer $API_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"subject":"<player uid>","coins":1000}'
```

### Configuration

| Variable | Meaning |
| --- | --- |
| `LUDO_DEBUG_ADMIN_ENABLED` | Set to `false` to turn the admin routes off (404) in `debug`/`staging`. Default enabled. |
| `ADMIN_UIDS` | Comma-separated platform admin uid allowlist (also allowed here). |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Needed for the `ludo_debug_admin` / `admin` custom-claim check. Without them only `ADMIN_UIDS` admins work. |

### Migration

`packages/db/migrations/0012_ludo_debug_dice.sql` creates `ludo_debug_dice`.
Production never queries this table, so a production deploy is unaffected if the
migration has not been applied there. On `debug`/`staging` every match read and
command queries it inside a savepoint: if the table does not exist yet (SQLSTATE
`42P01`) the queue is treated as empty and a `ludo_debug_dice_table_missing` warning is
logged, so deploying this code before the migration does not take the environment down.
Queueing dice (`POST .../admin/matches/:id/dice`) still fails until the migration is
applied, so apply it first anyway. The migration is additive (one new table).

Verified against a real PostgreSQL 16 (all migrations applied) by
`admin-m2b-postgres.test.ts`, gated on `LUDO_TEST_DATABASE_URL` like the other
`*-postgres.test.ts` suites: queued dice persist in `ludo_debug_dice` and are consumed
FIFO by `roll_dice`; production is 404 and never writes a row; `expire-turn` and
`wallet/grant` work through the Drizzle stores; a due bot turn is played by a plain read.

## Server-side bot turns

Bot-filled online matches (a seat whose player row has `is_bot = true`, set by
matchmaking bot-fill or by a human seat that missed three turns in a
matchmaking match) used to sit on a bot's turn until the 30 second timeout. The
server now plays bot seats itself, in every environment including production.

There is no always-on process, so bot turns are applied lazily. On any match
read (`GET /matches/:matchId`, `GET /matches/:matchId/state`), any command, and
the Cron sweep, the server plays every bot turn that is already due:

- A bot turn is due once 1.2 seconds have passed since that turn began (the
  match's `updated_at`), which gives a human-feeling pause.
- A bot turn is a roll followed by a move. Move choice: capture (most captures
  first), then finish a token, then enter a token from the yard, then advance the
  furthest token, preferring a landing on a safe cell. Ties go to the lowest
  token id.
- When several bot turns are due (consecutive bot seats, or nobody read for a
  while) they are applied back to back, each stamped 1.2 seconds after the
  previous, so the recorded events carry staggered `created_at` values that
  clients can animate in order. One pass applies at most 24 bot steps; the rest
  is picked up by the next read.
- The turn that follows (a human's, or the match end) starts at real "now", so a
  catch-up never eats into a human's 30 second deadline.
- A bot's pending turn never times out and never counts a missed deadline.
- Bots only act on seats whose player row has `is_bot = true`; a human seat is
  never played by the server.
- Results are published through the existing match-view publisher (Firestore
  mirror) like any command result, and recorded as ordinary `dice_rolled`,
  `token_moved`, `token_captured` and related events.

Because bot turns advance only when something reads or writes the match, clients
in a bot match should keep polling `GET /matches/:matchId/state` (or otherwise
touch the match) at a short interval while it is a bot's turn; the Cron sweep
(once a minute) is only a backstop.
