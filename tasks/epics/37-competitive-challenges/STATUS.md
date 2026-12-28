# Epic 37 — Private asynchronous competitive challenges

Status: proposed plan only. Depends on Epic 35's shared capability, authority, invite, transport, and observability contracts, plus the Epic 33 service baseline where shared identity/authority rules apply. This is an asynchronous, HTTP-submitted replay feature. Epic 38 owns co-op and realtime play; this epic adds no sockets, live rooms, WebRTC, or client-authoritative scores.

## Goal and scope

Let one authenticated player create a private challenge for a friend. The server chooses and pins one seed, approved options, and a rules/replay version. Both participants play the same deterministic board independently. A client may queue its move log locally while offline, but the result stays provisional until the server receives and verifies it online before the challenge deadline; a local timestamp does not satisfy the deadline. The server stores only recomputed results and compares the two verified runs. The six current arcade games are V1 targets, each gated and enabled independently. This does not publish to a global leaderboard or expose results to nonparticipants.

Epic 35 defines the invite envelope and resolver dispatch. The arcade API issues and redeems its own challenge claim, stores its digest, and owns challenge membership and result authority in the API/Postgres. Realtime status notifications are not required; clients refresh over HTTP. Reuse the current arcade auth and identity model, not match seats or WebRTC.

## Repository evidence: exists, missing, unknown

| Evidence | Exists | Missing or unknown |
| --- | --- | --- |
| [Arcade online architecture](../../../docs-internal/architecture/arcade-online.md), [contract](../../../apps-games/arcade-contract/src/core.ts), [codec](../../../apps-games/arcade-contract/src/codec.ts), [seed derivation](../../../apps-games/arcade-contract/src/seed.ts), and [replay helper](../../../apps-games/arcade-contract/src/replay.ts) | Pure deterministic `GameCore`: no `Date`/`Math.random`, state and moves are JSON, random draws come from a uint32 seed, and daily seed is FNV-1a over `gameId:daily:date`. Encoded move strings cap at 20,000 characters; shared replay cap is 20,000 moves; replay returns server-computable score/best/move count. | There is no challenge envelope or `replayVersion`. `saveVersion` describes save migration and must not be used as a game-rules version. |
| [Six-game arcade registry](../../../packages/api/src/games/arcade/registry.ts), [daily replay route](../../../packages/api/src/games/arcade/daily.ts), [API routes](../../../packages/api/src/games/arcade/routes.ts), and [daily tests](../../../packages/api/src/games/arcade/__tests__/daily.test.ts) | Registry ids are exactly `tide-tiles`, `hex-hive`, `drop-fuse`, `merge-trails`, `element-forge`, `crowd-cannon`. Daily submission derives seed/options server-side, requires a finished replay for all six, and applies minimum score 1 to Crowd Cannon. Existing leaderboard order is score descending, moves ascending, then creation time and uid. | No create, accept, private result, submit, expiry, or challenge rate-limit routes exist. Existing daily replay limiter is process-local (12 per player/game/minute), so it is not a fleet-wide abuse boundary. Each challenge adapter still needs its own replay, privacy, load and release evidence. |
| [Arcade schema](../../../packages/db/src/schema-arcade.ts) and [account deletion](../../../packages/api/src/games/arcade/account.ts) | Profile, save, daily result, unique per-player/day result, and idempotent data deletion exist. | No challenge tables or deletion rules for shared challenge data exist. Latest checked-in migration is 0020; recheck the migration journal when implementation starts and choose the next free number. |
| [Crowd Cannon core](../../../apps-games/crowd-cannon-core/src/core.ts), [move bounds](../../../apps-games/crowd-cannon-core/src/constants.ts), and [server tests](../../../packages/api/src/games/arcade/__tests__/crowd-cannon.test.ts) | Explicit integer/Q8 simulation, 60 Hz simulation ticks, replay from compact input segments, `MAX_MOVES = 4000`, finished/won score, and existing server replay verification. | Replay cost on the production API runtime at challenge input caps must be measured; determinism tests do not establish server CPU budget. |
| [Solitaire replay](../../../apps-games/solitaire-core/src/replay.ts), [Solitaire deal/options](../../../apps-games/solitaire-core/src/types.ts), and [daily generator](../../../apps-games/solitaire-core/src/daily.ts) | Solitaire has deterministic `DealSpec`, variants/options, seed-based replay, and a certified daily generator. | Solitaire does not implement `@web-games/arcade-contract` `GameCore`; its replay result and variant/options key need a separate adapter. It is not in the six-game V1 registry. |

## Proposed contracts and lifecycle

- A server-side challenge adapter is selected by allowlisted game id. V1 freezes that core's `dailyOptions` as the challenge options; clients cannot choose arbitrary options or seed. The API generates a cryptographically random uint32 seed, then persists it. The seed is reproducible public game data after invitation, never an authorization secret.
- Epic 35 defines the versioned HTTPS invite envelope and high-entropy opaque claim in the URL fragment. The arcade owner stores only a claim digest with the challenge, redeems it once, and owns participant admission; there is no central invite table or second authority. Clients strip the fragment from address/history before navigation or analytics and submit the claim to the arcade API only for explicit accept.
- Add explicit integer `replayVersion` per game adapter and a server registry keyed by `(gameId, replayVersion)`. Keep old replay handlers available through the maximum challenge lifetime. Never infer replay compatibility from `saveVersion`, package semver, or the currently deployed core. If an old handler cannot be retained, expire affected challenges with an explicit unavailable result rather than replaying under changed rules.
- Lifecycle: `open` (creator joined; waiting for the one invitee), `active` (invitee accepted; one or both may submit), `completed` (both accepted submissions and result decided), `cancelled` (creator cancels before any submission), `expired` (seven days after creation). Reads and writes perform lazy expiry; a daily cleanup removes terminal challenge payloads after 30 days. Epic 35's invite expires no later than its challenge.
- A submission is `{ moves, idempotencyKey }`. The server loads pinned seed/options/version, decodes within encoded and per-core move limits, requires a valid finished replay, applies the same `dailyMinScore` rule as the game registry, and stores the replay-derived score/best/move count. There is no trusted client score field.
- Retry contract: same participant, idempotency key, and payload hash returns the original accepted response. Same key with different bytes returns 409. After acceptance, identical moves return the stored result; a different run returns 409 `submission_already_accepted`. Only one official result per participant is allowed.
- Compare score descending, then fewer moves. If both values are equal, outcome is a draw; submission time and uid never break a competitive tie. Crowd Cannon's daily minimum score means a lost/zero-score battle is refused, not accepted as a draw.
- Private reads require creator or accepted participant identity. Never send Firebase uids, invite capabilities, or a participant's encoded moves to the other player. The status view may expose both recomputed result tuples and winner only after both submissions.
- Initial limits: one invitee/two total participants; 10 active challenges per creator per game; 20 creates per uid/game/day; 12 replay submissions per uid/game/minute using a fleet-wide limiter; max encoded moves 20,000 chars and 20,000 decoded moves, further restricted by each core; cap request body at the existing arcade 256 KiB envelope. The current daily limiter is process-local and cannot enforce the challenge submission budget across serverless instances. Reuse an existing shared limiter only if its fleet-wide behavior is proven; otherwise add a small arcade-scoped durable budget in the additive migration. Add concurrency and replay CPU budgets from measured production-runtime tests before enabling a game.
- Deletion: deleting one game's arcade data deletes every challenge created by or joined by that uid for that game, including both participants' private replay payloads, and revokes the associated Epic 35 invite. Deleting all arcade data applies across games. The counterpart sees only “challenge unavailable”; no deleted identity or result is retained. Include challenge ownership in `hasAnyData` and preserve existing linked-provider deletion semantics.

## Work packages

### WP-01 — Add replay-versioned challenge adapters

Depends on: Epic 35 capability manifest and Epic 37 contract agreement.

Paths: `apps-games/arcade-contract/src/core.ts`, new `apps-games/arcade-contract/src/challenge.ts`, exports/tests, `packages/api/src/games/arcade/registry.ts`, and six game core packages. Keep `replayVersion` independent from each core's `saveVersion`.

Acceptance/tests: each target registry entry provides its explicit replay version, allowlisted challenge options, max move count, finish/min-score policy, and deterministic replay function before that game can be enabled. Golden vectors for each game assert same seed/options/moves gives the same replay result; unsupported versions/options fail closed. Add repeated-run and malformed/unfinished/after-end tests. Crowd Cannon vectors include win/loss, tick cap, champion/swap inputs, and its 4,000-move bound.

Commands: `bun run --filter @web-games/arcade-contract test`; `bun run web-games:test`; `bun run web-games:typecheck`.

### WP-02 — Add additive schema and transactional challenge store

Depends on: WP-01. Recheck the migration journal at implementation time and use the next free additive migration; Epic 36 has no challenge-schema dependency.

Paths: new `packages/db/src/schema-arcade-challenge.ts`, `packages/db/src/schema.ts`, migration journal/snapshot and the next free additive migration after 0020; `packages/api/src/games/arcade/store.ts`, `drizzle-store.ts`, `memory-store.ts`, and store contract tests.

Acceptance/tests: challenge row pins id/game/creator/unique opaque-claim digest/replay version/uint32 seed/options/status/expiry/timestamps. Entry row is unique on `(challenge_id, uid)`, stores accepted move log/hash and server result, and cascades with challenge deletion. Constraints enforce state, two-participant limit, valid bounds, and one result per participant. If no proven fleet-wide limiter exists, a durable budget table/transaction enforces per-user create and replay limits across instances. Transactions cover concurrent create caps, one-use claim redemption, accept races, duplicate/replayed submissions, completion, cancellation, expiry, and deletion. PostgreSQL contract runs against a throwaway database starting from migration 0020 plus the new migration; never use a shared database.

Commands: `cd packages/db && bun run db:generate`; `cd packages/api && ARCADE_TEST_DATABASE_URL=<throwaway-local-postgres-url> bunx vitest run src/games/arcade`.

### WP-03 — Define typed HTTP contracts and private challenge routes

Depends on: WP-01, WP-02, and the Epic 35 resolver contract plus the arcade API's owner-managed challenge invite flow.

Paths: `apps-games/arcade-contract/src/api.ts`, `apps-games/arcade-online/src/api.ts`, route/client tests, `packages/api/src/games/arcade/routes.ts`, and new focused `challenge-*.ts` modules under `packages/api/src/games/arcade/`.

Acceptance/tests: add authenticated create, accept, participant-only get, submit, and creator cancel routes under `/api/games/arcade/:gameId/challenges`. Create returns pinned public challenge metadata plus an Epic 35-format HTTPS URL/fragment claim issued by the arcade API. The shared resolver dispatches the claim to that API; accept verifies the owner-held digest once, enforces one invitee and expiry, then invalidates the claim. GET hides uid and move logs. Error contract distinguishes unknown/disabled game, invalid/reused invite, not a participant, expired, invalid replay, incompatible version, rate limit, and retry conflict. Multi-instance rate limits and DB caps are tested; the arcade work package owns its durable limiter unless Epic 35 separately supplies a proven shared limiter.

Command: `cd packages/api && bunx vitest run src/games/arcade`.

### WP-04 — Replay submissions and settle the private result

Depends on: WP-03.

Paths: `packages/api/src/games/arcade/` challenge replay/settlement modules, `packages/api/src/games/arcade/__tests__/` one test file per game plus route/retry tests, and `packages/db` store contract tests.

Acceptance/tests: server ignores extra claimed scores, rejects malformed/oversize logs and unfinished games, enforces version pinning, and stores only recomputed values. Test identical submissions from both participants, exact retry after simulated lost response, same-key/different-payload, different-run-after-accept, concurrent submits, draw, fewer-moves tiebreak, and Crowd Cannon zero-score refusal. Measure each game's replay p50/p95 and worst allowed input on the production-compatible runtime; do not enable a game whose bounded replay breaches the agreed request budget.

Commands: `cd packages/api && bunx vitest run src/games/arcade`; `bun run --filter @web-games/crowd-cannon-core test`; `bun run --filter @web-games/tide-tiles-core test`.

### WP-05 — Add account deletion, expiry cleanup and client UX

Depends on: WP-02–WP-04 and Epic 35 invite revocation/observability.

Paths: `packages/api/src/games/arcade/account.ts`, `drizzle-store.ts`, `memory-store.ts`, account/cleanup tests, `apps-games/arcade-online/src/`, and first-client UI under `apps-games/crowd-cannon/`.

Acceptance/tests: account deletion erases creator and participant challenge data and owner-held claim digest in one scoped transaction, invalidating the claim without a central invite record, and does not erase unrelated games; idempotent retry works if identity-provider deletion fails. Lazy expiry prevents accept/submit after seven days; cleanup removes terminal payloads after 30 days. Client can create/share/accept, play offline, queue a provisional submission, and retry it online; the server must receive and verify it before expiry. Show waiting/result/draw/expired/unavailable states with no live socket. Test no private result leaks to an outsider and no route exposes uids or encoded moves.

Commands: `cd packages/api && bunx vitest run src/games/arcade`; `bun run --filter @web-games/crowd-cannon test && bun run --filter @web-games/crowd-cannon typecheck`.

### WP-06 — Roll out one deterministic adapter at a time

Depends on: WP-01–WP-05, migration owner gate, and Epic 35 feature flags/telemetry.

Paths: `packages/api/src/games/arcade/registry.ts`, capability/flag wiring, `apps-games/arcade-online/`, per-game replay vectors/tests, and `docs-internal/architecture/arcade-online.md` plus the game docs.

Acceptance/tests: flags default off. Crowd Cannon, Tide Tiles, Hex Hive, Drop Fuse, Merge Trails, and Element Forge are independent targets, not a single all-six launch gate. Enable each only after its own replay budget and score gates pass, with known seed vectors, verified finish/score behavior, a same-seed two-client run, retry/expiry/account-deletion coverage, and zero incompatible-version submissions for that game. Disable creation on rollback while allowing already-open pinned versions to finish until expiry; retain old verifiers for seven days.

Commands: `bun run web-games:test`; `bun run web-games:typecheck`; `cd packages/api && bunx vitest run src/games/arcade`; local PostgreSQL store suite with `ARCADE_TEST_DATABASE_URL`.

### WP-07 — Solitaire adapter proposal after V1

Depends on: WP-06 and a separate owner decision; not part of the six-game launch gate.

Paths: `apps-games/solitaire-core/src/replay.ts`, `types.ts`, `daily.ts`, a new adapter under `packages/api/src/games/arcade/solitaire/`, and Solitaire contract/client tests. Do not add Solitaire to `defaultArcadeRegistry` by pretending it implements `GameCore`.

Acceptance/tests: adapter explicitly pins variant/options key, seed and replay version, normalizes Solitaire's `{ ok, score, won }` result to the challenge outcome, applies move and request limits, and defines win/tie rules per variant. Cover Klondike draw-1/draw-3, Spider 1/2/4 suits, FreeCell, invalid options and old-version replay. Keep it disabled until variant-specific determinism and runtime gates pass.

Command: `bun run --filter @web-games/solitaire-core test && bun run --filter @web-games/solitaire-core typecheck`; API adapter tests remain under `packages/api/src/games/arcade`.

## Rollout and rollback

Apply the additive migration only to a local/CI database during implementation. Production migration and deployment are separate owner gates. Keep flags off by default. Stage Crowd Cannon first, then Tide Tiles, then the remaining four individually. On rollback, disable new creation and invite redemption for the affected game, keep read/submit paths for existing challenges and pinned verifiers until expiry, and retain schema/data for safe retries. Never drop tables as rollback.

## Open decisions and gates

1. Epic 35 must finalize fragment parsing/removal, capability claim entropy and one-use redemption, owner-held claim digest/revocation, per-game feature flags, and privacy-safe observability fields before route implementation. Epic 37 owns a durable arcade rate budget unless Epic 35 separately supplies a proven shared limiter.
2. Confirm challenge expiry/retention defaults (proposed seven days / 30 days) and the score-then-fewer-moves tiebreak with the product owner.
3. Agree the server replay CPU budget after measuring all six cores in the deployment runtime, especially Crowd Cannon under its permitted input cap.
4. Recheck the migration journal when implementation starts; 0021 is only the next number visible in this checkout, not a reservation. The challenge schema does not depend on Epic 36.
5. Decide separately whether Solitaire enters a later release and which variants participate; its daily generator and replay adapter must remain separate from the six-core generic contract until then.
