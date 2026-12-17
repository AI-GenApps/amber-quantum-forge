# Chess Online Backend

## Overview

Server-authoritative online chess for the web game (`apps-games/chess`). The backend lives in `packages/api/src/games/chess` and is mounted by `apps/web` at `/api/games/chess`. Postgres (Drizzle, `chess_*` tables) is the source of truth; the legality of every move, SAN, and every game end (checkmate, stalemate, threefold, fifty-move, insufficient material) comes from `@web-games/chess-core`, the same package the client uses. The route list is in `openapi/api.yaml` (tag `chess`).

Milestone scope: M3 (data model, routes, server clocks, ratings) and M4 (realtime WebSocket transport with Redis fan-out, described in [Realtime](#realtime-m4)).

## Authentication and identity

Every route except the cron sweep requires `Authorization: Bearer <API JWT>` from `POST /api/auth/exchange` (Firebase anonymous users are accepted there). The uid is the JWT `sub`. A `chess_players` row is created lazily with a generated username (`guest_player1234` for a guest, `player1234` otherwise); the client sets the real one with `PUT /games/chess/profile`. A guest can optionally link Sign in with Apple or Google in the client (Firebase `linkWithCredential` keeps the same uid, so the same `chess_players` row, rating and history); the profile responses carry `account: { kind }` (`guest`, `apple`, `google` or `other`) derived from the token's `provider` claim (the provider of the current sign-in; a profile can have both Apple and Google linked, see below). Chess never stores or returns an email or real name: a username is the only public identity (the email of a signed-in Apple or Google account is read from Firebase on the device and shown on the device only; it is never sent to the server). The wire and database field is still called `nickname`; see [Usernames](#usernames).

## Usernames

The `nickname` field is the player's username, enforced by the server. Rules (`packages/api/src/games/chess/username.ts`): 3-20 ASCII letters, digits and `_`, starting with a letter or digit; unique case-insensitively among live players (casing is kept), enforced by the partial unique index `chess_players_nickname_live_idx` on `lower(nickname) WHERE uid NOT LIKE 'deleted:%'` (anonymised players all share `Deleted player` and are excluded). A guest (account kind `guest`) is always `guest_<name>`: `PUT /profile` adds the prefix when missing and the part after it is 3-14 characters. Linked accounts (`apple`, `google`) and `other` (admin test players such as `RookBot`) may not start with `guest_` in any case. Errors: 400 `invalid_username`, 409 `username_taken` (checked in the transaction and again from the unique violation, which the stores map to `NicknameTakenError`; the Drizzle store runs the write in a savepoint so the transaction survives). Defaults for new players come from `ensurePlayer` (match operations, kind unknown, `player####`) or `GET /profile` (kind known: `guest_player####` or `player####`), retrying random digits until free.

Lazy normalisation happens only in `ChessService.getProfile(uid, kind)` (kind from the token's provider, as for `account.kind`), never in match operations: a guest without the prefix gets it; a linked account with it drops it, so after "Save with Google" the `guest_` prefix disappears on the next profile load; legacy names with spaces or odd characters are cleaned (spaces become `_`); on a collision the smallest free number is appended, shortening the name to stay within 20 characters. Migration `0014_chess_username_unique.sql` did the same once for existing rows (without the prefix step, since account kinds are not stored) before creating the index.

## Account deletion

`DELETE /api/games/chess/account` (App Store guideline 5.1.1(v)) answers `200 { "deleted": true }` and is idempotent. `ChessService.deleteAccount` runs in one transaction: it resigns every active match of the player (through `endMatch`, so the opponent wins with a normal `resign` ending, Elo settles for rated games and the `ended` event is published to the opponent's sockets after commit), cancels waiting quick-match tickets and open rooms, deletes the player's `chess_training_daily` rows (`ChessTx.deleteTrainingFor`, run whether or not a profile exists), then anonymises the player without a schema change: the `chess_players` row is renamed `Deleted player` and re-keyed to a fresh throwaway uid `deleted:<uuid>` (`chess_players.uid` has no foreign keys), and every `white_uid`, `black_uid`, `draw_offer_by`, `rematch_offer_by`, event `actor_uid`, room and ticket uid is rewritten to it; the `started` event payload and the PGN `White`/`Black` tags are rewritten too, so no row or replayed event names the old uid or nickname. Each deletion gets its own throwaway uid, so two deleted opponents never collide, and nobody can authenticate as it. The route then runs `removeChessIdentity` (`account.ts`): revoke all refresh tokens of the user, delete the uid's `auth` row, delete the `users` row when no other `auth` row uses it (never the legacy shared `email = ''` row), then `firebase-admin` `deleteUser` (skipped for `chess-test:` uids, "user not found" tolerated). A failure there answers 503 `chess_account_deletion_incomplete`; the chess data is already gone and a retry finishes the rest. Access tokens already issued stay valid until they expire (6 hours): the client must drop them.

## Data model

All tables are in `packages/db/src/schema.ts`; the migrations are `packages/db/migrations/0013_sturdy_eternity.sql` (generated with `drizzle-kit generate`, never pushed) and `0014_chess_username_unique.sql` (sanitises and de-duplicates existing usernames, then adds the unique index on `lower(nickname)` of live players).

| Table | Purpose |
| --- | --- |
| `chess_players` | uid, nickname (the username, unique case-insensitively among live players), `rating` (Elo, starts 1200, floor 100), `games` (rated games finished, drives K) |
| `chess_matches` | players, time control, status (`active`/`finished`/`aborted`), result, reason, `fen`, `moves_uci`, `pgn`, clocks, `turn_started_at`, `deadline_at`, `seq`, `rated`, draw/rematch state, rating before/after, `bot_color` and `bot_persona` (server bot seat, migration 0020) |
| `chess_match_events` | append-only log `(match_id, seq)`; `type`, `actor_uid`, `client_id` (unique per match, move idempotency), `payload` |
| `chess_rooms` | private rooms: 6-char `code`, host/guest, time control, `rated`, `host_color`, status, `match_id`, `expires_at`, `idempotency_key` (migration 0020) |
| `chess_matchmaking_tickets` | quick-match queue: uid, time control, `rated`, rating snapshot, status, `match_id`, `idempotency_key` (migration 0020) |
| `chess_training_daily` | Daily memory challenge: one scored attempt per `(uid, date)`; `generator_version`, `accuracy`, `duration_ms`, `placement`, `created_at` (migration `0016_chess_training_daily.sql`) |

`moves_uci` is the replay source: every request rebuilds the position from the start with chess-core (so repetition counts are exact). A match is at most a few hundred plies, so this is cheap and avoids storing engine internals.

## Atomicity and the event log

`ChessStore.transact(fn)` is one database transaction (`DrizzleChessStore`: `db.transaction`; `InMemoryChessStore`: serialised with rollback). Rows a request mutates (match, room, ticket) are read `FOR UPDATE`, so two requests on one match serialise on the match row and `(match_id, seq)` stays gap-free; the composite primary key makes a lost race fail loudly instead of silently reordering.

Every state change appends exactly one `chess_match_events` row inside the same transaction that updates `chess_matches` and bumps `chess_matches.seq`:

| Event | Emitted by |
| --- | --- |
| `started` | room join, quick-match pairing, rematch (seq 1) |
| `move` | accepted move; payload has `uci`, `san`, `color`, `ply`, `fen`, `whiteMs`, `blackMs` |
| `draw_offered`, `draw_declined` | draw flow |
| `rematch_offered`, `rematch_accepted` | rematch flow (`matchId` of the new match) |
| `chat` | preset phrase |
| `ended` | any terminal transition; payload has `status`, `result`, `reason`, `ratings` (before/after/delta, null when unrated) |

A move that ends the game appends `move` then `ended`. Chat bumps `seq` too, so a client that sends a move with a stale `expectedSeq` gets `409 chess_stale_seq` together with the current match and should re-validate and resend.

### Publish hook

`ChessEventPublisher.publish(matchId, events)` (`publisher.ts`) is called by `ChessService` after the transaction committed, once per match, with that request's new events in `seq` order. The service's own default is `NullChessEventPublisher` (no-op), but the configured service (`routes.ts`) defaults to the realtime publisher. A throwing or rejecting publisher is logged and swallowed: Postgres stays the source of truth and reconnecting clients replay with `GET /matches/:id/events?afterSeq=n`. The realtime layer (M4) implements it as `ChessRealtimePublisher` (`publish.ts`); `routes.ts` defaults to the lazy `chessRealtimePublisher`, and `getChessRealtime()` also installs its publisher with `setChessEventPublisher(publisher)` (the configured service delegates to whatever is installed at publish time). The room/ticket changes that create a match publish the new match's `started` event; ticket status itself is polled.

## Routes

All under `/api/games/chess`, JSON, errors as `{ "error": { "code", "message", "diagnosticId" }, ... }` (some carry the current `match`).

- Profile: `GET /profile`, `PUT /profile` (both answer `{ profile, account: { kind } }`)
- Account: `DELETE /account` (see below)
- Rooms: `POST /rooms`, `GET /rooms/:code`, `POST /rooms/:code/join`, `POST /rooms/:code/cancel`
- Quick match: `POST /quickmatch`, `GET /quickmatch/:id`, `DELETE /quickmatch/:id`
- Reads: `GET /matches/active`, `GET /matches/:id`, `GET /matches/:id/events?afterSeq=&limit=`
- Actions: `POST /matches/:id/{move,resign,abort,claim-timeout,draw/offer,draw/accept,draw/decline,rematch/offer,rematch/accept,chat}`
- Memory training: `POST /training/daily`, `GET /training/daily/:date/leaderboard?limit=` (see "Daily memory challenge")
- Cron: `GET|POST /cron/sweep-timeouts` (CRON_SECRET); the match service also advances chess deadlines (see "Match service")

Only players can read or act on a match (403 `chess_not_a_player`).

### Moves

`POST /matches/:id/move {clientMoveId, uci, expectedSeq, thinkMs?}` is processed in this order: membership, duplicate `clientMoveId` (returns the current state with `duplicate: true`, nothing changes, even after the game ended), first-move window, match active, `expectedSeq === seq` (else 409 `chess_stale_seq`), turn (409 `chess_not_your_turn`), legality via chess-core (400 `chess_illegal_move`), clock (see below). `uci` is coordinate notation (`e2e4`, `e7e8q`); castling is `e1g1`/`e1c1`, exactly the moves chess-core generates.

### Rooms

`POST /rooms {baseSeconds, incrementSeconds, rated?, color?}` (optional `Idempotency-Key` header or `idempotencyKey` body field, see "Caps, rate limit and idempotency") returns a code from the alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` and an `invite` payload `{v, game, code, path, url}` (`url` is set when `CHESS_INVITE_BASE_URL` is configured, otherwise null and the client builds the link). Rooms are casual by default, last 15 minutes and are lazily expired on read plus swept by cron. The guest joins with `POST /rooms/:code/join`, which creates the match atomically (a second joiner gets 409 `chess_room_unavailable`). The host cannot join their own room.

### Quick match

`POST /quickmatch {baseSeconds, incrementSeconds, rated?}` (default rated; optional idempotency key as for rooms) cancels the caller's older waiting tickets, inserts a ticket and tries to pair at once. Candidates must have the same time control and rated flag; ratings must be within `max(window(ageA), window(ageB))` where `window(age) = min(1000, 100 + 50 * floor(age / 5 s))`. Pairing is retried on every poll, by the cron sweep and by the match service (every 10 s while the ticket waits); tickets expire after 120 s. An unrated ticket that nobody pairs with is completed with a server bot (see "Bot fallback"). Colours are random. Candidate rows are read `FOR UPDATE SKIP LOCKED`, so concurrent pairers never match one ticket twice.

## Clocks

Time control: `baseSeconds` (0 = untimed; timed 15 s to 3 h) and `incrementSeconds` (0-60). Presets used by the client: 1+0, 2+1, 3+2, 5+0, 10+0, 15+10; custom and untimed use the same fields.

- The clock is stopped until both sides have moved (`ply < 2`). Instead the side to move has a 60 s window; if it passes the match is **aborted and unrated** (`first_move_timeout`). Untimed games use the same first-move window.
- From then on the side to move burns `now - turn_started_at`. `white_ms`/`black_ms` store the remaining time **as of `turn_started_at`**; clients interpolate with `clock.serverNow`.
- A move charges the elapsed time, then adds the increment (also after each side's first move, FIDE style): `remaining = before - charged + increment * 1000`.
- A side flags when `remaining <= 0`, i.e. exactly at `turn_started_at + remaining_at_turn_start`. `deadline_at` stores that instant (or the first-move window end) and is what the lazy check and the cron sweep compare with `now`.
- **Lag compensation:** a move may carry `thinkMs`, the client-measured time between receiving the turn and sending the move. The server credits `min(max(0, elapsed - thinkMs), 300 ms)` back, so at most 300 ms of transport delay per move is forgiven. A client cannot claim more: no `thinkMs` (or one at or above the server's measurement) means no credit. Lazy timeouts and the sweep never apply credit, so a late move can lose to a read that happened a few hundred ms earlier; this is the accepted trade-off of not holding the match open.
- **Flag vs insufficient material:** when the flagging side's opponent cannot checkmate by any series of legal moves (`material.ts`: no pawn/rook/queen, and no minor-piece combination that can mate even with cooperation), the game is drawn (`timeout_vs_insufficient`) instead of lost on time (FIDE 6.9). Same approximation as Lichess; two knights against a bare king still count as mating material.
- **Lazy + cron timeouts:** every match read and every action first applies the timeout if `deadline_at <= now` (inside the same transaction). A move that arrives after its own flag is refused with 409 `chess_match_not_active` (state attached), and the timeout is persisted. `apps/web/vercel.json` runs `/api/games/chess/cron/sweep-timeouts` every minute as a backstop for matches nobody reads.

## Results, draws and aborts

- Automatic ends from chess-core: checkmate, stalemate, insufficient material, fifty-move (halfmove >= 100), threefold repetition. The same rules the offline game uses.
- `resign`, `draw/offer` (only after both sides moved; max 5 offers per player; a crossing offer is an acceptance; any move withdraws the offer), `draw/accept`, `draw/decline`.
- `abort` is allowed while fewer than two plies were played, by either player, and is never rated.
- `claim-timeout` reports a match the lazy check already ended by time, or answers 409 `chess_timeout_not_reached` while time remains.
- `rematch/offer` / `rematch/accept` after the match ended: the accept returns the **new** match with colours swapped, same control and rated flag (`origin: rematch`); the old match records `rematch_match_id`.
- Chat: only the ten preset phrase ids (`good_luck`, `good_game`, `well_played`, `nice_move`, `thanks`, `oops`, `hurry_up`, `take_your_time`, `rematch_please`, `sorry_connection`), at most 20 per player and match (429 `chess_chat_limit`).

## Ratings

Elo for **rated finished games only** (`rated` rooms and quick matches; aborted games never). Both new ratings are computed from the pre-game ratings; each side uses its own K: 32 while it has fewer than 30 rated games, else 20. Expected score `1 / (1 + 10^((opp - own) / 400))`, results rounded half away from zero, floor 100, start 1200. `chess_players.games` counts rated finished games; the `ended` event and `ratingChange` carry before/after/delta. This is separate from the offline rating in chess-core (start 800, AI opponents).

Rating settlement is race-safe: a player may have several active matches, so `endMatch` locks both `chess_players` rows `FOR UPDATE` (`ChessTx.getPlayerForUpdate`) in ascending uid order, inside the same transaction that already holds the match row lock, before computing Elo. Two endings for one player therefore serialise (no lost rating or `games` update) and swapped-colour matches cannot deadlock. A `CHESS_TEST_DATABASE_URL` test ends two rated matches for one player concurrently and checks `games === 2` and a rating of 1199 or 1201 (serial settlement from the locked rating; a lost update would leave 1184 or 1216).

## Operations

- Cron: `CRON_SECRET` bearer (fails closed). Counters returned: `timedOut`, `paired`, `expiredTickets`, `expiredRooms`, `botFilled`.
- Env: `DATABASE_URL`, `API_JWT_SECRET`, `CRON_SECRET` (existing); `CHESS_INVITE_BASE_URL` (optional); `CHESS_MATCHMAKING_BOT_FILL_SECONDS` and `CHESS_BOT_FILL_DISABLED` (optional bot overrides, see "Bot fallback"); `REDIS_URL` for realtime fan-out across instances (optional, see Realtime). `docs-internal/setup/02-env-vars.md` is the reference.
- chess-core is consumed from source (`exports.default`) with generated declarations for types (`exports.types` -> `dist`, built by `bun run build` in `apps-games/chess-core`; turbo builds it before `web`). The Next.js type-check uses the declarations because `apps/web` targets ES5 and could not compile the engine source.
- Known limits: usernames are not moderated. Per-player caps, the create rate limit and the untimed inactivity expiry are described below.

## Match service (epic 33, milestone 4)

Chess runs on the shared match service: every state change that creates a due moment writes a `match_deadlines` row in the same database transaction, and the relay timer or the deadline cron calls the chess adapter (`match-adapter.ts`, registered by `createConfiguredChessCronRoutes`) to advance it. The legacy `/cron/sweep-timeouts` and the lazy checks on every read stay as the fallback, so the game behaves as before when the relay is down.

- **Deadline rows** (`deadlines.ts`, game id `chess`, subject id = match id, ticket id or room code): a match is due at the earliest of its clock or first-move window (`deadline_at`), the inactivity limit of an untimed game, and a bot's reply; a waiting ticket at the earliest of its expiry, its bot-fill time (unrated tickets only) and the next pairing retry (10 s); an open room at its expiry. They are derived from the rows a request wrote (`tracking.ts`: `trackTouches` notes the rows, `flushEffects` rewrites their deadlines and records the queued telemetry before commit), so no code path can forget one; a finished, matched, cancelled or expired subject clears its row. The version of a match deadline is the match `seq`.
- **Advance** (`service-sweep.ts`, `ChessService.advance`): idempotent. A match applies the bot's due reply and then the lazy timeout or inactivity rule; a ticket expires, pairs or is bot-filled; a room expires. It returns the next deadline and who acted (`bot` when the server played a bot move). `authorizeRelay` answers the relay-token route with an opaque seat id (`seat_<hash>`, never the uid).
- **Telemetry**: `ticket_created`, `ticket_cancelled`, `ticket_expired`, `matched`, `bot_filled` (subject `bot`), `match_started`, `match_ended`, `turn_timeout`; `meta.botSeats` says whether a bot sat at the table. The advance route adds `relay_advance` / `cron_advance`.

### Bot fallback

An **unrated** quick-match ticket that is still waiting after a jittered 20-35 s (`CHESS_BOT_FILL_POLICY`, deterministic per ticket id) is paired with a server bot. Never for rated tickets, rooms or rematches of people (`bot-policy.md`). Env: `CHESS_MATCHMAKING_BOT_FILL_SECONDS` fixes the wait, `CHESS_BOT_FILL_DISABLED=1` switches bots off.

Disclosure: the app (lobby and About), the privacy policy and the support page say "Online matches may include AI opponents when no other player is available." Add the same sentence to the store listing text.

- The match row carries `bot_color` and `bot_persona` (`{ name, avatarId, rating }`). The bot's uid in `white_uid`/`black_uid` is 28 base62 characters (mixed case, the shape of a Firebase uid) derived from the match id and colour; it has no `bot:` prefix and no `chess_players` row, so a bot can never appear in leaderboards, search or training stats, and a rematch keeps it (the opponent's uid never changes). A database check ties `bot_persona` to `bot_color`, and the wire builder refuses a bot seat without a persona instead of creating a player row for it. The persona name is fitted to the username rules (3-20 letters, digits and `_`: the core's handle style `Riya.07` becomes `Riya_07`) and is checked against live usernames in the transaction, drawing another seed on a clash, so no bot carries a name a person could not have or a real player's name. The wire shows the persona name and a display rating within 60 of the player; no field tells a client that a seat is a bot. On the Vercel WebSocket hub the bot's seat is reported as always present (`ChessService.botSeatOf`, server side only), so a client never shows an opponent-gone notice for it.
- A bot match is always unrated: `startMatch` refuses a rated match with a bot and `endMatch` never settles Elo for one (no rating or `games` change). Resigning or being mated changes nothing.
- Moves (`bot-play.ts`, `bot-engine.ts`): the reply is due `thinkTimeMs` after the player's move (log-normal, scaled to the bot's clock and the position's branching, at least 0.8 s, never above half of the bot's clock). It is applied by `advance` (relay or deadline cron), by the Vercel hub's own timer armed for the due moment (so a connected client gets it on time without the relay), or lazily by the next read or command. The bot is charged only its think time (its clock is settled against the due instant), but the move, the human's `turnStartedAt`, their `deadlineAt` and the event time are stamped when the reply is applied, so a reply that is noticed late never costs the human time. The move comes from `@web-games/chess-engine` run in-process with a 250 ms budget (`searchSync` with `movetime`), its depth capped by the persona rating (1 to 8) plus a blunder rate (30% below 800 down to 1% at 2000+) where a weak chess-core persona picks instead. If the engine throws, finds nothing or returns an illegal move, a bounded chess-core search (node budget, no clock) answers. A pending draw offer is declined when the bot moves; a rematch request is accepted at once (same persona, colours swapped, still unrated).
- With the relay on, the relay timer fires the bot's reply deadline and the API publishes the move to the relay socket. Without the relay (the default until the go-live runbook is followed), a bot's reply reaches a connected client from the Vercel hub's bot timer (`botSeatOf` gives the hub the due moment; it reads the match at that moment, which applies and publishes the reply). A client without a socket gets it when it polls, and the deadline cron (every minute) is the backstop for a match nobody holds open. The reply is stamped when applied, so none of these delays is charged to the human.

### Untimed games: inactivity expiry

Clocks stay authoritative for timed games: nobody forfeits early. An untimed game has no clock, so a game with at least two plies in which the side to move does nothing for 72 hours (`UNTIMED_INACTIVITY_MS`, counted from `turn_started_at`) ends as `abandoned`, won by the player who is **not** on move (`reason: abandoned`, result `1-0` or `0-1`). It is unrated, with no Elo change, when fewer than 10 plies were played (`ABANDON_RATED_MIN_PLIES`); from 10 plies on a rated game settles normally. The deadline lives only in `match_deadlines` and is derived on the fly (`inactivityDeadlineMs`); `deadline_at` and the clock frames stay null for untimed games, so clients see no change. Before two plies the 60 s first-move window still aborts the game.

### Caps, rate limit and idempotency

- At most 1 active quick match and 3 open (unexpired) rooms per player (`DEFAULT_CHESS_LIMITS`; only a running quick match counts, a room match or a rematch does not, and a new ticket still replaces the player's own waiting ticket). Over the cap: `409 chess_active_match_limit` (with `matchId` of the running game) or `409 chess_room_limit`. A create first brings the player's running matches up to now (a clock that already ran out, a bot reply that is due), so a finished-but-unswept match does not block a new search, then locks the player's `chess_players` row `FOR UPDATE` before counting, so two concurrent creates cannot both pass a cap. An untimed quick match nobody moves in still counts until it is resigned or its 72 h inactivity limit ends it.
- Ticket and room creation are limited to 10 each per player per minute (`createKeyedWindowLimiter` in `match/rate-limit.ts`): `429 chess_rate_limited` with `retryAfterSeconds`. A replay of an idempotent create (below) is answered before the budget is charged, so a retry near the limit still gets the first ticket or room. The window is kept per serverless instance, so it bounds a client hammering one instance rather than the fleet; the caps above are the fleet-wide guard.
- `Idempotency-Key` header (or `idempotencyKey` in the body; 8-64 letters, digits, `-`, `_`) on `POST /quickmatch` and `POST /rooms`: a retry returns the first ticket or room instead of creating another, even after it matched or when the rate budget is spent. A replayed ticket older than its 120 s TTL expires like any other and is neither paired nor bot-filled. Partial unique indexes on `(uid, idempotency_key)` and `(host_uid, idempotency_key)` settle concurrent retries: the loser rolls back and finds the winner.

## Realtime (M4)

Moves, clocks, presence and chat reach the opponent over a WebSocket on a Vercel Function. HTTP stays fully supported and is the recovery path.

Since epic 33 the web client can instead listen on the shared match relay (`relay.zyberstudio.com`): it does so when `GET /api/config/app-metadata` advertises `match_relay` and `feature_flags.chessRealtimeRelay` is `true`, and falls back to this Vercel WebSocket, then to HTTP polling, when the relay cannot be used. Commands stay HTTP either way. The relay carries the same public event frames (no uid, no `clientId`), and replaces this WebSocket only for matches that start with the flag on. Transport selection and relay details: [Match relay](match-relay); rollout and rollback: [Relay runbook](../setup/relay-runbook); the shared design: [Match service](match-service).

### Transport

`GET /api/chess/ws` (`apps/web/app/api/chess/ws/route.ts`, `maxDuration = 800`) authenticates, then returns `upgradeWebSocket()` from `@vercel/functions` (>= 3.10, with the `ws` package) and hands the socket to `ChessRealtime.accept` in `packages/api/src/games/chess/realtime` (import `@repo/api/chess-realtime`). The Hono catch-all keeps serving every HTTP route. Outside the Vercel runtime (`next dev`, `next start`) `upgradeWebSocket` is unavailable and the route answers `501 chess_realtime_unavailable`; a plain HTTP request gets `426`.

Authentication happens before the upgrade, with the same API JWT as the HTTP routes. Browsers cannot set headers on a WebSocket, so the token is either the `token` query parameter or, preferred because it stays out of access logs, the sub-protocols `chess.v1, bearer.<jwt>` (offer `chess.v1` first; the server selects it and never echoes the token). `Authorization: Bearer` also works for non-browser clients. Failure answers `401` and no socket exists. An optional `?matchId=` additionally refuses non-participants with `403` (or `404`) before the upgrade; `join` checks membership again either way and closes a stranger with `4403`.

A Vercel Function ends a socket at its max duration. The server recycles each socket itself after 770 s (`close 4000 recycle`); the client reconnects at once on 4000 and with backoff 1 s doubling to 30 s on anything else, and re-sends `join` with the last `seq` it saw.

### Protocol (version 1)

JSON text frames, one object each, every frame has `v: 1` and `t`. Clients may add `ref` (string, at most 64 chars) to any frame; the server echoes it on the `ack` or `error` that answers it. Client frames over 4 KB, malformed JSON, or an unsupported `v` get an `error` (`chess_bad_frame`) and close `4400`; more than 30 frames in a second closes `4429`.

Client to server:

| `t` | Fields | Effect (same service method as the HTTP route) |
| --- | --- | --- |
| `join` | `matchId`, `lastSeq?` | Attach to a match. Omit `lastSeq` on a fresh join (snapshot only); send the last seen `seq` on a reconnect to replay what was missed. One match per socket; a second `join` switches. |
| `move` | `clientMoveId`, `uci`, `expectedSeq`, `thinkMs?` | `ChessService.submitMove` (`POST /matches/:id/move`), validated by the same `parseMoveInput` and chess-core. |
| `resign`, `abort` | none | `resign`, `abort` |
| `draw_offer`, `draw_accept`, `draw_decline` | none | `offerDraw`, `respondDraw(true/false)` |
| `rematch_offer`, `rematch_accept` | none | `offerRematch`, `acceptRematch`; the `ack` carries the new `matchId` when a rematch started. |
| `chat` | `phraseId` (one of the ten presets) | `sendChat` |
| `ping` | `nonce?` | `pong` |

Server to client:

| `t` | Fields | Notes |
| --- | --- | --- |
| `snapshot` | `matchId`, `seq`, `match` (the `PublicChessMatchWire` for the viewer: `ChessMatchWire` without the seats' uids), `fanout` (`redis` or `local`), `pollMs` | First frame after `join`. With `fanout: local`, or when no socket can be opened, clients also poll `GET /matches/:id/events?afterSeq=` every `pollMs`. |
| `event` | `matchId`, `seq`, `type`, `actorUid`, `clientId`, `payload`, `createdAt`, `replay?` | One `chess_match_events` row. `replay: true` marks events at or below the snapshot's `seq` that a reconnecting client had missed. |
| `clock` | `whiteMs`, `blackMs`, `turn`, `running`, `turnStartedAt`, `deadlineAt`, `serverNow` | Epoch ms. Sent after the snapshot and after every batch of events, never on a timer. `whiteMs`/`blackMs` are the remaining time as of `turnStartedAt`; the client shows `remaining = ms - (clientNow + (serverNow - receivedAt) - turnStartedAt)` for the side to move while `running`. |
| `presence` | `white`, `black` | Whether each player has a live socket on any instance. |
| `ack` | `ref?`, `duplicate?`, `matchId?` | A frame was applied (a repeated `clientMoveId` is acknowledged with `duplicate: true`). |
| `error` | `ref?`, `code`, `message`, `status`, `diagnosticId?`, `match?` | The same codes as the HTTP routes plus `chess_bad_frame`, `chess_join_required`, `chess_rate_limited`; `match` carries the current state on `chess_stale_seq` and `chess_match_not_active`. |
| `pong` | `nonce?`, `serverNow` | |

Close codes: `4000` recycle (reconnect now), `4400` bad frame, `4403` not a player, `4404` no such match, `4408` no `join` within 15 s, `4429` rate limited. The server pings every 20 s and drops a socket that misses a pong.

### What a client may see of an event

Socket frames, `GET /matches/:id/events` and the relay all carry the public event (`public-event.ts`): `actorUid` and `clientId` are `null` and no payload holds a `uid` (the `started` payload's `white` and `black` keep `nickname` and `rating`). Match snapshots are public too (`publicMatch`): `white` and `black` carry `nickname` and `rating` and no `uid`, in `GET /matches/:id`, `GET /matches/active`, the room join, move and action responses, the socket `snapshot` frame and the `match` attached to an error (`ChessError.response()` and the socket `error` frame). The service and the stores still hold the full `ChessMatchWire`. A room names its host by `nickname` only (`ChessRoomWire.host`), in `GET /rooms/:code`, the room join and cancel. A human move had a `clientId` and a bot move none, and a bot seat's uid has no player row, so either would show which opponent is a bot. A client knows its own colour and matches its own move's echo by `ply` and `uci` (the ply fixes the colour). The service and the stores still hold the full event.

### Ordering, replay and exactly-once delivery

A session joins in this order: attach to the match channel (which subscribes to the bus and seeds its read cursor), read the snapshot and the events after `lastSeq` from Postgres, then go live. Events that arrive while it syncs are buffered. Live events are sent only when they are exactly `lastSent + 1`; older ones are dropped as duplicates and a gap triggers another catch-up from `chess_match_events`. Events can therefore arrive through three paths at once (the local publish, Redis, the Postgres tail) and the client still sees each `seq` once, in order, with no gap. The clock frame after each batch is computed from the event payloads (`ClockTracker`), not from a Postgres read.

At a deadline nobody has to act: the instance that holds the match's sockets asks the service to apply the timeout at `deadlineAt` (plus 100 ms), and the resulting `ended` event is published like any other. Several instances may race; the match row lock lets exactly one write it.

### Fan-out and presence (Redis)

With `REDIS_URL` set (Vercel Marketplace Redis, node-redis client):

- Publish: after the commit, `ChessRealtimePublisher` delivers to this instance's sockets first, then `XADD chess:match:<matchId> MAXLEN ~ 200 * origin <instanceId> kind events data <json>` (one retry; a 1.5 s command timeout so a Redis outage never stalls a request) and a 6 h `EXPIRE`.
- Subscribe: each instance runs one blocking `XREAD BLOCK 5000` over every match it has a socket for, on a connection duplicated from the command client. The cursor of a match is seeded with `XREVRANGE ... COUNT 1` before the session reads Postgres, so nothing published afterwards is missed. Entries with the instance's own `origin` are skipped (already delivered locally). A per-instance wake stream (`chess:wake:<instanceId>`, `MAXLEN 1`) interrupts the blocked read when the set of watched matches changes. After an outage the read loop backs off (250 ms doubling to 5 s) and, once it recovers, every channel tails Postgres.
- Presence: sorted set `presence:chess:<matchId>`, member `<instanceId>:<uid>`, score = last heartbeat ms. A uid is ref-counted per instance (several tabs, one member); the member is added on the first socket and removed with `ZREM` when the last one closes, followed by a `kind presence` stream entry so every instance recomputes. Each instance heartbeats every 5 s; a member older than 30 s is stale and ignored (a crashed instance's players go offline within 30 s).
- Safety net: every channel also tails Postgres (`getEvents`) every 15 s, delivering through the same dedup gate, so even a flushed Redis cannot leave a socket stuck.

Without `REDIS_URL` the bus is in-process: events published by this instance reach its sockets, presence lives in memory, and the Postgres tail runs every 3 s so events written by other instances (for example the HTTP routes running in another function) still arrive. `snapshot.fanout` is `local` and `pollMs` is 3000.

Where the realtime layer is installed: `routes.ts` defaults its publisher hook to `chessRealtimePublisher` (`publish.ts`), which resolves the process-wide realtime lazily with a dynamic import (no import cycle). So every bundle that can publish an event creates the hub and its Redis connections on its first publish, with no setup: the WebSocket route (it also creates the realtime eagerly with `getChessRealtime()` to accept sockets) and the Hono catch-all, which is a separate Vercel function that never serves a socket but originates events (room joins, matchmaking pairings, cron timeouts, HTTP-fallback moves, resigns, draws). Those reach sockets on every instance through the Redis stream; `src/games/chess/realtime/default-publisher.test.ts` asserts the default and the integration test's lazy process proves it end to end. `setChessEventPublisher` stays as the override for tests.

### Tests

```bash
cd packages/api && bunx vitest run src/games/chess/realtime     # unit: protocol, clock, fake-Redis bus, sessions on 1-2 instances
cd packages/api && bun run test                                  # ONE vitest run (src + test/chess-realtime); file filters after `--` apply to all, the integration suite logs "SKIPPED" without REDIS_INTEGRATION=1
cd packages/api && bun run test:realtime                         # REDIS_INTEGRATION=1: real Redis + Postgres, two server processes
```

`bun run test:realtime` needs `redis-server`, a PostgreSQL server install (`postgres` and `initdb`; `brew install redis postgresql@16`) and `bun`. It starts a Redis and a PostgreSQL cluster on random loopback ports (the migration `0013` is applied; no `.env` or remote database is touched), launches two `server.ts` processes that share them, connects one WebSocket client to each, plays a game and asserts that every move reaches the opponent on the other process in under 300 ms (about 3 ms locally), that a killed client reconnects to the other process and receives exactly the missed events (marked `replay`, no gap, no duplicate), that presence follows disconnects, that strangers are rejected, that a process which never opened a socket (it models the Next.js catch-all bundle: the realtime module is untouched at startup and nothing installs a publisher, so it relies on the default `routes.ts` installs, the lazy `chessRealtimePublisher`) creates its Redis connections on its first published event, so an HTTP room join, move and resign made there reach a socket on another process in under 300 ms, and that a third process without `REDIS_URL` still works through the Postgres tail. Evidence is written to `.agents/resources/2026-12-11/chess-release/M4/`. The test server (`packages/api/test/chess-realtime/server.ts`) uses `ws` directly because `upgradeWebSocket` needs the Vercel runtime; it calls the same `authenticate` and `accept` as the route.

## Tests and local database

```bash
cd packages/api && bunx vitest run src/games/chess      # memory store, fake clock
# Drizzle adapter against a throwaway local Postgres with migrations through 0015 applied:
CHESS_TEST_DATABASE_URL=postgres://user@127.0.0.1:5432/chess_test bunx vitest run src/games/chess/drizzle-postgres
```

The Drizzle suite is skipped without `CHESS_TEST_DATABASE_URL`; never point it at a shared or remote database.

## Daily memory challenge

Memory training (apps-games/chess, chess-core `training/`) has a seeded Daily position: `dailyPosition(date)` is the same for everyone on a given `YYYY-MM-DD` and `GENERATOR_VERSION` (currently 1). The player studies it, rebuilds it from memory and submits. Offline play needs no server; the online leaderboard adds:

- `POST /api/games/chess/training/daily` `{ date, placement, durationMs, generatorVersion }` (API JWT required, `201 { result }`). The server never trusts a client accuracy: it recomputes it with chess-core `scoreDaily(date, placement)`. `placement` must be only the piece placement field of a FEN (`/^[1-8pnbrqkPNBRQK/]+$/`, at most 71 characters; chess-core would also accept a full FEN, the route does not). `date` must be within `[today-1, today+1]` by the server's UTC clock (covers every timezone from UTC-12 to UTC+14), `generatorVersion` must equal `GENERATOR_VERSION` (409 `generator_mismatch`, the body names the server's version so the app can tell the player to update), `durationMs` is clamped to 1 s .. 30 min. The first submission per `(uid, date)` wins: a repeat, or a concurrent duplicate that loses `INSERT ... ON CONFLICT DO NOTHING`, answers 409 `already_submitted` with the stored `result`. The player's chess profile (username) is created when missing.
- `GET /api/games/chess/training/daily/:date/leaderboard?limit=50` (max 100) is public. `entries` are ordered by `accuracy` desc, `duration_ms` asc, `created_at` asc, then uid, each with the live player's username and rank; deleted players (`uid LIKE 'deleted:%'`, or no `chess_players` row) never appear. A valid Bearer token adds `you` (own result and rank, also past `limit`) and marks the caller's row; an invalid one is 401 so the client refreshes its token. Entries carry no uid.
- Table `chess_training_daily` (`packages/db/src/schema-chess.ts`): primary key `(uid, date)`, check `accuracy BETWEEN 0 AND 100`, index `(date, accuracy DESC, duration_ms)` for the leaderboard. Migration `0016_chess_training_daily.sql` is additive (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`) and is applied by the normal migration step, never pushed from a workstation.
- Account deletion removes the player's rows (see "Account deletion"); the privacy policy says the username and Daily scores are public on the leaderboard and deleted with the account.
- Code: `training.ts` (validation and operations), `ChessService.submitDailyTraining` / `dailyTrainingLeaderboard`, `ChessTx` methods `getTrainingDaily`, `insertTrainingDaily`, `listTrainingLeaderboard`, `trainingRankOf`, `deleteTrainingFor` in the memory and Drizzle stores. `packages/api/scripts/chess-dev-server.ts` mounts the same `createChessRoutes`, so the e2e API stand-in serves both routes. Tests: `training-scenarios.ts` runs against the memory store (`training-service.test.ts`) and PostgreSQL (`training-postgres.test.ts`, needs `CHESS_TEST_DATABASE_URL` with migration 0015 applied); `training-routes.test.ts` covers auth, validation and the wire shapes.

## Two logins on one profile

Apple and Google are separate Firebase logins, so signing in with the other one used to open a new, empty profile. A saved profile can now add its other login: `AccountService.addLogin(provider)` links the Apple or Google credential to the current Firebase user (`linkWithCredential`, same uid), re-exchanges the API token and reloads the profile. If the credential already belongs to another Firebase user the app shows an "already has its own Chess profile" message and changes nothing (no switch, no merge). The linked providers and their emails come from Firebase `providerData` on the device and are stored locally with the account kind (`chess.online.account-providers`, `chess.online.account-emails`); the server only sees the provider of the current sign-in and needed no change. Decisions: A27-17 and A27-18 in `.agents/games/chess/decisions-log.md`.
