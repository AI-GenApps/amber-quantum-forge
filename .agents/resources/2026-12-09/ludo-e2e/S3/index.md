# S3 deep link (G3, round 0): FAIL, S2

Device: W3Dev's iPhone 12 (00008101-001829683400801E). App: app.w3dev.ludo.debug. Backend: https://mobile-games-backend.vercel.app (debug). Session: G3.

## Result summary

- (a) Cold-start deep link: FAIL. The room link did not open the Join flow, reproduced twice plus once via devicectl. The room was joined manually through Join Room instead.
- (b) Warm-start deep link: FAIL. The link did not open the Join flow with the app already in the lobby.
- Play: 3 turns each were taken, partly by the phone, but the turns were no-move passes; see notes.
- Surrender from the CLI: FAIL (S2). The admin CLI has no surrender command. A live surrender sent through the admin API was rejected with `422 ludo_invalid_command` ("Command type is not supported by processCommand: surrender").

## Screenshots (in order)

- 00-launch.png: lobby after the first `open app.w3dev.ludo.debug` (before any deep link).
- 01-cold-deeplink-join.png: lobby after the cold start with `w3dev-ludo://room/CMI5SA`. No Join flow opened.
- 02-cold-deeplink-retry.png: lobby after a second cold start with the same link (app terminated via devicectl first). No Join flow opened.
- 03-warm-deeplink-join.png: lobby after delivering `w3dev-ludo://room/19CRK2` to the running app. No Join flow opened.
- 04-devicectl-payload-url-launch.png: lobby after `devicectl device process launch --terminate-existing --payload-url w3dev-ludo://room/CMI5SA`. No Join flow opened.
- 05-play-with-friends.png: Play with Friends sheet (Create Room / Join Room tabs) opened manually from the lobby.
- 06-join-room-tab.png: Join Room tab with the empty "ENTER CODE" field.
- 07-join-room-A-result.png: CMI5SA typed into the code field, keyboard up. The Join button was not hit at this moment; the sheet later closed, and the room was joined in a later step.
- 08-match-board-start-A.png: match board at start (room CMI5SA is now a match; seat 0 red = CLI player S3A, seat 1 green = phone "You").
- 09-phone-turn1-roll.png: phone screen captured right after the first Roll dice press.
- 10-phone-after-roll-T1.png: phone screen after the first phone turn (roll passed, no legal move).

## Recording

- recording.mp4: 9 seconds long, covering only the launch and the first failed terminate. The iOS runner session exited during recording, and the later part of the run was not recorded. Gap: the mandatory full-run recording does not exist for this scenario.
- recording.gesture-telemetry.json: telemetry from that short recording.

## Transcripts

- transcript-open-initial.txt, transcript-cli-room-A.txt (room CMI5SA), transcript-cli-room-B.txt (room 19CRK2), transcript-close-app-cold*.txt (agent-device close app failed), transcript-phone-deeplink-cold.txt and transcript-phone-deeplink-warm.txt (CLI helper errors), transcript-deeplink-*.txt (host+URL open), transcript-devicectl-*.txt (OS-level terminate and payload launch), transcript-cli-play-S3A-*.txt (CLI player turns), transcript-cli-surrender-attempt.txt (surrender rejected), transcript-cli-match-*.txt (match state reads).

## Observations and repro

1. Cold-start deep link does not open Join (S2).
   - Repro: terminate the app (see 2 below), then `agent-device open app.w3dev.ludo.debug "w3dev-ludo://room/CMI5SA" --session G3 --platform ios --device "W3Dev’s iPhone 12"`, wait 6s. Result: lobby only (01, 02).
   - Also: `xcrun devicectl device process launch --device 00008101-001829683400801E --terminate-existing --payload-url "w3dev-ludo://room/CMI5SA" app.w3dev.ludo.debug` gives the lobby (04).
   - Likely cause to check: `home_lobby_screen.dart` `_handleInviteRoomCode` silently returns when `_onlineClient` is still null, and the router delivers the pending code at `register()` time (apps-native/games/ludo/lib/src/screens/home_lobby_screen.dart, ludo_deep_link_router.dart). This is an unverified hypothesis from reading the code.
2. Warm-start deep link does not open Join (S2).
   - Repro: app open in the lobby, then the same open command with `w3dev-ludo://room/19CRK2`. Result: lobby only (03). Room 19CRK2 was not joined by any path.
   - The online sheet itself works: Play with Friends opens normally (05).
3. Tooling gaps (not app failures):
   - `agent-device close app.w3dev.ludo.debug` failed 4 times with "Failed to terminate iOS app" (transcript-close-app-cold.txt, transcript-close-app-cold-retry.txt). Fallback used: `xcrun devicectl device process terminate --pid` on the Flutter Runner process (pid 7275, then 7364).
   - `bun run ludo:admin -- phone deeplink <code>` cannot be used: on a cold iOS start it returns INVALID_ARGS ("requires an active app bundle ID"); with a session open it returns DEVICE_IN_USE because the helper passes no `--session` (transcript-phone-deeplink-cold.txt, transcript-phone-deeplink-warm.txt).
   - The iOS runner session died during recording (`iOS runner session exited during recording`); the session was closed and reopened, so the recording is 9 seconds.
   - The admin CLI has no surrender command.
4. Join and play:
   - CMI5SA was joined manually through Play with Friends > Join Room. The match 30eeaa8b-5732-4e84-a680-963b05320c1c became active (transcript-cli-match-show-A.txt, transcript-cli-room-A-join-check.txt: the CLI join now returns 409 ludo_match_not_joinable).
   - The turn timer is about 30 seconds per turn. Seat 0 (CLI) lost its first turn to the timer before the CLI player acted, and the server passed the turn to the phone.
   - Phone turns: 3 roll presses (T1-T3). Each roll was a pass because all tokens were in the yard, so no token move was ever possible.
   - CLI player S3A (`play --strategy first --until turns:3`, then `turns:1`): 4 rolls total, all passes.
5. Surrender (S2, backend):
   - Repro: `POST /api/games/ludo/debug/matches/30eeaa8b-5732-4e84-a680-963b05320c1c/commands` with `{"type":"surrender"}` as player S3A (done via a scratch script, see below). Result: `422 ludo_invalid_command`, "Command type is not supported by processCommand: surrender". Match stayed active.
   - Source: packages/api/src/games/ludo/service.ts lines 367-368 (surrender rejected by design); validation.ts accepts it, so the failure happens at processCommand. The Flutter client sends surrender too (apps-native/games/ludo/lib/src/net/ludo_gateway.dart).
   - Scratch script (not in the repo): /private/tmp/claude-501/-Users-ashutosh-Dev-W3DevMobile-amber-quantum-forge/6cb016f8-8737-4a38-bd4c-46e79ed0f6ef/scratchpad/surrender-s3.ts

No repo source files were edited. The stale S3 files from the aborted attempt were deleted at the start.
