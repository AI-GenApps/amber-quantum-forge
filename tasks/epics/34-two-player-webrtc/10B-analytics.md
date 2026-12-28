---
status: completed
commit_scope: two-player
depends_on: ["09"]
---

# Phase 10B — Multiplayer analytics and observability

This work is separate from task 10b (grid turns). Scope is the two-phone v1 flow. Party rooms, offline games and bots are excluded.

- [x] Add strict event schemas, environment separation and an isolated PostHog relay.
- [x] Gate collection on explicit consent and keep it independent of developer mode.
- [x] Record pairing, recovery, match lifecycle and aggregate quality.
- [x] Test privacy, host-only counting, retries and opt-out.
- [x] Document configuration and reproducible dashboards. Keep production off.

## Data boundary

Only the two-phone v1 build can offer **Settings → Share two-phone statistics**. It starts off. Both the matching build flag and explicit local permission are required. The setting is specific to the origin and build environment. The browser checks permission again before every transmission. Revocation stops further sends, including the end summary. It cannot retract earlier events. The diagnostic switch is independent.

A fresh random UUID identifies one device's invitation attempt. It is never saved or shared with the peer. Retrying creates a new attempt. Host and guest funnels must be separate. An invite opening and a failed join may have an unknown game because the guest learns it only after admission. The host alone records shared game outcomes. A rematch request is counted on each requesting device.

The browser sends strict JSON to a fixed same-origin route with credentials and referrers omitted. There is no PostHog browser SDK, page view, replay, autocapture, cookie, persistent analytics ID or general-purpose event API. The edge sees ordinary network metadata for request handling and rate limiting. Only validated fields, environment and a fresh event UUID enter the Cloudflare Queue. A detached consumer validates again and sends the [anonymous capture request](https://posthog.com/docs/api/capture) to the region's fixed ingestion endpoint. Retries reuse the event UUID and queue timestamp. Person processing and geolocation are disabled. Keep request-body logging off.

The fields are limited by the shared metrics schema. No invite fragments, room identifiers, URLs, credentials, addresses, SDP, raw candidate descriptions, error strings or move contents are sent. Route classification reads the selected candidate types once on opening each connection. Unknown covers unsupported or late browser reports. Existing ping replies and data channel message lengths update local counters. No periodic analytics requests are made.

## Staging setup

1. Use a dedicated staging PostHog project. Confirm the region and retention settings. Use its project token for ingestion. No personal API key is needed.
2. In the staging Cloudflare account create the [Queue](https://developers.cloudflare.com/queues/get-started/) named `duo-metrics-staging`. Grant the staging deploy identity permission to configure that queue and consumer. Review costs and set alerts.
3. Store `POSTHOG_PROJECT_TOKEN` on the staging Worker using a secure prompt. Never use a Vite variable for the token. Set the GitHub repository variable `DUO_POSTHOG_STAGING_REGION` to `eu` or `us` only when ready.
4. The manual staging workflow builds with `VITE_DUO_ANALYTICS=staging` and generates a staging-only configuration with `bun run scripts/metrics.ts eu` or its US equivalent from the Worker directory. It preserves room and TURN settings. With the repository variable unset the normal deployment omits analytics. Production has no queue binding or enabled build. Require a separate project, queue and release decision before production.
5. After an authorized staging deployment, opt in on two browsers. Inspect the event allowlist and separate attempt IDs, then opt out and confirm silence. Review queue backlog and retry rates. Browser delivery is best effort. A closed browser can lose final events. Edge clients can fabricate events, so avoid using them for billing or authentication.
6. To stop collection, remove the region variable and redeploy the normal staging build and Worker. Existing queue entries require separate retention handling. Removing the Worker token blocks ingestion and causes queued messages to be discarded.

## Reproduce the PostHog dashboard

Create **Thumbfoolery · Two phones** in the staging project. Filter all cards by `environment = staging`, use the last seven complete days and group by day. Use total events for trends and ratios. Use unique attempts for funnels with a two-hour conversion window. Never join host and guest identifiers. Skip zero denominators. Review counts beside rates to spot sparse samples.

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

From the two-player web app run `VITE_DUO_ANALYTICS=staging bun run build:pilot` followed by `DUO_METRICS_TEST=1 bun run e2e:pilot metrics.spec.ts`. The browser tests intercept analytics locally. Worker tests use fake queues and ingestion responses. Restore the standard build with `bun run build:pilot`.

Verified locally with 1,516 app tests, 16 Worker tests, 4 protocol tests, 16 two-phone browser cases, 4 party cases and 20 offline browser cases. Repository checks, typechecks and tests passed. Standard staging, analytics-enabled staging and production Worker dry runs passed. Live delivery remains unverified pending staging setup. No deployment was made.
