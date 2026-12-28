# Epic 38 — Co-op and realtime game pilots

**Status: proposed plan only.** Audited 2026-12-28. No implementation or rollout is authorized by this plan.

## Purpose and current code

Pilot private cooperative and live same-seed play on web. Keep every game playable offline, with no public matchmaking, ranked result, prize, or peer-to-peer account disclosure in this epic.

Current code observed:

- [Epic 33](../33-shared-match-service/STATUS.md) implementation is present in origin/main: shared match core, authenticated API routes, Postgres schema, Chess/Ludo adapters, telemetry, admin insights and [event relay](../../../apps/relay/src/index.ts). Its status page has stale stacked-PR wording. VPS, DNS, secrets, migrations, alert/billing ownership, staging readiness and device QA remain operationally unverified; use the [relay runbook](../../../docs-internal/setup/relay-runbook.md) for those gates.
- [Epic 34](../34-two-player-webrtc/STATUS.md) has the two-phone Worker, WebRTC client, QR lobby, protocol, and local pilot evidence. Production is disabled; the proposed [remaining plan](../34-two-player-webrtc/remaining-plan.md) keeps physical-device, capacity, access-control, cost and release gates open.
- [Epic 29](../29-merge-games/STATUS.md) and [Epic 32](../32-crowd-cannon/STATUS.md) provide deterministic game cores and replay-backed online work. The merge-game G4 states vary by title: Tide Tiles and Drop & Fuse are built pending review, Hex Hive is in review, and Merge Trails is implemented pending review.
- [Element Forge core](../../../apps-games/element-forge-core/src/game.ts) uses a seeded, pure 4×4 board and legal directional moves. It already has a solo win condition and replayable arcade core; no co-op mode exists.
- [Crowd Cannon core](../../../apps-games/crowd-cannon-core/src/core.ts) replays seeded battles. Its current limits are 10,800 simulation ticks and 4,000 encoded moves; the arcade codec caps an encoded move string at 20,000 characters.
- The [arcade replay contract](../../../apps-games/arcade-contract/src/replay.ts) and [server registry](../../../packages/api/src/games/arcade/registry.ts) already replay the six arcade games. Epic 37 proposes explicit replay-versioned adapters over these primitives; that versioning work is not implemented yet. The current daily route writes leaderboard data and is never the private live verifier.
- [Epic 35](../35-shared-multiplayer/STATUS.md) is a proposed contract layer only. It defines descriptors, URL parsing and resolver behavior; it does not mint invite/seat credentials or own membership. The owning Epic 33 API or Epic 34 Worker issues and redeems its own claim.

Proposed changes below are new. No co-op match adapter, private live replay-verification route, or cross-game friend-session adapter was found in the inspected code.

## Dependency and scope boundary

| ID | Relationship |
| --- | --- |
| [Epic 33](../33-shared-match-service/STATUS.md) | Source is in origin/main. The API/Postgres owner and relay are used only by Epic 33-authoritative pilots; staging and operational readiness must be proven before rollout. |
| [Epic 34](../34-two-player-webrtc/STATUS.md) · [remaining plan](../34-two-player-webrtc/remaining-plan.md) | The Worker/DO room owner and WebRTC are used only by a deliberately host-authoritative peer pilot. Its remaining work and physical/release gates are proposed; it is not a blanket prerequisite for server-owned pilots. |
| [Epic 35](../35-shared-multiplayer/STATUS.md) | Proposed contracts only. Require the authority inventory, versioned descriptor/resolver and transport/recovery handoff (35.01–35.05, then 35.08) before integration. The declared room owner issues the only room/seat claim. |
| Epic 29 | Per-title dependency for Element Forge and the four arcade puzzle cores. Reuse each title's current core, replay contract and save boundaries. |
| Epic 32 | Per-title dependency for Crowd Cannon deterministic input recording and replay evidence. |
| [Epic 36](../36-qr-friend-invites/STATUS.md) | Sibling plan for QR Chess/Ludo, not a dependency. Do not implement Chess/Ludo adapters or edit its task files here. |
| [Epic 37](../37-competitive-challenges/STATUS.md) | Sibling asynchronous challenge lifecycle, not a live-session dependency. Its proposed WP-01 replayVersion/adapter primitives are a dependency for 38-02/38-03; do not reuse its challenge state or daily leaderboard route. |

Epic 35, Epic 37 WP-01 and every Epic 38 stage remain proposed. Repository source or local test evidence does not establish staging or production readiness.

## Shared pilot contract (proposed for every stage)

- Private invite only, exactly two seats, one active connection per seat, and one game/build/protocol version per room. Existing offline, bot, daily and solo entry points remain available when online is disabled or fails. State authority and membership owner are explicit per pilot; transport never changes either.
- Epic 35 owns shared contract vocabulary, parser and resolver only. Epic 33's owning API or Epic 34's Worker issues and redeems its own room/seat claim and owns membership. Never issue two competing room claims for one session. A Worker seat capability is not an API access token and cannot, by itself, authenticate a replay request to the Arcade API; use its existing API bearer identity or a separately scoped credential issued by the API after owner-authorized validation.
- Apply Epic 34's two-minute invite, two-hour room cap, 30-second reconnect grace, connection-generation replacement, SDP/ICE bounds and any WebRTC limits only to sessions whose membership is owned by its Worker. Epic 33-owned rooms follow their API contract. Keep control frames schema-checked, sequenced and bounded; do not impose a peer-action rate on server-applied moves without a per-game reason.
- WebRTC is optional. Use it only for a host-authoritative pilot when live readiness or coarse progress materially needs a peer data channel and the privacy/device/cost gates pass. It carries no authority and no replay log. Epic 33-authoritative server state uses the existing HTTP command and relay path; do not add a Worker room or WebRTC just to mirror it.
- Measure the relevant path separately: Epic 33 command acknowledgement and relay convergence for server-owned state; Epic 34 channel-open, direct/TURN and recovery for Worker-owned peer sessions. Existing 10-second, 500-ms and 150-ms values are proposed targets only where the matching flow uses that measurement, not results from Epic 38.
- A lost gameplay channel pauses the affected match and clears held input. The room owner validates the resumed generation and produces the recovery snapshot. Expired rooms, incompatible builds or lost authority end as abandoned/no-contest. Never infer a winner from a disconnect. Keep per-seat replay data private; share only the public board or explicitly consented coarse progress.
- Roll each game behind independent default-off owner/API and client flags. On rollback stop new room admission, drain compatible active rooms, then disable only that game. Keep offline mode available and do not roll back across incompatible persisted data.

## Proposed stages

| Stage | Pilot | Dependencies | State |
| --- | --- | --- | --- |
| 38-00 | Owner/authority contract mapping | Epic 35.01–35.05 and 35.08; current Epic 33/34 source audit | proposed |
| 38-01 | Element Forge server-authoritative shared-board co-op | Epic 29 Element Forge core evidence; Epic 33 API contract and staging access; Epic 35 handoff | proposed |
| 38-02 | Crowd Cannon casual same-seed peer run | Epic 32 replay evidence; Epic 34 Worker staging/recovery gates; Epic 35 handoff; Epic 37 WP-01 replay primitives | proposed |
| 38-03 | Arcade casual same-seed races, one title at a time | Epic 29 per-title core/G4 evidence; Epic 34 Worker staging/recovery gates; Epic 35 handoff; Epic 37 WP-01 replay primitives | proposed |

### 38-00 — Map Epic 35 contracts to the owning services

**Rules and authority.** Add only the descriptor/resolver mapping needed by these two-seat pilots. Record one room/membership owner and one authority per game/mode: Epic 33 API/Postgres for server-owned state, or Epic 34 Worker/DO plus a trusted host for casual peer-owned runs. Replay validation of a host-mode run does not make it server-authoritative. Epic 35 does not issue claims or own membership. Do not add a generic mode that silently selects or changes authority.

**Transport and operating bounds.** Route each invite to its declared owner. Epic 33-owned commands/results use its authenticated API and relay; Epic 34-owned peer sessions use its Worker signaling/room path. Use WebRTC only when a peer-owned stage needs live readiness/progress and the measured benefit justifies the added path. Do not share or duplicate membership state between the API and Worker. No new transport, SFU, public queue or five-seat behavior.

**Privacy, recovery, and failure.** The owner-issued room/seat claim authorizes only its owner's room flow. Do not pass an Epic 34 peer claim to the Arcade API as identity; replay requests require an Arcade API bearer or a separately scoped API-issued credential whose authorization is validated with the owner. Bind commands to owner-validated seat, generation and idempotency fields. API/relay/Worker outage pauses or rejects new activity with a visible retry/offline escape. Lost authority expires to abandoned; do not transfer the host role implicitly.

**Affected paths.** Consume the proposed [Epic 35 contract](../35-shared-multiplayer/STATUS.md) and map to the [Epic 33 match API](../../../packages/api/src/games/match/routes.ts), [generic match contract](../../../packages/api/src/games/match/generic-types.ts), [Epic 33 relay](../../../apps/relay/src/index.ts), or the current [Epic 34 online client](../../../apps-games/two-player/src/online/client.ts) and [Duo protocol](../../../packages/duo-protocol/src/index.ts) as selected by the stage. Do not merge Epic 33 and Epic 34 wire protocols or add a new match backend.

**Deliverables and acceptance.** A concise per-mode matrix and fixtures name invite resolver, credential issuer, room/membership owner, game authority, transport, verifier, flags and rollback. Tests prove wrong-owner, expired/replayed claim, stale-generation, oversized, duplicate and incompatible-build requests fail closed; existing Epic 33 and Epic 34 suites remain green.

**Verification.** Re-run only the contract and owner suites touched by implementation: Epic 35 schema/resolver fixtures, Epic 33 match/API, and Epic 34 Worker/protocol. This stage does not create an alternate backend or verifier.

**Gate.** Keep all new game IDs absent from owner and client allowlists. Proceed only after Epic 35's proposed contract is implemented and fixtures pass. Each later stage proves only its own owning service's staging path. Any storage change is additive and separately reviewed; do not store raw replay logs or seat capabilities.

### 38-01 — Element Forge: alternating shared-board co-op

**Rules and authority.** Epic 33 API/Postgres is the sole owner of invite redemption, room membership, seed, accepted moves and result. It pins one server-generated seed and applies the existing Element Forge core. Both seats see the same 4×4 board and alternate one legal UP/RIGHT/DOWN/LEFT move. Use existing spawn, merge, score and catalyst rules; a catalyst still appears every 25th accepted move. Disable solo undo in this mode. First `hasWon` (forge-heart) ends as a shared win; no legal moves before that ends as a shared loss. Do not change solo rules or save migration.

**Transport, limits, and privacy.** The API is the only room and membership issuer; Epic 34 Worker/DO is not used. Each move includes owner-validated seat, expected state version and idempotency key. The API applies `@web-games/element-forge-core` and Epic 33 relay publishes the same public board/version to both seats. One command per active turn, no turn clock in the first pilot, ≤8 KiB command, and proposed p95 accepted move acknowledgement ≤500 ms. There is no hidden board or shared identity; show only a local or consented display label and opaque seat number.

**Reconnect and failure.** On transport loss, pause the match. A returning seat fetches the latest API snapshot and version, then resumes only after both clients acknowledge it. Duplicate commands return the saved response; stale versions are rejected with a snapshot. Follow Epic 33's room expiry/recovery contract; do not inherit Epic 34's 30-second grace unless the API owner adopts it explicitly. Expiry or lost API authority ends abandoned/no-contest; never continue from a client-only board as an official co-op result.

**Affected paths.** [Element Forge app](../../../apps-games/element-forge/src/), [Element Forge core](../../../apps-games/element-forge-core/src/), [its e2e suite](../../../apps-games/element-forge/e2e/), [server arcade registry](../../../packages/api/src/games/arcade/registry.ts), and [generic match routes](../../../packages/api/src/games/match/routes.ts). Add the co-op adapter under the game and API directories; keep current daily submission and cloud-save behavior separate. Do not call the daily leaderboard route.

**Deliverables and acceptance.** Private invite/lobby entry, common seed, versioned alternating moves, shared win/loss, reconnect snapshot, and an isolated browser test with two contexts. Test that each legal move changes both views once, wrong-seat/illegal/stale moves do not apply, catalyst cadence is preserved, the forge-heart ends immediately, and offline solo/undo still behaves as before.

**Commands.** `bun run --filter '@web-games/element-forge*' test`; `bun run --filter '@web-games/element-forge*' typecheck`; `bun run --filter '@web-games/element-forge' e2e`; `(cd packages/api && bun test src/games/match src/games/arcade)`; `bun run typecheck`.

**Rollback and rollout gate.** Disable only `element-forge-coop`, drain compatible API-owned rooms, and leave the existing solo/daily routes intact. Keep staging-only until two-browser and iOS Safari ↔ Android Chrome checks pass, at least 100 valid staging attempts meet the API-path target, and there are zero double-applied moves, state divergence, private-view leaks or offline regressions. Expand only after 24 hours and 100 valid attempts in the current cohort. These are future evidence gates, not current results.

### 38-02 — Crowd Cannon: same-seed parallel live run

**Rules and authority.** This pilot is a casual host-authoritative friend session. Epic 34 Worker/DO owns room admission and the two seat memberships, and issues its own opaque room/seat capabilities plus ephemeral TURN credentials. The trusted host proposes a uint32 seed and the approved `{ mode: "daily" }` options; both seats confirm matching game/build/seed, then run separate copies of the unchanged deterministic core. The seed is game input, not a capability. A participant never controls or mutates the other's battle. Each seat may submit its own replay for private validation; the API receipt proves only that run is valid and finished. The host can still suppress or misstate the casual comparison, so the peer result is not server-settled and earns no leaderboard entry, campaign reward, coin claim or ranked record.

**Replay verification and identity.** Reuse Epic 37's proposed replayVersion, arcade codec, registered Crowd Cannon core and replay helper. Add only a private live-verification route/adapter; never call the daily submit route or write a leaderboard row. Each submission uses the existing Arcade API bearer identity (or a separately scoped API-issued verifier credential after owner-authorized validation); an Epic 34 seat capability alone is never accepted as API identity. Verify the pinned replayVersion, seed/options, finished state, recomputed score/best and the core's 4,000-move/10,800-tick limits; retain the 20,000-character codec cap. Return a private per-seat receipt and discard raw replay data after the short verification/session retention window. Do not have a second replay implementation.

For any future server-verified competitive comparison, change the mode to Epic 33 API-owned membership and outcome: that API issues the only room/seat claim and pins the same seed, approved options and replayVersion for both participants. Do not combine an Epic 33 membership claim with an Epic 34 Worker room claim. This stricter mode is outside the casual host result described above and must be explicitly gated.

**Transport, limits, and privacy.** The host proposes Ready and both seats confirm. Use the Epic 34 WebRTC reliable ordered channel only if live ready/start or coarse opted-in score/phase progress at 1 Hz needs it and staging measurements justify it; limit frames to ≤1 KiB and progress to ≤2 frames/second. Otherwise keep the Worker-owned lobby and let runs/reporting proceed without a peer data channel. Never send input history to the other seat. Apply Epic 34 SDP/ICE bounds only when WebRTC is enabled.

**Latency, reconnect, and failure.** Where WebRTC is enabled, proposed targets are start skew ≤150 ms and progress freshness ≤3 seconds. On background/channel loss, pause the local battle and show the Worker-owned reconnect countdown. Resume with a new connection generation and progress snapshot; do not restart either seed or accept replayed frames. Require each finished replay within five minutes; apply the Epic 34 30-second reconnect grace to the Worker-owned room. Missing/invalid reports produce no verified comparison; never award by disconnect or trust a client score.

**Affected paths.** [Crowd Cannon app](../../../apps-games/crowd-cannon/src/), [existing online report path](../../../apps-games/crowd-cannon/src/online/report.ts), [deterministic core](../../../apps-games/crowd-cannon-core/src/core.ts), [online browser tests](../../../apps-games/crowd-cannon/e2e/online.spec.ts), [Arcade API routes](../../../packages/api/src/games/arcade/routes.ts), and, only for a separately approved server-owned comparison, [Epic 33 match API routes](../../../packages/api/src/games/match/routes.ts). Do not use Epic 33 membership in the Worker-owned casual path or route any private replay through the public daily submit method.

**Deliverables and acceptance.** Same host-proposed seed/options/build is confirmed by both seats; independent runs; private per-seat replay validation; a clearly labeled casual host-displayed score/draw/no-contest summary. A modified replay, invalid move, extra move after finish, unfinished run, claimed score mismatch, unsupported replayVersion or duplicate validation is rejected. No seat capability is forwarded as API bearer identity. Ordinary local campaign and daily paths work with the feature disabled.

**Verification.** Run the Crowd Cannon core/app suites, Epic 34 Worker/protocol tests for the selected room path, Epic 37 arcade-contract replay vectors, and focused Arcade API replay/auth tests. Confirm that daily result counts and leaderboard rows do not change.

**Rollback and rollout gate.** Disable only `crowd-cannon-parallel` in the Worker-owned and client allowlists; do not change daily submit, campaign progress or save data. Require 100 valid staging attempts, 100 valid private replay pairs, zero accepted tampered/unfinished runs, zero mismatch between core replay and receipt, and no new relay-cost alert. Hold each production cohort at least 24 hours/100 valid attempts; stop admission at the approved spend threshold or immediately on a privacy/outcome failure. These thresholds are proposed gates, not current evidence.

### 38-03 — Arcade same-seed races, one title at a time

**Common rules and authority.** Each title starts as a casual host-authoritative friend session: Epic 34 Worker/DO owns room admission and the two seat memberships and issues its own room/seat capability. The host proposes one seed/options value; both seats confirm matching game/build/seed before independent local runs with the existing pure core. Reuse each core's legal moves, end state, score and encoded replay; make no gameplay-rule or save-schema changes. Wait for both seats to finish, then a host may display a casual score/draw/no-contest comparison. A 30-minute game-session timeout, invalid replay, incompatible build or missing seat is no-contest. Each Arcade API receipt proves only that seat's run is valid and finished; the host comparison remains unranked and is not server-settled. The client never sends live move streams to the peer. Keep each game behind its own default-off flag.

**Replay verification and identity.** Reuse Epic 37's proposed replayVersion, arcade codec, per-title registry entry and replay helper; add no second verifier. Each seat sends only its own replay over HTTPS to a private Arcade API verification route using the existing API bearer identity or separately scoped API-issued verifier credential. A Worker seat capability alone is not API identity. The route validates the pinned replayVersion and supplied casual seed/options, each core's decode/replay bounds and the 20,000-character encoded cap. It does not write daily leaderboard rows or a competitive outcome. For any server-verified competitive comparison, Epic 33 API must own membership and outcome, issue the single room/seat claim, and pin the same seed/options/replayVersion for both seats; do not also create an Epic 34 room for that mode.

**Transport, bounds, privacy, and recovery.** WebRTC is optional; use the Epic 34 reliable ordered channel only for ready/start, ≤1 KiB coarse progress at 1 Hz, pause/presence and result-ready when measurements justify the live channel. Otherwise omit the peer data channel. Never send replay or live move streams peer-to-peer. Apply Epic 34's 30-second reconnect grace and two-hour hard expiry only to Worker-owned sessions. A disconnected run remains local; the casual display is no-contest unless both independently verified reports arrive.

| Order | Evidence-based candidate | Existing game evidence and gate |
| --- | --- | --- |
| 1 | Tide Tiles | Directional deterministic core with seed, replay, and a shrinking-board state; its online client exists and G4 is built pending review. First low-latency adapter candidate. |
| 2 | Drop & Fuse | Deterministic queued-drop/fuse core with replay and an existing online daily client; G4 is built pending review. Qualify chain-completion status and encoded log size before staging. |
| 3 | Hex Hive | Deterministic hex-board core and online client; G4 is in review. Qualify board/progress projection and both-seat result comparison. |
| 4 | Merge Trails | Deterministic core, seeded daily-board generator, and online client; G4 is implemented pending review. Qualify generated-board/version compatibility before enabling. |

**Affected paths.** [Tide Tiles app/core](../../../apps-games/tide-tiles/src/) and [Tide core](../../../apps-games/tide-tiles-core/src/core.ts); [Drop & Fuse app/core](../../../apps-games/drop-fuse/src/) and [Drop core](../../../apps-games/drop-fuse-core/src/index.ts); [Hex Hive app/core](../../../apps-games/hex-hive/src/) and [Hex core](../../../apps-games/hex-hive-core/src/index.ts); [Merge Trails app/core](../../../apps-games/merge-trails/src/) and [Merge core](../../../apps-games/merge-trails-core/src/daily-board.ts); shared [arcade contract](../../../apps-games/arcade-contract/src/) and [arcade API test suite](../../../packages/api/src/games/arcade/__tests__/).

**Deliverables and acceptance.** One shared race adapter reusing Epic 37's versioned replay primitives, title-specific registry entries, per-title two-context tests, private API replay verification without leaderboard writes, and individual Worker/API/client flags. For each title, identical seed/options/build/replayVersion produces the same initial state; altered logs, wrong results, unsupported versions, duplicate reports or oversized payloads fail closed. API receipts are scoped to one replay and are not an outcome record. Ship a title only after its existing G4 and core conformance gates pass; failure disables only that game.

**Verification.** For each selected title, run its core/app tests and two-context E2E; run Epic 34 Worker/protocol tests for the selected room path, Epic 37 arcade-contract replay-version vectors, and focused Arcade API replay/auth tests. Confirm daily leaderboard rows stay unchanged.

**Rollback and rollout gate.** Turn off the failing title's Worker and client allowlists independently and drain only its rooms; retain other pilots and each title's offline and ordinary daily flows. Before enabling a title, require 100 valid staging attempts, at least 95% channel-open within 10 seconds where a WebRTC channel is enabled, successful direct/TURN and reconnect cases on the declared device matrix, zero replay divergence, zero private replay exposure and zero offline regressions. Hold each production title cohort for at least 24 hours and 100 valid attempts before advancing. These are proposed gates, not current results.

## Explicitly deferred games and owner decisions

- **Solitaire → asynchronous work only.** [Epic 28](../28-web-solitaire/STATUS.md) already specifies offline-first play with optional online save/daily features. Do not add a realtime room or change its rules in Epic 38. Epic 37's proposed Solitaire adapter is a later, separately gated work package after its six-game V1 and an owner decision; it is not part of this plan.
- **Lantern Loops → owner product decision required.** [Epic 19](../19-web-lantern-loops/STATUS.md) explicitly says no accounts or network calls and builds daily puzzles locally. Do not touch its app or core until the owner approves a product/privacy/hosting change, including whether private co-op is wanted and how daily seed/version parity works.
- **City Drive → owner product decision required.** [Epic 17 decisions](../17-city-drive/00-knowledge-base-and-decisions.md) define v1 with no accounts or network. Its later daily challenge work does not grant multiplayer scope. Do not touch City Drive until the owner approves an online product, privacy, hosting, and authority change.

## Unresolved decisions before implementation

1. Define the Arcade API auth path for per-seat live replay verification. Use its existing bearer identity or an API-issued, separately scoped verifier credential whose issuance is authorized against the room owner. A Worker seat capability alone must never authenticate the API. If the casual guest flow has no valid API identity path, defer its replay receipt instead of adding a second room claim or trusting the peer capability.
2. Confirm Element Forge's shared-win goal and whether a turn timeout is needed; the proposal uses first forge-heart and no turn clock.
3. Keep the casual same-seed comparison host-displayed and unranked. Any server-verified competitive comparison must use API-owned membership and a server-pinned seed, options and replayVersion; no Epic 34 Worker room is created for that mode.
4. Confirm whether private same-seed results are kept only for the room TTL or whether the owner wants any history. Default proposal: discard raw replays after verification; no account-linked history or leaderboard.
5. Confirm direct-peer address disclosure copy and the minimum 2-device matrix before enabling WebRTC; inherit Epic 34's privacy disclosure and relevant device gates.
6. Confirm staging/production origins, service owner, egress/spend threshold and alert recipient before production. No domain, paid service or production switch is assumed.
