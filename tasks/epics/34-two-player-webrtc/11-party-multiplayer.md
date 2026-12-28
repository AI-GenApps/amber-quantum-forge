---
status: in-progress
commit_scope: two-player
depends_on: ["10"]
---

# Phase 11 — Thumbfoolery party rooms for 2–5 players

Implementation authorized for the private pilot. Public rollout remains gated. The player limit includes the host. A five-player room has one host and four guests, each on their own screen.

## Outcome and boundaries

A friend opens **Play with friends**, shares one QR code, and starts a compatible game when everyone is ready. Friends can play again or switch games without scanning again. Each phone shows its own upright controls and a readable scoreboard. No account, install or in-app camera permission is required.

Keep existing two-phone invitations, same-device play, bots and desktop builds working. Start with a web-only party flag, off by default. Existing two-player games stay available through their current flow. Only games with an approved party adapter appear in a party. Do not infer support from the two-phone allowlist.

Exclude public matchmaking, spectators, chat, bot replacements, money, ranked scores, host migration, simultaneous play from multiple tabs per seat and mid-match admission. Reconsider these separately after the five-player pilot.

## 11.0 — Baseline and decisions

- [x] Record the merged Phase 10 commit and staging version, current [coverage](coverage.md), open [release gates](STATUS.md) and [private-game review](10c-private-games.md). Capture two-phone pairing time, relay usage and match results for comparison.
- [x] Confirm pilot scope. Proposed first game is Snakes and Ladders, followed by separate Poker and Shape Snap pilots. A five-phone public-board match is the first milestone. Additional games can ship independently.
- [x] Review the trust model. The host can inspect authoritative state and influence results. Direct connections may reveal network addresses to the host and guest. Tell players before they join. If hidden cards must be protected from the host, require server authority for Poker or defer it.
- [ ] Agree on the staging budget, abort threshold and alert owner before sustained relay testing. Treat timings, quotas and launch targets below as proposals to validate.

**Exit** — Document decisions, remaining Phase 10 dependencies and rollback baseline. No party UI is visible yet.

## Architecture and ownership

| Area | Proposed change | Invariant |
| --- | --- | --- |
| packages/duo-protocol | Separate party schemas, capabilities and protocol version | Two-seat payloads keep their existing meaning |
| apps/duo-worker | Separate party routes and Durable Object class with its own binding and migration | One object serializes admissions and roster changes for each party |
| apps-games/two-player/src/online | Party session, per-guest connections, lobby and recovery | Guest identity comes from the authenticated connection |
| apps-games/two-player-core | Pure party runner and individually reviewed game adapters | Existing two-seat runner and bot contracts remain intact |
| apps-games/two-player/src/shell | Entry point, invite routing and game compatibility | Preserve Thumbfoolery home, favourites, dock and offline defaults |
| CI and staging | Separate party flags, automated tests and rollback drill | A party failure can be isolated from two-phone play |

The Worker manages membership, signaling and short-lived ICE credentials. Each guest opens one WebRTC connection to the host. The host runs the game and sends each guest a separate view. Guests never connect to one another. At five players this requires four connections on the host. A TURN relay may be needed independently on each connection. Host upload, battery and relay traffic must be measured at full capacity.

## 11.1 — Contracts and compatibility

- [x] Define a party protocol namespace, proposed API root `/api/duo/v2/parties` and distinct invite fragment. Reject incompatible clients before reserving a place. Keep v1 URLs, storage and two-phone routes intact.
- [x] Separate opaque member identity, display seat, host role and reconnect credential. Issue fixed seat numbers 1–5 with accessible names, icons and colours. Never rely on colour alone. Do not widen the existing p1/p2 union across the catalog.
- [x] Define a game manifest with explicit allowed player counts, adapter version, visibility rules, transport needs and rollout status. Only offer the intersection supported by the Worker, host and every connected guest at the current count. Unknown games default to unavailable.
- [ ] Define strict schemas for roster changes, ready, start, action, acknowledgement, snapshot, pause, recovery, leave and result. Carry roster revision, match generation, connection epoch and sequence where applicable. Keep turn revision separate from message sequence.
- [x] Add size, rate and numeric bounds. Reject unknown fields, wrong game, stale sessions and invalid actions. Validate outgoing seat projections and incoming frames.

**Exit** — Contract tests cover 2, 3, 4 and 5 members, incompatible versions, malformed frames, duplicate input, stale seats and unsupported counts. Existing v1 tests still pass.

## 11.2 — One QR code and safe admission

- [x] Create a party with a reusable, high-entropy invite in the URL fragment. Remove it from the address bar after reading it. Keep long-lived TURN credentials in Worker secrets. Store only digests for invites and member credentials.
- [x] Use a bounded pending queue. Scanning opens a confirmation screen. Join requests host approval. Show a short matching symbol or number on both devices so the host can identify requests. Give credentials and signaling access only to approved guests.
- [ ] Serialize approvals, reserve the host seat and admit at most four guests. Retry the same join idempotently. Expire unconfirmed reservations after a proposed 30 seconds. Reject late claims, revoked invites and attempts to take another member's seat.
- [x] Let the host lock, rotate or close the invite and remove a lobby guest. Revoke removed credentials, close the corresponding peer and invalidate signaling tickets. Lock membership atomically before countdown. Reopening after a game issues a fresh code.
- [ ] Start with a two-minute invite lifetime, two-hour room cap and bounded reconnect grace. Persist membership, epochs and deadlines across hibernation. Recheck expiry on every request and alarm. Apply room, member and aggregate issuance limits sized for four simultaneous joins.
- [x] Provide clear outcomes such as “Party full”, “Game already started” and “Ask for a new code”. Give every error screen a path back home.

**Exit** — Race more than four approvals, replay a join, rotate the QR during admission, wake a hibernated room and attempt a sixth join. No duplicate seats or credentials issued to rejected guests.

## 11.3 — Peer transport and lobby

- [ ] Replace the single peer assumption inside the new party path with a host registry keyed by member ID. Each entry owns its channels, timers, ICE state, clock samples and bounded outgoing queues. Guests keep only the host connection.
- [x] Bind signaling to authenticated sender and recipient. Permit only host-to-member and member-to-host traffic. Isolate negotiation epochs and candidate queues. A reconnect replaces one connection without renegotiating the others.
- [ ] Use reliable ordered control for turn actions, results and snapshots. Add lossy motion only for games that need it. Coalesce replaceable updates per recipient. Never drop authoritative results or let one slow peer block another.
- [ ] Render a responsive lobby with QR, share link, occupied seats, ready states, reconnect status and compatible game picker. Keep tap targets usable on small phones and support reduced motion. Display diagnostics only in explicit developer mode on the opted-in device.
- [x] Reset readiness on membership or game changes. Start only with 2–5 approved, connected, compatible and ready members. Freeze the roster, collect acknowledgements for the same generation and schedule countdown. Return to the lobby if anyone fails to acknowledge.

**Exit** — Five isolated browsers join from one decoded QR. Each sees the same roster. A mixed direct and relay room starts correctly. Removing a guest, changing a game or racing Ready with a join cannot launch an inconsistent match.

## 11.4 — Party runner and first playable match

- [ ] Define a small pure rules interface for initialization, active players, legal actions, applying a move, optional ticking, public outcomes and per-player projections. Use ordered active seats and keyed scores. Model ties, extra turns, elimination and rematches explicitly.
- [x] Host validates sender, turn, phase, generation and revision before applying an action exactly once. Route host actions through the same checks. Send acknowledgements and per-seat snapshots after accepted moves. Recover a stale client with a fresh view.
- [x] Adapt Snakes and Ladders first. Reuse board and jump rules, replace alternating two-seat turns with a roster cursor, and let the host roll. A guest submits only a roll request. Support overlapping tokens, a clear active-player marker and the existing finish rule. Never send future rolls or the random seed.
- [ ] Rotate the starting player on rematch. Show one agreed winner, standings and play-again votes. Keep party scores separate from the local Red/Blue tournament. Game switching resets match state and requires fresh readiness.

**Exit** — At every supported count, play a seeded match to completion, reject a forged die value and out-of-turn roll, replay a duplicate input, rematch and return to the lobby without rescanning. Compare public outcomes across clients.

## 11.5 — Interruption and recovery

| Event | Proposed player experience | Required behavior |
| --- | --- | --- |
| Guest briefly disconnects | Everyone sees a named pause and grace countdown | Freeze play, clear held inputs, reserve the seat for 30 seconds |
| Guest returns | Restored board and Resume prompt | Authenticate, replace the old epoch, send only that seat's latest view and resume after acknowledgements |
| Guest leaves or grace expires | Match ends without a winner, remaining friends return to lobby | Invalidate the match, clear departed credentials, recompute compatible games and readiness |
| Host backgrounds the app | Pause and wait briefly for the host | Resume only if the original authoritative state survives |
| Host closes, reloads or loses state | “Host left. Start a new party.” | End safely without electing a new host or manufacturing a result |
| Signaling drops but gameplay remains healthy | Keep playing while reconnecting | Block roster changes until the Worker confirms membership again |
| Room closes or expires | Return home | Enforce expiry locally as well as on the Worker and release channels, timers and reservations |

- [ ] Make disconnect, leave and expiry idempotent. Exercise disconnects during countdown, turn submission, results and rematch. Reject delayed packets from previous connections and generations.
- [x] For page reload recovery, keep the short-lived guest resume credential tab-scoped. If unavailable, explain the limitation and fall back safely. Never place resume credentials in the share link.

**Exit** — Recover one guest while the other three stay connected. Simulate simultaneous drops, host loss and a stale tab. No duplicate turn, inconsistent winner or reassigned live seat.

## 11.6 — Additional game pilots

### 11.6a — Midnight Hold’em

- [ ] Audit the existing multi-player table, local bot scheduling and shared-screen controls. Build a human-only party adapter with one authenticated seat per person. Keep existing local play unchanged.
- [ ] Send public pot, bets, chip counts, community cards, dealer, actor and legal limits. Include only the recipient's private hand and explicitly revealed showdown cards. Never serialize the table, deck, seed, folded hands or opponent hole cards before lawful reveal.
- [ ] Test blind rotation, all-ins, side pots, split pots, minimum raises, elimination, reconnect and hand transitions at every count. Assert chip conservation. Inspect all outbound frames, errors and recovery snapshots for hidden information.
- [ ] Require a separate privacy decision before enabling. A host-authoritative browser has access to all hands. For stronger protection, move dealing, betting validation and private projections to server authority in a separately scoped design.

### 11.6b — Shape Snap

- [ ] Generalize per-player lockouts, scores and faults. Synchronize reveal time using per-peer clock samples. Validate tray index, reveal window and cooldown. Preserve the existing card target unless playtesting calls for a separate variant.
- [ ] Compare bounded timing estimates using the same arbitration path for the host and guests. Define a tie window before testing. Reject impossible timestamps. Disable reaction games for the whole party when any connection fails the agreed fairness threshold.
- [ ] Simulate jitter, packet loss, asymmetric delay, simultaneous taps and host advantage. Rotate hosts on real phones. Require measured fairness before enabling this adapter.

### Deferred candidates

Animal Quiz uses private deduction and a handoff. Define a group deduction variant or a new trivia game before scheduling it. Continuous racing needs independent movement, collision and bandwidth tests. Keep head-to-head games such as Chess and Air Hockey at two players unless a separately designed variant is approved.

## 11.7 — Verification, rollout and rollback

| Layer | Acceptance checks |
| --- | --- |
| Rules | Deterministic runs at every count, legal and illegal moves, rotation, ties, final scores and rematches |
| Protocol and Worker | Concurrent claims, full rooms, forged ownership, expired invites, ticket replay, hibernation, version skew and TURN limits |
| Browser | 2–5 independent contexts, real QR decoding, identical roster and results, one slow guest, reconnect, rematch and switching between approved games |
| Physical phones | Five phones with iOS Safari and Android Chrome, rotate host, same Wi-Fi, Wi-Fi plus cellular, separate networks, forced relay and restricted UDP |
| Regression | Existing two-phone pilot, offline games, bots, favourites, home, accessibility, fullscreen and disabled production build |
| Capacity | Four concurrent host connections for 30 minutes, all-direct, mixed and forced relay. Record upload, relay bytes, queue peaks, frame time, battery drain and disconnects |

- [x] Run repository checks, typechecks and tests, affected core and app suites, protocol and Worker tests, staging dry run and browser suites. Add party cases to CI in separate jobs. Keep live TURN checks outside ordinary CI.
- [ ] Collect only aggregate, consented metrics. Track party size, join-to-channel time excluding human approval, time from last approval to all connected, completion, reconnects and relay usage. Never log invite URLs, credentials, addresses, SDP, hands or raw actions.
- [ ] Proposed staging gate: at least 100 valid party attempts including 30 five-player attempts. Report all counts separately. Target at least 95% of rooms fully connected within 15 seconds of final approval, including timeouts as failures. Measure whole rooms as well as individual connections.
- [ ] Require zero known seat takeovers, private data leaks, divergent results and regressions in local or two-phone modes. Require physical recovery on both platforms, an agreed relay cost ceiling and a rollback drill. Block individual games with unresolved fairness or privacy risks.
- [ ] Roll out staging in order: internal two- and three-player tests, four and five players, forced relay, physical devices, then a limited invited cohort. Keep production off until separately approved. After approval, follow the existing cohort observation gates.
- [ ] Provide independent switches for party admission, maximum size and each game. Disable admission first during incidents. For privacy failures, close affected live sessions and clients immediately where reachable. Restore the last compatible Worker and assets together. Verify two-phone and offline paths after rollback.

## Delivery sequence

1. **Foundation** — 11.0–11.3. Five people can join, select and ready up. No public release.
2. **Playable pilot** — 11.4–11.5. Complete and recover a public-board match across five phones. Run the relevant 11.7 checks here.
3. **Independent game reviews** — 11.6a and 11.6b may proceed in parallel after the pilot. Neither blocks the other or the public-board pilot.
4. **Release decision** — 11.7 for each enabled game. Record evidence, known limitations, staging version and rollback target. Keep unqualified games disabled.

When implementation is authorized, convert each numbered work item into a tracked task with its own tests and commit. Update the [epic status](STATUS.md) and coverage matrix only as work is verified.

## Implementation log

### 11.0 — Decisions

Phase 10 baseline is `7c91304c` with nine local pilot games. The last verified hosted version `0403d719-ff8a-40f7-866e-58d18a3f5660` covers six games after the redesign. Both ordinary and forced TURN matches passed. The earlier opt-in Four in a Row relay sample took 343 ms after pairing notification. No representative relay ratio or five-device benchmark is available.

Use a separate opt-in local build for Snakes and Ladders. The host controls rolls and results. Explain host trust and peer address visibility before joining. Keep Poker and Shape Snap disabled. Phase 10 physical qualification, private-game review and spending controls remain open. No sustained relay tests or live party rollout until an owner, limit and abort threshold are agreed. Roll back by disabling party admission and restoring the matching assets and Worker.

### 11.1 — Contracts

The separate party export bounds frames, seats and the public board. Protocol tests pass for counts 2–5 and reject other counts, malformed actions and unsupported adapters. Runtime sequencing and roster checks follow in the service and runner.

### 11.2 — Local admission

The local Worker has its own Party binding and migration. Staging and production lack the binding and reject v2. Approval promotes a guest-generated random request key to a seat credential. The Worker stores its digest and admits only one live socket per member. No separate signaling tickets are issued. The pending socket can only wait for approval. Approval expires after 30 seconds.

Nine Worker tests passed, including six pending guests racing for four seats, active credential replay, removal, invite lock and version skew. The first run exposed a timestamp bound that rejected millisecond deadlines. The schema now distinguishes deadlines from sequence counters. Hibernation and extended capacity drills remain open.

### 11.4 — Board rules

39 Snakes and Ladders tests passed including seeded 2–5 player matches, duplicate and out-of-turn rejection, finish, rematch rotation and non-contiguous seats. One race decides the party winner. Ties, elimination and bonus turns do not apply to this adapter.

### 11.3–11.5 — Local web pilot

The host maintains one ordered channel per approved guest. The Worker authenticates the socket, restricts signaling to host–guest pairs, and closes admission before the one-second start barrier. The sole compatible game is fixed by the party protocol. The host checks move revision and active seat, sends individual snapshots and rotates the starter on rematch. No party diagnostics are displayed.

Four browser runs decoded a real QR, matched approval codes, completed a race, agreed on the winner, started a rematch and handled host departure. A five-player run also reloaded one guest, paused the room and restored the seat and move. Initial runs exposed an unread request body and a traffic limit that treated rapid host broadcasts like guest input. The Worker now consumes the body. The channel bounds roll requests separately from snapshots. Stored-state tests cover deadlines and abandoned starts.

Remaining recovery work includes preserving healthy play across a signaling outage, simultaneous drops and additional browser lifecycle tests. For now a guest signaling interruption pauses play and a host signaling interruption ends the party. A guest with tab storage can reopen Snakes and Ladders, choose Play with friends and rejoin during the 30-second grace period. A host reload ends the party. The host is trusted and the results are casual.

No second party game, switching UI, cross-network relay qualification, live telemetry, staged rollout or production rollout is included. Additional game and deployment gates remain open.

### 11.7 — Verification

Local checks passed on 2026-12-28. The opt-in party build passed four independent browser cases for two through five members and all 14 existing two-phone cases. The offline boot, helper and shell selection passed 20 cases. The app suite passed 1,513 tests, the affected Snakes and Ladders suite passed 39, the protocol passed four and the Worker passed 12. The repository checks, all 68 typechecking tasks and root tests passed. The default and standard pilot builds excluded the party API and entry point. The standard pilot passed the asset check and both hosted Worker environments passed dry runs.

The CI workflow now has a separate local party job. No remote workflow or deployment ran. The earlier hosted baseline is unchanged. Before staging, confirm the authority and cost decisions, enable an isolated staging binding and run the physical, recovery, capacity and rollback matrix above.
