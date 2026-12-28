# Epic 36 — QR friend invites for Chess and Ludo

Status: proposed plan only. Start after Epic 35 defines the shared invite capability and canonical link/resolver contract, and after Epic 33's server-authoritative room/API contracts are available to the implementation branch. QR issue, resolution and join use the HTTP API even when the realtime relay is disabled; relay provisioning is a separate rollout gate. No new match authority, identity system, or realtime transport is in scope.

## Goal and boundaries

Let one player invite a friend to an existing private Chess or Ludo room by QR, copy, or share sheet. A scan opens the installed app when the platform verifies the HTTPS association; otherwise it opens a useful HTTPS fallback with the code and install/open instructions. The existing API creates, expires, joins, and authorizes rooms. Commands remain HTTP requests to the authoritative API; Epic 33's relay only fans out committed state. QR and fallback flows remain usable through HTTP with the relay off. This epic does not add WebRTC, peer-authoritative state, public matchmaking, or a new room lifecycle.

Use the Epic 35 shared invite format, resolver dispatch, capability checks, URL contract, and privacy-safe event hooks. Chess/Ludo owning APIs issue and redeem their own claims and remain authoritative for room membership and expiry. Do not copy claim handling, code validation, expiry authority, or transport policy into either game client.

## Repository evidence and audit

| Evidence | Exists | Missing or unknown |
| --- | --- | --- |
| [Epic 35 proposed contract](../35-shared-multiplayer/STATUS.md) | Defines a versioned capability envelope, HTTPS launch URL with a high-entropy claim in the fragment, owner-resolved redemption, fragment removal, and no central invite database. | Proposed only; wire shape and compatibility fixtures still need approval/implementation. |
| [Epic 33 status](../33-shared-match-service/STATUS.md) and [match-service architecture](../../../docs-internal/architecture/match-service.md) | Postgres is authoritative; Ludo and Chess have adapters, private rooms, HTTP commands and relay fan-out in origin/main. | The Epic 33 status file retains older stacked-PR wording. Hosted relay provisioning, staging readiness and physical-device QA remain rollout gates, not prerequisites for QR or HTTP fallback. |
| [Chess online architecture](../../../docs-internal/architecture/chess-online.md), [Chess room links](../../../apps-games/chess/src/online/lobby.ts), and [Chess link reader](../../../apps-games/chess/src/online/deeplink.ts) | Chess room codes are six characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. API join is `POST /rooms/:code/join`; generated web invites use `?room=CODE`; the browser reader only reads that query. | Public `/join/...` handling and the shared canonical route are not wired through the producer and consumer together. API join path and share URL path must remain distinct and explicit. |
| [Ludo room plan](../../../docs-internal/gaming/ludo-flutter-plan.md), [Ludo parser](../../../apps-native/games/ludo/lib/src/net/ludo_deep_link.dart), and [Ludo lobby](../../../apps-native/games/ludo/lib/src/screens/home_lobby_screen.dart) | The six-character room code is shared as `w3dev-ludo://room/<code>`; cold and warm links route into the Join UI. Android and iOS register the custom scheme. | There is no HTTPS fallback or verified App Link / Universal Link association. The scheme opens the app only when installed and registered. |
| [Ludo release checklist](../../../docs-internal/gaming/ludo-release-checklist.md) | Existing manual-code, invalid/expired-room, and two-device checks are specified. | Public origin ownership, Android signing fingerprints, Apple Team ID, and domain association hosting are not confirmed here. |

## Shared invite and compatibility contract

- Proposed canonical public form: `https://<Epic-35-configured-origin>/join/<game>#<opaque-claim>`. Epic 35 owns origin configuration, envelope, parser and resolver contract; Epic 36 wires the Chess/Ludo routes to their owning APIs and builds fallback pages. Each game owner issues and redeems its claim and owns membership state; do not add a central invite database or bake a guessed production host into a client.
- Render the canonical HTTPS URL, including its high-entropy opaque claim fragment, as the QR payload and use the same URL for copy/share. Keep the six-character room code visible and manually enterable. Never put an API token, Firebase token, uid, relay token, or room code in a newly generated invite URL.
- Parse the fragment in memory, remove it from browser history/address before analytics or navigation, redact it from logs/referrers, and send it only to the owning Chess/Ludo API over HTTPS for explicit resolution/redemption. A preview or chat crawler must not redeem the claim.
- Chess accepts the canonical route and the existing `/?room=CODE` links. Ludo accepts the canonical HTTPS route plus `w3dev-ludo://room/<code>` for compatibility. New shares use HTTPS only.
- Preserve the old forms for at least 90 days and one mobile release, whichever is longer. Remove compatibility only in a later explicitly tracked change after usage and store-version checks.
- The HTTPS fallback validates the route shape, shows game, code, and server-derived expiry/error state, and offers Open App / install / copy-code actions. It must not join a room merely because a link was fetched or previewed by a chat crawler.
- Room creation, claim, room expiry, seat count, self-join rejection, and match start stay server-authoritative. Chess retains its existing 15-minute room TTL; Ludo retains its configured room TTL (24-hour default). Display server `expiresAt`; do not extend expiry in the client.

## Work packages

### WP-01 — Freeze the cross-platform invite contract

Depends on: Epic 35 invite/resolver contract; Epic 33 Chess and Ludo HTTP room APIs. Relay provisioning is not required for QR resolution or fallback.

Paths: Epic 35's proposed `packages/multiplayer-contract/`, `packages/api/src/games/chess/`, `packages/api/src/games/ludo/`, `apps-games/chess/src/online/`, and `apps-native/games/ludo/lib/src/net/`.

Acceptance/tests: document canonical path and fragment parsing, opaque-claim shape/redaction, exact legacy code alphabets, normalization, query/path precedence, allowed origins, expiry behavior, and typed errors. Shared vectors cover missing/repeated fragments, lower-case legacy codes, extra path segments, encoded separators, unknown game, malformed codes, and legacy forms. Tests prove previews do not claim rooms and unauthenticated callers cannot join.

Command: `bun run --filter @repo/match-core test` and `cd packages/api && bunx vitest run src/games/chess src/games/ludo`.

### WP-02 — Wire Chess canonical routes and legacy query links

Depends on: WP-01.

Paths: `apps-games/chess/src/online/deeplink.ts`, `lobby.ts`, `screens/LobbyScreen.tsx`, route boot handling under `apps-games/chess/src/app/`, plus `apps-games/chess/test/online/`.

Acceptance/tests: share sheet and QR use the Epic 35 canonical HTTPS URL with an opaque fragment; route opening strips and retains the claim only in memory until explicit owner API redemption. The current `/?room=CODE` form and the `/join/chess/<CODE>` code-path alias remain accepted for compatibility. Clear invite URL state without losing unrelated query/hash values. Reject invalid route shape without making an API call. Test host creation, fragment redaction, both code forms, malformed paths, reload/back behavior, expired/cancelled room, and manual code fallback.

Command: `bun run --filter @web-games/chess test && bun run --filter @web-games/chess typecheck && bun run --filter @web-games/chess e2e`.

### WP-03 — Give Ludo an HTTPS fallback and association handling

Depends on: WP-01 and confirmed public origin plus release identifiers from the owner/Epic 35.

Paths: `apps-native/games/ludo/lib/src/net/ludo_deep_link.dart`, `ludo_deep_link_bootstrap.dart`, `ludo_deep_link_router.dart`, `screens/home_lobby_screen.dart`, `android/app/src/main/AndroidManifest.xml`, `ios/Runner/Runner.entitlements`, and the Epic 35-hosted AASA / `assetlinks.json` artifacts.

Acceptance/tests: new shares use the canonical HTTPS URL and opaque claim; the native app routes HTTPS claims and legacy custom-scheme codes on cold and warm starts. Nonmatching hosts, malformed paths, repeated deliveries, and malformed legacy codes are ignored safely. Android intent filters use verified HTTPS hosts and release fingerprints; iOS associated domains match the same host and AASA app identifier. If verification or app installation is absent, the HTTPS fallback gives Open/install/reopen and manual-code actions without redeeming on page preview.

Command: `cd apps-native/games/ludo && flutter test test/net/ludo_deep_link_test.dart test/net/ludo_deep_link_bootstrap_test.dart test/net/ludo_deep_link_router_test.dart test/screens/home_lobby_deep_link_test.dart && flutter analyze`.

### WP-04 — Add QR display, copy and share affordances

Depends on: WP-02 and WP-03.

Paths: Chess private-room lobby and its focused UI tests; Ludo room waiting UI and focused widget tests. Add a QR dependency only after checking the repo's package policy, license, and bundle budget; keep platform-independent link generation in the shared contract.

Acceptance/tests: QR decodes byte-for-byte to the canonical HTTPS URL including the opaque fragment; code remains visible and copyable as a separate fallback; share action sends the same URL; QR and share affordances disappear or become a clear retry state when room creation fails or the room expires. A scanner preview never consumes the invite. Test fragment stripping after explicit open, accessibility label, contrast/quiet zone, narrow phone layout, and code-only fallback.

Command: `bun run --filter @web-games/chess test`; `cd apps-native/games/ludo && flutter test test/screens/online_flow_test.dart test/screens/home_lobby_screen_test.dart`.

### WP-05 — Association, abuse, device matrix and staged release

Depends on: WP-02–WP-04 and Epic 35 observability/kill-switch contract.

Paths: `apps-games/chess/test/online/`, `apps-native/games/ludo/test/net/`, `apps-native/games/ludo/test/screens/`, existing game release checklists, and the Epic 35 fallback/association configuration.

Acceptance/tests: server-side limits cover create, lookup, and join; concurrent joins never overfill a room; invalid, cancelled, expired, self-join, replayed, and cross-game codes return typed errors. Confirm QR resolution and join through the HTTP API with realtime relay disabled; test relay fan-out separately if provisioned. Logs and metrics never include raw invite URLs, codes, tokens, or uids. Staging physical matrix: iOS camera with app installed/uninstalled, Android camera with app installed/uninstalled, each cold/warm, both games, and legacy links; record verified-association result separately from browser fallback. No production rollout until origin association files and platform identifiers are proven on devices.

Commands: `bun run --filter @repo/api test`; `bun run --filter @web-games/chess e2e`; `cd apps-native/games/ludo && flutter test`.

## Rollout and rollback

Stage behind per-game Epic 35 capability flags. First enable only the HTTPS fallback and QR in staging, then verify platform associations, then enable Chess, then Ludo after physical-device checks. Roll back by disabling new-link generation and returning to visible codes/manual entry; continue accepting legacy Chess query and Ludo scheme links and let already-created rooms follow their original server expiry. No database rollback or state migration is expected.

## Open decisions and gates

1. Owner/Epic 35 must supply the public origin, canonical route owner, AASA hosting and Apple Team ID, Android release package/signing fingerprints, and staging/production association ownership.
2. Confirm whether the canonical route serves on one common invite host or game-specific hosts. Client code must follow Epic 35's answer.
3. Confirm approved QR library or existing platform implementation after license and bundle review.
4. The Epic 33 status file retains older wording that its nine stacked PRs are in review; current source is present in origin/main. Do not claim deployed service readiness until owner provisioning, staging checks and device QA are complete. QR and HTTP fallback do not wait on a provisioned relay; live relay evidence is reported separately.
