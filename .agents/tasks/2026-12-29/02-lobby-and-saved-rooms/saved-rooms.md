# Saved rooms for Thumbfoolery

29 December 2026 · Implementation plan for the approved behaviour in [task.md](task.md). No further product approval needed to start.

Keep one Party per room. Let it own membership, the current game and a chronological record of results. A device or account only needs a way back to that Party. Keep all completed results for the room's lifetime. Show the expiry date and explain that 90 days without play deletes the room. A lost guest key, an unreported finish and explicit deletion cannot be recovered by this design.

## What happens today

Paths below use Worker = apps/duo-worker/src, protocol = packages/duo-protocol/src and online = apps-games/two-player-shared/src/online.

- Worker/party.ts saves one SQLite-backed KV entry named `party`. Worker/party-state.ts prunes it at creation + 2 hours or five minutes after seat 1 goes away. An absent guest loses their seat after five minutes and ends the match. Host leave calls deleteAll immediately. Finishing a game alone does **not** delete the room.
- Worker/table.ts already saves each accepted move, turn, sequence, private state and winner. A guest can move while the host is away. Worker/barrier.ts currently needs every member for starts. Its pending approvals can last until room expiry.
- online/party/group.ts scores on the host and sends profiles and the last five outcomes over peer links. Guests may have copies. Tables do not require those links. online/party/session.ts saves a single tab checkpoint including credentials, invite, roster, RNG, board and Group. Its fail path forgets the key. Worker/account.ts knows nothing about rooms.
- Worker/index.ts still serves v1 Room. online/Options.tsx routes legacy invites to online/Online.tsx and online/client.ts, including mobile join links. Keep v1 join/resume and its existing expiry, label it temporary, direct new rooms to Party and offer a fresh Party invite after v1 play. Never translate v1 tickets or import unverifiable standings. Keep rooms.test.ts and the legacy lifecycle browser case.

## Release 1 — Keep the room, scores and history

Players can return from the same tab, see the same scores after a refresh, and resume a table after days away. Closing the tab still risks losing the only key until release 2. Ship the following together for saved rooms, initially behind a creation flag. Deploy the compatibility reader first.

### Lobby contract

Add strict schemas in protocol/saved-party.ts and export them through protocol/party.ts. Use existing Choice and profile validators, opaque 64-hex IDs, nonnegative safe integers for counts and UTC epoch milliseconds for dates. Keep seat numbers solely for the current transport and table.

```ts
type Totals = { wins: number; losses: number; draws: number; streak: number }
type Result = {
  matchId: string
  ordinal: number
  game: Choice
  finishedAt: number
  playerIds: string[]
  winnerId: string | null
  source: "table" | "confirmed"
}
type LobbyData = {
  type: "standings"
  sequence: number
  ownerId: string
  hostId: string
  lastPlayedAt: number | null
  expiresAt: number
  lastGame: Choice | null
  players: Array<{
    id: string
    seat: number
    profile: { name: string; avatar: Profile["avatar"]; color: Profile["color"] }
    totals: Totals
  }>
  headToHead: { playerIds: [string, string]; wins: [number, number]; draws: number } | null
  recent: Result[]
}
```

Profile is the inferred protocol profile. Join online/ready/you from the roster by id. Use roster revision plus a new monotonically increasing saved-state sequence shared by roster and standings. Send both on admission and resync, then standings on changes, with a matching roster. Never combine different membership versions. Use placeholders until loaded. Keep history separate from move broadcasts.

- Title uses current names in seat order. Exactly two members get totals **only for matches played by that pair alone**, including draws and recent dots in the same scope. Never attribute old wins to a replacement. Three to five use each member's room totals, sorted by wins then seat. Streak counts consecutive wins, reset on draw/loss. A missing historical id renders as “Former player”. Never retain a copied name in results.
- Recent is newest five in display scope. Last game is the most recently started game, independent of selection/reset. Hide replay if incompatible with current count or unavailable, and prioritize Resume for an unfinished game. Replay selects through normal readiness, never wipes a table. History defaults to the same scope with room-wide and game filters.
- Client command `{type:"history", requestId, scope:"room"|"pair", game?:Choice, before?:ordinal}`. Server derives pair from current members. Reply `{type:"historyPage", requestId, results:Result[], nextBefore:number|null}`, descending exclusive cursor, max 20. Require authenticated membership on every page. Keep frames under socket.ts's 50,000-character limit. Use a fixture with two then three players, a draw, seat reuse and an empty room history for parallel lobby work.

### Storage and transactions

Use existing PARTIES binding and SQLite migration in apps/duo-worker/wrangler.jsonc. Add Worker/saved-state.ts and Worker/results.ts. Keep structured KV for Round so Chess typed arrays survive. Use synchronous SQLite for history and aggregates. Proposed fields are additive to State unless specified.

- `savedParty` KV key, `schema:2, createdAt, lastPlayedAt:null|ms, expires:ms, lastGame:null|Choice, ownerId, hostId, sequence, nextOrdinal:1, active:null|Active`. Retain selected, phase, generation, revision, deadline, table, pending, limit and invite fields. Owner and host initially seat 1. Members retain id, hash, seat, epoch, ready, ack and ICE counters. Add `joinedAt:ms, profile, online:boolean, awaySince:ms|null, waitUntil:ms|null`. Replace old until truthiness everywhere. Pending has independent expiry and optional validated profile.
- Active = `{matchId, game, generation, startedAt, playerIds, seatToId, rulesVersion, authorityEpoch}`. Freeze the mapping before play, including Poker's actual seats. Never reuse member IDs. Keep Round and active together across eviction, alarm and pause. Store an explicit table codec version. Validate on load, migrate supported versions, preserve unknown state read-only for recovery.
- SQL `results(ordinal INTEGER PRIMARY KEY, match_id TEXT UNIQUE, game, finished_at, player_ids_json, winner_id NULL, source, pair_key NULL)`, index (game,ordinal) and (pair_key,ordinal). Pair key is two sorted ids only for two participants. `totals(scope_key, member_id, game_key, wins, losses, draws, streak, PRIMARY KEY(scope_key,member_id,game_key))` with room or pair scope and game slug or '*' for all games. No private moves, cards, seeds or credentials in results.
- SQL `reports(match_id, member_id, winner_id NULL, expires_at, PRIMARY KEY(match_id,member_id))` and `pending_finishes(match_id PRIMARY KEY, active_json, expires_at, status)` for unfinished confirmations. Retain the immutable mapping through rematches. Bound this queue and expire after 24 hours. Never present unconfirmed rows as wins.
- Within one storage.transactionSync, re-read current state, validate current socket/epoch, apply action, insert unique result with conflict ignored, update aggregates and increment nextOrdinal only for an inserted row, persist phase and state. No awaits inside. A duplicate returns the stored receipt, conflicting payload cannot overwrite it. Broadcast after commit. Re-arm the alarm after changes and repair missing schedules on load. Never use a client-supplied total, clock or profile for another seat.

- Keep hashes of all issued invitations in SQLite until room deletion. A member credential cannot equal any invitation. Corroborate creation and last play against SQL before expiry. At trustworthy expiry delete even a damaged game. Before expiry isolate the last damaged game privately and return to the lobby with scores intact. Preserve unknown versions and conflicting clocks for recovery.
- Apply durable member and room budgets. Each external limiter has 100 ms to answer. On timeout or service error rely on the SQL budget. Persist consecutive alarm failures and back off to six hours.

### Protocol and once-only scoring

Use the existing v2 route with a separate strict `version:"party-3"` create/auth branch and socket capability. Add `profile` to new auth, accept self-only `{type:"profile",profile}`. Store the validated display profile on admission, update on reconnect. Keep proposed guest details visible only to approvers. New roster carries `sequence,hostId,ownerId,matchId:string|null,authorityEpoch`, explicit online and `until:waitUntil ?? 0`. Use a separate event union for saved clients. Remove peer scores and Group.score as authorities on this path. Preserve local match animation and metrics.

1. For tables and Snakes allocate random matchId once in Worker/barrier.ts on fresh begin. Resume preserves it. Record lastGame on actual start. In Worker/party.ts after accepted advance and before reset(result), if turn is null, map winner through frozen seats, null means draw. Finalize immediately, including Poker ties under today's rules. Do not rely on a client seeing the result screen. Reject duplicate seq, stale revision, wrong matchId or generation. No points for abort, abandonment or reset.
2. Pair games bypass barrier. online/lobby.ts increments its own generation on resume and finish. Gate a **fresh** coordinated start in lobby.ts and party/group.ts on both sockets sending `{type:"pairReady",revision,game,afterMatchId:string|null}` for the same selection and previous match. Persist last issued pair ID per selection and each ready vote. Validate both online and ready, then issue one matchId, advance Party generation and return it to both before the existing peer countdown. Duplicate readiness returns the same start. Bind local match callbacks to this ID. Resume keeps it, rematch requests a new one. Never infer identity from Lobby.generation or a render.
3. At match-end both clients independently send `{type:"finish",matchId,game,winnerId:string|null}` over their authenticated Party sockets. Map the actual terminal winner in lobby.ts before generation changes. For Snakes replace the winner-less result command in party/race.ts with reports from the host and each guest observing the terminal board. Validate frozen participants, game, winner and socket identity. A member can submit one immutable vote. Look up committed results before accepting votes. Reject unknown IDs, including expired ones. First report opens pending confirmation, releasing the completed round for rematch without losing its mapping. Accept delayed votes only for that pending match. Never reopen aborted matches.
4. Require the host and every participant to agree. Reply `{type:"receipt",matchId,status:"pending"|"saved"|"disputed"|"expired",ordinal?:number}`. Persist a bounded retry queue on the device until acknowledged, resend on reconnect, fetch outstanding statuses on admission. Show “Waiting for confirmation” or “Result disputed” with no points on conflict/timeout. Do not silently downgrade to a host claim. Agreement verifies what clients reported. A modified host can fabricate peer frames and colluding clients can lie. If no final observation reaches a peer, a guaranteed verified score is impossible. Prefer server-side Snakes rolls in release 4.

### Time, disconnects and explicit actions

- Set expires = (lastPlayedAt ?? createdAt) + 7,776,000,000 ms. Refresh only on actual game start with participants, accepted table moves, validated Snakes progress (matching participant reports of a higher board move number) or confirmed completion. A pair start counts once. No renewal from listing, opening, ICE, ping, invites or single-sided claims. Check expiry on every request and alarm. Avoid a 90-day browser timeout overflowing signed 32-bit timers. Recheck wall time on visibility and use short bounded timers.
- In party-state.ts away sets online false, awaySince now and waitUntil now + grace. Reconnect clears both timestamps, increments epoch and replaces the previous socket. Ignore superseded close callbacks. Reconcile presence with accepted sockets after restart. At grace expiry clear waitUntil only, retain offline status, membership and scores. End automatic retries and offer Return later. Preserve a table and allow legal turns even while others are away. End an unrecoverable peer round without points, clear readiness and return to the lobby. Never synthesize a fresh board for a missing checkpoint.
- Audit Worker/party.ts, barrier.ts, online/party/{network,race,roomSocket,recovery,session,useWaiting,Party,Stage}. Do not require peer connectivity for reading history or playing a table. Until release 4, new games require the current group, including the host. Anyone can reopen and view. Show who is missing. Require explicit confirmed abandonment before replacing an unfinished table. A departure invalidates the active mapping before seat reuse, and must clear the private Round before any new roster projection.
- One alarm at the earliest future expiry, start deadline, auth timeout, waitUntil, invite/pending expiry or report cleanup. Replace both assignments of pending.until = room expiry in party.ts and barrier.ts. Keep two-minute invites, cap deferred requests at 15 minutes from request, recheck connected requester and explicit approval. Rotate/lock/removal cancels requests. A reusable invite permits requests only, never reentry. Remove due timers before rearming. Idempotently prune on reads too. Retry failed cleanup with backoff and alert on repeated errors.
- Back/Done closes transport only. Replace Party.tsx's destructive back path. Session.fail must retain the saved key on transient errors. Use confirmed `leaveRoom` and owner-only `deleteRoom` commands carrying revision and requestId, acknowledge before forgetting. Leave revokes that membership only. On owner leave transfer ownership and seat 1 to the longest-standing remaining member (persist joinedAt, tie by id), invalidate old epochs and rebuild links. For this release recreate Session from the authenticated role on transfer, update the cached host prefix and discard peer checkpoints. Last leave locks the empty room until expiry unless explicitly deleted. Delete closes all sockets, rejects reconnect and removes all room data. Never treat generic 4003, timeout or superseded socket as deletion.

### Rollout and release gates

- Deploy a dual reader to all environments first. Preserve existing party-2 rooms under `party`, old timers, auth, strict events and leave semantics. Let them finish within their original two hours. Offer a new saved room with fresh approvals. No silent extension of data collected under the old privacy text. Already lost rooms and old host summaries cannot be reconstructed. New clients remember protocol with each key. Never send new events to an old parser. Reject incompatible joins with an update message before consuming an invite or clearing credentials.
- Flag only new creation. Keep saved data under the separate key, dispatch by stored schema before prune/alarm/end, and never call legacy deleteAll on a saved or unknown schema. **Once saved creation has been enabled, never deploy a build older than this schema 2 release.** This release is the oldest safe rollback target. Roll back within this generation with creation off and keep saved reads, resume and cleanup running. The original Worker at `33d3e360` deletes saved storage and `e754ebf3` writes incompatible SQL. Neither build created saved rooms in staging or production. No schema 1 migration is planned. If writes are unsafe freeze them and show maintenance. **Do not deploy the original Worker** over saved rooms. Its alarm deletes all storage when legacy state is absent. Rehearse rollback and re-enable on staging.
- apps/duo-worker/test party-state.test.ts and lifecycle.test.ts keep legacy assertions and add saved variants for both seats at grace −1, grace, day 3, day 90, move-based extension, idle opens, stale socket close, duplicate alarms, late approvals and no timer loop. table.test.ts and boards.test.ts cover cold restart, same seq/turn, Chess typed arrays, Poker hidden hands, final move retry, draws, reused seats and no projection after leave.
- Add saved-results tests for duplicate/out-of-order reports, fabricated winners, late confirmations after rematch, missing votes, conflict, abort, resume without a new ID, rollback between insert and totals, history pagination and pair/group transitions. Protocol tests parse both versions, reject unknown fields, oversized frames and client totals. Exercise real storage/alarm behaviour with local Wrangler alongside test/verify-party.ts.
- In apps-games/two-player/online-e2e run lifecycle, recovery, room-continuity, group, pair, party and navigation with two contexts. Drop either side, refresh before receipt, retry, reopen from the tab with no peer, finish a second game and confirm identical totals and last game. Verify old clients, owner leave, explicit delete and back separately. Run root `bun run check`, `bun run typecheck`, Worker `bun run test`, protocol tests and two-player `bun run test` and `bun run e2e:pilot`. Measure saved/duplicate/disputed counts and alarm failures without identifiers.

## Release 2 — Your rooms on this device

In online/party/access.ts, session.ts, Party.tsx and the home/lobby route, migrate an authenticated tab key into a versioned per-room localStorage entry after admission. Store room id, protocol, member id, guest secret and last opened time only. Fetch authenticated summaries lazily via Worker/party-route.ts, no-store, newest first. Never join sockets merely to list rooms. Keep transient failures retryable. Include expiry, last game and Resume. Derive role from the server. Keep sensitive match checkpoints tab-local. Test closing all tabs, two rooms, blocked storage, offline list, removal, multiple origins and mobile WebView restart.

Guest keys are bearer access. Store only digests on the server. Keep secrets out of URLs, logs, metrics and history. Scripts on the origin and people with the unlocked device can use localStorage. Enforce CSP, restrict third-party scripts, offer “Don’t remember on this device” and “Forget on this device”, warn before losing the only key. Prefer OS secure storage in native builds. On removal revoke keys, socket, ICE authorization, pending requests and account binding, rotate invite and close peer links. Existing downloaded data cannot be recalled.

## Release 3 — Optional passkey recovery

Worker/identity.ts already validates same-origin sessions. party-route.ts strips cookies. Add an authenticated account operation proving both a fresh session and current membership secret, with explicit “Save to my account” for guest rooms on shared devices. Derive account ID internally. Reject competing bindings and duplicate seats. Store a bounded room/member reference index in PlayerAccount and a private binding version in Party. Reserve the index entry first, then bind and finalize idempotently. Reconcile partial operations on retry. Only Party authorizes entry.

Exchange the guest key for short-lived single-use room tickets on binding, invalidate old guest access and remove its persistent local copy. Resolve account rooms on sign-in, keep account lists isolated, purge caches and revoke session sockets on logout. One active controller per member. Confirm takeover, bump epoch and reject old moves without a reconnect fight. Recheck membership and session at ticket redemption. Support revoke-all on stolen devices. Web identity is origin-bound. Native CORS in native.ts does not grant passkey sessions. Verify mobile support separately. Test new phone, cleared browser, wrong account, interrupted binding, logout and simultaneous devices in identity.spec.ts.

Replace account.ts's immediate delete with a durable deletion job after passkey verification. Block sessions and new claims immediately, revoke each linked membership, anonymize shared results, transfer owner where necessary, retry failed removals, then erase the index and credential. Integrate with its existing session alarm. Room deletion/expiry invalidates access first, then retries index cleanup with a minimal outbox. Filter stale references on list. Never recreate rooms from an index.

## Release 4 — Play without the original host

Separate owner permissions from the acting host and active seats. Freeze participants at ready time, allow eligible online subsets, and keep absent members in standings. After grace elect the earliest joined online member atomically, fence old commands with authorityEpoch, rotate invites, tear down old links and renegotiate. Replace seat-1 and members[0] assumptions in protocol/party.ts, Worker/party.ts, barrier.ts, online/party/{session,network,group,race,channels}. Map match seats to durable members. Never expose a private table to a spectator. A returning owner does not interrupt the acting host. Test simultaneous claims, host return, two of five playing and a stale host sending results.

Move Snakes startParty/partyRoll into the Worker with server randomness and sequence checks for durable rolls. Fast games retain confirmed scores only. Consider optional snapshots later only for games with bounded versioned state, RNG, input sequence and safe projections. Test deterministic restore and reject incompatible snapshots. Never stream every frame or redistribute private state.

## Operating limits and disclosure

- Before release 1 update apps-games/two-player/public/privacy/index.html and corresponding mobile/help copy. Explain server names, membership, scores, history visible to admitted members including later joiners, current private table state, 90-day inactivity, explicit deletion, anonymized former players, device keys, sync and recovery limits as each ships. Separate operational data from statistics. Exclude credentials, names, IDs, hands and moves from telemetry. Disclose provider recovery retention. [SQLite recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) can reach back 30 days. Restrict restores and reapply deletions before reopening.
- [Cloudflare limits](https://developers.cloudflare.com/durable-objects/platform/limits/) give 10 GB per paid SQLite object, 1 GB free, 8 MB per row or combined KV key/value. Set much lower app budgets, e.g. 512 KiB current state, 2 KiB/result, 16 unfinished reports, 50 account rooms. Measure worst cases first. Keep 5 members, 8 pending, 16 sockets and existing message/ICE limits. Add separate creation, join, report and history budgets per IP, account and room. Rate-limit before allocation. Reserve room for finalization and cleanup. Warn and stop new starts before capacity, never truncate promised history.
- Keep acceptWebSocket hibernation and no periodic polling. [Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) charges no duration for eligible idle objects. Paid SQLite storage includes 5 GB-month then $0.20/GB-month. At 100,000 rooms averaging 100 KB each including indexes, about 10 GB costs roughly $1/month beyond that allowance if otherwise unused. Requests, alarms, row writes, active duration, TURN and plan fees are separate. Measure actual database size and writes. [Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/) run at least once with up to six automatic retries. Avoid rewriting the room on read-only history requests.
