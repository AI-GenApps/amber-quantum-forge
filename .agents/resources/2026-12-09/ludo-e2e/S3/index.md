# S3: deep link join (G3 run, 2026-12-10)

Result: **FAIL, S2**. `w3dev-ludo://room/<code>` opened through `phone deeplink` did not open a Join flow and did not join the room, on a running app (attempt A, from a stale results screen) and from the lobby (attempts B and C, warm). Room H6HN6N and EQ1WH0 stayed `waiting` with no second seat. The cold-start leg could not be produced: `agent-device close app.w3dev.ludo.debug` fails with `Failed to terminate iOS app` on this device. No turns were played and no CLI surrender was possible because no match was created.

Device: "W3Dev's iPhone 12", app `app.w3dev.ludo.debug`, backend `https://mobile-games-backend.vercel.app` (debug). Session `G3`.

## Videos (local only, gitignored)

- `recording-1.mp4`: open to a failed terminate and the first deep link (attempt A). Recording stopped by the runner ("iOS runner session exited during recording"). Absolute path: `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/S3/recording-1.mp4`
- `recording-2.mp4`: reopened session, deep link on the stale results screen, Home press, lobby, terminate retry, deep link attempt B. Runner restarted during recording, so the file may be cut short. Absolute path: `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/S3/recording-2.mp4`
- `recording-3.mp4`: warm start from lobby, CLI B room EQ1WH0, deep link attempt C. Absolute path: `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/S3/recording-3.mp4`

## Screenshots

- `02-lobby-before-cold-start.png`: taken before any action. The app was not in the lobby; it was on a leftover match board ("You" vs "Player 2"). Caption: pre-existing match state, not a lobby.
- `12-after-deeplink-a.png`: after `phone deeplink H6HN6N` on the running app. Shows a stale "Player 2 wins!" results screen (Home / Rematch), not a Join flow.
- `16-home-after-press.png`: after pressing Home on the results screen. Lobby with Daily rewards, Store, Pass N Play, Play with Friends, Online.
- `19-after-deeplink-from-lobby.png`: after `phone deeplink H6HN6N` from the lobby (attempt B). Lobby unchanged, no Join flow.
- `23-after-deeplink-retry.png`: after the logged retry of the same deep link (attempt B2). Lobby unchanged.
- `26-lobby-before-warm-deeplink.png`: lobby before the warm deep link to room EQ1WH0 created by CLI player S3B (attempt C).
- `28-after-warm-deeplink.png`: after `phone deeplink EQ1WH0` from the lobby. Lobby unchanged, no Join flow.

## Transcripts and data

- `00-open.txt`: first open attempt, `DEVICE_IN_USE` (session G2 held the device). G2 session closed per hygiene rule, then open succeeded (`Opened`).
- `01-record-start.txt`, `10-record-start-2.txt`, `33-record-start-3.txt`: record start output.
- `03-snapshot-lobby.txt`: accessibility snapshot of the leftover match board.
- `04-cli-a-room-create.txt`: CLI player S3A creates room H6HN6N (2 seats, classic, low tier, waiting).
- `05-close-app-cold.txt`, `09-close-app-retry.txt`: `agent-device close app.w3dev.ludo.debug` failed with `COMMAND_FAILED: Failed to terminate iOS app` (twice). Cold-start precondition not met.
- `06-phone-deeplink-cold.txt`: deep link attempted after the failed close; open failed with `iOS runner session exited during recording`.
- `07-record-stop-after-failure.txt`: record stop after the runner exit (error, but recording-1.mp4 was written).
- `08-reopen-after-runner-exit.txt`: reopened the app in G3 after the runner exit.
- `11-phone-deeplink-a-running-app.txt`: attempt A, `opened w3dev-ludo://room/H6HN6N on the phone`.
- `13-snapshot-after-deeplink-a.txt`: snapshot of the results screen after attempt A.
- `14-room-status-after-deeplink-a.txt`: room H6HN6N via the admin API after attempt A: `status: waiting`, `match_id: null`.
- `15-press-home.txt`: press on Home.
- `17-snapshot-home.txt`: snapshot of the lobby.
- `18-phone-deeplink-from-lobby.txt`, `20-snapshot-after-deeplink-from-lobby.txt`: attempt B.
- `21-logs-clear.txt`: `logs clear --restart` and `logs mark` worked. `logs path` returned an empty app log: the `devicectl` log capture failed with `Unknown option '--device'`, so no app-side log was captured.
- `22-phone-deeplink-retry-logged.txt`, `24-room-status-after-retry.txt`: attempt B2 and room H6HN6N still `waiting` (no second seat joined).
- `25-cli-b-room-create-warm.txt`: CLI player S3B creates room EQ1WH0 (waiting).
- `27-phone-deeplink-warm.txt`, `29-snapshot-after-warm-deeplink.txt`: attempt C (warm, from lobby).
- `30-room-status-warm.txt`: room EQ1WH0 via the admin API (owner S3B): `status: waiting`, `match_id: null`.
- `31-record-stop-2.txt`: record stop, runner restarted during recording.
- `32-reopen-for-warm.txt`: session reopened for the warm leg.
- `34-record-stop-3.txt`: record stop for recording-3.mp4.
- `35-close-session.txt`: `agent-device close --session G3`.

## Not exercised

- Cold start (leg a): the app could not be terminated with `agent-device close app.w3dev.ludo.debug` on this device. Tooling blocker, not an app result. The first deep link ran on an already-running app instead.
- Play 3 turns each and CLI surrender: not reached, because no match started. The admin CLI has no `match surrender` command (`commands.ts` note); the documented substitute is repeated `admin expire-turn`.

## Open questions for the owner

- Room H6HN6N (created by S3A) and EQ1WH0 (created by S3B) are still open and will expire 2026-12-11 09:37 UTC and later.
- The phone's app state from before this run was a leftover match. That match resolved to "Player 2 wins!" when the first deep link arrived.
