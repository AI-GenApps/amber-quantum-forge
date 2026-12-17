# Match relay

## Overview

The relay (`apps/relay`, package `@repo/relay`) is the thin realtime and timer service of epic 33. It does two jobs and nothing else:

1. **Realtime fan-out.** It holds WebSocket rooms, one per match (`<gameId>:<matchId>`), and forwards the frames the API publishes to the sockets in the room.
2. **Deadline timers.** It watches `match_deadlines`, and when a deadline falls due it asks the API to advance that match, ticket or room.

Game rules, matchmaking and every database write stay in the API (`packages/api`). Postgres is the source of truth and the relay keeps no game state across a restart. With `MATCH_RELAY_URL` unset the API never contacts the relay and games behave as before (Vercel cron and lazy updates only). If the relay is down they degrade the same way.

```
client --HTTP command--> API --tx--> Postgres --NOTIFY match_deadline--> relay scheduler
   ^                      | after commit                                      | timer fires
   |                      v                                                   v
   +---- WebSocket <---- relay <------- POST /v1/publish (signed) ---- API <-- POST /api/games/internal/advance (signed)
```

The code is a Bun process (`Bun.serve` for the socket upgrade, Hono for the HTTP routes). It imports `@repo/match-core` for the frame types, token and request signing, and the `match_deadline` notification parser, plus `postgres` for the database.

## Protocol v1

| | |
| --- | --- |
| URL | `wss://relay.zyberstudio.com/v1/ws` (the address clients get comes from the API, below) |
| Sub-protocols | offer `match.v1` and `bearer.<relayToken>`; the relay answers `match.v1` |
| Token | `POST /api/games/:gameId/matches/:matchId/relay-token` (normal API auth plus the game's seat check). HS256, 10 minute TTL, claims `{sub, gameId, matchId, seat?}`. `sub` is the opaque per-match seat id, never a uid. A token only gates the connection: an open socket is not closed when it expires |
| Room | fixed by the token: `<gameId>:<matchId>` |

Client frames, JSON text, at most 4 KB, at most 20 per second per socket:

| Frame | Meaning |
| --- | --- |
| `{"type":"join","lastSeq":N}` | Enter the room once. `lastSeq` is the last event `seq` the client saw; `0` means "live only" (load the HTTP snapshot after `hello`) |
| `{"type":"ping"}` | Answered with `pong`. Clients send one every 25 s. A socket silent for 75 s is closed |

Server frames:

| Frame | Meaning |
| --- | --- |
| `hello {protocol, room, seq}` | First answer to `join`; `seq` is the room's latest sequence number |
| `event {seq, payload}` | One published frame. `payload` is opaque to the relay |
| `resync_required {seq}` | The client cannot be brought up to date from the buffer: fetch the HTTP snapshot, then keep listening |
| `presence {seats}` | Sent once after `join`. Carries only the caller's own seat (empty for a spectator), never the other seats: a bot seat never connects, so a list of connected seats would reveal which opponent is a bot. Opponent presence returns when the API publishes it for every seat, bot seats included |
| `pong` | Answer to `ping` |
| `error {code, message}` | `bad_frame`, `already_joined`, `room_full`, `rate_limited` |

Resume rules. Each room numbers its events from a base that is the relay's boot time in milliseconds, and keeps the last 256 in a ring buffer. A `join` with `lastSeq` inside the buffer replays the missed events after `hello`. A `lastSeq` older than the buffer, or above the room's `seq` (which is what a client holding a pre-restart number sees, because a restarted relay starts at a higher base), gets `resync_required` after `hello`. A room that is evicted (idle, or for memory) and later recreated starts at the highest number the registry has handed out, not at the base, so a returning client's `lastSeq` can never fall inside the new room's buffer by coincidence. The relay never silently replays different events under an old number.

Close codes: `1003` binary frame, `1008` rate limit, `1009` oversized frame, `1012` relay restarting, `1013` try again later (room full, slow consumer). A socket whose send buffer passes 1 MB is closed with `1013`.

Ordering. The relay `seq` is for resume only: it is assigned in the order publishes arrive, and two commits that land close together can reach the relay in the opposite order. A client must order by the game's own sequence (Ludo `updated_at` and `recentEvents[].sequence`, chess `events[].seq`) and apply a payload only when its game sequence is newer than what it already holds; older ones are dropped.

Token lifetime. The relay token gates only the WebSocket upgrade. A socket stays in its room after the token's 10-minute TTL, even if the player has since lost the seat (match deleted, account erased). Frames carry no uid, so this leaks nothing identifying; clients fetch a fresh token on every reconnect. Open sockets, joined or not, count against `RELAY_MAX_SOCKETS`.

### Payloads

The API decides what a frame carries; the relay forwards it untouched.

| Game | Payload | Notes |
| --- | --- | --- |
| Ludo | `matchViewToWire(view, null)`, the document the Firestore mirror writes | `your_seat` is `null`; seat ids are opaque; no uid and no bot marker |
| Chess | `{ events: EventFrame[] }`, the realtime event frames of one commit | `actorUid` and `clientId` are always `null` on the relay (a human move has a `clientId` and a bot move has none, so it would show which seat is a bot); the client has `payload.color` or `payload.by`, and matches its own echo by `ply` and `uci` (the ply fixes the colour) |

## HTTP surface

| Route | Auth | Purpose |
| --- | --- | --- |
| `POST /v1/publish` | HMAC (`x-relay-timestamp`, `x-relay-nonce`, `x-relay-signature` over `timestamp.nonce.body`, 60 s skew, replay-checked, `MATCH_RELAY_HMAC_SECRET`) | API to relay: `{gameId, matchId, payload}`, at most 64 KB. Answers `{ok, seq, delivered}` |
| `GET /healthz` | none | Liveness |
| `GET /readyz` | none | Readiness: `200` when the database answers, else `503`; reports `leader` |

The API publishes after the command committed, with a 500 ms budget, and swallows any failure (`RelayTransport`): a relay outage never fails a game command. The publish is awaited in the request path (Ludo commands, the chess cron sweep), so `RelayTransport` has a circuit breaker: after 3 consecutive failures (network error, timeout or 5xx; a 4xx counts as the relay being up) it stops sending for 30 s, then lets one probe through, so a relay that is silent rather than refusing connections adds no latency to commands or to the cron sweep. Frames skipped while the breaker is open are not replayed: connected clients resync from the HTTP snapshot.

The chess relay frame is the realtime event frame with every Firebase uid and the `clientId` removed: `actorUid` and `clientId` are `null` and the `started` payload's `white` and `black` carry only `nickname` and `rating`. (The Vercel WebSocket path of chess still sends the `started` uids; closing that, and the same `clientId` tell on that path, is tracked as a follow-up to the web client move in M6.)

## Scheduler

- **Leadership.** One instance at a time takes `pg_try_advisory_lock(0x6d61, 0x7463)` on a dedicated session. The others stand by and retry every 5 s. The leader re-checks the lock in `pg_locks` every 5 s and steps down (clears its timers, stops listening, releases) when it is gone. Connections are not recycled on a timer, so the lock is not lost to pool housekeeping.
- **Loading.** It first starts `LISTEN match_deadline`, then loads every row of `match_deadlines` due within the next 10 minutes (overdue rows included, oldest first, at most 10,000) and reloads every 60 s. A reload also runs after every re-connect of the listener, which covers notifications missed while disconnected, and it forgets armed rows that no longer exist.
- **Following changes.** A notification names `<gameId>:<kind>:<subjectId>`; the relay parses it with `parseDeadlineNotify` (the subject id may contain `:`), re-reads that row and arms, moves or drops its timer. A row older than what is armed (by `version`) is ignored; notifications are read in batches (one query per batch) with repeats of a key merged.
- **Firing.** Timers sit in a min-heap behind one `setTimeout`. A due deadline is sent as `POST /api/games/internal/advance {gameId, kind, subjectId, version}` (signed), at most 16 in flight. The API's advance is idempotent and rewrites or deletes the row; the answer carries the row it now holds, which is armed straight away.
- **Failure.** Network errors, timeouts, 5xx, 408 and 429 are retried with exponential backoff (1 s doubling to 60 s, jittered, `Retry-After` honoured), up to 6 attempts; then the entry is dropped and left alone for 5 minutes before a reload picks the row up again. Other 4xx answers drop the entry until the row's `version` changes, so a row that can never be advanced is not retried and logged every minute. A deadline that is still due after the API ran is asked again after the same backoff, so a handler that leaves a row alone cannot make the relay spin.
- **Fallback.** The Vercel cron sweep (`/api/games/match/cron/sweep-deadlines`) advances rows overdue by more than 5 s whether or not the relay is running.

## Heartbeat and health

Every 15 s each instance upserts `relay_heartbeats`: sockets, rooms, timers armed, scheduler lag (p50 and p95 of how late a first attempt started, last 200), last fire, fires, failures, version, start time, and `is_leader`. `updated_at` is written in UTC. The admin page of milestone 8 reads this table. Logs are one JSON object per line on stdout and never contain tokens, secrets or bodies.

## Configuration

Relay environment (all in `deploy/relay/.env.example`):

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Direct (non-pooled) Postgres URL. LISTEN and session advisory locks do not work through a transaction-mode pooler. The role needs `SELECT` on `match_deadlines` and `SELECT`, `INSERT`, `UPDATE` on `relay_heartbeats` (the heartbeat upsert needs `SELECT` on its conflict column) |
| `MATCH_API_BASE_URL` | Origin of the Vercel API, no path |
| `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET` | At least 32 characters; the same values as on Vercel |
| `PORT` | Default 8080 |
| `RELAY_INSTANCE_ID` | Heartbeat row id; default random per start |
| `RELAY_VERSION` | Reported in health and heartbeats; the image sets it to the git sha |
| `RELAY_MAX_SOCKETS`, `RELAY_MAX_SOCKETS_PER_ROOM`, `RELAY_ADVANCE_CONCURRENCY` | Limits; defaults 5000, 16, 16 |

A bad or missing value stops the process at start with every problem listed (secrets are never echoed).

API environment: `MATCH_RELAY_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `MATCH_RELAY_PUBLIC_WS_URL` (see `setup/02-env-vars`). All four must be set for the relay to count as on for clients.

### Client discovery

`GET /api/config/app-metadata` adds `match_relay: { wsUrl, protocol }` while the relay is fully configured on the API (URL, both secrets and the public socket URL). It is derived from the environment, not stored in `app_config`, and absent otherwise. A client that finds it asks `POST /api/games/:gameId/matches/:matchId/relay-token` for a token (which returns the same address) and falls back to its existing transport when either is missing or the socket fails.

### Chess web client (epic 33, milestone 6)

`apps-games/chess/src/online/net/` picks one transport per match (`select-connection.ts`): the relay when `GET /api/config/app-metadata` has `match_relay.wsUrl` **and** the feature flag `feature_flags.chessRealtimeRelay` is `true`; otherwise the Vercel socket (`chess.v1`), which falls back to HTTP polling after three failed attempts. A relay that cannot be used (the token route answers 503 or 404, or three sockets in a row never complete the join) hands over to the Vercel socket for the rest of the match. The flag is a boolean because every `feature_flags` entry is; set it with `PUT /api/config/feature_flags` (admin) and clients read it again at most every 5 minutes (30 s after a failed read). Flipping it off sends new matches back to the Vercel socket without a release.

- Token: `relay-connection.ts` takes a token from `relay-grant.ts`, which asks `POST /api/games/chess/matches/:id/relay-token` and caches it for the 10 minute lifetime minus a 60 s margin on the monotonic clock. A socket the relay turns away (an expired token looks like a failed upgrade) is retried with a new token.
- Join: `{type:"join", lastSeq}` with the last relay `seq` the client saw (0 at first). The relay holds no state, so every `hello` (the first join and each rejoin) and every `resync_required` make the session read the HTTP snapshot (`GET /matches/:id`). The API publishes to the relay without waiting for it and drops frames while its breaker is open, so a lost last frame (an opponent's move, `ended`) leaves no later frame to show the gap: a live socket that delivers nothing for 12 s (`QUIET_RESYNC_MS`) reads the snapshot too, and again every 12 s of silence. Reconnects use backoff 1 s doubling to 30 s with up to 20% jitter.
- Events: a relay `event` frame carries `{events: [...]}`; each becomes one session `event` frame (`actorUid` and `clientId` null, no `replay` mark). The session applies an event only when its game `seq` is the next one it needs: older ones are ignored, a gap reads the snapshot. A snapshot older than what the client holds is ignored too.
- Commands: moves, resign, draws, rematch and chat go over HTTP; the relay socket only listens (`send` is always false). The client matches its own move's echo by ply and `uci` (a ply fixes the colour): the pending move clears when the move list holds its `uci` at its ply, and is dropped with a "stale" notice when another move holds that ply. Because the relay link says nothing about HTTP, a move whose POST failed with a network error is sent again every 4 s while the link is live; `clientMoveId` makes the repeat idempotent.
- Presence: the relay's `presence` names only the caller's own seat, so the opponent indicator stays "unknown" on the relay.
- The no-network audit (`apps-games/chess/scripts/no-data-audit.ts`) allows a relay URL inside `src/online/` only; the source names none because the address comes from the API.

### Ludo Flutter client (epic 33, milestone 7)

`apps-native/games/ludo/lib/src/net/` adds the relay on top of the match-state source Ludo already had. `LudoRelayLauncher` (one per online client, `ludo_relay_source.dart`) wraps the Firestore listener over the HTTP poll (`createLudoMatchStateSource`) in a `LudoRelayMatchStateSource`; a build or test with no launcher (`LudoOnlineClient.relay == null`, the debug preview client) stays on Firestore and polling exactly as before.

- Discovery: `ludo_relay_discovery.dart` reads `GET /api/config/app-metadata` and uses the relay when `match_relay.wsUrl` is a `wss://` address (`ws://` only in a local debug build) and `feature_flags.ludoRealtimeRelay` is not `false`. Unlike chess, which needs its flag `true`, Ludo follows the server: the flag is only a kill switch, so with the relay fully configured no flag flip is needed. Answers are cached for 5 minutes (30 s after a failed read) and shared by all matches of the client.
- Token: `ludo_relay_grant.dart` asks `POST /api/games/ludo/matches/:matchId/relay-token` with the **API access token** (`LudoAuthController.ensureApiAccessToken`, which rolls the token forward when it expired), not the game token: the route is shared by every game, so it sits outside `/games/ludo/:environment/` and takes normal API auth. The answer is cached for 9 minutes (10 minute lifetime minus a 60 s margin); a socket the relay turned away is retried with a fresh token. 503 (relay off) and 404 (not seated) mean "no relay for this match": the connection stops for good and the base source carries on.
- Socket: `ludo_relay_connection.dart` over `web_socket_channel` (`ludo_relay_socket.dart`, behind an interface so tests use a scripted socket). It offers `match.v1` and `bearer.<token>`, joins with the last relay `seq` (0 at first), pings every 15 s and drops a link that does not answer within 10 s, and drops a socket that has not answered the join within 8 s. Reconnects use backoff 1 s doubling to 30 s with up to 20% jitter, for as long as the match is open (a Ludo match always has the poll underneath, so there is no hand-over to give up to).
- Events: an `event` frame carries the match view the Firestore mirror holds (`your_seat` null, opaque seat ids); it goes to the board's `states` stream as it is. After every join and on `resync_required` the HTTP snapshot is read. The board orders views by `updated_at` and applies identical content once, so a view that arrives from several sources applies once.
- Poll rate: while the socket is joined the HTTP poll slows from 1.5 s to 10 s (`LudoPollRateControl`); it is the safety net for a frame the API never published (publishing never waits for the relay and is skipped while the relay's breaker is open). When the socket is lost the poll is back at 1.5 s at once, with a read right away.
- Lifecycle: `LudoNetLifecycle.subscribe` closes the socket when the app is hidden and reconnects at once, with no backoff to wait out, when it is shown. The board already reads the snapshot on resume.
- Commands, presence: every command is still an HTTP request. `presence` is ignored (it names only the caller's own seat).
- Seat names: online seats show the persona name and avatar the server sends (`display_name`, `avatar_id`); no online seat is labelled "Bot N" or flagged as a bot (the server plays bot seats and never says which). The local vs-computer mode is unchanged.

## Admin multiplayer page (epic 33, milestone 8)

`/admin/multiplayer` (admin session only; `proxy.ts` redirects everyone else to the sign-in page, and the page checks again) shows, per game, with a 1 h / 24 h / 7 d range in the URL (`?range=`):

- **Live** (read from each game's own tables, not the range): searching tickets, active matches split into humans only and with bots, open rooms, deadlines overdue by more than 5 s.
- **Matchmaking**: tickets created, matched with humans versus bot-filled (and the bot-fill rate), wait-to-match p50/p90 (all, humans, bot-filled), cancelled, expired.
- **Matches**: started, completed, forfeits, abandoned, aborted, ended on the clock, turn timeouts, AFK takeovers, average duration of completed matches.
- **Bots**: share of started matches with a bot seat, and the human win rate against bots by difficulty (Ludo: the difficulty of a matchmaking bot seat, or `takeover` when the only bot seats are human seats the server took over after missed turns, told apart by seat subject; a taken-over seat winning counts as a bot win; Chess: the strength band of the bot persona's rating). `match_ended` telemetry carries `meta.botDifficulty` and `meta.humanWon` for this; both stay on the server.
- **Relay health**: one row per instance from `relay_heartbeats` (leader or standby, heartbeat age, sockets, rooms, timers armed, scheduler lag p50/p95, version), and the advances by source. A cron share of 20% or more (over at least 10 advances), no fresh heartbeat, or no leader marks the relay degraded.

The queries live in `packages/api/src/games/match/insights.ts` (composition and rates), `insights-drizzle.ts` (SQL) and `memory-insights.ts` (the same rules in memory, for tests). The page imports them through `@repo/api/match-insights`. A match counts as "with bots" when its telemetry says `botSeats > 0` or a `bot_filled` event names its match id in the range. Games appear from telemetry (any `game_id`), so a future game shows up as soon as it records events; its live row reads the generic `match_*` tables. Ludo figures cover every environment together.

## Deployment

- **Image.** `apps/relay/Dockerfile` (build from the repository root: `docker build -f apps/relay/Dockerfile .`). The build stage makes a two-package workspace (`@repo/relay` and `@repo/match-core`), installs the pinned dependencies and bundles everything into one `relay.js`; the runtime stage is `oven/bun` slim with only that file, runs as the non-root `bun` user, and has a `/healthz` health check.
- **Host.** A VPS with Docker, a DNS `A` record for `relay.zyberstudio.com` pointing at it, and a firewall that allows 443 only (Caddy's certificate challenge uses 443, so 80 stays closed).
- **Compose.** `deploy/relay/docker-compose.yml` runs the relay (read-only root, no capabilities, never published on the host) behind Caddy, which gets a certificate for `relay.zyberstudio.com` with the TLS-ALPN challenge and proxies WebSockets. Only port 443 is published. Copy `deploy/relay/` to the VPS (default `/opt/match-relay`), create `.env` from `.env.example`, then `docker compose pull && docker compose up -d`.
- **CI.** `.github/workflows/deploy-relay.yml` builds the image on every change to `apps/relay`, `packages/match-core` or `deploy/relay` (pull requests only build). On `main` it pushes `ghcr.io/ai-genapps/match-relay:<sha>` and `:latest`, then, when the secrets `RELAY_SSH_HOST`, `RELAY_SSH_USER`, `RELAY_SSH_KEY` and `RELAY_SSH_KNOWN_HOSTS` (the host key line from `ssh-keyscan -t ed25519 <host>`, checked with `StrictHostKeyChecking=yes`) exist, runs `docker compose pull && up -d` on the VPS with `RELAY_IMAGE_TAG` set to the sha (repository variable `RELAY_DEPLOY_DIR` overrides the directory). Without the secrets the image is pushed and the rollout is manual.
- **Tests.** `bun run --filter @repo/relay test` (protocol, rooms, signing, scheduler on a fake clock, an in-process end-to-end test with the API's real advance route). The Postgres adapter tests need `MATCH_TEST_DATABASE_URL` pointing at a throwaway database with the migrations applied; `web-games-ci.yml` runs them.

The go-live runbook (VPS, database role, secrets, rollout order, flag flips, rollback, monitoring and incidents) is [Relay runbook](../setup/relay-runbook). The overall design is in [Match service](match-service).
