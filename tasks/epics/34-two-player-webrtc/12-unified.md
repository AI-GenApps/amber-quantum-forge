# Phase 12 · Unified multiplayer

Phase 12 extends Epic 34 after its party pilot. It does not renumber the separate contracts in Epic 35 or the proposed work in 36–38. The production origin stays w3games-two-player.apis.workers.dev. Staging and normal offline packages remain separate.

## Release A

- [x] 12.01–02 · Define catalog capabilities, optional initial game and validated room messages.
- [x] 12.03 · Move room lifetime to the app. Keep one connection across games.
- [x] 12.04–06 · Add the phone selector, editable local identity, invitation sharing, camera and link joining and roster. No login.
- [x] 12.07–09 · Filter by common support and player count, retain favourites, search and categories. Support all nine adapters, shared choice, readiness, countdown, match controls and rematches.
- [x] 12.10–11 · Isolate room standings, recent results and streaks. Pause on disconnect, recover a guest tab and retain the host's session.
- [x] 12.14 · Extend consented analytics with strictly bounded room events and no identity or gameplay payloads.
- [x] 12.15 · Exercise local, QR, switch, scoring, recovery, privacy, direct and relay paths. Record hosted and device gaps separately.

## Following releases

Release B (12.12–13) qualifies Snakes and Ladders for 2–5 people. One QR admits multiple guests with capacity, expiry, waiting seats, suggestions and host removal. Keep unqualified modes hidden.

[Release C](../39-private-games/STATUS.md) adds six private games with server authority. [Release D](../40-catalog-expansion/STATUS.md) adds eight public turn games. See the [hosted checks](13-navigation.md#hosted-checks) for current deployment evidence.

## Release A behavior and verification

The app holds a room independently of the selected adapter. A host may create with a null game or use the existing game shortcut. Both peers negotiate their common allowlist. Only host selections advance the game generation. A guest suggestion carries a game slug and cannot select or launch a game. The two-seat flow is independent of the experimental larger-room service.

The game has no existing named local player record. One new local profile stores a short display name, avatar and colour. Peers exchange it over WebRTC. The host supplies standings on reconnect, including five recent results. The guest seat credential stays in session storage until leave, failure or tab closure and is checked for expiry on reload. Host refresh cannot recover the host-owned match. Close or refresh both tabs and create a fresh invitation after a protocol upgrade. Version duo-1.3 requires a matching app and Worker.

For local verification in apps-games/two-player run `bun run build:pilot` followed by `bun run e2e:pilot`. The scanner test reads a generated invitation via a simulated camera stream and checks that tracks stop. For a relay-only test use a disposable loopback TURN server at 127.0.0.1 UDP 13478 with username duo and an ephemeral password in RELAY_SECRET. Restrict relay peers to loopback. Run `bun run e2e:pilot relay.spec.ts`. Only the local ICE response is replaced. Both browser connections require the relay path.

Physical iOS and Android scans, mobile network handoffs, hosted TURN and live analytics ingestion still need qualification for this release. The prior production evidence covers the previous build.

Local verification passed 1,521 app tests, 13 Worker tests, four protocol tests, 20 offline browser checks, two Tic Tac Toe friend and bot checks, and 18 two-phone browser checks covering all nine games. A separate forced local TURN check passed. Repository checks and typechecking passed with existing lint warnings. The full offline catalog browser suite was not run.

An intermittent refresh left the host waiting for a guest. During recovery the host now retries negotiation every eight seconds within the original 30-second limit. The browser test drops initial offers on refresh and verifies that the board resumes and the room can switch games. A repeated simulated scanner run also timed out once awaiting the catalog. The normal suite passed on rerun. Check this flow on real devices before rollout.

The production build passed four local room and analytics checks with PostHog requests intercepted. The isolated party build passed four tests for two through five seats. Production keeps that pilot disabled.

## Release B · Multiple Phones

- [x] 12.12 · Add a shared room with up to five seats. Offer all ten games to two people and only Snakes and Ladders to three through five. Use one reusable invitation, host approval, a waiting list, lock, rotation and removal. Preserve the two-seat Quick pair shortcut.
- [x] 12.13 · Reuse the two-player adapters over the same peer links. Add suggestions, host selection, profile and score sharing, rematches, guest reload, opt-in counts and CI deployment on the existing origin.

The host owns the board. The Worker checks seat, phase, revision and game eligibility. Each guest talks only to the host. A guest waiting for the next game has no board or relay access. New requests require a valid two-minute code. Requests already waiting can outlast the code until the host decides, locks or rotates it, the room fills, or the two-hour room ends. Removing someone locks the invitation. A guest can restore a reserved seat for 30 seconds. A host reload or loss of the host signaling connection ends the room. Scores stay in memory and profiles travel over WebRTC.

Tests cover single-code play, winner agreement, scores and rematches with two through five Chromium contexts, guest recovery during Snakes and Ladders and Tic Tac Toe, all nine pair adapters, switching, waiting and removal. Local forced TURN covered the four group sizes. Physical iOS and Android scans, mobile handoffs, live analytics ingestion and sustained relay capacity remain field checks.

Production and staging use separate Party namespaces with the additive v2-party migration. Pushes to main publish production through GitHub Actions. Staging remains manual. To turn off group creation, disable VITE_DUO_PARTY in the build and unset PARTY_GAME in the affected environment. Preserve the migration and binding. Quick pair continues to use the original Room service.

## Web room follow-up

- Keep the paired board or roster available during recovery. Stop input while the board is stale. Use a floating status with reduced motion support. Preserve exit and scores, offer a fresh host invitation after timeout and keep initial invite errors separate.
- Use the selected theme's body and display fonts in the room creator, including profile and invitation inputs.
- Offer Play with friends from all 14 server-managed game cards. Keep the requested game within reach after approval. Allow extra Poker players to join before the host chooses the game. Keep Quick pair and Snakes and Ladders on their existing paths.
- Regression checks live in the pair and group browser suites. Run the five-theme room check with THEME_ROOMS=1 and DUO_PARTY_TEST=1 against the themes build. Physical checks are deferred to the [attached-iPhone task](../42-two-player-mobile/iphone-device-qa.md).

## 17 · Room connection audit, 29 December 2026

The room roster reports the server connection. Previously every game also waited for three WebRTC channels and room messages queued behind relay credentials and negotiation. A stalled offer reproduced the disabled Connecting button on Chess.

- [x] Use the live room socket and online seats for readiness and start acknowledgements on all 14 server-managed games. Keep genuine room disconnects and the server's ready checks in force.
- [x] Prepare peer connections independently. Try a direct connection if relay credentials fail. Keep a failed peer connection from pausing a server-managed game. Bound retries and suggest alternatives for games that require a peer connection.
- [x] Verify stalled negotiation, missing WebRTC, failed credential requests, Chess moves before and after reload, all 89 peer game starts, and forced local TURN play. Automated Chromium tests cannot establish the exact failure on a specific phone. Physical network checks remain deferred.
