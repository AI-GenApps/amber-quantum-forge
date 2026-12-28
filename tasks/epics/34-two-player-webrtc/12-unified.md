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

Release C belongs to a separate private-games epic with trusted server authority and private projections before Poker. Release D expands the catalog adapter by adapter after privacy and device checks.

## Release A behavior and verification

The app holds a room independently of the selected adapter. A host may create with a null game or use the existing game shortcut. Both peers negotiate their common allowlist. Only host selections advance the game generation. A guest suggestion carries a game slug and cannot select or launch a game. The two-seat flow is independent of the experimental larger-room service.

The game has no existing named local player record. One new local profile stores a short display name, avatar and colour. Peers exchange it over WebRTC. The host supplies standings on reconnect, including five recent results. The guest seat credential stays in session storage until leave, failure or tab closure and is checked for expiry on reload. Host refresh cannot recover the host-owned match. Close or refresh both tabs and create a fresh invitation after a protocol upgrade. Version duo-1.3 requires a matching app and Worker.

For local verification in apps-games/two-player run `bun run build:pilot` followed by `bun run e2e:pilot`. The scanner test reads a generated invitation via a simulated camera stream and checks that tracks stop. For a relay-only test use a disposable loopback TURN server at 127.0.0.1 UDP 13478 with username duo and an ephemeral password in RELAY_SECRET. Restrict relay peers to loopback. Run `bun run e2e:pilot relay.spec.ts`. Only the local ICE response is replaced. Both browser connections require the relay path.

Physical iOS and Android scans, mobile network handoffs, hosted TURN and live analytics ingestion still need qualification for this release. The prior production evidence covers the previous build.

Local verification passed 1,521 app tests, 13 Worker tests, four protocol tests, 20 offline browser checks, two Tic Tac Toe friend and bot checks, and 18 two-phone browser checks covering all nine games. A separate forced local TURN check passed. Repository checks and typechecking passed with existing lint warnings. The full offline catalog browser suite was not run.

An intermittent refresh left the host waiting for a guest. During recovery the host now retries negotiation every eight seconds within the original 30-second limit. The browser test drops initial offers on refresh and verifies that the board resumes and the room can switch games. A repeated simulated scanner run also timed out once awaiting the catalog. The normal suite passed on rerun. Check this flow on real devices before rollout.

The production build passed four local room and analytics checks with PostHog requests intercepted. The isolated party build passed four tests for two through five seats. Production keeps that pilot disabled.
