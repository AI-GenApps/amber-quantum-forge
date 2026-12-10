-- Proposed Ludo indexes (ludo-e2e M3 perf review, 2026-12-10).
--
-- NOT applied, and not a Drizzle migration: the owner reviews and applies
-- these by hand (psql against each database), then mirrors them in
-- packages/db/src/schema.ts so `db:generate` stays in sync. Each statement is
-- CONCURRENTLY (no write lock on a live table; it cannot run inside a
-- transaction block, so run them one at a time) and IF NOT EXISTS (safe to
-- re-run). Every Ludo query filters on app_id = 'ludo' AND environment = ?,
-- so both lead each index, matching the existing primary keys.

-- 1. Idempotency-key lookups on ludo_commands.
--    The primary key is (app_id, environment, match_id, idempotency_key), so a
--    lookup by key alone (no match id) cannot use it beyond the
--    (app_id, environment) prefix and walks every command of the
--    environment, one row per roll and move ever played. createMatch does
--    this (`commandKeys: [idempotencyKey]`) in its in-transaction duplicate
--    re-check, and for coin tables also in its pre-read, on every room first
--    join, matchmaking match formation and direct create. After the room-join
--    narrowing this is the one remaining unindexed query on the join path.
--    Not unique: the same key may legitimately exist under two matches.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ludo_commands_idempotency_key_idx
  ON ludo_commands (app_id, environment, idempotency_key);

-- 2. Tickets by matched match, for match-scoped loads.
--    Every `ludoMatchScope(matchId)` transaction (roll, move, claim_timeout,
--    state polls, sweeps) loads "tickets matched into this match" with
--    matched_match_id IN (...), which today is a sequential scan of the
--    environment's tickets. Partial: searching/cancelled/expired tickets that
--    never matched (most rows) carry NULL and are never looked up this way.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ludo_matchmaking_tickets_matched_match_idx
  ON ludo_matchmaking_tickets (app_id, environment, matched_match_id)
  WHERE matched_match_id IS NOT NULL;

-- 3. Rooms by bound match, for match-scoped loads.
--    Same as 2 for ludo_rooms.match_id: every match-scoped transaction loads
--    "rooms bound to this match", a sequential scan of the environment's rooms
--    today. Partial: unbound (waiting/expired) rooms carry NULL.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ludo_rooms_match_idx
  ON ludo_rooms (app_id, environment, match_id)
  WHERE match_id IS NOT NULL;

-- 4. Rooms by owner, for room create.
--    createRoom now loads only the caller's own rooms (its "return my open
--    room instead of minting a second code" dedup) plus the candidate code,
--    with owner_subject IN (...) OR room_code IN (...). The code side uses the
--    primary key; this index serves the owner side, which would otherwise scan
--    every room of the environment.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ludo_rooms_owner_idx
  ON ludo_rooms (app_id, environment, owner_subject);

-- Not proposed: room join, getRoom (room by code), and the match-scoped
-- reads of ludo_matches/ludo_players/ludo_events/ludo_commands by match_id
-- are already served by those tables' primary keys. Separately,
-- ludo_events_sequence_unique duplicates the ludo_events primary key exactly
-- (same four columns), so it only costs write time; dropping it is a
-- candidate for a later schema change, not part of this proposal.
