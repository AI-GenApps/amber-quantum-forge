# Epic 34 — Remaining implementation plan

**Plan status: Proposed only.** This plan records remaining work after the audit at `c762c038`; it does not mark any phase complete or authorize a production rollout. Existing phase specifications remain authoritative for their detailed v1 and party contracts: [Epic 34 status](STATUS.md), [design](README.md), [catalog](10-catalog.md), [analytics](10B-analytics.md), [privacy audit](10c-private-games.md), [party plan](11-party-multiplayer.md), and [runbook](runbook.md).

## Audited baseline

- The repository contains the two-phone Worker, WebRTC client, protocol, nine game adapters, party v2 path, staging workflow and local test coverage. Local tests and a staging deployment establish useful evidence; they do not close the physical-device or production gates.
- The nine current v1 candidates are Tic Tac Toe, Palm Slap, Air Hockey, Bubble Nim, Reversi, Four in a Row, Super Tic Tac Toe, Mancala and Dots and Boxes. The first six have a hosted Chromium staging baseline; the three grid games added by `10b-grid-turns.md` have local evidence only. The generated [coverage matrix](coverage.md) still marks physical qualification pending.
- The initial three pilots exercise turn, reaction and continuous-motion paths. The six turn-game additions exercise public projections. None of these facts imply that every game is suitable for every device pair.
- Phase 10B is complete as repository work at `e548ef2a`: the app sends consented events directly to the US PostHog host. That commit removed the Worker ingestion route, Queue consumer, and their tests. The 10B plan documents local app tests, build and intercepted-browser checks; live staging capture/dashboard verification and any production deployment remain separate release gates.
- Phase 11 has a local Snakes and Ladders party for 2–5 browsers. Its Worker binding is local-only. There is no hosted Party binding; guest signaling loss pauses the game and host reload ends it. Party telemetry, cross-network capacity and physical-phone qualification remain open.
- Production admission remains off. The Epic 33 [status page](../33-shared-match-service/STATUS.md) still reports an old review state; current implementation includes the shared API, match core, Chess and Ludo adapters, relay scheduler/fan-out and admin insights. Their live provisioning and device rollout remain unverified.

## Invariants for remaining work

- Keep offline, same-device and bot modes usable with the Worker unavailable. Build flags, Worker allowlists and protocol manifests must agree before a game can be offered.
- Treat two-phone and party matches as casual, host-authoritative sessions. Disclose host trust and peer address exposure before Join. Do not send peer results to ranked, leaderboard, XP, wallet or other competitive rewards.
- The Worker owns short-lived admission, signaling and TURN credential issuance; it does not execute game rules or become a second authoritative match service.
- Keep private state out of peer projections, including error, recovery, rematch and result frames. Poker stays disabled until host visibility is removed through a separately approved authority design.
- Record samples and failures with the denominator, network path, build, browser and device pair. Keep production off when budget, owner, alert or rollback target is unknown.

## Proposed work packages

IDs below are stable planning IDs, independent of the existing `10B`/`10b` filenames. Each package needs its own implementation task and evidence before its status can change.

| ID | Depends on | Status | Outcome |
| --- | --- | --- | --- |
| 34-R01 | Existing 01–09 | Proposed | Reconcile v1 config, staging ownership and release prerequisites |
| 34-R02 | R01 | Proposed | Qualify the nine-game v1 set on physical devices and networks |
| 34-R03 | R01 | Proposed | Finish consented v1 analytics and cost controls |
| 34-R04 | R02, phase 10 | Proposed | Add the next public-turn catalog batch |
| 34-R05 | R02, 07 | Proposed | Add a discrete-reaction catalog batch after fairness qualification |
| 34-R06 | R02, 08 | Proposed | Add a continuous-motion batch only after Air Hockey qualification |
| 34-R07 | R02, 10c | Proposed | Review private-information games and implement only safe projections |
| 34-R08 | Phase 11 local work | Proposed | Close party protocol, UI and recovery gaps locally |
| 34-R09 | R01, R08 | Proposed | Stage Party v2 with isolated binding, metrics, capacity and device gates |
| 34-R10 | R01–R07 | Proposed | Release qualified v1 games through reversible cohorts |
| 34-R11 | R08–R09 | Proposed | Make a separate Party production decision and rollout |

### 34-R01 — Reconcile v1 staging and release prerequisites

- **Affected paths:** `apps/duo-worker/src/{rollout,ice,room}.ts`, `packages/duo-protocol/src/`, `apps-games/two-player/src/online/flags.ts`, `apps-games/two-player/vite.config.ts`, `.github/workflows/duo-pilot.yml`, [runbook](runbook.md), [phase 09](09-release.md).
- **Proposed contract:** production starts with no admitted games and zero host rollout. The selected asset build, Worker `GAMES` allowlist, rollout setting and ICE policy must name the same environment and compatible protocol. A kill switch prevents new rooms; active sessions have an explicit drain/close policy.
- **Verification:** local disabled-build checks; staging origin and wrong-origin rejection; direct and forced-TURN join; secrets and namespace separation; CI credential scope; repeat the rollback using the last compatible Worker and assets.
- **Acceptance:** release owner, public origin, spending ceiling, alert recipient and last-known-good deployment are recorded. TURN-off and admission-off actions are proven independently. A missing decision blocks paid or production rollout.

### 34-R02 — Qualify the nine-game v1 set on real devices

- **Affected paths:** [coverage matrix](coverage.md), `apps-games/two-player/e2e/`, per-game online adapters and views under `apps-games/two-player/src/online/` and `apps-games/two-player/src/games/`, [phases 06–09](09-release.md).
- **Proposed contract:** evidence is per game and path, not inherited from a related adapter. A game is selectable only when both peers run a compatible build and that slug is enabled in the asset and Worker configuration.
- **Verification:** execute the existing matrix: iOS Safari ↔ Android Chrome on Wi-Fi and Wi-Fi/cellular; iOS ↔ iOS and Android ↔ Android on separate networks; phone ↔ desktop with direct, TURN/UDP and TURN/TLS-443; expiry, incompatibility, no connectivity, background, reload, rematch and game switch. Repeat scans in both directions. Check touch, orientation, reconnect, leave and offline regression.
- **Acceptance:** record failures as attempts. Across at least 100 valid staging attempts, target at least 95% channel-open within 10 seconds after Join, excluding human confirmation, and report direct/relay separately. Require zero known private-view leaks, divergent final results, duplicate claims or local-mode regressions. Reaction timing and Air Hockey physics need their own measured thresholds before those game flags can be enabled.

### 34-R03 — Finish v1 analytics and cost controls

- **Affected paths:** [10B plan](10B-analytics.md), `packages/duo-protocol/src/metrics.ts`, `apps-games/two-player/src/online/{consent,metrics,posthog}.ts`, `apps-games/two-player/test/online-metrics.test.ts`, `apps-games/two-player/online-e2e/metrics.spec.ts`.
- **Proposed contract:** explicit per-origin opt-in is checked before each send and is separate from developer diagnostics. Host and guest funnels use unrelated ephemeral attempt IDs; only the host records shared outcomes. Strict allowlists exclude invites, room IDs, credentials, addresses, SDP, raw candidates, action contents and arbitrary error text. Party and bot analytics stay out of this v1 pipeline.
- **Verification:** use the local checks recorded in [10B](10B-analytics.md) for schema rejection, no-consent silence, opt-out during a session, host-only counting and sanitized PostHog requests. Separately deploy the staging app, opt in, confirm a staging-tagged event and review dashboard counts beside sparse denominators. No Worker ingestion, retry queue or dead-letter check is part of this path.
- **Acceptance:** local evidence covers the focused app test, pilot build and intercepted browser E2E; it does not prove live delivery. The configured US PostHog project uses separate staging/production environment views. Record retention, alert and budget ownership before staging; keep production capture behind its separate release decision. No event is sent without the build capability and explicit consent.

### 34-R04 — Add a public-turn catalog batch

- **Affected paths:** `apps-games/two-player-core/src/games/`, `apps-games/two-player/src/catalog/entries/`, `apps-games/two-player/src/online/`, `coverage.md`, `10-catalog.md`.
- **Proposed candidates:** choose a small batch from Checkers, Backgammon and Shut the Box after confirming rule-core stability and public information. Do not promise all candidates before that audit.
- **Proposed contract:** server-independent host validation checks active seat, phase, revision and legal action; both peers receive the same public board and terminal result. Game-specific dice or random outcomes are generated only by the host and are never accepted as guest-authored state.
- **Verification:** rule legality and invalid-action tests, both seat projections, duplicate/out-of-turn rejection, recovery, rematch, game switch and separate-browser QR play for each selected slug.
- **Acceptance:** each selected game has a coverage row with passing adapter/projection evidence and stays default-off until direct and forced-relay browser checks pass. No other game inherits approval from its batch.

### 34-R05 — Add a discrete-reaction batch

- **Affected paths:** `apps-games/two-player-core/src/games/`, `apps-games/two-player/src/online/{timing,motion,match}.ts`, reaction game views, reaction tests, `coverage.md`.
- **Proposed candidates:** Rock Paper Scissors, Common Symbol and Tri Match, selected individually after comparing their existing rule timing and input models.
- **Proposed contract:** define one synchronized start boundary and an explicit tie window. Use the same timestamp arbitration and validation for host and guest; reject future or implausible timestamps. Avoid making a peer's self-reported clock authoritative.
- **Verification:** mirrored fixtures, simultaneous input, jitter/loss, asymmetric delay, late taps, pause/resume and connection replacement; gather timing on supported physical pairs.
- **Acceptance:** measured start skew and result fairness meet the Phase 07 target (p95 under 50 ms at 80 ms RTT) on the declared pilot matrix, with enough samples to report confidence and failures. Otherwise keep the affected slug off.

### 34-R06 — Add a continuous-motion batch

- **Affected paths:** Air Hockey and candidate game cores/views, `apps-games/two-player/src/online/{motion,match,peer}.ts`, E2E impairment fixtures, `coverage.md`.
- **Proposed contract:** preserve one state owner, bound input rate and queue size, interpolate only replaceable state, and never drop terminal outcomes. Select one candidate at a time from the motion/physics families in the coverage matrix.
- **Verification:** low-end and high-refresh phones, background throttling, RTT and packet-loss profiles, opposing input bursts, forced relay, reconnect and final-state comparison. Measure upload, frame time, queue peaks and battery.
- **Acceptance:** qualify a game only against the Phase 08 physics threshold on real devices and the Phase 09 relay path. If recovery changes state or users see divergent outcomes, disable only that slug and preserve the rest of the catalog.

### 34-R07 — Review private-information games

- **Affected paths:** [privacy audit](10c-private-games.md), `apps-games/two-player-core/src/match/`, per-game projection adapters, `apps-games/two-player/src/online/match.ts`, privacy regression tests, `coverage.md`.
- **Proposed order:** review Card Chase and Pair Flip; then Mystery Faces/Animal Quiz and Fleet Hunt as separate projection classes. Poker is not part of this package's enablement.
- **Proposed contract:** each peer receives a least-privilege view. Never serialize host state, random seeds, unrevealed cards, private secrets or a hidden opponent fleet into any live, recovery, error, rematch or result frame. Model `holdFor` on the host without showing the local pass-device overlay.
- **Verification:** capture and inspect every outbound frame for both seat orders through ordinary turns, host recovery, guest recovery and terminal state; assert forbidden fields stay absent. Attempt malicious client changes to seat, secret choice and phase.
- **Acceptance:** independent tests prove the projection boundary for each game. A game requiring secrecy from the host remains disabled unless authority moves to a reviewed server-side design; disclosure alone does not make hidden-state cheating acceptable for competitive rewards.

### 34-R08 — Close local Party v2 gaps

- **Affected paths:** `packages/duo-protocol/src/party.ts`, `apps/duo-worker/src/party*.ts`, `apps-games/two-player/src/online/party/`, `apps-games/two-player-core/src/party/`, `tasks/epics/34-two-player-webrtc/11-party-multiplayer.md`.
- **Proposed contract:** retain v2 isolation, 2–5 seats, one authenticated host-to-guest signaling edge per member, monotonic roster revision, match generation and connection epoch. Guest reconnect replaces only that member. Host reload ends the room; there is no host election.
- **Verification:** strict roster/action/ack/snapshot/pause/leave schemas, approval races, duplicate/replayed claims, incompatible builds, hibernation/expiry, old-epoch input, drops during countdown/action/result/rematch, one slow guest and signaling outage while WebRTC remains healthy. Exercise accessible roster and game-picker behavior.
- **Acceptance:** current Snakes and Ladders pilot recovers a guest without corrupting the other seats, rejects stale input and never duplicates a turn/result. Add clear signaling recovery and a tested game-switch/readiness cycle, or document the remaining behavior as a hard limitation before staging.

### 34-R09 — Stage Party v2 with separate capacity and device gates

- **Affected paths:** party Worker bindings and migration in `apps/duo-worker/wrangler.jsonc`, `apps/duo-worker/src/party*.ts`, party-specific E2E, `.github/workflows/duo-pilot.yml`, `11-party-multiplayer.md`, [runbook](runbook.md).
- **Proposed contract:** staging receives its own Party namespace, migration, secrets and allowlist. Production has no binding until a later approval. Operational telemetry records aggregate room size, connection outcomes, setup/recovery time and relay usage without invite, member, device-address or game-action data.
- **Verification:** 2–5 independent browsers, real QR decode, direct/mixed/forced relay, 30-minute four-guest capacity run, slow peer isolation, signaling and per-peer message backlog peaks, host upload, battery and Worker/TURN billing. Then run five physical phones across iOS Safari and Android Chrome, including separate networks and restricted UDP.
- **Acceptance:** proposed staging threshold is 100 valid party attempts including 30 five-player attempts; target at least 95% fully connected within 15 seconds of final approval, count timeouts as failures and publish per-size outcomes. Require zero seat takeover, private-state leak or divergent result. Agree an abort threshold and cost ceiling before sustained relay tests.

### 34-R10 — Roll out qualified v1 games

- **Affected paths:** `apps/duo-worker/src/rollout.ts`, Worker/game allowlists, web build configuration, [coverage matrix](coverage.md), [runbook](runbook.md), [phase 09](09-release.md).
- **Proposed contract:** release the tested game/config/build tuple only. Increase host admission in internal, 5%, 25% and 100% cohorts; guests already holding a valid invite are not rejected by host sampling. Keep direct/relay behavior and game gates independently controllable.
- **Verification:** each cohort runs at least 24 hours and 100 valid attempts; compare direct and relay rates, completion, recovery, errors and provider spend. Rehearse disabling one slug, all new rooms and TURN independently. Verify offline/local modes after each change.
- **Acceptance:** expansion meets the pairing target, stays inside the approved budget and has no known privacy/outcome regressions. Roll back to the last compatible assets and Worker without deleting storage. For an incompatible schema, close admission and forward-fix rather than reverting across the migration.

### 34-R11 — Separate Party release decision

- **Affected paths:** Party v2 build/Worker flags, Party coverage and telemetry, [party plan](11-party-multiplayer.md), [runbook](runbook.md).
- **Proposed contract:** Party has independent admission, maximum-seat, game and ICE switches. Enable only the reviewed Snakes and Ladders build initially. Poker and Shape Snap require their own private-state or timing design and never inherit the first game's release.
- **Verification:** complete R08–R09 gates, audit staged event payloads, verify binding and migration compatibility, rehearse admission-off and compatible rollback, then run an owner-approved limited invite cohort.
- **Acceptance:** only the approved game and seat range is admitted; party stays disabled in production until physical, recovery, capacity, privacy, budget and rollback evidence is recorded. Revoke admission first during an incident and close affected rooms when privacy or results are at risk.

## Cross-package release gates

- Keep diagnostic UI device-local and opt-in. The v1 PostHog pipeline is consented client analytics; Worker abuse/capacity counters are operational aggregates. Do not merge the two or turn either into a billing/authentication source.
- Track Cloudflare Worker/Durable Object, TURN egress and direct PostHog project costs separately. The 10B client path has no Cloudflare analytics Queue. Set alerts at agreed thresholds and define an abort action before long runs; client byte counts are not a billing estimate.
- Run repository checks, package tests, browser tests and staging dry runs for each implementation package. Physical tests and live billing checks remain deliberate release activities, not ordinary CI.
- A failed adapter is removed from the allowlist without disabling qualified adapters. A platform privacy, authority or protocol failure closes admission for the affected protocol version.
