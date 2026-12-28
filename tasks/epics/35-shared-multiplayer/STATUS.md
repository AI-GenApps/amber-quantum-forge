# Epic 35 — Shared multiplayer capabilities

**Plan status: Proposed only.** No Epic 35 implementation is recorded here. This plan defines a compatibility layer for online invites, capability negotiation, recovery and metrics across existing systems. It does not create another game backend or transfer game authority.

## Audit baseline

- Epic 33 has the shared match core, API routes/adapters, Postgres schema, relay scheduler and fan-out, Chess/Ludo adapters, telemetry and admin insights in the current repository. The detailed architecture is in [match service](../../../docs-internal/architecture/match-service.md) and [match relay](../../../docs-internal/architecture/match-relay.md).
- Epic 33's status file still says its stacked PRs are in review, an older snapshot. Treat current source presence as implementation evidence, not proof of production provisioning. Migrations, relay host, DNS/secrets, flags, billing/alerts and device QA still need operational confirmation through the [relay runbook](../../../docs-internal/setup/relay-runbook.md).
- Epic 34 has a separate casual two-phone system: Cloudflare Worker and Durable Objects handle invite admission/signaling and TURN credentials; WebRTC peers run the casual game with a trusted host. Party v2 has a local-only Worker binding and no hosted binding. See [Epic 34 design](../34-two-player-webrtc/README.md), [remaining plan](../34-two-player-webrtc/remaining-plan.md), [party plan](../34-two-player-webrtc/11-party-multiplayer.md) and [runbook](../34-two-player-webrtc/runbook.md).
- At the audit there was no Epic 35 plan/implementation directory or shared cross-system invite contract. Current sources include [`packages/match-core`](../../../packages/match-core/src/index.ts), [`packages/api/src/games/match`](../../../packages/api/src/games/match/routes.ts), [`apps/relay`](../../../apps/relay/src/index.ts), [`packages/duo-protocol`](../../../packages/duo-protocol/src/index.ts) and [`apps/duo-worker`](../../../apps/duo-worker/src/index.ts).

## Purpose and boundaries

Create a small, versioned set of capability, invite and lifecycle contracts so Chess/Ludo QR invitations, future challenges and casual co-op can share user-facing flows while each game keeps its owning backend and authority model.

| Concern | Owner | Epic 35 rule |
| --- | --- | --- |
| Server-authoritative match state, commands, outcomes, clocks and deadlines | Epic 33 API + Postgres + game adapter | Keep as the single authoritative multiplayer backend for Chess, Ludo and future server-authoritative modes |
| Server match realtime fan-out and timer delivery | Epic 33 `apps/relay` | Keep thin; no game rules or second state store |
| Casual two-phone/party admission, signaling and ephemeral TURN credentials | Epic 34 `apps/duo-worker` + Durable Objects | Reuse for casual peer-hosted sessions; do not move game rules or durable outcomes into the Worker |
| Casual peer gameplay authority | Trusted host browser | Expose the trust/address disclosure; no ranked or reward-bearing outcome |
| Cross-system invite/capability vocabulary | Epic 35 contract layer | Describe authority and transport explicitly; never make a transport imply authority |

Do not merge the Epic 33 Bun relay and Epic 34 Cloudflare Worker into one executable as part of this epic. They serve different trust and runtime boundaries. Do not introduce a generic match database, a new authoritative API, duplicate room tables, or dual writes. Reuse an existing owning API/Worker for redemption and source-of-truth state.

## Proposed contract decisions

These are implementation proposals to validate in 35.01. No wire change is approved until the compatibility audit and consumer review pass.

1. Define a capability descriptor per game/mode: `gameId`, supported client/protocol versions, seat range, `authority` (`server` or `host`), allowed transport class, public/private view class, reconnect policy and owning resolver. Unknown capability values fail closed.
2. Define a versioned invite envelope with non-secret metadata only: protocol version, game/mode, authority, transport class, expiry and required capabilities. A QR/share URL may carry a high-entropy opaque claim in a URL fragment; remove it from browser history after read and never log it. The shared resolver dispatches by game/mode to the declared owner.
3. Keep the claim out of the public descriptor. Each owning API/Worker issues its own claim, stores its digest if persistence is needed, checks expiry/replay/account/build rules, and redeems or revokes it. Epic 35 owns the envelope, parser and resolver contract; it does not mint claims, admit participants, or keep invite state. There is no central invite database in the first delivery.
4. Define transport-neutral lifecycle fields only where both modes need them: protocol version, match generation, connection epoch and monotonic message sequence. Keep game revision and message sequence distinct. Preserve Epic 33 idempotency keys and stored events; preserve Epic 34 v1/v2 sequence and seat semantics. Do not force incompatible wire frames into one schema.
5. Common lifecycle names may include invite-created/opened, join-attempted, connection-established/interrupted, recovery-succeeded/failed, match-started/completed/abandoned. Each source retains its current privacy and storage rules; the vocabulary does not require shared user identity or central event ingestion.

## Work packages

All IDs and statuses below are proposals. Implement one package at a time with an implementation task, tests and a recorded acceptance result.

| ID | Depends on | Status | Scope |
| --- | --- | --- | --- |
| 35.01 | Epic 33/34 audit | Proposed | Authority, owner and existing-contract inventory |
| 35.02 | 35.01 | Proposed | Versioned capability and invite descriptors |
| 35.03 | 35.02 | Proposed | QR parsing, owner-resolved redemption and compatibility routing |
| 35.04 | 35.01–35.02 | Proposed | Transport selection and fallback contract |
| 35.05 | 35.02–35.04 | Proposed | Shared recovery vocabulary and stale-session protection |
| 35.06 | 35.01–35.05 | Proposed | Privacy-safe metric names and ownership boundaries |
| 35.07 | 35.02–35.06 | Proposed | Feature flags, migration policy, rollout and rollback |
| 35.08 | 35.02–35.07 | Proposed | Readiness handoff for Epics 36–38 |

### 35.01 — Inventory authorities and consumers

- **Affected paths:** `tasks/epics/33-shared-match-service/`, `tasks/epics/34-two-player-webrtc/`, `docs-internal/architecture/{match-service,match-relay}.md`, Chess and Ludo online API/client paths, `apps-games/two-player/` and `apps/duo-worker/`.
- **Contract/decision:** write one matrix row per game/mode covering authority, source of truth, invite owner, identity, legal command path, realtime transport, recovery, telemetry, current flag and fallback. Classify the two Epic 34 protocol versions separately.
- **Verification:** trace room creation, invite redemption, command validation, event fan-out and reconnect in source. Confirm every named migration and flag exists. Do not use stale epic status prose as proof of deployment.
- **Acceptance:** Chess, Ludo, each nine-game v1 candidate and Snakes and Ladders Party have exactly one declared authority and owner. No candidate silently switches from server to peer authority when a transport is unavailable.

### 35.02 — Add a small shared capability and invite contract

- **Affected paths:** proposed `packages/multiplayer-contract/` JSON schema and TS parser; `packages/match-core` only if a shared server-side type already belongs there; Epic 34 protocol adapters; contract fixtures in each consumer.
- **Contract/decision:** export data schemas and compatibility helpers only. Do not export game rules, database access, scheduling, credentials, match orchestration or WebRTC implementation. Publish JSON-compatible schema usable by the Flutter Ludo client and browser clients; keep secrets outside descriptor payloads.
- **Verification:** schema round trips in TS and Flutter fixtures; unknown-version rejection; unsupported game/seat/mode rejection; expiry, malformed URL, fragment stripping and secret-redaction tests; compatibility matrix for old clients and new servers.
- **Acceptance:** all consumers agree on authority, seat range and protocol compatibility before showing Join. Existing Epic 33 and Epic 34 v1/v2 wire protocols remain backward-compatible unless a separately gated version is selected.

### 35.03 — Route QR redemption to the existing owner

- **Affected paths:** Chess web invite screens/API routes, Ludo Flutter invite/deep-link flow and game routes, Epic 34 online invite routes, shared URL parser and browser history handling.
- **Contract/decision:** QR contains an HTTPS launch URL and opaque claim only. Parse and clear the fragment before analytics or navigation, then dispatch by declared game/mode to the existing owner. The owner issues and redeems the claim and performs expiry, replay, seat, account and build checks; the shared resolver/UI does not mint authorization or own membership state.
- **Verification:** scan on iOS Safari/Android Chrome and desktop, both host/guest directions; expired/reused claim; wrong game; wrong account; unsupported build; owner API unavailable; sanitized logs/referrers.
- **Acceptance:** valid invites reach the intended game's existing match/room flow; invalid invites fail closed with a user-readable recovery route. No new central room or invite record is created.

### 35.04 — Separate authority from transport selection

- **Affected paths:** `packages/multiplayer-contract/`, `packages/match-core/src/relay/`, Chess/Ludo transport selectors, `apps/duo-worker/src/`, `packages/duo-protocol/src/`.
- **Contract/decision:** declare `server` authority with HTTP commands plus Epic 33 relay/polling fallbacks, or `host` authority with Epic 34 Worker signaling plus WebRTC direct/TURN paths. TURN is a network route, not a match authority. Relay/WebSocket/polling fallback carries the same authoritative server events. Peer mode never writes Epic 33 competitive outcomes.
- **Verification:** route matrix with relay on/off, Worker unavailable, direct blocked, TURN unavailable and incompatible protocol. Confirm command validation always reaches the declared authority and no fallback changes mode silently.
- **Acceptance:** transport failure yields a documented degraded state or safe fallback inside the same authority class. Authority changes require explicit rejoin/consent and a newly versioned contract.

### 35.05 — Align recovery vocabulary without sharing mutable state

- **Affected paths:** `packages/multiplayer-contract/`, Epic 33 relay token/resync clients, Chess/Ludo reconnect state, Epic 34 room/party session and recovery code.
- **Contract/decision:** common meanings for reconnecting, resync-required, session-expired and terminal states. Use generation and connection epoch to reject stale connections; use command/action IDs for idempotency. Snapshots remain generated by the owning API/adapter or trusted host projection.
- **Verification:** duplicate command, late frame, replaced seat socket, simultaneous reconnect, relay restart, Worker hibernation and expiry; prove no duplicate result or stale authority. Keep hidden-state projection assertions in the owner tests.
- **Acceptance:** each client can distinguish recoverable transport loss from expired/terminal match and requests authoritative state from its owner. No generic recovery service stores a second copy of match state.

### 35.06 — Align metric names and preserve privacy boundaries

- **Affected paths:** `packages/match-core/src/` telemetry types and `packages/api/src/games/match/`, Epic 33 admin insights, Epic 34 `10B-analytics.md`, `apps-games/two-player/src/online/{consent,metrics,posthog}.ts`, and Worker operational counters where present.
- **Contract/decision:** share a small event-name dictionary and coarse dimensions where useful; retain Epic 33 Postgres `match_telemetry` and admin aggregation, and Epic 34 consented direct browser capture to PostHog as specified by 10B. Never join host and guest IDs. Never emit invite claims, room IDs, user IDs, addresses, SDP/candidates, private state or actions. Edge/relay operational counters remain separate from consented product analytics; no common ingestion service is required.
- **Verification:** test allowlists and redaction at each owner; verify Epic 33 server telemetry against its Postgres/admin aggregates; use the local browser interception checks for Epic 34 consent, opt-out and sanitized requests, then separately verify a deployed staging event in PostHog. Check that logs omit credentials and payload bodies.
- **Acceptance:** names and dimensions can be compared without person-level identity or raw event sharing. Product analytics are not an authentication, abuse-proof, billing or reward source. Production capture remains a separate release decision with an owner, retention, alert and budget; use the configured US PostHog project and environment tags.

### 35.07 — Define flags, migrations and rollback

- **Affected paths:** Epic 33 config and match relay flags, `apps/duo-worker/wrangler.jsonc`, Epic 34 rollout/game/ICE controls, migration docs under `docs-internal/setup/`, release runbooks.
- **Contract/decision:** capability publication, invitation creation, join admission, game enablement and transport use are separate kill points. A client build can only offer a game enabled by its owning service. Keep existing flags authoritative until each consumer has a tested compatibility map; avoid a new global switch that hides owner controls.
- **Migration rule:** no shared invite table or schema change by default. Epic 33 retains Postgres and migrations 0018–0020 for match service/Ludo/Chess. Epic 34 retains its isolated, versioned Durable Object storage and bindings. If a later additive column is necessary, use expand → deploy dual-compatible readers/writers → backfill → verify → contract, with backups and namespace-specific rehearsals. Never dual-write two authoritative stores. Do not roll back destructively across an incompatible migration; close admission and forward-fix.
- **Verification:** old/new client and server compatibility; flags independently block create/join/game/transport; staging migration dry run and rollback rehearsal; offline modes work with all online flags disabled.
- **Acceptance:** every flag has an owner, default, environment, alert and incident action. A single game can be disabled without turning off unrelated games; an authority/privacy failure closes the relevant protocol admission.

### 35.08 — Publish Epic 36–38 dependency handoffs

- **Affected paths:** proposed Epic 35 contract package/docs plus the Epic 36, 37 and 38 plans; link from `tasks/STATUS.md` only when the parent planning pass authorizes it.
- **Epic 36 — Chess/Ludo QR:** depends on 35.02–35.04 and the Epic 33 room/API contracts being available in the implementation base. Use Epic 33 room creation/redemption and server-authoritative commands. QR and fallback validation work through the existing HTTP API while the relay is disabled; deployed relay, public origin/associations and physical-device QA are separate rollout gates. QR is an invite UI over those rooms, not a WebRTC/Worker match. Require account/seat authorization and real-device scans.
- **Epic 37 — Challenges:** depends on 35.01–35.03 and 35.06–35.07. The arcade API issues and redeems its own challenge claim, owns participant admission and result state, and uses the Epic 35 resolver contract; it does not depend on Epic 36 or its migration. Do not add a separate match database or use peer-hosted outcomes for rewards. Casual challenges may route to Epic 34 only after scope and disclosure are explicit.
- **Epic 38 — Co-op/realtime:** depends on 35.01–35.05 and per-game authority review. Casual co-op may reuse Epic 34 Worker v2 for admission/signaling and WebRTC with an explicit host trust model. Server-authoritative co-op should use Epic 33 API/Postgres plus `apps/relay` fan-out. Require per-game capacity, privacy, recovery and cost gates; no generic backend or silent host/server authority fallback.
- **Acceptance:** each follow-on plan names its owner, source of truth, authority, resolver, transport, migration needs, flags, metrics and rollback. A follow-on blocked by missing Epic 33 provisioning or Epic 34 physical gates says so instead of treating code existence as launch readiness.

## Release and rollback gates

- Do not merge shared contracts until all Epic 33 and Epic 34 existing clients have compatibility fixtures and their current behavior passes. New schema publication is default-off.
- Before any hosted rollout, confirm the correct account, namespace, migration, secret scope, DNS/origin, alert owner, spending ceiling and last-known-good artifacts. Staging and production state must be independent.
- Roll back by disabling invite creation/admission and the affected capability first. Keep each owning backend's data and migration history. Restore a compatible client/service pair; use a forward fix when schema compatibility makes rollback unsafe.
- Epic 35 completion means shared contracts and handoff evidence are accepted. It does not mean Epic 33 or 34 is live, or that Epics 36–38 are implemented.
