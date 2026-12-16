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
