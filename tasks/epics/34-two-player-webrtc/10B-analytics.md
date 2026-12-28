---
status: completed
commit_scope: two-player
depends_on: ["09"]
---

# Phase 10B — Multiplayer analytics and observability

This work is separate from task 10b (grid turns). Scope is the two-phone v1 flow. Party rooms, offline games and bots are excluded.

- [x] Add strict event schemas, build environment tags and direct PostHog browser capture.
- [x] Gate collection on explicit consent and keep it independent of developer mode.
- [x] Record pairing, recovery, match lifecycle and aggregate quality.
- [x] Test privacy, host-only counting, SDK-added fields and opt-out.
- [x] Document configuration and reproducible dashboards. Leave deployment to a separate release.

## Data boundary

Only the two-phone v1 build can offer **Settings → Share two-phone statistics**. It starts off. Both the matching build flag and explicit local permission are required. The setting is specific to the origin and build environment. The browser checks permission again before every transmission. Revocation stops further sends, including the end summary. It cannot retract earlier events. The diagnostic switch is independent.

A fresh random UUID identifies one device's invitation attempt. It is never saved or shared with the peer. Retrying creates a new attempt. Host and guest funnels must be separate. An invite opening and a failed join may have an unknown game because the guest learns it only after admission. The host alone records shared game outcomes. A rematch request is counted on each requesting device.

The game loads the pinned slim PostHog browser SDK only after consent and the first allowed event. Sharing is off by default. Settings stores the decision separately for each environment. Consent from the previous relay design does not carry over. Developer mode has no effect on sharing.

The app validates events before loading the SDK. Its before_send hook checks consent and validates the original nested event again, then constructs a new envelope. It discards SDK defaults including URLs, referrers, device and session IDs, attribution and person updates. Only schema fields, an attempt ID, a fresh event UUID, the public project token, environment, send time and privacy flags are transmitted. No QR contents, room IDs, moves, credentials, raw errors, SDP or ICE candidates are included. Autocapture, page views, recording, remote flags, persistence, person processing and geolocation enrichment are disabled.

Requests go directly to the US PostHog ingestion host with credentials omitted and no referrer. PostHog can see the network source IP, browser headers and site origin. An IP address is never added as an event field. Ad blockers, failed requests and closing a tab may lose events. Treat results as estimates from consenting players. Opt-out stops new collection and does not erase previously sent data.

Route classification reads candidate types once per connection. Existing ping replies and message lengths update local counters. No periodic analytics requests are made.

## Configuration

Both builds use one US project with the public ingestion token in the app's posthog.ts module. No personal API key, Worker secret, queue or analytics endpoint is required. Cloudflare continues to handle pairing and TURN credentials. The pilot build selects staging. Production builds with VITE_DUO_GAMES enabled select production. Other modes and offline builds cannot opt in. Never infer the environment from a URL or player input.

## Reproduce the PostHog dashboard

Create **Thumbfoolery · Two phones** in the shared project. Create separate views filtered by `environment = staging` and `environment = production`. For each view, use the last seven complete days and group by day. Use total events for trends and ratios. Use unique attempts for funnels with a two-hour conversion window. Never join host and guest identifiers. Skip zero denominators. Review counts beside rates to spot sparse samples.

| Card | Insight and filters |
| --- | --- |
| Host conversion | Ordered funnel, host only. multiplayer_selected → invite_created → connection_established → both_players_ready → game_started |
| Guest conversion | Ordered funnel, guest only. invite_opened → join_attempted → connection_established |
| Pairing success | Guest trends formula, 100 × connection_established / join_attempted. Keep cancellations and timeouts in the denominator. Break down connection_failed by failure separately. |
| Setup | Guest connection_established, median and p95 of setup_ms. Guest timing starts at Join. Host timing starts at the pairing notification and excludes QR wait. |
| Direct and relay | Host connection_established totals broken down by path, shown as a percentage with direct, turn and unknown. Compare with the last known path on multiplayer_session_ended. |
| Recovery | Guest trends formula, 100 × reconnect_succeeded / connection_interrupted. Chart median and p95 recovery_ms on successes and break down reconnect_failed by failure. |
| Completion | Host totals for game_started, round_completed, game_completed and game_abandoned by game. Plot 100 × game_completed / game_started. Starts and ends can fall in different time buckets. |
| Popular games | Host game_started totals by game, descending. Compare game_switched by previous_game and destination game. |
| Rematch demand | Host trends formula, 100 × rematch_requested / game_completed. This measures a host vote, not mutual acceptance. |
| Session quality | Host multiplayer_session_ended. Average mean_rtt_ms and reconnects. Sum sent_bytes and received_bytes and divide by 1,048,576 for estimated application MiB. Keep missing latency separate from zero. |

The byte estimate counts serialized ASCII game messages, including control traffic. It excludes signaling, overhead, retransmissions and relay billing multipliers. Session quality uses the final selected game and latest observed route. A switched session may include other games and routes.

## Local verification

From the two-player app run `bun run test online-metrics`, then `bun run build:pilot` and `bun run e2e:pilot metrics.spec.ts`. For production verification run `VITE_DUO_GAMES=tic-tac-toe bun run build` then `DUO_TEST_ENV=production bun run e2e:pilot metrics.spec.ts`. Restore the pilot with `bun run build:pilot`.

The browser tests emulate phone user agents because the SDK excludes bots. They intercept PostHog requests locally and validate the final envelope, headers, consent and host-only counts. Repeat these checks on SDK upgrades. Live ingestion and dashboard creation are separate release steps.

## Phase 12 room insights

Keep the existing environment filter. Chart mode_changed by mode. Compare room_created → room_player_count_changed with player_count = 2 → game_selected → game_started for hosts who created without choosing a game. Shortcut hosts can select a game before pairing. Chart room_joined and room_join_failed for guests and room_create_failed for hosts by failure category. Admission measures room access, while connection_established measures the peer connection.

Count game_suggested on the requesting guest and game_selected and game_switched on the host. For room_session_ended, use host totals for matches_started, matches_completed and switches, and the median duration_ms. Restoration does not record another guest invitation or admission. Device-level multiplayer_session_ended remains separate. No player profile, seat credential, invitation, move or recent result enters the event schema.
