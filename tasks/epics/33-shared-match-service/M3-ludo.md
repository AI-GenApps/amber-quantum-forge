# M3 — Ludo onto the core, robustness fixes, personas

Branch `feat/match-service/03-ludo` from `02-schema`. Server only (`packages/api/src/games/ludo/`).

## Build

- Ludo `GameAdvanceHandler`: advance = existing `applyLazyUpdates` for a match, bot-fill sweep for a ticket, room expiry for a room. After every command/advance, upsert the next deadline (turn deadline, bot think deadline, ticket bot-fill time) via the scheduler in the same transaction; clear on terminal states.
- Replace Ludo's constants/decisions with core policies where equivalent (`timeout.ts`, `matchmaking-service.ts` bot-fill decision) while keeping behaviour except the intended changes below.
- Telemetry at ticket create/cancel/expire, matched, bot_filled, match start/end, turn timeout, AFK takeover.
- Fixes:
  - Ticket polling no longer loads the whole environment: add a ticket-scoped `LudoStateScope` (`matchRowsOnly` + ticket ids) and use it for create/poll/cancel.
  - Enforce ticket `expiresAt` (expire in sweep + on read, telemetry `ticket_expired`).
  - One searching ticket per subject (relies on M2's partial unique index; map conflict to returning the existing ticket).
  - Replace the per-instance in-memory poll throttle with a DB-backed check (the deadline row) or remove it now that deadlines drive bot fill.
  - Bot difficulty is honoured (`easy/medium/hard`) using `shouldBlunder`; think time from `thinkTimeMs` with jitter instead of fixed 1.2 s (catch-up stagger keeps working).
- Personas and privacy (see `bot-policy.md`): server-created bot seats get a persona (name, avatar id) stored with the player row (add nullable `persona` jsonb column to `ludo_players` in a new migration `0019_ludo_persona.sql` if 0018 is already merged, otherwise include in 0018 — keep one migration per PR). Wire views (`wire.ts`, `match-view.ts`, Firestore view, `active-matches.ts`, events) expose opaque per-match seat ids and display names; remove `bot:` subjects, `is_bot`, real Firebase UIDs and `bot_filled` from anything a client receives. Keep coin-table rules untouched: no bots ever.
- Flutter client compatibility: check `apps-native/games/ludo/lib/src/net/ludo_engine_state_codec.dart` and `home_lobby_screen.dart`; if they depend on `bot:`/`subject`, keep a backward-compatible field for one release or update the client minimally in this PR (and its tests) so the app shows the persona name and avatar.

## Acceptance

- All Ludo tests pass; new tests: ticket-scope query does not load other matches, expiry, duplicate ticket, difficulty distribution, persona determinism, wire contains no `bot:`/`is_bot`/Firebase UID, coin tables never bot-filled, deadline row written and cleared.
- `flutter test` for the Ludo app passes if the client was touched.

## Review notes from M1

- The core `LUDO_BOT_FILL_POLICY` is a fixed uniform 15-28 s. Ludo today also honours `LUDO_MATCHMAKING_BOT_FILL_SECONDS`; the adapter must keep that override working by building the `BotFillPolicy` from the env value when it is set.

## Review follow-up (2026-12-16)

The Opus review did not approve the first pass. Fixed in the same PR; owner decisions are recorded in the Decided section of [`bot-policy.md`](bot-policy.md).

- `your_seat` on the match state; own-seat `subject` stays for one more release, then goes.
- Firestore ACL moved from `playerSubjects` to a per-uid `access/{uid}` subcollection (rules, publisher, rules tests); HMAC padding removed.
- Private rooms show the players' own profile names (`display_name` on room create and join, `ludo_rooms.owner_profile_name` in migration 0019); public matchmaking and coin tables use generated personas.
- CI sets `LUDO_TEST_DATABASE_URL` in the chess API job so the Ludo Postgres suites run; the per-instance poll sweep backoff is gone.
- `timeout.ts` uses the `@repo/match-core` turn clock and missed-turn policy; ticket-scope reads load only a subject's `searching` tickets.

## Review follow-up 2 (2026-12-16)

- Bot policy applied to coin balances: the free-play win reward (`onlineFreePlayWinCoins`) is paid only when no seat of the match is a server bot and the winning seat is not a bot. An AFK takeover seat keeps the human uid with `isBot` set, so a takeover win pays nobody. Coin-table payouts are unchanged (tables never hold bots; a takeover seat there still belongs to the human who paid the entry fee).
- `advanceTicket` keeps a short retry deadline (`TICKET_RETRY_MS`) when `expireTicket` could not take the matchmaking lock and the ticket is still `searching`, instead of dropping its deadline row.
- Accepted cost: a poll of a free ticket past its bot-fill time opens one `tryWithLock` transaction and, if it gets the lock, one sweep. The first sweep normally fills the ticket. If `formMatch` keeps failing for a group, each waiting client's 1 s poll repeats the sweep with no backoff; this is accepted for now and the ticket still expires at its TTL.
- Known follow-up (M7/M9): Firestore `access/{uid}` documents are never deleted (finished matches keep them, and an account deletion does not remove them), and the per-instance dedupe set is rebuilt on a cold instance. The rules stay correct; this is housekeeping. Delete a match's access documents in the room/match retention sweep and in the account-data erasure.
- CI-only checks: `flutter test`, the Ludo Postgres suites (match-service-postgres, drizzle-postgres, admin-m2b, account-data, economy-capped) and the Firestore rules emulator tests do not run locally. Merge only after games-ci and the web-games-ci chess API job are green, and check that the Ludo Postgres suites ran rather than skipped.

## Review follow-up 3 (2026-12-16)

- `packages/api/test/chess-realtime/vitest.all.config.ts` (the config `bun run --filter @repo/api test` uses) now runs test files one at a time when `LUDO_TEST_DATABASE_URL` or `MATCH_TEST_DATABASE_URL` is set, like `vitest.config.ts`. Before, only `MERGE_RELAY_TEST_DATABASE_URL` did, so the Ludo and match Postgres suites ran in parallel on the one `chess_ci` database.
- `syncTickets` ends a ticket that was `searching` when read with a conditional update (`WHERE status = 'searching'`). A sweep that matched the ticket in between is never overwritten by a supersede, cancel or expire. A cancel that loses that race answers 409 `ludo_ticket_not_cancellable` (the client re-reads the ticket and opens the matched match, as it already does on a 409), never a 200 the client would read as cancelled. This covers the unlocked supersede in `createTicketOnce` without taking the matchmaking lock on every create.
- Regression tests: `drizzle-store.test.ts` asserts ticket-scoped reads and transacts (`ludoTicketScope`, `LUDO_SEARCHING_TICKETS_SCOPE`) query only `ludo_matchmaking_tickets`, and that a matched ticket is not overwritten.
- Decision for the owner: the literal M3 wording is "map the unique-index conflict to returning the existing ticket". Implemented: when two creates of one player race and the loser has the identical search (mode, seat target, coin tier), it gets the winner's ticket. A different search that loses the race gets `LudoTicketConflictError` (409), so the client cancels the other search first and retries. Outside a race a different search supersedes the older ticket. Returning an unrelated ticket for a different search would seat the player in a game they did not ask for. Say so if the race path should supersede instead (one retry of `createTicketOnce`).
