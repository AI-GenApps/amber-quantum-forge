# Chess Online Backend

## Overview

Server-authoritative online chess for the web game (`apps-games/chess`). The backend lives in `packages/api/src/games/chess` and is mounted by `apps/web` at `/api/games/chess`. Postgres (Drizzle, `chess_*` tables) is the source of truth; the legality of every move, SAN, and every game end (checkmate, stalemate, threefold, fifty-move, insufficient material) comes from `@web-games/chess-core`, the same package the client uses. The route list is in `openapi/api.yaml` (tag `chess`).

Milestone scope: M3 (data model, routes, server clocks, ratings). Realtime fan-out (WebSockets + Redis) is M4 and plugs into the publisher hook described below.

## Authentication and identity

Every route except the cron sweep requires `Authorization: Bearer <API JWT>` from `POST /api/auth/exchange` (Firebase anonymous users are accepted there). The uid is the JWT `sub`. A `chess_players` row is created lazily with a generated nickname (`Player0000`); the client sets the real one with `PUT /games/chess/profile`. There is no Google sign-in yet, so a nickname is the only public identity. Nicknames are 2-20 characters, any script, no control or markup characters, and are not unique.

## Data model

All tables are in `packages/db/src/schema.ts`; the migration is `packages/db/migrations/0013_sturdy_eternity.sql` (generated with `drizzle-kit generate`, never pushed).

| Table | Purpose |
| --- | --- |
| `chess_players` | uid, nickname, `rating` (Elo, starts 1200, floor 100), `games` (rated games finished, drives K) |
| `chess_matches` | players, time control, status (`active`/`finished`/`aborted`), result, reason, `fen`, `moves_uci`, `pgn`, clocks, `turn_started_at`, `deadline_at`, `seq`, `rated`, draw/rematch state, rating before/after |
| `chess_match_events` | append-only log `(match_id, seq)`; `type`, `actor_uid`, `client_id` (unique per match, move idempotency), `payload` |
| `chess_rooms` | private rooms: 6-char `code`, host/guest, time control, `rated`, `host_color`, status, `match_id`, `expires_at` |
| `chess_matchmaking_tickets` | quick-match queue: uid, time control, `rated`, rating snapshot, status, `match_id` |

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

### Publish hook (for M4)

`ChessEventPublisher.publish(matchId, events)` (`publisher.ts`) is called by `ChessService` after the transaction committed, once per match, with that request's new events in `seq` order. The default is `NullChessEventPublisher` (no-op). A throwing or rejecting publisher is logged and swallowed: Postgres stays the source of truth and reconnecting clients replay with `GET /matches/:id/events?afterSeq=n`. M4 installs its implementation with `setChessEventPublisher(publisher)` (exported from `@repo/api`'s chess module; the configured service delegates to whatever is installed at publish time), or by constructing `ChessService` itself. The room/ticket changes that create a match publish the new match's `started` event; ticket status itself is polled.

## Routes

All under `/api/games/chess`, JSON, errors as `{ "error": { "code", "message", "diagnosticId" }, ... }` (some carry the current `match`).

- Profile: `GET /profile`, `PUT /profile`
- Rooms: `POST /rooms`, `GET /rooms/:code`, `POST /rooms/:code/join`, `POST /rooms/:code/cancel`
- Quick match: `POST /quickmatch`, `GET /quickmatch/:id`, `DELETE /quickmatch/:id`
- Reads: `GET /matches/active`, `GET /matches/:id`, `GET /matches/:id/events?afterSeq=&limit=`
- Actions: `POST /matches/:id/{move,resign,abort,claim-timeout,draw/offer,draw/accept,draw/decline,rematch/offer,rematch/accept,chat}`
- Cron: `GET|POST /cron/sweep-timeouts` (CRON_SECRET)

Only players can read or act on a match (403 `chess_not_a_player`).

### Moves

`POST /matches/:id/move {clientMoveId, uci, expectedSeq, thinkMs?}` is processed in this order: membership, duplicate `clientMoveId` (returns the current state with `duplicate: true`, nothing changes, even after the game ended), first-move window, match active, `expectedSeq === seq` (else 409 `chess_stale_seq`), turn (409 `chess_not_your_turn`), legality via chess-core (400 `chess_illegal_move`), clock (see below). `uci` is coordinate notation (`e2e4`, `e7e8q`); castling is `e1g1`/`e1c1`, exactly the moves chess-core generates.

### Rooms

`POST /rooms {baseSeconds, incrementSeconds, rated?, color?}` returns a code from the alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` and an `invite` payload `{v, game, code, path, url}` (`url` is set when `CHESS_INVITE_BASE_URL` is configured, otherwise null and the client builds the link). Rooms are casual by default, last 15 minutes and are lazily expired on read plus swept by cron. The guest joins with `POST /rooms/:code/join`, which creates the match atomically (a second joiner gets 409 `chess_room_unavailable`). The host cannot join their own room.

### Quick match

`POST /quickmatch {baseSeconds, incrementSeconds, rated?}` (default rated) cancels the caller's older waiting tickets, inserts a ticket and tries to pair at once. Candidates must have the same time control and rated flag; ratings must be within `max(window(ageA), window(ageB))` where `window(age) = min(1000, 100 + 50 * floor(age / 5 s))`. Pairing is retried on every poll and by the cron sweep; tickets expire after 120 s. Colours are random. Candidate rows are read `FOR UPDATE SKIP LOCKED`, so concurrent pairers never match one ticket twice.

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

- Cron: `CRON_SECRET` bearer (fails closed). Counters returned: `timedOut`, `paired`, `expiredTickets`, `expiredRooms`.
- Env: `DATABASE_URL`, `API_JWT_SECRET`, `CRON_SECRET` (existing); `CHESS_INVITE_BASE_URL` (optional). No Redis is used by M3.
- chess-core is consumed from source (`exports.default`) with generated declarations for types (`exports.types` -> `dist`, built by `bun run build` in `apps-games/chess-core`; turbo builds it before `web`). The Next.js type-check uses the declarations because `apps/web` targets ES5 and could not compile the engine source.
- Known limits: untimed matches never expire after the first-move window; there is no per-user cap on open rooms; nicknames are not moderated; one match per player is not enforced.

## Tests and local database

```bash
cd packages/api && bunx vitest run src/games/chess      # memory store, fake clock
# Drizzle adapter against a throwaway local Postgres with migration 0013 applied:
CHESS_TEST_DATABASE_URL=postgres://user@127.0.0.1:5432/chess_test bunx vitest run src/games/chess/drizzle-postgres
```

The Drizzle suite is skipped without `CHESS_TEST_DATABASE_URL`; never point it at a shared or remote database.
